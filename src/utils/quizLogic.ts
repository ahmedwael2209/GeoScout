import { ALL_ROCK_KEYS, ROCKS, ROCKS_BY_KEY } from '../data/rocksData.ts';
import type { BonusQuestion, RockComparison, RockRecord } from '../types.ts';

export interface LevelInfo {
  level: number;
  title: string;
  minPts: number;
  nextPts: number | null;
  choiceCount: number;
  basePoints: number;
  streakBonus: number;
  progressPercent: number;
  hintAllowed: boolean;
}

export const LEVEL_TIERS: Array<{
  level: number;
  title: string;
  minPts: number;
  choiceCount: number;
  basePoints: number;
  streakBonus: number;
  hintAllowed: boolean;
}> = [
  { level: 1, title: 'Field Rookie', minPts: 0, choiceCount: 4, basePoints: 10, streakBonus: 5, hintAllowed: true },
  { level: 2, title: 'Rock Scout', minPts: 50, choiceCount: 4, basePoints: 15, streakBonus: 5, hintAllowed: true },
  { level: 3, title: 'Lab Analyst', minPts: 120, choiceCount: 6, basePoints: 20, streakBonus: 5, hintAllowed: true },
  { level: 4, title: 'Field Geologist', minPts: 220, choiceCount: 8, basePoints: 25, streakBonus: 5, hintAllowed: false },
  { level: 5, title: 'EarthComm Master', minPts: 350, choiceCount: 12, basePoints: 30, streakBonus: 10, hintAllowed: false },
];

export function getLevelInfo(points: number): LevelInfo {
  const safePts = Math.max(0, Math.floor(points));
  let idx = 0;
  for (let i = 0; i < LEVEL_TIERS.length; i++) {
    if (safePts >= LEVEL_TIERS[i].minPts) idx = i;
  }
  const current = LEVEL_TIERS[idx];
  const next = LEVEL_TIERS[idx + 1] ?? null;
  const progressPercent = next
    ? Math.min(100, Math.max(0, Math.round(((safePts - current.minPts) / (next.minPts - current.minPts)) * 100)))
    : 100;

  return {
    ...current,
    nextPts: next ? next.minPts : null,
    progressPercent,
  };
}

// Rocks students most frequently mix up (ordered closest look-alike first)
const LOOKALIKES: Record<string, string[]> = {
  andesite: ['basalt', 'granite', 'gabbro', 'gneiss'],
  basalt: ['obsidian', 'gabbro', 'andesite', 'gneiss'],
  conglomerate: ['sandstone', 'limestone', 'granite', 'pumice'],
  gabbro: ['basalt', 'granite', 'gneiss', 'andesite'],
  gneiss: ['granite', 'gabbro', 'quartzite', 'marble'],
  granite: ['gneiss', 'gabbro', 'andesite', 'marble'],
  limestone: ['marble', 'sandstone', 'pumice', 'quartzite'],
  marble: ['limestone', 'quartzite', 'granite', 'pumice'],
  obsidian: ['basalt', 'gabbro', 'quartzite', 'andesite'],
  pumice: ['limestone', 'sandstone', 'marble', 'andesite'],
  quartzite: ['sandstone', 'marble', 'limestone', 'gneiss'],
  sandstone: ['quartzite', 'limestone', 'conglomerate', 'pumice'],
};

interface PairInsight {
  whyConfused: string;
  keyDifference: string;
  decisiveTest: string;
}

