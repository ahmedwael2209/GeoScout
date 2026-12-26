import { loadAndCompile, loadLiteRt, Tensor, type CompiledModel } from '@litertjs/core';
import { ROCKS_BY_KEY } from '../data/rocksData.ts';
import type { ScanResult, TfliteModelInfo } from '../types.ts';

const DB_NAME = 'geoscout_tflite_db';
const STORE_NAME = 'models';
const RECORD_KEY = 'active_model';

interface StoredTfliteRecord {
  fileName: string;
  fileSizeBytes: number;
  labelsFileName: string | null;
  labelsText: string;
  bytes: ArrayBuffer;
  savedAt: string;
}

let liteRtReadyPromise: Promise<unknown> | null = null;
let compiledModel: CompiledModel | null = null;
let activeInfo: TfliteModelInfo | null = null;

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open browser model storage.'));
  });
}

async function saveRecord(record: StoredTfliteRecord): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(record, RECORD_KEY);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Could not save TFLite model locally.'));
  });
}

async function loadRecord(): Promise<StoredTfliteRecord | null> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).get(RECORD_KEY);
    req.onsuccess = () => resolve((req.result as StoredTfliteRecord | undefined) ?? null);
    req.onerror = () => reject(req.error ?? new Error('Could not read saved TFLite model.'));
  });
}

async function deleteRecord(): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(RECORD_KEY);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Could not remove saved TFLite model.'));
  });
}

export function rockKey(label: string): string {
  return label.trim().toLowerCase().replace(/\s+/g, '_');
}

export function parseLabelsTxt(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const idx = line.indexOf(' ');
      if (idx > 0) {
        const head = line.slice(0, idx);
        const tail = line.slice(idx + 1).trim();
        if (/^\d+$/.test(head) && tail) {
          return tail;
        }
      }
      return line;
    });
}

async function ensureLiteRtReady(): Promise<void> {
  if (!liteRtReadyPromise) {
    liteRtReadyPromise = loadLiteRt('/wasm/').catch((err) => {
      liteRtReadyPromise = null;
      throw err;
    });
  }
  await liteRtReadyPromise;
}

let compileChain: Promise<unknown> = Promise.resolve();
let restorePromise: Promise<TfliteModelInfo | null> | null = null;

function compileFromRecord(record: StoredTfliteRecord): Promise<TfliteModelInfo> {
  const task = compileChain.then(
    () => compileFromRecordInternal(record),
    () => compileFromRecordInternal(record)
  );
  compileChain = task.catch(() => undefined);
  return task;
}

async function compileFromRecordInternal(record: StoredTfliteRecord): Promise<TfliteModelInfo> {
  await ensureLiteRtReady();

  if (compiledModel) {
    compiledModel.delete();
    compiledModel = null;
  }

  // Copy bytes into a fresh Uint8Array so IndexedDB buffer stays intact.
  const modelBytes = new Uint8Array(record.bytes.slice(0));
  const model = await loadAndCompile(modelBytes, { accelerator: 'wasm' });
  const inputDetails = model.getInputDetails()[0];
  const outputDetails = model.getOutputDetails()[0];

  if (!inputDetails || !outputDetails) {
    model.delete();
    throw new Error('This TFLite file is missing valid input or output tensors.');
  }

  const inputShape = Array.from(inputDetails.shape);
  const outputShape = Array.from(outputDetails.shape);
  const outputClasses = outputShape[outputShape.length - 1] ?? 0;

  if (inputShape.length !== 4 || inputShape[3] !== 3) {
    model.delete();
    throw new Error(
      `Expected an image classification model with input shape [1, H, W, 3], got [${inputShape.join(', ')}].`
    );
  }

  compiledModel = model;

  const parsedLabels = parseLabelsTxt(record.labelsText);
  const finalLabels =
    parsedLabels.length > 0
      ? parsedLabels
      : Array.from({ length: outputClasses }, (_, i) => `Class ${i}`);

  const info: TfliteModelInfo = {
    fileName: record.fileName,
    fileSizeBytes: record.fileSizeBytes,
    labelsFileName: record.labelsFileName,
    labels: finalLabels,
    inputShape,
    inputDtype: inputDetails.dtype,
    outputClasses,
    outputDtype: outputDetails.dtype,
    loadedAt: record.savedAt,
  };

  activeInfo = info;
  return info;
}

