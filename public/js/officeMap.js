/**
 * AI Studio HQ — Data-Driven Pixel Art Office Tilemap & Furniture Catalog
 *
 * CARA MENAMBAH BARANG / MEJA / RUANGAN BARU (sangat gampang!):
 *   1. Tambah 1 objek baru ke array `FURNITURE` di bawah, misalnya:
 *      { id: 'arcade_1', type: 'arcade', col: 19, row: 18, w: 1, h: 1, solid: true }
 *   2. Collision grid (anti nembus), kursi eksklusif (anti double-sit), dan Y-sorting
 *      otomatis dihitung ulang dari katalog ini oleh `buildOfficeGrid()`!
 */

export const TILE_SIZE = 32;
export const MAP_COLS = 36;
export const MAP_ROWS = 21;
export const CANVAS_W = MAP_COLS * TILE_SIZE; // 1152
export const CANVAS_H = MAP_ROWS * TILE_SIZE; // 672

export const ROOM_ZONES = [
  {
    id: 'strategy',
    label: 'Strategy & Bisnis Loft',
    x1: 1, y1: 1, x2: 16, y2: 9,
    floor: 'parquet',
    wallColor: '#C5836B',
    wallTop: '#DDA089',
    wallTrim: '#8E533E',
    tagPos: { col: 1.2, row: 0.48 },
    soc: false
  },
  {
    id: 'soc',
    label: 'Dark Glass Cyber SOC Pod',
    x1: 19, y1: 1, x2: 34, y2: 9,
    floor: 'soc_slate',
    wallColor: '#1B252F',
    wallTop: '#2B3A47',
    wallTrim: '#28C78E',
    tagPos: { col: 19.2, row: 0.48 },
    soc: true
  },
  {
    id: 'creative',
    label: 'Creative & Engineering Loft',
    x1: 1, y1: 11, x2: 16, y2: 19,
    floor: 'creative_wood',
    wallColor: '#D6CEC1',
    wallTop: '#ECE5DA',
    wallTrim: '#9F9485',
    tagPos: { col: 1.2, row: 10.48 },
    soc: false
  },
  {
    id: 'lounge',
    label: 'Botanical Coffee Lounge',
    x1: 19, y1: 11, x2: 34, y2: 19,
    floor: 'lounge_deck',
    wallColor: '#C9B396',
    wallTop: '#E2D0B7',
    wallTrim: '#8F775A',
    tagPos: { col: 19.2, row: 10.48 },
    soc: false
  }
];

// Decorative floor rugs & mats (non-solid, rendered right above floor tiles)
export const FLOOR_RUGS = [
  { id: 'rug_strategy', col: 2.5, row: 2.8, w: 12, h: 5.8, style: 'warm_woven' },
  { id: 'rug_soc', col: 20.5, row: 3.2, w: 12, h: 4.5, style: 'soc_grid' },
  { id: 'rug_creative', col: 2.5, row: 12.6, w: 12, h: 5.8, style: 'studio_cream' },
  { id: 'rug_lounge', col: 25.5, row: 13.5, w: 7.5, h: 5.2, style: 'round_cream' }
];

