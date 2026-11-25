// Dual-Theme Living Studio Engine:
//   Theme 1: 'pixel-villa' — High-Detail 32-Bit Isometric Tropical Pixel Villa + Masjid + Cyber SOC + Pool
//   Theme 2: 'clay-loft'   — Luxury 2.5D 3D Clay Loft Minimalis
// Includes: strict capacity=1 seat locking (0 double-sitting), obstacle-free corridor routing per theme,
// smooth Pan & Zoom (- 100% +), KantorLokal-style sleek dark status pills & task bubbles,
// and persistent Modular Prop Edit Mode (drag & drop props saved to data/office-layout.json).

export const OFFICE_THEMES = {
  'pixel-villa': {
    id: 'pixel-villa',
    label: 'Tropical Pixel Villa + Masjid',
    bgImage: '/assets/office-pixel-villa.jpg',
    spriteBase: '/assets/sprites-villa',
    fallbackSpriteBase: '/assets/sprites',
    actorHeightPct: 6.8,
    seatedHeightPct: 6.0,
    catHeightPct: 4.4,
    zones: [
      { id: 'strategy', label: 'Meeting & Strategy Loft', x: 16, y: 8, soc: false },
      { id: 'soc',      label: 'Dark Glass Cyber SOC Pod', x: 64, y: 7, soc: true },
      { id: 'creative', label: 'Creative & Engineering', x: 42, y: 26, soc: false },
      { id: 'lounge',   label: 'Billiard, Espresso & Pool', x: 11, y: 72, soc: false },
      { id: 'masjid',   label: 'Masjid Al-Studio', x: 40, y: 92, soc: false, masjid: true }
    ],
    waypoints: {
      // === Open Wooden & Stone Isometric Walkways (100% calibrated on office-pixel-villa.jpg!) ===
      walk_north:         { x: 52.8, y: 22.8, room: 'strategy', links: ['walk_nw', 'walk_ne', 'desk_raka', 'desk_nadia'] },
      walk_nw:            { x: 37.8, y: 36.2, room: 'strategy', links: ['walk_north', 'meeting_board', 'walk_west_mid', 'walk_center_nw'] },
      meeting_board:      { x: 34.8, y: 23.8, room: 'strategy', links: ['walk_nw'], facing: 1 },
      walk_ne:            { x: 62.6, y: 31.8, room: 'soc',      links: ['walk_north', 'soc_door', 'walk_center_mid', 'walk_east_pool'] },
      soc_door:           { x: 66.2, y: 35.2, room: 'soc',      links: ['walk_ne', 'soc_inside'] },
      soc_inside:         { x: 72.8, y: 30.8, room: 'soc',      links: ['soc_door', 'desk_fajar', 'desk_dimas'] },

      walk_west_mid:      { x: 32.8, y: 44.6, room: 'lounge',   links: ['walk_nw', 'walk_lounge_bar', 'lounge_chair_1', 'beanbag_yellow', 'walk_center_nw'] },
      walk_lounge_bar:    { x: 26.8, y: 50.8, room: 'lounge',   links: ['walk_west_mid', 'espresso_1', 'espresso_2', 'walk_lounge_south'] },
      walk_lounge_south:  { x: 24.5, y: 61.5, room: 'lounge',   links: ['walk_lounge_bar', 'billiard_spot', 'beanbag_blue', 'beanbag_red', 'lounge_chair_2', 'cat_cushion'] },

      walk_center_nw:     { x: 43.2, y: 42.5, room: 'creative', links: ['walk_nw', 'walk_west_mid', 'walk_center_mid', 'desk_kirana', 'desk_salsa'] },
      walk_center_mid:    { x: 52.8, y: 41.2, room: 'creative', links: ['walk_center_nw', 'walk_ne', 'desk_ayu', 'desk_arif', 'walk_center_se', 'walk_south_mid'] },
      walk_center_se:     { x: 67.6, y: 49.4, room: 'creative', links: ['walk_center_mid', 'walk_east_pool', 'desk_tiara', 'walk_south_mid'] },
      walk_south_mid:     { x: 57.6, y: 59.8, room: 'lounge',   links: ['walk_center_mid', 'walk_center_se', 'desk_bima', 'pool_deck_west', 'walk_masjid_east'] },
      walk_east_pool:     { x: 74.5, y: 46.8, room: 'lounge',   links: ['walk_ne', 'walk_center_se', 'pool_lounger_1'] },

      // === Masjid & Garden Stepping Stones Promenade (Bottom!) ===
      walk_masjid_east:   { x: 57.6, y: 74.5, room: 'masjid',   links: ['walk_south_mid', 'walk_pier', 'walk_masjid_steps'] },
      walk_pier:          { x: 67.2, y: 81.2, room: 'lounge',   links: ['walk_masjid_east'], facing: 1 },
      walk_masjid_steps:  { x: 50.6, y: 84.5, room: 'masjid',   links: ['walk_masjid_east', 'masjid_sajadah_1', 'masjid_sajadah_2', 'masjid_wudhu'] },

      // === 10 Exact Ergonomic Desk Chair Spots ===
      desk_raka:          { x: 49.4, y: 21.8, room: 'strategy', links: ['walk_north'], facing: -1, seated: true, behindDesk: false },
      desk_nadia:         { x: 55.4, y: 16.4, room: 'strategy', links: ['walk_north'], facing: -1, seated: true, behindDesk: false },
      desk_ayu:           { x: 54.6, y: 36.8, room: 'strategy', links: ['walk_center_mid'], facing: -1, seated: true, behindDesk: false },
      desk_arif:          { x: 58.2, y: 34.4, room: 'strategy', links: ['walk_center_mid'], facing: -1, seated: true, behindDesk: false },
      desk_fajar:         { x: 71.8, y: 25.4, room: 'soc',      links: ['soc_inside'], facing: -1, seated: true, behindDesk: false },
      desk_dimas:         { x: 76.6, y: 33.8, room: 'soc',      links: ['soc_inside'], facing: -1, seated: true, behindDesk: false },
      desk_kirana:        { x: 44.6, y: 46.8, room: 'creative', links: ['walk_center_nw'], facing: -1, seated: true, behindDesk: false },
      desk_salsa:         { x: 48.2, y: 44.2, room: 'creative', links: ['walk_center_nw'], facing: -1, seated: true, behindDesk: false },
      desk_bima:          { x: 54.6, y: 55.8, room: 'creative', links: ['walk_south_mid'], facing: -1, seated: true, behindDesk: false },
      desk_tiara:         { x: 64.6, y: 47.6, room: 'creative', links: ['walk_center_se'], facing: -1, seated: true, behindDesk: false },

      // === 14 Exclusive Lounge, Espresso, Billiard, Pool & Masjid Spots (capacity = 1 each!) ===
      espresso_1:         { x: 22.8, y: 48.8, room: 'lounge',   links: ['walk_lounge_bar'], facing: -1, isCoffeeSpot: true },
      espresso_2:         { x: 26.8, y: 52.8, room: 'lounge',   links: ['walk_lounge_bar'], facing: -1, isCoffeeSpot: true },
      billiard_spot:      { x: 17.6, y: 64.2, room: 'lounge',   links: ['walk_lounge_south'], facing: 1 },
      beanbag_red:        { x: 12.6, y: 55.8, room: 'lounge',   links: ['walk_lounge_south'], facing: 1, seated: true, onSofa: true },
      beanbag_blue:       { x: 15.8, y: 52.6, room: 'lounge',   links: ['walk_lounge_south'], facing: 1, seated: true, onSofa: true },
      beanbag_yellow:     { x: 32.8, y: 58.2, room: 'lounge',   links: ['walk_west_mid'], facing: -1, seated: true, onSofa: true },
      lounge_chair_1:     { x: 32.2, y: 52.2, room: 'lounge',   links: ['walk_west_mid'], facing: 1, seated: true, onSofa: true },
      lounge_chair_2:     { x: 24.4, y: 66.8, room: 'lounge',   links: ['walk_lounge_south'], facing: 1, seated: true, onSofa: true },
      pool_lounger_1:     { x: 81.8, y: 48.8, room: 'lounge',   links: ['walk_east_pool'], facing: -1, seated: true, onSofa: true },
      pool_deck_west:     { x: 61.4, y: 64.8, room: 'lounge',   links: ['walk_south_mid'], facing: 1 },
      masjid_sajadah_1:   { x: 48.8, y: 79.4, room: 'masjid',   links: ['walk_masjid_steps'], facing: -1, isMasjid: true },
      masjid_sajadah_2:   { x: 37.6, y: 79.4, room: 'masjid',   links: ['walk_masjid_steps'], facing: 1, isMasjid: true },
      masjid_wudhu:       { x: 36.2, y: 86.2, room: 'masjid',   links: ['walk_masjid_steps'], facing: -1, isMasjid: true },
      cat_cushion:        { x: 30.2, y: 65.4, room: 'lounge',   links: ['walk_lounge_south'] }
    },
    exclusiveLoungeSpots: [
      'espresso_1', 'espresso_2', 'billiard_spot', 'beanbag_red', 'beanbag_blue',
      'beanbag_yellow', 'lounge_chair_1', 'lounge_chair_2', 'pool_lounger_1',
      'pool_deck_west', 'masjid_sajadah_1', 'masjid_sajadah_2', 'masjid_wudhu', 'walk_pier'
    ],
    initialSpots: [
      'espresso_1',       // raka
      'lounge_chair_1',   // nadia
      'pool_deck_west',   // tiara
      'billiard_spot',    // bima
      'beanbag_yellow',   // kirana
      'pool_lounger_1',   // salsa
      'espresso_2',       // fajar
      'masjid_sajadah_1', // dimas (peaceful prayer at Masjid!)
      'beanbag_blue',     // ayu
      'walk_pier'         // arif
    ],
    catTargets: ['cat_cushion', 'walk_lounge_south', 'walk_west_mid', 'walk_south_mid', 'walk_masjid_east', 'walk_pier']
  },

  'clay-loft': {
    id: 'clay-loft',
    label: '3D Clay Loft Minimalis',
    bgImage: '/assets/office-loft-empty.jpg',
    spriteBase: '/assets/sprites',
    fallbackSpriteBase: '/assets/sprites',
    actorHeightPct: 12.6,
    seatedHeightPct: 10.6,
    catHeightPct: 7.4,
    zones: [
      { id: 'strategy', label: 'Strategy & Bisnis Loft', x: 6, y: 10, soc: false },
      { id: 'soc',      label: 'Dark Glass Cyber SOC Pod', x: 56, y: 7, soc: true },
      { id: 'creative', label: 'Creative & Engineering Loft', x: 5, y: 52, soc: false },
      { id: 'lounge',   label: 'Botanical Coffee Lounge', x: 75, y: 93, soc: false }
    ],
    waypoints: {
      hall_center:          { x: 50.8, y: 53.5, room: 'all',      links: ['hall_north', 'hall_soc', 'hall_creative', 'hall_lounge'] },
      hall_north:           { x: 48.2, y: 46.8, room: 'strategy', links: ['hall_center', 'strategy_entry', 'strategy_aisle_east'] },
      hall_soc:             { x: 56.8, y: 49.6, room: 'soc',      links: ['hall_center', 'soc_door'] },
      hall_creative:        { x: 48.2, y: 62.0, room: 'creative', links: ['hall_center', 'creative_entry'] },
      hall_lounge:          { x: 55.6, y: 61.2, room: 'lounge',   links: ['hall_center', 'lounge_west_1', 'espresso_1'] },

      strategy_entry:       { x: 43.2, y: 48.2, room: 'strategy', links: ['hall_north', 'strategy_aisle_south', 'strategy_aisle_mid'] },
      strategy_aisle_east:  { x: 47.6, y: 39.8, room: 'strategy', links: ['hall_north', 'desk_arif'] },
      strategy_aisle_south: { x: 36.2, y: 48.6, room: 'strategy', links: ['strategy_entry', 'desk_ayu'] },
      strategy_aisle_mid:   { x: 34.8, y: 42.2, room: 'strategy', links: ['strategy_entry', 'strategy_aisle_center'] },
      strategy_aisle_center:{ x: 29.8, y: 33.8, room: 'strategy', links: ['strategy_aisle_mid', 'strategy_aisle_north', 'strategy_aisle_west'] },
      strategy_aisle_north: { x: 31.2, y: 27.6, room: 'strategy', links: ['strategy_aisle_center', 'desk_nadia'] },
      strategy_aisle_west:  { x: 22.8, y: 33.2, room: 'strategy', links: ['strategy_aisle_center', 'desk_raka', 'meeting_board'] },
      meeting_board:        { x: 21.2, y: 30.8, room: 'strategy', links: ['strategy_aisle_west'], facing: -1 },
      desk_raka:            { x: 18.6, y: 36.4, room: 'strategy', links: ['strategy_aisle_west'], facing: 1,  seated: true, behindDesk: true },
      desk_ayu:             { x: 31.2, y: 47.6, room: 'strategy', links: ['strategy_aisle_south'], facing: -1, seated: true, behindDesk: false },
      desk_nadia:           { x: 34.1, y: 26.4, room: 'strategy', links: ['strategy_aisle_north'], facing: 1,  seated: true, behindDesk: true },
      desk_arif:            { x: 43.4, y: 36.6, room: 'strategy', links: ['strategy_aisle_east'], facing: -1, seated: true, behindDesk: false },

      soc_door:             { x: 61.8, y: 47.5, room: 'soc',      links: ['hall_soc', 'soc_inside'] },
      soc_inside:           { x: 67.2, y: 39.2, room: 'soc',      links: ['soc_door', 'desk_fajar', 'soc_right_walk'] },
      soc_right_walk:       { x: 73.2, y: 37.6, room: 'soc',      links: ['soc_inside', 'desk_dimas'] },
      desk_fajar:           { x: 64.0, y: 35.0, room: 'soc',      links: ['soc_inside'], facing: -1, seated: true, behindDesk: false },
      desk_dimas:           { x: 76.2, y: 34.4, room: 'soc',      links: ['soc_right_walk'], facing: 1, seated: true, behindDesk: true },

      creative_entry:       { x: 46.8, y: 67.2, room: 'creative', links: ['hall_creative', 'creative_aisle_back_1', 'creative_aisle_front_1'] },
      creative_aisle_back_1:{ x: 35.0, y: 69.8, room: 'creative', links: ['creative_entry', 'creative_aisle_back_2', 'desk_salsa'] },
      creative_aisle_back_2:{ x: 25.8, y: 75.5, room: 'creative', links: ['creative_aisle_back_1', 'desk_kirana'] },
      creative_aisle_front_1:{ x: 44.8, y: 76.0, room: 'creative', links: ['creative_entry', 'desk_tiara', 'creative_aisle_front_2'] },
      creative_aisle_front_2:{ x: 37.4, y: 83.4, room: 'creative', links: ['creative_aisle_front_1', 'desk_bima'] },
      desk_salsa:           { x: 29.8, y: 68.5, room: 'creative', links: ['creative_aisle_back_1'], facing: -1, seated: true, behindDesk: false },
      desk_kirana:          { x: 21.8, y: 74.2, room: 'creative', links: ['creative_aisle_back_2'], facing: -1, seated: true, behindDesk: false },
      desk_tiara:           { x: 41.2, y: 76.8, room: 'creative', links: ['creative_aisle_front_1'], facing: -1, seated: true, behindDesk: false },
      desk_bima:            { x: 33.8, y: 82.8, room: 'creative', links: ['creative_aisle_front_2'], facing: -1, seated: true, behindDesk: false },

      espresso_1:           { x: 60.4, y: 62.6, room: 'lounge',   links: ['hall_lounge', 'espresso_2', 'lounge_west_1'], facing: 1, isCoffeeSpot: true },
      espresso_2:           { x: 65.2, y: 59.6, room: 'lounge',   links: ['espresso_1'], facing: 1, isCoffeeSpot: true },
      lounge_west_1:        { x: 57.8, y: 76.0, room: 'lounge',   links: ['hall_lounge', 'espresso_1', 'lounge_west_2'], facing: 1 },
      lounge_west_2:        { x: 62.2, y: 83.2, room: 'lounge',   links: ['lounge_west_1', 'lounge_deck_south', 'lounge_rug_west'], facing: 1 },
      lounge_deck_south:    { x: 66.8, y: 87.0, room: 'lounge',   links: ['lounge_west_2', 'lounge_rug_south', 'cat_cushion'], facing: 1 },
      lounge_rug_west:      { x: 70.6, y: 78.6, room: 'lounge',   links: ['lounge_west_2', 'lounge_north_sofa', 'lounge_rug_south'], facing: 1 },
      lounge_north_sofa:    { x: 76.0, y: 70.2, room: 'lounge',   links: ['lounge_rug_west', 'sofa_left'], facing: 1 },
      lounge_rug_south:     { x: 77.2, y: 87.2, room: 'lounge',   links: ['lounge_deck_south', 'lounge_rug_west', 'sofa_front_walk'], facing: -1 },
      sofa_front_walk:      { x: 80.6, y: 82.6, room: 'lounge',   links: ['lounge_rug_south', 'sofa_front', 'sofa_mid'], facing: -1 },
      sofa_left:            { x: 79.4, y: 71.8, room: 'lounge',   links: ['lounge_north_sofa'], facing: -1, seated: true, onSofa: true },
      sofa_mid:             { x: 83.2, y: 74.8, room: 'lounge',   links: ['sofa_front_walk'], facing: -1, seated: true, onSofa: true },
      sofa_front:           { x: 83.8, y: 80.2, room: 'lounge',   links: ['sofa_front_walk'], facing: -1, seated: true, onSofa: true },
      cat_cushion:          { x: 71.6, y: 88.6, room: 'lounge',   links: ['lounge_deck_south'] }
    },
    exclusiveLoungeSpots: [
      'sofa_left', 'sofa_mid', 'sofa_front', 'espresso_1', 'espresso_2',
      'lounge_west_1', 'lounge_west_2', 'lounge_deck_south', 'lounge_rug_west',
      'lounge_rug_south', 'hall_lounge', 'hall_soc'
    ],
    initialSpots: [
      'espresso_1', 'sofa_left', 'hall_lounge', 'sofa_mid', 'lounge_rug_west',
      'sofa_front', 'espresso_2', 'lounge_west_2', 'lounge_deck_south', 'hall_soc'
    ],
    catTargets: ['cat_cushion', 'lounge_deck_south', 'lounge_west_2', 'hall_lounge', 'hall_center']
  }
};

