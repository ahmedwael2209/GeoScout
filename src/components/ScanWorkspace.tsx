import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CameraOff,
  Clock,
  Loader2,
  ScanLine,
  Trash2,
  Upload,
} from 'lucide-react';
import { ALL_ROCK_KEYS, ROCKS_BY_KEY } from '../data/rocksData.ts';
import { SPECIMEN_PHOTOS } from '../data/specimenMedia.ts';
import type {
  AiConfig,
  AiEngine,
  ScanHistoryItem,
  ScanMode,
  ScanResult,
  TfliteModelInfo,
} from '../types.ts';
import { classifyWithTflite } from '../utils/tfliteRunner.ts';
import { QuizChallengePanel } from './QuizChallengePanel.tsx';
import { SpecimenVisual } from './SpecimenVisual.tsx';

interface ScanWorkspaceProps {
  aiConfig: AiConfig;
  engine: AiEngine;
  scanMode: ScanMode;
  tfliteInfo: TfliteModelInfo | null;
  onEngineChange: (next: AiEngine) => void;
  onScanModeChange: (next: ScanMode) => void;
  history: ScanHistoryItem[];
  onAddHistory: (item: ScanHistoryItem) => void;
  onClearHistory: () => void;
  onOpenRock: (key: string) => void;
  onOpenAiFile: () => void;
  onOpenMap: (key: string) => void;
  onCompareWith: (key: string) => void;
}

const SAMPLE_KEYS = ALL_ROCK_KEYS;

function readImageAsDataUrl(file: File): Promise<{ dataUrl: string; mimeType: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve({ dataUrl: reader.result, mimeType: file.type || 'image/jpeg' });
      } else {
        reject(new Error('Could not read image file.'));
      }
    };
    reader.onerror = () => reject(new Error('Failed to read selected image file.'));
    reader.readAsDataURL(file);
  });
}

async function fetchAssetAsDataUrl(url: string): Promise<{ dataUrl: string; mimeType: string }> {
  const response = await fetch(url);
  if (!response.ok) throw new Error('Could not load sample image.');
  const blob = await response.blob();
  const mimeType = blob.type || 'image/jpeg';
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve({ dataUrl: reader.result, mimeType });
      else reject(new Error('Could not convert sample image.'));
    };
    reader.onerror = () => reject(new Error('Could not read sample image.'));
    reader.readAsDataURL(blob);
  });
}

