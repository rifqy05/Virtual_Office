"""
Anti-Cheat Coherent Motion Energy QA & Contact Sheet Generator (Fase 3 / Addendum §4).

Algorithm (RAM-safe streaming, zero full-res frame dump):
  1. Probe metadata via FFmpeg (resolution, fps, duration, EBU R128 loudness & true peak).
  2. Stream downscaled & Gaussian-blurred grayscale frames from FFmpeg:
       vf = "fps=24,scale=160:-2:flags=area,gblur=sigma=1.8,format=gray"
     Downscaling to 160px wide + Gaussian blur (sigma=1.8) removes film grain and fine
     sparkle particles so they cannot fake motion energy.
  3. Divide every frame into a 4x4 grid (16 cells).
  4. On frame pairs (stride=2 -> 12 Hz), compute per-cell block-matching displacement
     (dx, dy) in [-5..+5] px using Sum of Absolute Differences (SAD). A non-zero shift
     is accepted ONLY if its SAD beats zero-shift by >= 4% AND the cell has non-trivial
     post-blur temporal difference (rejecting uniform backgrounds & random grain).
  5. Evaluate every 0.6-second window (7 pairs at 12 Hz):
     - A cell is "coherently moving" iff:
         net_disp = ||sum(v_t)|| >= 1.4 px (on 160px width ~= 9.5 px at 1080px)
         coherence = ||sum(v_t)|| / (sum(||v_t||) + 1e-6) >= 0.60
     - A 0.6s window is "moving" iff >= 4 of 16 cells are coherently moving.
  6. Generate 1 fps contact sheet JPEG alongside video if requested.
"""

import json
import math
import os
import re
import subprocess
import sys
import numpy as np
from PIL import Image

APP_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
FFMPEG_CANDIDATES = [
    os.path.join(APP_ROOT, "node_modules", "ffmpeg-static", "ffmpeg.exe"),
    r"D:\tools\ffmpeg\ffmpeg.exe",
    "ffmpeg",
]


def find_ffmpeg():
    for c in FFMPEG_CANDIDATES:
        if c == "ffmpeg" or os.path.exists(c):
            return c
    raise RuntimeError("FFmpeg binary tidak ditemukan.")


def probe_video_metadata(ffmpeg_bin, video_path):
    # Parse stream dimensions, fps, duration from ffmpeg -i stderr (works without separate ffprobe binary!)
    proc = subprocess.run(
        [ffmpeg_bin, "-hide_banner", "-i", video_path],
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
    )
    info = proc.stderr or ""
    dur_m = re.search(r"Duration:\s+(\d+):(\d+):([\d.]+)", info)
    duration = 0.0
    if dur_m:
        duration = int(dur_m.group(1)) * 3600 + int(dur_m.group(2)) * 60 + float(dur_m.group(3))

    res_m = re.search(r"Video:.*?,\s*(\d{2,5})x(\d{2,5})\b", info)
    width = int(res_m.group(1)) if res_m else 0
    height = int(res_m.group(2)) if res_m else 0

    fps_m = re.search(r"(\d+(?:\.\d+)?)\s*fps", info)
    fps = float(fps_m.group(1)) if fps_m else 0.0

    has_audio = bool(re.search(r"Stream #\d+:\d+.*Audio:", info))

    loudness = {"integratedLUFS": None, "truePeakDB": None, "lraLU": None}
    if has_audio:
        lproc = subprocess.run(
            [
                ffmpeg_bin, "-hide_banner", "-nostats", "-i", video_path,
                "-vn", "-af", "ebur128=peak=true", "-f", "null", "-",
            ],
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
        )
        lout = (lproc.stdout or "") + "\n" + (lproc.stderr or "")
        im = re.search(r"^\s+I:\s+([-\d.]+)\s+LUFS", lout, re.MULTILINE)
        lra = re.search(r"^\s+LRA:\s+([-\d.]+)\s+LU", lout, re.MULTILINE)
        pk = re.search(r"^\s+Peak:\s+([-\d.]+)\s+dBFS", lout, re.MULTILINE)
        tp = re.search(r"^\s+True peak:\s*\n\s+Peak:\s+([-\d.]+)\s+dBFS", lout, re.MULTILINE)
        loudness["integratedLUFS"] = float(im.group(1)) if im else None
        loudness["lraLU"] = float(lra.group(1)) if lra else None
        loudness["truePeakDB"] = float(tp.group(1)) if tp else (float(pk.group(1)) if pk else None)

    return {
        "width": width,
        "height": height,
        "fps": round(fps, 3),
        "durationSec": round(duration, 3),
        "hasAudio": has_audio,
        "loudness": loudness,
    }


