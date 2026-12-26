import { useMemo, useState } from 'react';
import { ArrowLeftRight, FlaskConical, MapPin } from 'lucide-react';
import { ROCKS, ROCKS_BY_KEY } from '../data/rocksData.ts';
import { compareRocks } from '../utils/quizLogic.ts';
import { SpecimenVisual } from './SpecimenVisual.tsx';

interface CompareRocksViewProps {
  initialPair?: [string, string];
  onOpenRock: (key: string) => void;
  onOpenMap: (key: string) => void;
}

const PRESET_PAIRS: Array<[string, string]> = [
  ['granite', 'gneiss'],
  ['limestone', 'marble'],
  ['basalt', 'obsidian'],
  ['sandstone', 'quartzite'],
  ['basalt', 'gabbro'],
  ['conglomerate', 'sandstone'],
];

export function CompareRocksView({
  initialPair = ['limestone', 'marble'],
  onOpenRock,
  onOpenMap,
}: CompareRocksViewProps) {
  const [rockAKey, setRockAKey] = useState(
    ROCKS_BY_KEY[initialPair[0]] ? initialPair[0] : 'limestone'
  );
  const [rockBKey, setRockBKey] = useState(
    ROCKS_BY_KEY[initialPair[1]] && initialPair[1] !== initialPair[0]
      ? initialPair[1]
      : 'marble'
  );

  const rockA = ROCKS_BY_KEY[rockAKey];
  const rockB = ROCKS_BY_KEY[rockBKey];

  const comparison = useMemo(() => {
    if (!rockA || !rockB || rockA.key === rockB.key) return null;
    return compareRocks(rockA, rockB);
  }, [rockA, rockB]);

  const handleSwap = () => {
    const prevA = rockAKey;
    setRockAKey(rockBKey);
    setRockBKey(prevA);
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-200 pb-6">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          Compare any two rocks
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Put two specimens side by side to see why they look similar and the exact lab test that
          separates them.
        </p>

        {/* Tricky look-alike presets */}
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-slate-500">Common mix-ups:</span>
          {PRESET_PAIRS.map(([a, b]) => {
            const active =
              (rockAKey === a && rockBKey === b) || (rockAKey === b && rockBKey === a);
            return (
              <button
                key={`${a}-${b}`}
                type="button"
                onClick={() => {
                  setRockAKey(a);
                  setRockBKey(b);
                }}
                className={`specimen-focus rounded-md border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'border-teal-700 bg-teal-700 text-white'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-teal-600'
                }`}
              >
                {ROCKS_BY_KEY[a]?.name} vs {ROCKS_BY_KEY[b]?.name}
              </button>
            );
          })}
        </div>
      </div>

      {/* Picker bar */}
      <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-end">
        <div className="flex-1">
          <label htmlFor="compare-rock-a" className="block text-xs font-semibold text-slate-600">
            First rock
          </label>
          <select
            id="compare-rock-a"
            value={rockAKey}
            onChange={(e) => setRockAKey(e.target.value)}
            className="specimen-focus mt-1.5 h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-slate-900"
          >
            {ROCKS.map((r) => (
              <option key={r.key} value={r.key}>
                {r.name} ({r.group})
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={handleSwap}
          aria-label="Swap selected rocks"
          className="specimen-focus inline-flex h-11 items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 shrink-0"
        >
          <ArrowLeftRight className="h-4 w-4" />
          Swap
        </button>

        <div className="flex-1">
          <label htmlFor="compare-rock-b" className="block text-xs font-semibold text-slate-600">
            Second rock
          </label>
          <select
            id="compare-rock-b"
            value={rockBKey}
            onChange={(e) => setRockBKey(e.target.value)}
            className="specimen-focus mt-1.5 h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-slate-900"
          >
            {ROCKS.map((r) => (
              <option key={r.key} value={r.key}>
                {r.name} ({r.group})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Same rock warning */}
      {rockAKey === rockBKey && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          Choose two different rocks above to compare their properties side by side.
        </div>
      )}

      {/* Side-by-side specimen cards */}
      {rockA && rockB && comparison && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            {[rockA, rockB].map((rock) => (
              <div
                key={rock.key}
                className="overflow-hidden rounded-xl border border-slate-200 bg-white"
              >
                <div className="aspect-[16/10] w-full overflow-hidden bg-slate-100">
                  <SpecimenVisual rock={rock} />
                </div>
                <div className="p-5">
                  <p className="text-xs font-medium text-slate-500">
                    {rock.group} · {rock.texture} · {rock.earthcomm.page}
                  </p>
                  <h2 className="mt-1 text-xl font-bold tracking-tight text-slate-900">
                    {rock.name}
                  </h2>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                    {rock.description}
                  </p>
                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenRock(rock.key)}
                      className="specimen-focus rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100"
                    >
                      Full dossier
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenMap(rock.key)}
                      className="specimen-focus inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-teal-800 hover:bg-teal-50"
                    >
                      <MapPin className="h-3.5 w-3.5" />
                      Egypt site
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Core insights */}
          <div className="grid grid-cols-1 gap-4 rounded-xl border border-slate-200 bg-white p-6 md:grid-cols-2">
            <div>
              <h3 className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
                Why students confuse them
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-800">
                {comparison.whyConfused}
              </p>
            </div>
            <div>
              <h3 className="text-xs font-semibold tracking-wider text-teal-800 uppercase">
                Key geological difference
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-800">
                {comparison.keyDifference}
              </p>
            </div>
            <div className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50/70 p-4 text-sm text-amber-950 md:col-span-2">
              <FlaskConical className="mt-0.5 h-4 w-4 shrink-0 text-amber-800" />
              <p className="leading-relaxed">
                <span className="font-semibold">Decisive lab test:</span> {comparison.decisiveTest}
              </p>
            </div>
          </div>

          {/* Structured property comparison table */}
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600 uppercase">
                  <th className="px-5 py-3 font-semibold">Property</th>
                  <th className="px-5 py-3 font-semibold text-teal-900">{rockA.name}</th>
                  <th className="px-5 py-3 font-semibold text-slate-900">{rockB.name}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {comparison.rows.map((row) => (
                  <tr key={row.label}>
                    <td className="px-5 py-3.5 font-medium text-slate-500 whitespace-nowrap">
                      {row.label}
                    </td>
                    <td className="px-5 py-3.5 text-slate-900">{row.actualValue}</td>
                    <td className="px-5 py-3.5 text-slate-800">{row.guessedValue}</td>
                  </tr>
                ))}
                <tr>
                  <td className="px-5 py-3.5 font-medium text-slate-500 whitespace-nowrap">
                    Main industrial use
                  </td>
                  <td className="px-5 py-3.5 text-slate-900">{rockA.uses[0]}</td>
                  <td className="px-5 py-3.5 text-slate-800">{rockB.uses[0]}</td>
                </tr>
                <tr>
                  <td className="px-5 py-3.5 font-medium text-slate-500 whitespace-nowrap">
                    What scientists learn
                  </td>
                  <td className="px-5 py-3.5 text-slate-900">{rockA.scientificValue[0]}</td>
                  <td className="px-5 py-3.5 text-slate-800">{rockB.scientificValue[0]}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
