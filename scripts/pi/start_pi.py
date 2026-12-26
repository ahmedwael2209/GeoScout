#!/usr/bin/env python3
"""
GeoScout Offline Server for Raspberry Pi 4B (and Windows/Linux/macOS).
Uses ONLY the Python 3 standard library — no pip installs, no Node.js, no internet required.

Usage:
    python3 start_pi.py
Then open http://localhost:5000 in Chromium.
Put your Teachable Machine model (.tflite) and labels.txt inside the "model/" folder.
"""
import functools
import http.server
import json
import mimetypes
import os
import pathlib
import socketserver
import threading
import urllib.parse
import webbrowser

BASE = pathlib.Path(__file__).resolve().parent
DIST_DIR = BASE / "dist"
MODEL_DIR = BASE / "model"
PORT = int(os.environ.get("GEO_PORT", "5000"))

mimetypes.add_type("application/wasm", ".wasm")
mimetypes.add_type("application/javascript", ".js")
mimetypes.add_type("application/octet-stream", ".tflite")
mimetypes.add_type("image/jpeg", ".jpg")


def find_local_model():
    if not MODEL_DIR.exists():
        return None, None
    tflites = sorted(MODEL_DIR.glob("*.tflite"))
    if not tflites:
        return None, None
    chosen = next((f for f in tflites if f.name == "model_unquant.tflite"), tflites[0])
    labels_file = MODEL_DIR / "labels.txt"
    return chosen, labels_file if labels_file.exists() else None


class GeoScoutHandler(http.server.SimpleHTTPRequestHandler):
    def do_GET(self):
        parsed = urllib.parse.urlparse(self.path)
        req_path = parsed.path

        if req_path == "/api/local-model":
            model_file, labels_file = find_local_model()
            if not model_file:
                self._send_json({"available": False})
                return
            labels_text = labels_file.read_text(encoding="utf-8") if labels_file else ""
            self._send_json({
                "available": True,
                "modelFile": model_file.name,
                "modelUrl": f"/model/{urllib.parse.quote(model_file.name)}",
                "fileSizeBytes": model_file.stat().st_size,
                "labelsFile": labels_file.name if labels_file else None,
                "labelsText": labels_text,
            })
            return

        if req_path.startswith("/model/"):
            rel = urllib.parse.unquote(req_path[len("/model/"):])
            candidate = (MODEL_DIR / rel).resolve()
            if MODEL_DIR.resolve() not in candidate.parents or not candidate.is_file():
                self.send_error(404, "Model file not found")
                return
            ctype = mimetypes.guess_type(str(candidate))[0] or "application/octet-stream"
            data = candidate.read_bytes()
            self.send_response(200)
            self.send_header("Content-Type", ctype)
            self.send_header("Content-Length", str(len(data)))
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            self.wfile.write(data)
            return

        if req_path == "/api/status":
            model_file, _ = find_local_model()
            self._send_json({
                "model_ok": model_file is not None,
                "model": model_file.name if model_file else "none",
                "classes": 12,
                "threshold": 60,
                "mode": "offline-pi",
            })
            return

        # Serve SPA fallback for non-file routes
        target = (DIST_DIR / req_path.lstrip("/")).resolve()
        if req_path == "/" or (not target.exists() and not req_path.startswith("/api/")):
            self.path = "/index.html"

        super().do_GET()

    def _send_json(self, obj, status=200):
        body = json.dumps(obj).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, format, *args):
        print(f"[GeoScout] {format % args}")


class ReusableTCPServer(socketserver.ThreadingMixIn, socketserver.TCPServer):
    allow_reuse_address = True
    daemon_threads = True


def main():
    if not DIST_DIR.exists():
        print("ERROR: dist/ folder not found next to start_pi.py.")
        return

    model_file, labels_file = find_local_model()
    print("\n========================================")
    print("  GeoScout Offline Server (Raspberry Pi)")
    print("========================================")
    print(f"URL:   http://localhost:{PORT}")
    if model_file:
        print(f"Model: {model_file.name}  (labels: {'YES' if labels_file else 'missing'})")
    else:
        print("Model: Not found in model/ folder yet.")
        print("       Copy model_unquant.tflite into model/ OR upload it in the AI File tab.")
    print("Press Ctrl+C to stop.\n")

    handler = functools.partial(GeoScoutHandler, directory=str(DIST_DIR))

    if os.environ.get("GEO_OPEN") == "1":
        threading.Timer(1.2, lambda: webbrowser.open(f"http://localhost:{PORT}")).start()

    with ReusableTCPServer(("0.0.0.0", PORT), handler) as httpd:
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print("\nStopped GeoScout.")


if __name__ == "__main__":
    main()
