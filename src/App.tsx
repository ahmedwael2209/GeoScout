import { useEffect, useMemo, useState } from 'react';
import { Search, LogIn, X } from 'lucide-react';
import { AiFilePanel } from './components/AiFilePanel.tsx';
import { CompareRocksView } from './components/CompareRocksView.tsx';
import { EgyptMapView } from './components/EgyptMapView.tsx';
import { QuizHub } from './components/QuizHub.tsx';
import { RockDetailModal } from './components/RockDetailModal.tsx';
import { ScanWorkspace } from './components/ScanWorkspace.tsx';
import { SpecimenVisual } from './components/SpecimenVisual.tsx';
import { useAuth } from './context/AuthContext.tsx';
import { ALL_ROCK_KEYS, ROCKS, ROCKS_BY_KEY } from './data/rocksData.ts';
import type { AiConfig, AiEngine, AppView, RockGroup, ScanHistoryItem, ScanMode, TfliteModelInfo } from './types.ts';
import { restoreSavedTfliteModel, tryAutoloadFromLocalPi } from './utils/tfliteRunner.ts';

const CONFIG_STORAGE_KEY = 'geoscout_ai_config_v1';
const HISTORY_STORAGE_KEY = 'geoscout_scan_history_v1';
const ENGINE_STORAGE_KEY = 'geoscout_ai_engine_v1';

const DEFAULT_AI_CONFIG: AiConfig = {
  threshold: 60,
  activeKeys: ALL_ROCK_KEYS,
  customInstructions: '',
  notes: '',
};

const GROUPS: Array<'All' | RockGroup> = ['All', 'Igneous', 'Sedimentary', 'Metamorphic'];

const GROUP_TEXT_COLOR: Record<RockGroup, string> = {
  Igneous: 'text-amber-800',
  Sedimentary: 'text-sky-800',
  Metamorphic: 'text-teal-800',
};

function loadStoredConfig(): AiConfig {
  try {
    const raw = localStorage.getItem(CONFIG_STORAGE_KEY);
    if (!raw) return DEFAULT_AI_CONFIG;
    const parsed = JSON.parse(raw) as Partial<AiConfig>;
    const validKeys = Array.isArray(parsed.activeKeys)
      ? parsed.activeKeys.filter((k) => typeof k === 'string' && Boolean(ROCKS_BY_KEY[k]))
      : [];
    return {
      threshold:
        typeof parsed.threshold === 'number' && parsed.threshold >= 30 && parsed.threshold <= 95
          ? parsed.threshold
          : 60,
      activeKeys: validKeys.length >= 2 ? validKeys : ALL_ROCK_KEYS,
      customInstructions:
        typeof parsed.customInstructions === 'string' ? parsed.customInstructions : '',
      notes: typeof parsed.notes === 'string' ? parsed.notes : '',
    };
  } catch {
    return DEFAULT_AI_CONFIG;
  }
}

function loadStoredHistory(): ScanHistoryItem[] {
  try {
    const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, 10) : [];
  } catch {
    return [];
  }
}