// Modular Furniture Catalog — solid footprints automatically block walking!
// Desks automatically bind to employee seat tiles one tile below (chairRow = row + 1, facing 'up')
// so true painter Y-sorting naturally places legs behind/under desks and hands typing on keyboards!
export const FURNITURE = [
  // === STRATEGY & BISNIS LOFT (Top-Left) ===
  { id: 'whiteboard_main', type: 'whiteboard', col: 5, row: 1, w: 5, h: 1, solid: true },
  { id: 'bookshelf_strat', type: 'bookshelf', col: 13, row: 1, w: 2, h: 1, solid: true },
  { id: 'plant_strat_nw', type: 'plant_tall', col: 1, row: 1, w: 1, h: 1, solid: true },
  { id: 'plant_strat_sw', type: 'plant_pot', col: 1, row: 8, w: 1, h: 1, solid: true },
  { id: 'lamp_strat', type: 'floor_lamp', col: 15, row: 2, w: 1, h: 1, solid: true },

  // Strategy Desks (4 executives: Raka, Nadia, Ayu, Arif)
  { id: 'desk_raka', type: 'desk_exec', col: 3, row: 3, w: 3, h: 1, solid: true, owner: 'raka', screenTheme: 'trend', seat: { col: 4, row: 4, facing: 'up', kind: 'desk' } },
  { id: 'desk_nadia', type: 'desk_exec', col: 10, row: 3, w: 3, h: 1, solid: true, owner: 'nadia', screenTheme: 'plan', seat: { col: 11, row: 4, facing: 'up', kind: 'desk' } },
  { id: 'desk_ayu', type: 'desk_exec', col: 3, row: 6, w: 3, h: 1, solid: true, owner: 'ayu', screenTheme: 'funnel', seat: { col: 4, row: 7, facing: 'up', kind: 'desk' } },
  { id: 'desk_arif', type: 'desk_exec', col: 10, row: 6, w: 3, h: 1, solid: true, owner: 'arif', screenTheme: 'crm', seat: { col: 11, row: 7, facing: 'up', kind: 'desk' } },

  // === DARK GLASS CYBER SOC POD (Top-Right) ===
  { id: 'soc_radar_wall', type: 'soc_radar', col: 21, row: 1, w: 4, h: 1, solid: true },
  { id: 'soc_server_rack', type: 'server_rack', col: 26, row: 1, w: 2, h: 2, solid: true },
  { id: 'soc_threat_wall', type: 'soc_board', col: 29, row: 1, w: 4, h: 1, solid: true },
  { id: 'plant_soc_ne', type: 'plant_dark', col: 34, row: 1, w: 1, h: 1, solid: true },

  // SOC Desks (2 security specialists: Fajar, Dimas)
  { id: 'desk_fajar', type: 'desk_soc', col: 21, row: 4, w: 3, h: 1, solid: true, owner: 'fajar', screenTheme: 'owasp', seat: { col: 22, row: 5, facing: 'up', kind: 'desk' } },
  { id: 'desk_dimas', type: 'desk_soc', col: 29, row: 4, w: 3, h: 1, solid: true, owner: 'dimas', screenTheme: 'appsec', seat: { col: 30, row: 5, facing: 'up', kind: 'desk' } },

  // === CREATIVE & ENGINEERING LOFT (Bottom-Left — north doorway cols 7..8 kept 100% clear!) ===
  { id: 'bookshelf_cr_1', type: 'bookshelf', col: 2, row: 11, w: 3, h: 1, solid: true },
  { id: 'plant_cr_n', type: 'plant_pot', col: 5, row: 11, w: 1, h: 1, solid: true },
  { id: 'storyboard_wall', type: 'pinboard', col: 10, row: 11, w: 4, h: 1, solid: true },
  { id: 'plant_cr_sw', type: 'plant_monstera', col: 1, row: 18, w: 1, h: 1, solid: true },
  { id: 'lamp_cr', type: 'floor_lamp', col: 15, row: 12, w: 1, h: 1, solid: true },

  // Creative & Engineering Desks (4 builders: Kirana, Salsa, Bima, Tiara)
  { id: 'desk_kirana', type: 'desk_studio', col: 3, row: 13, w: 3, h: 1, solid: true, owner: 'kirana', screenTheme: 'code', seat: { col: 4, row: 14, facing: 'up', kind: 'desk' } },
  { id: 'desk_salsa', type: 'desk_studio', col: 10, row: 13, w: 3, h: 1, solid: true, owner: 'salsa', screenTheme: 'qc', seat: { col: 11, row: 14, facing: 'up', kind: 'desk' } },
  { id: 'desk_bima', type: 'desk_studio', col: 3, row: 16, w: 3, h: 1, solid: true, owner: 'bima', screenTheme: 'social', seat: { col: 4, row: 17, facing: 'up', kind: 'desk' } },
  { id: 'desk_tiara', type: 'desk_animator', col: 10, row: 16, w: 3, h: 1, solid: true, owner: 'tiara', screenTheme: 'opuscar', seat: { col: 11, row: 17, facing: 'up', kind: 'desk' } },

  // === BOTANICAL COFFEE LOUNGE (Bottom-Right) ===
  { id: 'espresso_bar', type: 'espresso_bar', col: 21, row: 12, w: 4, h: 1, solid: true },
  { id: 'plant_lounge_nw', type: 'plant_monstera', col: 19, row: 12, w: 1, h: 1, solid: true },
  { id: 'plant_lounge_ne', type: 'plant_tall', col: 33, row: 12, w: 1, h: 1, solid: true },
  { id: 'plant_lounge_se', type: 'plant_monstera', col: 33, row: 18, w: 1, h: 1, solid: true },
  { id: 'lamp_lounge', type: 'floor_lamp', col: 27, row: 12, w: 1, h: 1, solid: true },
  { id: 'coffee_table', type: 'coffee_table', col: 27, row: 15, w: 2, h: 2, solid: true },

  // Terracotta L-Sofa (4 distinct cushions, capacity = 1 person each, ZERO double-sitting!)
  { id: 'sofa_top', type: 'sofa_v', col: 31, row: 14, w: 1, h: 1, solid: false, seat: { col: 31, row: 14, facing: 'left', kind: 'sofa' } },
  { id: 'sofa_mid', type: 'sofa_v', col: 31, row: 15, w: 1, h: 1, solid: false, seat: { col: 31, row: 15, facing: 'left', kind: 'sofa' } },
  { id: 'sofa_low', type: 'sofa_v', col: 31, row: 16, w: 1, h: 1, solid: false, seat: { col: 31, row: 16, facing: 'left', kind: 'sofa' } },
  { id: 'sofa_chaise', type: 'sofa_h', col: 29, row: 18, w: 1, h: 1, solid: false, seat: { col: 29, row: 18, facing: 'up', kind: 'sofa' } },

  // Mochi's Cozy Cat Cushion
  { id: 'cat_bed', type: 'cat_bed', col: 22, row: 17, w: 1, h: 1, solid: false }
];