export function ScanWorkspace({
  aiConfig,
  engine,
  scanMode,
  tfliteInfo,
  onEngineChange,
  onScanModeChange,
  history,
  onAddHistory,
  onClearHistory,
  onOpenRock,
  onOpenAiFile,
  onOpenMap,
  onCompareWith,
}: ScanWorkspaceProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [result, setResult] = useState<ScanResult | null>(null);
  const [quizRevealed, setQuizRevealed] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  }, []);

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  const startCamera = useCallback(async () => {
    setCameraError(null);
    setScanError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('Live camera is not supported in this browser. Upload a photo instead.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });
      streamRef.current = stream;
      setPreviewUrl(null);
      setCameraActive(true);
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      });
    } catch {
      setCameraError('Camera access was denied or unavailable. You can still upload a photo below.');
      setCameraActive(false);
    }
  }, []);

  const identifyImage = useCallback(
    async (dataUrl: string, mimeType: string) => {
      setIsScanning(true);
      setScanError(null);
      setResult(null);
      setQuizRevealed(false);
      setPreviewUrl(dataUrl);

      try {
        let data: ScanResult;
        if (engine === 'tflite') {
          data = await classifyWithTflite(dataUrl, aiConfig.threshold);
        } else {
          const res = await fetch('/api/identify', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              imageBase64: dataUrl,
              mimeType,
              threshold: aiConfig.threshold,
              activeKeys: aiConfig.activeKeys,
              customInstructions: aiConfig.customInstructions,
            }),
          });
          const payload = (await res.json().catch(() => ({}))) as ScanResult & { error?: string };
          if (!res.ok) {
            throw new Error(payload.error || `Request failed (${res.status})`);
          }
          data = payload;
        }
        setResult(data);
        const top = data.results[0];
        if (top && scanMode === 'identify') {
          onAddHistory({
            id: `${Date.now()}`,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            thumbnail: dataUrl,
            topKey: top.key,
            topName: top.name,
            confidence: top.confidence,
            unsure: data.unsure,
            isRock: data.isRock,
            time_s: data.time_s,
          });
        }
      } catch (err: unknown) {
        setScanError(err instanceof Error ? err.message : 'Unable to identify specimen.');
      } finally {
        setIsScanning(false);
      }
    },
    [aiConfig, engine, onAddHistory, scanMode]
  );

  const captureAndScan = useCallback(async () => {
    const video = videoRef.current;
    if (!video || !cameraActive || video.videoWidth === 0 || video.videoHeight === 0) {
      setScanError('Start the camera first, or upload a specimen photograph.');
      return;
    }
    const side = Math.min(video.videoWidth, video.videoHeight);
    const sx = (video.videoWidth - side) / 2;
    const sy = (video.videoHeight - side) / 2;
    const targetSize = Math.min(896, side);
    const canvas = document.createElement('canvas');
    canvas.width = targetSize;
    canvas.height = targetSize;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, sx, sy, side, side, 0, 0, targetSize, targetSize);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.88);
    await identifyImage(dataUrl, 'image/jpeg');
  }, [cameraActive, identifyImage]);

  const handleFileSelected = useCallback(
    async (file: File | undefined) => {
      if (!file) return;
      if (!file.type.startsWith('image/')) {
        setScanError('Please select a valid image file (JPEG, PNG, or WebP).');
        return;
      }
      stopCamera();
      try {
        const { dataUrl, mimeType } = await readImageAsDataUrl(file);
        await identifyImage(dataUrl, mimeType);
      } catch (err: unknown) {
        setScanError(err instanceof Error ? err.message : 'Could not read image.');
      }
    },
    [identifyImage, stopCamera]
  );

  const handleSampleScan = useCallback(
    async (key: string) => {
      const url = SPECIMEN_PHOTOS[key];
      if (!url) return;
      stopCamera();
      try {
        const { dataUrl, mimeType } = await fetchAssetAsDataUrl(url);
        await identifyImage(dataUrl, mimeType);
      } catch (err: unknown) {
        setScanError(err instanceof Error ? err.message : 'Could not scan sample.');
      }
    },
    [identifyImage, stopCamera]
  );

  const topCandidate = result?.results[0];
  const topCatalogRock =
    result && result.isRock && topCandidate ? ROCKS_BY_KEY[topCandidate.key] ?? null : null;
  const isQuizPendingReveal = Boolean(
    scanMode === 'quiz' && topCatalogRock && !quizRevealed
  );
  const confidentRock =
    result &&
    result.isRock &&
    !result.unsure &&
    topCandidate &&
    (scanMode === 'identify' || quizRevealed)
      ? ROCKS_BY_KEY[topCandidate.key] ?? null
      : null;

  return (
    <div className="space-y-6">
      {/* Engine & scan mode selector bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div className="flex flex-wrap items-center gap-3">
          <div
            className="flex items-center gap-1 rounded-lg bg-slate-100 p-1"
            role="tablist"
            aria-label="Choose scan mode"
          >
            <button
              type="button"
              role="tab"
              aria-selected={scanMode === 'identify'}
              onClick={() => {
                onScanModeChange('identify');
                setQuizRevealed(false);
              }}
              className={`specimen-focus rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                scanMode === 'identify'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Identify
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={scanMode === 'quiz'}
              onClick={() => {
                onScanModeChange('quiz');
                setQuizRevealed(false);
                setResult(null);
              }}
              className={`specimen-focus rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                scanMode === 'quiz'
                  ? 'bg-teal-700 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Quiz Mode
            </button>
          </div>

          <div
            className="flex items-center gap-1 rounded-lg bg-slate-100 p-1"
            role="tablist"
            aria-label="Choose rock identification model"
          >
          <button
            type="button"
            role="tab"
            aria-selected={engine === 'gemini'}
            onClick={() => onEngineChange('gemini')}
            className={`specimen-focus rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              engine === 'gemini'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Gemini Vision
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={engine === 'tflite'}
            disabled={!tfliteInfo}
            onClick={() => onEngineChange('tflite')}
            className={`specimen-focus rounded-md px-3 py-1.5 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap shrink-0 ${
              engine === 'tflite'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Teachable Machine (.tflite)
          </button>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs text-slate-600">
          <span>
            {engine === 'tflite' && tfliteInfo
              ? `Using ${tfliteInfo.fileName} (${tfliteInfo.outputClasses} classes)`
              : tfliteInfo
                ? `Saved model ready: ${tfliteInfo.fileName}`
                : 'No .tflite file uploaded yet'}
          </span>
          <span aria-hidden="true">·</span>
          <button
            type="button"
            onClick={onOpenAiFile}
            className="font-semibold text-teal-700 hover:underline whitespace-nowrap"
          >
            {tfliteInfo ? 'Manage .tflite' : 'Upload .tflite'}
          </button>
        </div>
      </div>

      {/* Main 2-column scanner workbench */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Left: Camera / Image stage */}
        <div className="lg:col-span-7">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragOver(true);
            }}
            onDragLeave={() => setIsDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragOver(false);
              const file = e.dataTransfer.files?.[0];
              void handleFileSelected(file);
            }}
            className={`relative aspect-video w-full overflow-hidden rounded-xl border bg-slate-900 transition-colors ${
              isDragOver ? 'border-teal-500 ring-2 ring-teal-500/40' : 'border-slate-200'
            }`}
          >
            {cameraActive && (
              <>
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="h-full w-full object-cover"
                />
                {/* Center square crop guide mirroring Teachable Machine / GeoScout */}
                <div
                  className="pointer-events-none absolute top-0 bottom-0 left-1/2 aspect-square -translate-x-1/2 border-2 border-dashed border-white/80"
                  aria-hidden="true"
                />
              </>
            )}

            {!cameraActive && previewUrl && (
              <img
                src={previewUrl}
                alt="Specimen under analysis"
                className="h-full w-full bg-slate-950 object-contain"
              />
            )}

            {!cameraActive && !previewUrl && (
              <div className="flex h-full w-full flex-col items-center justify-center px-6 text-center text-slate-300">
                <Camera className="mb-3 h-10 w-10 text-slate-500" />
                <p className="text-base font-medium text-white">
                  Start your camera or upload a specimen photo
                </p>
                <p className="mt-1 max-w-md text-xs text-slate-400">
                  Place the rock under even light inside the center square. JPEG, PNG, and WebP photos
                  can also be dropped here.
                </p>
              </div>
            )}

            {isScanning && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/65 text-white">
                <Loader2 className="mb-2 h-8 w-8 animate-spin text-teal-400" />
                <p className="text-sm font-medium">Analyzing mineral texture and grains...</p>
              </div>
            )}
          </div>

          {cameraError && (
            <p className="mt-2.5 flex items-center gap-2 text-xs text-amber-800">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              {cameraError}
            </p>
          )}

          {/* Controls */}
          <div className="mt-4 flex flex-wrap items-center gap-3">
            {cameraActive ? (
              <>
                <button
                  type="button"
                  onClick={() => void captureAndScan()}
                  disabled={isScanning}
                  className="specimen-focus inline-flex items-center gap-2 rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-teal-800 disabled:opacity-60 whitespace-nowrap"
                >
                  <ScanLine className="h-4 w-4" />
                  {isScanning ? 'Scanning...' : 'Scan'}
                </button>
                <button
                  type="button"
                  onClick={stopCamera}
                  className="specimen-focus inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 whitespace-nowrap"
                >
                  <CameraOff className="h-4 w-4" />
                  Stop camera
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => void startCamera()}
                className="specimen-focus inline-flex items-center gap-2 rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-teal-800 whitespace-nowrap"
              >
                <Camera className="h-4 w-4" />
                Start camera
              </button>
            )}

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isScanning}
              className="specimen-focus inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-100 disabled:opacity-60 whitespace-nowrap"
            >
              <Upload className="h-4 w-4" />
              Upload photo
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                void handleFileSelected(e.target.files?.[0]);
                e.target.value = '';
              }}
            />

            <span className="ml-auto text-xs text-slate-500">
              Threshold <span className="font-mono text-slate-800 tabular-nums">{aiConfig.threshold}%</span>
              <span aria-hidden="true"> · </span>
              <button
                type="button"
                onClick={onOpenAiFile}
                className="font-medium text-teal-700 hover:underline"
              >
                Edit AI settings
              </button>
            </span>
          </div>

          {/* Quick sample picker */}
          <div className="mt-6 border-t border-slate-200 pt-5">
            <p className="text-xs font-medium text-slate-500">
              {scanMode === 'quiz'
                ? 'Or pick a mystery sample specimen (names hidden)'
                : 'Or test the classifier with a reference specimen'}
            </p>
            <div className="mt-3 grid grid-cols-3 gap-2.5 sm:grid-cols-6">
              {SAMPLE_KEYS.map((key, idx) => {
                const rock = ROCKS_BY_KEY[key];
                const disabled = engine === 'gemini' && !aiConfig.activeKeys.includes(key);
                return (
                  <button
                    key={key}
                    type="button"
                    disabled={isScanning || disabled}
                    onClick={() => void handleSampleScan(key)}
                    className="specimen-focus group overflow-hidden rounded-lg border border-slate-200 bg-white text-left transition-colors hover:border-teal-600 disabled:opacity-45"
                  >
                    <div className="aspect-[4/3] w-full overflow-hidden bg-slate-100">
                      <img
                        src={SPECIMEN_PHOTOS[key]}
                        alt={scanMode === 'quiz' ? `Mystery specimen ${idx + 1}` : rock.name}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
                      />
                    </div>
                    <p className="truncate px-2 py-1.5 text-xs font-medium text-slate-800">
                      {scanMode === 'quiz' ? `Sample ${idx + 1}` : rock.name}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right: Identification readout */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-5">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <h2 className="text-sm font-semibold text-slate-900">
              {scanMode === 'quiz' ? 'Quiz challenge' : 'Identification result'}
            </h2>
            {result && !isQuizPendingReveal && (
              <span className="font-mono text-xs text-slate-500 tabular-nums">
                {result.time_s.toFixed(2)} s
              </span>
            )}
          </div>

          {scanError && (
            <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
              <p className="font-medium">Classification error</p>
              <p className="mt-1 text-xs leading-relaxed">{scanError}</p>
            </div>
          )}

          {!scanError && !result && !isScanning && (
            <div className="py-12 text-center">
              <ScanLine className="mx-auto mb-3 h-8 w-8 text-slate-300" />
              <p className="text-sm text-slate-600">
                Press <span className="font-semibold text-slate-900">Scan</span>, upload a photo, or
                select a reference specimen to inspect its top matches.
              </p>
              <p className="mt-2 text-xs text-slate-400">
                {engine === 'tflite' && tfliteInfo
                  ? `Evaluating locally with ${tfliteInfo.fileName} (${tfliteInfo.outputClasses} classes)`
                  : `Evaluating against ${aiConfig.activeKeys.length} active rock classes`}
              </p>
            </div>
          )}

          {!scanError && isScanning && (
            <div className="space-y-4 py-10">
              <div className="h-4 w-32 animate-pulse rounded bg-slate-200" />
              <div className="h-9 w-48 animate-pulse rounded bg-slate-200" />
              <div className="h-2.5 w-full animate-pulse rounded bg-slate-100" />
              <div className="space-y-2 pt-2">
                <div className="h-3 w-full animate-pulse rounded bg-slate-100" />
                <div className="h-3 w-4/5 animate-pulse rounded bg-slate-100" />
              </div>
            </div>
          )}

          {!scanError && result && topCandidate && scanMode === 'quiz' && topCatalogRock && (
            <div className="mt-4">
              <QuizChallengePanel
                actualRock={topCatalogRock}
                confidence={topCandidate.confidence}
                mode="scan"
                previewImageUrl={previewUrl}
                onAnswered={() => {
                  setQuizRevealed(true);
                  if (previewUrl) {
                    onAddHistory({
                      id: `${Date.now()}`,
                      timestamp: new Date().toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      }),
                      thumbnail: previewUrl,
                      topKey: topCandidate.key,
                      topName: topCandidate.name,
                      confidence: topCandidate.confidence,
                      unsure: result.unsure,
                      isRock: result.isRock,
                      time_s: result.time_s,
                    });
                  }
                }}
                onNext={() => {
                  setResult(null);
                  setPreviewUrl(null);
                  setQuizRevealed(false);
                }}
                nextLabel="Scan another rock"
                onOpenRock={onOpenRock}
              />
            </div>
          )}

          {!scanError && result && topCandidate && scanMode === 'quiz' && !topCatalogRock && (
            <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-4 text-xs leading-relaxed text-amber-900">
              <p className="font-semibold">Could not start quiz for this photo</p>
              <p className="mt-1">
                Place one of the 12 GeoScout rocks clearly inside the dashed frame and scan again.
              </p>
            </div>
          )}

          {!scanError && result && topCandidate && scanMode === 'identify' && (
            <div className="mt-4 space-y-5">
              {!result.isRock && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs leading-relaxed text-amber-900">
                  <p className="font-semibold">Not recognized as a rock specimen</p>
                  <p className="mt-0.5">
                    Try placing a single rock sample clearly inside the dashed frame with even
                    lighting.
                  </p>
                </div>
              )}

              {result.isRock && result.unsure && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs leading-relaxed text-amber-900">
                  <p className="font-semibold">
                    Uncertain match (below {result.threshold}% threshold)
                  </p>
                  <p className="mt-0.5">
                    Re-position the rock under brighter, even light or verify its texture closely.
                  </p>
                </div>
              )}

              <div>
                <p className="text-xs text-slate-500">
                  {result.unsure ? 'Closest candidate' : 'Identified as'}
                </p>
                <div className="mt-1 flex items-baseline justify-between gap-4">
                  <h3 className="text-3xl font-bold tracking-tight text-slate-900">
                    {topCandidate.name}
                  </h3>
                  <span className="font-mono text-2xl font-semibold text-teal-800 tabular-nums">
                    {topCandidate.confidence.toFixed(1)}%
                  </span>
                </div>
                <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className={`h-full transition-all duration-300 ${
                      result.unsure ? 'bg-amber-500' : 'bg-teal-700'
                    }`}
                    style={{ width: `${Math.min(100, Math.max(0, topCandidate.confidence))}%` }}
                  />
                </div>
                <div className="mt-4">
                  {ROCKS_BY_KEY[topCandidate.key] ? (
                    <button
                      type="button"
                      onClick={() => onOpenRock(topCandidate.key)}
                      className="specimen-focus rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800 whitespace-nowrap"
                    >
                      Open specimen dossier
                    </button>
                  ) : (
                    <p className="text-xs text-slate-500">
                      Custom label from your uploaded Teachable Machine model.
                    </p>
                  )}
                </div>
              </div>

              {result.reasoning && (
                <div className="border-t border-slate-100 pt-4">
                  <p className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
                    Observation note
                  </p>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-700">
                    {result.reasoning}
                  </p>
                </div>
              )}

              {result.observedFeatures.length > 0 && (
                <div className="border-t border-slate-100 pt-4">
                  <p className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
                    Observed traits
                  </p>
                  <ul className="mt-2 list-disc space-y-1 pl-4 text-sm text-slate-700">
                    {result.observedFeatures.map((feat, i) => (
                      <li key={i}>{feat}</li>
                    ))}
                  </ul>
                </div>
              )}

              {result.results.length > 1 && (
                <div className="border-t border-slate-100 pt-4">
                  <p className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
                    Other candidates
                  </p>
                  <ul className="mt-2 divide-y divide-slate-100">
                    {result.results.slice(1).map((cand) => (
                      <li key={cand.key} className="flex items-center justify-between gap-4 py-2">
                        {ROCKS_BY_KEY[cand.key] ? (
                          <button
                            type="button"
                            onClick={() => onOpenRock(cand.key)}
                            className="text-sm font-medium text-teal-800 hover:underline"
                          >
                            {cand.name}
                          </button>
                        ) : (
                          <span className="text-sm font-medium text-slate-700">{cand.name}</span>
                        )}
                        <span className="font-mono text-xs text-slate-600 tabular-nums">
                          {cand.confidence.toFixed(1)}%
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Automatic detailed report when scan is confident */}
      {confidentRock && topCandidate && (
        <section
          aria-label={`${confidentRock.name} detailed geological report`}
          className="overflow-hidden rounded-xl border border-teal-200 bg-white"
        >
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 bg-teal-50/50 px-6 py-4">
            <div>
              <p className="text-xs font-medium text-teal-800">
                Confident match ·{' '}
                <span className="font-mono tabular-nums">{topCandidate.confidence.toFixed(1)}%</span>
                {' · '}
                {confidentRock.earthcomm.page}
              </p>
              <h2 className="mt-0.5 text-2xl font-bold tracking-tight text-slate-900">
                {confidentRock.name} — Specimen Report
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onOpenMap(confidentRock.key)}
                className="specimen-focus rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-teal-800 whitespace-nowrap"
              >
                Show on Egypt map
              </button>
              <button
                type="button"
                onClick={() => onCompareWith(confidentRock.key)}
                className="specimen-focus rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-100 whitespace-nowrap"
              >
                Compare
              </button>
              <button
                type="button"
                onClick={() => onOpenRock(confidentRock.key)}
                className="specimen-focus rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-100 whitespace-nowrap"
              >
                Open full dossier
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-8 p-6 lg:grid-cols-12">
            {/* Reference photo & core specifications */}
            <div className="space-y-4 lg:col-span-4">
              <div className="aspect-[4/3] w-full overflow-hidden rounded-lg border border-slate-200 bg-slate-100">
                <SpecimenVisual rock={confidentRock} />
              </div>
              <dl className="divide-y divide-slate-100 border-t border-slate-100 text-sm">
                <div className="flex justify-between gap-4 py-2">
                  <dt className="text-slate-500">Group</dt>
                  <dd className="font-medium text-slate-900">{confidentRock.group}</dd>
                </div>
                <div className="flex justify-between gap-4 py-2">
                  <dt className="text-slate-500">Type</dt>
                  <dd className="text-right font-medium text-slate-900">{confidentRock.type}</dd>
                </div>
                <div className="flex justify-between gap-4 py-2">
                  <dt className="text-slate-500">Texture</dt>
                  <dd className="text-right font-medium text-slate-900">{confidentRock.texture}</dd>
                </div>
              </dl>
              <p className="text-xs leading-relaxed text-slate-600">{confidentRock.description}</p>
            </div>

            {/* Structured geological profile */}
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:col-span-8">
              {/* EarthComm location */}
              <div className="sm:col-span-2">
                <h3 className="text-xs font-semibold tracking-wider text-teal-800 uppercase">
                  EarthComm location
                </h3>
                <p className="mt-1.5 text-sm font-semibold text-slate-900">
                  {confidentRock.earthcomm.chapter} · {confidentRock.earthcomm.section} (
                  {confidentRock.earthcomm.page})
                </p>
                <p className="text-xs text-slate-500">{confidentRock.earthcomm.sectionTitle}</p>
                <p className="mt-2 text-sm leading-relaxed text-slate-700">
                  {confidentRock.earthcomm.text}
                </p>
                {confidentRock.earthcomm.secondary && (
                  <p className="mt-1.5 font-mono text-xs text-slate-500">
                    Also referenced in: {confidentRock.earthcomm.secondary}
                  </p>
                )}
              </div>

              {/* Specifications / how to identify */}
              <div className="border-t border-slate-100 pt-4">
                <h3 className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
                  Key properties &amp; clues
                </h3>
                <ul className="mt-2 list-disc space-y-1.5 pl-4 text-sm text-slate-700">
                  {confidentRock.identify.map((tip, idx) => (
                    <li key={idx}>{tip}</li>
                  ))}
                </ul>
              </div>

              {/* Industrial uses */}
              <div className="border-t border-slate-100 pt-4">
                <h3 className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
                  Industrial uses
                </h3>
                <ul className="mt-2 list-disc space-y-1.5 pl-4 text-sm text-slate-700">
                  {confidentRock.uses.map((u, idx) => (
                    <li key={idx}>{u}</li>
                  ))}
                </ul>
              </div>

              {/* Egypt locations */}
              <div className="border-t border-slate-100 pt-4">
                <h3 className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
                  Where it is found in Egypt
                </h3>
                <ul className="mt-2 list-disc space-y-1.5 pl-4 text-sm text-slate-700">
                  {confidentRock.locations.egypt.map((loc, idx) => (
                    <li key={idx}>{loc}</li>
                  ))}
                </ul>
              </div>

              {/* World locations */}
              <div className="border-t border-slate-100 pt-4">
                <h3 className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
                  Where it is found in the world
                </h3>
                <ul className="mt-2 list-disc space-y-1.5 pl-4 text-sm text-slate-700">
                  {confidentRock.locations.world.map((loc, idx) => (
                    <li key={idx}>{loc}</li>
                  ))}
                </ul>
              </div>

              {/* What scientists learn / benefit */}
              <div className="border-t border-slate-100 pt-4 sm:col-span-2">
                <h3 className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
                  What scientists learn from it
                </h3>
                <ul className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2 list-disc pl-4 text-sm text-slate-700">
                  {confidentRock.scientificValue.map((val, idx) => (
                    <li key={idx} className="leading-relaxed">
                      {val}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Recent lab scans */}
      {history.length > 0 && (
        <section className="border-t border-slate-200 pt-6">
          <div className="flex items-center justify-between gap-4">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <Clock className="h-4 w-4 text-slate-500" />
              Recent scans
            </h2>
            <button
              type="button"
              onClick={onClearHistory}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear log
            </button>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5">
            {history.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onOpenRock(item.topKey)}
                className="specimen-focus overflow-hidden rounded-lg border border-slate-200 bg-white text-left transition-colors hover:border-teal-600"
              >
                <div className="aspect-[4/3] w-full overflow-hidden bg-slate-100">
                  <img
                    src={item.thumbnail}
                    alt={item.topName}
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="px-3 py-2">
                  <p className="truncate text-sm font-semibold text-slate-900">{item.topName}</p>
                  <p className="mt-0.5 font-mono text-xs text-slate-500 tabular-nums">
                    {item.confidence.toFixed(1)}% · {item.timestamp}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
