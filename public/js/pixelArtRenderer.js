/**
 * AI Studio HQ — Cozy 2D Pixel Art Renderer (Stardew Valley × Gather.town × Cyber SOC)
 * Pure Canvas 2D with crisp nearest-neighbor pixel blocks (2px logical pixel grid),
 * pre-baked static floor/wall canvas, true painter's Y-sorting, 4-direction walk cycles,
 * animated typing hands, steaming coffee mugs, live SOC radars, and day/dusk/night lighting!
 */

import {
  CANVAS_H,
  CANVAS_W,
  FLOOR_RUGS,
  FURNITURE,
  MAP_COLS,
  MAP_ROWS,
  ROOM_ZONES,
  TILE_SIZE,
  isWallTile
} from './officeMap.js';

// Distinct pixel-art character wardrobe & traits for all 10 AI Studio HQ employees
export const PIXEL_PROFILES = {
  nadia:  { skin: '#F1C6A5', hair: '#1E1B1A', hairStyle: 'bob',      top: '#C79B6B', inner: '#C4552D', pants: '#3A302B', shoes: '#4C3327', glasses: false },
  raka:   { skin: '#EAC09F', hair: '#25211E', hairStyle: 'messy',    top: '#6E8254', inner: '#F4EDE2', pants: '#A89477', shoes: '#4A3C31', glasses: true  },
  tiara:  { skin: '#F3CAB0', hair: '#5A7F6E', hairStyle: 'hijab',    top: '#EDE4D6', inner: '#D87D56', pants: '#4B555B', shoes: '#6E4C3C', glasses: false },
  bima:   { skin: '#E3B38E', hair: '#1C1917', hairStyle: 'quiff',    top: '#C4552D', inner: '#272320', pants: '#2F3640', shoes: '#EFEAE1', glasses: false },
  kirana: { skin: '#F0C5A6', hair: '#221E24', hairStyle: 'ponytail', top: '#467494', inner: '#E2EBF2', pants: '#2E3440', shoes: '#363940', glasses: true  },
  salsa:  { skin: '#F1C7A8', hair: '#4A3224', hairStyle: 'wavy',     top: '#D89E3D', inner: '#FFFDF7', pants: '#3E3936', shoes: '#5A3D2E', glasses: false },
  fajar:  { skin: '#DFB08C', hair: '#181A1D', hairStyle: 'short',    top: '#26323C', inner: '#28C78E', pants: '#1D252C', shoes: '#2D3A42', glasses: false },
  dimas:  { skin: '#E6B996', hair: '#1F2229', hairStyle: 'parted',   top: '#253852', inner: '#38B89A', pants: '#222831', shoes: '#39414C', glasses: true  },
  ayu:    { skin: '#F2C9AC', hair: '#D27750', hairStyle: 'hijab',    top: '#F4EAE0', inner: '#B85A3A', pants: '#584B42', shoes: '#6B4837', glasses: false },
  arif:   { skin: '#E1B28F', hair: '#231E1B', hairStyle: 'parted',   top: '#B98D5E', inner: '#2A4B42', pants: '#2E3438', shoes: '#4A3628', glasses: false }
};

