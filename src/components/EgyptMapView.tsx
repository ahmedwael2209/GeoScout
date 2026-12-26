import { useEffect, useRef, useState } from 'react';
import {
  AdvancedMarker,
  APIProvider,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import { ArrowLeftRight, AlertTriangle, Loader2, MapPin } from 'lucide-react';
import { EGYPT_ROCK_SITES, EGYPT_SITE_BY_KEY, type EgyptRockSite } from '../data/egyptSites.ts';
import { ROCKS_BY_KEY } from '../data/rocksData.ts';
import type { RockGroup } from '../types.ts';
import { SpecimenVisual } from './SpecimenVisual.tsx';

interface EgyptMapViewProps {
  initialRockKey?: string | null;
  onOpenRock: (key: string) => void;
  onCompareWith: (key: string) => void;
}

interface ResolvedLocation {
  lat: number;
  lng: number;
  displayName: string;
  formattedAddress: string;
}

const GROUP_PIN_COLORS: Record<RockGroup, { bg: string; border: string }> = {
  Igneous: { bg: '#b45309', border: '#78350f' },
  Sedimentary: { bg: '#0369a1', border: '#0c4a6e' },
  Metamorphic: { bg: '#0f766e', border: '#134e4a' },
};

const EGYPT_CENTER = { lat: 26.8206, lng: 30.8025 };

interface InnerMapProps {
  selectedSite: EgyptRockSite;
  resolvedByKey: Record<string, ResolvedLocation>;
  onResolved: (rockKey: string, loc: ResolvedLocation) => void;
  onLookupStateChange: (state: { loading: boolean; error: string | null }) => void;
  onSelectRockKey: (key: string) => void;
}

function EgyptMapCanvas({
  selectedSite,
  resolvedByKey,
  onResolved,
  onLookupStateChange,
  onSelectRockKey,
}: InnerMapProps) {
  const map = useMap();
  const placesLib = useMapsLibrary('places');
  const [infoOpenKey, setInfoOpenKey] = useState<string | null>(selectedSite.rockKey);

  const inFlightRef = useRef<{ key: string; promise: Promise<void> } | null>(null);
  const failedKeysRef = useRef<Record<string, boolean>>({});
  const onResolvedRef = useRef(onResolved);
  const onLookupRef = useRef(onLookupStateChange);
  onResolvedRef.current = onResolved;
  onLookupRef.current = onLookupStateChange;

  const activeRockKey = selectedSite.rockKey;
  const searchQuery = selectedSite.searchQuery;
  const available = selectedSite.availableInEgypt;
  const cached = resolvedByKey[activeRockKey];

  useEffect(() => {
    setInfoOpenKey(activeRockKey);
    if (!map) return;
    if (cached) {
      map.panTo({ lat: cached.lat, lng: cached.lng });
      map.setZoom(8);
    } else if (!available) {
      map.panTo(EGYPT_CENTER);
      map.setZoom(6);
    }
  }, [activeRockKey, available, cached, map]);

  useEffect(() => {
    if (!available || !searchQuery || !placesLib || cached || failedKeysRef.current[activeRockKey]) {
      onLookupRef.current({ loading: false, error: null });
      return;
    }
    if (inFlightRef.current?.key === activeRockKey) return;

    let cancelled = false;
    onLookupRef.current({ loading: true, error: null });

    const promise = placesLib.Place.searchByText({
      textQuery: searchQuery,
      fields: ['displayName', 'location', 'formattedAddress'],
      region: 'eg',
    })
      .then(
        (res: {
          places?: Array<{
            location?: { lat: () => number; lng: () => number } | null;
            displayName?: string | null;
            formattedAddress?: string | null;
          }>;
        }) => {
          const place = res.places?.[0];
          if (!place?.location) {
            failedKeysRef.current[activeRockKey] = true;
            if (!cancelled) {
              onLookupRef.current({
                loading: false,
                error: 'Could not find a map pin for this geological locality.',
              });
            }
            return;
          }
        const resolved: ResolvedLocation = {
          lat: place.location.lat(),
          lng: place.location.lng(),
          displayName: place.displayName || selectedSite.siteLabel,
          formattedAddress: place.formattedAddress || selectedSite.regionLabel,
        };
        if (!cancelled) {
          onResolvedRef.current(activeRockKey, resolved);
          onLookupRef.current({ loading: false, error: null });
        }
      })
      .catch((err: unknown) => {
        failedKeysRef.current[activeRockKey] = true;
        const msg = err instanceof Error ? err.message : String(err);
        if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED') || msg.includes('OVER_QUERY_LIMIT')) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        if (!cancelled) {
          onLookupRef.current({
            loading: false,
            error: 'Live map lookup failed. Check your connection or quota and try selecting another site.',
          });
        }
      });

    inFlightRef.current = { key: activeRockKey, promise };
    void promise.finally(() => {
      if (inFlightRef.current?.key === activeRockKey) {
        inFlightRef.current = null;
      }
    });

    return () => {
      cancelled = true;
    };
  }, [activeRockKey, available, cached, placesLib, searchQuery, selectedSite.regionLabel, selectedSite.siteLabel]);

  const resolvedEntries = Object.entries(resolvedByKey);
  const openLoc = infoOpenKey ? resolvedByKey[infoOpenKey] : null;
  const openRock = infoOpenKey ? ROCKS_BY_KEY[infoOpenKey] : null;
  const openSite = infoOpenKey ? EGYPT_SITE_BY_KEY[infoOpenKey] : null;

  return (
    <GoogleMap
      defaultCenter={EGYPT_CENTER}
      defaultZoom={6}
      mapId="DEMO_MAP_ID"
      gestureHandling="greedy"
      internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
      className="h-full w-full"
    >
      {resolvedEntries.map(([key, loc]) => {
        const rock = ROCKS_BY_KEY[key];
        if (!rock) return null;
        const colors = GROUP_PIN_COLORS[rock.group];
        const isSelected = key === activeRockKey;
        return (
          <AdvancedMarker
            key={key}
            position={{ lat: loc.lat, lng: loc.lng }}
            title={`${rock.name} — ${loc.displayName}`}
            zIndex={isSelected ? 20 : 1}
            onClick={() => {
              onSelectRockKey(key);
              setInfoOpenKey(key);
            }}
          >
            <Pin
              background={colors.bg}
              borderColor={colors.border}
              glyphColor="#ffffff"
              scale={isSelected ? 1.25 : 0.95}
            />
          </AdvancedMarker>
        );
      })}

      {openLoc && openRock && openSite && (
        <InfoWindow
          position={{ lat: openLoc.lat, lng: openLoc.lng }}
          pixelOffset={[0, -36]}
          onCloseClick={() => setInfoOpenKey(null)}
        >
          <div className="max-w-[220px] p-1 text-slate-900">
            <p className="text-[11px] font-semibold text-teal-800">{openRock.group}</p>
            <p className="text-sm font-bold">{openRock.name}</p>
            <p className="mt-0.5 text-xs text-slate-700">{openLoc.displayName}</p>
            <p className="mt-0.5 text-[11px] text-slate-500">{openLoc.formattedAddress}</p>
          </div>
        </InfoWindow>
      )}
    </GoogleMap>
  );
}

