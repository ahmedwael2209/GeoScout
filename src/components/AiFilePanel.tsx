import { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  FileCode2,
  HardDrive,
  Loader2,
  RotateCcw,
  Upload,
} from 'lucide-react';
import { ALL_ROCK_KEYS, ROCKS } from '../data/rocksData.ts';
import type { AiConfig, AiEngine, ParsedPythonSummary, TfliteModelInfo } from '../types.ts';
import { generateUpdatedAppPy } from '../utils/generateAppPy.ts';
import { TfliteModelSection } from './TfliteModelSection.tsx';

interface AiFilePanelProps {
  aiConfig: AiConfig;
  engine: AiEngine;
  tfliteInfo: TfliteModelInfo | null;
  onEngineChange: (next: AiEngine) => void;
  onModelChange: (info: TfliteModelInfo | null) => void;
  onUpdateConfig: (next: AiConfig) => void;
  onResetConfig: () => void;
}

export function AiFilePanel({
  aiConfig,
  engine,
  tfliteInfo,
  onEngineChange,
  onModelChange,
  onUpdateConfig,
  onResetConfig,
}: AiFilePanelProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploadedName, setUploadedName] = useState<string | null>(null);
  const [pythonText, setPythonText] = useState('');
  const [parsing, setParsing] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);
  const [parsed, setParsed] = useState<ParsedPythonSummary | null>(null);
  const [appliedBanner, setAppliedBanner] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [downloadingPi, setDownloadingPi] = useState(false);
  const [piDownloadError, setPiDownloadError] = useState<string | null>(null);

  const activeRocks = useMemo(
    () => ROCKS.filter((r) => aiConfig.activeKeys.includes(r.key)),
    [aiConfig.activeKeys]
  );

  const generatedPy = useMemo(
    () =>
      generateUpdatedAppPy({
        thresholdPercent: aiConfig.threshold,
        activeRocks: activeRocks.length > 0 ? activeRocks : ROCKS,
        customInstructions: aiConfig.customInstructions,
      }),
    [activeRocks, aiConfig.customInstructions, aiConfig.threshold]
  );

  const toggleRockKey = (key: string) => {
    const exists = aiConfig.activeKeys.includes(key);
    if (exists && aiConfig.activeKeys.length <= 2) {
      return; // Keep at least 2 classes so ranking remains meaningful
    }
    const nextKeys = exists
      ? aiConfig.activeKeys.filter((k) => k !== key)
      : [...aiConfig.activeKeys, key];
    onUpdateConfig({ ...aiConfig, activeKeys: nextKeys });
  };

  const inspectPythonCode = async (code: string, name?: string) => {
    setParsing(true);
    setParseError(null);
    setAppliedBanner(null);
    try {
      const res = await fetch('/api/parse-python-ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code }),
      });
      const data = (await res.json().catch(() => ({}))) as ParsedPythonSummary & { error?: string };
      if (!res.ok) throw new Error(data.error || 'Could not inspect Python file.');
      setParsed(data);
      if (name) setUploadedName(name);
    } catch (err: unknown) {
      setParseError(err instanceof Error ? err.message : 'Unable to parse Python file.');
    } finally {
      setParsing(false);
    }
  };

  const handleUploadFile = async (file: File | undefined) => {
    if (!file) return;
    const text = await file.text();
    setPythonText(text);
    await inspectPythonCode(text, file.name);
  };

  const applyParsedSettings = () => {
    if (!parsed) return;
    const nextThreshold = parsed.detectedThreshold ?? aiConfig.threshold;
    const nextKeys =
      parsed.detectedLabels.length >= 2 ? parsed.detectedLabels : aiConfig.activeKeys;
    const noteLine = uploadedName
      ? `Synced from ${uploadedName}${parsed.detectedModelRef ? ` (${parsed.detectedModelRef})` : ''}`
      : aiConfig.notes;
    onUpdateConfig({
      ...aiConfig,
      threshold: nextThreshold,
      activeKeys: nextKeys,
      notes: noteLine,
    });
    setAppliedBanner(
      `Applied threshold ${nextThreshold}% and ${nextKeys.length} active rock classes to the live scanner.`
    );
  };

  const downloadFile = (filename: string, content: string, mime = 'text/plain;charset=utf-8') => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(generatedPy);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      // Clipboard may be blocked in restricted contexts; download remains available.
    }
  };

  const requirementsContent = [
    'flask',
    'requests',
    'pillow',
    'google-genai',
    'opencv-python',
    '# On Raspberry Pi (no display), use opencv-python-headless instead of opencv-python',
  ].join('\n');

  return (
    <div className="space-y-8">
      {/* Intro row */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            AI Classifier &amp; Python File
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-600">
            Import your modified <span className="font-mono text-slate-800">app.py</span> to sync
            its threshold and rock classes with the live scanner, or download an updated Gemini
            Vision <span className="font-mono text-slate-800">app.py</span> ready to run locally.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            onResetConfig();
            setAppliedBanner(null);
          }}
          className="specimen-focus inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 whitespace-nowrap"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reset defaults
        </button>
      </div>

      {/* Download full offline USB bundle for Raspberry Pi 4B */}
      <section className="rounded-xl border border-teal-200 bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
              <HardDrive className="h-4 w-4 text-teal-700" />
              Raspberry Pi 4B Offline USB Bundle
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              Download the complete offline website (<span className="font-mono text-slate-800">geoscout-raspberry-pi.zip</span>)
              with all 12 rocks, all 12 studio photos, EarthComm Chapter &amp; Section citations,
              LiteRT WebAssembly runtime, your <span className="font-mono text-slate-800">labels.txt</span>,
              and a zero-dependency Python 3 server (<span className="font-mono text-slate-800">start_pi.py</span>).
              No Node.js, TensorFlow, or internet required on the Raspberry Pi.
            </p>
            <ol className="mt-3 list-decimal space-y-1 pl-5 text-xs text-slate-700">
              <li>
                Unzip <span className="font-mono">GeoScout-Pi/</span> onto your USB flash drive and
                drop <span className="font-mono">model_unquant.tflite</span> inside{' '}
                <span className="font-mono">GeoScout-Pi/model/</span>.
              </li>
              <li>
                Plug the USB into your Raspberry Pi 4B and run{' '}
                <span className="font-mono font-semibold text-slate-900">bash run_pi.sh</span>{' '}
                (or <span className="font-mono font-semibold text-slate-900">python3 start_pi.py</span>).
              </li>
              <li>
                Open Chromium at{' '}
                <span className="font-mono font-semibold text-slate-900">http://localhost:5000</span>{' '}
                — your camera and TFLite model load automatically.
              </li>
            </ol>
            {piDownloadError && (
              <p className="mt-2.5 flex items-center gap-1.5 text-xs text-rose-700">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                {piDownloadError}
              </p>
            )}
          </div>

          <button
            type="button"
            disabled={downloadingPi}
            onClick={() => {
              void (async () => {
                setDownloadingPi(true);
                setPiDownloadError(null);
                try {
                  const res = await fetch('/api/download-pi-bundle');
                  if (!res.ok) {
                    const errPayload = (await res.json().catch(() => ({}))) as { error?: string };
                    throw new Error(errPayload.error || `Download failed (${res.status})`);
                  }
                  const blob = await res.blob();
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = 'geoscout-raspberry-pi.zip';
                  document.body.appendChild(a);
                  a.click();
                  a.remove();
                  URL.revokeObjectURL(url);
                } catch (err: unknown) {
                  setPiDownloadError(
                    err instanceof Error ? err.message : 'Unable to download offline ZIP.'
                  );
                } finally {
                  setDownloadingPi(false);
                }
              })();
            }}
            className="specimen-focus inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-teal-800 disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            {downloadingPi ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Download className="h-4 w-4" />
            )}
            {downloadingPi ? 'Packaging ZIP...' : 'Download for Raspberry Pi (.zip)'}
          </button>
        </div>
      </section>

      {/* Upload & activate Teachable Machine TensorFlow Lite (.tflite) */}
      <TfliteModelSection
        engine={engine}
        tfliteInfo={tfliteInfo}
        onEngineChange={onEngineChange}
        onModelChange={onModelChange}
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Live scanner configuration */}
        <div className="space-y-6 lg:col-span-5">
          <section className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="text-sm font-semibold text-slate-900">Live classifier settings</h2>
            {aiConfig.notes && (
              <p className="mt-1 text-xs text-teal-800">{aiConfig.notes}</p>
            )}

            {/* Threshold */}
            <div className="mt-5">
              <div className="flex items-baseline justify-between gap-4">
                <label htmlFor="threshold-range" className="text-xs font-medium text-slate-700">
                  Confidence threshold (<span className="font-mono">GEO_THRESHOLD</span>)
                </label>
                <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                  {aiConfig.threshold}%
                </span>
              </div>
              <input
                id="threshold-range"
                type="range"
                min={30}
                max={95}
                step={5}
                value={aiConfig.threshold}
                onChange={(e) =>
                  onUpdateConfig({ ...aiConfig, threshold: Number(e.target.value) })
                }
                className="mt-2 h-2 w-full cursor-pointer accent-teal-700"
              />
              <p className="mt-1 text-xs text-slate-500">
                Scans below {aiConfig.threshold}% show an uncertainty warning before lab
                verification.
              </p>
            </div>

            {/* Custom instructions */}
            <div className="mt-5 border-t border-slate-100 pt-5">
              <label
                htmlFor="custom-instructions"
                className="block text-xs font-medium text-slate-700"
              >
                Custom identification instructions
              </label>
              <textarea
                id="custom-instructions"
                rows={4}
                value={aiConfig.customInstructions}
                onChange={(e) =>
                  onUpdateConfig({ ...aiConfig, customInstructions: e.target.value })
                }
                placeholder="Example: Prioritize distinguishing basalt from obsidian by luster and fracture shape, and note visible vesicles."
                className="specimen-focus mt-2 w-full resize-y rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400"
              />
            </div>

            {/* Active rock classes */}
            <div className="mt-5 border-t border-slate-100 pt-5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-700">
                  Active rock classes ({aiConfig.activeKeys.length} of {ROCKS.length})
                </span>
                <button
                  type="button"
                  onClick={() => onUpdateConfig({ ...aiConfig, activeKeys: ALL_ROCK_KEYS })}
                  className="text-xs font-medium text-teal-700 hover:underline"
                >
                  Enable all
                </button>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-2">
                {ROCKS.map((rock) => {
                  const checked = aiConfig.activeKeys.includes(rock.key);
                  return (
                    <label
                      key={rock.key}
                      className={`flex cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-2 text-xs transition-colors ${
                        checked
                          ? 'border-teal-200 bg-teal-50/60 text-slate-900'
                          : 'border-slate-200 bg-slate-50 text-slate-500'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleRockKey(rock.key)}
                        className="h-3.5 w-3.5 accent-teal-700"
                      />
                      <span className="truncate font-medium">{rock.name}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          </section>
        </div>

        {/* Right: Replace/import Python file + Export updated app.py */}
        <div className="space-y-6 lg:col-span-7">
          {/* Import modified app.py */}
          <section className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Import your modified Python AI file
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Upload or paste <span className="font-mono">app.py</span> to inspect its settings
                  and sync them into this app.
                </p>
              </div>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="specimen-focus inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-100 whitespace-nowrap"
              >
                <Upload className="h-3.5 w-3.5" />
                Upload .py file
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".py,text/x-python,text/plain"
                className="hidden"
                onChange={(e) => {
                  void handleUploadFile(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
            </div>

            <textarea
              rows={5}
              value={pythonText}
              onChange={(e) => setPythonText(e.target.value)}
              placeholder="Paste your modified app.py contents here, or click Upload .py file above..."
              className="specimen-focus mt-3 w-full resize-y rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-800 placeholder:text-slate-400"
            />

            <div className="mt-3 flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={parsing || !pythonText.trim()}
                onClick={() => void inspectPythonCode(pythonText, uploadedName ?? 'pasted app.py')}
                className="specimen-focus inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap"
              >
                <FileCode2 className="h-3.5 w-3.5" />
                {parsing ? 'Inspecting...' : 'Inspect file'}
              </button>
              {uploadedName && (
                <span className="font-mono text-xs text-slate-500">{uploadedName}</span>
              )}
            </div>

            {parseError && (
              <p className="mt-3 text-xs text-rose-700">{parseError}</p>
            )}

            {parsed && (
              <div className="mt-4 space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs">
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div>
                    <p className="text-slate-500">Backend</p>
                    <p className="mt-0.5 font-mono font-semibold text-slate-900 uppercase">
                      {parsed.fileType}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Threshold</p>
                    <p className="mt-0.5 font-mono font-semibold text-slate-900 tabular-nums">
                      {parsed.detectedThreshold !== null ? `${parsed.detectedThreshold}%` : '—'}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Port / Cam</p>
                    <p className="mt-0.5 font-mono font-semibold text-slate-900 tabular-nums">
                      {parsed.detectedPort ?? '—'} / {parsed.detectedCamIndex ?? '—'}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Lines</p>
                    <p className="mt-0.5 font-mono font-semibold text-slate-900 tabular-nums">
                      {parsed.lineCount}
                    </p>
                  </div>
                </div>

                {parsed.detectedModelRef && (
                  <p className="text-slate-700">
                    Model reference:{' '}
                    <span className="font-mono font-medium text-slate-900">
                      {parsed.detectedModelRef}
                    </span>
                  </p>
                )}

                {parsed.endpoints.length > 0 && (
                  <p className="text-slate-700">
                    Routes:{' '}
                    <span className="font-mono text-slate-900">
                      {parsed.endpoints.join(', ')}
                    </span>
                  </p>
                )}

                {parsed.warnings.map((w, idx) => (
                  <p key={idx} className="flex items-start gap-2 text-amber-800">
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>{w}</span>
                  </p>
                ))}

                <div className="pt-1">
                  <button
                    type="button"
                    onClick={applyParsedSettings}
                    className="specimen-focus inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-teal-800 whitespace-nowrap"
                  >
                    <Check className="h-3.5 w-3.5" />
                    Apply detected settings
                  </button>
                </div>
              </div>
            )}

            {appliedBanner && (
              <p className="mt-3 flex items-center gap-1.5 text-xs font-medium text-teal-800">
                <Check className="h-4 w-4 shrink-0" />
                {appliedBanner}
              </p>
            )}
          </section>

          {/* Download updated Gemini app.py */}
          <section className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Generated <span className="font-mono">app.py</span> (Gemini Vision)
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Synced with your threshold ({aiConfig.threshold}%), {activeRocks.length} active
                  classes, and custom instructions.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleCopyCode()}
                  className="specimen-focus inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 whitespace-nowrap"
                >
                  {copiedCode ? <Check className="h-3.5 w-3.5 text-teal-700" /> : <Copy className="h-3.5 w-3.5" />}
                  {copiedCode ? 'Copied' : 'Copy'}
                </button>
                <button
                  type="button"
                  onClick={() => downloadFile('requirements_app.txt', requirementsContent)}
                  className="specimen-focus inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 whitespace-nowrap"
                >
                  <Download className="h-3.5 w-3.5" />
                  requirements.txt
                </button>
                <button
                  type="button"
                  onClick={() => downloadFile('app.py', generatedPy, 'text/x-python;charset=utf-8')}
                  className="specimen-focus inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-teal-800 whitespace-nowrap"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download app.py
                </button>
              </div>
            </div>

            <pre className="mt-4 max-h-72 overflow-auto rounded-lg border border-slate-200 bg-slate-950 p-4 font-mono text-xs leading-relaxed text-slate-100">
              <code>{generatedPy}</code>
            </pre>
          </section>
        </div>
      </div>
    </div>
  );
}
