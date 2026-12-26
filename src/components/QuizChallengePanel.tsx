import { useEffect, useMemo, useState } from 'react';
import { Award, CheckCircle2, Flame, HelpCircle, Lightbulb, RotateCcw, XCircle } from 'lucide-react';
import { useAuth, type QuizOutcome } from '../context/AuthContext.tsx';
import { ROCKS_BY_KEY } from '../data/rocksData.ts';
import type { BonusQuestion, RockRecord } from '../types.ts';
import {
  buildBonusQuestion,
  buildQuizOptions,
  compareRocks,
  getLevelInfo,
} from '../utils/quizLogic.ts';
import { SpecimenVisual } from './SpecimenVisual.tsx';

interface QuizChallengePanelProps {
  actualRock: RockRecord;
  confidence?: number;
  mode: 'scan' | 'challenge';
  previewImageUrl?: string | null;
  onAnswered?: (correct: boolean, guessedKey: string) => void;
  onNext?: () => void;
  nextLabel?: string;
  onOpenRock: (key: string) => void;
}

export function QuizChallengePanel({
  actualRock,
  confidence = 100,
  mode,
  previewImageUrl,
  onAnswered,
  onNext,
  nextLabel = 'Next rock',
  onOpenRock,
}: QuizChallengePanelProps) {
  const { progress, isGuest, recordQuizAttempt, recordBonusAnswer } = useAuth();
  const levelInfo = getLevelInfo(progress.points);

  const [options, setOptions] = useState<RockRecord[]>(() =>
    buildQuizOptions(actualRock.key, levelInfo.level)
  );
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<QuizOutcome | null>(null);
  const [showHint, setShowHint] = useState(false);
  const [saving, setSaving] = useState(false);
  const [bonusQuestion, setBonusQuestion] = useState<BonusQuestion | null>(null);
  const [bonusChoice, setBonusChoice] = useState<number | null>(null);
  const [bonusLeveledUp, setBonusLeveledUp] = useState<{ level: number; title: string } | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    setOptions(buildQuizOptions(actualRock.key, getLevelInfo(progress.points).level));
    setSelectedKey(null);
    setOutcome(null);
    setShowHint(false);
    setSaving(false);
    setBonusQuestion(null);
    setBonusChoice(null);
    setBonusLeveledUp(null);
    setSubmitError(null);
    // Re-roll choices only when the specimen itself changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [actualRock.key, mode, previewImageUrl]);

  const guessedRock = selectedKey ? ROCKS_BY_KEY[selectedKey] ?? null : null;
  const isCorrect = selectedKey === actualRock.key;

  const comparison = useMemo(() => {
    if (!guessedRock || isCorrect) return null;
    return compareRocks(actualRock, guessedRock);
  }, [actualRock, guessedRock, isCorrect]);

  const handleSelectOption = async (rockKey: string) => {
    if (selectedKey || saving) return;
    setSelectedKey(rockKey);
    setSaving(true);
    setSubmitError(null);
    try {
      const res = await recordQuizAttempt({
        actualKey: actualRock.key,
        guessedKey: rockKey,
        confidence,
        mode,
      });
      setOutcome(res);
      if (rockKey === actualRock.key) {
        setBonusQuestion(buildBonusQuestion(actualRock, res.newLevel));
      }
      onAnswered?.(rockKey === actualRock.key, rockKey);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Could not save quiz answer.');
    } finally {
      setSaving(false);
    }
  };

  const handleBonusSelect = async (idx: number) => {
    if (!bonusQuestion || bonusChoice !== null) return;
    setBonusChoice(idx);
    if (idx === bonusQuestion.correctIndex) {
      try {
        const res = await recordBonusAnswer(bonusQuestion.points);
        if (res.leveledUp) {
          setBonusLeveledUp({ level: res.newLevel, title: res.newTitle });
        }
      } catch (err) {
        console.error('Could not save bonus points:', err);
      }
    }
  };

  return (
    <div className="space-y-5">
      {/* Header status strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div>
          <p className="text-xs font-semibold tracking-wider text-teal-800 uppercase">
            Quiz Mode · Level {levelInfo.level} ({levelInfo.title})
          </p>
          <h3 className="mt-0.5 text-lg font-bold text-slate-900">
            {selectedKey
              ? isCorrect
                ? `Correct! It is ${actualRock.name}`
                : `Not quite — it is ${actualRock.name}`
              : 'What rock is this?'}
          </h3>
        </div>
        <div className="flex items-center gap-3 font-mono text-xs text-slate-600 tabular-nums">
          <span>{progress.points} pts</span>
          {progress.streak > 0 && (
            <span className="inline-flex items-center gap-1 text-amber-700">
              <Flame className="h-3.5 w-3.5" />
              {progress.streak}
            </span>
          )}
        </div>
      </div>

      {/* Hint control before guessing */}
      {!selectedKey && (
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs text-slate-500">
              Choose 1 of {options.length} rocks · +{levelInfo.basePoints} pts
              {progress.streak >= 2 ? ` (+${levelInfo.streakBonus} streak bonus)` : ''}
            </p>
            {levelInfo.hintAllowed ? (
              <button
                type="button"
                onClick={() => setShowHint((v) => !v)}
                className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:underline"
              >
                <Lightbulb className="h-3.5 w-3.5" />
                {showHint ? 'Hide hint' : 'Show hint'}
              </button>
            ) : (
              <span className="text-[11px] text-slate-400">Hints disabled at Lv. {levelInfo.level}</span>
            )}
          </div>
          {showHint && (
            <div className="rounded-lg border border-amber-200 bg-amber-50/70 px-3.5 py-2.5 text-xs text-amber-950">
              <span className="font-semibold">Hint:</span> {actualRock.group} rock ·{' '}
              {actualRock.texture} texture. {actualRock.identify[0]}
            </div>
          )}
        </div>
      )}

      {/* Choice buttons */}
      {!selectedKey && (
        <div
          className={`grid gap-2.5 ${
            options.length >= 8 ? 'grid-cols-2 sm:grid-cols-3' : 'grid-cols-2'
          }`}
        >
          {options.map((opt) => (
            <button
              key={opt.key}
              type="button"
              disabled={saving}
              onClick={() => void handleSelectOption(opt.key)}
              className="specimen-focus flex items-center gap-2.5 rounded-lg border border-slate-200 bg-white px-3.5 py-3 text-left text-sm font-semibold text-slate-900 transition-colors hover:border-teal-600 hover:bg-teal-50/50 disabled:opacity-50"
            >
              <HelpCircle className="h-4 w-4 shrink-0 text-slate-400" />
              <span className="truncate">{opt.name}</span>
            </button>
          ))}
        </div>
      )}

      {submitError && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
          {submitError}
        </div>
      )}

      {/* Outcome Banner */}
      {selectedKey && (
        <div
          className={`rounded-xl border p-4 ${
            isCorrect
              ? 'border-emerald-200 bg-emerald-50/70 text-emerald-950'
              : 'border-rose-200 bg-rose-50/70 text-rose-950'
          }`}
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              {isCorrect ? (
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
              ) : (
                <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-700" />
              )}
              <div>
                <p className="text-sm font-bold">
                  {isCorrect
                    ? `Great eye! +${outcome?.pointsAwarded ?? levelInfo.basePoints} points earned`
                    : `You chose ${guessedRock?.name ?? 'another rock'}, but this is ${actualRock.name}`}
                </p>
                <p className="mt-0.5 text-xs opacity-90">
                  {mode === 'scan'
                    ? `AI confidence: ${confidence.toFixed(1)}% · ${actualRock.earthcomm.page}`
                    : `${actualRock.group} · ${actualRock.texture} · ${actualRock.earthcomm.page}`}
                  {isCorrect && outcome && outcome.streakBonus > 0
                    ? ` · Includes +${outcome.streakBonus} streak bonus!`
                    : ''}
                </p>
              </div>
            </div>

            {isGuest && (
              <span className="text-[11px] font-medium text-slate-700">
                Sign in to save to leaderboard
              </span>
            )}
          </div>

          {outcome?.leveledUp && (
            <div className="mt-3 flex items-center gap-2 rounded-lg border border-teal-300 bg-white px-3 py-2 text-xs font-semibold text-teal-900">
              <Award className="h-4 w-4 text-teal-700" />
              Level Up! You reached Level {outcome.newLevel} — {outcome.newTitle}
            </div>
          )}
        </div>
      )}

      {/* Bonus Follow-up Question when Student Gets the Rock Right */}
      {selectedKey && isCorrect && bonusQuestion && (
        <div className="rounded-xl border border-teal-200 bg-teal-50/40 p-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold tracking-wider text-teal-800 uppercase">
              {bonusQuestion.category}
            </p>
            <span className="font-mono text-xs font-semibold text-teal-800 tabular-nums">
              +{bonusQuestion.points} pts
            </span>
          </div>
          <p className="mt-1.5 text-sm font-semibold text-slate-900">{bonusQuestion.prompt}</p>
          <div className="mt-3 space-y-2">
            {bonusQuestion.options.map((opt, idx) => {
              const answered = bonusChoice !== null;
              const isPicked = bonusChoice === idx;
              const isRight = idx === bonusQuestion.correctIndex;
              let style =
                'border-slate-200 bg-white text-slate-800 hover:border-teal-600 hover:bg-white';
              if (answered) {
                if (isRight) style = 'border-emerald-400 bg-emerald-50 text-emerald-950 font-semibold';
                else if (isPicked) style = 'border-rose-400 bg-rose-50 text-rose-950';
                else style = 'border-slate-200 bg-slate-50 text-slate-500';
              }
              return (
                <button
                  key={idx}
                  type="button"
                  disabled={answered}
                  onClick={() => void handleBonusSelect(idx)}
                  className={`specimen-focus w-full rounded-lg border px-3.5 py-2.5 text-left text-xs leading-relaxed transition-colors ${style}`}
                >
                  {opt}
                </button>
              );
            })}
          </div>
          {bonusChoice !== null && (
            <div className="mt-3 space-y-2 border-t border-teal-200/70 pt-3 text-xs text-slate-700">
              <p>
                <span className="font-semibold text-slate-900">
                  {bonusChoice === bonusQuestion.correctIndex
                    ? `Bonus earned (+${bonusQuestion.points} pts)! `
                    : 'Not quite. '}
                </span>
                {bonusQuestion.explanation}
              </p>
              {bonusLeveledUp && (
                <p className="font-semibold text-teal-800">
                  Level Up! Now Level {bonusLeveledUp.level} — {bonusLeveledUp.title}.
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {/* Detailed Mistake Breakdown & Side-by-Side Comparison */}
      {selectedKey && !isCorrect && guessedRock && comparison && (
        <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-4">
          <div>
            <h4 className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
              Why you might have picked {guessedRock.name}
            </h4>
            <p className="mt-1 text-sm leading-relaxed text-slate-800">{comparison.whyConfused}</p>
          </div>

          <div className="border-t border-slate-100 pt-3">
            <h4 className="text-xs font-semibold tracking-wider text-teal-800 uppercase">
              Key difference
            </h4>
            <p className="mt-1 text-sm leading-relaxed text-slate-800">{comparison.keyDifference}</p>
          </div>

          <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-3 text-xs leading-relaxed text-amber-950">
            <span className="font-semibold">How to tell them apart in the lab:</span>{' '}
            {comparison.decisiveTest}
          </div>

          {/* Side-by-side photos */}
          <div className="grid grid-cols-2 gap-3 pt-1">
            <div className="overflow-hidden rounded-lg border border-emerald-300 bg-emerald-50/30">
              <div className="aspect-[4/3] w-full overflow-hidden bg-slate-100">
                <SpecimenVisual rock={actualRock} />
              </div>
              <div className="px-3 py-2">
                <p className="text-[11px] font-semibold text-emerald-800">Actual rock</p>
                <p className="text-sm font-bold text-slate-900">{actualRock.name}</p>
              </div>
            </div>

            <div className="overflow-hidden rounded-lg border border-rose-300 bg-rose-50/30">
              <div className="aspect-[4/3] w-full overflow-hidden bg-slate-100">
                <SpecimenVisual rock={guessedRock} />
              </div>
              <div className="px-3 py-2">
                <p className="text-[11px] font-semibold text-rose-800">You chose</p>
                <p className="text-sm font-bold text-slate-900">{guessedRock.name}</p>
              </div>
            </div>
          </div>

          {/* Comparison table */}
          <div className="overflow-x-auto border-t border-slate-100 pt-3">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-2 font-medium">Property</th>
                  <th className="px-2 py-2 font-semibold text-emerald-800">{actualRock.name}</th>
                  <th className="py-2 pl-2 font-semibold text-rose-800">{guessedRock.name}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {comparison.rows.map((row) => (
                  <tr key={row.label}>
                    <td className="py-2 pr-2 font-medium text-slate-500 whitespace-nowrap">
                      {row.label}
                    </td>
                    <td className="px-2 py-2 text-slate-800">{row.actualValue}</td>
                    <td className="py-2 pl-2 text-slate-700">{row.guessedValue}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Footer actions after answer */}
      {selectedKey && (
        <div className="flex flex-wrap items-center gap-3 pt-1">
          {onNext && (
            <button
              type="button"
              onClick={onNext}
              className="specimen-focus inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-teal-800"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {nextLabel}
            </button>
          )}
          <button
            type="button"
            onClick={() => onOpenRock(actualRock.key)}
            className="specimen-focus rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-100"
          >
            Open {actualRock.name} dossier
          </button>
          {!isCorrect && guessedRock && (
            <button
              type="button"
              onClick={() => onOpenRock(guessedRock.key)}
              className="specimen-focus rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100"
            >
              Compare {guessedRock.name}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
