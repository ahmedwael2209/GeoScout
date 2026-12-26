"""
GeoScout web app.
  - Search tab: type a rock name (or "igneous", "glassy"...) -> photos + details
  - Scan tab:   live camera + "Scan" button -> the Teachable Machine model names the rock

Run:   python app.py          then open  http://localhost:5000   (or http://<pi-ip>:5000 from another device)
Needs: tm/  (model_unquant.tflite + labels.txt) in the PROJECT folder (the folder that contains app/)
Env:   GEO_CAM=1 (camera number)   GEO_THRESHOLD=0.7   GEO_TM=path\\to\\tm   GEO_OPEN=1 (open the browser)
"""
import json
import os
import pathlib
import threading
import time
import webbrowser

import numpy as np
from flask import Flask, Response, jsonify, render_template, request
from PIL import Image

try:
    import cv2
except ImportError:
    cv2 = None

BASE = pathlib.Path(__file__).resolve().parent
ROOT = BASE.parent
TM_DIR = pathlib.Path(os.environ.get("GEO_TM", ROOT / "tm"))
CAM_INDEX = int(os.environ.get("GEO_CAM", "0"))
THRESHOLD = float(os.environ.get("GEO_THRESHOLD", "0.60"))
DATA_FILE = BASE / "data" / "rocks.json"
PORT = int(os.environ.get("GEO_PORT", "5000"))


def key(name):
    return name.strip().lower().replace(" ", "_")


# ------------------------------------------------------------------ model
labels, interp, inp, out, H, W, model_error = [], None, None, None, 224, 224, None
model_lock = threading.Lock()


def load_labels(path):
    res = []
    for line in open(path, encoding="utf-8"):
        line = line.strip()
        if not line:
            continue
        head, _, tail = line.partition(" ")
        res.append(tail.strip() if head.isdigit() and tail else line)
    return res


def load_interpreter(path):
    try:
        from ai_edge_litert.interpreter import Interpreter
    except ImportError:
        try:
            from tflite_runtime.interpreter import Interpreter
        except ImportError:
            import tensorflow as tf
            Interpreter = tf.lite.Interpreter
    it = Interpreter(model_path=str(path))
    it.allocate_tensors()
    return it


def init_model():
    global labels, interp, inp, out, H, W, model_error
    try:
        files = sorted(TM_DIR.glob("*.tflite"))
        if not files:
            raise FileNotFoundError(f"no .tflite file in {TM_DIR}")
        labels = load_labels(TM_DIR / "labels.txt")
        chosen = next((f for f in files if f.name == "model_unquant.tflite"), files[0])
        interp = load_interpreter(chosen)
        inp, out = interp.get_input_details()[0], interp.get_output_details()[0]
        _, H, W, _ = inp["shape"]
        model_error = None
    except Exception as e:  # the search part keeps working without a model
        model_error = str(e)
        labels, interp = [], None


def preprocess(img):
    img = img.convert("RGB")
    w, h = img.size
    s = min(w, h)
    left, top = (w - s) // 2, (h - s) // 2
    img = img.crop((left, top, left + s, top + s))            # centre square, like Teachable Machine
    arr = np.asarray(img.resize((int(W), int(H)), Image.BILINEAR), dtype=np.float32)
    if inp["dtype"] == np.float32:
        arr = arr / 127.5 - 1.0
    else:
        arr = arr.astype(inp["dtype"])
    return arr[None, ...]


def predict(img):
    interp.set_tensor(inp["index"], preprocess(img))
    interp.invoke()
    o = interp.get_tensor(out["index"])[0].astype(np.float32)
    if out["dtype"] != np.float32:
        scale, zero = out["quantization"]
        o = scale * (o - zero)
    return o


def classify(img):
    t0 = time.time()
    with model_lock:
        probs = predict(img)
    order = np.argsort(probs)[::-1][:3]
    rocks = load_rocks()
    results = [{"key": key(labels[i]),
                "name": rocks.get(key(labels[i]), {}).get("name", labels[i].replace("_", " ").title()),
                "confidence": round(float(probs[i]) * 100, 1)} for i in order]
    return {"results": results, "unsure": bool(probs[order[0]] < THRESHOLD),
            "threshold": round(THRESHOLD * 100), "time_s": round(time.time() - t0, 2)}


# ------------------------------------------------------------------ camera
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
                self.error = f"Cannot open camera {CAM_INDEX}. Close other apps using it, or set GEO_CAM=1"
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

    def wait_ready(self, frames=30, timeout=5):
        end = time.time() + timeout
        while self.count < frames and time.time() < end:   # let auto white balance / exposure settle
            time.sleep(0.05)

    def latest(self):
        with self.lock:
            return None if self.frame is None else self.frame.copy()


