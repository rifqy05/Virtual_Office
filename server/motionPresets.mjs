/**
 * 5 Priority Motion Engine Style Presets (Fase 3 / Addendum §5).
 * Each preset defines its own 5-color palette, camera grammar, easing physics,
 * transition style, cut cadence, stroke language, and audio score family.
 * Strictly ONLY 1 of 5 (`hardcore-info`) uses Hybrid 3D Cutaway plates.
 */

export const PRIORITY_STYLE_PRESETS = {
  'flat-space-explainer': {
    slug: 'flat-space-explainer',
    name: 'Editorial Science & Molecular Kinematics',
    badge: 'Sains & Molekul',
    isHybrid3d: false,
    bestFor: 'Mekanisme sains, reaksi biokimia (Luciferin + Luciferase), zoom skala makro ke mikro',
    palette: {
      bg: '#09131F',
      surface: '#13263D',
      ink: '#F4F0E6',
      accent: '#28C9DE',
      secondary: '#EFA93B'
    },
    fonts: {
      display: "'Bricolage Grotesque', sans-serif",
      body: "'IBM Plex Sans', sans-serif",
      mono: "'IBM Plex Mono', monospace"
    },
    stroke: { width: 4, join: 'round', cap: 'round' },
    camera: {
      driftAmpX: 28,
      driftAmpY: 22,
      rollAmpDeg: 1.4,
      zoomBase: 1.04,
      zoomPunch: 0.14,
      parallaxDepths: [0.3, 0.7, 1.0, 1.35]
    },
    easing: {
      kind: 'spring-elastic',
      stiffness: 180,
      damping: 14,
      bezier: [0.22, 1.25, 0.36, 1.0]
    },
    transition: 'zoom-through',
    rhythm: {
      cutSecMin: 2.6,
      cutSecMax: 3.8,
      accelerateEnding: true,
      subFrameMotionBlur: true
    },
    scoreFamily: 'editorial-acoustic'
  },

  'precise-mechanism': {
    slug: 'precise-mechanism',
    name: 'Technical Blueprint & Clockwork Kinematics',
    badge: 'Teknik & Roda Gigi',
    isHybrid3d: false,
    bestFor: 'Anatomi mekanis (Antikythera), roda gigi saling bertaut, path-drawing blueprint presisi',
    palette: {
      bg: '#F4EFE4',
      surface: '#E4DCCB',
      ink: '#1A222B',
      accent: '#C05524',
      secondary: '#246A84'
    },
    fonts: {
      display: "'Fraunces', Georgia, serif",
      body: "'IBM Plex Sans', sans-serif",
      mono: "'IBM Plex Mono', monospace"
    },
    stroke: { width: 3.5, join: 'round', cap: 'round' },
    camera: {
      driftAmpX: 24,
      driftAmpY: 18,
      rollAmpDeg: 0.6,
      zoomBase: 1.02,
      zoomPunch: 0.11,
      parallaxDepths: [0.25, 0.65, 1.0, 1.28]
    },
    easing: {
      kind: 'mechanical-detent',
      stiffness: 260,
      damping: 22,
      bezier: [0.22, 1.0, 0.36, 1.0]
    },
    transition: 'match-cut',
    rhythm: {
      cutSecMin: 2.8,
      cutSecMax: 4.0,
      accelerateEnding: true,
      subFrameMotionBlur: true
    },
    scoreFamily: 'editorial-acoustic'
  },

  'dark-keynote': {
    slug: 'dark-keynote',
    name: 'CyberByte Protocol & Packet Kinematics',
    badge: 'CyberByte ID',
    isHybrid3d: false,
    bestFor: 'Alur paket jaringan, pembajakan sesi/HSTS, hardening server, angka kinetik rapat',
    palette: {
      bg: '#0A0F14',
      surface: '#121C26',
      ink: '#EAEFF3',
      accent: '#2EC48E',
      secondary: '#E25555'
    },
    fonts: {
      display: "'IBM Plex Sans', sans-serif",
      body: "'IBM Plex Sans', sans-serif",
      mono: "'IBM Plex Mono', monospace"
    },
    stroke: { width: 3.5, join: 'round', cap: 'round' },
    camera: {
      driftAmpX: 32,
      driftAmpY: 16,
      rollAmpDeg: 0.4,
      zoomBase: 1.03,
      zoomPunch: 0.12,
      parallaxDepths: [0.3, 0.7, 1.0, 1.3]
    },
    easing: {
      kind: 'keynote-snap',
      stiffness: 320,
      damping: 24,
      bezier: [0.16, 1.0, 0.3, 1.0]
    },
    transition: 'wipe',
    rhythm: {
      cutSecMin: 2.5,
      cutSecMax: 3.4,
      accelerateEnding: true,
      subFrameMotionBlur: true
    },
    scoreFamily: 'dark-keynote'
  },

  'iso-infographic': {
    slug: 'iso-infographic',
    name: 'Isometric Gravity & Flow Cutaway',
    badge: 'Isometrik & Aliran',
    isHybrid3d: false,
    bestFor: 'Terowongan air Qanat, beton Romawi, ekologi & irigasi potongan 30 derajat',
    palette: {
      bg: '#F5EDE0',
      surface: '#DECBA8',
      ink: '#211B15',
      accent: '#1E7E8F',
      secondary: '#C55129'
    },
    fonts: {
      display: "'Bricolage Grotesque', sans-serif",
      body: "'IBM Plex Sans', sans-serif",
      mono: "'IBM Plex Mono', monospace"
    },
    stroke: { width: 3.5, join: 'round', cap: 'round' },
    camera: {
      driftAmpX: 34,
      driftAmpY: 22,
      rollAmpDeg: 0.5,
      zoomBase: 1.04,
      zoomPunch: 0.10,
      parallaxDepths: [0.35, 0.72, 1.0, 1.32]
    },
    easing: {
      kind: 'follow-through',
      stiffness: 200,
      damping: 17,
      bezier: [0.25, 1.08, 0.35, 1.0]
    },
    transition: 'cutaway-wipe',
    rhythm: {
      cutSecMin: 2.7,
      cutSecMax: 3.9,
      accelerateEnding: true,
      subFrameMotionBlur: true
    },
    scoreFamily: 'editorial-acoustic'
  },

  'hardcore-info': {
    slug: 'hardcore-info',
    name: 'Hybrid 3D Cutaway (3-Layer Parallax)',
    badge: 'Hybrid 3D Cutaway',
    isHybrid3d: true, // Strictly MAX 1 of 5 presets per Addendum §5!
    bestFor: 'Diorama cutaway 3D terpecah 3 layer (latar, tengah, depan) dengan overlay mekanisme terkunci kamera',
    palette: {
      bg: '#0B1418',
      surface: '#172830',
      ink: '#F4EFE6',
      accent: '#34B383',
      secondary: '#E59535'
    },
    fonts: {
      display: "'Bricolage Grotesque', sans-serif",
      body: "'IBM Plex Sans', sans-serif",
      mono: "'IBM Plex Mono', monospace"
    },
    stroke: { width: 4, join: 'round', cap: 'round' },
    camera: {
      driftAmpX: 26,
      driftAmpY: 20,
      rollAmpDeg: 0.9,
      zoomBase: 1.08,
      zoomPunch: 0.10,
      parallaxDepths: [0.35, 1.0, 1.32]
    },
    easing: {
      kind: 'cinematic-dolly',
      stiffness: 165,
      damping: 18,
      bezier: [0.33, 1.0, 0.68, 1.0]
    },
    transition: 'cutaway-wipe',
    rhythm: {
      cutSecMin: 2.6,
      cutSecMax: 3.8,
      accelerateEnding: true,
      subFrameMotionBlur: true
    },
    scoreFamily: 'editorial-acoustic'
  }
};