// Named special spots (capacity = 1 enforced in officeEngine.js — 14+ unique lounge/hall spots for 10 employees!)
export const NAMED_SPOTS = {
  // Interactive work/action points
  whiteboard:    { col: 7, row: 2, facing: 'up', room: 'strategy', kind: 'whiteboard' },
  espresso_1:    { col: 21, row: 13, facing: 'up', room: 'lounge', kind: 'coffee' },
  espresso_2:    { col: 23, row: 13, facing: 'up', room: 'lounge', kind: 'coffee' },
  espresso_3:    { col: 25, row: 13, facing: 'up', room: 'lounge', kind: 'coffee' },

  // 4 Exclusive Terracotta Sofa Cushions
  sofa_top:      { col: 31, row: 14, facing: 'left', room: 'lounge', kind: 'sofa', onSofa: true },
  sofa_mid:      { col: 31, row: 15, facing: 'left', room: 'lounge', kind: 'sofa', onSofa: true },
  sofa_low:      { col: 31, row: 16, facing: 'left', room: 'lounge', kind: 'sofa', onSofa: true },
  sofa_chaise:   { col: 29, row: 18, facing: 'up', room: 'lounge', kind: 'sofa', onSofa: true },

  // Open Uncrowded Lounge & Sunlit Central Atrium Hangout Spots
  lounge_west_1: { col: 20, row: 15, facing: 'right', room: 'lounge', kind: 'lounge' },
  lounge_west_2: { col: 24, row: 15, facing: 'right', room: 'lounge', kind: 'lounge' },
  lounge_south_1:{ col: 24, row: 17, facing: 'up', room: 'lounge', kind: 'lounge' },
  lounge_south_2:{ col: 26, row: 18, facing: 'up', room: 'lounge', kind: 'lounge' },
  lounge_north:  { col: 29, row: 13, facing: 'down', room: 'lounge', kind: 'lounge' },
  atrium_center: { col: 17, row: 10, facing: 'down', room: 'all', kind: 'lounge' },
  atrium_south:  { col: 18, row: 14, facing: 'right', room: 'lounge', kind: 'lounge' },
  atrium_north:  { col: 17, row: 6, facing: 'right', room: 'all', kind: 'lounge' },

  // Studio Cat Mochi's exclusive cushion
  cat_bed:       { col: 22, row: 17, facing: 'down', room: 'lounge', kind: 'cat_bed' }
};

