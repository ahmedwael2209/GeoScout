import type { RockEarthComm, RockGroup, RockRecord } from '../types.ts';

type RawRock = {
  name: string;
  group: RockGroup;
  type: string;
  texture: string;
  description: string;
  source: string;
  wiki: { title: string; extract: string; url: string; license: string; license_url: string };
  images: Array<{ file: string; credit: string; license: string; page: string }>;
};

type RawContent = {
  uses: string[];
  scientificValue: string[];
  locations: { egypt: string[]; world: string[] };
  identify: string[];
  notes_source: string;
  earthcomm: RockEarthComm;
};

const SOURCE_NOTE =
  "EarthComm sections: summarised in our own words from EarthComm: Project-Based Space and Earth System Science (It's About Time, 2012). Other sections: general geology references and Egyptian quarry literature. Check with your teacher.";

// Exact 12 classes matching labels.txt (0..11)
export const LABELED_ORDER = [
  'andesite',
  'basalt',
  'conglomerate',
  'gabbro',
  'gneiss',
  'granite',
  'limestone',
  'marble',
  'quartzite',
  'sandstone',
  'obsidian',
  'pumice',
] as const;

const RAW_ROCKS: Record<string, RawRock> = {
  andesite: {
    name: 'Andesite',
    group: 'Igneous',
    type: 'Igneous (Extrusive/Volcanic)',
    texture: 'Aphanitic',
    description: 'Extrusive rock composed of plagioclase feldspar with hornblende, biotite or augite.',
    source: 'AMEP geology lab leaflets',
    wiki: {
      title: 'Andesite',
      extract:
        'Andesite is a volcanic rock of intermediate composition. In a general sense, it is the intermediate type between silica-poor basalt and silica-rich rhyolite. It is fine-grained (aphanitic) to porphyritic in texture, and is composed predominantly of sodium-rich plagioclase plus pyroxene or hornblende.',
      url: 'https://en.wikipedia.org/wiki/Andesite',
      license: 'CC BY-SA 4.0',
      license_url: 'https://creativecommons.org/licenses/by-sa/4.0/',
    },
    images: [
      {
        file: '1.jpg',
        credit: 'Smithsonian Institution',
        license: 'CC0',
        page: 'https://commons.wikimedia.org/wiki/File:Basaltic_Andesite_from_Paricutin_volcano_in_Mexico_-_Smithsonian_Rock_Sample.jpg',
      },
    ],
  },
  basalt: {
    name: 'Basalt',
    group: 'Igneous',
    type: 'Igneous (Extrusive/Volcanic)',
    texture: 'Aphanitic',
    description: 'Extrusive rock composed of plagioclase and pyroxene, occasionally olivine. Dark colored.',
    source: 'AMEP geology lab leaflets',
    wiki: {
      title: 'Basalt',
      extract:
        'Basalt is an aphanitic (fine-grained) extrusive igneous rock formed from the rapid cooling of low-viscosity lava rich in magnesium and iron exposed at or very near the surface of a rocky planet or moon. More than 90% of all volcanic rock on Earth is basalt.',
      url: 'https://en.wikipedia.org/wiki/Basalt',
      license: 'CC BY-SA 4.0',
      license_url: 'https://creativecommons.org/licenses/by-sa/4.0/',
    },
    images: [
      {
        file: '1.jpg',
        credit: 'Boris Lobastov',
        license: 'CC BY 4.0',
        page: 'https://commons.wikimedia.org/wiki/File:Basalt_thin_section.jpg',
      },
    ],
  },
  conglomerate: {
    name: 'Conglomerate',
    group: 'Sedimentary',
    type: 'Sedimentary (Clastic)',
    texture: 'Rounded fragments',
    description: 'Composed of re-consolidated rounded, water-worn gravel and sand particles.',
    source: 'AMEP geology lab leaflets',
    wiki: {
      title: 'Conglomerate (geology)',
      extract:
        'Conglomerate is a sedimentary rock made up of rounded gravel-sized pieces of rock surrounded by finer-grained sediments. The larger fragments within conglomerate are called clasts, while the finer sediment surrounding the clasts is called the matrix.',
      url: 'https://en.wikipedia.org/wiki/Conglomerate_(geology)',
      license: 'CC BY-SA 4.0',
      license_url: 'https://creativecommons.org/licenses/by-sa/4.0/',
    },
    images: [
      {
        file: '1.jpg',
        credit: 'Roy Parkhouse',
        license: 'CC BY-SA 2.0',
        page: 'https://commons.wikimedia.org/wiki/File:Conglomerate_rock_called_puddingstone._-_geograph.org.uk_-_480555.jpg',
      },
    ],
  },
  gabbro: {
    name: 'Gabbro',
    group: 'Igneous',
    type: 'Igneous (Intrusive/Plutonic)',
    texture: 'Phaneritic',
    description: 'Crystalline plutonic rock composed of plagioclase feldspar with minor amounts of augite.',
    source: 'AMEP geology lab leaflets',
    wiki: {
      title: 'Gabbro',
      extract:
        "Gabbro is a phaneritic (coarse-grained), mafic, intrusive igneous rock formed from slow-cooling magma deep beneath the Earth's surface. It has the same chemical composition and mineralogy as rapid-cooling, fine-grained basalt.",
      url: 'https://en.wikipedia.org/wiki/Gabbro',
      license: 'CC BY-SA 4.0',
      license_url: 'https://creativecommons.org/licenses/by-sa/4.0/',
    },
    images: [
      {
        file: '1.jpg',
        credit: 'Wilson44691',
        license: 'Public domain',
        page: 'https://commons.wikimedia.org/wiki/File:GabbroRockCreek1.jpg',
      },
    ],
  },
  gneiss: {
    name: 'Gneiss',
    group: 'Metamorphic',
    type: 'Metamorphic (Foliated)',
    texture: 'Foliated (layered)',
    description: 'May form from granites or sedimentary rocks; typically shows layering of mica, quartz and feldspar.',
    source: 'AMEP geology lab leaflets',
    wiki: {
      title: 'Gneiss',
      extract:
        'Gneiss is a common metamorphic rock formed under high temperature and high pressure acting on igneous or sedimentary protoliths. It nearly always shows a banded texture of alternating darker and lighter mineral layers without distinct cleavage.',
      url: 'https://en.wikipedia.org/wiki/Gneiss',
      license: 'CC BY-SA 4.0',
      license_url: 'https://creativecommons.org/licenses/by-sa/4.0/',
    },
    images: [
      {
        file: '1.jpg',
        credit: 'Siim',
        license: 'CC BY-SA 3.0',
        page: 'https://commons.wikimedia.org/wiki/File:Gneiss.jpg',
      },
    ],
  },
  granite: {
    name: 'Granite',
    group: 'Igneous',
    type: 'Igneous (Intrusive/Plutonic)',
    texture: 'Phaneritic',
    description:
      'Crystalline plutonic rock composed mainly of sodium/potassium feldspar and quartz, with hornblende and mica as common accessory minerals.',
    source: 'AMEP geology lab leaflets',
    wiki: {
      title: 'Granite',
      extract:
        'Granite is a coarse-grained (phaneritic) intrusive igneous rock composed mostly of quartz, alkali feldspar, mica and plagioclase. It forms from silica-rich magma that slowly cools and solidifies underground and is abundant in continental crust.',
      url: 'https://en.wikipedia.org/wiki/Granite',
      license: 'CC BY-SA 4.0',
      license_url: 'https://creativecommons.org/licenses/by-sa/4.0/',
    },
    images: [
      {
        file: '1.jpg',
        credit: 'Giles Laurent',
        license: 'CC BY-SA 4.0',
        page: 'https://commons.wikimedia.org/wiki/File:198_Granite_rock_in_La_Digue_Island_at_sunset_Photo_by_Giles_Laurent.jpg',
      },
    ],
  },
  limestone: {
    name: 'Limestone',
    group: 'Sedimentary',
    type: 'Sedimentary (Chemical)',
    texture: 'Fine-crystalline',
    description: 'Consists mainly of calcium carbonate, which yields lime when subjected to extreme heat.',
    source: 'AMEP geology lab leaflets',
    wiki: {
      title: 'Limestone',
      extract:
        'Limestone is a carbonate sedimentary rock composed mostly of calcite and aragonite (calcium carbonate, CaCO3). It forms in warm, shallow marine waters through biological and chemical precipitation and frequently preserves marine fossils.',
      url: 'https://en.wikipedia.org/wiki/Limestone',
      license: 'CC BY-SA 4.0',
      license_url: 'https://creativecommons.org/licenses/by-sa/4.0/',
    },
    images: [
      {
        file: '1.jpg',
        credit: 'Ingolfson',
        license: 'Public domain',
        page: 'https://commons.wikimedia.org/wiki/File:Limestone_Formation_In_Waitomo.jpg',
      },
    ],
  },
  marble: {
    name: 'Marble',
    group: 'Metamorphic',
    type: 'Metamorphic (Non-foliated)',
    texture: 'Crystalline',
    description:
      'Re-crystallized limestone (calcium carbonate), typically white; other minerals can color it green, pink, gray or black.',
    source: 'AMEP geology lab leaflets',
    wiki: {
      title: 'Marble',
      extract:
        'Marble is a metamorphic rock consisting of carbonate minerals, most commonly calcite (CaCO3) or dolomite, recrystallized under heat and pressure. It has a crystalline, usually non-foliated texture.',
      url: 'https://en.wikipedia.org/wiki/Marble',
      license: 'CC BY-SA 4.0',
      license_url: 'https://creativecommons.org/licenses/by-sa/4.0/',
    },
    images: [
      {
        file: '1.jpg',
        credit: 'Anushka10patel',
        license: 'CC BY 4.0',
        page: 'https://commons.wikimedia.org/wiki/File:Talc_and_marble_rock_2026.jpg',
      },
    ],
  },
  obsidian: {
    name: 'Obsidian',
    group: 'Igneous',
    type: 'Igneous (Extrusive/Volcanic)',
    texture: 'Aphanitic (glassy)',
    description: 'Glassy volcanic rock formed by the rapid cooling of rhyolitic lavas.',
    source: 'AMEP geology lab leaflets',
    wiki: {
      title: 'Obsidian',
      extract:
        'Obsidian is a naturally occurring volcanic glass formed when silica-rich lava cools so rapidly that atoms cannot organize into crystals. It exhibits smooth curved conchoidal fractures and razor-sharp edges.',
      url: 'https://en.wikipedia.org/wiki/Obsidian',
      license: 'CC BY-SA 4.0',
      license_url: 'https://creativecommons.org/licenses/by-sa/4.0/',
    },
    images: [
      {
        file: '1.jpg',
        credit: 'James St. John',
        license: 'CC BY 2.0',
        page: 'https://commons.wikimedia.org/wiki/File:Obsidian_8.jpg',
      },
    ],
  },
  pumice: {
    name: 'Pumice',
    group: 'Igneous',
    type: 'Igneous (Extrusive/Volcanic)',
    texture: 'Aphanitic (glassy), bubbly',
    description:
      'Light-colored volcanic rock of rhyolitic composition; its texture results from bubbles formed by escaping gases.',
    source: 'AMEP geology lab leaflets',
    wiki: {
      title: 'Pumice',
      extract:
        'Pumice is an extremely vesicular volcanic rock composed of frothy, light-colored volcanic glass formed during explosive eruptions when dissolved gases expand rapidly and trap bubbles as lava cools.',
      url: 'https://en.wikipedia.org/wiki/Pumice',
      license: 'CC BY-SA 4.0',
      license_url: 'https://creativecommons.org/licenses/by-sa/4.0/',
    },
    images: [
      {
        file: '1.jpg',
        credit: 'Ambuj Saxena',
        license: 'CC BY 2.0',
        page: 'https://commons.wikimedia.org/wiki/File:Pumice_Stone.jpg',
      },
    ],
  },
  quartzite: {
    name: 'Quartzite',
    group: 'Metamorphic',
    type: 'Metamorphic (Non-foliated)',
    texture: 'Re-crystallized',
    description: 'Metamorphosed sandstone, partially re-crystallized; minerals such as hematite can color it red.',
    source: 'AMEP geology lab leaflets',
    wiki: {
      title: 'Quartzite',
      extract:
        'Quartzite is a hard, non-foliated metamorphic rock formed when pure quartz sandstone is subjected to heat and tectonic pressure, fusing individual quartz grains into a dense interlocking mosaic.',
      url: 'https://en.wikipedia.org/wiki/Quartzite',
      license: 'CC BY-SA 4.0',
      license_url: 'https://creativecommons.org/licenses/by-sa/4.0/',
    },
    images: [
      {
        file: '1.jpg',
        credit: 'Tim Kiser',
        license: 'CC BY-SA 4.0',
        page: 'https://commons.wikimedia.org/wiki/File:Rockfall_block_of_Sioux_Quartzite_in_Blue_Mounds_State_Park,_Minnesota,_August_11,_2025_(5184).jpg',
      },
    ],
  },
  sandstone: {
    name: 'Sandstone',
    group: 'Sedimentary',
    type: 'Sedimentary (Clastic)',
    texture: 'Sand-sized grains',
    description: 'Composed of sand-sized particles cemented together by calcite, silica and/or iron oxides.',
    source: 'AMEP geology lab leaflets',
    wiki: {
      title: 'Sandstone',
      extract:
        'Sandstone is a clastic sedimentary rock composed mainly of sand-sized silicate grains cemented together by other minerals. Sandstones comprise about 20–25% of all sedimentary rocks.',
      url: 'https://en.wikipedia.org/wiki/Sandstone',
      license: 'CC BY-SA 4.0',
      license_url: 'https://creativecommons.org/licenses/by-sa/4.0/',
    },
    images: [
      {
        file: '1.jpg',
        credit: 'kallerna',
        license: 'CC BY-SA 4.0',
        page: 'https://commons.wikimedia.org/wiki/File:White_Sandstone_Mountains_Gerakas_4.jpg',
      },
    ],
  },
};

