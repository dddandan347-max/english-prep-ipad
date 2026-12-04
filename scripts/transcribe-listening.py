import os
import re
import json
import time
import subprocess
import argparse
import numpy as np
from faster_whisper import WhisperModel

ABBREV_RE = re.compile(r"^(Mr|Mrs|Ms|Dr|Prof|Sr|Jr|St|No|vs|etc|U\.S|U\.K)\.$", re.I)


def decode_audio_ffmpeg(audio_path: str, sr: int = 16000) -> np.ndarray:
    cmd = [
        "ffmpeg", "-nostdin", "-threads", "0", "-i", audio_path,
        "-f", "f32le", "-acodec", "pcm_f32le", "-ac", "1", "-ar", str(sr), "pipe:1"
    ]
    proc = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, check=True)
    return np.frombuffer(proc.stdout, dtype=np.float32)


def load_model(model_size: str = "small.en"):
    try:
        m = WhisperModel(model_size, device="cuda", compute_type="float16")
        return m, "cuda:float16"
    except Exception:
        m = WhisperModel(model_size, device="cpu", compute_type="int8", cpu_threads=8)
        return m, "cpu:int8"


def tag_cet6_episodes(sentences: list) -> list:
    ep_order = ["dir", "conv1", "conv2", "pass1", "pass2", "lect1", "lect2", "lect3"]
    ep_rank = {e: idx for idx, e in enumerate(ep_order)}

    ep_rules = [
        (re.compile(r"\bsection\s+[abc]\b", re.I), "dir"),
        (re.compile(r"\bconversation\s+(?:one|1)\b", re.I), "conv1"),
        (re.compile(r"\bconversation\s+(?:two|2)\b", re.I), "conv2"),
        (re.compile(r"\bpassage\s+(?:one|1)\b", re.I), "pass1"),
        (re.compile(r"\bpassage\s+(?:two|2)\b", re.I), "pass2"),
        (re.compile(r"\brecording\s+(?:one|1)\b", re.I), "lect1"),
        (re.compile(r"\brecording\s+(?:two|2)\b", re.I), "lect2"),
        (re.compile(r"\brecording\s+(?:three|3)\b", re.I), "lect3"),
        (re.compile(r"\bquestions?\s+(?:one|1)\s*(?:to|through|-|–)\s*(?:four|4)\b", re.I), "conv1"),
        (re.compile(r"\bquestions?\s+(?:five|5)\s*(?:to|through|-|–)\s*(?:eight|8)\b", re.I), "conv2"),
        (re.compile(r"\bquestions?\s+(?:nine|9)\s*(?:to|through|-|–)\s*(?:eleven|11)\b", re.I), "pass1"),
        (re.compile(r"\bquestions?\s+12\s*(?:to|through|-|–)\s*15\b", re.I), "pass2"),
        (re.compile(r"\bquestions?\s+16\s*(?:to|through|-|–)\s*18\b", re.I), "lect1"),
        (re.compile(r"\bquestions?\s+19\s*(?:to|through|-|–)\s*21\b", re.I), "lect2"),
        (re.compile(r"\bquestions?\s+22\s*(?:to|through|-|–)\s*25\b", re.I), "lect3"),
    ]

    def ep_for_qnum(q: int) -> str:
        if q <= 4:
            return "conv1"
        if q <= 8:
            return "conv2"
        if q <= 11:
            return "pass1"
        if q <= 15:
            return "pass2"
        if q <= 18:
            return "lect1"
        if q <= 21:
            return "lect2"
        return "lect3"

    current_ep = "dir"
    highest_rank = 0
    for s in sentences:
        t = s["en"]
        # Keep Section B/C spoken directions in 'dir' before Passage 1 / Recording 1 starts
        if re.search(r"\bsection\s+[abc]\b", t, re.I) or re.search(
            r"\bin this section,?\s+you will hear\b|\brecordings? will be played only once\b|\bboth the (?:conversation|passage) and the questions\b",
            t,
            re.I,
        ):
            s["episode"] = "dir"
            continue
        for pat, ep in ep_rules[1:]:
            if pat.search(t):
                if ep_rank[ep] >= highest_rank:
                    current_ep = ep
                    highest_rank = ep_rank[ep]
                break
        s["episode"] = current_ep

    # Backfill fallback when an intro announcement ("Passage 1." / "Recording 2.") was dropped by ASR
    q_cue_re = re.compile(r"\bquestion(?:s\s+(\d{1,2})\s*(?:to|through|-|–)|(?:\s+(\d{1,2})))\b", re.I)
    for i, s in enumerate(sentences):
        m = q_cue_re.search(s["en"])
        if not m:
            continue
        q_num = int(m.group(1) or m.group(2))
        if not (1 <= q_num <= 25):
            continue
        target_ep = ep_for_qnum(q_num)
        if s["episode"] == "dir" or target_ep == "conv1":
            continue
        target_rank = ep_rank[target_ep]
        prev_ep = ep_order[target_rank - 1]
        # Run backfill if current Question cue OR the immediately preceding spoken sentence is still tagged prev_ep
        need_backfill = (s["episode"] == prev_ep) or (i > 0 and sentences[i - 1]["episode"] == prev_ep)
        if not need_backfill:
            continue
        k = i if s["episode"] == prev_ep else i - 1
        while k >= 0:
            if sentences[k]["episode"] == "dir":
                break
            if ep_rank.get(sentences[k]["episode"], 0) < target_rank - 1:
                break
            # Stop right after the previous episode's last Question + its 1-sentence stem
            if k < i and re.search(r"\bquestion\s+\d{1,2}\b", sentences[k]["en"], re.I):
                if k + 1 < i and sentences[k + 1]["episode"] == target_ep:
                    sentences[k + 1]["episode"] = prev_ep
                break
            if k < i - 1 and (sentences[k + 1]["startSec"] - sentences[k]["endSec"] > 10.0):
                break
            sentences[k]["episode"] = target_ep
            k -= 1
        for f in range(i + 1, len(sentences)):
            if sentences[f]["episode"] == prev_ep:
                sentences[f]["episode"] = target_ep
            elif ep_rank.get(sentences[f]["episode"], 0) >= target_rank:
                if sentences[f]["episode"] != target_ep:
                    break

    # Fallback if an episode cue + all its trailing Question cues were dropped/muted (e.g., lect2 -> lect3 split by >= 10s answer pause)
    present_eps = {s["episode"] for s in sentences}
    if "lect2" in present_eps and "lect3" not in present_eps:
        l2_indices = [idx for idx, s in enumerate(sentences) if s["episode"] == "lect2"]
        if l2_indices:
            l2_start_t = sentences[l2_indices[0]]["startSec"]
            for idx in l2_indices:
                if idx + 1 >= len(sentences):
                    continue
                gap = sentences[idx + 1]["startSec"] - sentences[idx]["endSec"]
                if (
                    sentences[idx]["startSec"] - l2_start_t >= 110.0
                    and gap >= 10.0
                    and ("?" in sentences[idx]["en"] or re.search(r"\bquestion\b", sentences[idx]["en"], re.I))
                ):
                    for tail in range(idx + 1, len(sentences)):
                        if sentences[tail]["episode"] == "lect2":
                            sentences[tail]["episode"] = "lect3"
                    break

    return sentences


