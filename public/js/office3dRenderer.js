/**
 * AI Studio HQ — Real-Time 3D Architectural Office Renderer (Three.js PBR)
 *
 * 100% Data-Driven from `officeMap.js` (FURNITURE, ROOM_ZONES, FLOOR_RUGS, isWallTile):
 *   - Procedural PBR textures (herringbone oak parquet, light studio maple, honey timber deck,
 *     dark Cyber SOC slate, Carrara marble, woven rug, terracotta plaster, live glowing monitors)
 *   - Real-time soft shadows (PCFSoftShadowMap), Hemisphere + Sun + Warm Lamps + Cyber SOC Glow
 *   - True articulated 3D clay-style human characters (hips, knees, shoulders, elbows, head, eyes,
 *     custom hair/hijab/glasses) + sculpted 3D ginger tabby cat Mochi!
 *   - Smooth 3D orbit/zoom camera + smooth room-focus camera fly-to + Raycaster floor/actor picking!
 */

import * as THREE from '/vendor/three.module.js';
import {
  FLOOR_RUGS,
  FURNITURE,
  MAP_COLS,
  MAP_ROWS,
  ROOM_ZONES,
  isWallTile
} from './officeMap.js';

// World scale: 1 tile = 1.0 world unit; centered around (0, 0, 0)
export const WORLD_CX = MAP_COLS / 2;
export const WORLD_CZ = MAP_ROWS / 2;

export function tileToWorld(col, row) {
  return {
    x: col + 0.5 - WORLD_CX,
    z: row + 0.5 - WORLD_CZ
  };
}

export function worldToTile(wx, wz) {
  return {
    col: Math.max(1, Math.min(MAP_COLS - 2, Math.floor(wx + WORLD_CX))),
    row: Math.max(1, Math.min(MAP_ROWS - 2, Math.floor(wz + WORLD_CZ)))
  };
}

// Wardrobe & sculpted character traits for all 10 AI Studio HQ employees
const CHAR_PROFILES = {
  nadia:  { skin: 0xf0c29e, hair: 0x1e1a18, hairStyle: 'bob',      top: 0xc89a69, inner: 0xc4552d, pants: 0x3b312c, shoes: 0x4b3226, glasses: false, accent: '#C85A32' },
  raka:   { skin: 0xe8bc99, hair: 0x26211e, hairStyle: 'messy',    top: 0x6f8454, inner: 0xf4ede2, pants: 0xa49073, shoes: 0x4a3c31, glasses: true,  accent: '#6E7F52' },
  tiara:  { skin: 0xf2c8ad, hair: 0x567d6c, hairStyle: 'hijab',    top: 0xeee4d6, inner: 0xd87d56, pants: 0x485258, shoes: 0x6c4b3b, glasses: false, accent: '#3E7A63' },
  bima:   { skin: 0xe0b08a, hair: 0x1c1917, hairStyle: 'quiff',    top: 0xc4552d, inner: 0x25211e, pants: 0x2f3640, shoes: 0xefeae1, glasses: false, accent: '#C4532F' },
  kirana: { skin: 0xf0c4a3, hair: 0x231e26, hairStyle: 'ponytail', top: 0x447394, inner: 0xe2ebf2, pants: 0x2e3440, shoes: 0x363940, glasses: true,  accent: '#3B6E8C' },
  salsa:  { skin: 0xf1c6a6, hair: 0x4b3123, hairStyle: 'wavy',     top: 0xd99e3d, inner: 0xfffdf7, pants: 0x3d3835, shoes: 0x5a3d2e, glasses: false, accent: '#C9953B' },
  fajar:  { skin: 0xddad88, hair: 0x191b1f, hairStyle: 'short',    top: 0x26333e, inner: 0x28c78e, pants: 0x1c242b, shoes: 0x2c3a44, glasses: false, accent: '#1E8E68' },
  dimas:  { skin: 0xe5b792, hair: 0x1f222a, hairStyle: 'parted',   top: 0x243954, inner: 0x38b89a, pants: 0x212730, shoes: 0x38414c, glasses: true,  accent: '#2B8E82' },
  ayu:    { skin: 0xf1c8aa, hair: 0xd27750, hairStyle: 'hijab',    top: 0xf4eae0, inner: 0xb85a3a, pants: 0x584b42, shoes: 0x6a4736, glasses: false, accent: '#A95D3A' },
  arif:   { skin: 0xdfb08c, hair: 0x241f1c, hairStyle: 'parted',   top: 0xb98c5c, inner: 0x2a4b42, pants: 0x2e3438, shoes: 0x4a3628, glasses: false, accent: '#3E6B58' }
};

// === Procedural PBR Texture Generators (Crisp Architectural Craft, ZERO external downloads!) ===
function makeCanvasTex(size, drawFn, repeatX = 1, repeatY = 1, isColor = true) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  drawFn(g, size);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createPbrTextures() {
  // 1. Warm Herringbone Oak Parquet (Strategy Loft)
  const parquet = makeCanvasTex(256, (g, s) => {
    g.fillStyle = '#D9B182';
    g.fillRect(0, 0, s, s);
    const pw = 64, ph = 24;
    for (let row = -2; row < s / ph + 2; row++) {
      for (let col = -1; col < s / pw + 1; col++) {
        const x = col * pw + (row % 2 ? pw * 0.5 : 0);
        const y = row * ph;
        const shade = ((col * 7 + row * 13) & 3);
        const cols = ['#DFB889', '#D6AC7C', '#CFA270', '#E3C094'];
        g.fillStyle = cols[shade];
        g.fillRect(x + 1, y + 1, pw - 2, ph - 2);
        // Subtle organic wood grain streaks
        g.fillStyle = 'rgba(110, 68, 32, 0.08)';
        for (let l = 3; l < ph - 3; l += 5) {
          g.fillRect(x + 2, y + l, pw - 4, 1.5);
        }
        g.strokeStyle = 'rgba(98, 60, 28, 0.24)';
        g.lineWidth = 1;
        g.strokeRect(x + 0.5, y + 0.5, pw - 1, ph - 1);
      }
    }
  }, 5, 3);

  // 2. Honey Timber Decking (Botanical Coffee Lounge)
  const timber = makeCanvasTex(256, (g, s) => {
    g.fillStyle = '#DFBC8F';
    g.fillRect(0, 0, s, s);
    const ph = 32;
    for (let y = 0; y < s; y += ph) {
      const shade = (y / ph) % 3;
      g.fillStyle = shade === 0 ? '#E4C49A' : shade === 1 ? '#DBB687' : '#D4AC7A';
      g.fillRect(0, y + 1, s, ph - 2);
      g.fillStyle = 'rgba(110, 72, 34, 0.09)';
      g.fillRect(0, y + 9, s, 2);
      g.fillRect(0, y + 21, s, 1.5);
      g.fillStyle = 'rgba(84, 52, 24, 0.28)';
      g.fillRect(0, y + ph - 1.5, s, 1.5);
      const seamX = ((y * 5) % 192) + 32;
      g.fillRect(seamX, y, 1.5, ph);
    }
  }, 4, 3);

  // 3. Scandinavian Light Studio Floor (Creative & Engineering Loft)
  const studioWood = makeCanvasTex(256, (g, s) => {
    g.fillStyle = '#EAE4DA';
    g.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 32) {
      g.fillStyle = (y / 32) % 2 === 0 ? '#EDE8DF' : '#E5DFD4';
      g.fillRect(0, y, s, 31);
      g.fillStyle = 'rgba(130, 120, 108, 0.14)';
      g.fillRect(0, y + 31, s, 1);
      g.fillRect(((y * 3) % 180) + 40, y, 1, 32);
    }
  }, 5, 3);

  // 4. Dark Obsidian Architectural Slate Tile (Cyber SOC Pod — crisp legibility!)
  const socSlate = makeCanvasTex(256, (g, s) => {
    g.fillStyle = '#1E2C38';
    g.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 64) {
      for (let x = 0; x < s; x += 64) {
        g.fillStyle = ((x + y) / 64) % 2 === 0 ? '#243544' : '#1D2B37';
        g.fillRect(x + 1, y + 1, 62, 62);
        g.strokeStyle = 'rgba(40, 199, 142, 0.16)';
        g.lineWidth = 1;
        g.strokeRect(x + 0.5, y + 0.5, 63, 63);
      }
    }
  }, 4, 2.5);

  // 5. Cream Limestone Atrium Floor (Central Hallway)
  const atrium = makeCanvasTex(256, (g, s) => {
    g.fillStyle = '#F2ECE2';
    g.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 64) {
      for (let x = 0; x < s; x += 64) {
        g.fillStyle = ((x + y) / 64) % 2 === 0 ? '#F4EFE5' : '#EFE8DC';
        g.fillRect(x + 1, y + 1, 62, 62);
        g.strokeStyle = 'rgba(160, 145, 125, 0.16)';
        g.strokeRect(x + 0.5, y + 0.5, 63, 63);
      }
    }
  }, 7, 4);

  // 6. Carrara White Veined Marble (Espresso Bar)
  const marble = makeCanvasTex(256, (g, s) => {
    g.fillStyle = '#F8F5EF';
    g.fillRect(0, 0, s, s);
    g.strokeStyle = 'rgba(165, 155, 145, 0.25)';
    g.lineWidth = 2;
    for (let i = 0; i < 8; i++) {
      g.beginPath();
      g.moveTo(i * 34, 0);
      g.bezierCurveTo(i * 34 + 30, 80, i * 34 - 20, 170, i * 34 + 22, s);
      g.stroke();
    }
  }, 2, 1);

  // 7. Cream Woven Boucle Rug
  const rugCream = makeCanvasTex(256, (g, s) => {
    g.fillStyle = '#F3ECE0';
    g.fillRect(0, 0, s, s);
    g.strokeStyle = 'rgba(182, 168, 148, 0.35)';
    g.lineWidth = 2;
    for (let r = 18; r < 126; r += 10) {
      g.beginPath(); g.arc(128, 128, r, 0, Math.PI * 2); g.stroke();
    }
  }, 1, 1);

  return { parquet, timber, studioWood, socSlate, atrium, marble, rugCream };
}

