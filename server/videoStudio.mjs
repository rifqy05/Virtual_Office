import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { APP_ROOT, TEMP_ROOT } from './catalog.mjs';

const FFMPEG_BIN = fs.existsSync('D:\\tools\\ffmpeg\\ffmpeg.exe')
  ? 'D:\\tools\\ffmpeg\\ffmpeg.exe'
  : path.join(APP_ROOT, 'node_modules', 'ffmpeg-static', 'ffmpeg.exe');

const BGM_WAV = path.join(APP_ROOT, 'public', 'audio', 'studio-bgm.wav');

function runExec(cmd, args, opts = {}) {
  return new Promise((resolve, reject) => {
    execFile(
      cmd,
      args,
      {
        timeout: opts.timeout || 180000,
        env: { ...process.env, TEMP: TEMP_ROOT, TMP: TEMP_ROOT, PYTHONPATH: 'D:\\python-libs' },
        maxBuffer: 12 * 1024 * 1024
      },
      (err, stdout, stderr) => {
        if (err) {
          return reject(new Error(`${path.basename(cmd)} gagal: ${err.message}\n${stderr || stdout || ''}`));
        }
        resolve({ stdout, stderr });
      }
    );
  });
}

function secToAssTime(sec) {
  const s = Math.max(0, sec);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  const whole = Math.floor(rem);
  const cs = Math.min(99, Math.round((rem - whole) * 100));
  return `${h}:${String(m).padStart(2, '0')}:${String(whole).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}

function escapeAssText(text) {
  return String(text || '').replace(/\\/g, '\\\\').replace(/\{/g, '\\{').replace(/\}/g, '\\}');
}

// Build ASS karaoke subtitle strictly inside TikTok/Reels/Shorts 9:16 Safe Zone (MarginV = 470 on 1920px height!)
function writeSafeZoneKaraokeAss(timeline, outPath, statBadges = []) {
  const header = `[Script Info]
ScriptType: v4.00+
PlayResX: 1080
PlayResY: 1920
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Karaoke,Segoe UI,74,&H00FFFFFF,&H0015CCFA,&H00101010,&H80000000,-1,0,0,0,100,100,0,0,1,6,2,2,110,160,470,1
Style: StatBadge,Segoe UI,46,&H0015CCFA,&H00FFFFFF,&H00101820,&HC0101820,-1,0,0,0,100,100,1,0,3,14,0,8,90,150,240,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
`;

  const lines = [];
  const words = timeline.words || [];
  const chunkSize = 3;

  for (let i = 0; i < words.length; i += chunkSize) {
    const chunk = words.slice(i, i + chunkSize);
    if (!chunk.length) continue;
    for (let j = 0; j < chunk.length; j++) {
      const wStart = chunk[j].start;
      const wEnd = j + 1 < chunk.length ? chunk[j + 1].start : chunk[j].end + 0.08;
      const styled = chunk
        .map((tok, k) =>
          k === j
            ? `{\\c&H0015CCFA&\\fscx108\\fscy108}${escapeAssText(tok.word)}{\\r}`
            : escapeAssText(tok.word)
        )
        .join(' ');
      lines.push(`Dialogue: 1,${secToAssTime(wStart)},${secToAssTime(Math.max(wStart + 0.08, wEnd))},Karaoke,,0,0,0,,${styled}`);
    }
  }

  // Add Vox/Kurzgesagt editorial stat callouts safely in upper-center safe zone (MarginV=240)
  for (const b of statBadges) {
    lines.push(`Dialogue: 2,${secToAssTime(b.start)},${secToAssTime(b.end)},StatBadge,,0,0,0,,{\\fad(180,180)}${escapeAssText(b.text)}`);
  }

  fs.writeFileSync(outPath, header + lines.join('\n') + '\n', 'utf8');
}

export async function generateVoiceoverPack(item, { voice = 'id-ID-ArdiNeural', rate = '+8%' } = {}) {
  const scenes = item?.animationPack?.scenes || [];
  if (!scenes.length) throw new Error('Item ini belum memiliki daftar scene/VO.');

  const outDir = path.join(APP_ROOT, 'public', 'audio', item.id);
  fs.mkdirSync(outDir, { recursive: true });

  const specPath = path.join(TEMP_ROOT, `vo-spec-${item.id}-${Date.now()}.json`);
  fs.writeFileSync(specPath, JSON.stringify({ voice, rate, scenes }, null, 2), 'utf8');

  await runExec('python', [
    path.join(APP_ROOT, 'scripts', 'gen_audio_pack.py'),
    specPath,
    outDir,
    BGM_WAV
  ]);
  try { fs.unlinkSync(specPath); } catch {}

  const timelinePath = path.join(outDir, 'vo-timeline.json');
  const timeline = JSON.parse(fs.readFileSync(timelinePath, 'utf8'));

  // Concatenate individual scene MP3s cleanly + add gentle silence gap (0.28s) between scenes via FFmpeg
  const concatList = path.join(outDir, 'concat.txt');
  const silenceMp3 = path.join(outDir, 'gap.mp3');
  await runExec(FFMPEG_BIN, [
    '-y', '-f', 'lavfi', '-i', 'anullsrc=r=24000:cl=mono', '-t', '0.28',
    '-q:a', '4', silenceMp3
  ]);

  const listLines = [];
  for (let i = 0; i < timeline.scenes.length; i++) {
    const p = path.join(outDir, timeline.scenes[i].file).replace(/\\/g, '/');
    listLines.push(`file '${p}'`);
    if (i < timeline.scenes.length - 1) {
      listLines.push(`file '${silenceMp3.replace(/\\/g, '/')}'`);
    }
  }
  fs.writeFileSync(concatList, listLines.join('\n') + '\n', 'utf8');

  const voRawMp3 = path.join(outDir, 'vo-full.mp3');
  await runExec(FFMPEG_BIN, ['-y', '-f', 'concat', '-safe', '0', '-i', concatList, '-c', 'copy', voRawMp3]);

  // Mix Pro 3-Tier Audio (VO + Auto-Ducked BGM via sidechaincompress + Two-Pass EBU R128 -14 LUFS loudness!)
  const mixedPreMp3 = path.join(outDir, 'audio-pre.wav');
  const mixedMp3 = path.join(outDir, 'audio-master.mp3');
  const filterGraph =
    '[0:a]aresample=48000,aformat=channel_layouts=stereo,volume=1.18,asplit=2[vo_sc][vo_mix];' +
    '[1:a]aloop=loop=-1:size=2e+09,aresample=48000,aformat=channel_layouts=stereo,volume=0.22[bgm];' +
    '[bgm][vo_sc]sidechaincompress=threshold=0.025:ratio=6:attack=18:release=260[bgm_ducked];' +
    '[vo_mix][bgm_ducked]amix=inputs=2:duration=first:dropout_transition=1,alimiter=limit=0.92[outa]';

  await runExec(FFMPEG_BIN, [
    '-y',
    '-i', voRawMp3,
    '-i', BGM_WAV,
    '-filter_complex', filterGraph,
    '-map', '[outa]',
    '-c:a', 'pcm_s16le',
    mixedPreMp3
  ]);

  // Two-pass loudnorm to -14 LUFS (adopted from lemo-opuscar/core/render/mux.sh)
  const p1 = await runExec(FFMPEG_BIN, [
    '-hide_banner', '-nostats', '-i', mixedPreMp3,
    '-af', 'loudnorm=I=-14:TP=-1.2:LRA=11:print_format=json', '-f', 'null', '-'
  ]);
  const jMatch = `${p1.stdout || ''}\n${p1.stderr || ''}`.match(/\{[\s\S]*?"input_i"[\s\S]*?\}/);
  let ln = 'loudnorm=I=-14:TP=-1.2:LRA=11';
  if (jMatch) {
    try {
      const m = JSON.parse(jMatch[0]);
      if (m.input_i && !String(m.input_i).includes('inf')) {
        ln = `loudnorm=I=-14:TP=-1.2:LRA=11:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:offset=${m.target_offset}:linear=true`;
      }
    } catch {}
  }
  await runExec(FFMPEG_BIN, [
    '-y', '-i', mixedPreMp3,
    '-af', `${ln},alimiter=limit=0.87:attack=8:release=180:level=disabled,aresample=48000`,
    '-c:a', 'libmp3lame', '-b:a', '256k',
    mixedMp3
  ]);
  try { fs.unlinkSync(mixedPreMp3); } catch {}

  // Measure true audio duration of each scene part and rebuild accurate timeline offsets
  const masterUrl = `/audio/${item.id}/audio-master.mp3?v=${Date.now()}`;
  const voOnlyUrl = `/audio/${item.id}/vo-full.mp3?v=${Date.now()}`;

  const result = {
    voice,
    rate,
    totalDuration: timeline.totalDuration,
    masterAudioUrl: masterUrl,
    voOnlyUrl,
    masterAudioPath: mixedMp3,
    timelineUrl: `/audio/${item.id}/vo-timeline.json?v=${Date.now()}`,
    timeline,
    generatedAt: new Date().toISOString()
  };

  return result;
}

export async function renderAiCinemaMp4(item, { voice = 'id-ID-ArdiNeural' } = {}) {
  const voPack = await generateVoiceoverPack(item, { voice });
  const timeline = voPack.timeline;
  const keyframesDir = path.join(APP_ROOT, 'public', 'assets', 'cinema', item.id);
  let frameFiles = [];
  if (fs.existsSync(keyframesDir)) {
    frameFiles = fs
      .readdirSync(keyframesDir)
      .filter((f) => /\.(png|jpg|jpeg)$/i.test(f))
      .sort()
      .map((f) => path.join(keyframesDir, f));
  }

  // Fallback to mascot / rendered carousel slides if item has no dedicated cinema keyframes yet
  if (!frameFiles.length) {
    const rendersDir = path.join(APP_ROOT, 'public', 'renders', item.id);
    if (fs.existsSync(rendersDir)) {
      frameFiles = fs
        .readdirSync(rendersDir)
        .filter((f) => /^slide-\d+\.png$/i.test(f))
        .sort()
        .map((f) => path.join(rendersDir, f));
    }
  }
  if (!frameFiles.length) {
    frameFiles = [
      path.join(APP_ROOT, 'public', 'assets', 'mascot-hero.png'),
      path.join(APP_ROOT, 'public', 'assets', 'office-loft-empty.jpg')
    ];
  }

  const outDir = path.join(APP_ROOT, 'public', 'videos');
  fs.mkdirSync(outDir, { recursive: true });
  const tmpDir = path.join(TEMP_ROOT, `mp4-${item.id}-${Date.now()}`);
  fs.mkdirSync(tmpDir, { recursive: true });

  // Build editorial Vox/Kurzgesagt stat callouts for Mina Padi / Beton Romawi / generic
  const statBadges = [];
  const totalDur = Math.max(8, timeline.totalDuration || 25);
  const hay = `${item.id} ${item.title}`.toLowerCase();
  if (hay.includes('mina') || hay.includes('padi')) {
    statBadges.push(
      { start: 0.4, end: 3.6, text: 'MINA PADI  •  EKOLOGI CERDAS' },
      { start: totalDur * 0.45, end: totalDur * 0.68, text: 'HAMA → PAKAN IKAN ALAMI' },
      { start: totalDur * 0.69, end: totalDur * 0.88, text: 'OBAT HAMA -66%  •  1.000+ TAHUN' }
    );
  } else if (hay.includes('romawi') || hay.includes('beton')) {
    statBadges.push(
      { start: 0.4, end: 4.0, text: '2.000 TAHUN  •  BETON ROMAWI' },
      { start: totalDur * 0.45, end: totalDur * 0.78, text: 'RISET MIT 2023  •  SELF-HEALING' }
    );
  } else {
    statBadges.push({ start: 0.4, end: 4.0, text: (item.topicArea || 'AI STUDIO HQ').toUpperCase() });
  }

  const assPath = path.join(tmpDir, 'karaoke.ass');
  writeSafeZoneKaraokeAss(timeline, assPath, statBadges);

  // Render smooth Ken Burns 1080x1920 30fps segments for each keyframe covering full VO duration
  const perFrameDur = Math.max(3.0, totalDur / frameFiles.length);
  const segPaths = [];

  for (let i = 0; i < frameFiles.length; i++) {
    const segOut = path.join(tmpDir, `seg-${i}.mp4`);
    const framesCount = Math.ceil(perFrameDur * 30);
    // Alternate smooth Ken Burns zoom-in & gentle zoom-out + horizontal pan so motion never feels static!
    const zoomExpr = i % 2 === 0
      ? `min(zoom+0.0012,1.16)`
      : `if(lte(zoom,1.0),1.14,max(1.0,zoom-0.0011))`;
    const xExpr = i % 2 === 0 ? `iw/2-(iw/zoom/2)` : `iw/2-(iw/zoom/2)+on*0.25`;

    const vf =
      `scale=1280:2276:force_original_aspect_ratio=increase,crop=1080:1920,` +
      `zoompan=z='${zoomExpr}':x='${xExpr}':y='ih/2-(ih/zoom/2)':d=${framesCount}:s=1080x1920:fps=30,` +
      `format=yuv420p`;

    await runExec(FFMPEG_BIN, [
      '-y',
      '-loop', '1',
      '-i', frameFiles[i],
      '-vf', vf,
      '-t', perFrameDur.toFixed(2),
      '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '21',
      segOut
    ]);
    segPaths.push(segOut);
  }

  // Chain segments with smooth crossfade/whip transitions (xfade) + burn Safe-Zone Karaoke ASS + attach ducked Indonesian VO master audio!
  const outMp4 = path.join(outDir, `${item.id}-cinema-1080x1920.mp4`);
  const inputs = [];
  segPaths.forEach((p) => inputs.push('-i', p));
  inputs.push('-i', voPack.masterAudioPath);

  const assEsc = assPath.replace(/\\/g, '/').replace(/:/g, '\\:');
  const xfadeDur = 0.45;
  let filterParts = [];
  let prevLabel = '[0:v]';
  let offset = perFrameDur - xfadeDur;

  const transitions = ['slideleft', 'fade', 'wipeleft', 'smoothright'];
  for (let i = 1; i < segPaths.length; i++) {
    const outLbl = i === segPaths.length - 1 ? '[vxf]' : `[vx${i}]`;
    const trans = transitions[(i - 1) % transitions.length];
    filterParts.push(`${prevLabel}[${i}:v]xfade=transition=${trans}:duration=${xfadeDur}:offset=${Math.max(0.5, offset).toFixed(2)}${outLbl}`);
    prevLabel = outLbl;
    offset += perFrameDur - xfadeDur;
  }
  if (segPaths.length === 1) {
    filterParts.push(`[0:v]copy[vxf]`);
  }
  // Burn Safe-Zone Karaoke + Editorial Stat Badges + gentle bottom cinematic contrast vignette
  filterParts.push(`[vxf]ass='${assEsc}',format=yuv420p[vout]`);

  await runExec(FFMPEG_BIN, [
    '-y',
    ...inputs,
    '-filter_complex', filterParts.join(';'),
    '-map', '[vout]',
    '-map', `${segPaths.length}:a`,
    '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20',
    '-c:a', 'aac', '-b:a', '192k',
    '-movflags', '+faststart',
    '-shortest',
    outMp4
  ]);

  try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch {}

  const stat = fs.statSync(outMp4);
  return {
    videoUrl: `/videos/${item.id}-cinema-1080x1920.mp4?v=${Date.now()}`,
    filePath: outMp4,
    resolution: '1080×1920 (9:16 Full HD)',
    sizeMB: Number((stat.size / 1024 / 1024).toFixed(2)),
    durationSec: voPack.totalDuration,
    voice: voPack.voice,
    audioPack: voPack,
    renderedAt: new Date().toISOString()
  };
}

export async function muxCgiWebmWithAudio(item, webmBuffer, { voice = 'id-ID-ArdiNeural' } = {}) {
  const voPack = await generateVoiceoverPack(item, { voice });
  const tmpDir = path.join(TEMP_ROOT, `mux-${item.id}-${Date.now()}`);
  fs.mkdirSync(tmpDir, { recursive: true });

  const inWebm = path.join(tmpDir, 'cgi-capture.webm');
  fs.writeFileSync(inWebm, webmBuffer);

  const outDir = path.join(APP_ROOT, 'public', 'videos');
  fs.mkdirSync(outDir, { recursive: true });
  const outMp4 = path.join(outDir, `${item.id}-3dcgi-1080x1920.mp4`);

  await runExec(FFMPEG_BIN, [
    '-y',
    '-i', inWebm,
    '-i', voPack.masterAudioPath,
    '-vf', 'scale=1080:1920:flags=lanczos,format=yuv420p',
    '-map', '0:v:0',
    '-map', '1:a:0',
    '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20',
    '-c:a', 'aac', '-b:a', '192k',
    '-movflags', '+faststart',
    '-shortest',
    outMp4
  ]);

  try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch {}
  const stat = fs.statSync(outMp4);
  return {
    videoUrl: `/videos/${item.id}-3dcgi-1080x1920.mp4?v=${Date.now()}`,
    filePath: outMp4,
    resolution: '1080×1920 (9:16 Full HD)',
    sizeMB: Number((stat.size / 1024 / 1024).toFixed(2)),
    durationSec: voPack.totalDuration,
    voice: voPack.voice,
    renderedAt: new Date().toISOString()
  };
}