export const PRIORITY_PRESET_SLUGS = Object.keys(PRIORITY_STYLE_PRESETS);

export function resolveMotionPreset(slug) {
  const s = String(slug || 'iso-infographic').toLowerCase();
  if (PRIORITY_STYLE_PRESETS[s]) return PRIORITY_STYLE_PRESETS[s];
  if (['hologram-hud', 'circuit-board', 'security-xray', 'ascii-crt', 'radar-sweep', 'thermal-camera'].includes(s)) {
    return PRIORITY_STYLE_PRESETS['dark-keynote'];
  }
  if (['firefly-pointillism', 'flow-field', 'oscilloscope-math'].includes(s)) {
    return PRIORITY_STYLE_PRESETS['flat-space-explainer'];
  }
  if (['teardown', 'blueprint', 'assembly-line-diagram', 'instruction-manual'].includes(s)) {
    return PRIORITY_STYLE_PRESETS['precise-mechanism'];
  }
  return PRIORITY_STYLE_PRESETS['iso-infographic'];
}

/**
 * Enforces max 6 words per on-screen kinetic caption (Fase 3A rule).
 */
export function clampCaptionSixWords(text, fallback = 'MEKANISME KERJA') {
  const cleaned = String(text || '')
    .replace(/[—–]/g, ' ')
    .replace(/["“”'`]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return fallback;
  const words = cleaned.split(' ').filter(Boolean).slice(0, 6);
  return words.join(' ').toUpperCase();
}