const PAIR_INSIGHTS: Record<string, PairInsight> = {
  'andesite|basalt': {
    whyConfused: 'Both are fine-grained volcanic (extrusive) rocks with dark-to-grey colors where individual groundmass crystals are too small to see.',
    keyDifference: 'Basalt is much darker (charcoal to black) and iron-rich, while andesite is medium grey, brownish, or purplish and often shows scattered white plagioclase or dark hornblende phenocrysts.',
    decisiveTest: 'Compare overall shade and check for larger white-and-black specks (porphyritic phenocrysts) sitting inside a grey fine-grained matrix.',
  },
  'basalt|obsidian': {
    whyConfused: 'Both are black volcanic rocks formed from lava cooling rapidly at Earth’s surface with no visible mineral grains.',
    keyDifference: 'Basalt is dull, matte, and fine-grained (microscopic crystals), whereas obsidian is true volcanic glass with a mirror-like shine and smooth curved (conchoidal) fractures.',
    decisiveTest: 'Tilt the specimen under bright light: obsidian reflects light like dark glass and breaks into razor-sharp curved edges; basalt looks stony and dull.',
  },
  'basalt|gabbro': {
    whyConfused: 'Basalt and gabbro share the exact same chemical and mineral composition (rich in iron, magnesium, plagioclase, and pyroxene) and dark color.',
    keyDifference: 'Cooling rate separates them: basalt cooled quickly at the surface (tiny invisible crystals), while gabbro cooled slowly underground (large visible crystals).',
    decisiveTest: 'Inspect closely without a lens: if you can clearly see interlocking dark and grey crystals, it is gabbro; if it looks smooth and uniform, it is basalt.',
  },
  'granite|gneiss': {
    whyConfused: 'Both are coarse-grained, light-to-speckled rocks made largely of quartz, feldspar, and dark mica or hornblende.',
    keyDifference: 'Granite crystals are arranged randomly with no layering (igneous). Gneiss has been squeezed under intense heat and pressure so its minerals separate into alternating light and dark bands (metamorphic).',
    decisiveTest: 'Look for stripes or wavy layers across the rock: clear light/dark banding means gneiss; evenly scrambled salt-and-pepper crystals mean granite.',
  },
  'gabbro|granite': {
    whyConfused: 'Both are coarse-grained intrusive igneous rocks formed slowly underground with clearly visible interlocking crystals.',
    keyDifference: 'Granite is light-colored (pink, white, or light grey) and rich in quartz and feldspar. Gabbro is dark grey-black to green-black and contains no quartz.',
    decisiveTest: 'Check the color index and quartz presence: mostly light minerals with glassy grey quartz indicates granite; mostly dark minerals with zero quartz indicates gabbro.',
  },
  'limestone|marble': {
    whyConfused: 'Both are made of the exact same mineral (calcium carbonate / calcite), are soft enough to scratch with a steel knife, and fizz with dilute acid.',
    keyDifference: 'Marble is metamorphosed limestone: heat and pressure recrystallized the calcite into sparkling, sugary interlocking crystals and erased all fossils.',
    decisiveTest: 'Examine the broken surface in bright light: marble sparkles with visible sugar-like crystals and often has swirling veins; limestone looks duller and may show shells or fossils.',
  },
  'limestone|sandstone': {
    whyConfused: 'Both are light-colored sedimentary rocks (cream, tan, yellow, or grey) commonly found in flat layers in Egypt.',
    keyDifference: 'Limestone is made of soft chemical/biological calcite; sandstone is made of gritty sand-sized silicate (mostly quartz) grains cemented together.',
    decisiveTest: 'Run your thumb across the surface and test hardness: sandstone feels gritty like sandpaper and resists a weak acid fizz; limestone feels smoother and fizzes with dilute acid (teacher-supervised).',
  },
  'quartzite|sandstone': {
    whyConfused: 'Quartzite forms directly from quartz sandstone, so both can share pale, pink, tan, or red iron-stained colors.',
    keyDifference: 'In sandstone, sand grains are simply cemented together, so it breaks around the grains and feels gritty. In quartzite, heat and pressure fused the grains into a rock-solid glassy mosaic.',
    decisiveTest: 'Try a hardness/surface test: a steel knife scratches sandstone and dislodges sand grains; quartzite is harder than steel, resists scratching, and breaks smoothly right through the grains.',
  },
  'marble|quartzite': {
    whyConfused: 'Both are light-colored, non-foliated, crystalline metamorphic rocks with a sparkling appearance.',
    keyDifference: 'Marble is made of soft calcite (Mohs hardness ~3); quartzite is made of very hard quartz (Mohs hardness ~7).',
    decisiveTest: 'Scratch test (or teacher-supervised acid test): a steel knife easily scratches marble and acid makes it fizz. Quartzite scratches glass, resists steel, and never fizzes.',
  },
  'conglomerate|sandstone': {
    whyConfused: 'Both are clastic sedimentary rocks made of worn mineral and rock fragments cemented together by water or air deposition.',
    keyDifference: 'Grain size is the decisive rule: sandstone contains sand-sized grains (smaller than 2 mm), whereas conglomerate contains rounded pebbles and cobbles larger than 2 mm.',
    decisiveTest: 'Measure the largest fragments: visible rounded gravel or pebbles set inside finer sand/mud means conglomerate; uniform gritty sand grains mean sandstone.',
  },
  'limestone|pumice': {
    whyConfused: 'Both are pale (white, cream, or light grey) rocks with rough textures that can look somewhat chalky or pitted in a photo.',
    keyDifference: 'Limestone is a dense sedimentary rock formed in shallow seas; pumice is an ultra-light volcanic glass froth packed with trapped gas bubbles.',
    decisiveTest: 'Weigh it in your hand (or place it in water): pumice feels shockingly light and often floats; limestone feels dense, heavy, and sinks immediately.',
  },
  'andesite|granite': {
    whyConfused: 'Both can look light-to-medium grey with visible speckles of white feldspar and dark hornblende/mica.',
    keyDifference: 'Granite is entirely coarse-grained with visible quartz crystals. Andesite has a fine-grained (aphanitic) grey background where only some larger phenocrysts stand out.',
    decisiveTest: 'Look between the white and dark specks: if the background is smooth/dusty grey you cannot resolve into crystals, it is andesite; if every millimeter shows interlocking crystals, it is granite.',
  },
};

