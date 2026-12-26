import { useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Cpu,
  FileUp,
  Loader2,
  Trash2,
} from 'lucide-react';
import { ROCKS_BY_KEY } from '../data/rocksData.ts';
import type { AiEngine, TfliteModelInfo } from '../types.ts';
import {
  clearSavedTfliteModel,
  installTfliteModel,
  rockKey,
  updateSavedTfliteLabels,
} from '../utils/tfliteRunner.ts';

interface TfliteModelSectionProps {
  engine: AiEngine;
  tfliteInfo: TfliteModelInfo | null;
  onEngineChange: (next: AiEngine) => void;
  onModelChange: (info: TfliteModelInfo | null) => void;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function TfliteModelSection({
  engine,
  tfliteInfo,
  onEngineChange,
  onModelChange,
}: TfliteModelSectionProps) {
  const modelInputRef = useRef<HTMLInputElement | null>(null);
  const labelsInputRef = useRef<HTMLInputElement | null>(null);

  const [pendingModelFile, setPendingModelFile] = useState<File | null>(null);
  const [labelsFileName, setLabelsFileName] = useState<string | null>(null);
  const [labelsText, setLabelsText] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const handleFilesSelected = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setError(null);
    setStatusMessage(null);

    let tfliteFile: File | null = null;
    let labelFile: File | null = null;

    for (const f of Array.from(files)) {
      const lower = f.name.toLowerCase();
      if (lower.endsWith('.tflite')) tfliteFile = f;
      else if (lower.endsWith('.txt')) labelFile = f;
    }

    if (!tfliteFile && !labelFile) {
      setError('Select a .tflite model file (and optionally your labels.txt from Teachable Machine).');
      return;
    }

    let nextLabelsText = labelsText;
    let nextLabelsName = labelsFileName;

    if (labelFile) {
      nextLabelsText = await labelFile.text();
      nextLabelsName = labelFile.name;
      setLabelsText(nextLabelsText);
      setLabelsFileName(nextLabelsName);
    }

    if (tfliteFile) {
      setPendingModelFile(tfliteFile);
      setIsLoading(true);
      try {
        const info = await installTfliteModel(tfliteFile, nextLabelsText, nextLabelsName);
        onModelChange(info);
        onEngineChange('tflite');
        setPendingModelFile(null);
        setStatusMessage(
          `Loaded ${info.fileName} (${info.inputShape[2]}×${info.inputShape[1]}, ${info.outputClasses} classes). Switched scanner to Teachable Machine mode.`
        );
      } catch (err: unknown) {
        setError(
          err instanceof Error
            ? err.message
            : 'Could not compile this .tflite file. Make sure it is a valid TensorFlow Lite image model.'
        );
      } finally {
        setIsLoading(false);
      }
    } else if (labelFile && tfliteInfo) {
      setIsLoading(true);
      try {
        const updated = await updateSavedTfliteLabels(nextLabelsText, nextLabelsName);
        if (updated) {
          onModelChange(updated);
          setStatusMessage(`Updated labels from ${labelFile.name} (${updated.labels.length} labels).`);
        }
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'Could not update labels.');
      } finally {
        setIsLoading(false);
      }
    }
  };

  const handleSaveLabelsText = async () => {
    if (!tfliteInfo) return;
    setError(null);
    setStatusMessage(null);
    setIsLoading(true);
    try {
      const updated = await updateSavedTfliteLabels(labelsText, labelsFileName ?? 'manual labels');
      if (updated) {
        onModelChange(updated);
        setStatusMessage(`Saved ${updated.labels.length} labels to your active TFLite model.`);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not save labels.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleRemoveModel = async () => {
    setIsLoading(true);
    setError(null);
    setStatusMessage(null);
    try {
      await clearSavedTfliteModel();
      onModelChange(null);
      if (engine === 'tflite') onEngineChange('gemini');
      setPendingModelFile(null);
      setLabelsFileName(null);
      setLabelsText('');
      setStatusMessage('Removed saved .tflite model. Scanner returned to Gemini Vision.');
    } finally {
      setIsLoading(false);
    }
  };

  const matchedCatalogCount = tfliteInfo
    ? tfliteInfo.labels.filter((l) => Boolean(ROCKS_BY_KEY[rockKey(l)])).length
    : 0;

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
        <div>
          <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
            <Cpu className="h-4 w-4 text-teal-700" />
            Teachable Machine TensorFlow Lite (.tflite)
          </h2>
          <p className="mt-1 text-xs text-slate-600">
            Upload your exported <span className="font-mono text-slate-800">model_unquant.tflite</span>{' '}
            (or quantized <span className="font-mono text-slate-800">model.tflite</span>) and{' '}
            <span className="font-mono text-slate-800">labels.txt</span>. It runs directly in your
            browser using LiteRT WebAssembly and stays saved locally.
          </p>
        </div>

        {/* Active classifier switch */}
        <div
          className="flex items-center gap-1 rounded-lg bg-slate-100 p-1"
          role="tablist"
          aria-label="Active AI engine"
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
            TFLite model
          </button>
        </div>
      </div>

      {/* Drop zone / upload buttons */}
      <div
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          void handleFilesSelected(e.dataTransfer.files);
        }}
        className="mt-4 flex flex-col items-center justify-center rounded-lg border border-dashed border-slate-300 bg-slate-50 px-4 py-6 text-center"
      >
        {isLoading ? (
          <Loader2 className="mb-2 h-6 w-6 animate-spin text-teal-700" />
        ) : (
          <FileUp className="mb-2 h-6 w-6 text-slate-400" />
        )}
        <p className="text-sm font-medium text-slate-800">
          {pendingModelFile
            ? `Compiling ${pendingModelFile.name}...`
            : 'Drop model_unquant.tflite and labels.txt here'}
        </p>
        <p className="mt-1 text-xs text-slate-500">
          You can select both files together, or upload them one at a time.
        </p>
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            disabled={isLoading}
            onClick={() => modelInputRef.current?.click()}
            className="specimen-focus rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-teal-800 disabled:opacity-50 whitespace-nowrap"
          >
            Upload .tflite &amp; labels.txt
          </button>
          <button
            type="button"
            disabled={isLoading}
            onClick={() => labelsInputRef.current?.click()}
            className="specimen-focus rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-50 whitespace-nowrap"
          >
            Upload labels.txt only
          </button>
        </div>
        <input
          ref={modelInputRef}
          type="file"
          multiple
          accept=".tflite,.txt"
          className="hidden"
          onChange={(e) => {
            void handleFilesSelected(e.target.files);
            e.target.value = '';
          }}
        />
        <input
          ref={labelsInputRef}
          type="file"
          accept=".txt"
          className="hidden"
          onChange={(e) => {
            void handleFilesSelected(e.target.files);
            e.target.value = '';
          }}
        />
      </div>

      {error && (
        <p className="mt-3 flex items-start gap-2 text-xs text-rose-700">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </p>
      )}

      {statusMessage && (
        <p className="mt-3 flex items-start gap-2 text-xs font-medium text-teal-800">
          <Check className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{statusMessage}</span>
        </p>
      )}

      {/* Active loaded model details */}
      {tfliteInfo && (
        <div className="mt-5 space-y-4 rounded-lg border border-slate-200 bg-slate-50/70 p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="grid flex-1 grid-cols-2 gap-3 text-xs sm:grid-cols-4">
              <div>
                <p className="text-slate-500">Model file</p>
                <p className="mt-0.5 truncate font-mono font-semibold text-slate-900">
                  {tfliteInfo.fileName}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Size / dtype</p>
                <p className="mt-0.5 font-mono font-semibold text-slate-900 tabular-nums">
                  {formatBytes(tfliteInfo.fileSizeBytes)} · {tfliteInfo.inputDtype}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Input shape</p>
                <p className="mt-0.5 font-mono font-semibold text-slate-900 tabular-nums">
                  [{tfliteInfo.inputShape.join(', ')}]
                </p>
              </div>
              <div>
                <p className="text-slate-500">Classes matched</p>
                <p className="mt-0.5 font-mono font-semibold text-slate-900 tabular-nums">
                  {matchedCatalogCount} / {tfliteInfo.outputClasses}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void handleRemoveModel()}
              className="specimen-focus inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-rose-700 transition-colors hover:bg-rose-50 whitespace-nowrap"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Remove
            </button>
          </div>

          {tfliteInfo.labels.length !== tfliteInfo.outputClasses && (
            <p className="flex items-start gap-2 text-xs text-amber-800">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>
                The model outputs {tfliteInfo.outputClasses} classes, but {tfliteInfo.labels.length}{' '}
                labels are loaded. Upload the matching <span className="font-mono">labels.txt</span>{' '}
                file so names line up accurately.
              </span>
            </p>
          )}

          <div>
            <p className="text-xs font-medium text-slate-700">Loaded labels</p>
            <p className="mt-1 font-mono text-xs leading-relaxed text-slate-600">
              {tfliteInfo.labels.join(' · ')}
            </p>
          </div>

          {/* Manual label paste editor */}
          <div className="border-t border-slate-200 pt-3">
            <label
              htmlFor="tflite-labels-editor"
              className="block text-xs font-medium text-slate-700"
            >
              Paste or edit <span className="font-mono">labels.txt</span> lines
            </label>
            <textarea
              id="tflite-labels-editor"
              rows={3}
              value={labelsText || tfliteInfo.labels.map((l, i) => `${i} ${l}`).join('\n')}
              onChange={(e) => setLabelsText(e.target.value)}
              className="specimen-focus mt-1.5 w-full resize-y rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-800"
            />
            <button
              type="button"
              disabled={isLoading}
              onClick={() => void handleSaveLabelsText()}
              className="specimen-focus mt-2 rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap"
            >
              Save labels
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