export async function restoreSavedTfliteModel(): Promise<TfliteModelInfo | null> {
  if (!restorePromise) {
    restorePromise = (async () => {
      try {
        const record = await loadRecord();
        if (!record) return null;
        return await compileFromRecord(record);
      } catch (err) {
        console.warn('Could not restore saved TFLite model:', err);
        return null;
      } finally {
        restorePromise = null;
      }
    })();
  }
  return restorePromise;
}

let autoloadPromise: Promise<TfliteModelInfo | null> | null = null;

export async function tryAutoloadFromLocalPi(): Promise<TfliteModelInfo | null> {
  if (!autoloadPromise) {
    autoloadPromise = (async () => {
      try {
        let modelFile = 'model_unquant.tflite';
        let modelUrl = '/model/model_unquant.tflite';
        let fileSizeBytes: number | undefined;
        let labelsFile: string | null = 'labels.txt';
        let labelsText = '';

        try {
          const metaRes = await fetch('/api/local-model', { cache: 'no-store' });
          if (metaRes.ok) {
            const meta = (await metaRes.json()) as {
              available?: boolean;
              modelFile?: string;
              modelUrl?: string;
              fileSizeBytes?: number;
              labelsFile?: string | null;
              labelsText?: string;
            };
            if (meta.available && meta.modelUrl && meta.modelFile) {
              modelFile = meta.modelFile;
              modelUrl = meta.modelUrl;
              fileSizeBytes = meta.fileSizeBytes;
              labelsFile = meta.labelsFile ?? null;
              labelsText = meta.labelsText ?? '';
            }
          }
        } catch {
          // Static hosting without /api/local-model — fall through to /model/ files directly.
        }

        const modelRes = await fetch(modelUrl, { cache: 'no-store' });
        if (!modelRes.ok) return null;
        const contentType = (modelRes.headers.get('content-type') || '').toLowerCase();
        if (contentType.includes('text/html')) return null;

        const bytes = await modelRes.arrayBuffer();
        if (bytes.byteLength < 1024) return null;

        if (!labelsText) {
          try {
            const labelsRes = await fetch('/model/labels.txt', { cache: 'no-store' });
            if (labelsRes.ok) {
              const lType = (labelsRes.headers.get('content-type') || '').toLowerCase();
              if (!lType.includes('text/html')) {
                labelsText = await labelsRes.text();
              }
            }
          } catch {
            // Optional labels fallback.
          }
        }

        const record: StoredTfliteRecord = {
          fileName: modelFile,
          fileSizeBytes: fileSizeBytes ?? bytes.byteLength,
          labelsFileName: labelsFile,
          labelsText,
          bytes,
          savedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        };

        return await compileFromRecord(record);
      } catch {
        return null;
      } finally {
        autoloadPromise = null;
      }
    })();
  }
  return autoloadPromise;
}

export async function installTfliteModel(
  modelFile: File,
  labelsText: string,
  labelsFileName: string | null
): Promise<TfliteModelInfo> {
  const bytes = await modelFile.arrayBuffer();
  const record: StoredTfliteRecord = {
    fileName: modelFile.name,
    fileSizeBytes: modelFile.size,
    labelsFileName,
    labelsText,
    bytes,
    savedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
  };

  const info = await compileFromRecord(record);
  try {
    await saveRecord(record);
  } catch (err) {
    console.warn('TFLite model loaded in memory, but browser storage failed:', err);
  }
  return info;
}

export async function updateSavedTfliteLabels(
  labelsText: string,
  labelsFileName: string | null
): Promise<TfliteModelInfo | null> {
  const record = await loadRecord();
  if (!record || !activeInfo) return null;
  const updated: StoredTfliteRecord = {
    ...record,
    labelsText,
    labelsFileName,
  };
  await saveRecord(updated);
  const parsedLabels = parseLabelsTxt(labelsText);
  activeInfo = {
    ...activeInfo,
    labelsFileName,
    labels:
      parsedLabels.length > 0
        ? parsedLabels
        : Array.from({ length: activeInfo.outputClasses }, (_, i) => `Class ${i}`),
  };
  return activeInfo;
}

export async function clearSavedTfliteModel(): Promise<void> {
  if (compiledModel) {
    compiledModel.delete();
    compiledModel = null;
  }
  activeInfo = null;
  try {
    await deleteRecord();
  } catch {
    // Ignore storage cleanup error.
  }
}

function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not decode image for TFLite inference.'));
    img.src = src;
  });
}

