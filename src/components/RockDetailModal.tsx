import { useEffect } from 'react';
import { ExternalLink, ScanLine, X } from 'lucide-react';
import type { RockRecord } from '../types.ts';
import { SpecimenVisual } from './SpecimenVisual.tsx';

interface RockDetailModalProps {
  rock: RockRecord;
  onClose: () => void;
  onGoToScan: () => void;
  onOpenMap?: (key: string) => void;
  onCompareWith?: (key: string) => void;
}

const GROUP_TEXT_COLOR: Record<RockRecord['group'], string> = {
  Igneous: 'text-amber-800',
  Sedimentary: 'text-sky-800',
  Metamorphic: 'text-teal-800',
};

export function RockDetailModal({
  rock,
  onClose,
  onGoToScan,
  onOpenMap,
  onCompareWith,
}: RockDetailModalProps) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const hasEgypt = Boolean(rock.locations?.egypt?.length);
  const hasWorld = Boolean(rock.locations?.world?.length);

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-950/60 p-4 sm:p-8"
      role="dialog"
      aria-modal="true"
      aria-labelledby="rock-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative my-auto w-full max-w-4xl overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
        {/* Top bar */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-5">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-slate-500">
              <span className={GROUP_TEXT_COLOR[rock.group]}>{rock.group}</span>
              <span aria-hidden="true">·</span>
              <span>{rock.type}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono text-slate-600">{rock.texture}</span>
            </div>
            <h2
              id="rock-modal-title"
              className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl"
            >
              {rock.name}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close specimen details"
            className="specimen-focus flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="grid grid-cols-1 gap-8 p-6 lg:grid-cols-12">
          {/* Left media column */}
          <div className="lg:col-span-5">
            <div className="aspect-[4/3] w-full overflow-hidden rounded-lg border border-slate-200 bg-slate-100">
              <SpecimenVisual rock={rock} />
            </div>

            <div className="mt-4 space-y-3 border-t border-slate-100 pt-4 text-sm text-slate-600">
              <div className="flex justify-between gap-4">
                <span className="text-slate-500">Catalog key</span>
                <span className="font-mono text-slate-900">{rock.key}</span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-slate-500">Texture</span>
                <span className="text-right font-medium text-slate-900">{rock.texture}</span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-slate-500">Classification</span>
                <span className="text-right font-medium text-slate-900">{rock.type}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                onClose();
                onGoToScan();
              }}
              className="specimen-focus mt-5 flex w-full items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-teal-800 whitespace-nowrap"
            >
              <ScanLine className="h-4 w-4" />
              Scan a sample
            </button>

            {(onOpenMap || onCompareWith) && (
              <div className="mt-2.5 grid grid-cols-2 gap-2">
                {onOpenMap && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenMap(rock.key);
                    }}
                    className="specimen-focus rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-100 whitespace-nowrap"
                  >
                    Egypt map
                  </button>
                )}
                {onCompareWith && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onCompareWith(rock.key);
                    }}
                    className="specimen-focus rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-100 whitespace-nowrap"
                  >
                    Compare
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Right reference dossier */}
          <div className="space-y-6 lg:col-span-7">
            <section>
              <h3 className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
                Lab description
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-800 sm:text-[15px]">
                {rock.description}
              </p>
              {rock.source && (
                <p className="mt-1.5 text-xs text-slate-500">Source: {rock.source}</p>
              )}
            </section>

            {rock.earthcomm?.text && (
              <section className="border-t border-slate-100 pt-5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="text-xs font-semibold tracking-wider text-teal-800 uppercase">
                    EarthComm curriculum
                  </h3>
                  <span className="font-mono text-xs text-slate-500 tabular-nums">
                    {rock.earthcomm.page}
                  </span>
                </div>
                <p className="mt-1.5 text-sm font-semibold text-slate-900">
                  {rock.earthcomm.chapter} · {rock.earthcomm.section}
                </p>
                <p className="text-xs text-slate-500">{rock.earthcomm.sectionTitle}</p>
                <p className="mt-2.5 text-sm leading-relaxed text-slate-700 sm:text-[15px]">
                  {rock.earthcomm.text}
                </p>
                {rock.earthcomm.secondary && (
                  <p className="mt-2 font-mono text-xs text-slate-500">
                    Also referenced in: {rock.earthcomm.secondary}
                  </p>
                )}
              </section>
            )}

            {rock.scientificValue.length > 0 && (
              <section className="border-t border-slate-100 pt-5">
                <h3 className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
                  What scientists learn from it
                </h3>
                <ul className="mt-2.5 list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-slate-700">
                  {rock.scientificValue.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              </section>
            )}

            {rock.identify && rock.identify.length > 0 && (
              <section className="border-t border-slate-100 pt-5">
                <h3 className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
                  How to tell it apart
                </h3>
                <ul className="mt-2.5 list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-slate-700">
                  {rock.identify.map((tip, idx) => (
                    <li key={idx}>{tip}</li>
                  ))}
                </ul>
              </section>
            )}

            {rock.uses && rock.uses.length > 0 && (
              <section className="border-t border-slate-100 pt-5">
                <h3 className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
                  Industrial uses
                </h3>
                <ul className="mt-2.5 list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-slate-700">
                  {rock.uses.map((use, idx) => (
                    <li key={idx}>{use}</li>
                  ))}
                </ul>
              </section>
            )}

            {(hasEgypt || hasWorld) && (
              <section className="border-t border-slate-100 pt-5">
                <h3 className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
                  Where it is found
                </h3>
                <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {hasEgypt && (
                    <div>
                      <p className="text-xs font-semibold text-slate-900">In Egypt</p>
                      <ul className="mt-1.5 list-disc space-y-1 pl-4 text-sm text-slate-700">
                        {rock.locations!.egypt.map((loc, idx) => (
                          <li key={idx}>{loc}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {hasWorld && (
                    <div>
                      <p className="text-xs font-semibold text-slate-900">Around the world</p>
                      <ul className="mt-1.5 list-disc space-y-1 pl-4 text-sm text-slate-700">
                        {rock.locations!.world.map((loc, idx) => (
                          <li key={idx}>{loc}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </section>
            )}

            {rock.wiki?.extract && (
              <section className="border-t border-slate-100 pt-5">
                <h3 className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
                  Additional reference
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-700">{rock.wiki.extract}</p>
                <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                  <a
                    href={rock.wiki.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-teal-700 hover:text-teal-800 hover:underline"
                  >
                    Wikipedia
                    <ExternalLink className="h-3 w-3" />
                  </a>
                  <span aria-hidden="true">·</span>
                  <a
                    href={rock.wiki.license_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:underline"
                  >
                    {rock.wiki.license}
                  </a>
                  <span aria-hidden="true">·</span>
                  <a
                    href="https://education.americangeosciences.org/publications/earthcomm"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-teal-700 hover:underline"
                  >
                    EarthComm online
                  </a>
                </div>
              </section>
            )}

            {rock.notes_source && (
              <p className="border-t border-slate-100 pt-4 text-xs leading-relaxed text-slate-500">
                {rock.notes_source}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
