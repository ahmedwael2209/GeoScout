import 'dotenv/config';
import { spawn } from 'child_process';
import express from 'express';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import { ALL_ROCK_KEYS, ROCKS, ROCKS_BY_KEY } from './src/data/rocksData.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const MODEL_NAME = 'gemini-helium';
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const DEFAULT_THRESHOLD = 60;

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const app = express();
app.use(express.json({ limit: '12mb' }));

function parsePythonAiSource(code: string) {
  const lines = code.split(/\r?\n/);
  const lower = code.toLowerCase();

  let fileType: 'gemini' | 'tflite' | 'custom' = 'custom';
  if (lower.includes('google.genai') || lower.includes('from google import genai') || lower.includes('interactions.create')) {
    fileType = 'gemini';
  } else if (lower.includes('.tflite') || lower.includes('tflite_runtime') || lower.includes('ai_edge_litert') || lower.includes('teachable machine')) {
    fileType = 'tflite';
  }

  let detectedThreshold: number | null = null;
  const threshEnvMatch = code.match(/GEO_THRESHOLD["']\s*,\s*["']?([0-9]*\.?[0-9]+)["']?/);
  const threshVarMatch = code.match(/^\s*THRESHOLD\s*=\s*(?:float\([^)]*?([0-9]*\.?[0-9]+)[^)]*\)|([0-9]*\.?[0-9]+))/m);
  const rawThresh = threshEnvMatch?.[1] ?? threshVarMatch?.[1] ?? threshVarMatch?.[2];
  if (rawThresh) {
    const val = Number(rawThresh);
    if (Number.isFinite(val)) {
      detectedThreshold = val <= 1 ? Math.round(val * 100) : Math.round(Math.min(99, val));
    }
  }

  let detectedPort: number | null = null;
  const portMatch = code.match(/GEO_PORT["']\s*,\s*["']?(\d{2,5})["']?/);
  if (portMatch) detectedPort = Number(portMatch[1]);

  let detectedCamIndex: number | null = null;
  const camMatch = code.match(/GEO_CAM["']\s*,\s*["']?(\d+)["']?/);
  if (camMatch) detectedCamIndex = Number(camMatch[1]);

  let detectedModelRef: string | null = null;
  const tfliteMatch = code.match(/([a-zA-Z0-9_-]+\.tflite)/);
  const modelEnvMatch = code.match(/GEO_MODEL["']\s*,\s*["']([^"']+)["']/);
  if (modelEnvMatch) {
    detectedModelRef = modelEnvMatch[1];
  } else if (tfliteMatch) {
    detectedModelRef = tfliteMatch[1];
  }

  const endpointMatches = [...code.matchAll(/@app\.route\(\s*["']([^"']+)["']/g)].map((m) => m[1]);
  const endpoints = Array.from(new Set(endpointMatches));

  const detectedLabels: string[] = [];
  const activeBlockMatch = code.match(/ACTIVE_CLASSES\s*=\s*\[([\s\S]*?)\]/);
  if (activeBlockMatch) {
    const quoted = [...activeBlockMatch[1].matchAll(/["']([a-z0-9_]+)["']/gi)].map((m) => m[1].toLowerCase());
    for (const k of quoted) {
      if (ROCKS_BY_KEY[k] && !detectedLabels.includes(k)) detectedLabels.push(k);
    }
  } else {
    for (const k of ALL_ROCK_KEYS) {
      if (lower.includes(`"${k}"`) || lower.includes(`'${k}'`)) {
        detectedLabels.push(k);
      }
    }
  }

  const warnings: string[] = [];
  if (fileType === 'tflite') {
    warnings.push(
      'This file expects a local Teachable Machine .tflite model and labels.txt on disk. In GeoScout web mode, Gemini Vision handles live classification instead.'
    );
  }
  if (!code.trim().includes('/api/identify') && !code.trim().includes('/api/scan')) {
    warnings.push('No /api/identify or /api/scan Flask route was detected in this file.');
  }

  return {
    fileType,
    detectedThreshold,
    detectedPort,
    detectedCamIndex,
    detectedModelRef,
    detectedLabels,
    lineCount: lines.length,
    endpoints,
    warnings,
  };
}

app.get('/api/status', (_req, res) => {
  res.json({
    model_ok: Boolean(process.env.GEMINI_API_KEY),
    model: MODEL_NAME,
    classes: ROCKS.length,
    threshold: DEFAULT_THRESHOLD,
  });
});

app.get('/api/local-model', (_req, res) => {
  const candidates = [
    { dir: path.resolve(__dirname, 'public', 'model'), urlPrefix: '/model' },
    { dir: path.resolve(__dirname, 'dist', 'model'), urlPrefix: '/model' },
    { dir: path.resolve(__dirname, 'public', 'assets', 'aistudio'), urlPrefix: '/assets/aistudio' },
  ];

  for (const { dir, urlPrefix } of candidates) {
    if (!fs.existsSync(dir)) continue;
    const files = fs.readdirSync(dir);
    const modelFile = files.find((f) => f.toLowerCase().endsWith('.tflite'));
    if (!modelFile) continue;

    const safeModelFile = path.basename(modelFile);
    const fullModelPath = path.join(dir, safeModelFile);
    let stat: fs.Stats;
    try {
      stat = fs.statSync(fullModelPath);
      if (!stat.isFile()) continue;
    } catch {
      continue;
    }

    let labelsFile: string | null = null;
    let labelsText = '';
    const sameDirLabels = files.find((f) => /^labels.*\.txt$/i.test(f));
    const fallbackLabelsPath = path.resolve(__dirname, 'public', 'assets', 'aistudio', 'labels_79b88588.txt');

    if (sameDirLabels) {
      labelsFile = path.basename(sameDirLabels);
      labelsText = fs.readFileSync(path.join(dir, labelsFile), 'utf8');
    } else if (fs.existsSync(fallbackLabelsPath)) {
      labelsFile = 'labels.txt';
      labelsText = fs.readFileSync(fallbackLabelsPath, 'utf8');
    }

    res.json({
      available: true,
      modelFile: safeModelFile,
      modelUrl: `${urlPrefix}/${encodeURIComponent(safeModelFile)}`,
      fileSizeBytes: stat.size,
      labelsFile,
      labelsText,
    });
    return;
  }

  res.json({ available: false });
});

app.get('/api/download-pi-bundle', (_req, res) => {
  const distDir = path.resolve(__dirname, 'dist');
  const scriptPath = path.resolve(__dirname, 'scripts', 'pi', 'build_zip.py');
  if (!fs.existsSync(path.join(distDir, 'index.html'))) {
    res.status(503).json({ error: 'Build output (dist/) not found. Rebuild the app first.' });
    return;
  }
  if (!fs.existsSync(scriptPath)) {
    res.status(500).json({ error: 'Packaging script scripts/pi/build_zip.py is missing.' });
    return;
  }

  const outZip = path.join(os.tmpdir(), 'geoscout-raspberry-pi.zip');
  const proc = spawn('python3', [scriptPath, outZip], { stdio: ['ignore', 'ignore', 'pipe'] });
  let stderr = '';
  proc.stderr.on('data', (chunk: Buffer) => {
    stderr += chunk.toString();
  });
  proc.on('error', (err) => {
    if (!res.headersSent) {
      res.status(500).json({ error: `Could not launch python3 packager: ${err.message}` });
    }
  });
  proc.on('close', (code) => {
    if (code !== 0 || !fs.existsSync(outZip)) {
      if (!res.headersSent) {
        res.status(500).json({ error: stderr.trim() || 'Failed to build Raspberry Pi ZIP bundle.' });
      }
      return;
    }
    res.download(outZip, 'geoscout-raspberry-pi.zip', (err) => {
      if (err && !res.headersSent) {
        res.status(500).json({ error: 'Failed while sending ZIP download.' });
      }
    });
  });
});

app.get('/api/rocks', (_req, res) => {
  res.json({ rocks: ROCKS });
});

app.get('/api/rock/:key', (req, res) => {
  const rock = ROCKS_BY_KEY[req.params.key];
  if (!rock) {
    res.status(404).json({ error: 'Unknown rock specimen' });
    return;
  }
  res.json(rock);
});

app.post('/api/parse-python-ai', (req, res) => {
  const code = typeof req.body?.code === 'string' ? req.body.code : '';
  if (!code.trim()) {
    res.status(400).json({ error: 'Paste or upload a Python file first.' });
    return;
  }
  if (code.length > 500_000) {
    res.status(400).json({ error: 'File is too large to inspect (max 500 KB).' });
    return;
  }
  res.json(parsePythonAiSource(code));
});

app.post('/api/identify', async (req, res) => {
  const startedAt = Date.now();
  try {
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error: 'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }

    const imageBase64Raw = typeof req.body?.imageBase64 === 'string' ? req.body.imageBase64.trim() : '';
    const mimeTypeRaw = typeof req.body?.mimeType === 'string' ? req.body.mimeType.trim().toLowerCase() : 'image/jpeg';
    const mimeType = ALLOWED_MIME_TYPES.has(mimeTypeRaw) ? mimeTypeRaw : 'image/jpeg';

    if (!imageBase64Raw) {
      res.status(400).json({ error: 'No image data provided.' });
      return;
    }

    const base64Data = imageBase64Raw.includes(',') ? imageBase64Raw.split(',')[1] : imageBase64Raw;
    if (base64Data.length > 10_000_000) {
      res.status(400).json({ error: 'Image is too large. Please upload an image under 7 MB.' });
      return;
    }

    const rawThreshold = Number(req.body?.threshold);
    const threshold = Number.isFinite(rawThreshold)
      ? Math.max(10, Math.min(99, Math.round(rawThreshold)))
      : DEFAULT_THRESHOLD;

    const requestedKeys: string[] = Array.isArray(req.body?.activeKeys)
      ? req.body.activeKeys.filter((k: unknown): k is string => typeof k === 'string' && Boolean(ROCKS_BY_KEY[k]))
      : [];
    const activeKeys = requestedKeys.length > 0 ? requestedKeys : ALL_ROCK_KEYS;

    const customInstructions =
      typeof req.body?.customInstructions === 'string'
        ? req.body.customInstructions.trim().slice(0, 1200)
        : '';

    const catalogPrompt = activeKeys
      .map((k) => {
        const r = ROCKS_BY_KEY[k];
        const clues = (r.identify ?? []).slice(0, 2).join('; ');
        return `- ${r.key}: ${r.name} | Group: ${r.group} | Texture: ${r.texture} | Desc: ${r.description}${clues ? ` | Clues: ${clues}` : ''}`;
      })
      .join('\n');

    const systemInstruction = [
      'You are GeoScout, a precision geology laboratory rock classifier.',
      'Examine the rock hand specimen photograph carefully for grain size, crystal visibility, color/mafic vs felsic index, banding/foliation, clast angularity vs roundness, vesicles, glassy conchoidal fracture, fossils, and luster.',
      `Only classify against this active list of ${activeKeys.length} GeoScout rock classes:`,
      catalogPrompt,
      customInstructions ? `Additional user classification instructions:\n${customInstructions}` : '',
      'Be honest about confidence: if the specimen is blurry, dark, poorly lit, or ambiguous between two rocks (e.g. basalt vs obsidian, granite vs gneiss, limestone vs marble, conglomerate vs breccia), distribute confidence realistically and explain the ambiguity.',
      'If the image clearly does NOT contain a rock or mineral specimen, set isRock to false and assign low confidence.',
      'Return exactly 3 distinct ranked rock candidates from the active list, ordered highest confidence first.',
    ]
      .filter(Boolean)
      .join('\n');

    const interaction = await ai.interactions.create({
      model: MODEL_NAME,
      system_instruction: systemInstruction,
      input: [
        {
          type: 'image',
          mime_type: mimeType,
          data: base64Data,
        },
        {
          type: 'text',
          text: 'Identify the rock specimen in the center of this image and return the top 3 matches from the GeoScout catalog with confidence scores (0-100), observed physical features, and a brief geological reasoning.',
        },
      ],
      generation_config: { thinking_level: 'low' },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            isRock: { type: 'boolean', description: 'Whether the image actually shows a rock or mineral specimen.' },
            results: {
              type: 'array',
              description: 'Top 3 ranked rock matches from the active GeoScout catalog.',
              items: {
                type: 'object',
                properties: {
                  key: { type: 'string', description: 'Exact rock key from the active catalog list.' },
                  confidence: { type: 'number', description: 'Confidence percentage from 0 to 100.' },
                },
                required: ['key', 'confidence'],
              },
            },
            observedFeatures: {
              type: 'array',
              description: '3 to 5 concise observable geological traits seen in the specimen photo.',
              items: { type: 'string' },
            },
            reasoning: {
              type: 'string',
              description: '1 to 2 concise sentences explaining why the top match fits best and what to verify in the lab.',
            },
          },
          required: ['isRock', 'results', 'observedFeatures', 'reasoning'],
        },
      },
    });

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      res.status(502).json({ error: 'The AI model returned an empty response. Please try again.' });
      return;
    }

    const parsed = JSON.parse(rawText) as {
      isRock?: boolean;
      results?: Array<{ key?: string; confidence?: number }>;
      observedFeatures?: string[];
      reasoning?: string;
    };

    const seen = new Set<string>();
    const normalizedResults: Array<{ key: string; name: string; confidence: number }> = [];

    for (const item of parsed.results ?? []) {
      const k = typeof item.key === 'string' ? item.key.trim().toLowerCase().replace(/\s+/g, '_') : '';
      if (!k || seen.has(k) || !ROCKS_BY_KEY[k]) continue;
      seen.add(k);
      const conf = Number.isFinite(Number(item.confidence))
        ? Math.max(0, Math.min(100, Math.round(Number(item.confidence) * 10) / 10))
        : 0;
      normalizedResults.push({
        key: k,
        name: ROCKS_BY_KEY[k].name,
        confidence: conf,
      });
      if (normalizedResults.length >= 3) break;
    }

    normalizedResults.sort((a, b) => b.confidence - a.confidence);
    const isRock = parsed.isRock !== false;
    const topConfidence = normalizedResults[0]?.confidence ?? 0;
    const unsure = !isRock || normalizedResults.length === 0 || topConfidence < threshold;

    res.json({
      results: normalizedResults,
      isRock,
      unsure,
      threshold,
      time_s: Math.round(((Date.now() - startedAt) / 1000) * 100) / 100,
      observedFeatures: Array.isArray(parsed.observedFeatures)
        ? parsed.observedFeatures.filter((s): s is string => typeof s === 'string').slice(0, 6)
        : [],
      reasoning: typeof parsed.reasoning === 'string' ? parsed.reasoning : '',
      model: MODEL_NAME,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unexpected server error while identifying specimen.';
    console.error('[/api/identify]', message);
    res.status(500).json({ error: message });
  }
});

async function start() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.use((_req, res) => {
      const indexHtml = path.join(distPath, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`GeoScout server listening on http://localhost:${PORT} (model: ${MODEL_NAME})`);
  });
}

start();