function softmax(values: number[]): number[] {
  const maxVal = Math.max(...values);
  const exps = values.map((v) => Math.exp(v - maxVal));
  const sum = exps.reduce((a, b) => a + b, 0) || 1;
  return exps.map((e) => e / sum);
}

export async function classifyWithTflite(
  imageDataUrl: string,
  thresholdPercent: number
): Promise<ScanResult> {
  if (!compiledModel || !activeInfo) {
    throw new Error('No Teachable Machine .tflite model is loaded yet. Upload it in the AI File tab.');
  }

  const startedAt = performance.now();
  const [, height, width] = activeInfo.inputShape;
  const img = await loadHtmlImage(imageDataUrl);

  // Center-square crop & resize, matching Teachable Machine and GeoScout app.py.
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize canvas for image preprocessing.');
  }

  const s = Math.min(img.naturalWidth, img.naturalHeight);
  const sx = (img.naturalWidth - s) / 2;
  const sy = (img.naturalHeight - s) / 2;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, sx, sy, s, s, 0, 0, width, height);

  const rgba = ctx.getImageData(0, 0, width, height).data;
  const pixelCount = width * height;

  let inputTensor: Tensor;
  if (activeInfo.inputDtype === 'uint8') {
    const inputArr = new Uint8Array(pixelCount * 3);
    for (let i = 0, j = 0; i < rgba.length; i += 4, j += 3) {
      inputArr[j] = rgba[i];
      inputArr[j + 1] = rgba[i + 1];
      inputArr[j + 2] = rgba[i + 2];
    }
    inputTensor = new Tensor(inputArr, [1, height, width, 3], 'uint8');
  } else if (activeInfo.inputDtype === 'int8') {
    const inputArr = new Int8Array(pixelCount * 3);
    for (let i = 0, j = 0; i < rgba.length; i += 4, j += 3) {
      inputArr[j] = rgba[i] - 128;
      inputArr[j + 1] = rgba[i + 1] - 128;
      inputArr[j + 2] = rgba[i + 2] - 128;
    }
    inputTensor = new Tensor(inputArr, [1, height, width, 3], 'int8');
  } else {
    const inputArr = new Float32Array(pixelCount * 3);
    for (let i = 0, j = 0; i < rgba.length; i += 4, j += 3) {
      inputArr[j] = rgba[i] / 127.5 - 1.0;
      inputArr[j + 1] = rgba[i + 1] / 127.5 - 1.0;
      inputArr[j + 2] = rgba[i + 2] / 127.5 - 1.0;
    }
    inputTensor = new Tensor(inputArr, [1, height, width, 3], 'float32');
  }

  let outputs: Tensor[] = [];
  try {
    outputs = await compiledModel.run([inputTensor]);
    const outTensor = outputs[0];
    const rawOut = await outTensor.data();

    let probs: number[] = Array.from(rawOut, (v) => Number(v));
    if (activeInfo.outputDtype === 'uint8') {
      probs = probs.map((v) => v / 255);
    } else if (activeInfo.outputDtype === 'int8') {
      probs = probs.map((v) => (v + 128) / 255);
    } else {
      const minVal = Math.min(...probs);
      const maxVal = Math.max(...probs);
      if (minVal < -0.01 || maxVal > 1.01) {
        probs = softmax(probs);
      }
    }

    const order = probs
      .map((p, idx) => ({ idx, p }))
      .sort((a, b) => b.p - a.p)
      .slice(0, 3);

    const results = order.map(({ idx, p }) => {
      const rawLabel = activeInfo?.labels[idx] ?? `Class ${idx}`;
      const k = rockKey(rawLabel);
      const rock = ROCKS_BY_KEY[k];
      return {
        key: k,
        name: rock ? rock.name : rawLabel.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
        confidence: Math.round(Math.max(0, Math.min(100, p * 100)) * 10) / 10,
      };
    });

    const topConf = results[0]?.confidence ?? 0;
    const unsure = topConf < thresholdPercent;
    const elapsedS = Math.round(((performance.now() - startedAt) / 1000) * 100) / 100;

    return {
      results,
      isRock: true,
      unsure,
      threshold: thresholdPercent,
      time_s: elapsedS,
      observedFeatures: [],
      reasoning: `Classified locally in your browser using ${activeInfo.fileName} (${width}x${height} ${activeInfo.inputDtype} input).`,
      model: activeInfo.fileName,
    };
  } finally {
    inputTensor.delete();
    for (const t of outputs) {
      t.delete();
    }
  }
}
