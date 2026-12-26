import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import {
  auth,
  db,
  ensureStudentAccountDocs,
  googleProvider,
  handleFirestoreError,
  OperationType,
  saveBonusPoints,
  saveQuizAttemptBatch,
} from '../lib/firebase.ts';
import type { StudentProgress } from '../types.ts';
import { getLevelInfo } from '../utils/quizLogic.ts';

const GUEST_STORAGE_KEY = 'geoscout_guest_progress_v1';
const GUEST_ATTEMPTS_KEY = 'geoscout_guest_attempts_v1';

const EMPTY_GUEST: StudentProgress = {
  userId: 'guest',
  displayName: 'Guest Student',
  photoUrl: '',
  points: 0,
  level: 1,
  correctCount: 0,
  wrongCount: 0,
  streak: 0,
  bestStreak: 0,
};

function loadGuestProgress(): StudentProgress {
  try {
    const raw = localStorage.getItem(GUEST_STORAGE_KEY);
    if (!raw) return EMPTY_GUEST;
    const parsed = JSON.parse(raw) as Partial<StudentProgress>;
    const points = typeof parsed.points === 'number' && parsed.points >= 0 ? parsed.points : 0;
    const levelInfo = getLevelInfo(points);
    return {
      userId: 'guest',
      displayName: 'Guest Student',
      photoUrl: '',
      points,
      level: levelInfo.level,
      correctCount: typeof parsed.correctCount === 'number' ? parsed.correctCount : 0,
      wrongCount: typeof parsed.wrongCount === 'number' ? parsed.wrongCount : 0,
      streak: typeof parsed.streak === 'number' ? parsed.streak : 0,
      bestStreak: typeof parsed.bestStreak === 'number' ? parsed.bestStreak : 0,
    };
  } catch {
    return EMPTY_GUEST;
  }
}

export function loadGuestAttempts(): Array<{
  id: string;
  actualKey: string;
  guessedKey: string;
  correct: boolean;
  pointsAwarded: number;
  levelAtAttempt: number;
  confidence: number;
  mode: 'scan' | 'challenge';
  createdAtMs: number;
}> {
  try {
    const raw = localStorage.getItem(GUEST_ATTEMPTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, 100) : [];
  } catch {
    return [];
  }
}

export interface QuizOutcome {
  pointsAwarded: number;
  streakBonus: number;
  leveledUp: boolean;
  newLevel: number;
  newTitle: string;
}

interface AuthContextValue {
  user: User | null;
  authReady: boolean;
  authBusy: boolean;
  authError: string | null;
  progress: StudentProgress;
  isGuest: boolean;
  signInGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;
  recordQuizAttempt: (params: {
    actualKey: string;
    guessedKey: string;
    confidence: number;
    mode: 'scan' | 'challenge';
  }) => Promise<QuizOutcome>;
  recordBonusAnswer: (bonusPoints: number) => Promise<{
    leveledUp: boolean;
    newLevel: number;
    newTitle: string;
  }>;
  clearAuthError: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [progress, setProgress] = useState<StudentProgress>(() => loadGuestProgress());

