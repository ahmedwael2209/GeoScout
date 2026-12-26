import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Award,
  CheckCircle2,
  Flame,
  LogIn,
  LogOut,
  RefreshCw,
  ScanLine,
  Target,
  Trophy,
  XCircle,
} from 'lucide-react';
import { loadGuestAttempts, useAuth } from '../context/AuthContext.tsx';
import { ALL_ROCK_KEYS, ROCKS, ROCKS_BY_KEY } from '../data/rocksData.ts';
import { fetchLeaderboardTop, fetchRecentAttempts } from '../lib/firebase.ts';
import type { QuizAttemptRecord, StudentProgress } from '../types.ts';
import {
  computeBadges,
  computeRockMastery,
  describeMistakePattern,
  getWeakSpotKeys,
} from '../utils/mastery.ts';
import { getLevelInfo, LEVEL_TIERS } from '../utils/quizLogic.ts';
import { QuizChallengePanel } from './QuizChallengePanel.tsx';
import { SpecimenVisual } from './SpecimenVisual.tsx';

interface QuizHubProps {
  onOpenCameraQuiz: () => void;
  onOpenRock: (key: string) => void;
  onComparePair: (a: string, b: string) => void;
}

function pickFromPool(poolKeys: string[], excludeKey?: string): string {
  const candidates = poolKeys.length > 0 ? poolKeys : ALL_ROCK_KEYS;
  const filtered = excludeKey && candidates.length > 1
    ? candidates.filter((k) => k !== excludeKey)
    : candidates;
  return filtered[Math.floor(Math.random() * filtered.length)] ?? ALL_ROCK_KEYS[0];
}