const RAW_CONTENT: Record<string, RawContent> = {
  andesite: {
    uses: [
      'Crushed stone for roads and concrete aggregate',
      'Building and decorative stone',
      'Imperial porphyry (purple andesite/dacite porphyry) was a luxury stone of the Roman Empire',
      'Andesitic volcanic arcs often host copper and gold deposits',
    ],
    scientificValue: [
      'Marks ancient and active subduction zones where oceanic crust sinks beneath continental crust',
      'Helps geologists map past volcanic arcs and reconstruct plate-boundary collisions',
      'Guides mineral exploration for porphyry copper, gold, and molybdenum ore deposits',
      'Phenocryst zoning preserves magma-chamber cooling history and eruption triggers',
    ],
    locations: {
      egypt: [
        'Dokhan Volcanics of the Eastern Desert; Gebel Dokhan (ancient Mons Porphyrites) in the Red Sea Hills, source of imperial porphyry',
      ],
      world: [
        'The Andes (the rock is named after them)',
        'Pacific Ring of Fire: Japan, Indonesia, Cascades (USA), New Zealand',
        'Central America',
      ],
    },
    identify: [
      'Medium grey, brownish or purplish with a fine-grained groundmass',
      'Often has visible larger crystals (white plagioclase, dark hornblende) in the fine groundmass',
      'Lighter than basalt, darker than rhyolite',
      'Unlike granite, the groundmass crystals are too small to see',
    ],
    notes_source: SOURCE_NOTE,
    earthcomm: {
      chapter: 'Chapter 3: Minerals, Rocks, and Structures',
      section: 'Section 2',
      sectionTitle: 'Igneous Rocks and the Geologic History of Your Community',
      text: 'Andesite is an extrusive rock of mixed (intermediate) composition and mixed colour, named after the Andes where it is abundant. Its intrusive equivalent is diorite. It forms where an oceanic plate is subducted beneath a continental plate and the rising magma melts some continental rock.',
      page: 'Ch. 3, Sec. 2, p. 291',
    },
  },
  basalt: {
    uses: [
      'Crushed stone for road base, concrete aggregate and railway ballast',
      'Paving blocks and dimension stone',
      'Basalt fibre for insulation and reinforcement; cast basalt for wear-resistant liners',
    ],
    scientificValue: [
      'Records Earth’s magnetic field reversals when iron minerals align during cooling (paleomagnetism)',
      'Provides direct samples of upper-mantle composition and spreading-center magmatism',
      'Used to compare volcanic plains across Earth, the Moon (lunar maria), Mars, and Venus',
      'Studied for carbon capture research because basalt minerals react naturally with CO2 to store carbon',
    ],
    locations: {
      egypt: [
        'Widan el-Faras, Gebel Qatrani, Fayoum (Oligocene lava flows, quarried since the Old Kingdom for temple paving)',
        'Other Cenozoic basalt sheets in northern Egypt, e.g. near Cairo (check local sources)',
      ],
      world: [
        'Hawaii and Iceland',
        'Deccan Traps (India) and Columbia River basalts (USA)',
        "Giant's Causeway (Northern Ireland); most of the ocean floor",
      ],
    },
    identify: [
      'Dark grey to black and fine-grained: crystals are too small to see',
      'Heavy and dense; often has small gas holes (vesicles), sometimes tiny green olivine crystals',
      'Much darker than andesite and granite; dull, not glassy like obsidian',
      'Same chemistry as gabbro, but gabbro has visible crystals',
    ],
    notes_source: SOURCE_NOTE,
    earthcomm: {
      chapter: 'Chapter 3: Minerals, Rocks, and Structures',
      section: 'Section 2',
      sectionTitle: 'Igneous Rocks and the Geologic History of Your Community',
      text: "Basalt is a dark (black to dark green) extrusive rock rich in iron and magnesium. It is the most common rock on Earth's surface and the main rock of the oceanic crust. It forms where plates spread apart and over mantle hot spots, as in Hawaii and Iceland. Gabbro is its coarse-grained intrusive counterpart.",
      page: 'Ch. 3, Sec. 2, p. 291',
    },
  },
  conglomerate: {
    uses: [
      'Crushed stone for aggregate and road base; uncemented gravel is a major concrete material',
      "Decorative and building stone (for example 'puddingstone')",
      'Some conglomerates host gold and uranium (Witwatersrand, South Africa)',
    ],
    scientificValue: [
      'Reveals ancient high-energy river channels, alluvial fans, and fast-moving shorelines',
      'Clast rounding and composition let geologists trace the distance and source mountain range of ancient sediment',
      'Marks unconformities and major tectonic uplift phases in the stratigraphic record',
      'Stretched pebbles in deformed conglomerate measure crustal strain during mountain building',
    ],
    locations: {
      egypt: [
        'Coarse sedimentary sequences of the Eastern Desert such as the Hammamat series (check local sources)',
        'Gravel terraces along the Nile and wadis',
      ],
      world: [
        'Witwatersrand (South Africa)',
        'Hertfordshire (England, puddingstone)',
        'Alpine foothills, Scotland, Colorado',
      ],
    },
    identify: [
      'Rounded, water-worn pebbles and cobbles set in finer cement (sand or mud)',
      "Pebbles are different rock types and larger than 2 mm: a 'pebbly' look",
      'Breccia looks similar but its fragments are angular, not rounded',
      'Sandstone has only fine sand grains',
    ],
    notes_source: SOURCE_NOTE,
    earthcomm: {
      chapter: 'Chapter 3: Minerals, Rocks, and Structures',
      section: 'Section 3',
      sectionTitle: 'Sedimentary Rocks and the Geologic History of Your Community',
      text: 'Conglomerate is a clastic sedimentary rock made of gravel-sized particles, from small pebbles to large boulders. Gravel needs fast-flowing water to be moved, so conglomerate points to energetic water such as rivers. When conglomerate is metamorphosed, its pebbles can be stretched out.',
      page: 'Ch. 3, Sec. 3, p. 300; Sec. 4, p. 310',
    },
  },
  gabbro: {
    uses: [
      'Crushed stone for aggregate and road base',
      "Polished dimension stone sold as 'black granite' (countertops, monuments, tiles)",
      'Layered gabbro intrusions can host nickel, copper and platinum ores',
    ],
    scientificValue: [
      'Lets scientists study the structure and chemistry of the deep lower oceanic crust via ophiolites',
      'Slow-cooled crystals reveal magma differentiation and fractional crystallization sequences',
      'Hosts major magmatic ore systems containing platinum-group metals, chromium, nickel, and copper',
      'Provides evidence of mid-ocean ridge spreading rates and deep crustal heat budgets',
    ],
    locations: {
      egypt: [
        'Precambrian basement rocks (Arabian-Nubian Shield) of the Eastern Desert and Sinai, e.g. in ophiolite complexes',
      ],
      world: [
        'Lower oceanic crust (seen in ophiolites)',
        'Bushveld Complex (South Africa)',
        'Duluth Complex (USA), Skye (Scotland), Norway',
      ],
    },
    identify: [
      'Coarse-grained and dark: grey-black to green-black',
      'Visible crystals of grey plagioclase and dark pyroxene; no quartz',
      'Heavier and darker than granite',
      'Same composition as basalt, but the crystals are large enough to see',
    ],
    notes_source: SOURCE_NOTE,
    earthcomm: {
      chapter: 'Chapter 3: Minerals, Rocks, and Structures',
      section: 'Section 2',
      sectionTitle: 'Igneous Rocks and the Geologic History of Your Community',
      text: 'Gabbro is the coarse-grained, intrusive counterpart of basalt. It is dark, rich in iron and magnesium minerals, contains no quartz, and is common deep in the oceanic crust. In the classification table it sits with diorite and granite as the dark, quartz-free member of the coarse-grained rocks.',
      page: 'Ch. 3, Sec. 2, p. 291',
    },
  },
  gneiss: {
    uses: [
      'Crushed stone for aggregate and road base',
      'Banded decorative stone for cladding, paving and countertops',
      "Ancient Egypt: 'Chephren gneiss' was used for royal statues and vessels",
    ],
    scientificValue: [
      'Acts as a geologic record of intense mountain-building (orogenic) heat and deep crustal pressure',
      'Contains some of Earth’s oldest dated rocks (such as the Acasta Gneiss), anchoring early Earth history',
      'Mineral band chemistry acts as a geothermometer/geobarometer for reconstructing burial depth',
      'Zircon grains inside gneiss are used for uranium-lead radiometric age dating',
    ],
    locations: {
      egypt: [
        'Basement complex of the Eastern Desert and Sinai',
        "Chephren's Quarry in the Western (Nubian) Desert, ancient source of statue stone",
      ],
      world: [
        'Canadian Shield and Greenland',
        'Scandinavia, Scotland (Lewisian gneiss)',
        'Adirondacks (USA), India',
      ],
    },
    identify: [
      'Banded: alternating light layers (quartz, feldspar) and dark layers (mica, hornblende)',
      'Coarse crystals like granite, but arranged in bands (foliated)',
      'Harder and less flaky than schist, which splits easily along shiny mica layers',
      'Granite has no banding',
    ],
    notes_source: SOURCE_NOTE,
    earthcomm: {
      chapter: 'Chapter 3: Minerals, Rocks, and Structures',
      section: 'Section 4',
      sectionTitle: 'Metamorphic Rocks and the Geologic History of Your Community',
      text: 'Gneiss is a strongly foliated metamorphic rock, medium to coarse grained, often with alternating layers of light and dark minerals. Its original rock can be granite, rhyolite, some sandstones or some volcanic rocks. Because it is layered it can break down faster than non-layered granite.',
      page: 'Ch. 3, Sec. 4, pp. 306, 310; p. 436',
    },
  },
  granite: {
    uses: [
      'Building stone, wall cladding, steps, paving and kerbstones',
      'Polished countertops, floor tiles and monuments',
      'Crushed stone for concrete aggregate and railway ballast',
    ],
    scientificValue: [
      'Widely used for radiometric dating (uranium-lead in zircon, potassium-argon in mica) to date crustal events',
      'Indicates long-term tectonic uplift and deep erosion when exposed at Earth’s surface',
      'Demonstrates how slow underground cooling produces coarse interlocking continental crust',
      'Concentrates rare-element minerals (tin, tungsten, lithium, feldspar) in late-stage pegmatites',
    ],
    locations: {
      egypt: [
        'Aswan area (Aswan granite quarries; ancient obelisks)',
        'Red Sea Hills and the rest of the Eastern Desert (e.g. Wadi Allaqi area)',
        'South Sinai',
      ],
      world: [
        'Scandinavia and Scotland',
        'Brazil and India',
        'Eastern and north-eastern USA (e.g. Vermont, New Hampshire)',
      ],
    },
    identify: [
      'Coarse grains: you can see interlocking crystals without a lens',
      'Light colours: pink, grey or white feldspar, glassy grey quartz and black specks of mica or hornblende',
      'No layering or banding (gneiss is banded)',
      'Lighter and richer in quartz than gabbro, which is dark and has no quartz',
    ],
    notes_source: SOURCE_NOTE,
    earthcomm: {
      chapter: 'Chapter 3: Minerals, Rocks, and Structures',
      section: 'Section 2',
      sectionTitle: 'Igneous Rocks and the Geologic History of Your Community',
      text: 'Granite forms from silica-rich magma that cools slowly below the surface, which is why it is coarse grained. Its light colour (white, light grey or pink) comes from quartz, potassium feldspar and mica. The same magma erupted at the surface cools fast and forms rhyolite. Granite seen at the surface was brought up by uplift and erosion. Granite is also quarried in large blocks as dimension stone.',
      page: 'Ch. 3, Sec. 2, pp. 290–291',
      secondary: 'Ch. 7, Sec. 7 (The Costs and Benefits of Mining Minerals), p. 806',
    },
  },
  limestone: {
    uses: [
      'Main raw material for cement and lime',
      'Crushed stone for concrete aggregate and road base',
      'Building and dimension stone (Egyptian trade names include Sunny Menia, Galala and Sinai Pearl)',
      'Flux in steel making; lime for neutralising acidic soils; ground calcium carbonate filler for paper, paint and plastics',
    ],
    scientificValue: [
      'Preserves abundant marine fossils that reconstruct ancient ecosystems and evolutionary history',
      'Shows that warm, shallow seas once covered regions that are now dry land or deserts',
      'Stores critical paleoclimate records through oxygen and carbon isotope ratios in calcite shells',
      'Forms karst caves and aquifers studied in hydrogeology and groundwater management',
    ],
    locations: {
      egypt: [
        'Giza Plateau (pyramids), Tura and Mokattam near Cairo',
        'Minya region (Sunny Menia quarries, about 400 km south of Cairo)',
        'Galala Mountain (Suez) and Sinai (Sinai Pearl; Wadi Nukhl, Gebel Egma)',
        'Large areas of the Western and Eastern Deserts',
      ],
      world: [
        'Shallow warm seas such as the Bahamas and the Yucatan',
        'Indiana (USA), the Paris Basin (France), Italy',
        'Cliffs and karst landscapes in many countries',
      ],
    },
    identify: [
      'Usually light grey, cream or yellow; fine-grained and often contains shell fossils',
      'Soft: a steel knife scratches it easily (Mohs hardness about 3)',
      'Fizzes with a drop of dilute hydrochloric acid (do this test only with your teacher)',
      'Marble is similar but made of sparkling interlocking crystals; sandstone is gritty and does not fizz',
    ],
    notes_source: SOURCE_NOTE,
    earthcomm: {
      chapter: 'Chapter 3: Minerals, Rocks, and Structures',
      section: 'Section 3',
      sectionTitle: 'Sedimentary Rocks and the Geologic History of Your Community',
      text: 'Limestone is the most common chemical sedimentary rock. It is made of calcite (calcium carbonate), precipitated directly from seawater or built into shells by marine animals. It is usually deposited in warm, shallow oceans, so limestone shows that a shallow sea once covered the area. Calcite is soft, so limestone rounds off quickly in streams. Limestone is used to make cement and glass, and it is quarried in blocks as dimension stone.',
      page: 'Ch. 3, Sec. 3, pp. 300–302; p. 436',
      secondary: 'Ch. 7, Sec. 6 (p. 795) & Sec. 7 (p. 806)',
    },
  },
  marble: {
    uses: [
      'Sculpture, wall cladding, floors, stairs, countertops and monuments',
      'Crushed marble as calcium carbonate filler (paper, paint, plastics) and for agriculture',
      'Whiteness makes it valuable as a decorative stone',
    ],
    scientificValue: [
      'Indicates regional or contact metamorphism of ancient limestone beds under heat and pressure',
      'Crystal grain size and texture help geologists estimate peak metamorphic temperatures',
      'Used in environmental weathering studies to measure how acid rain accelerates carbonate decay',
      'Stable isotope signatures in marble help archaeologists identify the exact historic quarry of ancient statues',
    ],
    locations: {
      egypt: [
        'True marble occurs in the metamorphic basement of the Eastern Desert (Arabian-Nubian Shield)',
        "Egypt's marble industry quarries along the Red Sea coast (Zafarana), Sinai, Minya, Assiut, Aswan and the Eastern Desert",
        "Many Egyptian trade 'marbles' (Galala, Sunny) are actually limestone sold as marble",
      ],
      world: [
        'Carrara (Italy)',
        'Greece (Pentelic, Paros), Turkey, Spain',
        'India (Makrana), China, Vermont and Georgia (USA)',
      ],
    },
    identify: [
      'Crystalline: sparkling, sugary interlocking calcite crystals',
      'Usually white, grey or pink, often with swirling veins; no fossils or sand grains',
      'Soft: a knife scratches it, and it fizzes with dilute acid (teacher-supervised test)',
      'Quartzite is much harder and does not fizz; limestone is duller and often has fossils',
    ],
    notes_source: SOURCE_NOTE,
    earthcomm: {
      chapter: 'Chapter 3: Minerals, Rocks, and Structures',
      section: 'Section 4',
      sectionTitle: 'Metamorphic Rocks and the Geologic History of Your Community',
      text: 'Marble is metamorphosed limestone. The calcite survives but its crystals grow larger, and all fossils and original features are destroyed. It is usually light coloured and made of calcite crystals. It is widely used for buildings, statues and headstones because it is soft and easy to carve. Marble is removed in large blocks in dimension-stone quarries.',
      page: 'Ch. 3, Sec. 4, pp. 306, 308, 311, 322',
      secondary: 'Ch. 7, Sec. 7 (The Costs and Benefits of Mining Minerals), p. 806',
    },
  },
  obsidian: {
    uses: [
      'Surgical scalpel blades and cutting tools (extremely sharp edge)',
      'Ornamental stone and jewellery',
      'Historically: arrowheads, knives and mirrors',
    ],
    scientificValue: [
      'Trace-element chemistry provides exact geographic "fingerprints" that archaeologists use to trace ancient trade routes',
      'Obsidian hydration dating estimates the age of prehistoric tools and volcanic eruptions',
      'Helps volcanologists study ultra-fast cooling, magma viscosity, and water content in rhyolitic lava',
      'Serves as a natural analog for studying nuclear-waste glass durability over geologic timescales',
    ],
    locations: {
      egypt: ['Rare in Egypt: it forms in young volcanic areas and is not typical of Egyptian rocks'],
      world: ['Iceland, Italy (Lipari), Turkey (Cappadocia)', 'Mexico, Armenia, Japan', 'USA (Oregon, Yellowstone)'],
    },
    identify: [
      'Glassy and shiny, usually black (sometimes brown or green)',
      'Breaks with smooth curved (conchoidal) surfaces and razor-sharp edges: handle with care',
      'No visible crystals and no layers',
      'Basalt is also black but dull and fine-grained, not glassy',
    ],
    notes_source: SOURCE_NOTE,
    earthcomm: {
      chapter: 'Chapter 3: Minerals, Rocks, and Structures',
      section: 'Section 2',
      sectionTitle: 'Igneous Rocks and the Geologic History of Your Community',
      text: 'Obsidian is a glassy igneous rock. It forms when lava cools so quickly that crystals have no time to grow, which is why it shows no crystal grains.',
      page: 'Ch. 3, Sec. 2, p. 290',
    },
  },
  pumice: {
    uses: [
      'Abrasive for stone-washing denim, polishing and cleaning; skin-care pumice stones',
      'Lightweight concrete and blocks; thermal insulation',
      'Natural pozzolan added to cement',
      'Soil conditioner in horticulture; filtration',
    ],
    scientificValue: [
      'Bubble size and density tell volcanologists how explosively gases expanded during an eruption',
      'Pumice layers (tephra) act as time-marker horizons for correlating distant geologic and archaeological sites',
      'Floating pumice rafts help oceanographers and biologists study marine dispersal across oceans',
      'Glass-shard composition reveals magma depth and pre-eruption volatile content for hazard forecasting',
    ],
    locations: {
      egypt: ['Not a typical Egyptian rock; pumice used in Egypt is usually imported'],
      world: [
        'Mediterranean volcanic islands (Lipari, Santorini, Nisyros)',
        'Turkey, Iceland, Indonesia, Japan, New Zealand',
        'Cascades (USA), Mexico',
      ],
    },
    identify: [
      'Extremely light and frothy, full of tiny gas bubbles (vesicular)',
      'Usually pale: white, cream or light grey; rough, abrasive surface',
      'Often floats on water',
      'Scoria is similar but dark (red-brown to black) and heavier',
    ],
    notes_source: SOURCE_NOTE,
    earthcomm: {
      chapter: 'Chapter 3: Minerals, Rocks, and Structures',
      section: 'Section 2',
      sectionTitle: 'Igneous Rocks and the Geologic History of Your Community',
      text: "Pumice is a frothy volcanic rock made mostly of bubble holes separated by thin walls. Its density is so low that it floats on water. It comes from gas-rich, silica-rich magma that erupts explosively; the book's example is a pumice sample from Mt. St. Helens (1980).",
      page: 'Ch. 3, Sec. 2, pp. 291–292',
    },
  },
  quartzite: {
    uses: [
      'Crushed stone for railway ballast and road aggregate',
      'Hard-wearing cladding, paving, flooring and countertops',
      'High-purity quartzite is a raw material for silica products, ferrosilicon and silicon metal, glass and refractory bricks',
    ],
    scientificValue: [
      'Marks high-temperature/pressure metamorphism of ancient sand-rich coastlines and mountain belts',
      'Resists chemical weathering, helping scientists reconstruct ancient topography and erosion cycles',
      'Detrital zircon grains preserved inside quartzite reveal the age of eroded source continents',
      'Microscopic crystal alignment records the direction of deep tectonic compression forces',
    ],
    locations: {
      egypt: [
        "Gebel Ahmar near Cairo ('Red Mountain'), an ancient quarry of red quartzite (check local sources)",
        'Quartz-rich sandstones silicified into quartzite in parts of the Eastern Desert and Sinai',
      ],
      world: ['Baraboo Range (Wisconsin, USA) and the Appalachians', 'Canadian Shield, Scandinavia', 'South Africa, India'],
    },
    identify: [
      'Very hard: a steel knife cannot scratch it, and it scratches glass',
      'Grains are fused together, so it breaks through the grains with a smooth, glassy, sparkly surface (sandstone breaks around the grains)',
      'Colours: white, grey, pink or red from iron minerals such as hematite',
      'Does not fizz with acid, unlike marble',
    ],
    notes_source: SOURCE_NOTE,
    earthcomm: {
      chapter: 'Chapter 3: Minerals, Rocks, and Structures',
      section: 'Section 4',
      sectionTitle: 'Metamorphic Rocks and the Geologic History of Your Community',
      text: 'Quartzite is a weakly foliated or non-foliated metamorphic rock made of quartz crystals, usually light coloured. It forms from quartz sandstone. Quartz is a relatively hard mineral, so quartzite rounds off more slowly than limestone in streams.',
      page: 'Ch. 3, Sec. 4, pp. 306, 311; p. 436',
    },
  },
  sandstone: {
    uses: [
      'Building and facing stone, paving, temples and monuments',
      'Silica sand for glass and foundry moulds (from soft or crumbly sandstone)',
      'Grindstones and abrasives',
      'Porous sandstone stores groundwater, oil and gas (e.g. the Nubian Sandstone Aquifer)',
    ],
    scientificValue: [
      'Cross-bedding, ripple marks, and grain sorting reconstruct ancient deserts, beaches, dunes, and river currents',
      'Serves as a critical reservoir rock studied for freshwater aquifers (like Egypt’s Nubian Sandstone Aquifer), oil, gas, and CO2 storage',
      'Color variations (red iron oxides vs pale quartz) reveal oxygen levels and past climate aridity',
      'Fossils and trace tracks preserved in sandstone document ancient coastal and terrestrial life',
    ],
    locations: {
      egypt: [
        'Nubian Sandstone across southern Egypt, the Western Desert and Sinai',
        'Aswan and Gebel el-Silsila (ancient quarries for temple stone)',
      ],
      world: ['Colorado Plateau (USA)', 'Petra (Jordan) and Uluru (Australia)', 'Scotland, Germany, India'],
    },
    identify: [
      'Made of visible rounded sand grains; feels gritty and grains rub off',
      'Often in layers (beds); tan, red, yellow or white',
      'Not fused like quartzite: a knife can scratch it and it breaks around the grains',
      'Grains are far smaller than the pebbles of conglomerate; it does not fizz (except weakly if calcite cemented)',
    ],
    notes_source: SOURCE_NOTE,
    earthcomm: {
      chapter: 'Chapter 3: Minerals, Rocks, and Structures',
      section: 'Section 3',
      sectionTitle: 'Sedimentary Rocks and the Geologic History of Your Community',
      text: 'Sandstone is a clastic sedimentary rock made of sand-sized particles. It can form in a shallow ocean, on a beach, in a desert or in a river. Sandstone deposited as dune sand records a dry climate. Its pore spaces can hold oil and gas, so some sandstones are reservoir rocks. It is quarried as dimension stone.',
      page: 'Ch. 3, Sec. 3, pp. 300–302',
      secondary: 'Ch. 7, Sec. 3 (pp. 754–755) & Sec. 7 (p. 806)',
    },
  },
};