  // Persist guest progress locally so quiz mode works smoothly before sign-in or offline.
  useEffect(() => {
    if (user) return;
    try {
      localStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify(progress));
    } catch {
      // Ignore storage quota errors.
    }
  }, [progress, user]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        setProgress(loadGuestProgress());
      }
    });
    return unsub;
  }, []);

  const uid = user?.uid ?? null;

  useEffect(() => {
    if (!authReady || !uid || !user) return;
    let cancelled = false;
    let unsubDoc: (() => void) | null = null;

    void (async () => {
      try {
        const initial = await ensureStudentAccountDocs({
          uid,
          displayName: user.displayName,
          email: user.email,
          photoUrl: user.photoURL,
        });
        if (cancelled) return;
        setProgress(initial);

        const boardPath = `leaderboard/${uid}`;
        unsubDoc = onSnapshot(
          doc(db, 'leaderboard', uid),
          (snap) => {
            if (!snap.exists()) return;
            const data = snap.data();
            setProgress({
              userId: uid,
              displayName:
                typeof data.displayName === 'string'
                  ? data.displayName
                  : user.displayName || 'Student',
              photoUrl: typeof data.photoUrl === 'string' ? data.photoUrl : user.photoURL || '',
              points: typeof data.points === 'number' ? data.points : 0,
              level: typeof data.level === 'number' ? data.level : 1,
              correctCount: typeof data.correctCount === 'number' ? data.correctCount : 0,
              wrongCount: typeof data.wrongCount === 'number' ? data.wrongCount : 0,
              streak: typeof data.streak === 'number' ? data.streak : 0,
              bestStreak: typeof data.bestStreak === 'number' ? data.bestStreak : 0,
            });
          },
          (err) => {
            handleFirestoreError(err, OperationType.GET, boardPath);
          }
        );
      } catch (err) {
        if (!cancelled) {
          console.error('Could not initialize student account:', err);
          setAuthError('Could not load your saved student progress. Please try signing in again.');
        }
      }
    })();

    return () => {
      cancelled = true;
      if (unsubDoc) unsubDoc();
    };
  }, [authReady, uid, user]);

  const signInGoogle = useCallback(async () => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in failed.';
      if (!msg.includes('popup-closed-by-user')) {
        setAuthError('Google sign-in was cancelled or blocked. Please allow popups and try again.');
      }
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const signOutUser = useCallback(async () => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      await signOut(auth);
    } catch {
      setAuthError('Could not sign out right now.');
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const recordQuizAttempt = useCallback(
    async ({
      actualKey,
      guessedKey,
      confidence,
      mode,
    }: {
      actualKey: string;
      guessedKey: string;
      confidence: number;
      mode: 'scan' | 'challenge';
    }): Promise<QuizOutcome> => {
      const correct = actualKey === guessedKey;
      const oldLevelInfo = getLevelInfo(progress.points);
      const newStreak = correct ? progress.streak + 1 : 0;
      const streakBonus = correct && newStreak >= 3 ? oldLevelInfo.streakBonus : 0;
      const pointsAwarded = correct ? Math.min(40, oldLevelInfo.basePoints + streakBonus) : 0;
      const nextPoints = progress.points + pointsAwarded;
      const nextLevelInfo = getLevelInfo(nextPoints);
      const clampedNextLevel = Math.min(progress.level + 1, nextLevelInfo.level);
      const leveledUp = clampedNextLevel > progress.level;

      const next: StudentProgress = {
        ...progress,
        points: nextPoints,
        level: clampedNextLevel,
        correctCount: progress.correctCount + (correct ? 1 : 0),
        wrongCount: progress.wrongCount + (correct ? 0 : 1),
        streak: newStreak,
        bestStreak: Math.max(progress.bestStreak, newStreak),
      };

      setProgress(next);

      if (user) {
        await saveQuizAttemptBatch({
          uid: user.uid,
          current: progress,
          next,
          actualKey,
          guessedKey,
          correct,
          pointsAwarded,
          confidence,
          mode,
        });
      } else {
        try {
          const prev = loadGuestAttempts();
          const entry = {
            id: `gq_${Date.now()}`,
            actualKey,
            guessedKey,
            correct,
            pointsAwarded,
            levelAtAttempt: progress.level,
            confidence,
            mode,
            createdAtMs: Date.now(),
          };
          localStorage.setItem(GUEST_ATTEMPTS_KEY, JSON.stringify([entry, ...prev].slice(0, 100)));
        } catch {
          // Ignore storage quota errors.
        }
      }

      return {
        pointsAwarded,
        streakBonus,
        leveledUp,
        newLevel: clampedNextLevel,
        newTitle: getLevelInfo(nextPoints).title,
      };
    },
    [progress, user]
  );

  const recordBonusAnswer = useCallback(
    async (
      bonusPoints: number
    ): Promise<{ leveledUp: boolean; newLevel: number; newTitle: string }> => {
      const safeBonus = Math.max(1, Math.min(15, Math.round(bonusPoints)));
      const nextPoints = progress.points + safeBonus;
      const nextLevelInfo = getLevelInfo(nextPoints);
      const clampedNextLevel = Math.min(progress.level + 1, nextLevelInfo.level);
      const leveledUp = clampedNextLevel > progress.level;

      const next: StudentProgress = {
        ...progress,
        points: nextPoints,
        level: clampedNextLevel,
      };
      setProgress(next);

      if (user) {
        await saveBonusPoints({
          uid: user.uid,
          current: progress,
          bonusPoints: safeBonus,
          nextLevel: clampedNextLevel,
        });
      }

      return {
        leveledUp,
        newLevel: clampedNextLevel,
        newTitle: nextLevelInfo.title,
      };
    },
    [progress, user]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        authReady,
        authBusy,
        authError,
        progress,
        isGuest: !user,
        signInGoogle,
        signOutUser,
        recordQuizAttempt,
        recordBonusAnswer,
        clearAuthError: () => setAuthError(null),
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider.');
  return ctx;
}