def compute_coherent_motion(ffmpeg_bin, video_path, src_w, src_h, sample_fps=12):
    target_w = 160
    aspect = (src_h / src_w) if (src_w > 0 and src_h > 0) else (1920.0 / 1080.0)
    target_h = max(64, int(round(target_w * aspect / 2.0)) * 2)

    vf = f"fps={sample_fps},scale={target_w}:{target_h}:flags=area,gblur=sigma=1.8,format=gray"
    proc = subprocess.run(
        [
            ffmpeg_bin, "-v", "error", "-i", video_path,
            "-vf", vf, "-f", "rawvideo", "-pix_fmt", "gray", "pipe:1",
        ],
        capture_output=True,
        check=True,
    )
    frame_bytes = target_w * target_h
    total_frames = len(proc.stdout) // frame_bytes
    if total_frames < 4:
        return {
            "sampleWidth": target_w,
            "sampleHeight": target_h,
            "sampleFps": sample_fps,
            "analyzedFrames": total_frames,
            "windowsCount": 0,
            "movingWindows": 0,
            "movingWindowRatio": 0.0,
            "avgCoherentCells": 0.0,
            "maxConsecutiveStillSec": 99.0,
            "motionEnergyScore": 0.0,
            "windowDetails": [],
        }

    frames = np.frombuffer(proc.stdout[: total_frames * frame_bytes], dtype=np.uint8)
    frames = frames.reshape((total_frames, target_h, target_w)).astype(np.float32)

    # 4x4 grid coordinates with search margin R=5 px
    R = 5
    grid = 4
    cell_h = (target_h - 2 * R) // grid
    cell_w = (target_w - 2 * R) // grid

    # Pre-build search offsets (dx, dy) in [-R..+R] excluding (0,0) checked first
    offsets = [(dy, dx) for dy in range(-R, R + 1) for dx in range(-R, R + 1)]
    zero_idx = offsets.index((0, 0))

    n_pairs = total_frames - 1
    vec_dx = np.zeros((n_pairs, 16), dtype=np.float32)
    vec_dy = np.zeros((n_pairs, 16), dtype=np.float32)
    cell_diff = np.zeros((n_pairs, 16), dtype=np.float32)

    for p in range(n_pairs):
        f0 = frames[p]
        f1 = frames[p + 1]
        for gy in range(grid):
            y0 = R + gy * cell_h
            y1 = y0 + cell_h
            for gx in range(grid):
                x0 = R + gx * cell_w
                x1 = x0 + cell_w
                cid = gy * grid + gx
                blk0 = f0[y0:y1, x0:x1]
                blk1_zero = f1[y0:y1, x0:x1]
                sad_zero = float(np.mean(np.abs(blk0 - blk1_zero)))
                cell_diff[p, cid] = sad_zero

                # Skip completely static / near-zero diff cells fast (rejects flat backgrounds & suppressed grain)
                if sad_zero < 0.75:
                    continue

                # Also reject very low spatial texture cells where block-matching is ambiguous
                if float(np.std(blk0)) < 2.2:
                    continue

                best_sad = sad_zero
                best_dx = 0
                best_dy = 0
                # Coarse-to-fine or direct fast block search on small 37x68 patches
                for dy, dx in offsets:
                    if dy == 0 and dx == 0:
                        continue
                    cand = f1[y0 + dy : y1 + dy, x0 + dx : x1 + dx]
                    sad = float(np.mean(np.abs(blk0 - cand)))
                    if sad < best_sad:
                        best_sad = sad
                        best_dx = dx
                        best_dy = dy

                # Require shifted match to meaningfully improve SAD over zero-shift
                # (pure noise/grain or hard scene cuts do NOT find a cleaner shifted block!)
                improvement = (sad_zero - best_sad) / (sad_zero + 1e-6)
                if improvement >= 0.08 and best_sad <= 18.0:
                    vec_dx[p, cid] = float(best_dx)
                    vec_dy[p, cid] = float(best_dy)

    # Evaluate every 0.6s window (7 pairs at 12 Hz -> 0.583s)
    win_pairs = max(4, int(round(0.6 * sample_fps)))
    windows = []
    max_still_pairs = 0
    cur_still_pairs = 0

    for start in range(0, max(1, n_pairs - win_pairs + 1)):
        end = min(n_pairs, start + win_pairs)
        w_dx = vec_dx[start:end]
        w_dy = vec_dy[start:end]
        w_diff = cell_diff[start:end]

        coherent_cells = 0
        total_net_disp = 0.0
        for cid in range(16):
            sx = float(np.sum(w_dx[:, cid]))
            sy = float(np.sum(w_dy[:, cid]))
            net_mag = math.hypot(sx, sy)
            step_mags = np.hypot(w_dx[:, cid], w_dy[:, cid])
            path_len = float(np.sum(step_mags))
            coherence = (net_mag / (path_len + 1e-6)) if path_len > 0 else 0.0
            mean_diff = float(np.mean(w_diff[:, cid]))

            # Cell counts as coherently moving ONLY when sustained displacement + directional coherence + real luma change
            if net_mag >= 1.4 and coherence >= 0.60 and mean_diff >= 0.75:
                coherent_cells += 1
                total_net_disp += net_mag

        is_moving = coherent_cells >= 4
        if not is_moving:
            cur_still_pairs += 1
            if cur_still_pairs > max_still_pairs:
                max_still_pairs = cur_still_pairs
        else:
            cur_still_pairs = 0

        windows.append({
            "tStart": round(start / sample_fps, 2),
            "tEnd": round(end / sample_fps, 2),
            "coherentCells": coherent_cells,
            "isMoving": is_moving,
            "meanNetDisp": round(total_net_disp / max(1, coherent_cells), 2) if coherent_cells else 0.0,
        })

    moving_count = sum(1 for w in windows if w["isMoving"])
    moving_ratio = moving_count / max(1, len(windows))
    avg_cells = sum(w["coherentCells"] for w in windows) / max(1, len(windows))
    # Max consecutive still duration beyond the 0.6s window itself
    max_still_sec = round((max_still_pairs / sample_fps) + (0.6 if max_still_pairs > 0 else 0.0), 2) if moving_count < len(windows) else 0.0
    score = round(min(100.0, (moving_ratio * 70.0) + min(30.0, (avg_cells / 10.0) * 30.0)), 1)

    # Sample up to 20 evenly spaced windows for concise JSON reporting
    stride_rep = max(1, len(windows) // 20)
    return {
        "sampleWidth": target_w,
        "sampleHeight": target_h,
        "sampleFps": sample_fps,
        "analyzedFrames": total_frames,
        "windowsCount": len(windows),
        "movingWindows": moving_count,
        "movingWindowRatio": round(moving_ratio, 4),
        "avgCoherentCells": round(avg_cells, 2),
        "maxConsecutiveStillSec": max_still_sec,
        "motionEnergyScore": score,
        "windowSamples": windows[::stride_rep],
    }


def generate_contact_sheet(ffmpeg_bin, video_path, out_jpg, cols=6, thumb_w=240):
    os.makedirs(os.path.dirname(os.path.abspath(out_jpg)), exist_ok=True)
    # Extract 1 fps thumbnails in memory via FFmpeg raw RGB pipe
    meta = probe_video_metadata(ffmpeg_bin, video_path)
    src_w = meta["width"] or 1080
    src_h = meta["height"] or 1920
    thumb_h = max(80, int(round(thumb_w * (src_h / src_w) / 2.0)) * 2)

    proc = subprocess.run(
        [
            ffmpeg_bin, "-v", "error", "-i", video_path,
            "-vf", f"fps=1,scale={thumb_w}:{thumb_h}:flags=lanczos",
            "-f", "rawvideo", "-pix_fmt", "rgb24", "pipe:1",
        ],
        capture_output=True,
        check=True,
    )
    fbytes = thumb_w * thumb_h * 3
    count = len(proc.stdout) // fbytes
    if count <= 0:
        return None
    # Cap sheet at 36 tiles to stay snappy on 12 GB RAM
    count = min(count, 36)
    rows = math.ceil(count / cols)
    pad = 8
    sheet_w = cols * thumb_w + (cols + 1) * pad
    sheet_h = rows * thumb_h + (rows + 1) * pad
    sheet = Image.new("RGB", (sheet_w, sheet_h), (15, 19, 25))

    for i in range(count):
        chunk = proc.stdout[i * fbytes : (i + 1) * fbytes]
        tile = Image.frombytes("RGB", (thumb_w, thumb_h), chunk)
        r = i // cols
        c = i % cols
        x = pad + c * (thumb_w + pad)
        y = pad + r * (thumb_h + pad)
        sheet.paste(tile, (x, y))

    sheet.save(out_jpg, format="JPEG", quality=86)
    return {"path": out_jpg, "tiles": count, "cols": cols, "rows": rows, "width": sheet_w, "height": sheet_h}


def evaluate_video(video_path, expected_dur=None, contact_sheet_out=None, require_9x16=True, require_audio=True, srt_path=None):
    ffmpeg_bin = find_ffmpeg()
    if not os.path.exists(video_path):
        return {"pass": False, "status": "perlu-render-ulang", "reasons": [f"File tidak ditemukan: {video_path}"]}

    meta = probe_video_metadata(ffmpeg_bin, video_path)
    motion = compute_coherent_motion(ffmpeg_bin, video_path, meta["width"], meta["height"])

    sheet_info = None
    if contact_sheet_out:
        sheet_info = generate_contact_sheet(ffmpeg_bin, video_path, contact_sheet_out)

    reasons = []
    if require_9x16:
        if meta["width"] != 1080 or meta["height"] != 1920:
            reasons.append(f"Resolusi {meta['width']}x{meta['height']} (wajib 1080x1920)")
        if abs(meta["fps"] - 24.0) > 0.5:
            reasons.append(f"FPS {meta['fps']} (wajib 24 fps)")

    if expected_dur is not None and abs(meta["durationSec"] - float(expected_dur)) > 0.35:
        reasons.append(f"Durasi {meta['durationSec']}s meleset >0.35s dari brief ({expected_dur}s)")

    if require_audio:
        lufs = meta["loudness"]["integratedLUFS"]
        tp = meta["loudness"]["truePeakDB"]
        if not meta["hasAudio"] or lufs is None:
            reasons.append("Track audio tidak ditemukan")
        else:
            if not (-15.0 <= lufs <= -13.0):
                reasons.append(f"Loudness {lufs} LUFS di luar rentang -14 +/- 1 LUFS")
            if tp is not None and tp > -1.0:
                reasons.append(f"True Peak {tp} dBFS melebihi -1.0 dBTP")

    if srt_path:
        if not os.path.exists(srt_path):
            reasons.append("File subtitle .srt tidak ditemukan")
        else:
            srt_txt = open(srt_path, "r", encoding="utf-8", errors="replace").read().strip()
            if "-->" not in srt_txt:
                reasons.append("File subtitle .srt kosong/tidak valid")

    # Anti-cheat Coherent Motion Energy Gate (Addendum §4)
    if motion["movingWindowRatio"] < 0.72:
        reasons.append(
            f"Motion energy koheren terlalu rendah ({round(motion['movingWindowRatio']*100, 1)}% jendela 0.6s bergerak; minimal 72% dengan >=4 sel 4x4 koheren)"
        )
    if motion["avgCoherentCells"] < 4.0:
        reasons.append(
            f"Rata-rata sel bergerak koheren {motion['avgCoherentCells']}/16 (minimal 4.0/16)"
        )

    passed = len(reasons) == 0
    return {
        "pass": passed,
        "status": "lulus-qa" if passed else "perlu-render-ulang",
        "videoPath": os.path.abspath(video_path),
        "metadata": meta,
        "motion": motion,
        "contactSheet": sheet_info,
        "reasons": reasons,
    }


if __name__ == "__main__":
    import argparse

    ap = argparse.ArgumentParser()
    ap.add_argument("video", help="Path ke file MP4")
    ap.add_argument("--expected-dur", type=float, default=None)
    ap.add_argument("--contact-sheet", type=str, default=None)
    ap.add_argument("--srt", type=str, default=None)
    ap.add_argument("--skip-9x16", action="store_true")
    ap.add_argument("--skip-audio", action="store_true")
    args = ap.parse_args()

    res = evaluate_video(
        args.video,
        expected_dur=args.expected_dur,
        contact_sheet_out=args.contact_sheet,
        require_9x16=not args.skip_9x16,
        require_audio=not args.skip_audio,
        srt_path=args.srt,
    )
    print(json.dumps(res, ensure_ascii=False, indent=2))
    sys.exit(0 if res["pass"] else 2)
