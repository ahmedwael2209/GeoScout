export interface EgyptRockSite {
  rockKey: string;
  siteLabel: string;
  regionLabel: string;
  searchQuery: string;
  note: string;
  availableInEgypt: boolean;
}

// Queries match documented geological sites in rocksData.ts.
// Exact coordinates are fetched dynamically at runtime via Google Maps Places API (New).
export const EGYPT_ROCK_SITES: EgyptRockSite[] = [
  {
    rockKey: 'andesite',
    siteLabel: 'Gebel Dokhan (Mons Porphyrites)',
    regionLabel: 'Eastern Desert · Red Sea Hills',
    searchQuery: 'Gebel Dokhan, Red Sea, Egypt',
    note: 'Dokhan Volcanics and ancient Roman imperial porphyry quarries.',
    availableInEgypt: true,
  },
  {
    rockKey: 'basalt',
    siteLabel: 'Widan el-Faras, Gebel Qatrani',
    regionLabel: 'Fayoum Depression',
    searchQuery: 'Gebel Qatrani, Fayoum, Egypt',
    note: 'Oligocene basalt lava flows quarried since the Old Kingdom for temple paving.',
    availableInEgypt: true,
  },
  {
    rockKey: 'conglomerate',
    siteLabel: 'Wadi Hammamat',
    regionLabel: 'Central Eastern Desert',
    searchQuery: 'Wadi Hammamat, Red Sea, Egypt',
    note: 'Coarse sedimentary Hammamat conglomerate beds alongside ancient wadi terraces.',
    availableInEgypt: true,
  },
  {
    rockKey: 'gabbro',
    siteLabel: 'South Sinai Basement Complex',
    regionLabel: 'Arabian-Nubian Shield',
    searchQuery: 'Saint Catherine, South Sinai, Egypt',
    note: 'Precambrian intrusive basement rocks and ophiolite complexes of the Eastern Desert and Sinai.',
    availableInEgypt: true,
  },
  {
    rockKey: 'gneiss',
    siteLabel: "Chephren's Quarry (Gebel el-Asr)",
    regionLabel: 'Western (Nubian) Desert',
    searchQuery: 'Gebel el-Asr, Aswan, Egypt',
    note: 'Ancient royal quarry source of banded Chephren gneiss used for Old Kingdom statues.',
    availableInEgypt: true,
  },
  {
    rockKey: 'granite',
    siteLabel: 'Aswan Granite Quarries',
    regionLabel: 'Upper Egypt · Aswan',
    searchQuery: 'Unfinished Obelisk, Aswan, Egypt',
    note: 'Famous pink/red coarse-grained granite quarries used for ancient obelisks and monuments.',
    availableInEgypt: true,
  },
  {
    rockKey: 'limestone',
    siteLabel: 'Giza Plateau & Mokattam',
    regionLabel: 'Greater Cairo / Minya / Galala',
    searchQuery: 'Giza Plateau, Egypt',
    note: 'Fossiliferous marine limestone extending across Cairo, Galala Mountain, Minya, and Sinai.',
    availableInEgypt: true,
  },
  {
    rockKey: 'marble',
    siteLabel: 'Zafarana Red Sea Belt',
    regionLabel: 'Red Sea Coast & Eastern Desert',
    searchQuery: 'Zaafarana, Red Sea, Egypt',
    note: 'True metamorphic marble occurs in the Eastern Desert basement; coastal quarries supply the marble industry.',
    availableInEgypt: true,
  },
  {
    rockKey: 'quartzite',
    siteLabel: 'Gebel Ahmar (Red Mountain)',
    regionLabel: 'East Cairo',
    searchQuery: 'Gebel el-Ahmar, Cairo, Egypt',
    note: 'Ancient quarry of hard reddish iron-stained quartzite near Cairo.',
    availableInEgypt: true,
  },
  {
    rockKey: 'sandstone',
    siteLabel: 'Gebel el-Silsila',
    regionLabel: 'Nile Valley · North of Aswan',
    searchQuery: 'Gebel el-Silsila, Aswan, Egypt',
    note: 'Nubian Sandstone quarried for major Upper Egyptian temples and part of the Nubian Aquifer.',
    availableInEgypt: true,
  },
  {
    rockKey: 'obsidian',
    siteLabel: 'Rare in Egypt',
    regionLabel: 'Young volcanic belts abroad',
    searchQuery: '',
    note: 'Obsidian forms in young volcanic regions (e.g. Iceland, Italy, Turkey) and is not typical of Egyptian bedrock.',
    availableInEgypt: false,
  },
  {
    rockKey: 'pumice',
    siteLabel: 'Not typical in Egypt',
    regionLabel: 'Mediterranean islands abroad',
    searchQuery: '',
    note: 'Pumice used in Egypt is normally imported from volcanic islands such as Santorini and Lipari.',
    availableInEgypt: false,
  },
];

export const EGYPT_SITE_BY_KEY: Record<string, EgyptRockSite> = Object.fromEntries(
  EGYPT_ROCK_SITES.map((s) => [s.rockKey, s])
);
