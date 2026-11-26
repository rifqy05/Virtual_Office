/**
 * Anti-Cheat Motion Energy QA Gate Unit Tests (Fase 3 / Addendum §4).
 * Synthesizes 3 deterministic video fixtures on D:\temp:
 *   1. Static slideshow (3 static cards switching every 1.2s) -> MUST FAIL
 *   2. Static slideshow + heavy dynamic film grain/noise      -> MUST FAIL
 *   3. Real mechanism animation (rotating gears + moving piston + sweeping arcs) -> MUST PASS
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { runVideoQa } from '../scripts/qa-video.mjs';

const APP_ROOT = path.resolve(process.cwd());
const FIXTURE_DIR = 'D:\\temp\\qa-motion-fixtures';

function ensureFixtures() {
  fs.mkdirSync(FIXTURE_DIR, { recursive: true });
  const pyGen = path.join(FIXTURE_DIR, 'make_fixtures.py');
  fs.writeFileSync(
    pyGen,
    `
import math, os, subprocess, sys
import numpy as np
from PIL import Image, ImageDraw

FFMPEG = r"${path.join(APP_ROOT, 'node_modules', 'ffmpeg-static', 'ffmpeg.exe')}"
OUT = r"${FIXTURE_DIR}"
W, H, FPS, DUR = 360, 640, 24, 3.6
N = int(FPS * DUR)

def encode_frames(name, gen_fn):
    out_mp4 = os.path.join(OUT, name)
    cmd = [
        FFMPEG, "-y", "-loglevel", "error",
        "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "pipe:0",
        "-c:v", "libx264", "-preset", "ultrafast", "-crf", "18", "-pix_fmt", "yuv420p",
        out_mp4
    ]
    p = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    for f in range(N):
        img = gen_fn(f, f / FPS)
        p.stdin.write(img.tobytes())
    p.stdin.close()
    assert p.wait() == 0
    return out_mp4

# Fixture 1: Static slideshow (changes card every 1.2s, zero internal motion)
def gen_static(f, t):
    idx = int(t // 1.2) % 3
    bg = [(22, 34, 48), (44, 28, 22), (24, 42, 36)][idx]
    im = Image.new("RGB", (W, H), bg)
    d = ImageDraw.Draw(im)
    d.rectangle([40, 160, W - 40, 440], outline=(235, 228, 215), width=4)
    d.rectangle([70, 220 + idx * 30, W - 70, 260 + idx * 30], fill=(229, 149, 53))
    return im

# Fixture 2: Static slideshow + HEAVY dynamic film grain/noise every frame (anti-cheat test!)
rng = np.random.default_rng(1337)
def gen_static_grain(f, t):
    base = np.asarray(gen_static(f, t), dtype=np.int16)
    noise = rng.integers(-36, 37, size=base.shape, dtype=np.int16)
    noisy = np.clip(base + noise, 0, 255).astype(np.uint8)
    return Image.fromarray(noisy, mode="RGB")

# Fixture 3: Real mechanism animation (meshing rotating gears, piston, flowing liquid stream, panning grid)
def gen_mechanism(f, t):
    im = Image.new("RGB", (W, H), (16, 22, 30))
    d = ImageDraw.Draw(im)
    # Slow architectural camera drift grid (parallax background)
    pan_x = int((t * 48) % 60)
    pan_y = int((t * 32) % 60)
    for gx in range(-60, W + 60, 60):
        d.line([(gx + pan_x, 0), (gx + pan_x, H)], fill=(38, 52, 68), width=2)
    for gy in range(-60, H + 60, 60):
        d.line([(0, gy + pan_y), (W, gy + pan_y)], fill=(38, 52, 68), width=2)

    # Large rotating toothed gears spanning multiple 4x4 grid cells
    def draw_gear(cx, cy, r_outer, r_inner, teeth, angle, col):
        pts = []
        for i in range(teeth * 2):
            a = angle + i * (math.pi / teeth)
            rr = r_outer if (i % 2 == 0) else r_inner
            pts.append((cx + math.cos(a) * rr, cy + math.sin(a) * rr))
        d.polygon(pts, fill=col, outline=(245, 238, 225))
        d.ellipse([cx - r_inner * 0.45, cy - r_inner * 0.45, cx + r_inner * 0.45, cy + r_inner * 0.45], fill=(16, 22, 30))
        # Spoke bar so rotation is optically crystal clear
        sx = cx + math.cos(angle) * (r_inner * 0.85)
        sy = cy + math.sin(angle) * (r_inner * 0.85)
        d.line([(cx, cy), (sx, sy)], fill=(245, 238, 225), width=6)

    draw_gear(135, 220, 92, 72, 10, t * 2.2, (229, 149, 53))
    draw_gear(250, 355, 86, 66, 9, -t * 2.45 + 0.3, (46, 196, 142))

    # Moving piston arm + sliding carrier blocks across bottom & top cells
    px = 60 + ((t * 115) % (W - 120))
    d.rectangle([px - 42, 480, px + 42, 545], fill=(242, 239, 233), outline=(46, 196, 142), width=4)
    qx = W - 60 - ((t * 105) % (W - 120))
    d.ellipse([qx - 38, 55, qx + 38, 125], fill=(56, 189, 248), outline=(242, 239, 233), width=3)
    return im

encode_frames("fixture_static.mp4", gen_static)
encode_frames("fixture_static_grain.mp4", gen_static_grain)
encode_frames("fixture_mechanism.mp4", gen_mechanism)
print("OK")
`,
    'utf8'
  );
  execFileSync('python', [pyGen], {
    env: { ...process.env, TEMP: 'D:\\temp', TMP: 'D:\\temp', PYTHONPATH: 'D:\\python-libs' },
    stdio: 'pipe'
  });
}

test('Anti-cheat motion energy QA gate rejects static slideshow and static+grain, and passes real mechanism animation', async () => {
  ensureFixtures();

  const resStatic = await runVideoQa(path.join(FIXTURE_DIR, 'fixture_static.mp4'), {
    skip9x16: true,
    skipAudio: true
  });
  assert.equal(resStatic.pass, false, `Static slideshow MUST fail QA, got: ${JSON.stringify(resStatic.motion)}`);
  assert.equal(resStatic.status, 'perlu-render-ulang');

  const resGrain = await runVideoQa(path.join(FIXTURE_DIR, 'fixture_static_grain.mp4'), {
    skip9x16: true,
    skipAudio: true
  });
  assert.equal(resGrain.pass, false, `Static slideshow + heavy grain MUST fail QA, got: ${JSON.stringify(resGrain.motion)}`);
  assert.equal(resGrain.status, 'perlu-render-ulang');

  const resMech = await runVideoQa(path.join(FIXTURE_DIR, 'fixture_mechanism.mp4'), {
    skip9x16: true,
    skipAudio: true
  });
  assert.equal(resMech.pass, true, `Real mechanism animation MUST pass QA, got: ${JSON.stringify(resMech)}`);
  assert.equal(resMech.status, 'lulus-qa');
  assert.ok(resMech.motion.avgCoherentCells >= 4.0, 'Mechanism must move >= 4/16 grid cells coherently');
});