// Pixel-aligned fill helper (2px = 1 pixel-art texel!)
function px(ctx, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function drawRoundedPill(ctx, x, y, w, h, r, fill, stroke = null, lineWidth = 1.5) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

export class PixelOfficeRenderer {
  constructor() {
    this.bgCanvas = null;
    this.roomFilter = 'all';
    this.officeMode = 'siang';
  }

  _ensureStaticBg() {
    if (this.bgCanvas) return;
    const c = document.createElement('canvas');
    c.width = CANVAS_W;
    c.height = CANVAS_H;
    const g = c.getContext('2d');
    g.imageSmoothingEnabled = false;

    // 1. Base cream atrium hallway floor
    g.fillStyle = '#EFE9DD';
    g.fillRect(0, 0, CANVAS_W, CANVAS_H);
    for (let r = 0; r < MAP_ROWS; r++) {
      for (let col = 0; col < MAP_COLS; col++) {
        const x = col * TILE_SIZE;
        const y = r * TILE_SIZE;
        const checker = (col + r) % 2 === 0;
        px(g, x, y, TILE_SIZE, TILE_SIZE, checker ? '#EFE9DD' : '#EAE2D3');
        px(g, x, y + TILE_SIZE - 2, TILE_SIZE, 2, 'rgba(130, 114, 94, 0.12)');
        px(g, x + TILE_SIZE - 2, y, 2, TILE_SIZE, 'rgba(130, 114, 94, 0.08)');
      }
    }

    // 2. Room-specific detailed pixel floors
    for (const z of ROOM_ZONES) {
      for (let r = z.y1; r <= z.y2; r++) {
        for (let col = z.x1; col <= z.x2; col++) {
          const x = col * TILE_SIZE;
          const y = r * TILE_SIZE;
          if (z.floor === 'parquet') {
            // Warm herringbone oak parquet
            const alt = (col + r) % 2 === 0;
            px(g, x, y, TILE_SIZE, TILE_SIZE, alt ? '#DFB98B' : '#D7AE7E');
            px(g, x + 2, y + 6, 28, 2, 'rgba(132, 85, 42, 0.18)');
            px(g, x + 2, y + 18, 28, 2, 'rgba(132, 85, 42, 0.18)');
            px(g, x + 14, y, 2, 16, 'rgba(132, 85, 42, 0.14)');
            px(g, x + 26, y + 16, 2, 16, 'rgba(132, 85, 42, 0.14)');
            px(g, x + 2, y + 2, 10, 2, 'rgba(255, 245, 224, 0.22)');
          } else if (z.floor === 'soc_slate') {
            // Dark obsidian slate tile + faint cyber grid
            const alt = (col + r) % 2 === 0;
            px(g, x, y, TILE_SIZE, TILE_SIZE, alt ? '#17212B' : '#141D26');
            px(g, x, y + TILE_SIZE - 2, TILE_SIZE, 2, 'rgba(40, 199, 142, 0.08)');
            px(g, x + TILE_SIZE - 2, y, 2, TILE_SIZE, 'rgba(40, 199, 142, 0.06)');
          } else if (z.floor === 'creative_wood') {
            // Clean light Scandinavian studio floor
            const alt = (col + r) % 2 === 0;
            px(g, x, y, TILE_SIZE, TILE_SIZE, alt ? '#E8E2D7' : '#E2DBD0');
            px(g, x, y + 15, TILE_SIZE, 2, 'rgba(110, 102, 92, 0.12)');
            px(g, x + (r % 2 ? 12 : 24), y, 2, 16, 'rgba(110, 102, 92, 0.1)');
          } else if (z.floor === 'lounge_deck') {
            // Honey warm timber botanical deck
            px(g, x, y, TILE_SIZE, TILE_SIZE, r % 2 === 0 ? '#E3C298' : '#DCBA8D');
            px(g, x, y + 10, TILE_SIZE, 2, 'rgba(128, 86, 44, 0.2)');
            px(g, x, y + 22, TILE_SIZE, 2, 'rgba(128, 86, 44, 0.2)');
            px(g, x + ((col * 9 + r * 5) % 24), y, 2, 10, 'rgba(128, 86, 44, 0.16)');
            px(g, x + 4, y + 2, 12, 2, 'rgba(255, 248, 232, 0.24)');
          }
        }
      }
      // Subtle Cyber SOC emerald floor strip inside edges
      if (z.soc) {
        const sx = z.x1 * TILE_SIZE;
        const sy = z.y1 * TILE_SIZE;
        const sw = (z.x2 - z.x1 + 1) * TILE_SIZE;
        const sh = (z.y2 - z.y1 + 1) * TILE_SIZE;
        g.strokeStyle = 'rgba(40, 199, 142, 0.32)';
        g.lineWidth = 2;
        g.strokeRect(sx + 4, sy + 4, sw - 8, sh - 8);
      }
    }

    // 3. Decorative Rugs (pure floor layer!)
    for (const rug of FLOOR_RUGS) {
      const rx = rug.col * TILE_SIZE;
      const ry = rug.row * TILE_SIZE;
      const rw = rug.w * TILE_SIZE;
      const rh = rug.h * TILE_SIZE;
      if (rug.style === 'round_cream') {
        g.save();
        g.fillStyle = '#F3ECDF';
        g.beginPath();
        g.ellipse(rx + rw * 0.5, ry + rh * 0.5, rw * 0.48, rh * 0.46, 0, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = '#D7CBB6';
        g.lineWidth = 4;
        g.stroke();
        g.strokeStyle = '#E5DAC6';
        g.lineWidth = 2;
        g.beginPath();
        g.ellipse(rx + rw * 0.5, ry + rh * 0.5, rw * 0.36, rh * 0.34, 0, 0, Math.PI * 2);
        g.stroke();
        g.restore();
      } else if (rug.style === 'soc_grid') {
        px(g, rx, ry, rw, rh, 'rgba(22, 39, 50, 0.72)');
        g.strokeStyle = 'rgba(40, 199, 142, 0.25)';
        g.lineWidth = 2;
        g.strokeRect(rx + 2, ry + 2, rw - 4, rh - 4);
      } else if (rug.style === 'warm_woven') {
        px(g, rx, ry, rw, rh, 'rgba(202, 134, 98, 0.20)');
        g.strokeStyle = 'rgba(182, 104, 68, 0.35)';
        g.lineWidth = 2;
        g.strokeRect(rx + 4, ry + 4, rw - 8, rh - 8);
      } else {
        px(g, rx, ry, rw, rh, 'rgba(255, 252, 245, 0.52)');
        g.strokeStyle = 'rgba(176, 165, 149, 0.42)';
        g.lineWidth = 2;
        g.strokeRect(rx + 4, ry + 4, rw - 8, rh - 8);
      }
    }

    // 4. Architectural Walls & Glass Dividers (with 2.5D top cap & cast drop shadow!)
    for (let r = 0; r < MAP_ROWS; r++) {
      for (let col = 0; col < MAP_COLS; col++) {
        if (!isWallTile(col, r)) continue;
        const x = col * TILE_SIZE;
        const y = r * TILE_SIZE;
        const isSocWall = col >= 19 && r <= 9;
        const isStratWall = col <= 16 && r <= 9;
        const isLoungeSlat = col >= 19 && r >= 11 && col < MAP_COLS - 1 && r < MAP_ROWS - 1;

        // Soft cast shadow onto floor below wall
        if (r + 1 < MAP_ROWS && !isWallTile(col, r + 1)) {
          px(g, x, y + TILE_SIZE, TILE_SIZE, 6, 'rgba(26, 20, 14, 0.16)');
        }

        if (isLoungeSlat) {
          // Botanical warm oak slatted divider with hanging green leaves!
          px(g, x, y, TILE_SIZE, 8, '#C8A575');
          px(g, x + 4, y + 8, 6, 24, '#B58D5B');
          px(g, x + 20, y + 8, 6, 24, '#B58D5B');
          if ((col + r) % 2 === 0) {
            px(g, x + 6, y + 6, 12, 10, '#4E8F5B');
            px(g, x + 10, y + 14, 8, 8, '#3B7548');
          }
        } else if (isSocWall && col > 0 && col < MAP_COLS - 1 && r > 0) {
          // Dark tinted Cyber SOC glass wall + emerald LED trim!
          px(g, x, y, TILE_SIZE, TILE_SIZE, '#111922');
          px(g, x + 2, y + 6, TILE_SIZE - 4, 20, '#1D323D');
          px(g, x + 4, y + 8, 10, 4, 'rgba(130, 238, 200, 0.25)');
          px(g, x, y, TILE_SIZE, 6, '#273644');
          px(g, x, y + TILE_SIZE - 4, TILE_SIZE, 4, '#28C78E');
        } else {
          // Warm plaster studio wall (terracotta in Strategy, obsidian in SOC outer, warm ivory in Creative/Lounge)
          const topC = isSocWall ? '#273542' : isStratWall ? '#D99B83' : '#EAE3D6';
          const faceC = isSocWall ? '#17212B' : isStratWall ? '#C37F67' : '#D5CBBF';
          const baseC = isSocWall ? '#0F161D' : isStratWall ? '#995D48' : '#B1A595';
          px(g, x, y, TILE_SIZE, 10, topC);
          px(g, x, y + 10, TILE_SIZE, 16, faceC);
          px(g, x, y + 26, TILE_SIZE, 6, baseC);
        }
      }
    }

    // 5. Doorway threshold accent strips so entrances are immediately legible
    const thresholds = [
      { col: 16, row: 5, w: 1, h: 2, color: 'rgba(182, 134, 92, 0.35)' },
      { col: 19, row: 5, w: 1, h: 2, color: 'rgba(40, 199, 142, 0.30)' },
      { col: 16, row: 14, w: 1, h: 2, color: 'rgba(160, 148, 132, 0.30)' },
      { col: 7, row: 9, w: 2, h: 1, color: 'rgba(182, 134, 92, 0.30)' },
      { col: 25, row: 9, w: 2, h: 1, color: 'rgba(40, 199, 142, 0.30)' },
      { col: 7, row: 11, w: 2, h: 1, color: 'rgba(160, 148, 132, 0.25)' }
    ];
    for (const th of thresholds) {
      px(g, th.col * TILE_SIZE, th.row * TILE_SIZE, th.w * TILE_SIZE, th.h * TILE_SIZE, th.color);
    }

    this.bgCanvas = c;
  }

  // === DRAW PIXEL FURNITURE ===
  _drawFurniture(ctx, item, t, activeOwners) {
    const x = item.col * TILE_SIZE;
    const y = item.row * TILE_SIZE;
    const w = item.w * TILE_SIZE;
    const h = item.h * TILE_SIZE;
    const isActive = item.owner && activeOwners.has(item.owner);

    if (item.type === 'desk_exec' || item.type === 'desk_studio' || item.type === 'desk_soc' || item.type === 'desk_animator') {
      const isSoc = item.type === 'desk_soc';
      const woodTop = isSoc ? '#283644' : item.type === 'desk_exec' ? '#DFB584' : '#E7CBA6';
      const woodFront = isSoc ? '#1B2631' : item.type === 'desk_exec' ? '#BC8C5B' : '#C9A87E';
      const legC = isSoc ? '#111820' : '#7C5D3F';

      // Soft ground shadow
      px(ctx, x + 4, y + h - 4, w - 8, 8, 'rgba(20, 15, 10, 0.22)');
      // Desk legs
      px(ctx, x + 6, y + 18, 6, 14, legC);
      px(ctx, x + w - 12, y + 18, 6, 14, legC);
      // Tabletop & front fascia
      px(ctx, x + 2, y + 4, w - 4, 18, woodTop);
      px(ctx, x + 2, y + 4, w - 4, 3, isSoc ? '#384D60' : '#F3DEC0');
      px(ctx, x + 2, y + 20, w - 4, 6, woodFront);

      // Dual monitors sitting on back edge of desk!
      const monColors = {
        trend: '#8FA368',
        plan: '#E07A52',
        funnel: '#D8835B',
        crm: '#4B9B7E',
        owasp: '#28C78E',
        appsec: '#38BDF8',
        code: '#60A5FA',
        qc: '#F59E0B',
        social: '#F97316',
        opuscar: '#F59E0B'
      };
      const screenGlow = monColors[item.screenTheme] || '#38BDF8';
      const monitors = [x + 14, x + w - 46];
      for (let mi = 0; mi < monitors.length; mi++) {
        const mx = monitors[mi];
        const my = y - 10;
        // Monitor stand
        px(ctx, mx + 12, my + 16, 8, 6, '#3B424D');
        px(ctx, mx + 8, my + 20, 16, 2, '#2B3038');
        // Bezel
        px(ctx, mx, my, 32, 18, '#1B2028');
        // Screen content (dim standby vs LIVE animated screen when owner is working!)
        px(ctx, mx + 2, my + 2, 28, 14, isActive ? '#101C24' : '#262E38');
        if (isActive) {
          const pulse = Math.floor(t * 6 + mi * 2) % 4;
          px(ctx, mx + 4, my + 4, 10 + pulse * 3, 2, screenGlow);
          px(ctx, mx + 4, my + 8, 22 - pulse * 2, 2, '#E2E8F0');
          px(ctx, mx + 4, my + 12, 14 + (pulse % 2) * 6, 2, screenGlow);
          // Mini progress dot
          px(ctx, mx + 24, my + 4, 4, 4, '#FFFFFF');
        } else {
          px(ctx, mx + 12, my + 7, 8, 2, 'rgba(255,255,255,0.16)');
        }
      }

      // Keyboard + Mouse + Optional Tiara Wacom Drawing Tablet + Coffee Mug on desk!
      px(ctx, x + 32, y + 14, 24, 5, isSoc ? '#131C24' : '#3C4048');
      px(ctx, x + 34, y + 15, 20, 3, isActive ? '#94A3B8' : '#64748B');
      px(ctx, x + 60, y + 15, 5, 4, '#3C4048');
      if (item.type === 'desk_animator') {
        // Tiara's drawing tablet & stylus!
        px(ctx, x + 68, y + 10, 18, 10, '#1E242B');
        px(ctx, x + 70, y + 12, 14, 6, isActive ? '#F59E0B' : '#475569');
      } else {
        // Tiny ceramic desk mug
        px(ctx, x + 12, y + 13, 6, 6, '#FFFDF7');
        px(ctx, x + 13, y + 14, 4, 2, '#6E452A');
      }
      return;
    }

    if (item.type === 'whiteboard') {
      px(ctx, x + 6, y - 4, w - 12, 28, '#B8ACA0');
      px(ctx, x + 10, y, w - 20, 20, '#FAF8F3');
      // Colorful sticky notes & roadmap lines
      px(ctx, x + 18, y + 4, 14, 10, '#FBBF24');
      px(ctx, x + 36, y + 4, 14, 10, '#34D399');
      px(ctx, x + 54, y + 4, 14, 10, '#F87171');
      px(ctx, x + 76, y + 6, 46, 2, '#475569');
      px(ctx, x + 76, y + 11, 34, 2, '#C4552D');
      px(ctx, x + 76, y + 15, 40, 2, '#2D6A54');
      return;
    }

    if (item.type === 'pinboard') {
      px(ctx, x + 4, y - 2, w - 8, 26, '#8F6B4A');
      px(ctx, x + 8, y + 2, w - 16, 18, '#D5B084');
      // 9:16 storyboard cards pinned in a row!
      const colors = ['#34D399', '#F59E0B', '#38BDF8', '#E07A52', '#A78BFA'];
      for (let i = 0; i < 5; i++) {
        px(ctx, x + 14 + i * 20, y + 5, 14, 12, '#FFFDF8');
        px(ctx, x + 16 + i * 20, y + 7, 10, 6, colors[i]);
        px(ctx, x + 20 + i * 20, y + 3, 2, 2, '#C4552D');
      }
      return;
    }

    if (item.type === 'soc_radar' || item.type === 'soc_board') {
      px(ctx, x + 4, y - 2, w - 8, 28, '#0D151D');
      px(ctx, x + 6, y, w - 12, 24, '#10222A');
      if (item.type === 'soc_radar') {
        const cx = x + 36, cy = y + 12;
        ctx.strokeStyle = 'rgba(40, 199, 142, 0.5)';
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(cx, cy, 9, 0, Math.PI * 2); ctx.stroke();
        const ang = t * 2.2;
        ctx.strokeStyle = '#34D399';
        ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(ang) * 9, cy + Math.sin(ang) * 9); ctx.stroke();
        // Live metrics bars right of radar
        for (let b = 0; b < 5; b++) {
          const bh = 6 + Math.round(Math.abs(Math.sin(t * 2.4 + b * 1.3)) * 10);
          px(ctx, x + 56 + b * 12, y + 20 - bh, 8, bh, b === 3 ? '#F59E0B' : '#28C78E');
        }
      } else {
        for (let l = 0; l < 4; l++) {
          const lw = 30 + Math.round(Math.abs(Math.sin(t * 1.8 + l * 1.7)) * 55);
          px(ctx, x + 12, y + 4 + l * 5, lw, 3, l === 0 ? '#38BDF8' : '#28C78E');
        }
      }
      return;
    }

    if (item.type === 'server_rack') {
      px(ctx, x + 6, y + h - 4, w - 12, 8, 'rgba(0,0,0,0.45)');
      px(ctx, x + 8, y - 10, w - 16, h + 6, '#141E28');
      px(ctx, x + 10, y - 8, w - 20, h + 2, '#1E2C38');
      // 6 Server blades with animated blinking emerald/amber LEDs!
      for (let b = 0; b < 6; b++) {
        const by = y - 4 + b * 10;
        px(ctx, x + 12, by, w - 24, 7, '#0E151C');
        const blink1 = Math.sin(t * 7 + b * 2.1) > 0;
        const blink2 = Math.sin(t * 5 + b * 3.7) > 0.2;
        px(ctx, x + 15, by + 2, 3, 3, blink1 ? '#28C78E' : '#134E3A');
        px(ctx, x + 21, by + 2, 3, 3, blink2 ? '#38BDF8' : '#163B50');
        px(ctx, x + w - 19, by + 2, 3, 3, b === 2 && blink1 ? '#F59E0B' : '#28C78E');
      }
      return;
    }

    if (item.type === 'bookshelf') {
      px(ctx, x + 2, y + h - 4, w - 4, 6, 'rgba(26, 20, 14, 0.2)');
      px(ctx, x + 2, y - 10, w - 4, h + 8, '#8C623E');
      px(ctx, x + 6, y - 6, w - 12, 14, '#5E4129');
      px(ctx, x + 6, y + 12, w - 12, 14, '#5E4129');
      const bookCols = ['#C4552D', '#2D6A54', '#D89E3D', '#467494', '#E7D7C1', '#9C4A3B'];
      for (let bx = x + 8; bx < x + w - 12; bx += 7) {
        px(ctx, bx, y - 4, 5, 12, bookCols[Math.abs(bx) % bookCols.length]);
        px(ctx, bx, y + 14, 5, 12, bookCols[Math.abs(bx + 3) % bookCols.length]);
      }
      return;
    }

    if (item.type === 'espresso_bar') {
      // Marble counter with warm timber paneling + Golden Espresso Machine + Pastry Plate + Animated Steam!
      px(ctx, x + 2, y + h - 2, w - 4, 8, 'rgba(26, 20, 14, 0.22)');
      px(ctx, x + 2, y + 2, w - 4, 16, '#F7F3EA'); // marble countertop
      px(ctx, x + 2, y + 18, w - 4, 14, '#D9C8B2'); // travertine front
      px(ctx, x + 6, y + 20, w - 12, 10, '#C7B198');
      // Golden Espresso Machine
      px(ctx, x + 16, y - 10, 32, 18, '#B88940');
      px(ctx, x + 18, y - 8, 28, 12, '#DFB463');
      px(ctx, x + 22, y + 2, 8, 6, '#2D241E');
      px(ctx, x + 34, y + 2, 8, 6, '#2D241E');
      // Ceramic cups stacked on top
      px(ctx, x + 20, y - 14, 6, 4, '#FFFDF8');
      px(ctx, x + 28, y - 14, 6, 4, '#FFFDF8');
      px(ctx, x + 36, y - 14, 6, 4, '#FFFDF8');
      // Pastry wooden tray
      px(ctx, x + 68, y + 4, 24, 10, '#A87848');
      px(ctx, x + 71, y + 6, 6, 5, '#D98E46');
      px(ctx, x + 80, y + 6, 7, 5, '#C47735');
      // Pour-over kettle
      px(ctx, x + 102, y, 12, 12, '#343A40');
      // Animated rising espresso steam wisps!
      for (let st = 0; st < 3; st++) {
        const phase = (t * 1.4 + st * 0.35) % 1;
        const sx = x + 24 + st * 8 + Math.sin(t * 4 + st) * 2;
        const sy = y - 16 - phase * 14;
        ctx.fillStyle = `rgba(255, 255, 255, ${(1 - phase) * 0.65})`;
        ctx.fillRect(Math.round(sx), Math.round(sy), 3, 3);
      }
      return;
    }

    if (item.type === 'coffee_table') {
      // Round oak coffee table in center of cream rug
      ctx.save();
      ctx.fillStyle = 'rgba(26, 20, 14, 0.2)';
      ctx.beginPath();
      ctx.ellipse(x + w * 0.5, y + h * 0.65, 24, 16, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#B88958';
      ctx.beginPath();
      ctx.ellipse(x + w * 0.5, y + h * 0.56, 22, 15, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#DFB684';
      ctx.beginPath();
      ctx.ellipse(x + w * 0.5, y + h * 0.48, 22, 14, 0, 0, Math.PI * 2);
      ctx.fill();
      // Tiny potted succulent + 2 mugs
      px(ctx, x + 28, y + 24, 8, 6, '#FFFDF7');
      px(ctx, x + 29, y + 19, 6, 6, '#4E9A61');
      px(ctx, x + 18, y + 30, 5, 5, '#C4552D');
      ctx.restore();
      return;
    }

    if (item.type === 'sofa_v' || item.type === 'sofa_h') {
      px(ctx, x + 2, y + h - 4, w - 4, 6, 'rgba(26, 20, 14, 0.22)');
      if (item.type === 'sofa_v') {
        // Right backrest + plush terracotta seat cushion facing left!
        px(ctx, x + 4, y + 2, 26, 28, '#B8593A');
        px(ctx, x + 4, y + 4, 18, 24, '#D37252'); // seat cushion
        px(ctx, x + 22, y, 10, 32, '#A24B2F');    // plush backrest on right
        px(ctx, x + 20, y + 8, 5, 14, '#F5E9D6'); // cozy cream throw pillow!
      } else {
        // Bottom chaise cushion facing up!
        px(ctx, x, y + 4, 32, 26, '#B8593A');
        px(ctx, x + 2, y + 4, 28, 18, '#D37252');
        px(ctx, x, y + 22, 32, 10, '#A24B2F');
      }
      return;
    }

    if (item.type === 'cat_bed') {
      ctx.save();
      ctx.fillStyle = 'rgba(26, 20, 14, 0.18)';
      ctx.beginPath(); ctx.ellipse(x + 16, y + 22, 15, 10, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#C66643';
      ctx.beginPath(); ctx.ellipse(x + 16, y + 19, 14, 9, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#E59A77';
      ctx.beginPath(); ctx.ellipse(x + 16, y + 18, 10, 6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      return;
    }

    if (item.type === 'floor_lamp') {
      px(ctx, x + 10, y + 24, 12, 6, 'rgba(26,20,14,0.2)');
      px(ctx, x + 12, y + 22, 8, 6, '#5A4A3B');
      px(ctx, x + 15, y + 4, 2, 20, '#6B5846');
      px(ctx, x + 8, y - 6, 16, 12, '#F7E5C2');
      px(ctx, x + 10, y - 4, 12, 8, '#FFF8E6');
      return;
    }

    if (item.type === 'plant_tall' || item.type === 'plant_pot' || item.type === 'plant_monstera' || item.type === 'plant_dark') {
      px(ctx, x + 6, y + 24, 20, 6, 'rgba(20, 16, 12, 0.22)');
      // Ceramic planter pot
      px(ctx, x + 8, y + 16, 16, 12, item.type === 'plant_dark' ? '#2B3A47' : '#E7DED0');
      px(ctx, x + 7, y + 14, 18, 4, item.type === 'plant_dark' ? '#384D5F' : '#F6EFE4');
      // Lush layered pixel foliage
      const darkLeaf = item.type === 'plant_dark' ? '#1E6B52' : '#2F6F49';
      const midLeaf = item.type === 'plant_dark' ? '#28A77A' : '#45915B';
      const hiLeaf = item.type === 'plant_dark' ? '#52D9A8' : '#73BA75';
      const sway = Math.round(Math.sin(t * 1.8 + x) * 1);
      px(ctx, x + 6 + sway, y + 2, 20, 14, darkLeaf);
      px(ctx, x + 4 + sway, y - 4, 14, 12, midLeaf);
      px(ctx, x + 14 + sway, y - 2, 14, 10, midLeaf);
      px(ctx, x + 10 + sway, y - 10, 12, 10, hiLeaf);
      if (item.type === 'plant_tall') {
        px(ctx, x + 12 + sway, y - 16, 8, 8, hiLeaf);
      }
    }
  }

  // Draw swivel chair underneath/behind seated employee
  _drawDeskChair(ctx, col, row, isSoc) {
    const x = col * TILE_SIZE;
    const y = row * TILE_SIZE;
    px(ctx, x + 8, y + 22, 16, 6, 'rgba(20, 16, 12, 0.18)');
    px(ctx, x + 14, y + 16, 4, 8, '#3B424D');
    px(ctx, x + 9, y + 22, 14, 3, '#3B424D');
    px(ctx, x + 7, y + 10, 18, 10, isSoc ? '#283644' : '#E5DAC8');
    px(ctx, x + 9, y + 12, 14, 6, isSoc ? '#1F2B37' : '#F3ECE0');
  }

  // === DRAW TRUE 4-DIRECTION MULTI-FRAME PIXEL CHARACTER ===
  _drawCharacter(ctx, actor, t, selected, dimmed) {
    const prof = PIXEL_PROFILES[actor.id] || PIXEL_PROFILES.nadia;
    const cx = actor.x * TILE_SIZE + TILE_SIZE * 0.5;
    const footY = actor.y * TILE_SIZE + TILE_SIZE * 0.86;
    const isWalking = actor.activity === 'walking';
    const isWorking = actor.serverWorking || actor.activity === 'auto_work' || actor.activity === 'hook_work';
    const isSeated = !isWalking && (isWorking || Boolean(actor.onSofa));
    const dir = actor.dir || 'down';

    // Crisp 4-frame walk cycle (0: contact, 1: left stride, 2: contact, 3: right stride)
    const walkStep = isWalking ? Math.floor(actor.walkPhase * 5.2) % 4 : 0;
    const bobY = isWalking ? (walkStep === 1 || walkStep === 3 ? -2 : 0) : Math.round(Math.sin(t * 2.4 + actor.idlePhase) * 0.6);
    const leftLegY = walkStep === 1 ? -3 : walkStep === 3 ? 1 : 0;
    const rightLegY = walkStep === 3 ? -3 : walkStep === 1 ? 1 : 0;
    const leftArmY = walkStep === 3 ? -2 : walkStep === 1 ? 2 : 0;
    const rightArmY = walkStep === 1 ? -2 : walkStep === 3 ? 2 : 0;
    const blinking = ((t + actor.idlePhase * 1.7) % 4.2) > 4.05;

    ctx.save();
    if (dimmed) ctx.globalAlpha = 0.28;

    // Selection or LIVE work glow ring on floor
    if (selected || isWorking) {
      ctx.save();
      ctx.strokeStyle = actor.serverWorking ? '#28C78E' : selected ? '#C4552D' : 'rgba(40, 199, 142, 0.75)';
      ctx.lineWidth = actor.serverWorking || selected ? 2.5 : 2;
      const pulseR = actor.serverWorking ? 14 + Math.sin(t * 5) * 2 : 13;
      ctx.beginPath();
      ctx.ellipse(cx, footY - 1, pulseR, 6, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Soft pixel ground shadow
    if (!actor.onSofa) {
      ctx.fillStyle = 'rgba(20, 15, 10, 0.28)';
      ctx.beginPath();
      ctx.ellipse(cx, footY, isWalking ? 9 : 10, 4, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    const baseX = Math.round(cx - 10);
    const baseY = Math.round(footY - (isSeated ? 28 : 34) + bobY);

    // 1. LEGS & SHOES (tucked cleanly when seated on chair/sofa; striding naturally when walking!)
    if (!isSeated) {
      px(ctx, baseX + 4, baseY + 22 + leftLegY, 5, 9, prof.pants);
      px(ctx, baseX + 11, baseY + 22 + rightLegY, 5, 9, prof.pants);
      px(ctx, baseX + 3, baseY + 30 + leftLegY, 6, 4, prof.shoes);
      px(ctx, baseX + 11, baseY + 30 + rightLegY, 6, 4, prof.shoes);
    } else if (actor.onSofa) {
      // Relaxed seated legs bent forward on terracotta sofa
      px(ctx, baseX + 3, baseY + 21, 6, 6, prof.pants);
      px(ctx, baseX + 11, baseY + 21, 6, 6, prof.pants);
      px(ctx, baseX + 2, baseY + 26, 6, 3, prof.shoes);
      px(ctx, baseX + 11, baseY + 26, 6, 3, prof.shoes);
    } else {
      // Seated at desk — lower legs tucked cleanly under tabletop
      px(ctx, baseX + 4, baseY + 22, 5, 5, prof.pants);
      px(ctx, baseX + 11, baseY + 22, 5, 5, prof.pants);
    }

    // 2. TORSO & OUTFIT
    px(ctx, baseX + 3, baseY + 12, 14, 11, prof.top);
    if (dir !== 'up') {
      // Inner shirt/sweater V-panel
      px(ctx, baseX + 7, baseY + 13, 6, 9, prof.inner);
    }

    // 3. ARMS (animated typing at desk, holding warm mug on sofa/coffee, swinging while walking!)
    if (isWorking && !isWalking) {
      // Rapid alternating pixel typing hands reaching forward toward desk keyboard!
      const typeL = Math.sin(t * 16 + actor.idlePhase) > 0 ? -2 : 0;
      const typeR = Math.sin(t * 16 + actor.idlePhase + Math.PI) > 0 ? -2 : 0;
      px(ctx, baseX, baseY + 11 + typeL, 4, 8, prof.top);
      px(ctx, baseX + 16, baseY + 11 + typeR, 4, 8, prof.top);
      px(ctx, baseX + 1, baseY + 9 + typeL, 3, 3, prof.skin);
      px(ctx, baseX + 16, baseY + 9 + typeR, 3, 3, prof.skin);
    } else if (actor.onSofa || actor.activity === 'coffee') {
      const sip = Math.sin(t * 1.4 + actor.idlePhase) > 0.85 ? -3 : 0;
      px(ctx, baseX, baseY + 13, 4, 7, prof.top);
      px(ctx, baseX + 16, baseY + 13 + sip, 4, 7, prof.top);
      px(ctx, baseX, baseY + 19, 3, 3, prof.skin);
      // Warm ceramic coffee mug held in hand!
      const mugX = dir === 'left' ? baseX - 4 : baseX + 17;
      const mugY = baseY + 15 + sip;
      px(ctx, mugX, mugY, 6, 6, '#FFFDF7');
      px(ctx, mugX + 1, mugY + 1, 4, 2, '#6E452A');
      // Tiny rising mug steam
      const sp = (t * 1.6 + actor.idlePhase) % 1;
      ctx.fillStyle = `rgba(255,255,255,${(1 - sp) * 0.7})`;
      ctx.fillRect(Math.round(mugX + 2), Math.round(mugY - 3 - sp * 7), 2, 2);
    } else {
      px(ctx, baseX, baseY + 13 + leftArmY, 3, 9, prof.top);
      px(ctx, baseX + 17, baseY + 13 + rightArmY, 3, 9, prof.top);
      px(ctx, baseX, baseY + 21 + leftArmY, 3, 3, prof.skin);
      px(ctx, baseX + 17, baseY + 21 + rightArmY, 3, 3, prof.skin);
    }

    // 4. HEAD, FACE, HAIR / HIJAB & GLASSES (4-Direction Aware!)
    px(ctx, baseX + 4, baseY + 1, 12, 11, prof.skin);
    if (prof.hairStyle === 'hijab') {
      px(ctx, baseX + 2, baseY - 1, 16, 13, prof.hair);
      if (dir !== 'up') {
        const fx = dir === 'left' ? baseX + 4 : dir === 'right' ? baseX + 7 : baseX + 5;
        px(ctx, fx, baseY + 3, 9, 8, prof.skin);
      }
      // Hijab drape on shoulders
      px(ctx, baseX + 3, baseY + 11, 14, 4, prof.hair);
    } else {
      // Hair crown
      px(ctx, baseX + 3, baseY - 1, 14, 5, prof.hair);
      if (dir === 'up') {
        px(ctx, baseX + 3, baseY + 2, 14, 9, prof.hair);
      } else {
        px(ctx, baseX + 3, baseY + 2, 2, prof.hairStyle === 'bob' || prof.hairStyle === 'wavy' ? 10 : 5, prof.hair);
        px(ctx, baseX + 15, baseY + 2, 2, prof.hairStyle === 'bob' || prof.hairStyle === 'wavy' ? 10 : 5, prof.hair);
        if (prof.hairStyle === 'ponytail') {
          px(ctx, dir === 'left' ? baseX + 16 : baseX + 1, baseY + 4, 3, 7, prof.hair);
        }
      }
    }

    // Crisp expressive pixel eyes & glasses (hidden when facing 'up' away from camera!)
    if (dir !== 'up') {
      const eyeOffset = dir === 'left' ? -2 : dir === 'right' ? 2 : 0;
      const ex1 = baseX + 6 + eyeOffset;
      const ex2 = baseX + 12 + eyeOffset;
      const ey = baseY + 6;
      if (!blinking) {
        px(ctx, ex1, ey, 2, 3, '#1C1916');
        px(ctx, ex2, ey, 2, 3, '#1C1916');
      } else {
        px(ctx, ex1, ey + 1, 2, 1, '#1C1916');
        px(ctx, ex2, ey + 1, 2, 1, '#1C1916');
      }
      if (prof.glasses) {
        ctx.strokeStyle = '#2B303A';
        ctx.lineWidth = 1;
        ctx.strokeRect(ex1 - 1.5, ey - 1, 4.5, 4.5);
        ctx.strokeRect(ex2 - 1.5, ey - 1, 4.5, 4.5);
      }
    }

    // 5. NAMEPLATE PILL BELOW FEET
    ctx.font = '700 10px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const name = actor.emp.name;
    const nw = Math.max(36, ctx.measureText(name).width + 12);
    const nx = cx - nw / 2;
    const ny = footY + 3;
    drawRoundedPill(
      ctx, nx, ny, nw, 15, 7,
      selected ? '#C4552D' : isWorking ? 'rgba(16, 24, 32, 0.92)' : 'rgba(253, 251, 247, 0.92)',
      selected ? '#C4552D' : isWorking ? '#28C78E' : '#C9BCAE',
      1
    );
    ctx.fillStyle = selected || isWorking ? '#FFFDF9' : '#1C1916';
    ctx.fillText(name, cx, ny + 7.5);

    ctx.restore();
  }

  // === DRAW PIXEL CAT MOCHI ===
  _drawMochi(ctx, mochi, t, dimmed) {
    const cx = mochi.x * TILE_SIZE + TILE_SIZE * 0.5;
    const footY = mochi.y * TILE_SIZE + TILE_SIZE * 0.72;
    ctx.save();
    if (dimmed) ctx.globalAlpha = 0.28;

    if (mochi.activity === 'napping') {
      // Curled-up sleeping ginger tabby ball!
      const br = Math.sin(t * 2.5) > 0 ? 1 : 0;
      px(ctx, cx - 9, footY - 8 - br, 18, 10 + br, '#E28C4A');
      px(ctx, cx - 7, footY - 7 - br, 14, 7, '#F2AE72');
      px(ctx, cx - 5, footY - 6, 3, 2, '#B65F29'); // tabby stripes
      px(ctx, cx + 1, footY - 6, 3, 2, '#B65F29');
      // Cute triangle ears
      px(ctx, cx - 8, footY - 10, 3, 3, '#E28C4A');
      px(ctx, cx - 3, footY - 10, 3, 3, '#E28C4A');
      // Floating Zzz pixel sleep letters!
      const zp = (t * 0.7) % 1;
      ctx.font = '700 9px Consolas, monospace';
      ctx.fillStyle = `rgba(110, 62, 34, ${(1 - zp) * 0.9})`;
      ctx.fillText('z', cx + 8 + zp * 6, footY - 12 - zp * 12);
    } else {
      // Trotting 4-legged pixel ginger cat with wagging tail!
      const step = Math.floor(mochi.walkPhase * 6) % 2;
      const flip = mochi.dir === 'left' ? -1 : 1;
      ctx.save();
      ctx.translate(cx, footY);
      ctx.scale(flip, 1);
      // Shadow
      px(ctx, -9, -1, 18, 4, 'rgba(20,15,10,0.22)');
      // Tail wag
      const tailY = step === 0 ? -12 : -14;
      px(ctx, -11, tailY, 4, 8, '#D97B3A');
      // Body + tabby stripes
      px(ctx, -8, -10, 16, 8, '#E69250');
      px(ctx, -4, -10, 3, 4, '#B65F29');
      px(ctx, 1, -10, 3, 4, '#B65F29');
      // Head + ears + eye
      px(ctx, 5, -14, 8, 8, '#F2AE72');
      px(ctx, 6, -16, 2, 3, '#E69250');
      px(ctx, 10, -16, 2, 3, '#E69250');
      px(ctx, 10, -11, 2, 2, '#1C1916');
      // Animated tiny paws
      px(ctx, -7, -2 - step * 2, 3, 4, '#FFF8EE');
      px(ctx, -2, -4 + step * 2, 3, 4, '#FFF8EE');
      px(ctx, 4, -2 - step * 2, 3, 4, '#FFF8EE');
      px(ctx, 8, -4 + step * 2, 3, 4, '#FFF8EE');
      ctx.restore();
    }

    // Mochi pill label
    ctx.font = '700 9px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    drawRoundedPill(ctx, cx - 19, footY + 3, 38, 13, 6, 'rgba(255, 245, 234, 0.94)', '#D2693A', 1);
    ctx.fillStyle = '#8C3B1A';
    ctx.fillText('Mochi', cx, footY + 9.5);
    ctx.restore();
  }

  // === DRAW OVERLAYS (WORK TAGS, SPEECH BUBBLES, HANDOFF PACKETS, LIGHTING) ===
  _drawActorOverlays(ctx, actor, t) {
    const cx = actor.x * TILE_SIZE + TILE_SIZE * 0.5;
    const headY = actor.y * TILE_SIZE - 8;
    const isWorking = actor.serverWorking || actor.activity === 'auto_work' || actor.activity === 'hook_work';

    if (actor.bubbleText) {
      ctx.save();
      ctx.font = '600 10.5px "Segoe UI", system-ui, sans-serif';
      const txt = actor.bubbleText.slice(0, 34);
      const bw = Math.min(185, ctx.measureText(txt).width + 18);
      const bh = 22;
      const bx = Math.max(8, Math.min(CANVAS_W - bw - 8, cx - bw / 2));
      const by = Math.max(8, headY - bh - 6);
      drawRoundedPill(ctx, bx, by, bw, bh, 8, 'rgba(253, 251, 247, 0.97)', '#C9BCAE', 1.2);
      ctx.fillStyle = '#1C1916';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(txt, bx + bw / 2, by + bh / 2);
      ctx.restore();
      return;
    }

    let tagText = '';
    let bg = 'rgba(16, 24, 32, 0.92)';
    let border = '#28C78E';
    let dot = '#28C78E';
    if (isWorking) {
      tagText = actor.liveJob
        ? `LIVE • ${(actor.liveJob.stage || actor.liveJob.job_type).slice(0, 14)}`
        : actor.serverWorking
        ? `AGY • ${(actor.taskLabel || actor.emp.defaultWorkTask).slice(0, 16)}`
        : `SIM • ${(actor.taskLabel || '').slice(0, 16)}`;
    } else if (actor.attentionState === 'failed') {
      tagText = 'ERROR • Cek Log';
      bg = 'rgba(153, 27, 27, 0.94)';
      border = '#F87171';
      dot = '#FCA5A5';
    } else if (actor.attentionState === 'approval') {
      tagText = 'BUTUH APPROVAL';
      bg = 'rgba(146, 64, 14, 0.94)';
      border = '#F59E0B';
      dot = '#FCD34D';
    }

    if (tagText) {
      ctx.save();
      ctx.font = '700 9.5px Consolas, monospace';
      const tw = ctx.measureText(tagText).width + 20;
      const th = 18;
      const tx = Math.max(6, Math.min(CANVAS_W - tw - 6, cx - tw / 2));
      // When seated at desk, lift tag cleanly ABOVE the glowing dual monitors so screens stay 100% visible!
      const liftY = isWorking && actor.activity !== 'walking' ? 24 : 4;
      const ty = Math.max(6, headY - th - liftY);
      drawRoundedPill(ctx, tx, ty, tw, th, 9, bg, border, 1);
      ctx.fillStyle = dot;
      ctx.beginPath();
      ctx.arc(tx + 8, ty + th / 2, 2.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#F8FAFC';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(tagText, tx + 14, ty + th / 2);
      ctx.restore();
    }
  }

  _drawTimeOfDayLighting(ctx, mode, activeOwners, t) {
    if (mode === 'siang') {
      // Warm morning sunbeams slanting across parquet & botanical lounge
      const g = ctx.createLinearGradient(0, 0, CANVAS_W * 0.7, CANVAS_H * 0.8);
      g.addColorStop(0, 'rgba(255, 248, 224, 0.12)');
      g.addColorStop(0.5, 'rgba(255, 240, 200, 0.04)');
      g.addColorStop(1, 'rgba(255, 240, 200, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
      return;
    }

    if (mode === 'senja') {
      ctx.fillStyle = 'rgba(196, 85, 45, 0.16)';
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    } else if (mode === 'malam') {
      ctx.fillStyle = 'rgba(10, 16, 28, 0.44)';
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    }

    // Warm lamp & live monitor light pools in Senja / Malam!
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    for (const f of FURNITURE) {
      if (f.type === 'floor_lamp') {
        const lx = (f.col + 0.5) * TILE_SIZE;
        const ly = f.row * TILE_SIZE;
        const rad = mode === 'malam' ? 96 : 64;
        const lg = ctx.createRadialGradient(lx, ly, 4, lx, ly, rad);
        lg.addColorStop(0, 'rgba(255, 214, 130, 0.42)');
        lg.addColorStop(1, 'rgba(255, 190, 90, 0)');
        ctx.fillStyle = lg;
        ctx.beginPath(); ctx.arc(lx, ly, rad, 0, Math.PI * 2); ctx.fill();
      } else if (f.owner && activeOwners.has(f.owner)) {
        const mx = (f.col + f.w * 0.5) * TILE_SIZE;
        const my = f.row * TILE_SIZE + 8;
        const glowC = f.type === 'desk_soc' ? 'rgba(40, 199, 142, 0.34)' : 'rgba(120, 190, 255, 0.25)';
        const mg = ctx.createRadialGradient(mx, my, 4, mx, my, 74);
        mg.addColorStop(0, glowC);
        mg.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = mg;
        ctx.beginPath(); ctx.arc(mx, my, 74, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.restore();
  }

  render(ctx, state) {
    this._ensureStaticBg();
    const { t, actors, mochi, packets, clickMarker, selectedEmployeeId, roomFilter, officeMode, compact } = state;

    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);

    // 1. Pre-baked crisp pixel floor, rugs & architectural walls
    ctx.drawImage(this.bgCanvas, 0, 0);

    // 2. Click-to-walk pixel ripple marker on floor
    if (clickMarker && clickMarker.life > 0) {
      const mx = (clickMarker.col + 0.5) * TILE_SIZE;
      const my = (clickMarker.row + 0.5) * TILE_SIZE;
      const p = 1 - clickMarker.life;
      ctx.save();
      ctx.strokeStyle = `rgba(196, 85, 45, ${clickMarker.life.toFixed(2)})`;
      ctx.lineWidth = 2;
      ctx.strokeRect(mx - 10 - p * 6, my - 10 - p * 6, 20 + p * 12, 20 + p * 12);
      ctx.restore();
    }

    // Identify currently active desk owners for glowing live monitors
    const activeOwners = new Set();
    for (const a of actors) {
      if ((a.serverWorking || a.activity === 'auto_work' || a.activity === 'hook_work') && a.activity !== 'walking') {
        activeOwners.add(a.id);
      }
    }

    // 3. Draw desk swivel chairs first (always underneath seated employees)
    for (const f of FURNITURE) {
      if (f.seat && f.seat.kind === 'desk') {
        this._drawDeskChair(ctx, f.seat.col, f.seat.row, f.type === 'desk_soc');
      }
    }

    // 4. TRUE PAINTER'S DEPTH Y-SORTING QUEUE (Furniture + 10 Employees + Mochi!)
    const drawList = [];

    for (const f of FURNITURE) {
      // Sofa cushions render slightly behind seated characters on the same tile; desks render cleanly at their bottom edge!
      const sortY = f.type === 'sofa_v' || f.type === 'sofa_h' || f.type === 'cat_bed'
        ? (f.row + 0.25) * TILE_SIZE
        : (f.row + f.h) * TILE_SIZE - 2;
      drawList.push({
        sortY,
        draw: () => this._drawFurniture(ctx, f, t, activeOwners)
      });
    }

    for (const actor of actors) {
      const dimmed = !compact && roomFilter !== 'all' && actor.room !== 'all' && actor.room !== roomFilter;
      const selected = !compact && selectedEmployeeId === actor.id;
      drawList.push({
        sortY: (actor.y + 0.86) * TILE_SIZE,
        draw: () => this._drawCharacter(ctx, actor, t, selected, dimmed)
      });
    }

    if (mochi) {
      const dimmed = !compact && roomFilter !== 'all' && mochi.room !== 'all' && mochi.room !== roomFilter;
      drawList.push({
        sortY: (mochi.y + 0.72) * TILE_SIZE,
        draw: () => this._drawMochi(ctx, mochi, t, dimmed)
      });
    }

    drawList.sort((a, b) => a.sortY - b.sortY);
    for (const entry of drawList) entry.draw();

    // 5. Dynamic Time-of-Day Atmospheric Lighting (Siang / Senja / Malam)
    this._drawTimeOfDayLighting(ctx, officeMode || 'siang', activeOwners, t);

    // 6. Crisp Architectural Room Zone Tags cleanly mounted on border walls
    for (const z of ROOM_ZONES) {
      const dimmed = !compact && roomFilter !== 'all' && roomFilter !== z.id;
      ctx.save();
      if (dimmed) ctx.globalAlpha = 0.3;
      ctx.font = '700 11px "Segoe UI", system-ui, sans-serif';
      const tw = ctx.measureText(z.label).width + 18;
      const tx = z.tagPos.col * TILE_SIZE;
      const ty = z.tagPos.row * TILE_SIZE - 10;
      drawRoundedPill(
        ctx, tx, ty, tw, 20, 10,
        z.soc ? 'rgba(16, 24, 32, 0.92)' : 'rgba(253, 251, 247, 0.94)',
        z.soc ? 'rgba(40, 199, 142, 0.55)' : 'rgba(201, 188, 174, 0.95)',
        1
      );
      ctx.fillStyle = z.soc ? '#28C78E' : '#1C1916';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(z.label, tx + 9, ty + 10);
      ctx.restore();
    }

    // 7. Live Work Status Pills & Dialogue Bubbles (always crisp above lighting!)
    for (const actor of actors) {
      this._drawActorOverlays(ctx, actor, t);
    }

    // 8. Flying Handoff Packets between Divisions!
    for (const p of packets || []) {
      const pxPos = (p.x + 0.5) * TILE_SIZE;
      const pyPos = (p.y + 0.2) * TILE_SIZE - Math.sin(p.u * Math.PI) * 28;
      ctx.save();
      ctx.font = '700 10px Consolas, monospace';
      const pw = ctx.measureText(p.label).width + 16;
      drawRoundedPill(ctx, pxPos - pw / 2, pyPos - 10, pw, 20, 10, p.color || '#C4552D', '#FFFDF9', 1.5);
      ctx.fillStyle = '#FFFDF9';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(p.label, pxPos, pyPos);
      ctx.restore();
    }
  }
}