export function QuizHub({ onOpenCameraQuiz, onOpenRock, onComparePair }: QuizHubProps) {
  const { user, progress, isGuest, authBusy, authError, signInGoogle, signOutUser, clearAuthError } =
    useAuth();

  const [practiceFilter, setPracticeFilter] = useState<'all' | 'weak'>('all');
  const [challengeKey, setChallengeKey] = useState<string>(() => pickFromPool(ALL_ROCK_KEYS));
  const [leaderboard, setLeaderboard] = useState<StudentProgress[]>([]);
  const [loadingBoard, setLoadingBoard] = useState(false);
  const [attempts, setAttempts] = useState<QuizAttemptRecord[]>(() =>
    user ? [] : loadGuestAttempts()
  );
  const [loadingAttempts, setLoadingAttempts] = useState(false);

  const levelInfo = getLevelInfo(progress.points);
  const totalAttempts = progress.correctCount + progress.wrongCount;
  const accuracy = totalAttempts > 0 ? Math.round((progress.correctCount / totalAttempts) * 100) : 0;

  const loadStats = useCallback(async () => {
    if (!user) {
      setLeaderboard([]);
      setAttempts(loadGuestAttempts());
      return;
    }
    setLoadingBoard(true);
    setLoadingAttempts(true);
    try {
      const [boardRows, attemptRows] = await Promise.all([
        fetchLeaderboardTop(20),
        fetchRecentAttempts(user.uid, 100),
      ]);
      setLeaderboard(boardRows);
      setAttempts(attemptRows);
    } catch (err) {
      console.error('Could not load leaderboard/attempts:', err);
    } finally {
      setLoadingBoard(false);
      setLoadingAttempts(false);
    }
  }, [user]);

  useEffect(() => {
    void loadStats();
  }, [loadStats]);

  const mastery = useMemo(() => computeRockMastery(attempts), [attempts]);
  const weakKeys = useMemo(() => getWeakSpotKeys(mastery), [mastery]);
  const badges = useMemo(
    () =>
      computeBadges({
        stats: mastery,
        totalCorrect: progress.correctCount,
        bestStreak: progress.bestStreak,
        level: progress.level,
      }),
    [mastery, progress.bestStreak, progress.correctCount, progress.level]
  );
  const mistakeInsight = useMemo(() => describeMistakePattern(attempts), [attempts]);

  const topMistakePair = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const a of attempts) {
      if (a.correct) continue;
      const k = `${a.actualKey}|${a.guessedKey}`;
      counts[k] = (counts[k] ?? 0) + 1;
    }
    const top = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
    if (!top) return null;
    const [a, b] = top[0].split('|');
    return a && b && a !== b ? ([a, b] as [string, string]) : null;
  }, [attempts]);

  const activePool = practiceFilter === 'weak' && weakKeys.length > 0 ? weakKeys : ALL_ROCK_KEYS;
  const challengeRock = ROCKS_BY_KEY[challengeKey] ?? ROCKS_BY_KEY.granite;
  const unlockedBadgesCount = badges.filter((b) => b.unlocked).length;

  const handleSwitchFilter = (next: 'all' | 'weak') => {
    setPracticeFilter(next);
    const pool = next === 'weak' && weakKeys.length > 0 ? weakKeys : ALL_ROCK_KEYS;
    setChallengeKey(pickFromPool(pool));
  };

  const handleNextChallenge = () => {
    setChallengeKey((prev) => pickFromPool(activePool, prev));
  };

  return (
    <div className="space-y-6">
      {/* Top editorial intro + Camera Quiz shortcut */}
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-6 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Rock identification quiz
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Guess the specimen before the reveal, review your weak spots automatically, and earn
            mastery badges as you level up.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenCameraQuiz}
          className="specimen-focus inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-teal-800 whitespace-nowrap shrink-0"
        >
          <ScanLine className="h-4 w-4" />
          Scan a real rock in Quiz Mode
        </button>
      </div>

      {/* Student Account & Level Progress Bar */}
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            {progress.photoUrl ? (
              <img
                src={progress.photoUrl}
                alt={progress.displayName}
                referrerPolicy="no-referrer"
                className="h-11 w-11 rounded-full border border-slate-200 object-cover"
              />
            ) : (
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-teal-50 font-bold text-teal-800">
                {progress.displayName.slice(0, 1).toUpperCase()}
              </div>
            )}
            <div>
              <p className="text-sm font-bold text-slate-900">{progress.displayName}</p>
              <p className="text-xs text-slate-500">
                Level {levelInfo.level} · {levelInfo.title}
                {isGuest ? ' · Playing as guest (saved locally on this device)' : ''}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {isGuest ? (
              <button
                type="button"
                disabled={authBusy}
                onClick={() => void signInGoogle()}
                className="specimen-focus inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800 disabled:opacity-50"
              >
                <LogIn className="h-3.5 w-3.5" />
                Sign in with Google
              </button>
            ) : (
              <button
                type="button"
                disabled={authBusy}
                onClick={() => void signOutUser()}
                className="specimen-focus inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign out
              </button>
            )}
          </div>
        </div>

        {authError && (
          <div className="mt-3 flex items-center justify-between gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
            <span>{authError}</span>
            <button type="button" onClick={clearAuthError} className="font-semibold underline">
              Dismiss
            </button>
          </div>
        )}

        {/* Stats row */}
        <div className="mt-5 grid grid-cols-2 gap-4 border-t border-slate-100 pt-4 sm:grid-cols-4">
          <div>
            <p className="text-xs text-slate-500">Points</p>
            <p className="mt-0.5 font-mono text-xl font-bold text-slate-900 tabular-nums">
              {progress.points}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Accuracy</p>
            <p className="mt-0.5 font-mono text-xl font-bold text-slate-900 tabular-nums">
              {accuracy}%
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Badges unlocked</p>
            <p className="mt-0.5 font-mono text-xl font-bold text-slate-900 tabular-nums">
              {unlockedBadgesCount} / {badges.length}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Streak (best)</p>
            <p className="mt-0.5 flex items-center gap-1 font-mono text-xl font-bold text-amber-700 tabular-nums">
              <Flame className="h-4 w-4" />
              {progress.streak}{' '}
              <span className="text-sm font-normal text-slate-500">({progress.bestStreak})</span>
            </p>
          </div>
        </div>

        {/* XP progress bar */}
        <div className="mt-4">
          <div className="flex items-center justify-between text-[11px] text-slate-500">
            <span>
              {levelInfo.nextPts !== null
                ? `Next level at ${levelInfo.nextPts} pts`
                : 'Maximum rank reached'}
            </span>
            <span className="font-mono tabular-nums">{levelInfo.progressPercent}%</span>
          </div>
          <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full bg-teal-700 transition-all duration-300"
              style={{ width: `${levelInfo.progressPercent}%` }}
            />
          </div>
          <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-500">
            {LEVEL_TIERS.map((tier) => (
              <span
                key={tier.level}
                className={
                  progress.level === tier.level
                    ? 'font-semibold text-teal-800'
                    : progress.level > tier.level
                      ? 'text-slate-700'
                      : 'text-slate-400'
                }
              >
                Lv.{tier.level} {tier.title} ({tier.choiceCount} choices)
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* Main 2-column area: Practice Quiz + Leaderboard / History */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Practice rock challenge */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-7">
          {/* Pool switcher: All 12 vs Weak spots */}
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div
              className="flex items-center gap-1 rounded-lg bg-slate-100 p-1"
              role="tablist"
              aria-label="Practice question source"
            >
              <button
                type="button"
                role="tab"
                aria-selected={practiceFilter === 'all'}
                onClick={() => handleSwitchFilter('all')}
                className={`specimen-focus rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  practiceFilter === 'all'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                All 12 rocks
              </button>
              <button
                type="button"
                role="tab"
                disabled={weakKeys.length === 0}
                aria-selected={practiceFilter === 'weak'}
                onClick={() => handleSwitchFilter('weak')}
                className={`specimen-focus inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap ${
                  practiceFilter === 'weak'
                    ? 'bg-amber-600 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Target className="h-3.5 w-3.5" />
                Weak spots ({weakKeys.length})
              </button>
            </div>

            {mistakeInsight && topMistakePair && (
              <button
                type="button"
                onClick={() => onComparePair(topMistakePair[0], topMistakePair[1])}
                className="inline-flex items-center gap-1 text-xs font-medium text-teal-800 hover:underline"
              >
                <ArrowLeftRight className="h-3.5 w-3.5" />
                {mistakeInsight}
              </button>
            )}
          </div>

          <div className="mb-5 overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
            <div className="aspect-[16/10] w-full overflow-hidden">
              <SpecimenVisual rock={challengeRock} alt="Mystery rock specimen" />
            </div>
          </div>

          <QuizChallengePanel
            actualRock={challengeRock}
            mode="challenge"
            onNext={handleNextChallenge}
            nextLabel={practiceFilter === 'weak' && weakKeys.length > 0 ? 'Next weak spot' : 'Next mystery rock'}
            onOpenRock={onOpenRock}
            onAnswered={() => {
              void loadStats();
            }}
          />
        </section>

        {/* Leaderboard + Attempt history */}
        <div className="space-y-6 lg:col-span-5">
          {/* Class Leaderboard */}
          <section className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <Trophy className="h-4 w-4 text-amber-600" />
                Class leaderboard
              </h2>
              {user && (
                <button
                  type="button"
                  onClick={() => void loadStats()}
                  className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-800"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${loadingBoard ? 'animate-spin' : ''}`} />
                  Refresh
                </button>
              )}
            </div>

            {isGuest ? (
              <div className="py-8 text-center">
                <Award className="mx-auto mb-2 h-7 w-7 text-slate-300" />
                <p className="text-sm font-medium text-slate-800">
                  Sign in to join the class leaderboard
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Your points, badges, and weak-spot review sync across devices.
                </p>
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={() => void signInGoogle()}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800"
                >
                  <LogIn className="h-3.5 w-3.5" />
                  Sign in with Google
                </button>
              </div>
            ) : leaderboard.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-500">
                {loadingBoard ? 'Loading rankings...' : 'Answer a rock question to appear on the board.'}
              </p>
            ) : (
              <ul className="mt-2 divide-y divide-slate-100">
                {leaderboard.map((row, idx) => {
                  const isMe = row.userId === user?.uid;
                  return (
                    <li
                      key={row.userId}
                      className={`flex items-center justify-between gap-3 py-2.5 ${
                        isMe ? 'rounded-lg bg-teal-50/70 px-2 -mx-2' : ''
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span className="w-5 font-mono text-xs font-semibold text-slate-500 tabular-nums">
                          {idx + 1}.
                        </span>
                        {row.photoUrl ? (
                          <img
                            src={row.photoUrl}
                            alt={row.displayName}
                            referrerPolicy="no-referrer"
                            className="h-7 w-7 rounded-full border border-slate-200 object-cover"
                          />
                        ) : (
                          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-bold text-slate-700">
                            {row.displayName.slice(0, 1).toUpperCase()}
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-slate-900">
                            {row.displayName} {isMe ? '(You)' : ''}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            Lv.{row.level} · {row.correctCount} right
                          </p>
                        </div>
                      </div>
                      <span className="font-mono text-xs font-bold text-teal-800 tabular-nums">
                        {row.points} pts
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {/* Recent Quiz Attempts */}
          <section className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="border-b border-slate-100 pb-3 text-sm font-semibold text-slate-900">
              Recent quiz attempts
            </h2>
            {loadingAttempts && attempts.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500">Loading history...</p>
            ) : attempts.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500">
                No quiz attempts recorded yet.
              </p>
            ) : (
              <ul className="mt-2 divide-y divide-slate-100">
                {attempts.slice(0, 8).map((a) => {
                  const actual = ROCKS_BY_KEY[a.actualKey];
                  const guessed = ROCKS_BY_KEY[a.guessedKey];
                  return (
                    <li key={a.id} className="flex items-center justify-between gap-3 py-2.5">
                      <div className="flex min-w-0 items-center gap-2">
                        {a.correct ? (
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                        ) : (
                          <XCircle className="h-4 w-4 shrink-0 text-rose-600" />
                        )}
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-slate-900">
                            {actual?.name ?? a.actualKey}
                            {!a.correct && guessed ? (
                              <span className="font-normal text-slate-500">
                                {' '}
                                (picked {guessed.name})
                              </span>
                            ) : null}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {a.mode === 'scan' ? 'Camera/upload scan' : 'Practice quiz'} · Lv.
                            {a.levelAtAttempt}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`font-mono text-xs font-semibold tabular-nums ${
                          a.correct ? 'text-emerald-700' : 'text-slate-400'
                        }`}
                      >
                        {a.correct ? `+${a.pointsAwarded}` : '0'}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      </div>

      {/* Achievement Badges */}
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <h2 className="text-sm font-semibold text-slate-900">Achievement badges</h2>
          <span className="font-mono text-xs text-slate-500 tabular-nums">
            {unlockedBadgesCount} of {badges.length} unlocked
          </span>
        </div>
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {badges.map((badge) => (
            <div
              key={badge.id}
              className={`rounded-lg border p-4 ${
                badge.unlocked
                  ? 'border-teal-300 bg-teal-50/50'
                  : 'border-slate-200 bg-slate-50/60 opacity-80'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Award
                    className={`h-4 w-4 shrink-0 ${
                      badge.unlocked ? 'text-teal-700' : 'text-slate-400'
                    }`}
                  />
                  <h3 className="text-sm font-semibold text-slate-900">{badge.title}</h3>
                </div>
                <span className="font-mono text-[11px] font-medium text-slate-600 tabular-nums">
                  {badge.progressText}
                </span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{badge.description}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Per-rock Mastery & Weak-Spot Tracker */}
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Rock mastery tracker</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Rocks you miss are flagged automatically so you can drill them until mastered.
            </p>
          </div>
          {weakKeys.length > 0 && (
            <button
              type="button"
              onClick={() => handleSwitchFilter('weak')}
              className="specimen-focus rounded-lg bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-700"
            >
              Review {weakKeys.length} weak spot{weakKeys.length > 1 ? 's' : ''}
            </button>
          )}
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
          {ROCKS.map((rock) => {
            const s = mastery[rock.key];
            const cardTone = s?.mastered
              ? 'border-emerald-300 bg-emerald-50/40'
              : s?.needsReview
                ? 'border-amber-300 bg-amber-50/60'
                : 'border-slate-200 bg-white';
            return (
              <button
                key={rock.key}
                type="button"
                onClick={() => onOpenRock(rock.key)}
                className={`specimen-focus rounded-lg border p-3 text-left transition-colors hover:border-teal-600 ${cardTone}`}
              >
                <p className="truncate text-xs font-semibold text-slate-900">{rock.name}</p>
                <p className="mt-1 font-mono text-[11px] text-slate-600 tabular-nums">
                  {s && s.total > 0 ? `${s.correct}/${s.total} · ${s.accuracy}%` : 'Not tried'}
                </p>
                <p className="mt-0.5 text-[10px] font-medium text-slate-500">
                  {s?.mastered ? 'Mastered' : s?.needsReview ? 'Needs review' : rock.group}
                </p>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