camera = Camera()


# ------------------------------------------------------------------ data
CONTENT_FILE = BASE / "data" / "content.json"


def is_empty(v):
    if isinstance(v, dict):
        return all(is_empty(x) for x in v.values())
    return v in (None, "", [])


def load_rocks():
    """rocks.json (your edits, photos, Wikipedia text) + content.json (uses, locations, identification tips).
    A non-empty value in rocks.json always wins, so you can override anything by editing rocks.json."""
    rocks = json.load(open(DATA_FILE, encoding="utf-8")) if DATA_FILE.exists() else {}
    content = json.load(open(CONTENT_FILE, encoding="utf-8")) if CONTENT_FILE.exists() else {}
    for k, extra in content.items():
        if k.startswith("_"):
            continue
        merged = dict(extra)
        merged.update({a: b for a, b in rocks.get(k, {}).items() if not is_empty(b)})
        rocks[k] = merged
    return rocks


def image_list(k, r):
    return [dict(i, url=f"/static/rocks/{k}/{i['file']}") for i in (r.get("images") or [])
            if (BASE / "static" / "rocks" / k / i["file"]).exists()]


def visible_keys(rocks):
    return [key(l) for l in labels] if labels else list(rocks)


app = Flask(__name__)


@app.route("/")
def index():
    return render_template("index.html")


@app.route("/api/status")
def status():
    return jsonify(model_ok=interp is not None, model_error=model_error, classes=len(labels),
                   camera_running=camera.running, camera_error=camera.error, threshold=round(THRESHOLD * 100))


@app.route("/api/rocks")
def rocks_list():
    rocks, res = load_rocks(), []
    for k in visible_keys(rocks):
        r = rocks.get(k, {})
        imgs = image_list(k, r)
        text = " ".join([r.get("name", k.replace("_", " ")), r.get("group", ""), r.get("type", ""), r.get("texture", ""),
                         r.get("description", ""), " ".join(r.get("uses") or []), " ".join(r.get("identify") or []),
                         " ".join((r.get("locations") or {}).get("egypt", []) + (r.get("locations") or {}).get("world", [])),
                         (r.get("wiki") or {}).get("extract", "")[:600]]).lower()
        res.append({"key": k, "name": r.get("name", k.replace("_", " ").title()), "group": r.get("group", ""),
                    "type": r.get("type", ""), "texture": r.get("texture", ""),
                    "thumb": imgs[0]["url"] if imgs else None, "text": text})
    return jsonify(rocks=sorted(res, key=lambda x: x["name"]))


@app.route("/api/rock/<k>")
def rock_detail(k):
    rocks = load_rocks()
    if k not in rocks and k not in [key(l) for l in labels]:
        return jsonify(error="unknown rock"), 404
    r = dict(rocks.get(k, {"name": k.replace("_", " ").title()}))
    r["key"], r["images"] = k, image_list(k, r)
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
            yield b"--frame\r\nContent-Type: image/jpeg\r\n\r\n" + buf.tobytes() + b"\r\n"
            time.sleep(0.06)
    return Response(gen(), mimetype="multipart/x-mixed-replace; boundary=frame")


@app.route("/api/camera/stop", methods=["POST"])
def camera_stop():
    camera.stop()
    return jsonify(ok=True)


@app.route("/api/scan", methods=["POST"])
def scan():
    if interp is None:
        return jsonify(error=f"model not loaded: {model_error}"), 503
    if not camera.start():
        return jsonify(error=camera.error), 503
    camera.wait_ready()
    frame = camera.latest()
    if frame is None:
        return jsonify(error="camera returned no image"), 503
    return jsonify(classify(Image.fromarray(cv2.cvtColor(frame, cv2.COLOR_BGR2RGB))))


@app.route("/api/identify", methods=["POST"])
def identify():
    if interp is None:
        return jsonify(error=f"model not loaded: {model_error}"), 503
    f = request.files.get("image")
    if f is None:
        return jsonify(error="no image"), 400
    try:
        img = Image.open(f.stream)
    except Exception:
        return jsonify(error="not a valid image"), 400
    return jsonify(classify(img))


init_model()

if __name__ == "__main__":
    print(f"\nGeoScout is running:  http://localhost:{PORT}")
    print(f"Model: {'OK, ' + str(len(labels)) + ' rocks' if interp else 'NOT loaded (' + str(model_error) + ')'}\n")
    if os.environ.get("GEO_OPEN") == "1":
        threading.Timer(1.5, lambda: webbrowser.open(f"http://localhost:{PORT}")).start()
    app.run(host="0.0.0.0", port=PORT, threaded=True)
