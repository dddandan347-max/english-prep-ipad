import argparse
import json
import os
import subprocess
import numpy as np
from faster_whisper import WhisperModel


def decode_audio_ffmpeg(audio_path: str, sr: int = 16000) -> np.ndarray:
    cmd = [
        "ffmpeg", "-nostdin", "-threads", "0", "-i", audio_path,
        "-f", "f32le", "-acodec", "pcm_f32le", "-ac", "1", "-ar", str(sr), "pipe:1"
    ]
    proc = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, check=True)
    return np.frombuffer(proc.stdout, dtype=np.float32)


def load_model(model_size: str = "small"):
    try:
        m = WhisperModel(model_size, device="cuda", compute_type="float16")
        return m, "cuda:float16"
    except Exception:
        m = WhisperModel(model_size, device="cpu", compute_type="int8", cpu_threads=8)
        return m, "cpu:int8"


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--audio", required=True)
    parser.add_argument("--out", required=True)
    parser.add_argument("--model", default="small")
    args = parser.parse_args()

    audio = decode_audio_ffmpeg(args.audio)
    duration_sec = round(len(audio) / 16000.0, 2)
    model, backend = load_model(args.model)

    segments_gen, _ = model.transcribe(
        audio,
        vad_filter=True,
        vad_parameters={"min_silence_duration_ms": 400},
        condition_on_previous_text=True,
    )

    segments = []
    for seg in segments_gen:
        txt = (seg.text or "").strip()
        if not txt:
            continue
        segments.append({
            "startSec": round(float(seg.start), 2),
            "endSec": round(float(seg.end), 2),
            "text": txt,
        })

    os.makedirs(os.path.dirname(os.path.abspath(args.out)), exist_ok=True)
    with open(args.out, "w", encoding="utf-8") as f:
        json.dump(
            {
                "ok": True,
                "backend": backend,
                "durationSec": duration_sec,
                "segments": segments,
                "rawText": "\n".join(s["text"] for s in segments),
            },
            f,
            ensure_ascii=False,
            indent=2,
        )


if __name__ == "__main__":
    main()