def words_to_sentences(raw_segments) -> list:
    all_words = []
    for seg in raw_segments:
        if getattr(seg, "words", None):
            for w in seg.words:
                txt = (w.word or "").strip()
                if txt:
                    all_words.append((float(w.start), float(w.end), txt))
        else:
            txt = " ".join((seg.text or "").strip().split())
            if txt:
                all_words.append((float(seg.start), float(seg.end), txt))

    sentences = []
    buf = []
    buf_start = None
    buf_end = 0.0

    def flush():
        nonlocal buf, buf_start, buf_end
        if not buf or buf_start is None:
            buf = []
            buf_start = None
            return
        sent_text = " ".join(buf).strip()
        sent_text = re.sub(r"\s+([,.!?;:])", r"\1", sent_text)
        if sent_text:
            sentences.append({
                "startSec": round(buf_start, 2),
                "endSec": round(buf_end, 2),
                "en": sent_text,
            })
        buf = []
        buf_start = None

    for i, (ws, we, wtxt) in enumerate(all_words):
        if buf_start is None:
            buf_start = ws
        buf.append(wtxt)
        buf_end = we

        # Split cleanly on pause > 1.4s or sentence punctuation
        next_gap = (all_words[i + 1][0] - we) if i + 1 < len(all_words) else 0.0
        ends_punct = bool(re.search(r'[.?!]["\')\]]*$', wtxt)) and not ABBREV_RE.match(wtxt)
        if ends_punct or next_gap > 1.35 or len(buf) >= 34:
            flush()

    flush()
    return tag_cet6_episodes(sentences)


def transcribe_file(audio_path: str, model_size: str = "small.en") -> dict:
    t0 = time.time()
    audio = decode_audio_ffmpeg(audio_path)
    duration_sec = round(len(audio) / 16000.0, 2)

    prompt = (
        "CET-6 College English Test Band 6 listening comprehension. "
        "Section A. Conversation One. Conversation Two. "
        "Section B. Passage One. Passage Two. "
        "Section C. Recording One. Recording Two. Recording Three. "
        "Questions 1 to 4 are based on the conversation you have just heard. Question 1."
    )

    def run_with(model):
        segs, _ = model.transcribe(
            audio,
            language="en",
            beam_size=3,
            vad_filter=True,
            vad_parameters=dict(min_silence_duration_ms=320),
            word_timestamps=True,
            initial_prompt=prompt,
            condition_on_previous_text=True,
        )
        return words_to_sentences(segs)

    model, backend = load_model(model_size)
    try:
        sentences = run_with(model)
    except Exception:
        model = WhisperModel(model_size, device="cpu", compute_type="int8", cpu_threads=8)
        backend = "cpu:int8"
        sentences = run_with(model)

    return {
        "backend": backend,
        "durationSec": duration_sec,
        "elapsedSec": round(time.time() - t0, 2),
        "segments": sentences,
    }


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--audio", required=True)
    parser.add_argument("--out", default="")
    parser.add_argument("--model", default="small.en")
    args = parser.parse_args()

    res = transcribe_file(args.audio, args.model)
    if args.out:
        os.makedirs(os.path.dirname(os.path.abspath(args.out)), exist_ok=True)
        with open(args.out, "w", encoding="utf-8") as f:
            json.dump(res, f, ensure_ascii=False, indent=2)
    print(json.dumps({
        "backend": res["backend"],
        "durationSec": res["durationSec"],
        "elapsedSec": res["elapsedSec"],
        "count": len(res["segments"]),
        "sample": res["segments"][:10],
    }, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
