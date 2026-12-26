import type { RockRecord } from '../types.ts';

export interface ExportPythonOptions {
  thresholdPercent: number;
  activeRocks: RockRecord[];
  customInstructions: string;
}

export function generateUpdatedAppPy(opts: ExportPythonOptions): string {
  const threshold = Math.max(0.1, Math.min(0.99, opts.thresholdPercent / 100)).toFixed(2);
  const classKeys = opts.activeRocks.map((r) => r.key);
  const instructions = opts.customInstructions.trim().replace(/"""/g, '\\"\\"\\"');

  return `"""
GeoScout web app (updated AI backend using Gemini Vision).
Replaces the local Teachable Machine .tflite classifier with server-side Gemini API.

Run:   pip install flask requests pillow google-genai opencv-python
       export GEMINI_API_KEY="YOUR_KEY"    (PowerShell: $env:GEMINI_API_KEY="YOUR_KEY")
       python app.py
Open:  http://localhost:5000
Env:   GEO_CAM=0   GEO_THRESHOLD=${threshold}   GEO_PORT=5000   GEO_OPEN=1
"""
import base64
import io
import json
import os
import pathlib
import threading
import time
import webbrowser

from flask import Flask, Response, jsonify, render_template, request
from google import genai
from PIL import Image

try:
    import cv2
except ImportError:
    cv2 = None

BASE = pathlib.Path(__file__).resolve().parent
DATA_FILE = BASE / "data" / "rocks.json"
CONTENT_FILE = BASE / "data" / "content.json"
CAM_INDEX = int(os.environ.get("GEO_CAM", "0"))
THRESHOLD = float(os.environ.get("GEO_THRESHOLD", "${threshold}"))
PORT = int(os.environ.get("GEO_PORT", "5000"))
MODEL_NAME = os.environ.get("GEO_MODEL", "gemini-helium")

ACTIVE_CLASSES = ${JSON.stringify(classKeys, null, 2)}

CUSTOM_INSTRUCTIONS = """${instructions || 'Focus on grain size, crystal visibility, foliation, vesicles, luster, and fracture shape.'}"""

ai_client = genai.Client(api_key=os.environ.get("GEMINI_API_KEY"))


def key(name):
    return name.strip().lower().replace(" ", "_")


def is_empty(v):
    if isinstance(v, dict):
        return all(is_empty(x) for x in v.values())
    return v in (None, "", [])


def load_rocks():
    rocks = json.load(open(DATA_FILE, encoding="utf-8")) if DATA_FILE.exists() else {}
    content = json.load(open(CONTENT_FILE, encoding="utf-8")) if CONTENT_FILE.exists() else {}
    for k, extra in content.items():
        if k.startswith("_"):
            continue
        merged = dict(extra)
        merged.update({a: b for a, b in rocks.get(k, {}).items() if not is_empty(b)})
        rocks[k] = merged
    return rocks


def center_crop_jpeg(img: Image.Image) -> bytes:
    img = img.convert("RGB")
    w, h = img.size
    s = min(w, h)
    left, top = (w - s) // 2, (h - s) // 2
    img = img.crop((left, top, left + s, top + s)).resize((768, 768), Image.BILINEAR)
    buf = io.BytesIO()
    img.save(buf, format="JPEG", quality=88)
    return buf.getvalue()


def classify(img: Image.Image):
    t0 = time.time()
    rocks = load_rocks()
    candidates = [k for k in ACTIVE_CLASSES if k in rocks] or list(rocks.keys())
    catalog_text = "\\n".join(
        f"- {k}: {rocks[k].get('name', k)} ({rocks[k].get('group', '')}, {rocks[k].get('texture', '')}) — "
        + "; ".join((rocks[k].get("identify") or [rocks[k].get("description", "")])[:2])
        for k in candidates
    )

    jpeg_bytes = center_crop_jpeg(img)
    b64 = base64.b64encode(jpeg_bytes).decode("ascii")

    prompt = (
        "Identify the rock specimen in this photo using ONLY these GeoScout classes:\\n"
        f"{catalog_text}\\n\\n"
        f"Lab notes: {CUSTOM_INSTRUCTIONS}\\n"
        "Return strict JSON with keys: isRock (bool), results (top 3 objects with key, confidence 0-100), "
        "observedFeatures (list of strings), reasoning (short string)."
    )

    interaction = ai_client.interactions.create(
        model=MODEL_NAME,
        input=[
            {"type": "image", "mime_type": "image/jpeg", "data": b64},
            {"type": "text", "text": prompt},
        ],
        response_format={"type": "text", "mime_type": "application/json"},
        store=False,
    )
    parsed = json.loads((interaction.output_text or "{}").strip())
    ranked = [
        {
            "key": item["key"],
            "name": rocks.get(item["key"], {}).get("name", item["key"].replace("_", " ").title()),
            "confidence": round(float(item.get("confidence", 0)), 1),
        }
        for item in (parsed.get("results") or [])[:3]
    ]
    top_conf = ranked[0]["confidence"] if ranked else 0
    return {
        "results": ranked,
        "isRock": bool(parsed.get("isRock", True)),
        "unsure": (not parsed.get("isRock", True)) or (top_conf < THRESHOLD * 100),
        "threshold": round(THRESHOLD * 100),
        "observedFeatures": parsed.get("observedFeatures", []),
        "reasoning": parsed.get("reasoning", ""),
        "time_s": round(time.time() - t0, 2),
        "model": MODEL_NAME,
    }


class Camera:
    def __init__(self):
        self.cap, self.frame, self.running, self.error, self.count = None, None, False, None, 0
        self.lock, self.start_lock = threading.Lock(), threading.Lock()

    def start(self):
        with self.start_lock:
            if self.running:
                return True
            if cv2 is None:
                self.error = "opencv is not installed (pip install opencv-python)"
                return False
            cap = cv2.VideoCapture(CAM_INDEX, cv2.CAP_DSHOW) if os.name == "nt" else cv2.VideoCapture(CAM_INDEX)
            cap.set(cv2.CAP_PROP_FRAME_WIDTH, 1280)
            cap.set(cv2.CAP_PROP_FRAME_HEIGHT, 720)
            if not cap.isOpened():
                self.error = f"Cannot open camera {CAM_INDEX}."
                return False
            self.error, self.cap, self.frame, self.count, self.running = None, cap, None, 0, True
            threading.Thread(target=self._loop, daemon=True).start()
            return True

    def _loop(self):
        cap = self.cap
        while self.running:
            ok, f = cap.read()
            if ok:
                with self.lock:
                    self.frame, self.count = f, self.count + 1
            else:
                time.sleep(0.05)
        cap.release()

    def stop(self):
        self.running = False

    def wait_ready(self, frames=20, timeout=4):
        end = time.time() + timeout
        while self.count < frames and time.time() < end:
            time.sleep(0.05)

    def latest(self):
        with self.lock:
            return None if self.frame is None else self.frame.copy()


camera = Camera()
app = Flask(__name__)


@app.route("/")
def index():
    return render_template("index.html")


@app.route("/api/status")
def status():
    return jsonify(
        model_ok=bool(os.environ.get("GEMINI_API_KEY")),
        model_name=MODEL_NAME,
        classes=len(ACTIVE_CLASSES),
        camera_running=camera.running,
        camera_error=camera.error,
        threshold=round(THRESHOLD * 100),
    )


@app.route("/api/rocks")
def rocks_list():
    rocks = load_rocks()
    res = []
    for k, r in rocks.items():
        res.append({
            "key": k,
            "name": r.get("name", k.replace("_", " ").title()),
            "group": r.get("group", ""),
            "type": r.get("type", ""),
            "texture": r.get("texture", ""),
        })
    return jsonify(rocks=sorted(res, key=lambda x: x["name"]))


@app.route("/api/rock/<k>")
def rock_detail(k):
    rocks = load_rocks()
    if k not in rocks:
        return jsonify(error="unknown rock"), 404
    r = dict(rocks[k])
    r["key"] = k
    return jsonify(r)


@app.route("/video")
def video():
    if not camera.start():
        return jsonify(error=camera.error), 503

    def gen():
        while camera.running:
            f = camera.latest()
            if f is None:
                time.sleep(0.05)
                continue
            ok, buf = cv2.imencode(".jpg", f, [cv2.IMWRITE_JPEG_QUALITY, 70])
            yield b"--frame\\r\\nContent-Type: image/jpeg\\r\\n\\r\\n" + buf.tobytes() + b"\\r\\n"
            time.sleep(0.06)

    return Response(gen(), mimetype="multipart/x-mixed-replace; boundary=frame")


@app.route("/api/camera/stop", methods=["POST"])
def camera_stop():
    camera.stop()
    return jsonify(ok=True)


@app.route("/api/scan", methods=["POST"])
def scan():
    if not camera.start():
        return jsonify(error=camera.error), 503
    camera.wait_ready()
    frame = camera.latest()
    if frame is None:
        return jsonify(error="camera returned no image"), 503
    return jsonify(classify(Image.fromarray(cv2.cvtColor(frame, cv2.COLOR_BGR2RGB))))


@app.route("/api/identify", methods=["POST"])
def identify():
    f = request.files.get("image")
    if f is None:
        return jsonify(error="no image"), 400
    try:
        img = Image.open(f.stream)
    except Exception:
        return jsonify(error="not a valid image"), 400
    return jsonify(classify(img))


if __name__ == "__main__":
    print(f"\\nGeoScout is running: http://localhost:{PORT}  (model: {MODEL_NAME})\\n")
    if os.environ.get("GEO_OPEN") == "1":
        threading.Timer(1.5, lambda: webbrowser.open(f"http://localhost:{PORT}")).start()
    app.run(host="0.0.0.0", port=PORT, threaded=True)
`;
}