export const MODULAR_PROP_CATALOG = [
  { kind: 'lantern', label: 'Lentera Masjid', glyph: '🏮', bg: 'rgba(245, 158, 11, 0.22)', border: '#F59E0B' },
  { kind: 'palm',    label: 'Tanaman Tropis', glyph: '🌴', bg: 'rgba(45, 106, 84, 0.24)',  border: '#34D399' },
  { kind: 'coffee',  label: 'Kopi & Camilan', glyph: '☕', bg: 'rgba(180, 105, 58, 0.24)', border: '#D97706' },
  { kind: 'trophy',  label: 'Piala Milestone',glyph: '🏆', bg: 'rgba(234, 179, 8, 0.22)',  border: '#FACC15' },
  { kind: 'server',  label: 'Node Cyber SOC', glyph: '🛡️', bg: 'rgba(16, 24, 32, 0.85)',   border: '#28C78E' },
  { kind: 'note',    label: 'Label Custom',   glyph: '📌', bg: 'rgba(15, 23, 42, 0.85)',   border: '#38BDF8' }
];

const WORK_HOLO_MAP = {
  raka:   { glyph: 'TREND', label: 'Riset tren pengetahuan', color: '#8FA368' },
  nadia:  { glyph: 'PLAN',  label: 'Orkestrasi 7 divisi', color: '#D4683E' },
  tiara:  { glyph: '9:16',  label: 'Render Opuscar 9:16', color: '#E07A52' },
  bima:   { glyph: '7 PNG', label: 'Konten 3 brand', color: '#C4552D' },
  kirana: { glyph: '{ }',   label: 'Build Micro-SaaS', color: '#4B8BB2' },
  salsa:  { glyph: 'QC',    label: 'Audit kualitas desain', color: '#C9953B' },
  fajar:  { glyph: 'SOC',   label: 'Blue Team & OWASP', color: '#28C78E' },
  dimas:  { glyph: 'DIFF',  label: 'AppSec code review', color: '#38B89A' },
  ayu:    { glyph: 'Rp59k', label: 'Funnel Lynk.id', color: '#D27750' },
  arif:   { glyph: 'DEAL',  label: 'Outreach klien UMKM', color: '#4B8A6E' }
};

