import asyncio
import json
import math
import os
import struct
import sys
import wave

sys.path.insert(0, r"D:\python-libs")
import edge_tts


def generate_studio_bgm(out_wav: str, duration_sec: float = 75.0, sr: int = 44100):
    """Synthesize a warm, clean, 100% royalty-free editorial marimba/ambient lo-fi BGM loop."""
    if os.path.exists(out_wav) and os.path.getsize(out_wav) > 100000:
        return
    os.makedirs(os.path.dirname(out_wav), exist_ok=True)
    # Warm uplifting C-major / A-minor editorial marimba arpeggio (Kurzgesagt/Vox documentary vibe)
    chords = [
        [261.63, 329.63, 392.00, 493.88],  # Cmaj7
        [220.00, 261.63, 329.63, 392.00],  # Am7
        [174.61, 220.00, 261.63, 329.63],  # Fmaj7
        [196.00, 246.94, 293.66, 392.00],  # G6
    ]
    n_samples = int(duration_sec * sr)
    beat_len = 0.5  # 120 BPM relaxed pulse
    frames = bytearray()

    for i in range(n_samples):
        t = i / sr
        beat_idx = int(t / beat_len)
        beat_pos = (t % beat_len) / beat_len
        chord = chords[(beat_idx // 4) % len(chords)]

        # Warm mellow pad
        pad = (
            math.sin(2 * math.pi * chord[0] * 0.5 * t) * 0.16
            + math.sin(2 * math.pi * chord[1] * 0.5 * t) * 0.10
            + math.sin(2 * math.pi * chord[2] * 0.5 * t) * 0.08
        )

        # Gentle plucked marimba note on each beat
        note_freq = chord[beat_idx % len(chord)]
        env = math.exp(-beat_pos * 5.8) * min(1.0, beat_pos * 28.0)
        pluck = (
            math.sin(2 * math.pi * note_freq * t) * 0.24
            + math.sin(2 * math.pi * note_freq * 2.0 * t) * 0.05
        ) * env

        # Subtle warm bass pulse on downbeat
        bass_env = math.exp(-((t % (beat_len * 2)) / (beat_len * 2)) * 4.5)
        bass = math.sin(2 * math.pi * chord[0] * 0.25 * t) * 0.18 * bass_env

        # Gentle fade in/out
        fade = min(1.0, t / 1.5, max(0.0, (duration_sec - t) / 2.0))
        val = max(-0.95, min(0.95, (pad + pluck + bass) * 0.42 * fade))
        frames.extend(struct.pack("<h", int(val * 32767)))

    with wave.open(out_wav, "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        wf.writeframes(frames)


async def synth_scene(text: str, voice: str, rate: str, mp3_path: str):
    comm = edge_tts.Communicate(text=text, voice=voice, rate=rate, boundary="WordBoundary")
    words = []
    with open(mp3_path, "wb") as out_f:
        async for chunk in comm.stream():
            ctype = chunk.get("type")
            if ctype == "audio":
                out_f.write(chunk["data"])
            elif ctype == "WordBoundary":
                start_s = chunk["offset"] / 10_000_000.0
                dur_s = chunk["duration"] / 10_000_000.0
                words.append({
                    "word": chunk["text"],
                    "start": round(start_s, 3),
                    "end": round(start_s + dur_s, 3),
                })

    # Fallback approximate word timing if Edge returned SentenceBoundary only
    if not words:
        tokens = [w for w in text.strip().split() if w]
        est_total = max(2.2, len(tokens) * 0.34)
        step = est_total / max(1, len(tokens))
        for idx, tok in enumerate(tokens):
            words.append({
                "word": tok,
                "start": round(idx * step, 3),
                "end": round((idx + 1) * step, 3),
            })

    end_sec = max((w["end"] for w in words), default=3.0) + 0.38
    return words, round(end_sec, 3)


async def main():
    spec_path = sys.argv[1]
    out_dir = sys.argv[2]
    bgm_path = sys.argv[3]
    os.makedirs(out_dir, exist_ok=True)
    generate_studio_bgm(bgm_path, duration_sec=75.0)

    with open(spec_path, "r", encoding="utf-8") as f:
        spec = json.load(f)

    voice = spec.get("voice") or "id-ID-ArdiNeural"
    rate = spec.get("rate") or "+8%"
    scenes = spec.get("scenes") or []

    timeline_scenes = []
    all_words = []
    cursor = 0.0
    mp3_parts = []

    for idx, sc in enumerate(scenes):
        clean_text = str(sc.get("vo") or "").strip().strip('"“”')
        if not clean_text:
            clean_text = str(sc.get("shot") or f"Adegan {idx + 1}")
        part_mp3 = os.path.join(out_dir, f"scene-{idx + 1:02d}.mp3")
        words, dur = await synth_scene(clean_text, voice, rate, part_mp3)
        mp3_parts.append(part_mp3)

        shifted = []
        for w in words:
            sw = {
                "word": w["word"],
                "start": round(cursor + w["start"], 3),
                "end": round(cursor + w["end"], 3),
                "sceneIdx": idx,
            }
            shifted.append(sw)
            all_words.append(sw)

        timeline_scenes.append({
            "sceneIdx": idx,
            "no": sc.get("no") or f"{idx + 1:02d}",
            "start": round(cursor, 3),
            "end": round(cursor + dur, 3),
            "duration": dur,
            "vo": clean_text,
            "file": os.path.basename(part_mp3),
            "words": shifted,
        })
        cursor += dur

    manifest = {
        "voice": voice,
        "rate": rate,
        "totalDuration": round(cursor, 3),
        "parts": mp3_parts,
        "scenes": timeline_scenes,
        "words": all_words,
    }
    with open(os.path.join(out_dir, "vo-timeline.json"), "w", encoding="utf-8") as f:
        json.dump(manifest, f, ensure_ascii=False, indent=2)

    print(json.dumps({"ok": True, "totalDuration": manifest["totalDuration"], "wordCount": len(all_words)}))


if __name__ == "__main__":
    asyncio.run(main())