export default function App() {
  const { user, progress, isGuest, authBusy, signInGoogle } = useAuth();
  const [view, setView] = useState<AppView>('catalog');
  const [scanMode, setScanMode] = useState<ScanMode>('identify');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeGroup, setActiveGroup] = useState<'All' | RockGroup>('All');
  const [selectedRockKey, setSelectedRockKey] = useState<string | null>(null);
  const [aiConfig, setAiConfig] = useState<AiConfig>(() => loadStoredConfig());
  const [scanHistory, setScanHistory] = useState<ScanHistoryItem[]>(() => loadStoredHistory());
  const [engine, setEngine] = useState<AiEngine>('tflite');
  const [tfliteInfo, setTfliteInfo] = useState<TfliteModelInfo | null>(null);
  const [mapRockKey, setMapRockKey] = useState<string>('granite');
  const [comparePair, setComparePair] = useState<[string, string]>(['limestone', 'marble']);
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);

  useEffect(() => {
    const onQuota = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuota);
  }, []);

  useEffect(() => {
    let active = true;
    void (async () => {
      let restored = await restoreSavedTfliteModel();
      const fromBundled = !restored ? await tryAutoloadFromLocalPi() : null;
      if (fromBundled) restored = fromBundled;
      if (!active) return;
      if (!restored) {
        setEngine('gemini');
        return;
      }
      setTfliteInfo(restored);
      setEngine('tflite');
    })();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(ENGINE_STORAGE_KEY, engine);
    } catch {
      // Ignore storage errors.
    }
  }, [engine]);

  useEffect(() => {
    try {
      localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(aiConfig));
    } catch {
      // Ignore storage quota issues.
    }
  }, [aiConfig]);

  useEffect(() => {
    try {
      localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(scanHistory));
    } catch {
      // Ignore storage quota issues (large data URL thumbnails).
    }
  }, [scanHistory]);

  const filteredRocks = useMemo(() => {
    const words = searchQuery.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return ROCKS.filter((rock) => {
      if (activeGroup !== 'All' && rock.group !== activeGroup) return false;
      return words.every((w) => rock.searchText.includes(w));
    });
  }, [activeGroup, searchQuery]);

  const selectedRock = selectedRockKey ? ROCKS_BY_KEY[selectedRockKey] ?? null : null;

  const handleAddHistory = (item: ScanHistoryItem) => {
    setScanHistory((prev) => [item, ...prev].slice(0, 5));
  };

  const handleClearHistory = () => {
    setScanHistory([]);
    try {
      localStorage.removeItem(HISTORY_STORAGE_KEY);
    } catch {
      // Ignore.
    }
  };

  const handleOpenMap = (key: string) => {
    setMapRockKey(key);
    setView('map');
  };

  const handleCompareWith = (key: string) => {
    const defaultPartner: Record<string, string> = {
      granite: 'gneiss',
      gneiss: 'granite',
      limestone: 'marble',
      marble: 'limestone',
      basalt: 'obsidian',
      obsidian: 'basalt',
      sandstone: 'quartzite',
      quartzite: 'sandstone',
      gabbro: 'basalt',
      andesite: 'basalt',
      conglomerate: 'sandstone',
      pumice: 'limestone',
    };
    setComparePair([key, defaultPartner[key] ?? 'granite']);
    setView('compare');
  };

  const handleComparePair = (a: string, b: string) => {
    setComparePair([a, b]);
    setView('compare');
  };

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      {mapsQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      {/* Top Bar Contract: 3 zones, single row, single-line controls */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-6 px-4 sm:px-6">
          <a
            href="#catalog"
            onClick={(e) => {
              e.preventDefault();
              setView('catalog');
            }}
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            GeoScout
          </a>

          <nav className="flex items-center gap-4 overflow-x-auto text-sm font-medium text-slate-600 sm:gap-5">
            <button
              type="button"
              onClick={() => setView('catalog')}
              className={`border-b-2 py-5 transition-colors whitespace-nowrap shrink-0 ${
                view === 'catalog'
                  ? 'border-teal-700 text-slate-900'
                  : 'border-transparent hover:text-slate-900'
              }`}
            >
              Catalog
            </button>
            <button
              type="button"
              onClick={() => setView('scan')}
              className={`border-b-2 py-5 transition-colors whitespace-nowrap shrink-0 ${
                view === 'scan'
                  ? 'border-teal-700 text-slate-900'
                  : 'border-transparent hover:text-slate-900'
              }`}
            >
              Scan
            </button>
            <button
              type="button"
              onClick={() => setView('quiz')}
              className={`border-b-2 py-5 transition-colors whitespace-nowrap shrink-0 ${
                view === 'quiz'
                  ? 'border-teal-700 text-slate-900'
                  : 'border-transparent hover:text-slate-900'
              }`}
            >
              Quiz
            </button>
            <button
              type="button"
              onClick={() => setView('compare')}
              className={`border-b-2 py-5 transition-colors whitespace-nowrap shrink-0 ${
                view === 'compare'
                  ? 'border-teal-700 text-slate-900'
                  : 'border-transparent hover:text-slate-900'
              }`}
            >
              Compare
            </button>
            <button
              type="button"
              onClick={() => setView('map')}
              className={`border-b-2 py-5 transition-colors whitespace-nowrap shrink-0 ${
                view === 'map'
                  ? 'border-teal-700 text-slate-900'
                  : 'border-transparent hover:text-slate-900'
              }`}
            >
              Egypt Map
            </button>
            <button
              type="button"
              onClick={() => setView('ai-file')}
              className={`border-b-2 py-5 transition-colors whitespace-nowrap shrink-0 ${
                view === 'ai-file'
                  ? 'border-teal-700 text-slate-900'
                  : 'border-transparent hover:text-slate-900'
              }`}
            >
              AI File
            </button>
          </nav>

          {isGuest ? (
            <button
              type="button"
              disabled={authBusy}
              onClick={() => void signInGoogle()}
              className="specimen-focus hidden items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800 disabled:opacity-50 sm:inline-flex whitespace-nowrap shrink-0"
            >
              <LogIn className="h-3.5 w-3.5" />
              Sign in
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setView('quiz')}
              className="specimen-focus hidden items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 transition-colors hover:border-teal-600 sm:inline-flex whitespace-nowrap shrink-0"
            >
              {progress.photoUrl ? (
                <img
                  src={progress.photoUrl}
                  alt={user?.displayName || 'Student'}
                  referrerPolicy="no-referrer"
                  className="h-6 w-6 rounded-full object-cover"
                />
              ) : (
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-teal-50 text-[11px] font-bold text-teal-800">
                  {progress.displayName.slice(0, 1).toUpperCase()}
                </span>
              )}
              <span className="font-mono font-semibold text-teal-800 tabular-nums">
                Lv.{progress.level} · {progress.points} pts
              </span>
            </button>
          )}
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
        {view === 'catalog' && (
          <div className="space-y-6">
            {/* Search & editorial intro */}
            <div className="flex flex-col gap-5 border-b border-slate-200 pb-6 md:flex-row md:items-end md:justify-between">
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                  Rock identification and reference
                </h1>
                <p className="mt-1 text-sm text-slate-600">
                  Search by rock name, group, texture, Egyptian quarry site, or industrial use.
                </p>
              </div>
              <p className="font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap">
                {filteredRocks.length} of {ROCKS.length} specimens
              </p>
            </div>

            {/* Search input + interactive group filter buttons */}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="relative flex-1 sm:max-w-md">
                <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search granite, igneous, glassy, Aswan..."
                  className="specimen-focus h-11 w-full rounded-lg border border-slate-300 bg-white pr-9 pl-10 text-sm text-slate-900 placeholder:text-slate-400"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Clear search"
                    className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-700"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>

              <div
                className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1"
                role="tablist"
                aria-label="Filter rocks by group"
              >
                {GROUPS.map((g) => (
                  <button
                    key={g}
                    type="button"
                    role="tab"
                    aria-selected={activeGroup === g}
                    onClick={() => setActiveGroup(g)}
                    className={`specimen-focus rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      activeGroup === g
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {g}
                  </button>
                ))}
              </div>
            </div>

            {/* Specimen grid */}
            {filteredRocks.length > 0 ? (
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
                {filteredRocks.map((rock) => (
                  <button
                    key={rock.key}
                    type="button"
                    onClick={() => setSelectedRockKey(rock.key)}
                    className="specimen-focus group flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white text-left transition-colors hover:border-teal-600"
                  >
                    <div className="aspect-[4/3] w-full overflow-hidden bg-slate-100">
                      <SpecimenVisual
                        rock={rock}
                        className="transition-transform duration-200 group-hover:scale-[1.03]"
                      />
                    </div>
                    <div className="flex flex-1 flex-col p-4">
                      <div className="flex items-center gap-1.5 text-xs text-slate-500">
                        <span className={`font-medium ${GROUP_TEXT_COLOR[rock.group]}`}>
                          {rock.group}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="truncate">{rock.texture}</span>
                      </div>
                      <h2 className="mt-1 text-base font-semibold tracking-tight text-slate-900">
                        {rock.name}
                      </h2>
                      <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-600">
                        {rock.description}
                      </p>
                      <p className="mt-auto pt-3 font-mono text-[11px] text-slate-500 tabular-nums">
                        {rock.earthcomm.page.split(';')[0]}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
                <p className="text-sm font-medium text-slate-800">
                  No rock specimen matches your search.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setActiveGroup('All');
                  }}
                  className="mt-3 text-xs font-semibold text-teal-700 hover:underline"
                >
                  Clear filters
                </button>
              </div>
            )}
          </div>
        )}

        {view === 'scan' && (
          <ScanWorkspace
            aiConfig={aiConfig}
            engine={engine}
            scanMode={scanMode}
            tfliteInfo={tfliteInfo}
            onEngineChange={setEngine}
            onScanModeChange={setScanMode}
            history={scanHistory}
            onAddHistory={handleAddHistory}
            onClearHistory={handleClearHistory}
            onOpenRock={(key) => {
              if (ROCKS_BY_KEY[key]) setSelectedRockKey(key);
            }}
            onOpenAiFile={() => setView('ai-file')}
            onOpenMap={handleOpenMap}
            onCompareWith={handleCompareWith}
          />
        )}

        {view === 'quiz' && (
          <QuizHub
            onOpenCameraQuiz={() => {
              setScanMode('quiz');
              setView('scan');
            }}
            onOpenRock={(key) => {
              if (ROCKS_BY_KEY[key]) setSelectedRockKey(key);
            }}
            onComparePair={handleComparePair}
          />
        )}

        {view === 'compare' && (
          <CompareRocksView
            key={`${comparePair[0]}-${comparePair[1]}`}
            initialPair={comparePair}
            onOpenRock={(key) => {
              if (ROCKS_BY_KEY[key]) setSelectedRockKey(key);
            }}
            onOpenMap={handleOpenMap}
          />
        )}

        {view === 'map' && (
          <EgyptMapView
            initialRockKey={mapRockKey}
            onOpenRock={(key) => {
              if (ROCKS_BY_KEY[key]) setSelectedRockKey(key);
            }}
            onCompareWith={handleCompareWith}
          />
        )}

        {view === 'ai-file' && (
          <AiFilePanel
            aiConfig={aiConfig}
            engine={engine}
            tfliteInfo={tfliteInfo}
            onEngineChange={setEngine}
            onModelChange={setTfliteInfo}
            onUpdateConfig={setAiConfig}
            onResetConfig={() => setAiConfig(DEFAULT_AI_CONFIG)}
          />
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white py-5">
        <div className="mx-auto max-w-6xl px-4 text-center text-xs text-slate-500 sm:px-6">
          Preliminary identification only. Confirm important geological results in the laboratory.
        </div>
      </footer>

      {selectedRock && (
        <RockDetailModal
          rock={selectedRock}
          onClose={() => setSelectedRockKey(null)}
          onGoToScan={() => setView('scan')}
          onOpenMap={handleOpenMap}
          onCompareWith={handleCompareWith}
        />
      )}
    </div>
  );
}
