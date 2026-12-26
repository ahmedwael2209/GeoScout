# GeoScout — Rock Identification Lab

GeoScout is an interactive web-based geology lab designed to identify and study **12 rock specimens** aligned with *EarthComm (2012)* chapters and sections. It ships with a built-in TensorFlow Lite model that runs **directly in the browser via LiteRT WebAssembly** — no manual upload required — alongside Quiz Mode, rock comparison, an interactive Egypt quarry map, and an offline **Raspberry Pi 4B** bundle.

## Supported Rock Specimens (12 Classes)

| Index | Specimen | Index | Specimen |
| :---: | :--- | :---: | :--- |
| 0 | Andesite | 6 | Limestone |
| 1 | Basalt | 7 | Marble |
| 2 | Conglomerate | 8 | Quartzite |
| 3 | Gabbro | 9 | Sandstone |
| 4 | Gneiss | 10 | Obsidian |
| 5 | Granite | 11 | Pumice |

## Key Features

- **Built-in Offline AI Scanner:** Automatically loads the bundled `public/model/model_unquant.tflite` model and `public/model/labels.txt` in the browser using `@litertjs/core` (WebAssembly).
- **Optional Cloud Vision Engine:** Supports switching to server-side visual classification when `GEMINI_API_KEY` is configured.
- **Detailed Specimen Reports:** Displays key physical properties, *EarthComm (2012)* chapter/section references, locations in Egypt and around the world, scientific significance, and real-world uses when confidence is above the threshold.
- **Quiz Mode & Student Accounts:** Includes Google Sign-In, progressive Levels 1–5, score streaks, bonus follow-up questions, pairwise mistake breakdowns, **Weak-Spot Review Mode**, a 12-rock mastery grid, 6 achievement badges, and a class leaderboard powered by Firebase Firestore.
- **Compare Any Two Rocks:** Side-by-side comparison view with look-alike presets and lab identification tests.
- **Interactive Egypt Quarry Map:** Explore real Egyptian rock localities using Google Maps (`@vis.gl/react-google-maps` & Places API).
- **Offline Raspberry Pi 4B Bundle:** Generate and download a ready-to-run ZIP package containing the compiled app, all 12 rock photos, LiteRT WebAssembly files, the bundled `.tflite` model, and a zero-dependency Python 3 server.

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS v4, Lucide Icons
- **On-Device AI:** LiteRT.js (`@litertjs/core`) + TensorFlow Lite (`.tflite`) WebAssembly runtime
- **Backend:** Node.js, Express (`server.ts`), `@google/genai` (optional cloud scan)
- **Database & Auth:** Firebase Authentication (Google Sign-In) & Cloud Firestore
- **Maps:** Google Maps JavaScript API (`@vis.gl/react-google-maps`)
- **Offline Edge Hosting:** Python 3 standard-library HTTP server for Raspberry Pi 4B (4GB)

## Getting Started (Local Development)

### 1. Download or clone the repository
```bash
git clone <your-repo-url>
cd <repo-folder>
```

### 2. Install dependencies
```bash
npm install
```

### 3. Configure environment variables
Copy `.env.example` to `.env` and fill in your own keys (optional for offline `.tflite` scanning):
```env
GEMINI_API_KEY="your_optional_gemini_api_key"
VITE_GOOGLE_MAPS_API_KEY="your_google_maps_api_key"
APP_URL="http://localhost:3000"
```

### 4. Run the app
```bash
npm run dev
```
Then open `http://localhost:3000`.

### 5. Build & check types
```bash
npm run build
npm run lint
```

## Bundled Model Files

```text
public/model/
├── model_unquant.tflite
└── labels.txt
```
The app automatically detects and loads any `.tflite` model placed in `public/model/` on startup and includes it inside the Raspberry Pi offline bundle.

## Running Offline on Raspberry Pi 4B

1. Download the offline ZIP bundle from the **AI File** tab inside the app (or via `GET /api/download-pi-bundle`).
2. Copy the ZIP to your Raspberry Pi 4B via USB and extract it.
3. Run:
   ```bash
   cd GeoScout-Pi
   bash run_pi.sh
   ```
   Or directly with Python 3:
   ```bash
   python3 start_pi.py
   ```
4. Open `http://localhost:5000` in Chromium — no internet, Node.js, or `pip install` required.

## Project Structure

```text
├── public/
│   ├── model/              # Bundled model_unquant.tflite & labels.txt
│   └── wasm/               # LiteRT WebAssembly runtime files
├── scripts/pi/             # Raspberry Pi offline server & ZIP packager
├── src/
│   ├── assets/images/      # Studio photographs for all 12 rock specimens
│   ├── components/         # Catalog, Scanner, Quiz Hub, Compare, Egypt Map, AI File
│   ├── context/            # Firebase Auth & student progress context
│   ├── data/               # 12-rock catalog & Egypt quarry search queries
│   ├── lib/                # Firebase initialization & Firestore helpers
│   └── utils/              # TFLite runner, quiz logic, mastery & badge helpers
└── server.ts               # Express backend (API routes & static hosting)
```

## License

This project is open for educational and non-commercial use.
