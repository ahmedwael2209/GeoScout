#!/usr/bin/env python3
"""Package GeoScout dist/ + Raspberry Pi offline launcher into a single ZIP file."""
import pathlib
import sys
import zipfile

ROOT = pathlib.Path(__file__).resolve().parent.parent.parent
DIST_DIR = ROOT / "dist"
PI_DIR = ROOT / "scripts" / "pi"
LABELS_SRC = ROOT / "public" / "assets" / "aistudio" / "labels_79b88588.txt"

DEFAULT_LABELS = "\n".join([
    "0 andesite",
    "1 basalt",
    "2 conglomerate",
    "3 gabbro",
    "4 gneiss",
    "5 granite",
    "6 limestone",
    "7 marble",
    "8 quartzite",
    "9 sandstone",
    "10 Obsidian",
    "11 pumice",
]) + "\n"

def main():
    out_zip = pathlib.Path(sys.argv[1])
    if not DIST_DIR.exists():
        raise FileNotFoundError("dist/ folder missing — run npm run build first.")

    with zipfile.ZipFile(out_zip, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=6) as zf:
        prefix = "GeoScout-Pi"

        # Add compiled offline web app (HTML, JS, CSS, all 12 rock photos, LiteRT WASM)
        for item in sorted(DIST_DIR.rglob("*")):
            if item.is_file():
                rel = item.relative_to(DIST_DIR).as_posix()
                zf.write(item, f"{prefix}/dist/{rel}")

        # Add Pi/Windows launcher scripts and README
        for name in ("start_pi.py", "run_pi.sh", "start_pi.bat", "README_PI.txt"):
            src = PI_DIR / name
            if src.exists():
                info = zipfile.ZipInfo(f"{prefix}/{name}")
                if name.endswith(".sh") or name.endswith(".py"):
                    info.external_attr = 0o755 << 16
                else:
                    info.external_attr = 0o644 << 16
                zf.writestr(info, src.read_bytes())

        # Pre-populate model/labels.txt with the user's exact 12 rocks
        labels_bytes = LABELS_SRC.read_bytes() if LABELS_SRC.exists() else DEFAULT_LABELS.encode("utf-8")
        zf.writestr(f"{prefix}/model/labels.txt", labels_bytes)

        # Include bundled .tflite model automatically if present
        for model_dir in (ROOT / "public" / "model", ROOT / "public" / "assets" / "aistudio"):
            if model_dir.exists():
                tflites = sorted(model_dir.glob("*.tflite"))
                if tflites:
                    zf.write(tflites[0], f"{prefix}/model/{tflites[0].name}")
                    break

if __name__ == "__main__":
    main()