export const EXCLUSIVE_LOUNGE_SPOT_IDS = [
  'sofa_top',
  'sofa_mid',
  'sofa_low',
  'sofa_chaise',
  'espresso_1',
  'espresso_2',
  'espresso_3',
  'lounge_west_1',
  'lounge_west_2',
  'lounge_south_1',
  'lounge_south_2',
  'lounge_north',
  'atrium_south',
  'atrium_center'
];

// Wall tile definitions (dividers with clean 2-3 tile doorways so A* strictly routes through doors!)
export function isWallTile(col, row) {
  // Outer building perimeter wall
  if (col === 0 || col === MAP_COLS - 1 || row === 0 || row === MAP_ROWS - 1) return true;

  // Vertical glass/wood partition walls flanking the central corridor (cols 16-19)
  // Strategy Loft right divider (col 16, rows 1..9) — open doorway at rows 5, 6!
  if (col === 16 && row >= 1 && row <= 9 && row !== 5 && row !== 6) return true;
  // Cyber SOC Pod left glass wall (col 19, rows 1..9) — open sliding glass door at rows 5, 6!
  if (col === 19 && row >= 1 && row <= 9 && row !== 5 && row !== 6) return true;
  // Creative Loft right divider (col 16, rows 11..19) — open doorway at rows 14, 15!
  if (col === 16 && row >= 11 && row <= 19 && row !== 14 && row !== 15) return true;
  // Botanical Lounge left wooden slat divider (col 19, rows 11..12 and 18..19) — wide open entry rows 13..17!
  if (col === 19 && (row === 11 || row === 19)) return true;

  // Horizontal dividers flanking row 10 corridor
  // Strategy / Creative horizontal wall (row 9, cols 1..16) — open doorway at cols 7, 8!
  if (row === 9 && col >= 1 && col <= 16 && col !== 7 && col !== 8) return true;
  // Cyber SOC bottom glass wall (row 9, cols 19..34) — open door at cols 25, 26!
  if (row === 9 && col >= 19 && col <= 34 && col !== 25 && col !== 26) return true;
  // Creative top wall (row 11, cols 1..16) — open doorway at cols 7, 8!
  if (row === 11 && col >= 1 && col <= 16 && col !== 7 && col !== 8) return true;
  // Lounge top slat partition (row 11, cols 20..23 and 30..34) — wide open atrium entry cols 24..29!
  if (row === 11 && ((col >= 20 && col <= 23) || (col >= 30 && col <= 34))) return true;

  return false;
}

export function getRoomAtTile(col, row) {
  for (const z of ROOM_ZONES) {
    if (col >= z.x1 && col <= z.x2 && row >= z.y1 && row <= z.y2) return z.id;
  }
  return 'all';
}

export function buildOfficeGrid() {
  const walkable = Array.from({ length: MAP_ROWS }, () => Array(MAP_COLS).fill(true));
  const seats = new Map();

  for (let r = 0; r < MAP_ROWS; r++) {
    for (let c = 0; c < MAP_COLS; c++) {
      if (isWallTile(c, r)) walkable[r][c] = false;
    }
  }

  for (const item of FURNITURE) {
    if (item.solid) {
      for (let dy = 0; dy < item.h; dy++) {
        for (let dx = 0; dx < item.w; dx++) {
          const rr = item.row + dy;
          const cc = item.col + dx;
          if (rr >= 0 && rr < MAP_ROWS && cc >= 0 && cc < MAP_COLS) {
            walkable[rr][cc] = false;
          }
        }
      }
    }
    if (item.seat) {
      const key = item.owner ? `desk_${item.owner}` : item.id;
      seats.set(key, {
        id: key,
        col: item.seat.col,
        row: item.seat.row,
        facing: item.seat.facing || 'up',
        kind: item.seat.kind || 'desk',
        onSofa: item.seat.kind === 'sofa',
        room: getRoomAtTile(item.seat.col, item.seat.row),
        deskId: item.id
      });
    }
  }

  for (const [id, spot] of Object.entries(NAMED_SPOTS)) {
    if (!seats.has(id)) {
      seats.set(id, { id, ...spot });
    }
  }

  return { walkable, seats };
}