const AGENTIC_SCENARIOS = [
  { from: 'fajar', to: 'tiara', fromLine: 'Tiara! Ada pola CVE baru — cocok buat animasi!', toLine: 'Siap Fajar! Kupasang di storyboard 9:16.', packetLabel: 'CVE Brief', color: '#28C78E' },
  { from: 'raka', to: 'nadia', fromLine: 'Nadia, sumber primer riset baru sudah terverifikasi.', toLine: 'Oke Raka! Aku skor & teruskan ke Tiara.', packetLabel: 'Research KB', color: '#C4552D' },
  { from: 'tiara', to: 'bima', fromLine: 'Bima, render 9:16 lulus QC Salsa (-14 LUFS).', toLine: 'Mantap Tiara! Siap racik caption & jadwal.', packetLabel: 'MP4 Master', color: '#D4683E' },
  { from: 'kirana', to: 'salsa', fromLine: 'Salsa, update Header Checker siap dites QA.', toLine: 'Oke Kirana! Aku cek seluruh edge-case sekarang.', packetLabel: 'MVP Build', color: '#3B6E8C' }
];

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export class OfficeLiveEngine {
  constructor() {
    this.themeId = 'pixel-villa';
    this.mountEl = null;
    this.cameraEl = null;
    this.stageEl = null;
    this.fxLayerEl = null;
    this.actors = new Map();
    this.reservedNodes = new Map();
    this.mochi = null;

    // Smooth Pan & Zoom state (like KantorLokal "- 100% +")
    this.zoom = 1.0;
    this.panX = 0; // percent
    this.panY = 0; // percent
    this.panning = false;
    this.panMoved = false;
    this.panStart = { x: 0, y: 0, panX: 0, panY: 0 };

    // Custom layout & Edit mode
    this.editMode = false;
    this.customProps = [];
    this.onLayoutChange = null;

    this.rafId = null;
    this.lastTs = 0;
    this.autonomousMode = false;
    this.scenarioCooldown = 5.5;
    this.scenarioIdx = 0;
    this.roomFilter = 'all';
    this.selectedEmployeeId = 'nadia';
    this.compact = false;
    this.initialized = false;
    this.onAutonomousEvent = null;
  }

  getTheme() {
    return OFFICE_THEMES[this.themeId] || OFFICE_THEMES['pixel-villa'];
  }

  getWaypoints() {
    return this.getTheme().waypoints;
  }

  _findNearestNode(x, y, allowSeats = true) {
    const wps = this.getWaypoints();
    let best = Object.keys(wps)[0];
    let bestD = Infinity;
    for (const [id, n] of Object.entries(wps)) {
      if (id === 'cat_cushion') continue;
      if (!allowSeats && (n.seated || id.startsWith('desk_'))) continue;
      const d = (n.x - x) ** 2 + (n.y - y) ** 2;
      if (d < bestD) { bestD = d; best = id; }
    }
    return best;
  }

  _findPath(startNode, endNode) {
    const wps = this.getWaypoints();
    if (!wps[endNode]) return [];
    if (!wps[startNode] || startNode === endNode) return [{ id: endNode, ...wps[endNode] }];
    const queue = [[startNode]];
    const visited = new Set([startNode]);
    while (queue.length) {
      const path = queue.shift();
      const last = path[path.length - 1];
      for (const next of wps[last]?.links || []) {
        if (next === endNode) {
          return [...path.slice(1), next].map((id) => ({ id, ...wps[id] }));
        }
        if (!visited.has(next)) {
          visited.add(next);
          queue.push([...path, next]);
        }
      }
    }
    return [{ id: endNode, ...wps[endNode] }];
  }

  _releaseReservation(empId) {
    for (const [nodeId, owner] of this.reservedNodes.entries()) {
      if (owner === empId) this.reservedNodes.delete(nodeId);
    }
  }

  _isNodeFree(nodeId, empId) {
    const owner = this.reservedNodes.get(nodeId);
    return !owner || owner === empId;
  }

  _reserveNode(empId, nodeId) {
    this._releaseReservation(empId);
    if (nodeId) this.reservedNodes.set(nodeId, empId);
  }

  _pickFreeLoungeSpot(empId, excludeNode = null) {
    const spots = this.getTheme().exclusiveLoungeSpots;
    const free = spots.filter((id) => id !== excludeNode && this._isNodeFree(id, empId));
    if (!free.length) return excludeNode || spots[0];
    return free[Math.floor(Math.random() * free.length)];
  }

  setLayoutConfig(layout) {
    if (!layout) return;
    if (Array.isArray(layout.customProps)) this.customProps = layout.customProps;
    if (layout.activeTheme && OFFICE_THEMES[layout.activeTheme] && layout.activeTheme !== this.themeId) {
      this.setTheme(layout.activeTheme, false);
    }
  }

  setTheme(nextThemeId, persist = true) {
    if (!OFFICE_THEMES[nextThemeId]) return;
    this.themeId = nextThemeId;
    this.reservedNodes.clear();
    const theme = this.getTheme();
    const wps = theme.waypoints;

    // Relocate all actors cleanly to their exact equivalent spot in the new theme (0 duplicates!)
    let idx = 0;
    for (const actor of this.actors.values()) {
      const isWorking = actor.serverWorking || actor.activity === 'auto_work' || actor.activity === 'hook_work';
      const targetId = isWorking ? `desk_${actor.id}` : theme.initialSpots[idx % theme.initialSpots.length];
      const pt = wps[targetId] || Object.values(wps)[0];
      this._reserveNode(actor.id, targetId);
      actor.x = pt.x;
      actor.y = pt.y;
      actor.currentNode = targetId;
      actor.targetNode = targetId;
      actor.path = [];
      actor.facing = pt.facing || 1;
      actor.activity = isWorking ? (actor.serverWorking ? 'hook_work' : 'auto_work') : pt.isCoffeeSpot ? 'coffee' : pt.isMasjid ? 'masjid' : 'lounge';
      actor.currentSpriteMode = null;
      idx++;
    }
    if (this.mochi && wps.cat_cushion) {
      this.mochi.x = wps.cat_cushion.x;
      this.mochi.y = wps.cat_cushion.y;
      this.mochi.currentNode = 'cat_cushion';
      this.mochi.path = [];
      this.mochi.activity = 'napping';
    }
    this.zoom = 1.0;
    this.panX = 0;
    this.panY = 0;
    if (persist && this.onLayoutChange) {
      this.onLayoutChange({ activeTheme: this.themeId, customProps: this.customProps });
    }
  }

  setZoom(nextZoom) {
    this.zoom = Math.max(1.0, Math.min(2.2, Number(nextZoom) || 1.0));
    if (this.zoom <= 1.01) {
      this.zoom = 1.0;
      this.panX = 0;
      this.panY = 0;
    } else {
      const maxPan = ((this.zoom - 1) / (2 * this.zoom)) * 100;
      this.panX = Math.max(-maxPan, Math.min(maxPan, this.panX));
      this.panY = Math.max(-maxPan, Math.min(maxPan, this.panY));
    }
    this._applyCameraTransform();
    return Math.round(this.zoom * 100);
  }

  _applyCameraTransform() {
    if (!this.cameraEl) return;
    this.cameraEl.style.transform = `scale(${this.zoom.toFixed(3)}) translate(${this.panX.toFixed(2)}%, ${this.panY.toFixed(2)}%)`;
    const zLabel = this.mountEl?.querySelector('[data-zoom-label]');
    if (zLabel) zLabel.textContent = `${Math.round(this.zoom * 100)}%`;
  }

  initActors(employees, serverStates, studioCat) {
    if (this.initialized) {
      this.syncServerStates(serverStates);
      return;
    }
    this.initialized = true;
    this.reservedNodes.clear();
    const theme = this.getTheme();
    const wps = theme.waypoints;

    employees.forEach((emp, idx) => {
      const serverSt = serverStates[emp.id] || { status: 'idle' };
      const isWorkingNow = serverSt.status === 'working';
      const startNodeId = isWorkingNow ? `desk_${emp.id}` : theme.initialSpots[idx % theme.initialSpots.length];
      const startPt = wps[startNodeId] || Object.values(wps)[0];
      this._reserveNode(emp.id, startNodeId);

      const initialAct = isWorkingNow ? 'hook_work' : startPt.isCoffeeSpot ? 'coffee' : startPt.isMasjid ? 'masjid' : 'lounge';

      this.actors.set(emp.id, {
        emp,
        id: emp.id,
        x: startPt.x,
        y: startPt.y,
        currentNode: startNodeId,
        targetNode: startNodeId,
        facing: startPt.facing || 1,
        path: [],
        baseSpeed: 5.4 + (idx % 3) * 0.35,
        curSpeed: 0,
        walkPhase: idx * 1.1,
        idlePhase: idx * 0.85,
        activity: initialAct,
        nextActivity: null,
        serverWorking: isWorkingNow,
        liveJob: null,
        attentionState: null,
        attentionJob: null,
        taskLabel: isWorkingNow ? (serverSt.taskLabel || emp.defaultWorkTask) : '',
        bubbleText: '',
        bubbleTimer: 0,
        stateTimer: 10 + ((idx * 3.1) % 14),
        el: null
      });
    });

    const startCat = wps.cat_cushion || { x: 30.2, y: 65.4 };
    this.mochi = {
      cat: studioCat,
      x: startCat.x,
      y: startCat.y,
      currentNode: 'cat_cushion',
      facing: -1,
      path: [],
      speed: 4.8,
      walkPhase: 0,
      idlePhase: 0,
      activity: 'napping',
      stateTimer: 8.0,
      bubbleText: 'Mrrr... Zzz',
      bubbleTimer: 4.0,
      el: null
    };
  }

  _routeActor(actor, requestedNodeId, arrivalActivity, taskLabel = null, { urgent = false } = {}) {
    const wps = this.getWaypoints();
    let targetNodeId = requestedNodeId;
    if (!wps[targetNodeId]) targetNodeId = this._pickFreeLoungeSpot(actor.id, actor.currentNode);
    if (!targetNodeId.startsWith('desk_') && !this._isNodeFree(targetNodeId, actor.id)) {
      targetNodeId = this._pickFreeLoungeSpot(actor.id, actor.currentNode);
      const pt = wps[targetNodeId];
      arrivalActivity = pt?.isCoffeeSpot ? 'coffee' : pt?.isMasjid ? 'masjid' : 'lounge';
    }

    this._reserveNode(actor.id, targetNodeId);
    const startId = wps[actor.currentNode] ? actor.currentNode : this._findNearestNode(actor.x, actor.y, false);
    actor.path = this._findPath(startId, targetNodeId);
    actor.targetNode = targetNodeId;
    actor.targetSpeed = urgent ? 8.2 : actor.baseSpeed;
    actor.activity = 'walking';
    actor.nextActivity = arrivalActivity;
    if (taskLabel !== null) actor.taskLabel = taskLabel;
  }

  syncServerStates(serverStates) {
    if (!serverStates) return;
    const wps = this.getWaypoints();
    for (const [empId, st] of Object.entries(serverStates)) {
      const actor = this.actors.get(empId);
      if (!actor) continue;
      const nowWorking = st.status === 'working';
      const wasWorking = actor.serverWorking;
      actor.serverWorking = nowWorking;

      if (nowWorking) {
        actor.taskLabel = st.taskLabel || actor.emp.defaultWorkTask;
        const deskId = `desk_${empId}`;
        if (!wasWorking || (actor.activity !== 'hook_work' && actor.targetNode !== deskId)) {
          this._routeActor(actor, deskId, 'hook_work', actor.taskLabel, { urgent: true });
          let activeBubbles = 0;
          for (const other of this.actors.values()) if (other.bubbleTimer > 0) activeBubbles++;
          if (activeBubbles < 2) {
            actor.bubbleText = `Aku lagi mengerjakan: ${actor.taskLabel.slice(0, 26)}`;
            actor.bubbleTimer = 3.2;
          }
        }
      } else if (wasWorking && !nowWorking && !actor.liveJob) {
        const spot = this._pickFreeLoungeSpot(empId);
        const pt = wps[spot];
        this._routeActor(actor, spot, pt?.isCoffeeSpot ? 'coffee' : pt?.isMasjid ? 'masjid' : 'lounge', '');
        actor.bubbleText = 'Tugas beres! Istirahat sebentar.';
        actor.bubbleTimer = 3.2;
      }
    }
  }

  syncBackendJobs(jobSummary) {
    if (!jobSummary) return;
    const wps = this.getWaypoints();
    const activeByEmp = new Map();
    const attentionByEmp = new Map();

    for (const j of jobSummary.activeJobs || []) activeByEmp.set(j.employee_id, j);
    for (const j of jobSummary.waitingApproval || []) {
      if (!attentionByEmp.has(j.employee_id)) attentionByEmp.set(j.employee_id, { kind: 'approval', job: j });
    }
    for (const j of (jobSummary.recentJobs || []).slice(0, 12)) {
      if (j.status === 'FAILED' && !attentionByEmp.has(j.employee_id)) {
        attentionByEmp.set(j.employee_id, { kind: 'failed', job: j });
      }
    }

    for (const actor of this.actors.values()) {
      const liveJob = activeByEmp.get(actor.id) || null;
      const att = attentionByEmp.get(actor.id) || null;
      const hadJob = Boolean(actor.liveJob);
      actor.liveJob = liveJob;
      actor.attentionState = att ? att.kind : null;
      actor.attentionJob = att ? att.job : null;

      if (liveJob) {
        actor.serverWorking = true;
        actor.taskLabel = `${liveJob.stage || liveJob.job_type}`;
        const deskId = `desk_${actor.id}`;
        if (!hadJob || (actor.activity !== 'hook_work' && actor.targetNode !== deskId)) {
          this._routeActor(actor, deskId, 'hook_work', actor.taskLabel, { urgent: true });
          actor.bubbleText = `Aku lagi mengerjakan: ${actor.taskLabel.slice(0, 24)}`;
          actor.bubbleTimer = 3.6;
        }
      } else if (hadJob && !liveJob) {
        actor.serverWorking = false;
        const spot = this._pickFreeLoungeSpot(actor.id);
        const pt = wps[spot];
        this._routeActor(actor, spot, pt?.isCoffeeSpot ? 'coffee' : pt?.isMasjid ? 'masjid' : 'lounge', '');
      }
    }
  }

  playRealHandoff(handoff) {
    if (!handoff) return;
    const fromActor = this.actors.get(handoff.from_employee);
    const toActor = this.actors.get(handoff.to_employee);
    if (!fromActor || !toActor) return;
    this._spawnHandoffPacket(fromActor, toActor, handoff.packet_label || 'Handoff', '#28C78E');
    fromActor.bubbleText = `Kirim ${handoff.packet_label || 'Brief'} → ${toActor.emp.name}`;
    fromActor.bubbleTimer = 3.4;
    toActor.bubbleText = `Diterima! (${handoff.packet_label || 'Task'})`;
    toActor.bubbleTimer = 3.6;
  }

  setAutonomousMode(enabled) {
    this.autonomousMode = Boolean(enabled);
    const wps = this.getWaypoints();
    if (!this.autonomousMode) {
      for (const actor of this.actors.values()) {
        if (!actor.serverWorking && !actor.liveJob) {
          const spot = this._pickFreeLoungeSpot(actor.id);
          const pt = wps[spot];
          this._routeActor(actor, spot, pt?.isCoffeeSpot ? 'coffee' : pt?.isMasjid ? 'masjid' : 'lounge', '');
        }
      }
    } else {
      this.scenarioCooldown = 2.0;
      for (const id of ['tiara', 'fajar', 'kirana', 'ayu']) {
        const a = this.actors.get(id);
        if (a && !a.serverWorking) {
          this._routeActor(a, `desk_${id}`, 'auto_work', WORK_HOLO_MAP[id]?.label);
        }
      }
    }
  }

  commandEmployee(empId, destType) {
    const actor = this.actors.get(empId);
    if (!actor) return;
    if (destType === 'desk') {
      this._routeActor(actor, `desk_${empId}`, 'auto_work', WORK_HOLO_MAP[empId]?.label || actor.emp.defaultWorkTask);
      actor.bubbleText = `Aku lagi mengerjakan: ${(WORK_HOLO_MAP[empId]?.label || 'Tugas').slice(0, 22)}`;
      actor.bubbleTimer = 3.0;
    } else if (destType === 'coffee') {
      const coffeeNode = this._isNodeFree('espresso_1', empId) ? 'espresso_1' : 'espresso_2';
      this._routeActor(actor, coffeeNode, 'coffee', '');
      actor.bubbleText = 'Ambil kopi dulu sebentar~';
      actor.bubbleTimer = 3.0;
    } else if (destType === 'masjid') {
      const wps = this.getWaypoints();
      const target = wps.masjid_sajadah_1
        ? (this._isNodeFree('masjid_sajadah_1', empId) ? 'masjid_sajadah_1' : this._isNodeFree('masjid_sajadah_2', empId) ? 'masjid_sajadah_2' : 'masjid_wudhu')
        : this._pickFreeLoungeSpot(empId);
      this._routeActor(actor, target, 'masjid', '');
      actor.bubbleText = 'Sholat & dzikir sebentar di Masjid~';
      actor.bubbleTimer = 3.4;
    } else if (destType === 'whiteboard') {
      this._routeActor(actor, 'meeting_board', 'whiteboard', 'Brainstorming');
      actor.bubbleText = 'Cek papan strategi...';
      actor.bubbleTimer = 3.2;
    } else if (destType === 'handoff') {
      const sc = AGENTIC_SCENARIOS.find((s) => s.from === empId) || AGENTIC_SCENARIOS[0];
      this._triggerHandoffScenario(sc);
    }
  }

  walkSelectedToPoint(xPct, yPct) {
    if (this.panMoved || this.editMode) return;
    const actor = this.actors.get(this.selectedEmployeeId);
    if (!actor || actor.serverWorking) return;
    const wps = this.getWaypoints();
    const nearest = this._findNearestNode(xPct, yPct, true);
    const pt = wps[nearest];
    const arrival = nearest.startsWith('desk_')
      ? 'auto_work'
      : pt?.isCoffeeSpot
      ? 'coffee'
      : pt?.isMasjid
      ? 'masjid'
      : nearest === 'meeting_board'
      ? 'whiteboard'
      : 'lounge';
    this._routeActor(actor, nearest, arrival);
  }

  petCat() {
    if (!this.mochi) return;
    const theme = this.getTheme();
    const next = theme.catTargets[Math.floor(Math.random() * theme.catTargets.length)];
    const start = theme.waypoints[this.mochi.currentNode] ? this.mochi.currentNode : 'cat_cushion';
    this.mochi.path = this._findPath(start, next);
    this.mochi.activity = 'walking';
    this.mochi.bubbleText = 'Mrrr~ patroli villa!';
    this.mochi.bubbleTimer = 3.4;
  }

  // === Modular Prop Edit Mode (Drag & Drop Props persisted to office-layout.json!) ===
  addCustomProp(kind, customLabel = null) {
    const def = MODULAR_PROP_CATALOG.find((p) => p.kind === kind) || MODULAR_PROP_CATALOG[0];
    const prop = {
      id: `prop-${Date.now()}-${Math.floor(Math.random() * 999)}`,
      theme: this.themeId,
      kind: def.kind,
      label: customLabel || def.label,
      x: 46 + (Math.random() * 14 - 7),
      y: 50 + (Math.random() * 14 - 7)
    };
    this.customProps.push(prop);
    this._renderCustomProps();
    if (this.onLayoutChange) this.onLayoutChange({ activeTheme: this.themeId, customProps: this.customProps });
    return prop;
  }

  removeCustomProp(propId) {
    this.customProps = this.customProps.filter((p) => p.id !== propId);
    this._renderCustomProps();
    if (this.onLayoutChange) this.onLayoutChange({ activeTheme: this.themeId, customProps: this.customProps });
  }

  setEditMode(enabled) {
    this.editMode = Boolean(enabled);
    if (this.mountEl) this.mountEl.classList.toggle('is-edit-mode', this.editMode);
    this._renderCustomProps();
  }

  _renderCustomProps() {
    const layer = this.mountEl?.querySelector('[data-props-layer]');
    if (!layer) return;
    layer.innerHTML = '';
    const activeProps = this.customProps.filter((p) => !p.theme || p.theme === this.themeId);
    for (const p of activeProps) {
      const def = MODULAR_PROP_CATALOG.find((d) => d.kind === p.kind) || MODULAR_PROP_CATALOG[0];
      const el = document.createElement('div');
      el.className = `custom-office-prop ${this.editMode ? 'editable' : ''}`;
      el.dataset.propId = p.id;
      el.style.left = `${p.x.toFixed(2)}%`;
      el.style.top = `${p.y.toFixed(2)}%`;
      el.style.zIndex = String(Math.round(p.y * 10) + 2);
      el.style.setProperty('--prop-bg', def.bg);
      el.style.setProperty('--prop-border', def.border);
      el.innerHTML = `
        <span class="prop-glyph">${def.glyph}</span>
        <span class="prop-label">${escapeHtml(p.label)}</span>
        ${this.editMode ? `<button type="button" class="prop-del-btn" data-remove-prop="${p.id}" title="Hapus">×</button>` : ''}
      `;
      if (this.editMode) {
        el.onpointerdown = (ev) => {
          if (ev.target.closest('[data-remove-prop]')) return;
          ev.stopPropagation();
          const rect = this.cameraEl.getBoundingClientRect();
          const onMove = (mv) => {
            p.x = Math.max(4, Math.min(96, ((mv.clientX - rect.left) / rect.width) * 100));
            p.y = Math.max(6, Math.min(94, ((mv.clientY - rect.top) / rect.height) * 100));
            el.style.left = `${p.x.toFixed(2)}%`;
            el.style.top = `${p.y.toFixed(2)}%`;
            el.style.zIndex = String(Math.round(p.y * 10) + 2);
          };
          const onUp = () => {
            window.removeEventListener('pointermove', onMove);
            window.removeEventListener('pointerup', onUp);
            if (this.onLayoutChange) this.onLayoutChange({ activeTheme: this.themeId, customProps: this.customProps });
          };
          window.addEventListener('pointermove', onMove);
          window.addEventListener('pointerup', onUp);
        };
      }
      layer.appendChild(el);
    }
  }

  _triggerHandoffScenario(sc) {
    const sender = this.actors.get(sc.from);
    const receiver = this.actors.get(sc.to);
    const wps = this.getWaypoints();
    if (!sender || !receiver || sender.serverWorking || receiver.serverWorking) return;
    const recvDesk = `desk_${receiver.id}`;
    if (receiver.currentNode !== recvDesk) {
      this._routeActor(receiver, recvDesk, 'auto_work', WORK_HOLO_MAP[receiver.id]?.label);
    }
    const adjacentNode = wps[recvDesk]?.links?.[0] || Object.keys(wps)[0];
    this._routeActor(sender, adjacentNode, 'handoff_deliver', `Demo → ${receiver.emp.name}`);
    sender.handoffMeta = { scenario: sc, receiverId: receiver.id };
    sender.bubbleText = `Bawa ${sc.packetLabel} ke ${receiver.emp.name}...`;
    sender.bubbleTimer = 3.0;
  }

  _spawnHandoffPacket(fromActor, toActor, label, color) {
    if (!this.fxLayerEl) return;
    const pkt = document.createElement('div');
    pkt.className = 'handoff-packet';
    pkt.style.left = `${fromActor.x}%`;
    pkt.style.top = `${fromActor.y - 4}%`;
    pkt.style.setProperty('--pkt-color', color || '#C4552D');
    pkt.textContent = label;
    this.fxLayerEl.appendChild(pkt);
    requestAnimationFrame(() => {
      pkt.style.left = `${toActor.x}%`;
      pkt.style.top = `${toActor.y - 5}%`;
      pkt.classList.add('arriving');
    });
    setTimeout(() => pkt.remove(), 1450);
  }

  getActiveDeskCount() {
    let n = 0;
    for (const a of this.actors.values()) {
      if (a.serverWorking || a.activity === 'auto_work' || a.activity === 'hook_work') n++;
    }
    return n;
  }

  getStatusCounts() {
    let working = 0, waiting = 0, chill = 0;
    for (const a of this.actors.values()) {
      if (a.serverWorking || a.activity === 'auto_work' || a.activity === 'hook_work') working++;
      else if (a.attentionState === 'approval' || a.attentionState === 'failed') waiting++;
      else chill++;
    }
    return { working, waiting, chill };
  }

  mount(stageContainer, { compact = false, roomFilter = 'all', selectedEmployeeId = 'nadia' } = {}) {
    this.mountEl = stageContainer;
    this.compact = compact;
    this.roomFilter = roomFilter;
    this.selectedEmployeeId = selectedEmployeeId;

    const cameraEl = stageContainer.querySelector('[data-office-camera]');
    const actorsLayer = stageContainer.querySelector('[data-actors-layer]');
    const fxLayer = stageContainer.querySelector('[data-fx-layer]');
    if (!actorsLayer || !cameraEl) return;

    this.cameraEl = cameraEl;
    this.stageEl = actorsLayer;
    this.fxLayerEl = fxLayer;
    actorsLayer.innerHTML = '';

    const theme = this.getTheme();
    const isVilla = this.themeId === 'pixel-villa';
    stageContainer.classList.toggle('theme-pixel-villa', isVilla);
    stageContainer.classList.toggle('is-edit-mode', this.editMode);

    // Bind smooth Pan & Wheel Zoom directly on viewport!
    const viewport = stageContainer.querySelector('[data-office-viewport]');
    if (viewport && !compact) {
      viewport.onwheel = (ev) => {
        ev.preventDefault();
        const delta = ev.deltaY < 0 ? 0.16 : -0.16;
        this.setZoom(this.zoom + delta);
      };
      viewport.onpointerdown = (ev) => {
        if (ev.target.closest('button') || ev.target.closest('.custom-office-prop.editable')) return;
        this.panning = true;
        this.panMoved = false;
        this.panStart = { x: ev.clientX, y: ev.clientY, panX: this.panX, panY: this.panY };
      };
      window.onpointermove = (ev) => {
        if (!this.panning || this.zoom <= 1.01) return;
        const dx = ev.clientX - this.panStart.x;
        const dy = ev.clientY - this.panStart.y;
        if (Math.hypot(dx, dy) > 4) this.panMoved = true;
        const rect = viewport.getBoundingClientRect();
        const maxPan = ((this.zoom - 1) / (2 * this.zoom)) * 100;
        this.panX = Math.max(-maxPan, Math.min(maxPan, this.panStart.panX + (dx / rect.width) * 100));
        this.panY = Math.max(-maxPan, Math.min(maxPan, this.panStart.panY + (dy / rect.height) * 100));
        this._applyCameraTransform();
      };
      window.onpointerup = () => {
        this.panning = false;
        setTimeout(() => { this.panMoved = false; }, 60);
      };
    }

    for (const actor of this.actors.values()) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'living-actor';
      btn.dataset.selectEmployee = actor.id;
      btn.style.setProperty('--actor-accent', actor.emp.accent);
      const standSrc = `${theme.spriteBase}/${actor.id}.png`;
      const fallbackSrc = `${theme.fallbackSpriteBase}/${actor.id}.png`;

      btn.innerHTML = `
        <div class="villa-task-bubble hidden" data-bubble></div>
        <div class="coffee-steam hidden" data-steam>
          <span></span><span></span><span></span>
        </div>
        <div class="actor-floor-ring" data-ring></div>
        <div class="actor-ground-shadow" data-shadow></div>
        <div class="sprite-rig" data-rig>
          <img class="sprite-img sprite-single" src="${standSrc}" onerror="this.onerror=null;this.src='${fallbackSrc}'" alt="${escapeHtml(actor.emp.name)}" draggable="false" />
          <div class="walk-rig hidden" data-walk-rig>
            <img class="walk-part walk-leg-l" src="${standSrc}" onerror="this.onerror=null;this.src='${fallbackSrc}'" alt="" draggable="false" />
            <img class="walk-part walk-leg-r" src="${standSrc}" onerror="this.onerror=null;this.src='${fallbackSrc}'" alt="" draggable="false" />
            <img class="walk-part walk-upper" src="${standSrc}" onerror="this.onerror=null;this.src='${fallbackSrc}'" alt="" draggable="false" />
          </div>
          <span class="sofa-mug hidden" data-sofa-mug aria-hidden="true"></span>
        </div>
        <span class="villa-nameplate" data-nameplate>
          <span class="np-dot" data-np-dot></span>
          <span>${escapeHtml(actor.emp.name)}</span>
        </span>
      `;
      actorsLayer.appendChild(btn);
      actor.el = btn;
      actor.refs = {
        bubble: btn.querySelector('[data-bubble]'),
        steam: btn.querySelector('[data-steam]'),
        rig: btn.querySelector('[data-rig]'),
        img: btn.querySelector('.sprite-single'),
        walkRig: btn.querySelector('[data-walk-rig]'),
        legL: btn.querySelector('.walk-leg-l'),
        legR: btn.querySelector('.walk-leg-r'),
        upper: btn.querySelector('.walk-upper'),
        sofaMug: btn.querySelector('[data-sofa-mug]'),
        shadow: btn.querySelector('[data-shadow]'),
        nameplate: btn.querySelector('[data-nameplate]'),
        npDot: btn.querySelector('[data-np-dot]')
      };
      actor.currentSpriteMode = null;
    }

    if (this.mochi) {
      const catBtn = document.createElement('button');
      catBtn.type = 'button';
      catBtn.className = 'living-actor is-cat';
      catBtn.dataset.petCat = '1';
      const catSrc = `${theme.spriteBase}/mochi-sit.png`;
      const catFallback = `${theme.fallbackSpriteBase}/mochi-sit.png`;
      catBtn.innerHTML = `
        <div class="villa-task-bubble hidden" data-bubble></div>
        <div class="actor-ground-shadow cat-shadow" data-shadow></div>
        <div class="sprite-rig cat-rig" data-rig>
          <img class="sprite-img cat-sprite" src="${catSrc}" onerror="this.onerror=null;this.src='${catFallback}'" alt="Mochi Kucing Studio" draggable="false" />
        </div>
        <span class="villa-nameplate cat-pill">Mochi</span>
      `;
      actorsLayer.appendChild(catBtn);
      this.mochi.el = catBtn;
      this.mochi.currentSpriteMode = null;
      this.mochi.refs = {
        bubble: catBtn.querySelector('[data-bubble]'),
        rig: catBtn.querySelector('[data-rig]'),
        img: catBtn.querySelector('.cat-sprite'),
        shadow: catBtn.querySelector('[data-shadow]')
      };
    }

    this._renderCustomProps();
    this._applyCameraTransform();
    this._renderFrameToDom();
    this.start();
  }

  updateViewPrefs({ roomFilter, selectedEmployeeId }) {
    if (roomFilter !== undefined) this.roomFilter = roomFilter;
    if (selectedEmployeeId !== undefined) this.selectedEmployeeId = selectedEmployeeId;
    this._renderFrameToDom();
  }

  start() {
    if (this.rafId) return;
    this.lastTs = performance.now();
    const tick = (now) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTs) / 1000));
      this.lastTs = now;
      this._stepSimulation(dt);
      this._renderFrameToDom();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  stop() {
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  _stepSimulation(dt) {
    const wps = this.getWaypoints();
    if (this.autonomousMode) {
      this.scenarioCooldown -= dt;
      if (this.scenarioCooldown <= 0) {
        const sc = AGENTIC_SCENARIOS[this.scenarioIdx % AGENTIC_SCENARIOS.length];
        this.scenarioIdx++;
        this._triggerHandoffScenario(sc);
        this.scenarioCooldown = 16 + Math.random() * 8;
      }
    }

    for (const actor of this.actors.values()) {
      actor.idlePhase += dt * 2.2;
      if (actor.bubbleTimer > 0) {
        actor.bubbleTimer = Math.max(0, actor.bubbleTimer - dt);
        if (actor.bubbleTimer === 0) actor.bubbleText = '';
      }

      if (actor.activity === 'walking' && actor.path.length > 0) {
        const nextPt = actor.path[0];
        const dx = nextPt.x - actor.x;
        const dy = nextPt.y - actor.y;
        const dist = Math.hypot(dx, dy);

        if (Math.abs(dx) > 0.6) actor.facing = dx >= 0 ? 1 : -1;
        const isLastLeg = actor.path.length === 1;
        const desiredSpd = isLastLeg && dist < 3.5 ? Math.max(2.2, (dist / 3.5) * (actor.targetSpeed || actor.baseSpeed)) : (actor.targetSpeed || actor.baseSpeed);
        actor.curSpeed += (desiredSpd - actor.curSpeed) * Math.min(1, dt * 7);
        actor.walkPhase += dt * (actor.curSpeed * 1.45);

        const step = actor.curSpeed * dt;
        if (dist <= step) {
          actor.x = nextPt.x;
          actor.y = nextPt.y;
          actor.currentNode = nextPt.id;
          actor.path.shift();

          if (actor.path.length === 0) {
            actor.curSpeed = 0;
            if (nextPt.facing) actor.facing = nextPt.facing;
            if (actor.nextActivity === 'handoff_deliver' && actor.handoffMeta) {
              const { scenario, receiverId } = actor.handoffMeta;
              const recv = this.actors.get(receiverId);
              actor.activity = 'chatting';
              actor.stateTimer = 5.5;
              actor.bubbleText = scenario.fromLine;
              actor.bubbleTimer = 3.2;
              if (recv) {
                actor.facing = recv.x >= actor.x ? 1 : -1;
                this._spawnHandoffPacket(actor, recv, scenario.packetLabel, scenario.color);
                setTimeout(() => {
                  if (recv) {
                    recv.bubbleText = scenario.toLine;
                    recv.bubbleTimer = 3.2;
                  }
                }, 1500);
                if (this.onAutonomousEvent) {
                  this.onAutonomousEvent({ from: actor.emp.name, to: recv.emp.name, packet: scenario.packetLabel, line: scenario.fromLine });
                }
              }
              actor.handoffMeta = null;
            } else {
              actor.activity = actor.nextActivity || (actor.serverWorking ? 'hook_work' : 'lounge');
              actor.stateTimer = actor.activity === 'auto_work' ? 16 + Math.random() * 12 : 11 + Math.random() * 12;
              if (actor.activity === 'coffee') {
                actor.bubbleText = actor.emp.idleBubbles[Math.floor(Math.random() * actor.emp.idleBubbles.length)];
                actor.bubbleTimer = 4.0;
              }
            }
          }
        } else {
          actor.x += (dx / dist) * step;
          actor.y += (dy / dist) * step;
        }
      } else if (!actor.serverWorking && !this.autonomousMode) {
        actor.stateTimer -= dt;
        if (actor.stateTimer <= 0) {
          if (Math.random() < 0.30) {
            const nextSpot = this._pickFreeLoungeSpot(actor.id, actor.currentNode);
            const pt = wps[nextSpot];
            this._routeActor(actor, nextSpot, pt?.isCoffeeSpot ? 'coffee' : pt?.isMasjid ? 'masjid' : 'lounge', '');
          } else {
            actor.stateTimer = 11 + Math.random() * 12;
            let activeBubbles = 0;
            for (const other of this.actors.values()) if (other.bubbleTimer > 0) activeBubbles++;
            if (activeBubbles < 2) {
              actor.bubbleText = actor.activity === 'masjid'
                ? 'Tenang banget suasana Masjid Al-Studio...'
                : actor.emp.idleBubbles[Math.floor(Math.random() * actor.emp.idleBubbles.length)];
              actor.bubbleTimer = 3.8;
            }
          }
        }
      } else if (!actor.serverWorking && this.autonomousMode) {
        actor.stateTimer -= dt;
        if (actor.stateTimer <= 0) {
          if (actor.activity === 'auto_work') {
            const spot = this._pickFreeLoungeSpot(actor.id);
            const pt = wps[spot];
            this._routeActor(actor, spot, pt?.isCoffeeSpot ? 'coffee' : pt?.isMasjid ? 'masjid' : 'lounge', '');
          } else if (Math.random() < 0.5) {
            this._routeActor(actor, `desk_${actor.id}`, 'auto_work', WORK_HOLO_MAP[actor.id]?.label);
          } else {
            const spot = this._pickFreeLoungeSpot(actor.id, actor.currentNode);
            const pt = wps[spot];
            this._routeActor(actor, spot, pt?.isCoffeeSpot ? 'coffee' : pt?.isMasjid ? 'masjid' : 'lounge', '');
          }
        }
      }
    }

    if (this.mochi) {
      const m = this.mochi;
      m.idlePhase += dt * 3.0;
      if (m.bubbleTimer > 0) {
        m.bubbleTimer = Math.max(0, m.bubbleTimer - dt);
        if (m.bubbleTimer === 0) m.bubbleText = '';
      }
      if (m.activity === 'walking' && m.path.length > 0) {
        const nextPt = m.path[0];
        const dx = nextPt.x - m.x;
        const dy = nextPt.y - m.y;
        const dist = Math.hypot(dx, dy);
        if (Math.abs(dx) > 0.3) m.facing = dx >= 0 ? 1 : -1;
        m.walkPhase += dt * 11;
        const step = m.speed * dt;
        if (dist <= step) {
          m.x = nextPt.x;
          m.y = nextPt.y;
          m.currentNode = nextPt.id;
          m.path.shift();
          if (m.path.length === 0) {
            m.activity = m.currentNode === 'cat_cushion' ? 'napping' : 'visiting';
            m.stateTimer = 10 + Math.random() * 10;
            m.bubbleText = m.currentNode === 'cat_cushion' ? 'Mrrr... Zzz' : 'Meow~';
            m.bubbleTimer = 3.5;
          }
        } else {
          m.x += (dx / dist) * step;
          m.y += (dy / dist) * step;
        }
      } else {
        m.stateTimer -= dt;
        if (m.stateTimer <= 0) this.petCat();
      }
    }
  }

  _renderFrameToDom() {
    if (!this.stageEl) return;
    const theme = this.getTheme();
    const wps = theme.waypoints;
    const isVilla = this.themeId === 'pixel-villa';

    for (const actor of this.actors.values()) {
      const btn = actor.el;
      if (!btn) continue;
      const r = actor.refs;

      const isWalking = actor.activity === 'walking';
      const isWorking = actor.serverWorking || actor.activity === 'auto_work' || actor.activity === 'hook_work';
      const curNodeObj = wps[actor.currentNode];
      const isOnSofa = !isWalking && Boolean(curNodeObj?.onSofa);
      const isSeatedPose = !isWalking && (isWorking || Boolean(curNodeObj?.seated));
      const isBehindDesk = isSeatedPose && Boolean(curNodeObj?.behindDesk);
      const isCoffee = !isWalking && (actor.activity === 'coffee' || isOnSofa);
      const curRoom = wps[this._findNearestNode(actor.x, actor.y, true)]?.room || 'all';
      const dimmed = !this.compact && this.roomFilter !== 'all' && curRoom !== 'all' && curRoom !== this.roomFilter;
      const selected = !this.compact && this.selectedEmployeeId === actor.id;

      const depthScale = isVilla ? (0.90 + (actor.y / 100) * 0.16) : (0.84 + (actor.y / 100) * 0.24);

      if (r.walkRig && r.img) {
        r.walkRig.classList.toggle('hidden', !isWalking);
        r.img.classList.toggle('hidden', isWalking);
      }
      if (r.sofaMug) {
        r.sofaMug.classList.toggle('hidden', !isOnSofa || isVilla);
      }

      const desiredSpriteMode = isSeatedPose && !isVilla ? 'sit' : 'stand';
      if (actor.currentSpriteMode !== desiredSpriteMode && r.img) {
        actor.currentSpriteMode = desiredSpriteMode;
        const suffix = desiredSpriteMode === 'sit' ? '-sit.png' : '.png';
        const src = `${theme.spriteBase}/${actor.id}${suffix}`;
        const fb = `${theme.fallbackSpriteBase}/${actor.id}${suffix}`;
        r.img.onerror = () => { r.img.onerror = null; r.img.src = fb; };
        r.img.src = src;
      }

      btn.style.left = `${actor.x.toFixed(2)}%`;
      btn.style.top = `${actor.y.toFixed(2)}%`;
      btn.style.zIndex = String(selected ? 950 : Math.round(actor.y * 10));

      btn.classList.toggle('is-walking', isWalking);
      btn.classList.toggle('is-seated', isSeatedPose);
      btn.classList.toggle('on-sofa', isOnSofa);
      btn.classList.toggle('behind-desk', isBehindDesk);
      btn.classList.toggle('is-working', isWorking);
      btn.classList.toggle('is-hook-live', actor.serverWorking);
      btn.classList.toggle('is-coffee', isCoffee);
      btn.classList.toggle('dimmed', dimmed);
      btn.classList.toggle('selected', selected);

      const flipX = -actor.facing;
      let ty = 0, rot = 0, sy = 1, shadowScale = depthScale;

      if (isWalking) {
        const stride = Math.sin(actor.walkPhase);
        const bob = Math.abs(Math.cos(actor.walkPhase));
        ty = -bob * (isVilla ? 1.5 : 1.1);
        rot = actor.facing * 0.8;
        if (r.legL && r.legR && r.upper) {
          const swing = stride * 12;
          r.legL.style.transform = `rotate(${swing.toFixed(1)}deg) translateY(${Math.min(0, stride * 1.4).toFixed(1)}px)`;
          r.legR.style.transform = `rotate(${(-swing).toFixed(1)}deg) translateY(${Math.min(0, -stride * 1.4).toFixed(1)}px)`;
          r.upper.style.transform = `rotate(${(stride * -1.4).toFixed(2)}deg) translateY(${(-bob * 0.8).toFixed(2)}px)`;
        }
        shadowScale = depthScale * (0.94 + bob * 0.08);
      } else if (isOnSofa) {
        const breath = Math.sin(actor.idlePhase * 0.55);
        ty = breath * 0.45;
        rot = isVilla ? breath * 0.5 : -2.2 * flipX;
        sy = 1 + breath * 0.008;
        shadowScale = 0.01;
      } else if (isSeatedPose) {
        const breath = Math.sin(actor.idlePhase * 0.6);
        const isTyping = isWorking && Math.sin(actor.idlePhase * 0.28) > 0.05;
        const typeMicro = isTyping ? Math.sin(actor.idlePhase * 5.8) * 0.35 : 0;
        ty = breath * 0.4 + Math.abs(typeMicro) * 0.28;
        rot = isTyping ? typeMicro * 0.4 : breath * 0.25;
        sy = 1 + breath * 0.008;
        shadowScale = isBehindDesk ? 0.01 : depthScale * 0.78;
      } else {
        const breath = Math.sin(actor.idlePhase * 0.55);
        ty = -breath * 0.45;
        rot = breath * 0.35;
        sy = 1 + breath * 0.007;
      }

      r.rig.style.transform = `translate3d(0, ${ty.toFixed(2)}px, 0) rotate(${rot.toFixed(2)}deg) scale(${(flipX * depthScale).toFixed(3)}, ${(sy * depthScale).toFixed(3)})`;
      r.shadow.style.transform = `translateX(-50%) scale(${shadowScale.toFixed(2)})`;
      r.steam.classList.toggle('hidden', !isCoffee);

      // KantorLokal-style status dot color (green = Lagi kerja, amber = Nunggu kamu, sky = Santai)
      const statusKind = isWorking ? 'working' : (actor.attentionState === 'approval' || actor.attentionState === 'failed') ? 'waiting' : 'chill';
      r.nameplate.dataset.status = statusKind;

      // Crisp dark floating task bubble: always shown on selected/LIVE/approval/dialogue, or hover-reveal when 4+ agents sprint simultaneously!
      let bubbleHtml = '';
      let hoverOnly = false;
      if (actor.bubbleText) {
        bubbleHtml = escapeHtml(actor.bubbleText);
      } else if (isWorking && !isWalking) {
        const taskStr = actor.liveJob ? (actor.liveJob.stage || actor.liveJob.job_type) : (actor.taskLabel || actor.emp.defaultWorkTask);
        bubbleHtml = `<span class="vtb-kicker">Aku lagi mengerjakan:</span><strong>${escapeHtml(taskStr.slice(0, 32))}</strong>`;
        const totalWorking = this.getActiveDeskCount();
        // Keep stage uncluttered during full 10-agent sprints (show selected + Nadia + Fajar + Tiara always; others pop smoothly on hover!)
        if (totalWorking > 3 && !selected && !actor.liveJob && !['nadia', 'fajar', 'tiara'].includes(actor.id)) {
          hoverOnly = true;
        }
      } else if (actor.attentionState === 'approval') {
        bubbleHtml = `<span class="vtb-kicker warn">Nunggu keputusanmu:</span><strong>Review di antrean Butuh Lu</strong>`;
      } else if (actor.attentionState === 'failed') {
        bubbleHtml = `<span class="vtb-kicker err">Perlu dicek:</span><strong>Job gagal • Cek Observability</strong>`;
      }

      if (bubbleHtml && (!this.compact || isWorking || actor.attentionState)) {
        if (r.bubble.innerHTML !== bubbleHtml) r.bubble.innerHTML = bubbleHtml;
        r.bubble.classList.remove('hidden');
        r.bubble.classList.toggle('hover-only', hoverOnly);
      } else {
        r.bubble.classList.add('hidden');
        r.bubble.classList.remove('hover-only');
      }
    }

    if (this.mochi && this.mochi.el) {
      const m = this.mochi;
      const curRoom = wps[this._findNearestNode(m.x, m.y, true)]?.room || 'lounge';
      const dimmed = !this.compact && this.roomFilter !== 'all' && curRoom !== 'all' && curRoom !== this.roomFilter;
      m.el.style.left = `${m.x.toFixed(2)}%`;
      m.el.style.top = `${m.y.toFixed(2)}%`;
      m.el.style.zIndex = String(Math.round(m.y * 10) + 1);
      m.el.classList.toggle('dimmed', dimmed);

      const desiredCatMode = m.activity === 'napping' ? 'nap' : 'walk';
      if (m.currentSpriteMode !== desiredCatMode && m.refs.img) {
        m.currentSpriteMode = desiredCatMode;
        const fname = desiredCatMode === 'nap' ? 'mochi-sit.png' : 'mochi.png';
        const src = `${theme.spriteBase}/${fname}`;
        const fb = `${theme.fallbackSpriteBase}/${fname}`;
        m.refs.img.onerror = () => { m.refs.img.onerror = null; m.refs.img.src = fb; };
        m.refs.img.src = src;
      }
      m.el.classList.toggle('is-napping', m.activity === 'napping');

      const depthS = 0.88 + (m.y / 100) * 0.16;
      let ty = 0, rot = 0, sy = 1;
      if (m.activity === 'walking') {
        ty = -Math.abs(Math.sin(m.walkPhase)) * 2.2;
        rot = Math.sin(m.walkPhase) * 3.2;
      } else if (m.activity === 'napping') {
        sy = 1 + Math.sin(m.idlePhase * 0.85) * 0.025;
        ty = 1;
      }
      m.refs.rig.style.transform = `translate3d(0, ${ty.toFixed(2)}px, 0) rotate(${rot.toFixed(2)}deg) scale(${(-m.facing * depthS).toFixed(3)}, ${(sy * depthS).toFixed(3)})`;
      if (m.bubbleText) {
        m.refs.bubble.textContent = m.bubbleText;
        m.refs.bubble.classList.remove('hidden');
      } else {
        m.refs.bubble.classList.add('hidden');
      }
    }
  }

  getAuditState() {
    const actors = [...this.actors.values()].map((a) => ({
      id: a.id,
      x: Number(a.x.toFixed(2)),
      y: Number(a.y.toFixed(2)),
      activity: a.activity,
      working: a.serverWorking || a.activity === 'auto_work' || a.activity === 'hook_work',
      node: a.currentNode
    }));
    const keys = actors.map((a) => `${a.x},${a.y}`);
    return {
      theme: this.themeId,
      zoom: this.zoom,
      count: actors.length,
      uniqueCoords: new Set(keys).size,
      duplicates: actors.length - new Set(keys).size,
      walkingCount: actors.filter((a) => a.activity === 'walking').length,
      workingCount: actors.filter((a) => a.working).length,
      customPropsCount: this.customProps.length,
      actors
    };
  }

  getActorSnapshot(empId) {
    const a = this.actors.get(empId);
    if (!a) return null;
    const isWorking = a.serverWorking || a.activity === 'auto_work' || a.activity === 'hook_work';
    const labelMap = {
      hook_work: a.liveJob ? `LIVE JOB (${a.liveJob.job_id.slice(0, 10)})` : 'Lagi kerja (AGY Live)',
      auto_work: 'Lagi kerja (Simulasi)',
      walking: 'Berjalan di koridor',
      coffee: 'Santai — Espresso Bar',
      masjid: 'Ibadah — Masjid Al-Studio',
      chatting: 'Diskusi / Handoff',
      whiteboard: 'Meeting & Whiteboard',
      lounge: 'Santai — Lounge & Resort'
    };
    return {
      activity: a.activity,
      isWorking,
      serverWorking: a.serverWorking,
      liveJob: a.liveJob || null,
      attentionState: a.attentionState || null,
      attentionJob: a.attentionJob || null,
      statusText: a.liveJob
        ? `LIVE JOB • ${a.liveJob.status}`
        : a.serverWorking
        ? 'Lagi kerja • AGY Live'
        : a.attentionState === 'failed'
        ? 'PERLU PERHATIAN (FAILED)'
        : a.attentionState === 'approval'
        ? 'NUNGGU KAMU (APPROVAL)'
        : (labelMap[a.activity] || 'Santai'),
      taskLabel: a.taskLabel || a.emp.defaultWorkTask
    };
  }

  triggerNextHandoff() {
    const sc = AGENTIC_SCENARIOS[this.scenarioIdx % AGENTIC_SCENARIOS.length];
    this.scenarioIdx++;
    this._triggerHandoffScenario(sc);
    return sc;
  }
}

export const officeEngine = new OfficeLiveEngine();
if (typeof window !== 'undefined') window.__officeEngine = officeEngine;