export function EgyptMapView({ initialRockKey, onOpenRock, onCompareWith }: EgyptMapViewProps) {
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;
  const [selectedKey, setSelectedKey] = useState<string>(
    initialRockKey && EGYPT_SITE_BY_KEY[initialRockKey] ? initialRockKey : 'granite'
  );
  const [resolvedByKey, setResolvedByKey] = useState<Record<string, ResolvedLocation>>({});
  const [lookupState, setLookupState] = useState<{ loading: boolean; error: string | null }>({
    loading: false,
    error: null,
  });

  useEffect(() => {
    if (initialRockKey && EGYPT_SITE_BY_KEY[initialRockKey]) {
      setSelectedKey(initialRockKey);
    }
  }, [initialRockKey]);

  const selectedSite = EGYPT_SITE_BY_KEY[selectedKey] ?? EGYPT_ROCK_SITES[0];
  const selectedRock = ROCKS_BY_KEY[selectedSite.rockKey];
  const resolvedCount = Object.keys(resolvedByKey).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 border-b border-slate-200 pb-6 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Egypt rock quarry map
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Select any rock to locate its documented Egyptian quarry or geological outcrop. Pins
            appear live as you explore.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-amber-700" aria-hidden="true" />
            Igneous
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-sky-700" aria-hidden="true" />
            Sedimentary
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-teal-700" aria-hidden="true" />
            Metamorphic
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Left: Interactive list of 12 rock sites */}
        <div className="max-h-[620px] space-y-2 overflow-y-auto pr-1 lg:col-span-4">
          {EGYPT_ROCK_SITES.map((site) => {
            const rock = ROCKS_BY_KEY[site.rockKey];
            if (!rock) return null;
            const active = site.rockKey === selectedKey;
            const hasPin = Boolean(resolvedByKey[site.rockKey]);
            return (
              <button
                key={site.rockKey}
                type="button"
                onClick={() => setSelectedKey(site.rockKey)}
                className={`specimen-focus flex w-full items-center gap-3 rounded-xl border p-3 text-left transition-colors ${
                  active
                    ? 'border-teal-700 bg-teal-50/50'
                    : 'border-slate-200 bg-white hover:border-teal-500'
                }`}
              >
                <div className="h-12 w-14 shrink-0 overflow-hidden rounded-md bg-slate-100">
                  <SpecimenVisual rock={rock} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-sm font-semibold text-slate-900">{rock.name}</p>
                    {hasPin && <MapPin className="h-3.5 w-3.5 shrink-0 text-teal-700" />}
                  </div>
                  <p className="truncate text-xs text-slate-600">{site.siteLabel}</p>
                  <p className="truncate text-[11px] text-slate-500">
                    {site.availableInEgypt ? site.regionLabel : 'Rare / imported in Egypt'}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Right: Google Map + Selected Rock Site Card */}
        <div className="space-y-4 lg:col-span-8">
          <div className="relative h-[440px] w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
            {apiKey ? (
              <APIProvider apiKey={apiKey} language="en" region="EG">
                <EgyptMapCanvas
                  selectedSite={selectedSite}
                  resolvedByKey={resolvedByKey}
                  onResolved={(key, loc) =>
                    setResolvedByKey((prev) => ({ ...prev, [key]: loc }))
                  }
                  onLookupStateChange={setLookupState}
                  onSelectRockKey={setSelectedKey}
                />
              </APIProvider>
            ) : (
              <div className="flex h-full flex-col items-center justify-center px-6 text-center text-slate-600">
                <MapPin className="mb-2 h-8 w-8 text-slate-400" />
                <p className="text-sm font-semibold text-slate-800">
                  Interactive map requires an internet connection &amp; Google Maps API key
                </p>
                <p className="mt-1 max-w-md text-xs text-slate-500">
                  Browse the documented Egyptian quarry sites in the list on the left — all
                  geological notes remain available offline.
                </p>
              </div>
            )}

            {lookupState.loading && (
              <div className="pointer-events-none absolute top-3 left-3 inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white/95 px-3 py-1.5 text-xs font-medium text-slate-800 shadow-sm">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-teal-700" />
                Locating {selectedSite.siteLabel}...
              </div>
            )}
          </div>

          {lookupState.error && (
            <p className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs text-amber-900">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              {lookupState.error}
            </p>
          )}

          {!selectedSite.availableInEgypt && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-relaxed text-amber-950">
              <span className="font-semibold">{selectedRock?.name} is not a typical Egyptian rock:</span>{' '}
              {selectedSite.note}
            </div>
          )}

          {selectedRock && (
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-medium text-teal-800">
                    {selectedRock.group} · {selectedRock.earthcomm.page}
                    {resolvedCount > 0 ? ` · ${resolvedCount} pinned` : ''}
                  </p>
                  <h2 className="mt-0.5 text-xl font-bold text-slate-900">
                    {selectedRock.name} — {selectedSite.siteLabel}
                  </h2>
                  <p className="text-xs text-slate-500">{selectedSite.regionLabel}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenRock(selectedRock.key)}
                    className="specimen-focus rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                  >
                    Open dossier
                  </button>
                  <button
                    type="button"
                    onClick={() => onCompareWith(selectedRock.key)}
                    className="specimen-focus inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100"
                  >
                    <ArrowLeftRight className="h-3.5 w-3.5" />
                    Compare
                  </button>
                </div>
              </div>

              <p className="mt-3 text-sm leading-relaxed text-slate-700">{selectedSite.note}</p>

              <div className="mt-4 grid grid-cols-1 gap-4 border-t border-slate-100 pt-4 sm:grid-cols-2">
                <div>
                  <p className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
                    All Egypt references
                  </p>
                  <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs leading-relaxed text-slate-700">
                    {selectedRock.locations.egypt.map((loc, idx) => (
                      <li key={idx}>{loc}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <p className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
                    Global locations
                  </p>
                  <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs leading-relaxed text-slate-700">
                    {selectedRock.locations.world.map((loc, idx) => (
                      <li key={idx}>{loc}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