function pairKey(a: string, b: string): string {
  return [a, b].sort().join('|');
}

function getFormationSummary(rock: RockRecord): string {
  if (rock.type.includes('Extrusive')) return 'Fast cooling lava at Earth’s surface';
  if (rock.type.includes('Intrusive')) return 'Slow cooling magma deep underground';
  if (rock.type.includes('Clastic')) return 'Cemented fragments deposited by water or wind';
  if (rock.type.includes('Chemical')) return 'Calcite precipitated from warm shallow seas';
  if (rock.type.includes('Foliated')) return 'High heat & directed pressure during mountain building';
  return 'Heat & pressure recrystallizing a parent rock';
}

export function compareRocks(actual: RockRecord, guessed: RockRecord): RockComparison {
  const curated = PAIR_INSIGHTS[pairKey(actual.key, guessed.key)];
  const sameGroup = actual.group === guessed.group;

  const whyConfused = curated
    ? curated.whyConfused
    : sameGroup
      ? `Both ${actual.name} and ${guessed.name} belong to the ${actual.group} group, so they share a related formation setting and overlapping color or mineral cues.`
      : `In a photo without a hand lens or weight test, ${actual.name} (${actual.texture.toLowerCase()}) and ${guessed.name} (${guessed.texture.toLowerCase()}) can resemble each other in overall shade or surface roughness.`;

  const keyDifference = curated
    ? curated.keyDifference
    : `${actual.name} is ${actual.type.toLowerCase()} with a ${actual.texture.toLowerCase()} texture, whereas ${guessed.name} is ${guessed.type.toLowerCase()} with a ${guessed.texture.toLowerCase()} texture.`;

  const decisiveTest = curated
    ? curated.decisiveTest
    : `Check ${actual.name}'s primary clue: ${actual.identify[0]}. Contrast that with ${guessed.name}: ${guessed.identify[0]}.`;

  return {
    whyConfused,
    keyDifference,
    decisiveTest,
    rows: [
      { label: 'Group', actualValue: actual.group, guessedValue: guessed.group },
      { label: 'Type', actualValue: actual.type, guessedValue: guessed.type },
      { label: 'Texture', actualValue: actual.texture, guessedValue: guessed.texture },
      { label: 'How it forms', actualValue: getFormationSummary(actual), guessedValue: getFormationSummary(guessed) },
      { label: 'Top lab clue', actualValue: actual.identify[0] ?? '—', guessedValue: guessed.identify[0] ?? '—' },
      { label: 'Egypt site', actualValue: actual.locations.egypt[0] ?? '—', guessedValue: guessed.locations.egypt[0] ?? '—' },
      { label: 'EarthComm', actualValue: actual.earthcomm.page, guessedValue: guessed.earthcomm.page },
    ],
  };
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function buildQuizOptions(actualKey: string, level: number): RockRecord[] {
  const info = getLevelInfo(
    LEVEL_TIERS.find((t) => t.level === Math.min(5, Math.max(1, level)))?.minPts ?? 0
  );
  const count = Math.min(ALL_ROCK_KEYS.length, info.choiceCount);
  if (count >= ALL_ROCK_KEYS.length) {
    return shuffle(ROCKS);
  }

  const chosen = new Set<string>([actualKey]);
  const close = LOOKALIKES[actualKey] ?? [];
  for (const k of close) {
    if (chosen.size >= count) break;
    if (ROCKS_BY_KEY[k]) chosen.add(k);
  }

  const remaining = shuffle(ALL_ROCK_KEYS.filter((k) => !chosen.has(k)));
  for (const k of remaining) {
    if (chosen.size >= count) break;
    chosen.add(k);
  }

  return shuffle(Array.from(chosen).map((k) => ROCKS_BY_KEY[k]));
}

export function buildBonusQuestion(rock: RockRecord, level: number): BonusQuestion {
  const others = shuffle(ROCKS.filter((r) => r.key !== rock.key));
  const poolTypes =
    level <= 1
      ? ['group', 'egypt', 'earthcomm']
      : level === 2
        ? ['egypt', 'earthcomm', 'use']
        : ['earthcomm', 'science', 'egypt', 'use'];
  const picked = poolTypes[Math.floor(Math.random() * poolTypes.length)];

  if (picked === 'group') {
    const options = ['Igneous', 'Sedimentary', 'Metamorphic'];
    return {
      category: 'Bonus · Origin',
      prompt: `Which major rock group does ${rock.name} belong to?`,
      options,
      correctIndex: options.indexOf(rock.group),
      explanation: `${rock.name} is classified as ${rock.type} (${rock.earthcomm.page}).`,
      points: 5,
    };
  }

  if (picked === 'egypt') {
    const correct = rock.locations.egypt[0];
    const distractors = others
      .map((o) => o.locations.egypt[0])
      .filter((loc) => loc && loc !== correct)
      .slice(0, 3);
    const options = shuffle([correct, ...distractors]);
    return {
      category: 'Bonus · Egypt Geography',
      prompt: `Where is ${rock.name} notably found or quarried in Egypt?`,
      options,
      correctIndex: options.indexOf(correct),
      explanation: `In Egypt, ${rock.name} is documented at: ${correct}.`,
      points: level >= 3 ? 10 : 5,
    };
  }

  if (picked === 'use') {
    const correct = rock.uses[0];
    const distractors = others
      .map((o) => o.uses[0])
      .filter((u) => u && u !== correct)
      .slice(0, 3);
    const options = shuffle([correct, ...distractors]);
    return {
      category: 'Bonus · Industrial Use',
      prompt: `Which of these is a major real-world use of ${rock.name}?`,
      options,
      correctIndex: options.indexOf(correct),
      explanation: `${rock.name} is widely used for: ${correct}.`,
      points: level >= 3 ? 10 : 5,
    };
  }

  if (picked === 'science') {
    const correct = rock.scientificValue[0];
    const distractors = others
      .map((o) => o.scientificValue[0])
      .filter((s) => s && s !== correct)
      .slice(0, 3);
    const options = shuffle([correct, ...distractors]);
    return {
      category: 'Bonus · Scientific Value',
      prompt: `What do geologists primarily learn from studying ${rock.name}?`,
      options,
      correctIndex: options.indexOf(correct),
      explanation: `Scientists study ${rock.name} because it: ${correct.toLowerCase()}.`,
      points: 10,
    };
  }

  // earthcomm section/page question
  const correct = `${rock.earthcomm.chapter.split(':')[0]} · ${rock.earthcomm.section} (${rock.earthcomm.page})`;
  const uniqueSections = Array.from(
    new Set(
      ROCKS.map(
        (r) => `${r.earthcomm.chapter.split(':')[0]} · ${r.earthcomm.section} (${r.earthcomm.page})`
      )
    )
  ).filter((s) => s !== correct);
  const options = shuffle([correct, ...shuffle(uniqueSections).slice(0, 3)]);
  return {
    category: 'Bonus · EarthComm Reference',
    prompt: `Where is ${rock.name} covered in EarthComm?`,
    options,
    correctIndex: options.indexOf(correct),
    explanation: `${rock.name} appears in ${rock.earthcomm.chapter}, ${rock.earthcomm.section} (${rock.earthcomm.sectionTitle}), ${rock.earthcomm.page}.`,
    points: level >= 3 ? 10 : 5,
  };
}
