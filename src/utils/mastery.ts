import { ALL_ROCK_KEYS, ROCKS, ROCKS_BY_KEY } from '../data/rocksData.ts';
import type { QuizAttemptRecord } from '../types.ts';

export interface RockMasteryStat {
  rockKey: string;
  correct: number;
  wrong: number;
  total: number;
  accuracy: number;
  needsReview: boolean;
  mastered: boolean;
}

export interface AchievementBadge {
  id: string;
  title: string;
  description: string;
  unlocked: boolean;
  progressText: string;
}

export function computeRockMastery(attempts: QuizAttemptRecord[]): Record<string, RockMasteryStat> {
  const counts: Record<string, { correct: number; wrong: number }> = {};
  for (const key of ALL_ROCK_KEYS) {
    counts[key] = { correct: 0, wrong: 0 };
  }

  for (const a of attempts) {
    const entry = counts[a.actualKey];
    if (!entry) continue;
    if (a.correct) entry.correct += 1;
    else entry.wrong += 1;
  }

  const out: Record<string, RockMasteryStat> = {};
  for (const key of ALL_ROCK_KEYS) {
    const { correct, wrong } = counts[key];
    const total = correct + wrong;
    const accuracy = total > 0 ? Math.round((correct / total) * 100) : 0;
    const needsReview = wrong > 0 && (correct < wrong || accuracy < 75);
    const mastered = correct >= 1 && !needsReview;
    out[key] = {
      rockKey: key,
      correct,
      wrong,
      total,
      accuracy,
      needsReview,
      mastered,
    };
  }
  return out;
}

export function getWeakSpotKeys(stats: Record<string, RockMasteryStat>): string[] {
  return Object.values(stats)
    .filter((s) => s.needsReview)
    .sort((a, b) => {
      if (a.accuracy !== b.accuracy) return a.accuracy - b.accuracy;
      return b.wrong - a.wrong;
    })
    .map((s) => s.rockKey);
}

export function computeBadges(params: {
  stats: Record<string, RockMasteryStat>;
  totalCorrect: number;
  bestStreak: number;
  level: number;
}): AchievementBadge[] {
  const { stats, totalCorrect, bestStreak, level } = params;

  const igneousKeys = ROCKS.filter((r) => r.group === 'Igneous').map((r) => r.key);
  const sedimentaryKeys = ROCKS.filter((r) => r.group === 'Sedimentary').map((r) => r.key);
  const metamorphicKeys = ROCKS.filter((r) => r.group === 'Metamorphic').map((r) => r.key);

  const countSeenCorrect = (keys: string[]) =>
    keys.filter((k) => (stats[k]?.correct ?? 0) >= 1).length;

  const ignDone = countSeenCorrect(igneousKeys);
  const sedDone = countSeenCorrect(sedimentaryKeys);
  const metDone = countSeenCorrect(metamorphicKeys);
  const totalUnique = countSeenCorrect(ALL_ROCK_KEYS);

  return [
    {
      id: 'first-id',
      title: 'First Discovery',
      description: 'Identify your first rock correctly in Quiz Mode.',
      unlocked: totalCorrect >= 1,
      progressText: `${Math.min(1, totalCorrect)} / 1`,
    },
    {
      id: 'igneous-spec',
      title: 'Igneous Specialist',
      description: 'Identify all 6 igneous rocks correctly at least once.',
      unlocked: ignDone === igneousKeys.length,
      progressText: `${ignDone} / ${igneousKeys.length}`,
    },
    {
      id: 'sedimentary-spec',
      title: 'Sedimentary Specialist',
      description: 'Identify all 3 sedimentary rocks correctly at least once.',
      unlocked: sedDone === sedimentaryKeys.length,
      progressText: `${sedDone} / ${sedimentaryKeys.length}`,
    },
    {
      id: 'metamorphic-spec',
      title: 'Metamorphic Specialist',
      description: 'Identify all 3 metamorphic rocks correctly at least once.',
      unlocked: metDone === metamorphicKeys.length,
      progressText: `${metDone} / ${metamorphicKeys.length}`,
    },
    {
      id: 'hot-streak',
      title: 'Hot Streak',
      description: 'Reach 5 correct answers in a row.',
      unlocked: bestStreak >= 5,
      progressText: `${Math.min(5, bestStreak)} / 5`,
    },
    {
      id: 'earthcomm-scholar',
      title: 'EarthComm Scholar',
      description: 'Reach Level 3 and correctly identify 10+ rocks total.',
      unlocked: level >= 3 && totalCorrect >= 10,
      progressText: `${totalUnique}/12 rocks · Lv.${level}`,
    },
  ];
}

export function describeMistakePattern(attempts: QuizAttemptRecord[]): string | null {
  const pairCounts: Record<string, number> = {};
  for (const a of attempts) {
    if (a.correct) continue;
    const k = `${a.actualKey}|${a.guessedKey}`;
    pairCounts[k] = (pairCounts[k] ?? 0) + 1;
  }
  const top = Object.entries(pairCounts).sort((a, b) => b[1] - a[1])[0];
  if (!top) return null;
  const [pair, count] = top;
  const [actualKey, guessedKey] = pair.split('|');
  const actual = ROCKS_BY_KEY[actualKey];
  const guessed = ROCKS_BY_KEY[guessedKey];
  if (!actual || !guessed) return null;
  return `Most common mix-up: ${actual.name} vs ${guessed.name} (${count}×).`;
}
