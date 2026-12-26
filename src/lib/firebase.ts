import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import {
  collection,
  doc,
  documentId,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { ALL_ROCK_KEYS } from '../data/rocksData.ts';
import type { QuizAttemptRecord, StudentProgress } from '../types.ts';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();

const VALID_ID_RE = /^[a-zA-Z0-9_-]+$/;
const ROCK_KEY_SET = new Set(ALL_ROCK_KEYS);

function sanitizeDisplayName(name: string | null | undefined, email: string | null | undefined): string {
  const raw = (name || email?.split('@')[0] || 'Student').trim().slice(0, 80);
  return raw.length > 0 ? raw : 'Student';
}

function sanitizePhotoUrl(url: string | null | undefined): string {
  const raw = (url || '').trim();
  if (!raw || raw.length > 500) return '';
  return raw;
}

function clampInt(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, Math.round(value)));
}

export async function ensureStudentAccountDocs(params: {
  uid: string;
  displayName: string | null;
  email: string | null;
  photoUrl: string | null;
}): Promise<StudentProgress> {
  const { uid } = params;
  if (!VALID_ID_RE.test(uid)) {
    throw new Error('Invalid user identifier.');
  }
  const displayName = sanitizeDisplayName(params.displayName, params.email);
  const email = (params.email || '').trim().slice(0, 160);
  const photoUrl = sanitizePhotoUrl(params.photoUrl);

  const userPath = `users/${uid}`;
  const boardPath = `leaderboard/${uid}`;

  try {
    const userRef = doc(db, 'users', uid);
    const boardRef = doc(db, 'leaderboard', uid);
    const [userSnap, boardSnap] = await Promise.all([getDoc(userRef), getDoc(boardRef)]);

    if (!userSnap.exists()) {
      await setDoc(userRef, {
        userId: uid,
        displayName,
        email,
        photoUrl,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const existing = userSnap.data();
      if (existing.displayName !== displayName || existing.photoUrl !== photoUrl) {
        await setDoc(
          userRef,
          {
            displayName,
            photoUrl,
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
      }
    }

    if (!boardSnap.exists()) {
      const initial: StudentProgress = {
        userId: uid,
        displayName,
        photoUrl,
        points: 0,
        level: 1,
        correctCount: 0,
        wrongCount: 0,
        streak: 0,
        bestStreak: 0,
      };
      await setDoc(boardRef, {
        ...initial,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return initial;
    }

    const data = boardSnap.data();
    return {
      userId: uid,
      displayName: typeof data.displayName === 'string' ? data.displayName : displayName,
      photoUrl: typeof data.photoUrl === 'string' ? data.photoUrl : photoUrl,
      points: typeof data.points === 'number' ? data.points : 0,
      level: typeof data.level === 'number' ? data.level : 1,
      correctCount: typeof data.correctCount === 'number' ? data.correctCount : 0,
      wrongCount: typeof data.wrongCount === 'number' ? data.wrongCount : 0,
      streak: typeof data.streak === 'number' ? data.streak : 0,
      bestStreak: typeof data.bestStreak === 'number' ? data.bestStreak : 0,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${userPath} | ${boardPath}`);
  }
}

export async function saveQuizAttemptBatch(params: {
  uid: string;
  current: StudentProgress;
  next: StudentProgress;
  actualKey: string;
  guessedKey: string;
  correct: boolean;
  pointsAwarded: number;
  confidence: number;
  mode: 'scan' | 'challenge';
}): Promise<void> {
  const { uid, next, actualKey, guessedKey, correct, mode } = params;
  if (!ROCK_KEY_SET.has(actualKey) || !ROCK_KEY_SET.has(guessedKey)) {
    throw new Error('Invalid rock key for quiz attempt.');
  }

  const attemptId = `qa_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const path = `users/${uid}/quizAttempts/${attemptId}`;

  const safePtsDelta = clampInt(next.points - params.current.points, 0, 40);
  const safeNextPoints = params.current.points + safePtsDelta;
  const safeNextLevel = clampInt(next.level, params.current.level, params.current.level + 1);
  const safeConfidence = Number.isFinite(params.confidence)
    ? Math.max(0, Math.min(100, Math.round(params.confidence * 10) / 10))
    : 0;

  try {
    const batch = writeBatch(db);
    const boardRef = doc(db, 'leaderboard', uid);
    const attemptRef = doc(db, 'users', uid, 'quizAttempts', attemptId);

    batch.update(boardRef, {
      points: safeNextPoints,
      level: safeNextLevel,
      correctCount: next.correctCount,
      wrongCount: next.wrongCount,
      streak: next.streak,
      bestStreak: next.bestStreak,
      updatedAt: serverTimestamp(),
    });

    batch.set(attemptRef, {
      userId: uid,
      actualKey,
      guessedKey,
      correct: actualKey === guessedKey && correct,
      pointsAwarded: safePtsDelta,
      levelAtAttempt: clampInt(params.current.level, 1, 50),
      confidence: safeConfidence,
      mode,
      createdAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveBonusPoints(params: {
  uid: string;
  current: StudentProgress;
  bonusPoints: number;
  nextLevel: number;
}): Promise<void> {
  const { uid, current } = params;
  const safeBonus = clampInt(params.bonusPoints, 1, 15);
  const safeNextLevel = clampInt(params.nextLevel, current.level, current.level + 1);
  const path = `leaderboard/${uid}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'leaderboard', uid), {
      points: current.points + safeBonus,
      level: safeNextLevel,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchLeaderboardTop(maxRows = 20): Promise<StudentProgress[]> {
  const uid = auth.currentUser?.uid;
  if (!uid) return [];
  const path = 'leaderboard';
  try {
    const q = query(
      collection(db, path),
      where('points', '>=', 0),
      orderBy('points', 'desc'),
      orderBy(documentId(), 'asc'),
      limit(maxRows)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        userId: typeof data.userId === 'string' ? data.userId : d.id,
        displayName: typeof data.displayName === 'string' ? data.displayName : 'Student',
        photoUrl: typeof data.photoUrl === 'string' ? data.photoUrl : '',
        points: typeof data.points === 'number' ? data.points : 0,
        level: typeof data.level === 'number' ? data.level : 1,
        correctCount: typeof data.correctCount === 'number' ? data.correctCount : 0,
        wrongCount: typeof data.wrongCount === 'number' ? data.wrongCount : 0,
        streak: typeof data.streak === 'number' ? data.streak : 0,
        bestStreak: typeof data.bestStreak === 'number' ? data.bestStreak : 0,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchRecentAttempts(uid: string, maxRows = 12): Promise<QuizAttemptRecord[]> {
  if (!uid || auth.currentUser?.uid !== uid) return [];
  const path = `users/${uid}/quizAttempts`;
  try {
    const q = query(
      collection(db, 'users', uid, 'quizAttempts'),
      where('userId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(maxRows)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      const ts = data.createdAt;
      const ms = ts && typeof ts.toMillis === 'function' ? ts.toMillis() : Date.now();
      return {
        id: d.id,
        actualKey: typeof data.actualKey === 'string' ? data.actualKey : 'granite',
        guessedKey: typeof data.guessedKey === 'string' ? data.guessedKey : 'granite',
        correct: Boolean(data.correct),
        pointsAwarded: typeof data.pointsAwarded === 'number' ? data.pointsAwarded : 0,
        levelAtAttempt: typeof data.levelAtAttempt === 'number' ? data.levelAtAttempt : 1,
        confidence: typeof data.confidence === 'number' ? data.confidence : 0,
        mode: data.mode === 'challenge' ? 'challenge' : 'scan',
        createdAtMs: ms,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