function makeMonitorScreenTexture(theme, active = false) {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 72;
  const g = c.getContext('2d');
  g.fillStyle = active ? '#0D1720' : '#1E2730';
  g.fillRect(0, 0, 128, 72);

  const pal = {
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
  const acc = pal[theme] || '#38BDF8';

  if (active) {
    // Top bar
    g.fillStyle = 'rgba(255,255,255,0.08)';
    g.fillRect(0, 0, 128, 12);
    g.fillStyle = acc;
    g.fillRect(6, 4, 24, 4);

    if (theme === 'owasp' || theme === 'appsec') {
      // Radar + terminal bars
      g.strokeStyle = acc;
      g.lineWidth = 2;
      g.beginPath(); g.arc(32, 42, 18, 0, Math.PI * 2); g.stroke();
      g.beginPath(); g.arc(32, 42, 10, 0, Math.PI * 2); g.stroke();
      g.beginPath(); g.moveTo(32, 42); g.lineTo(46, 30); g.stroke();
      for (let i = 0; i < 4; i++) {
        g.fillStyle = i === 0 ? '#38BDF8' : acc;
        g.fillRect(62, 22 + i * 11, 40 + (i % 2) * 16, 5);
      }
    } else if (theme === 'opuscar') {
      // 9:16 vertical storyboard preview + timeline tracks!
      g.fillStyle = '#1E293B';
      g.fillRect(10, 18, 28, 44);
      g.fillStyle = '#34D399';
      g.fillRect(13, 21, 22, 24);
      g.fillStyle = '#F59E0B';
      g.fillRect(13, 49, 22, 9);
      g.fillStyle = acc;
      g.fillRect(46, 24, 70, 8);
      g.fillStyle = '#38BDF8';
      g.fillRect(46, 38, 56, 8);
      g.fillStyle = '#A78BFA';
      g.fillRect(46, 52, 64, 7);
    } else {
      // Modern analytics / code / Kanban dashboard cards
      g.fillStyle = 'rgba(255,255,255,0.07)';
      g.fillRect(8, 18, 48, 46);
      g.fillRect(62, 18, 58, 20);
      g.fillRect(62, 44, 58, 20);
      g.fillStyle = acc;
      g.fillRect(14, 48, 8, 12);
      g.fillRect(26, 38, 8, 22);
      g.fillRect(38, 28, 8, 32);
      g.fillStyle = '#E2E8F0';
      g.fillRect(68, 25, 36, 4);
      g.fillStyle = acc;
      g.fillRect(68, 51, 44, 5);
    }
  } else {
    g.fillStyle = 'rgba(255,255,255,0.10)';
    g.fillRect(44, 34, 40, 4);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeWhiteboardTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#FAF8F3';
  g.fillRect(0, 0, 256, 128);
  g.strokeStyle = '#D8CFC2';
  g.lineWidth = 4;
  g.strokeRect(2, 2, 252, 124);
  // Sticky notes
  const notes = [
    [18, 18, '#FBBF24'], [62, 18, '#34D399'], [106, 18, '#F87171'],
    [18, 62, '#60A5FA'], [62, 62, '#F59E0B']
  ];
  for (const [x, y, col] of notes) {
    g.fillStyle = col;
    g.fillRect(x, y, 34, 32);
    g.fillStyle = 'rgba(0,0,0,0.22)';
    g.fillRect(x + 5, y + 8, 22, 3);
    g.fillRect(x + 5, y + 15, 16, 3);
  }
  // Flowchart lines on right
  g.strokeStyle = '#C4552D';
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(156, 36); g.lineTo(234, 36);
  g.moveTo(156, 62); g.lineTo(222, 62);
  g.moveTo(156, 88); g.lineTo(238, 88);
  g.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makePinboardTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#CFA677';
  g.fillRect(0, 0, 256, 128);
  const cols = ['#34D399', '#F59E0B', '#38BDF8', '#E07A52', '#A78BFA'];
  for (let i = 0; i < 5; i++) {
    const x = 14 + i * 47;
    g.fillStyle = '#FFFDF9';
    g.fillRect(x, 22, 38, 76);
    g.fillStyle = cols[i];
    g.fillRect(x + 4, 28, 30, 44);
    g.fillStyle = '#1E293B';
    g.fillRect(x + 5, 78, 28, 6);
    g.fillStyle = '#C4552D';
    g.beginPath(); g.arc(x + 19, 25, 3, 0, Math.PI * 2); g.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class Office3DRenderer {
  constructor() {
    this.renderer = null;
    this.scene = null;
    this.camera = null;
    this.container = null;
    this.hudLayer = null;

    this.textures = null;
    this.monitorMeshes = new Map(); // ownerId -> { meshes: [], theme, active }
    this.screenTexCache = new Map();
    this.serverLeds = [];
    this.radarSweep = null;
    this.steamPuffs = [];
    this.lampLights = [];
    this.actorRigs = new Map(); // empId -> rigged THREE.Group
    this.actorHudEls = new Map();
    this.roomHudEls = [];
    this.mochiRig = null;
    this.mochiHudEl = null;
    this.packetMeshes = [];
    this.clickRing = null;

    // Lighting refs for dynamic Siang / Senja / Malam transitions
    this.hemiLight = null;
    this.sunLight = null;
    this.fillLight = null;
    this.socGlowLight = null;
    this.floorHitPlane = null;
    this.raycaster = new THREE.Raycaster();

    // Smooth Architectural 3D Orbit Camera State
    this.camTarget = new THREE.Vector3(0, 0.3, 0.5);
    this.camDesiredTarget = new THREE.Vector3(0, 0.3, 0.5);
    this.camYaw = 0.0;        // Front-elevated clean architectural angle (drag to orbit 360°!)
    this.camDesiredYaw = 0.0;
    this.camPitch = 0.84;     // ~48 deg architectural diorama elevation
    this.camDesiredPitch = 0.84;
    this.camDist = 25.5;
    this.camDesiredDist = 25.5;

    this.officeMode = 'siang';
    this.roomFilter = 'all';
    this.compact = false;
    this.dragging = false;
    this.dragMoved = false;
    this.lastMouse = { x: 0, y: 0 };
  }

  _getScreenTex(theme, active) {
    const key = `${theme}:${active ? 1 : 0}`;
    if (!this.screenTexCache.has(key)) {
      this.screenTexCache.set(key, makeMonitorScreenTexture(theme, active));
    }
    return this.screenTexCache.get(key);
  }

  mount(canvasEl, hudLayerEl, employees, { compact = false, roomFilter = 'all', officeMode = 'siang' } = {}) {
    this.dispose();
    this.container = canvasEl.parentElement;
    this.hudLayer = hudLayerEl;
    this.compact = compact;
    this.roomFilter = roomFilter;
    this.officeMode = officeMode;

    const w = Math.max(320, this.container.clientWidth || 1024);
    const h = Math.max(240, this.container.clientHeight || 576);

    this.renderer = new THREE.WebGLRenderer({ canvas: canvasEl, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    this.renderer.setSize(w, h, false);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#F3EDE3');

    this.camera = new THREE.PerspectiveCamera(36, w / h, 0.5, 140);
    this.setRoomFocus(compact ? 'all' : roomFilter, true);

    this.textures = createPbrTextures();
    this._setupLighting();
    this._buildArchitecture();
    this._buildFurniture();
    this._buildClickRing();
    this._buildEmployees(employees);
    this._buildMochi();
    this.setOfficeMode(officeMode);
    this._bindCameraControls(canvasEl);
  }

  _setupLighting() {
    this.hemiLight = new THREE.HemisphereLight(0xfff7ea, 0xc9ae8c, 1.05);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff4df, 1.85);
    this.sunLight.position.set(16, 28, 18);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 4;
    this.sunLight.shadow.camera.far = 68;
    const d = 22;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.radius = 2.8;
    this.scene.add(this.sunLight);

    this.fillLight = new THREE.DirectionalLight(0xd6e8ff, 0.45);
    this.fillLight.position.set(-18, 14, -12);
    this.scene.add(this.fillLight);

    // Crisp Architectural Illumination inside Dark Glass Cyber SOC Pod (emerald + cool overhead key)
    const socPos = tileToWorld(26.5, 5);
    this.socGlowLight = new THREE.PointLight(0x4be0aa, 5.2, 19, 1.3);
    this.socGlowLight.position.set(socPos.x, 4.2, socPos.z + 1.2);
    this.scene.add(this.socGlowLight);
  }

  _buildArchitecture() {
    // Architectural diorama floating plinth slab
    const plinthMat = new THREE.MeshStandardMaterial({ color: 0xe4dacb, roughness: 0.85, metalness: 0.02 });
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(MAP_COLS + 0.8, 0.7, MAP_ROWS + 0.8), plinthMat);
    plinth.position.set(0, -0.36, 0);
    plinth.receiveShadow = true;
    this.scene.add(plinth);

    // Base atrium limestone floor
    const atriumMat = new THREE.MeshStandardMaterial({ map: this.textures.atrium, roughness: 0.82, metalness: 0.03 });
    const baseFloor = new THREE.Mesh(new THREE.PlaneGeometry(MAP_COLS, MAP_ROWS), atriumMat);
    baseFloor.rotation.x = -Math.PI / 2;
    baseFloor.position.y = 0.0;
    baseFloor.receiveShadow = true;
    this.scene.add(baseFloor);
    this.floorHitPlane = baseFloor;

    // 4 Room Floors with distinct PBR materials!
    const floorMats = {
      parquet: new THREE.MeshStandardMaterial({ map: this.textures.parquet, roughness: 0.56, metalness: 0.05 }),
      soc_slate: new THREE.MeshStandardMaterial({ map: this.textures.socSlate, roughness: 0.35, metalness: 0.25 }),
      creative_wood: new THREE.MeshStandardMaterial({ map: this.textures.studioWood, roughness: 0.68, metalness: 0.04 }),
      lounge_deck: new THREE.MeshStandardMaterial({ map: this.textures.timber, roughness: 0.62, metalness: 0.04 })
    };

    for (const z of ROOM_ZONES) {
      const rw = z.x2 - z.x1 + 1;
      const rh = z.y2 - z.y1 + 1;
      const cx = (z.x1 + z.x2 + 1) * 0.5 - WORLD_CX;
      const cz = (z.y1 + z.y2 + 1) * 0.5 - WORLD_CZ;
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(rw, rh), floorMats[z.floor] || atriumMat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(cx, 0.015, cz);
      mesh.receiveShadow = true;
      this.scene.add(mesh);

      // Emerald LED recessed floor strip inside Cyber SOC Pod!
      if (z.soc) {
        const ledMat = new THREE.MeshStandardMaterial({ color: 0x28c78e, emissive: 0x28c78e, emissiveIntensity: 1.4, roughness: 0.2 });
        const edges = [
          [rw - 0.5, 0.08, cx, cz - rh / 2 + 0.35],
          [rw - 0.5, 0.08, cx, cz + rh / 2 - 0.35],
          [0.08, rh - 0.5, cx - rw / 2 + 0.35, cz],
          [0.08, rh - 0.5, cx + rw / 2 - 0.35, cz]
        ];
        for (const [ew, eh, ex, ez] of edges) {
          const strip = new THREE.Mesh(new THREE.BoxGeometry(ew, 0.03, eh), ledMat);
          strip.position.set(ex, 0.025, ez);
          this.scene.add(strip);
        }
      }
    }

    // Floor Rugs (soft tactile layer right above floor!)
    for (const rug of FLOOR_RUGS) {
      const cx = rug.col + rug.w * 0.5 - WORLD_CX;
      const cz = rug.row + rug.h * 0.5 - WORLD_CZ;
      if (rug.style === 'round_cream') {
        const mesh = new THREE.Mesh(
          new THREE.CylinderGeometry(rug.w * 0.48, rug.w * 0.49, 0.04, 40),
          new THREE.MeshStandardMaterial({ map: this.textures.rugCream, roughness: 0.92 })
        );
        mesh.position.set(cx, 0.03, cz);
        mesh.scale.set(1, 1, rug.h / rug.w);
        mesh.receiveShadow = true;
        this.scene.add(mesh);
      } else {
        const col = rug.style === 'soc_grid' ? 0x1a2d38 : rug.style === 'warm_woven' ? 0xd08e69 : 0xf4efe6;
        const op = rug.style === 'warm_woven' ? 0.45 : 0.72;
        const mesh = new THREE.Mesh(
          new THREE.BoxGeometry(rug.w, 0.03, rug.h),
          new THREE.MeshStandardMaterial({ color: col, roughness: 0.9, transparent: true, opacity: op })
        );
        mesh.position.set(cx, 0.028, cz);
        mesh.receiveShadow = true;
        this.scene.add(mesh);
      }
    }

    // Architectural Walls & Dark Glass SOC Partitions (back walls tall for depth, front outer walls cutaway low for crystal-clear view!)
    const wallTerracotta = new THREE.MeshStandardMaterial({ color: 0xc9846b, roughness: 0.85 });
    const wallCream = new THREE.MeshStandardMaterial({ color: 0xebe4d8, roughness: 0.82 });
    const wallObsidian = new THREE.MeshStandardMaterial({ color: 0x1a232c, roughness: 0.45, metalness: 0.35 });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0x1c363e,
      transparent: true,
      opacity: 0.42,
      roughness: 0.08,
      metalness: 0.15,
      reflectivity: 0.9
    });
    const mullionMat = new THREE.MeshStandardMaterial({ color: 0x11181f, roughness: 0.35, metalness: 0.65 });
    const oakSlatMat = new THREE.MeshStandardMaterial({ color: 0xc8a372, roughness: 0.6 });
    const vineMat = new THREE.MeshStandardMaterial({ color: 0x458b56, roughness: 0.75 });

    const wallGeoTall = new THREE.BoxGeometry(1.0, 2.75, 1.0);
    const wallGeoMid = new THREE.BoxGeometry(1.0, 1.15, 1.0);
    const wallGeoLow = new THREE.BoxGeometry(1.0, 0.48, 1.0);

    for (let r = 0; r < MAP_ROWS; r++) {
      for (let c = 0; c < MAP_COLS; c++) {
        if (!isWallTile(c, r)) continue;
        const p = tileToWorld(c, r);
        const isFrontOuter = r === MAP_ROWS - 1;
        const isSoc = c >= 19 && r <= 9;
        const isStrat = c <= 16 && r <= 9;
        const isSocInteriorGlass = isSoc && c > 0 && c < MAP_COLS - 1 && r > 0;
        const isLoungeSlat = c >= 19 && r >= 11 && c < MAP_COLS - 1 && r < MAP_ROWS - 1;

        if (isLoungeSlat) {
          // Botanical warm oak slatted trellis with hanging ivy leaves!
          const grp = new THREE.Group();
          grp.position.set(p.x, 0, p.z);
          for (const ox of [-0.32, 0, 0.32]) {
            const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.2, 0.1), oakSlatMat);
            post.position.set(ox, 1.1, 0);
            post.castShadow = true;
            grp.add(post);
          }
          const beam = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.14, 0.16), oakSlatMat);
          beam.position.set(0, 2.2, 0);
          grp.add(beam);
          if ((c + r) % 2 === 0) {
            const vine = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28, 0), vineMat);
            vine.position.set(0.1, 1.85, 0.08);
            vine.castShadow = true;
            grp.add(vine);
          }
          this.scene.add(grp);
        } else if (isSocInteriorGlass) {
          // Translucent dark Cyber SOC glass panels + matte black aluminum mullions + glowing emerald base trim!
          const grp = new THREE.Group();
          grp.position.set(p.x, 0, p.z);
          const pane = new THREE.Mesh(new THREE.BoxGeometry(0.96, 2.45, 0.12), glassMat);
          pane.position.y = 1.28;
          if (c === 19) pane.rotation.y = Math.PI / 2;
          grp.add(pane);
          const topBar = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.12, 0.2), mullionMat);
          topBar.position.y = 2.52;
          if (c === 19) topBar.rotation.y = Math.PI / 2;
          grp.add(topBar);
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.55, 0.18), mullionMat);
          post.position.set(c === 19 ? 0 : -0.45, 1.28, c === 19 ? -0.45 : 0);
          grp.add(post);
          this.scene.add(grp);
        } else {
          // Architectural cutaway wall height: back walls tall (2.75), interior dividers low-mid (1.15), front outer low lip (0.48)
          const isBackWall = r === 0 || (c === 0 && r < MAP_ROWS - 3) || (c === MAP_COLS - 1 && r < 10);
          const geo = isFrontOuter ? wallGeoLow : isBackWall ? wallGeoTall : wallGeoMid;
          const hVal = isFrontOuter ? 0.48 : isBackWall ? 2.75 : 1.15;
          const mat = isSoc ? wallObsidian : isStrat ? wallTerracotta : wallCream;
          const m = new THREE.Mesh(geo, mat);
          m.position.set(p.x, hVal / 2, p.z);
          m.castShadow = true;
          m.receiveShadow = true;
          this.scene.add(m);
        }
      }
    }
  }

  _buildFurniture() {
    const oakMat = new THREE.MeshStandardMaterial({ color: 0xdcb382, roughness: 0.52 });
    const mapleMat = new THREE.MeshStandardMaterial({ color: 0xe6caa5, roughness: 0.56 });
    const darkDeskMat = new THREE.MeshStandardMaterial({ color: 0x324658, roughness: 0.36, metalness: 0.28 });
    const metalMat = new THREE.MeshStandardMaterial({ color: 0x383e46, roughness: 0.35, metalness: 0.7 });
    const bezelMat = new THREE.MeshStandardMaterial({ color: 0x161b21, roughness: 0.28, metalness: 0.5 });
    const marbleMat = new THREE.MeshStandardMaterial({ map: this.textures.marble, roughness: 0.22, metalness: 0.08 });
    const travertineMat = new THREE.MeshStandardMaterial({ color: 0xd9c7b0, roughness: 0.72 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xd4a24c, roughness: 0.25, metalness: 0.82 });
    const terraMat = new THREE.MeshStandardMaterial({ color: 0xc96949, roughness: 0.82 });
    const terraDarkMat = new THREE.MeshStandardMaterial({ color: 0xa64e32, roughness: 0.85 });
    const pillowMat = new THREE.MeshStandardMaterial({ color: 0xf6ebd8, roughness: 0.9 });
    const potMat = new THREE.MeshStandardMaterial({ color: 0xeee6d8, roughness: 0.72 });
    const darkPotMat = new THREE.MeshStandardMaterial({ color: 0x283644, roughness: 0.55 });
    const leafDark = new THREE.MeshStandardMaterial({ color: 0x2f6d47, roughness: 0.72 });
    const leafBright = new THREE.MeshStandardMaterial({ color: 0x4e965d, roughness: 0.68 });
    const wbTex = makeWhiteboardTexture();
    const pinTex = makePinboardTexture();

    for (const item of FURNITURE) {
      const cx = item.col + item.w * 0.5 - WORLD_CX;
      const cz = item.row + item.h * 0.5 - WORLD_CZ;

      // === WORKSTATIONS (DESK + DUAL MONITORS + KEYBOARD + SWIVEL CHAIR) ===
      if (item.type === 'desk_exec' || item.type === 'desk_studio' || item.type === 'desk_soc' || item.type === 'desk_animator') {
        const grp = new THREE.Group();
        grp.position.set(cx, 0, cz);
        const isSoc = item.type === 'desk_soc';
        const topMat = isSoc ? darkDeskMat : item.type === 'desk_exec' ? oakMat : mapleMat;
        const w = item.w - 0.16;
        const d = 0.88;

        // Tabletop
        const top = new THREE.Mesh(new THREE.BoxGeometry(w, 0.09, d), topMat);
        top.position.y = 0.78;
        top.castShadow = true;
        top.receiveShadow = true;
        grp.add(top);

        // 4 Sleek architectural legs
        for (const lx of [-w / 2 + 0.1, w / 2 - 0.1]) {
          for (const lz of [-d / 2 + 0.1, d / 2 - 0.1]) {
            const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.03, 0.76, 8), isSoc ? metalMat : oakMat);
            leg.position.set(lx, 0.38, lz);
            leg.castShadow = true;
            grp.add(leg);
          }
        }

        // Dual Monitors (angled slightly inward toward the employee!)
        const screenMeshes = [];
        for (const side of [-1, 1]) {
          const monGrp = new THREE.Group();
          monGrp.position.set(side * 0.56, 0.83, -0.2);
          monGrp.rotation.y = side * -0.14;

          const stand = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.24, 0.05), metalMat);
          stand.position.y = 0.12;
          monGrp.add(stand);
          const foot = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.03, 0.18), metalMat);
          foot.position.y = 0.015;
          monGrp.add(foot);

          const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.54, 0.045), bezelMat);
          bezel.position.y = 0.44;
          bezel.castShadow = true;
          monGrp.add(bezel);

          const screenMat = new THREE.MeshStandardMaterial({
            map: this._getScreenTex(item.screenTheme, false),
            emissive: new THREE.Color(0xffffff),
            emissiveMap: this._getScreenTex(item.screenTheme, false),
            emissiveIntensity: 0.25,
            roughness: 0.2
          });
          const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.48), screenMat);
          screen.position.set(0, 0.44, 0.026);
          monGrp.add(screen);
          screenMeshes.push(screen);
          grp.add(monGrp);
        }
        if (item.owner) {
          this.monitorMeshes.set(item.owner, { meshes: screenMeshes, theme: item.screenTheme, active: false });
        }

        // Keyboard + Mouse + Tiara's tilted Wacom tablet or Desk Mug!
        const kb = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.025, 0.19), bezelMat);
        kb.position.set(-0.08, 0.84, 0.18);
        grp.add(kb);
        const mouse = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.025, 0.12), bezelMat);
        mouse.position.set(0.32, 0.84, 0.19);
        grp.add(mouse);

        if (item.type === 'desk_animator') {
          const tablet = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.03, 0.36), bezelMat);
          tablet.position.set(0.88, 0.89, 0.1);
          tablet.rotation.x = 0.34;
          grp.add(tablet);
          const tabScreen = new THREE.Mesh(
            new THREE.PlaneGeometry(0.46, 0.28),
            new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xf59e0b, emissiveIntensity: 0.45 })
          );
          tabScreen.position.set(0.88, 0.91, 0.11);
          tabScreen.rotation.x = -Math.PI / 2 + 0.34;
          grp.add(tabScreen);
        } else {
          const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.055, 0.12, 12), potMat);
          mug.position.set(-0.92, 0.89, 0.14);
          grp.add(mug);
        }

        this.scene.add(grp);

        // Build matching Ergonomic 3D Swivel Chair on the seat tile!
        if (item.seat) {
          const sp = tileToWorld(item.seat.col, item.seat.row);
          const chairGrp = new THREE.Group();
          chairGrp.position.set(sp.x, 0, sp.z);
          const cMat = new THREE.MeshStandardMaterial({ color: isSoc ? 0x263442 : 0xebe1d0, roughness: 0.75 });
          // Star base + piston
          const piston = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.44, 8), metalMat);
          piston.position.y = 0.22;
          chairGrp.add(piston);
          const baseStar = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.34, 0.06, 5), metalMat);
          baseStar.position.y = 0.04;
          chairGrp.add(baseStar);
          // Seat cushion
          const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.1, 0.54), cMat);
          cushion.position.y = 0.46;
          cushion.castShadow = true;
          cushion.receiveShadow = true;
          chairGrp.add(cushion);
          // Backrest on +Z side (so sitting employee faces -Z toward the desk!)
          const back = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.56, 0.09), cMat);
          back.position.set(0, 0.78, 0.24);
          back.castShadow = true;
          chairGrp.add(back);
          this.scene.add(chairGrp);
        }
        continue;
      }

      // === WHITEBOARD & STORYBOARD PINBOARD ===
      if (item.type === 'whiteboard' || item.type === 'pinboard') {
        const bw = item.w - 0.3;
        const board = new THREE.Mesh(
          new THREE.BoxGeometry(bw, 1.35, 0.08),
          new THREE.MeshStandardMaterial({ map: item.type === 'whiteboard' ? wbTex : pinTex, roughness: 0.45 })
        );
        board.position.set(cx, 1.55, cz - 0.32);
        board.castShadow = true;
        this.scene.add(board);
        continue;
      }

      // === CYBER SOC SERVER RACK (BLINKING LEDS!) ===
      if (item.type === 'server_rack') {
        const grp = new THREE.Group();
        grp.position.set(cx, 0, cz);
        const body = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.35, 1.2), new THREE.MeshStandardMaterial({ color: 0x131c25, roughness: 0.35, metalness: 0.65 }));
        body.position.y = 1.18;
        body.castShadow = true;
        grp.add(body);
        for (let row = 0; row < 7; row++) {
          const blade = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.22, 0.06), new THREE.MeshStandardMaterial({ color: 0x1d2b38, roughness: 0.4, metalness: 0.5 }));
          blade.position.set(0, 0.35 + row * 0.29, 0.61);
          grp.add(blade);
          for (let li = 0; li < 3; li++) {
            const colHex = li === 0 ? 0x28c78e : li === 1 ? 0x38bdf8 : 0xf59e0b;
            const ledMat = new THREE.MeshStandardMaterial({ color: colHex, emissive: colHex, emissiveIntensity: 1.5 });
            const led = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 0.04), ledMat);
            led.position.set(-0.48 + li * 0.18, 0.35 + row * 0.29, 0.64);
            grp.add(led);
            this.serverLeds.push({ mat: ledMat, phase: row * 1.3 + li * 2.1 });
          }
        }
        this.scene.add(grp);
        continue;
      }

      // === CYBER SOC WALL RADAR & THREAT TELEMETRY ===
      if (item.type === 'soc_radar' || item.type === 'soc_board') {
        const sw = item.w - 0.35;
        const panel = new THREE.Mesh(new THREE.BoxGeometry(sw, 1.25, 0.08), bezelMat);
        panel.position.set(cx, 1.55, cz - 0.35);
        this.scene.add(panel);

        const screen = new THREE.Mesh(
          new THREE.PlaneGeometry(sw - 0.18, 1.08),
          new THREE.MeshStandardMaterial({
            map: this._getScreenTex(item.type === 'soc_radar' ? 'owasp' : 'appsec', true),
            emissive: 0xffffff,
            emissiveMap: this._getScreenTex(item.type === 'soc_radar' ? 'owasp' : 'appsec', true),
            emissiveIntensity: 0.95
          })
        );
        screen.position.set(cx, 1.55, cz - 0.3);
        this.scene.add(screen);
        continue;
      }

      // === BOOKSHELF ===
      if (item.type === 'bookshelf') {
        const grp = new THREE.Group();
        grp.position.set(cx, 0, cz - 0.12);
        const bw = item.w - 0.16;
        const frame = new THREE.Mesh(new THREE.BoxGeometry(bw, 1.9, 0.56), new THREE.MeshStandardMaterial({ color: 0x9c7046, roughness: 0.65 }));
        frame.position.y = 0.95;
        frame.castShadow = true;
        grp.add(frame);
        const bookCols = [0xc4552d, 0x2d6a54, 0xd89e3d, 0x467494, 0xf2e7d6];
        for (let sh = 0; sh < 3; sh++) {
          for (let bx = -bw / 2 + 0.22; bx < bw / 2 - 0.16; bx += 0.22) {
            const bk = new THREE.Mesh(
              new THREE.BoxGeometry(0.14, 0.34, 0.32),
              new THREE.MeshStandardMaterial({ color: bookCols[Math.abs(Math.round(bx * 10) + sh) % bookCols.length], roughness: 0.75 })
            );
            bk.position.set(bx, 0.42 + sh * 0.52, 0.18);
            grp.add(bk);
          }
        }
        this.scene.add(grp);
        continue;
      }

      // === CARRARA MARBLE ESPRESSO BAR + GOLDEN ESPRESSO MACHINE + ANIMATED 3D STEAM! ===
      if (item.type === 'espresso_bar') {
        const grp = new THREE.Group();
        grp.position.set(cx, 0, cz);
        const bw = item.w - 0.1;
        const base = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.94, 0.86), travertineMat);
        base.position.y = 0.47;
        base.castShadow = true;
        base.receiveShadow = true;
        grp.add(base);
        const top = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.12, 0.1, 0.98), marbleMat);
        top.position.y = 0.98;
        top.castShadow = true;
        top.receiveShadow = true;
        grp.add(top);

        // Golden Italian Dual-Group Espresso Machine
        const mach = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.52, 0.55), goldMat);
        mach.position.set(-0.95, 1.29, -0.08);
        mach.castShadow = true;
        grp.add(mach);
        // Stacked porcelain cups
        for (let ci = 0; ci < 3; ci++) {
          const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.1, 10), potMat);
          cup.position.set(-1.18 + ci * 0.22, 1.6, -0.08);
          grp.add(cup);
        }
        // Wooden Pastry Board + Croissants
        const tray = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.05, 0.45), oakMat);
        tray.position.set(0.35, 1.05, 0.04);
        grp.add(tray);
        for (const px of [0.18, 0.52]) {
          const pastry = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), new THREE.MeshStandardMaterial({ color: 0xd1863f, roughness: 0.78 }));
          pastry.scale.set(1.2, 0.65, 0.9);
          pastry.position.set(px, 1.12, 0.04);
          grp.add(pastry);
        }
        // Animated rising 3D coffee steam puffs!
        const steamMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.45 });
        for (let s = 0; s < 5; s++) {
          const puff = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), steamMat.clone());
          puff.position.set(-0.95 + (s % 2 ? 0.18 : -0.18), 1.62 + s * 0.18, 0.05);
          grp.add(puff);
          this.steamPuffs.push({ mesh: puff, baseX: puff.position.x, baseY: 1.62, phase: s * 0.2 });
        }
        this.scene.add(grp);
        continue;
      }

      // === ROUND OAK COFFEE TABLE ===
      if (item.type === 'coffee_table') {
        const grp = new THREE.Group();
        grp.position.set(cx, 0, cz);
        const top = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.86, 0.08, 28), oakMat);
        top.position.y = 0.44;
        top.castShadow = true;
        top.receiveShadow = true;
        grp.add(top);
        const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.3, 0.42, 16), oakMat);
        ped.position.y = 0.21;
        ped.castShadow = true;
        grp.add(ped);
        // Tiny succulent + 2 mugs on table
        const sucPot = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.09, 0.14, 12), potMat);
        sucPot.position.set(0, 0.54, 0);
        grp.add(sucPot);
        const sucLeaf = new THREE.Mesh(new THREE.DodecahedronGeometry(0.14, 0), leafBright);
        sucLeaf.position.set(0, 0.66, 0);
        grp.add(sucLeaf);
        this.scene.add(grp);
        continue;
      }

      // === PLUSH ROUNDED TERRACOTTA SOFA CUSHIONS ===
      if (item.type === 'sofa_v' || item.type === 'sofa_h') {
        const grp = new THREE.Group();
        grp.position.set(cx, 0, cz);
        const seat = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.38, 0.96), terraMat);
        seat.position.y = 0.24;
        seat.castShadow = true;
        seat.receiveShadow = true;
        grp.add(seat);
        const back = new THREE.Mesh(
          item.type === 'sofa_v' ? new THREE.BoxGeometry(0.26, 0.72, 0.98) : new THREE.BoxGeometry(0.98, 0.72, 0.26),
          terraDarkMat
        );
        back.position.set(item.type === 'sofa_v' ? 0.38 : 0, 0.46, item.type === 'sofa_v' ? 0 : 0.38);
        back.castShadow = true;
        grp.add(back);
        if (item.id === 'sofa_top' || item.id === 'sofa_chaise') {
          const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.32, 0.34), pillowMat);
          pillow.position.set(item.type === 'sofa_v' ? 0.18 : 0.25, 0.56, item.type === 'sofa_v' ? 0.18 : 0.18);
          pillow.rotation.z = 0.2;
          grp.add(pillow);
        }
        this.scene.add(grp);
        continue;
      }

      // === MOCHI'S TERRACOTTA CAT BED ===
      if (item.type === 'cat_bed') {
        const grp = new THREE.Group();
        grp.position.set(cx, 0, cz);
        const rim = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.12, 12, 24), terraMat);
        rim.rotation.x = Math.PI / 2;
        rim.position.y = 0.13;
        rim.castShadow = true;
        grp.add(rim);
        const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.1, 20), new THREE.MeshStandardMaterial({ color: 0xe69f7d, roughness: 0.9 }));
        pad.position.y = 0.08;
        grp.add(pad);
        this.scene.add(grp);
        continue;
      }

      // === WARM FLOOR LAMP (WITH REAL DYNAMIC POINT LIGHT!) ===
      if (item.type === 'floor_lamp') {
        const grp = new THREE.Group();
        grp.position.set(cx, 0, cz);
        const base = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.06, 16), metalMat);
        base.position.y = 0.03;
        grp.add(base);
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.75, 8), metalMat);
        pole.position.y = 0.9;
        pole.castShadow = true;
        grp.add(pole);
        const shadeMat = new THREE.MeshStandardMaterial({ color: 0xfaebd0, emissive: 0xffc978, emissiveIntensity: 0.45, roughness: 0.65 });
        const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.32, 0.38, 16), shadeMat);
        shade.position.y = 1.82;
        grp.add(shade);
        const ptLight = new THREE.PointLight(0xffcb80, 0.4, 9, 1.8);
        ptLight.position.set(0, 1.65, 0);
        grp.add(ptLight);
        this.lampLights.push({ light: ptLight, shadeMat });
        this.scene.add(grp);
        continue;
      }

      // === LUSH 3D POTTED MONSTERA & OLIVE PLANTS ===
      if (item.type.startsWith('plant_')) {
        const grp = new THREE.Group();
        grp.position.set(cx, 0, cz);
        const isDark = item.type === 'plant_dark';
        const isTall = item.type === 'plant_tall';
        const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.22, 0.44, 14), isDark ? darkPotMat : potMat);
        pot.position.y = 0.22;
        pot.castShadow = true;
        grp.add(pot);
        if (isTall) {
          const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 1.15, 8), new THREE.MeshStandardMaterial({ color: 0x7a5738, roughness: 0.85 }));
          trunk.position.y = 0.88;
          trunk.castShadow = true;
          grp.add(trunk);
        }
        const canopyY = isTall ? 1.55 : 0.74;
        const leafCount = isTall ? 6 : 5;
        for (let li = 0; li < leafCount; li++) {
          const a = (li / leafCount) * Math.PI * 2;
          const lf = new THREE.Mesh(new THREE.DodecahedronGeometry(isTall ? 0.32 : 0.28, 1), li % 2 === 0 ? leafDark : leafBright);
          lf.position.set(Math.cos(a) * 0.22, canopyY + (li % 2) * 0.18, Math.sin(a) * 0.22);
          lf.scale.set(1.15, 0.75, 1.0);
          lf.castShadow = true;
          grp.add(lf);
        }
        this.scene.add(grp);
      }
    }
  }

  _buildClickRing() {
    const geo = new THREE.RingGeometry(0.22, 0.36, 28);
    const mat = new THREE.MeshBasicMaterial({ color: 0xc4552d, transparent: true, opacity: 0, side: THREE.DoubleSide });
    this.clickRing = new THREE.Mesh(geo, mat);
    this.clickRing.rotation.x = -Math.PI / 2;
    this.clickRing.position.y = 0.05;
    this.scene.add(this.clickRing);
  }

  // === BUILD TRUE ARTICULATED 3D CLAY HUMAN RIG (HIPS, KNEES, SHOULDERS, ELBOWS, HEAD!) ===
  _createCharacterRig(emp) {
    const p = CHAR_PROFILES[emp.id] || CHAR_PROFILES.nadia;
    const root = new THREE.Group();
    root.userData = { employeeId: emp.id };

    const skinMat = new THREE.MeshStandardMaterial({ color: p.skin, roughness: 0.62 });
    const hairMat = new THREE.MeshStandardMaterial({ color: p.hair, roughness: 0.68 });
    const topMat = new THREE.MeshStandardMaterial({ color: p.top, roughness: 0.72 });
    const innerMat = new THREE.MeshStandardMaterial({ color: p.inner, roughness: 0.74 });
    const pantsMat = new THREE.MeshStandardMaterial({ color: p.pants, roughness: 0.78 });
    const shoesMat = new THREE.MeshStandardMaterial({ color: p.shoes, roughness: 0.55 });
    const eyeMat = new THREE.MeshStandardMaterial({ color: 0x181513, roughness: 0.25 });

    // Selection / Live work glowing ring on floor
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xc4552d, transparent: true, opacity: 0.0, side: THREE.DoubleSide });
    const floorRing = new THREE.Mesh(new THREE.RingGeometry(0.36, 0.46, 28), ringMat);
    floorRing.rotation.x = -Math.PI / 2;
    floorRing.position.y = 0.04;
    root.add(floorRing);

    // Pelvis group (lowers smoothly when sitting on chair/sofa!)
    const body = new THREE.Group();
    body.position.y = 0.68;
    root.add(body);

    // Torso (rounded clay jacket + inner front panel)
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.21, 0.30, 8, 14), topMat);
    torso.position.y = 0.24;
    torso.scale.set(1.06, 1, 0.78);
    torso.castShadow = true;
    body.add(torso);

    const chest = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.34, 0.06), innerMat);
    chest.position.set(0, 0.26, 0.15);
    body.add(chest);

    // Articulated Head + Face + Custom Sculpted 3D Hair / Hijab / Glasses!
    const headGrp = new THREE.Group();
    headGrp.position.y = 0.62;
    body.add(headGrp);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 18, 16), skinMat);
    head.castShadow = true;
    headGrp.add(head);

    // Expressive dark clay eyes
    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 8), eyeMat);
    eyeL.position.set(-0.075, 0.02, 0.195);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.075;
    headGrp.add(eyeL, eyeR);

    if (p.glasses) {
      const glassFrame = new THREE.MeshStandardMaterial({ color: 0x22262e, roughness: 0.3, metalness: 0.6 });
      const rimL = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.01, 8, 16), glassFrame);
      rimL.position.set(-0.075, 0.02, 0.215);
      const rimR = rimL.clone();
      rimR.position.x = 0.075;
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.012, 0.012), glassFrame);
      bridge.position.set(0, 0.025, 0.218);
      headGrp.add(rimL, rimR, bridge);
    }

    if (p.hairStyle === 'hijab') {
      const wrap = new THREE.Mesh(new THREE.SphereGeometry(0.245, 18, 16), hairMat);
      wrap.position.set(0, 0.01, -0.025);
      wrap.castShadow = true;
      headGrp.add(wrap);
      const drape = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.25, 0.22, 14), hairMat);
      drape.position.set(0, -0.18, 0.01);
      headGrp.add(drape);
    } else {
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.235, 16, 14, 0, Math.PI * 2, 0, Math.PI * 0.62), hairMat);
      cap.position.set(0, 0.02, -0.02);
      cap.castShadow = true;
      headGrp.add(cap);
      if (p.hairStyle === 'bob' || p.hairStyle === 'wavy') {
        const backHair = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.26, 14), hairMat);
        backHair.position.set(0, -0.08, -0.05);
        headGrp.add(backHair);
      } else if (p.hairStyle === 'ponytail') {
        const tail = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.18, 6, 10), hairMat);
        tail.position.set(0, -0.04, -0.24);
        tail.rotation.x = 0.35;
        headGrp.add(tail);
      }
    }

    // Articulated Arms (Shoulder -> Upper Arm -> Elbow -> Forearm + Hand)
    function buildArm(side) {
      const shoulder = new THREE.Group();
      shoulder.position.set(side * 0.26, 0.42, 0);
      body.add(shoulder);

      const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.16, 6, 10), topMat);
      upper.position.y = -0.12;
      upper.castShadow = true;
      shoulder.add(upper);

      const elbow = new THREE.Group();
      elbow.position.y = -0.23;
      shoulder.add(elbow);

      const fore = new THREE.Mesh(new THREE.CapsuleGeometry(0.058, 0.15, 6, 10), topMat);
      fore.position.y = -0.1;
      elbow.add(fore);

      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), skinMat);
      hand.position.y = -0.21;
      elbow.add(hand);

      return { shoulder, elbow, hand };
    }
    const armL = buildArm(-1);
    const armR = buildArm(1);

    // Handheld 3D Ceramic Coffee Mug attached to right hand (visible on sofa & espresso bar!)
    const mugGrp = new THREE.Group();
    const mugBody = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.05, 0.11, 12), new THREE.MeshStandardMaterial({ color: 0xfffdf8, roughness: 0.35 }));
    const mugCoffee = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.01, 10), new THREE.MeshStandardMaterial({ color: 0x5c361e, roughness: 0.4 }));
    mugCoffee.position.y = 0.052;
    mugGrp.add(mugBody, mugCoffee);
    mugGrp.position.set(0, -0.22, 0.06);
    mugGrp.visible = false;
    armR.elbow.add(mugGrp);

    // Articulated Legs (Hip -> Thigh -> Knee -> Shin + Shoe!)
    function buildLeg(side) {
      const hip = new THREE.Group();
      hip.position.set(side * 0.105, 0.0, 0);
      body.add(hip);

      const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.082, 0.20, 6, 10), pantsMat);
      thigh.position.y = -0.16;
      thigh.castShadow = true;
      hip.add(thigh);

      const knee = new THREE.Group();
      knee.position.y = -0.32;
      hip.add(knee);

      const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.20, 6, 10), pantsMat);
      shin.position.y = -0.15;
      shin.castShadow = true;
      knee.add(shin);

      const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.09, 0.22), shoesMat);
      shoe.position.set(0, -0.31, 0.045);
      shoe.castShadow = true;
      knee.add(shoe);

      return { hip, knee };
    }
    const legL = buildLeg(-1);
    const legR = buildLeg(1);

    // Tag all child meshes for easy Raycaster hit-testing!
    root.traverse((obj) => {
      if (obj.isMesh) obj.userData.employeeId = emp.id;
    });

    this.scene.add(root);
    return { root, body, headGrp, eyeL, eyeR, armL, armR, legL, legR, mugGrp, floorRing, ringMat, yaw: 0 };
  }

  _buildEmployees(employees) {
    this.actorRigs.clear();
    this.actorHudEls.clear();
    this.roomHudEls = [];
    if (this.hudLayer) {
      this.hudLayer.innerHTML = '';
      for (const z of ROOM_ZONES) {
        const el = document.createElement('div');
        el.className = `hud-room-tag ${z.soc ? 'soc' : ''}`;
        el.textContent = z.label;
        this.hudLayer.appendChild(el);
        const isFrontRow = z.y1 >= 10;
        const p = tileToWorld(z.x1 + 3.8, isFrontRow ? z.y2 - 0.2 : z.y1 + 0.1);
        this.roomHudEls.push({ id: z.id, el, worldPos: new THREE.Vector3(p.x, isFrontRow ? 0.9 : 2.85, p.z) });
      }
    }

    for (const emp of employees) {
      const rig = this._createCharacterRig(emp);
      this.actorRigs.set(emp.id, rig);

      if (this.hudLayer) {
        const el = document.createElement('div');
        el.className = 'hud-actor-anchor';
        el.innerHTML = `
          <div class="hud-bubble hidden" data-hud-bubble></div>
          <div class="hud-tag hidden" data-hud-tag><span class="hud-dot" data-hud-dot></span><span data-hud-text></span></div>
          <div class="hud-name" data-hud-name>${emp.name}</div>
        `;
        this.hudLayer.appendChild(el);
        this.actorHudEls.set(emp.id, {
          root: el,
          bubble: el.querySelector('[data-hud-bubble]'),
          tag: el.querySelector('[data-hud-tag]'),
          dot: el.querySelector('[data-hud-dot]'),
          text: el.querySelector('[data-hud-text]'),
          name: el.querySelector('[data-hud-name]')
        });
      }
    }
  }

  _buildMochi() {
    const root = new THREE.Group();
    const furMat = new THREE.MeshStandardMaterial({ color: 0xe6944f, roughness: 0.76 });
    const creamMat = new THREE.MeshStandardMaterial({ color: 0xf7d3a8, roughness: 0.78 });
    const stripeMat = new THREE.MeshStandardMaterial({ color: 0xb85e27, roughness: 0.78 });
    const eyeMat = new THREE.MeshStandardMaterial({ color: 0x1c1916, roughness: 0.25 });

    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 0.24, 6, 12), furMat);
    body.rotation.x = Math.PI / 2;
    body.position.y = 0.22;
    body.castShadow = true;
    root.add(body);

    const stripe = new THREE.Mesh(new THREE.TorusGeometry(0.152, 0.02, 6, 14), stripeMat);
    stripe.position.set(0, 0.22, 0);
    root.add(stripe);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.145, 14, 12), creamMat);
    head.position.set(0, 0.30, 0.21);
    head.castShadow = true;
    root.add(head);

    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.11, 4), furMat);
      ear.position.set(side * 0.08, 0.43, 0.20);
      root.add(ear);
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 6), eyeMat);
      eye.position.set(side * 0.05, 0.32, 0.34);
      root.add(eye);
    }

    const tail = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.22, 6, 8), stripeMat);
    tail.position.set(0, 0.32, -0.22);
    tail.rotation.x = -0.55;
    root.add(tail);

    const paws = [];
    for (const [px, pz] of [[-0.08, 0.12], [0.08, 0.12], [-0.08, -0.12], [0.08, -0.12]]) {
      const paw = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.10, 5, 8), creamMat);
      paw.position.set(px, 0.09, pz);
      root.add(paw);
      paws.push(paw);
    }

    root.traverse((obj) => {
      if (obj.isMesh) obj.userData.isCat = true;
    });
    this.scene.add(root);
    this.mochiRig = { root, body, head, tail, paws, yaw: 0 };

    if (this.hudLayer) {
      const el = document.createElement('div');
      el.className = 'hud-actor-anchor is-cat';
      el.innerHTML = `<div class="hud-bubble hidden" data-hud-bubble></div><div class="hud-name cat">Mochi</div>`;
      this.hudLayer.appendChild(el);
      this.mochiHudEl = { root: el, bubble: el.querySelector('[data-hud-bubble]') };
    }
  }

  _bindCameraControls(canvasEl) {
    canvasEl.onpointerdown = (ev) => {
      this.dragging = true;
      this.dragMoved = false;
      this.lastMouse = { x: ev.clientX, y: ev.clientY };
    };
    window.addEventListener('pointermove', this._onPointerMove = (ev) => {
      if (!this.dragging) return;
      const dx = ev.clientX - this.lastMouse.x;
      const dy = ev.clientY - this.lastMouse.y;
      if (Math.hypot(dx, dy) > 4) this.dragMoved = true;
      this.lastMouse = { x: ev.clientX, y: ev.clientY };
      this.camDesiredYaw -= dx * 0.0065;
      this.camDesiredPitch = Math.max(0.35, Math.min(1.25, this.camDesiredPitch + dy * 0.0055));
    });
    window.addEventListener('pointerup', this._onPointerUp = () => {
      this.dragging = false;
    });
    canvasEl.onwheel = (ev) => {
      if (this.compact) return;
      ev.preventDefault();
      this.camDesiredDist = Math.max(11, Math.min(38, this.camDesiredDist + ev.deltaY * 0.015));
    };
  }

  setRoomFocus(roomId, instant = false) {
    this.roomFilter = roomId || 'all';
    const presets = {
      all:      { x: 0,    z: 0.4,  yaw: -0.18, pitch: 0.78, dist: this.compact ? 35.0 : 35.5 },
      strategy: { x: -8.5, z: -5.2, yaw: 0.22,  pitch: 0.70, dist: 15.5 },
      soc:      { x: 8.5,  z: -5.2, yaw: -0.22, pitch: 0.70, dist: 15.5 },
      creative: { x: -8.5, z: 5.2,  yaw: 0.18,  pitch: 0.72, dist: 15.5 },
      lounge:   { x: 8.5,  z: 5.2,  yaw: -0.24, pitch: 0.70, dist: 15.5 }
    };
    const p = presets[this.roomFilter] || presets.all;
    this.camDesiredTarget.set(p.x, 0.3, p.z);
    this.camDesiredYaw = p.yaw;
    this.camDesiredPitch = p.pitch;
    this.camDesiredDist = p.dist;
    if (instant) {
      this.camTarget.copy(this.camDesiredTarget);
      this.camYaw = this.camDesiredYaw;
      this.camPitch = this.camDesiredPitch;
      this.camDist = this.camDesiredDist;
    }
  }

  setOfficeMode(mode) {
    this.officeMode = mode || 'siang';
    if (!this.scene) return;
    if (this.officeMode === 'siang') {
      this.scene.background.set('#F3EDE3');
      this.hemiLight.color.set(0xfff7ea);
      this.hemiLight.groundColor.set(0xc9ae8c);
      this.hemiLight.intensity = 1.05;
      this.sunLight.color.set(0xfff4df);
      this.sunLight.intensity = 1.85;
      this.sunLight.position.set(16, 28, 18);
      this.socGlowLight.intensity = 4.8;
      for (const l of this.lampLights) { l.light.intensity = 0.25; l.shadeMat.emissiveIntensity = 0.25; }
    } else if (this.officeMode === 'senja') {
      this.scene.background.set('#DFC7B3');
      this.hemiLight.color.set(0xffd2a8);
      this.hemiLight.groundColor.set(0x8e6448);
      this.hemiLight.intensity = 0.85;
      this.sunLight.color.set(0xff9c5b);
      this.sunLight.intensity = 1.75;
      this.sunLight.position.set(-22, 16, 14);
      this.socGlowLight.intensity = 5.5;
      for (const l of this.lampLights) { l.light.intensity = 2.4; l.shadeMat.emissiveIntensity = 0.9; }
    } else {
      // Malam — warm lamps + glowing monitors + emerald Cyber SOC pod!
      this.scene.background.set('#141C26');
      this.hemiLight.color.set(0x3b4d68);
      this.hemiLight.groundColor.set(0x181f2a);
      this.hemiLight.intensity = 0.52;
      this.sunLight.color.set(0x88b4e8);
      this.sunLight.intensity = 0.55;
      this.sunLight.position.set(-14, 24, -14);
      this.socGlowLight.intensity = 6.8;
      for (const l of this.lampLights) { l.light.intensity = 4.2; l.shadeMat.emissiveIntensity = 1.4; }
    }
  }

  raycastClientPoint(clientX, clientY) {
    if (!this.renderer || !this.camera) return null;
    const rect = this.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1
    );
    this.raycaster.setFromCamera(ndc, this.camera);

    // 1. Check 3D employees & Mochi first
    const actorRoots = [...this.actorRigs.values()].map((r) => r.root);
    if (this.mochiRig) actorRoots.push(this.mochiRig.root);
    const hits = this.raycaster.intersectObjects(actorRoots, true);
    if (hits.length) {
      const ud = hits[0].object.userData;
      if (ud.employeeId) return { kind: 'employee', id: ud.employeeId };
      if (ud.isCat) return { kind: 'cat' };
    }

    // 2. Otherwise intersect the walkable 3D floor plane!
    if (this.floorHitPlane) {
      const fHits = this.raycaster.intersectObject(this.floorHitPlane);
      if (fHits.length) {
        const pt = fHits[0].point;
        const t = worldToTile(pt.x, pt.z);
        return { kind: 'floor', col: t.col, row: t.row };
      }
    }
    return null;
  }

  _updateCharacterPose(rig, actor, t, selected) {
    const pos = tileToWorld(actor.x, actor.y);
    const isWalking = actor.activity === 'walking';
    const isWorking = actor.serverWorking || actor.activity === 'auto_work' || actor.activity === 'hook_work';
    const isOnSofa = !isWalking && Boolean(actor.onSofa);
    const isSeated = !isWalking && (isWorking || isOnSofa);

    // Desired yaw from facing direction (Three.js +Z faces camera/down, -Z faces up/desk, +X right, -X left)
    const dirYawMap = { down: 0, right: Math.PI / 2, up: Math.PI, left: -Math.PI / 2 };
    const desiredYaw = dirYawMap[actor.dir] ?? 0;
    let diff = desiredYaw - rig.yaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    rig.yaw += diff * 0.22;

    rig.root.position.set(pos.x, 0, pos.z);
    rig.root.rotation.y = rig.yaw;

    // Selection / Live work floor halo
    if (actor.serverWorking) {
      rig.ringMat.color.setHex(0x28c78e);
      rig.ringMat.opacity = 0.65 + Math.sin(t * 5) * 0.25;
    } else if (selected) {
      rig.ringMat.color.setHex(0xc4552d);
      rig.ringMat.opacity = 0.8;
    } else if (isWorking) {
      rig.ringMat.color.setHex(0x2d6a54);
      rig.ringMat.opacity = 0.55;
    } else {
      rig.ringMat.opacity = 0.0;
    }

    // Eye blink
    const blinkScale = ((t + actor.idlePhase * 1.7) % 4.1) > 3.96 ? 0.15 : 1.0;
    rig.eyeL.scale.y = blinkScale;
    rig.eyeR.scale.y = blinkScale;

    // Handheld ceramic coffee mug visibility
    const hasCoffee = !isWalking && (isOnSofa || actor.activity === 'coffee');
    rig.mugGrp.visible = hasCoffee;

    if (isWalking) {
      // NATURAL 3D BIPEDAL WALK CYCLE (hip swing + knee flexion on swing + opposite arm swing + subtle bob!)
      const ph = actor.walkPhase * Math.PI * 2;
      const swing = Math.sin(ph);
      const bob = Math.abs(Math.cos(ph)) * 0.045;
      rig.body.position.set(0, 0.68 + bob, 0);
      rig.body.rotation.set(0.06, 0, Math.sin(ph) * 0.03);
      rig.headGrp.rotation.set(0, 0, 0);

      rig.legL.hip.rotation.x = swing * 0.62;
      rig.legL.knee.rotation.x = Math.max(0, -swing) * 0.55;
      rig.legR.hip.rotation.x = -swing * 0.62;
      rig.legR.knee.rotation.x = Math.max(0, swing) * 0.55;

      rig.armL.shoulder.rotation.x = -swing * 0.48;
      rig.armL.elbow.rotation.x = -0.22;
      rig.armR.shoulder.rotation.x = swing * 0.48;
      rig.armR.elbow.rotation.x = -0.22;
    } else if (isWorking) {
      // TRUE SEATED AT DESK TYPING POSE (knees bent 90° under desk, hands rapidly typing on keyboard!)
      rig.body.position.set(0, 0.47, 0.04);
      rig.body.rotation.set(0.08, 0, 0);
      rig.headGrp.rotation.set(0.08, Math.sin(t * 0.9 + actor.idlePhase) * 0.18, 0);

      rig.legL.hip.rotation.x = -1.48;
      rig.legL.knee.rotation.x = 1.48;
      rig.legR.hip.rotation.x = -1.48;
      rig.legR.knee.rotation.x = 1.48;

      const typeL = Math.sin(t * 15 + actor.idlePhase) * 0.14;
      const typeR = Math.sin(t * 15 + actor.idlePhase + Math.PI) * 0.14;
      rig.armL.shoulder.rotation.x = -0.78 + typeL;
      rig.armL.elbow.rotation.x = -0.72 - typeL * 0.5;
      rig.armR.shoulder.rotation.x = -0.78 + typeR;
      rig.armR.elbow.rotation.x = -0.72 - typeR * 0.5;
    } else if (isOnSofa) {
      // RELAXED TERRACOTTA SOFA LOUNGE POSE (holding warm coffee mug + occasional sip!)
      rig.body.position.set(0, 0.44, -0.05);
      rig.body.rotation.set(-0.14, 0, 0);
      rig.headGrp.rotation.set(0.04, Math.sin(t * 0.6 + actor.idlePhase) * 0.14, 0);

      rig.legL.hip.rotation.x = -1.35;
      rig.legL.knee.rotation.x = 1.25;
      rig.legR.hip.rotation.x = -1.35;
      rig.legR.knee.rotation.x = 1.25;

      const sip = Math.sin(t * 0.9 + actor.idlePhase) > 0.78 ? -0.45 : 0;
      rig.armL.shoulder.rotation.x = -0.35;
      rig.armL.elbow.rotation.x = -0.55;
      rig.armR.shoulder.rotation.x = -0.62 + sip;
      rig.armR.elbow.rotation.x = -0.82 + sip * 0.5;
    } else {
      // NATURAL STANDING IDLE / ESPRESSO BAR POSE
      const breath = Math.sin(t * 2.1 + actor.idlePhase) * 0.012;
      rig.body.position.set(0, 0.68 + breath, 0);
      rig.body.rotation.set(0, 0, 0);
      rig.headGrp.rotation.set(0, Math.sin(t * 0.7 + actor.idlePhase) * 0.12, 0);

      rig.legL.hip.rotation.x = 0;
      rig.legL.knee.rotation.x = 0;
      rig.legR.hip.rotation.x = 0;
      rig.legR.knee.rotation.x = 0;

      rig.armL.shoulder.rotation.x = 0.04;
      rig.armL.elbow.rotation.x = -0.1;
      rig.armR.shoulder.rotation.x = hasCoffee ? -0.65 : 0.04;
      rig.armR.elbow.rotation.x = hasCoffee ? -0.78 : -0.1;
    }
  }

  _updateMochiPose(mochi, t) {
    if (!this.mochiRig || !mochi) return;
    const m = this.mochiRig;
    const pos = tileToWorld(mochi.x, mochi.y);
    const dirYawMap = { down: 0, right: Math.PI / 2, up: Math.PI, left: -Math.PI / 2 };
    const targetYaw = dirYawMap[mochi.dir] ?? 0;
    let diff = targetYaw - m.yaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    m.yaw += diff * 0.2;

    m.root.position.set(pos.x, mochi.activity === 'napping' ? 0.09 : 0, pos.z);
    m.root.rotation.y = m.yaw;

    if (mochi.activity === 'napping') {
      const br = 1 + Math.sin(t * 2.4) * 0.04;
      m.body.scale.set(1.15 * br, 0.85, 0.82);
      m.head.position.set(0.08, 0.22, 0.14);
      m.tail.rotation.z = Math.sin(t * 1.4) * 0.12;
      for (const paw of m.paws) paw.visible = false;
    } else {
      m.body.scale.set(1, 1, 1);
      m.head.position.set(0, 0.30, 0.21);
      m.tail.rotation.z = Math.sin(t * 7) * 0.32;
      const ph = mochi.walkPhase * 10;
      m.paws.forEach((paw, i) => {
        paw.visible = true;
        paw.rotation.x = Math.sin(ph + (i % 2 === 0 ? 0 : Math.PI)) * 0.55;
      });
    }
  }

  _projectToScreen(vec3, width, height) {
    const v = vec3.clone().project(this.camera);
    return {
      x: (v.x * 0.5 + 0.5) * width,
      y: (-v.y * 0.5 + 0.5) * height,
      visible: v.z < 1
    };
  }

  render(state) {
    if (!this.renderer || !this.scene || !this.camera) return;
    const { t, actors, mochi, clickMarker, selectedEmployeeId } = state;

    // Resize smoothly if container changed (e.g. fullscreen toggle)
    const cw = this.container.clientWidth || 1024;
    const ch = this.container.clientHeight || 576;
    if (this.renderer.domElement.width !== Math.round(cw * this.renderer.getPixelRatio()) ||
        this.renderer.domElement.height !== Math.round(ch * this.renderer.getPixelRatio())) {
      this.renderer.setSize(cw, ch, false);
      this.camera.aspect = cw / ch;
      this.camera.updateProjectionMatrix();
    }

    // Smooth camera interpolation (orbit + room fly-to + zoom!)
    this.camTarget.lerp(this.camDesiredTarget, 0.1);
    this.camYaw += (this.camDesiredYaw - this.camYaw) * 0.12;
    this.camPitch += (this.camDesiredPitch - this.camPitch) * 0.12;
    this.camDist += (this.camDesiredDist - this.camDist) * 0.12;

    const horiz = Math.cos(this.camPitch) * this.camDist;
    this.camera.position.set(
      this.camTarget.x + Math.sin(this.camYaw) * horiz,
      this.camTarget.y + Math.sin(this.camPitch) * this.camDist,
      this.camTarget.z + Math.cos(this.camYaw) * horiz
    );
    this.camera.lookAt(this.camTarget);

    // Animate server rack LEDs & espresso steam puffs!
    for (const led of this.serverLeds) {
      led.mat.emissiveIntensity = Math.sin(t * 6 + led.phase) > 0 ? 1.8 : 0.25;
    }
    for (const puff of this.steamPuffs) {
      const p = (t * 0.55 + puff.phase) % 1;
      puff.mesh.position.y = puff.baseY + p * 0.85;
      puff.mesh.position.x = puff.baseX + Math.sin(t * 2.5 + puff.phase * 10) * 0.08;
      puff.mesh.scale.setScalar(0.7 + p * 1.1);
      puff.mesh.material.opacity = (1 - p) * 0.42;
    }

    // Update click floor ripple ring
    if (clickMarker && clickMarker.life > 0) {
      const cp = tileToWorld(clickMarker.col, clickMarker.row);
      this.clickRing.position.set(cp.x, 0.05, cp.z);
      const sc = 0.7 + (1 - clickMarker.life) * 0.9;
      this.clickRing.scale.setScalar(sc);
      this.clickRing.material.opacity = clickMarker.life * 0.85;
    } else if (this.clickRing) {
      this.clickRing.material.opacity = 0;
    }

    // Update active monitor glow textures per employee!
    const activeOwners = new Set();
    for (const a of actors) {
      if ((a.serverWorking || a.activity === 'auto_work' || a.activity === 'hook_work') && a.activity !== 'walking') {
        activeOwners.add(a.id);
      }
    }
    for (const [ownerId, info] of this.monitorMeshes.entries()) {
      const nowActive = activeOwners.has(ownerId);
      if (info.active !== nowActive) {
        info.active = nowActive;
        const tex = this._getScreenTex(info.theme, nowActive);
        for (const m of info.meshes) {
          m.material.map = tex;
          m.material.emissiveMap = tex;
          m.material.emissiveIntensity = nowActive ? 1.15 : 0.22;
          m.material.needsUpdate = true;
        }
      }
    }

    // Update all 10 articulated 3D characters + Mochi
    for (const actor of actors) {
      const rig = this.actorRigs.get(actor.id);
      if (rig) this._updateCharacterPose(rig, actor, t, !this.compact && selectedEmployeeId === actor.id);
    }
    this._updateMochiPose(mochi, t);

    // Render crisp WebGL PBR frame
    this.renderer.render(this.scene, this.camera);

    // Project razor-sharp HTML HUD room tags, nameplates, status badges & dialogue bubbles!
    if (this.hudLayer) {
      for (const rz of this.roomHudEls) {
        const sc = this._projectToScreen(rz.worldPos, cw, ch);
        rz.el.style.left = `${sc.x.toFixed(1)}px`;
        rz.el.style.top = `${sc.y.toFixed(1)}px`;
        rz.el.classList.toggle('hidden', !sc.visible);
        rz.el.classList.toggle('dimmed', !this.compact && this.roomFilter !== 'all' && this.roomFilter !== rz.id);
      }

      for (const actor of actors) {
        const hud = this.actorHudEls.get(actor.id);
        const rig = this.actorRigs.get(actor.id);
        if (!hud || !rig) continue;
        const isWorking = actor.serverWorking || actor.activity === 'auto_work' || actor.activity === 'hook_work';
        const headWorld = new THREE.Vector3(rig.root.position.x, isWorking && actor.activity !== 'walking' ? 1.62 : 1.78, rig.root.position.z);
        const sc = this._projectToScreen(headWorld, cw, ch);
        hud.root.style.left = `${sc.x.toFixed(1)}px`;
        hud.root.style.top = `${sc.y.toFixed(1)}px`;
        hud.root.classList.toggle('hidden', !sc.visible);
        hud.name.classList.toggle('selected', !this.compact && selectedEmployeeId === actor.id);
        hud.name.classList.toggle('working', isWorking);

        if (actor.bubbleText) {
          hud.bubble.textContent = actor.bubbleText;
          hud.bubble.classList.remove('hidden');
          hud.tag.classList.add('hidden');
        } else {
          hud.bubble.classList.add('hidden');
          let txt = '';
          let cls = 'live';
          if (isWorking) {
            txt = actor.liveJob ? `LIVE • ${actor.liveJob.stage || actor.liveJob.job_type}` : actor.serverWorking ? `AGY • ${actor.taskLabel}` : `SIM • ${actor.taskLabel}`;
          } else if (actor.attentionState === 'failed') {
            txt = 'ERROR • Cek Log';
            cls = 'err';
          } else if (actor.attentionState === 'approval') {
            txt = 'BUTUH APPROVAL';
            cls = 'hitl';
          }
          if (txt) {
            hud.text.textContent = txt.slice(0, 22);
            hud.tag.className = `hud-tag ${cls}`;
          } else {
            hud.tag.classList.add('hidden');
          }
        }
      }

      if (this.mochiHudEl && this.mochiRig) {
        const mPos = new THREE.Vector3(this.mochiRig.root.position.x, 0.72, this.mochiRig.root.position.z);
        const sc = this._projectToScreen(mPos, cw, ch);
        this.mochiHudEl.root.style.left = `${sc.x.toFixed(1)}px`;
        this.mochiHudEl.root.style.top = `${sc.y.toFixed(1)}px`;
        this.mochiHudEl.root.classList.toggle('hidden', !sc.visible);
        if (mochi?.activity === 'napping') {
          this.mochiHudEl.bubble.textContent = 'Mrrr... Zzz';
          this.mochiHudEl.bubble.classList.remove('hidden');
        } else {
          this.mochiHudEl.bubble.classList.add('hidden');
        }
      }
    }
  }

  dispose() {
    if (this._onPointerMove) window.removeEventListener('pointermove', this._onPointerMove);
    if (this._onPointerUp) window.removeEventListener('pointerup', this._onPointerUp);
    if (this.renderer) {
      this.renderer.dispose();
      this.renderer = null;
    }
    this.scene = null;
    this.camera = null;
    this.monitorMeshes.clear();
    this.serverLeds = [];
    this.steamPuffs = [];
    this.lampLights = [];
  }
}