export const ROCKS: RockRecord[] = LABELED_ORDER.map((key): RockRecord => {
  const base = RAW_ROCKS[key];
  const extra = RAW_CONTENT[key];

  const searchText = [
    base.name,
    base.group,
    base.type,
    base.texture,
    base.description,
    extra.uses.join(' '),
    extra.scientificValue.join(' '),
    extra.identify.join(' '),
    extra.locations.egypt.join(' '),
    extra.locations.world.join(' '),
    extra.earthcomm.chapter,
    extra.earthcomm.section,
    extra.earthcomm.sectionTitle,
    extra.earthcomm.page,
    extra.earthcomm.text,
    base.wiki.extract.slice(0, 500),
  ]
    .join(' ')
    .toLowerCase();

  return {
    key,
    name: base.name,
    group: base.group,
    type: base.type,
    texture: base.texture,
    description: base.description,
    source: base.source,
    uses: extra.uses,
    scientificValue: extra.scientificValue,
    locations: extra.locations,
    identify: extra.identify,
    notes_source: extra.notes_source,
    earthcomm: extra.earthcomm,
    wiki: base.wiki,
    images: base.images,
    searchText,
  };
}).sort((a, b) => a.name.localeCompare(b.name));

export const ROCKS_BY_KEY: Record<string, RockRecord> = Object.fromEntries(
  ROCKS.map((r) => [r.key, r])
);

export const ALL_ROCK_KEYS = ROCKS.map((r) => r.key);