/**
 * True 4-directional A* Grid Pathfinding (Zero clipping through desks, walls, glass, or tables!)
 */
export function findTilePath(walkable, startCol, startRow, goalCol, goalRow) {
  const sc = Math.max(1, Math.min(MAP_COLS - 2, Math.round(startCol)));
  const sr = Math.max(1, Math.min(MAP_ROWS - 2, Math.round(startRow)));
  let gc = Math.max(1, Math.min(MAP_COLS - 2, Math.round(goalCol)));
  let gr = Math.max(1, Math.min(MAP_ROWS - 2, Math.round(goalRow)));

  // If user clicked on a solid desk/plant/wall, automatically snap to the nearest walkable neighbor tile!
  if (!walkable[gr]?.[gc]) {
    let bestD = Infinity;
    for (let r = 1; r < MAP_ROWS - 1; r++) {
      for (let c = 1; c < MAP_COLS - 1; c++) {
        if (!walkable[r][c]) continue;
        const d = (c - gc) ** 2 + (r - gr) ** 2;
        if (d < bestD) {
          bestD = d;
          gc = c;
          gr = r;
        }
      }
    }
  }

  if (sc === gc && sr === gr) return [{ col: gc, row: gr }];

  const key = (c, r) => `${c},${r}`;
  const open = [{ col: sc, row: sr, g: 0, f: Math.abs(gc - sc) + Math.abs(gr - sr) }];
  const cameFrom = new Map();
  const gScore = new Map([[key(sc, sr), 0]]);
  const closed = new Set();
  const dirs = [
    [1, 0], [-1, 0], [0, 1], [0, -1]
  ];

  while (open.length) {
    let bestIdx = 0;
    for (let i = 1; i < open.length; i++) {
      if (open[i].f < open[bestIdx].f) bestIdx = i;
    }
    const cur = open.splice(bestIdx, 1)[0];
    const ck = key(cur.col, cur.row);
    if (cur.col === gc && cur.row === gr) {
      const out = [];
      let k = ck;
      while (k && k !== key(sc, sr)) {
        const [c, r] = k.split(',').map(Number);
        out.push({ col: c, row: r });
        k = cameFrom.get(k);
      }
      out.reverse();
      return out;
    }
    closed.add(ck);

    for (const [dc, dr] of dirs) {
      const nc = cur.col + dc;
      const nr = cur.row + dr;
      if (nc < 1 || nc >= MAP_COLS - 1 || nr < 1 || nr >= MAP_ROWS - 1) continue;
      if (!walkable[nr][nc]) continue;
      const nk = key(nc, nr);
      if (closed.has(nk)) continue;
      // Add slight step penalty for sofa cushions unless they are the final goal (so people walk AROUND sofas!)
      const isSofaStep = (nc === 31 && nr >= 14 && nr <= 16) || (nc === 29 && nr === 18);
      const stepCost = isSofaStep && !(nc === gc && nr === gr) ? 6 : 1;
      const tentG = cur.g + stepCost;
      if (tentG < (gScore.get(nk) ?? Infinity)) {
        cameFrom.set(nk, ck);
        gScore.set(nk, tentG);
        const h = Math.abs(gc - nc) + Math.abs(gr - nr);
        const existing = open.find((n) => n.col === nc && n.row === nr);
        if (existing) {
          existing.g = tentG;
          existing.f = tentG + h;
        } else {
          open.push({ col: nc, row: nr, g: tentG, f: tentG + h });
        }
      }
    }
  }
  return [];
}
