export type RockGroup = 'Igneous' | 'Sedimentary' | 'Metamorphic';

export interface RockWiki {
  title: string;
  extract: string;
  url: string;
  license: string;
  license_url: string;
}

export interface RockEarthComm {
  chapter: string;
  section: string;
  sectionTitle: string;
  text: string;
  page: string;
  secondary?: string;
}

export interface RockLocations {
  egypt: string[];
  world: string[];
}

export interface RockImageCredit {
  file: string;
  credit: string;
  license: string;
  page: string;
}

export interface RockRecord {
  key: string;
  name: string;
  group: RockGroup;
  type: string;
  texture: string;
  description: string;
  source: string;
  uses: string[];
  scientificValue: string[];
  locations: RockLocations;
  identify: string[];
  notes_source?: string;
  earthcomm: RockEarthComm;
  wiki: RockWiki;
  images: RockImageCredit[];
  searchText: string;
}

export interface ClassificationCandidate {
  key: string;
  name: string;
  confidence: number;
}

export interface ScanResult {
  results: ClassificationCandidate[];
  unsure: boolean;
  isRock: boolean;
  threshold: number;
  time_s: number;
  observedFeatures: string[];
  reasoning: string;
  model: string;
}

export interface ScanHistoryItem {
  id: string;
  timestamp: string;
  thumbnail: string;
  topKey: string;
  topName: string;
  confidence: number;
  unsure: boolean;
  isRock: boolean;
  time_s: number;
}

export interface AiConfig {
  threshold: number;
  activeKeys: string[];
  customInstructions: string;
  notes: string;
}

export interface ParsedPythonSummary {
  fileType: 'gemini' | 'tflite' | 'custom';
  detectedThreshold: number | null;
  detectedPort: number | null;
  detectedCamIndex: number | null;
  detectedModelRef: string | null;
  detectedLabels: string[];
  lineCount: number;
  endpoints: string[];
  warnings: string[];
}

export type AiEngine = 'gemini' | 'tflite';

export interface TfliteModelInfo {
  fileName: string;
  fileSizeBytes: number;
  labelsFileName: string | null;
  labels: string[];
  inputShape: number[];
  inputDtype: string;
  outputClasses: number;
  outputDtype: string;
  loadedAt: string;
}

export type AppView = 'catalog' | 'scan' | 'quiz' | 'compare' | 'map' | 'ai-file';

export type ScanMode = 'identify' | 'quiz';

export interface StudentProgress {
  userId: string;
  displayName: string;
  photoUrl: string;
  points: number;
  level: number;
  correctCount: number;
  wrongCount: number;
  streak: number;
  bestStreak: number;
}

export interface QuizAttemptRecord {
  id: string;
  actualKey: string;
  guessedKey: string;
  correct: boolean;
  pointsAwarded: number;
  levelAtAttempt: number;
  confidence: number;
  mode: 'scan' | 'challenge';
  createdAtMs: number;
}

export interface RockComparison {
  whyConfused: string;
  keyDifference: string;
  decisiveTest: string;
  rows: Array<{
    label: string;
    actualValue: string;
    guessedValue: string;
  }>;
}

export interface BonusQuestion {
  prompt: string;
  category: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  points: number;
}

