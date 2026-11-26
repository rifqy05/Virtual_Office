// Single Source of Truth for AI Studio HQ Design Tokens (max 5 core colors per division)
// Verified automatically by tests/contrast.test.mjs against WCAG 2.1 AA (>= 4.5:1 normal text, >= 3.0:1 large/UI).

export const DESIGN_DIVISIONS = {
  shell: {
    label: 'Ringkasan & Kantor (Architectural Paper)',
    fonts: {
      display: "'Bricolage Grotesque', system-ui, sans-serif",
      body: "'IBM Plex Sans', system-ui, sans-serif",
      mono: "'IBM Plex Mono', Consolas, monospace"
    },
    colors: {
      bg: '#F4F0E8',
      surface: '#FDFBF7',
      ink: '#191714',
      muted: '#595148',
      accent: '#A83E1D'
    },
    accentInk: '#FDFBF7',
    border: '#D6CEC0'
  },
  sosmed: {
    label: 'Sosmed (Editorial Majalah)',
    fonts: {
      display: "'Fraunces', Georgia, serif",
      body: "'IBM Plex Sans', system-ui, sans-serif",
      mono: "'IBM Plex Mono', Consolas, monospace"
    },
    colors: {
      bg: '#F8F4EC',
      surface: '#FFFFFF',
      ink: '#161412',
      muted: '#564F47',
      accent: '#9E3519'
    },
    accentInk: '#FFFFFF',
    border: '#D9D0C1'
  },
  animasi: {
    label: 'Animasi AI (Screening Room Sinematik)',
    fonts: {
      display: "'Bricolage Grotesque', system-ui, sans-serif",
      body: "'IBM Plex Sans', system-ui, sans-serif",
      mono: "'IBM Plex Mono', Consolas, monospace"
    },
    colors: {
      bg: '#111419',
      surface: '#191E26',
      ink: '#F2EFE9',
      muted: '#A8B0BC',
      accent: '#E59535'
    },
    accentInk: '#111419',
    border: '#2B3340'
  },
  cyber: {
    label: 'Cyber SOC (Analis Padat Data)',
    fonts: {
      display: "'IBM Plex Sans', system-ui, sans-serif",
      body: "'IBM Plex Sans', system-ui, sans-serif",
      mono: "'IBM Plex Mono', Consolas, monospace"
    },
    colors: {
      bg: '#0B1117',
      surface: '#121B24',
      ink: '#E8EEF2',
      muted: '#96AAB9',
      accent: '#2EC48E'
    },
    accentInk: '#091310',
    border: '#223241'
  },
  cuan: {
    label: 'Cuan & Bisnis (Buku Kas Bersih Tabular)',
    fonts: {
      display: "'Fraunces', Georgia, serif",
      body: "'IBM Plex Sans', system-ui, sans-serif",
      mono: "'IBM Plex Mono', Consolas, monospace"
    },
    colors: {
      bg: '#F6F7F4',
      surface: '#FFFFFF',
      ink: '#131B17',
      muted: '#4E5E55',
      accent: '#1A634A'
    },
    accentInk: '#FFFFFF',
    border: '#D1DAD4'
  }
};

export const SEMANTIC_STATUS_COLORS = {
  light: {
    surface: '#FDFBF7',
    ok: '#1A634A',
    warn: '#8F5608',
    danger: '#B42B24',
    info: '#1D5B84'
  },
  dark: {
    surface: '#121B24',
    ok: '#2EC48E',
    warn: '#F2B544',
    danger: '#FF7A72',
    info: '#67B8F7'
  }
};

function hexToRgb(hex) {
  const clean = String(hex || '').replace('#', '').trim();
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  return [
    parseInt(full.slice(0, 2), 16),
    parseInt(full.slice(2, 4), 16),
    parseInt(full.slice(4, 6), 16)
  ];
}

export function relativeLuminance(hex) {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(hexA, hexB) {
  const l1 = relativeLuminance(hexA);
  const l2 = relativeLuminance(hexB);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return Number(((lighter + 0.05) / (darker + 0.05)).toFixed(2));
}
