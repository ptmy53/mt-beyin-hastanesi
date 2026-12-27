"""MT Beyin Hastanesi - karakter seslendirmelerini üretir.

Model: wite-tech/pocket-tts-turkish (Hugging Face)
Erkek karakterler: male_3 · Kadın karakterler: female_3

Kullanım:
    python voicegen.py            # eksik olan tüm sesleri üretir
    python voicegen.py --limit 1  # sadece ilk satırı dener
    python voicegen.py --force    # var olanları yeniden üretir
"""
import argparse
import json
import sys
from pathlib import Path

from pocket_tts import TTSModel
import scipy.io.wavfile as wavfile

BASE = Path(__file__).resolve().parents[1]
LINES_PATH = BASE / "voice-lines.json"
OUTPUT_DIR = BASE / "assets" / "office" / "voices"
LINES_JS = OUTPUT_DIR / "lines.js"
CONFIG = "hf://wite-tech/pocket-tts-turkish/config.yaml"
VOICES = {
    "m": "hf://wite-tech/pocket-tts-turkish/voices/male_3.wav",
    "f": "hf://wite-tech/pocket-tts-turkish/voices/female_3.wav",
}


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--limit", type=int, default=0)
    parser.add_argument("--force", action="store_true")
    args = parser.parse_args()

    lines = json.loads(LINES_PATH.read_text("utf-8"))
    if args.limit:
        lines = lines[: args.limit]
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

    print("Model yükleniyor:", CONFIG, flush=True)
    model = TTSModel.load_model(config=CONFIG)
    print("Ses tonları hazırlanıyor (ilk seferde indirilebilir)...", flush=True)
    states = {g: model.get_state_for_audio_prompt(v) for g, v in VOICES.items()}

    for line in lines:
        for gender in ("m", "f"):
            out = OUTPUT_DIR / f"{gender}_{line['id']}.wav"
            if out.exists() and not args.force:
                continue
            audio = model.generate_audio(states[gender], line["text"])
            wavfile.write(str(out), model.sample_rate, audio.detach().cpu().numpy())
            print("yazıldı:", out.name, flush=True)

    # oyunun okuyabileceği satır listesi
    payload = {"chat": [l for l in lines if l["id"].startswith("l")], "single": {l["id"]: l["text"] for l in lines if not l["id"].startswith("l")}}
    LINES_JS.write_text("window.VOICE_LINES = " + json.dumps(payload, ensure_ascii=False) + ";\n", "utf-8")
    print("bitti:", LINES_JS, flush=True)
    return 0


if __name__ == "__main__":
    sys.exit(main())
