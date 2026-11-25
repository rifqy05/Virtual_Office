import * as THREE from '/vendor/three.module.js';

// High-Craft 9:16 Stylized 3D CGI Explainer Engine (Inspired by Viral Indonesian 3D-Lite Storytelling)
// Features:
// - Procedural Canvas Textures (Indonesian Batik, Checkered Sarung, Woven Golden Baskets, Grass, Stone)
// - Dynamic Animated 2D-on-3D Expressive Faces (blinking, eye-tracking, emotion eyebrows, real lip-sync!)
// - Bold Cartoon Black Ink Outlines (Inverted-Hull BackSide meshes)
// - Full Pivoted Limb Animation Rig (walking gait, crouching & pouring, scooping net, spraying mist, pointing, head-shaking)
// - Fast-Cut Multi-Camera Cinematography (10 distinct action shots in Mina Padi; 6 dynamic shots in Roman Concrete)
// - Baked Word-by-Word Yellow/White Karaoke Subtitles + WebAudio Procedural SFX + 1-Click .webm Video Export

const W = 540;
const H = 960;

// === Procedural Canvas Textures ===
function makeBatikTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#6B3410';
  g.fillRect(0, 0, 256, 256);
  g.strokeStyle = '#F2B84B';
  g.fillStyle = '#E59F28';
  g.lineWidth = 3;
  for (let y = 0; y < 256; y += 32) {
    for (let x = 0; x < 256; x += 32) {
      g.beginPath();
      g.moveTo(x + 16, y + 3);
      g.lineTo(x + 29, y + 16);
      g.lineTo(x + 16, y + 29);
      g.lineTo(x + 3, y + 16);
      g.closePath();
      g.stroke();
      g.beginPath();
      g.arc(x + 16, y + 16, 4.5, 0, Math.PI * 2);
      g.fill();
    }
  }
  // Center shirt button strip
  g.fillStyle = '#3F1D08';
  g.fillRect(120, 0, 16, 256);
  g.fillStyle = '#F8D46A';
  for (let by = 24; by < 240; by += 36) {
    g.beginPath();
    g.arc(128, by, 5.5, 0, Math.PI * 2);
    g.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeSarungTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#C67A28';
  g.fillRect(0, 0, 256, 256);
  g.fillStyle = '#733D12';
  for (let i = 0; i < 256; i += 32) {
    g.fillRect(i, 0, 8, 256);
    g.fillRect(0, i, 256, 8);
  }
  g.fillStyle = '#F3C669';
  for (let i = 14; i < 256; i += 32) {
    g.fillRect(i, 0, 3, 256);
    g.fillRect(0, i, 256, 3);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeBasketTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#D99B29';
  g.fillRect(0, 0, 256, 256);
  g.strokeStyle = '#7C4F0E';
  g.lineWidth = 4;
  for (let y = 0; y < 256; y += 22) {
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(256, y);
    g.stroke();
  }
  for (let x = 0; x < 256; x += 22) {
    g.beginPath();
    g.moveTo(x, 0);
    g.lineTo(x, 256);
    g.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeSkyTexture(topHex = '#2B8BE6', midHex = '#8ED1FC', botHex = '#FFF6DE') {
  const c = document.createElement('canvas');
  c.width = 32;
  c.height = 512;
  const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 512);
  gr.addColorStop(0, topHex);
  gr.addColorStop(0.58, midHex);
  gr.addColorStop(1, botHex);
  g.fillStyle = gr;
  g.fillRect(0, 0, 32, 512);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function addOutline(mesh, scale = 1.055, color = 0x151210) {
  const out = new THREE.Mesh(
    mesh.geometry,
    new THREE.MeshBasicMaterial({ color, side: THREE.BackSide })
  );
  out.scale.setScalar(scale);
  mesh.add(out);
  return out;
}

// === Dynamic Animated Expressive Cartoon Face (Blinking + Lip-Sync + Emotion Brows!) ===
function createDynamicFace({ skinHex = '#F9DCBA', hasMustache = false, isKiro = false } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;

  let lastStateKey = '';

  function redraw({ mood = 'happy', talkOpen = 0, blink = false, lookX = 0 } = {}) {
    const key = `${mood}|${Math.round(talkOpen * 5)}|${blink ? 1 : 0}|${Math.round(lookX * 4)}`;
    if (key === lastStateKey) return;
    lastStateKey = key;

    ctx.fillStyle = isKiro ? '#F4ECE1' : skinHex;
    ctx.fillRect(0, 0, 256, 256);

    // Subtle rosy cheeks
    if (!isKiro) {
      ctx.fillStyle = 'rgba(235, 118, 96, 0.28)';
      ctx.beginPath();
      ctx.ellipse(76, 150, 18, 10, 0, 0, Math.PI * 2);
      ctx.ellipse(180, 150, 18, 10, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    const px = lookX * 7;

    // Eyes
    if (isKiro) {
      ctx.strokeStyle = '#18181B';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(92, 122, 26, 0, Math.PI * 2);
      ctx.arc(164, 122, 26, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#132028';
      ctx.beginPath();
      ctx.arc(92, 122, 22, 0, Math.PI * 2);
      ctx.arc(164, 122, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#38F2B0';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(92 + px * 0.4, 124, 9, Math.PI, 0);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(164 + px * 0.4, 124, 9, Math.PI, 0);
      ctx.stroke();
    } else if (blink) {
      ctx.strokeStyle = '#181512';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(82, 122); ctx.lineTo(106, 122);
      ctx.moveTo(150, 122); ctx.lineTo(174, 122);
      ctx.stroke();
    } else if (mood === 'surprised' || mood === 'skeptic') {
      // Big expressive white sclera cartoon eyes like Juragan Darto!
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#181512';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(94, 120, 16, 18, 0, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(162, 120, 16, 18, 0, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();

      ctx.fillStyle = '#151210';
      ctx.beginPath();
      ctx.arc(94 + px, 122, 6.5, 0, Math.PI * 2);
      ctx.arc(162 + px, 122, 6.5, 0, Math.PI * 2);
      ctx.fill();

      // Half-lidded skeptic look
      if (mood === 'skeptic') {
        ctx.fillStyle = skinHex;
        ctx.fillRect(74, 98, 42, 16);
        ctx.fillRect(140, 98, 42, 16);
        ctx.strokeStyle = '#181512';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(76, 114); ctx.lineTo(114, 114);
        ctx.moveTo(142, 114); ctx.lineTo(180, 114);
        ctx.stroke();
      }
    } else {
      ctx.fillStyle = '#181512';
      ctx.beginPath();
      ctx.ellipse(94 + px, 122, 9, 11, 0, 0, Math.PI * 2);
      ctx.ellipse(162 + px, 122, 9, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(91 + px, 118, 3, 0, Math.PI * 2);
      ctx.arc(159 + px, 118, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Eyebrows
    if (!isKiro) {
      ctx.strokeStyle = '#1B1612';
      ctx.lineWidth = 6.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      if (mood === 'angry' || mood === 'skeptic') {
        ctx.moveTo(78, 92); ctx.lineTo(112, 102);
        ctx.moveTo(178, 92); ctx.lineTo(144, 102);
      } else if (mood === 'surprised') {
        ctx.moveTo(78, 92); ctx.quadraticCurveTo(94, 80, 110, 92);
        ctx.moveTo(146, 92); ctx.quadraticCurveTo(162, 80, 178, 92);
      } else {
        ctx.moveTo(80, 96); ctx.quadraticCurveTo(94, 89, 108, 96);
        ctx.moveTo(148, 96); ctx.quadraticCurveTo(162, 89, 176, 96);
      }
      ctx.stroke();
    }

    // Mustache
    if (hasMustache) {
      ctx.fillStyle = '#1D1713';
      ctx.beginPath();
      ctx.moveTo(128, 146);
      ctx.quadraticCurveTo(106, 138, 95, 152);
      ctx.quadraticCurveTo(112, 155, 128, 151);
      ctx.quadraticCurveTo(144, 155, 161, 152);
      ctx.quadraticCurveTo(150, 138, 128, 146);
      ctx.fill();
    }

    // Mouth (Animated Lip-Sync!)
    if (!isKiro) {
      const my = hasMustache ? 164 : 156;
      if (talkOpen > 0.2) {
        ctx.fillStyle = '#6E1D1B';
        ctx.strokeStyle = '#181512';
        ctx.lineWidth = 4.5;
        ctx.beginPath();
        ctx.ellipse(128, my + 2, 16, 6 + talkOpen * 13, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Tongue accent
        ctx.fillStyle = '#DF6D6D';
        ctx.beginPath();
        ctx.ellipse(128, my + 7, 9, 4, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (mood === 'angry' || mood === 'skeptic') {
        ctx.strokeStyle = '#181512';
        ctx.lineWidth = 5.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(110, my + 4);
        ctx.quadraticCurveTo(128, my - 6, 146, my + 4);
        ctx.stroke();
      } else if (mood === 'surprised') {
        ctx.fillStyle = '#6E1D1B';
        ctx.strokeStyle = '#181512';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(128, my + 3, 10, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
      } else {
        ctx.strokeStyle = '#181512';
        ctx.lineWidth = 5.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(108, my - 2);
        ctx.quadraticCurveTo(128, my + 16, 148, my - 2);
        ctx.stroke();
      }
    }

    tex.needsUpdate = true;
  }

  redraw({ mood: 'happy', talkOpen: 0, blink: false, lookX: 0 });
  return { texture: tex, redraw };
}

// === Articulated Stylized 2.5D/3D Expressive Character Rig (Pivoted Limbs + Ink Outlines!) ===
function buildExpressiveActor({
  shirtColor = 0x0f8a6e,
  shirtTexture = null,
  hatType = 'caping',
  hasMustache = false,
  isKiro = false,
  hasSprayTank = false,
  scale = 1
} = {}) {
  const root = new THREE.Group();
  const rig = new THREE.Group(); // Allows whole-body crouch/hop without changing world position
  root.add(rig);

  const face = createDynamicFace({ hasMustache, isKiro });

  // Torso (Capsule with ink outline & optional Batik/Sarung texture!)
  const torsoPivot = new THREE.Group();
  torsoPivot.position.y = 0.72;
  rig.add(torsoPivot);

  const bodyMat = shirtTexture
    ? new THREE.MeshStandardMaterial({ map: shirtTexture, roughness: 0.65 })
    : new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.6 });
  const torsoMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 0.68, 10, 18), bodyMat);
  torsoMesh.position.y = 0.45;
  torsoMesh.castShadow = true;
  addOutline(torsoMesh, 1.055);
  torsoPivot.add(torsoMesh);

  // Optional yellow pesticide spray tank on backpack
  if (hasSprayTank) {
    const tank = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.22, 0.62, 14),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.45 })
    );
    tank.position.set(0, 0.55, -0.46);
    addOutline(tank, 1.06);
    torsoPivot.add(tank);
  }

  // Head Group with Dynamic Face Patch & Bold Ink Outline
  const headPivot = new THREE.Group();
  headPivot.position.y = 1.24;
  torsoPivot.add(headPivot);

  const headSphere = new THREE.Mesh(
    new THREE.SphereGeometry(0.56, 26, 22),
    new THREE.MeshStandardMaterial({ color: isKiro ? 0xf4ece1 : 0xf9dcba, roughness: 0.55 })
  );
  headSphere.castShadow = true;
  addOutline(headSphere, 1.045);
  headPivot.add(headSphere);

  // Curved front face disc showing live blinking, pupil tracking, & lip-sync!
  const faceMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.566, 24, 18, -Math.PI * 0.36, Math.PI * 0.72, Math.PI * 0.2, Math.PI * 0.62),
    new THREE.MeshBasicMaterial({ map: face.texture })
  );
  faceMesh.rotation.y = Math.PI * 0.5;
  headPivot.add(faceMesh);

  // Headwear with crisp ink outlines
  if (hatType === 'caping') {
    const caping = new THREE.Mesh(
      new THREE.ConeGeometry(1.12, 0.42, 26),
      new THREE.MeshStandardMaterial({ color: 0xe6a72e, roughness: 0.7 })
    );
    caping.position.y = 0.44;
    caping.castShadow = true;
    addOutline(caping, 1.035);
    headPivot.add(caping);
  } else if (hatType === 'peci') {
    const peci = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.49, 0.42, 22),
      new THREE.MeshStandardMaterial({ color: 0x161619, roughness: 0.8 })
    );
    peci.position.y = 0.48;
    addOutline(peci, 1.04);
    headPivot.add(peci);
  } else if (hatType === 'hardhat') {
    const helm = new THREE.Mesh(
      new THREE.SphereGeometry(0.6, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.56),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.35 })
    );
    helm.position.y = 0.1;
    addOutline(helm, 1.04);
    const brim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.65, 0.65, 0.06, 22),
      new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.4 })
    );
    brim.position.y = 0.1;
    headPivot.add(helm, brim);
  } else if (hatType === 'kiro') {
    const earGeo = new THREE.ConeGeometry(0.18, 0.34, 12);
    const earMat = new THREE.MeshStandardMaterial({ color: 0xc85a32, roughness: 0.5 });
    const earL = new THREE.Mesh(earGeo, earMat);
    earL.position.set(-0.32, 0.5, 0);
    earL.rotation.z = 0.25;
    addOutline(earL, 1.07);
    const earR = earL.clone();
    earR.position.x = 0.32;
    earR.rotation.z = -0.25;
    headPivot.add(earL, earR);
  } else if (hatType === 'hair') {
    const hair = new THREE.Mesh(
      new THREE.SphereGeometry(0.585, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.5),
      new THREE.MeshStandardMaterial({ color: 0x2a1c12, roughness: 0.82 })
    );
    hair.position.y = 0.08;
    hair.rotation.x = -0.18;
    headPivot.add(hair);
  }

  // Pivoted Articulated Arms (Shoulder Pivot -> Limb + Hand)
  const limbMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.65 });
  const armLPivot = new THREE.Group();
  armLPivot.position.set(-0.44, 0.72, 0);
  const armLMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.56, 6, 10), limbMat);
  armLMesh.position.y = -0.3;
  armLPivot.add(armLMesh);
  torsoPivot.add(armLPivot);

  const armRPivot = new THREE.Group();
  armRPivot.position.set(0.44, 0.72, 0);
  const armRMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.56, 6, 10), limbMat);
  armRMesh.position.y = -0.3;
  armRPivot.add(armRMesh);
  torsoPivot.add(armRPivot);

  // Pivoted Articulated Legs (Hip Pivot -> Leg + Shoe)
  const legLPivot = new THREE.Group();
  legLPivot.position.set(-0.18, 0.72, 0);
  const legLMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.58, 6, 10), limbMat);
  legLMesh.position.y = -0.34;
  legLPivot.add(legLMesh);
  rig.add(legLPivot);

  const legRPivot = new THREE.Group();
  legRPivot.position.set(0.18, 0.72, 0);
  const legRMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.58, 6, 10), limbMat);
  legRMesh.position.y = -0.34;
  legRPivot.add(legRMesh);
  rig.add(legRPivot);

  root.scale.setScalar(scale);

  // High-level expressive action animator
  function pose(action, t, { mood = 'happy', talking = false, lookX = 0 } = {}) {
    const blink = Math.sin(t * 1.45 + scale * 3) > 0.96;
    const talkOpen = talking ? Math.max(0, Math.sin(t * 17) * 0.55 + 0.45) : 0;
    face.redraw({ mood, talkOpen, blink, lookX });

    // Reset pivots
    rig.position.y = 0;
    torsoPivot.rotation.set(0, 0, 0);
    headPivot.rotation.set(0, 0, 0);
    armLPivot.rotation.set(0, 0, 0.18);
    armRPivot.rotation.set(0, 0, -0.18);
    legLPivot.rotation.set(0, 0, 0);
    legRPivot.rotation.set(0, 0, 0);

    if (action === 'walk') {
      const s = Math.sin(t * 8.5);
      rig.position.y = Math.abs(s) * 0.12;
      legLPivot.rotation.x = s * 0.65;
      legRPivot.rotation.x = -s * 0.65;
      armLPivot.rotation.x = -s * 0.55;
      armRPivot.rotation.x = s * 0.55;
      torsoPivot.rotation.x = 0.08;
    } else if (action === 'scoop') {
      const lift = Math.sin(t * 3.8);
      torsoPivot.rotation.x = 0.22 - lift * 0.12;
      armLPivot.rotation.set(-0.95 - lift * 0.25, 0, -0.25);
      armRPivot.rotation.set(-0.95 - lift * 0.25, 0, 0.25);
      headPivot.rotation.x = -0.1 + lift * 0.08;
    } else if (action === 'pour') {
      rig.position.y = -0.22;
      legLPivot.rotation.x = -0.55;
      legRPivot.rotation.x = -0.45;
      torsoPivot.rotation.x = 0.45;
      const tilt = Math.sin(t * 3.2) * 0.18;
      armLPivot.rotation.set(-1.1 + tilt, 0, -0.2);
      armRPivot.rotation.set(-1.25 - tilt, 0, 0.2);
      headPivot.rotation.x = -0.25;
    } else if (action === 'point_talk') {
      const jab = Math.sin(t * 6.5);
      armRPivot.rotation.set(-1.35 + jab * 0.22, -0.2, -0.15);
      armLPivot.rotation.set(-0.35, 0, 0.45);
      headPivot.rotation.y = Math.sin(t * 4.2) * 0.24;
      headPivot.rotation.z = Math.sin(t * 3.1) * 0.09;
      torsoPivot.rotation.x = 0.1 + Math.abs(jab) * 0.05;
    } else if (action === 'spray') {
      const sweep = Math.sin(t * 3.4);
      torsoPivot.rotation.x = 0.16;
      armRPivot.rotation.set(-1.05, sweep * 0.45, -0.15);
      armLPivot.rotation.set(-0.5, 0, 0.25);
      headPivot.rotation.y = sweep * 0.25;
    } else if (action === 'weed') {
      const pull = Math.sin(t * 4.8);
      torsoPivot.rotation.x = 1.05 + pull * 0.12;
      armLPivot.rotation.set(-0.95 + pull * 0.25, 0, -0.1);
      armRPivot.rotation.set(-0.95 - pull * 0.25, 0, 0.1);
      headPivot.rotation.x = -0.35;
    } else if (action === 'shake_no') {
      armRPivot.rotation.set(-1.2, 0.2, -0.1);
      headPivot.rotation.y = Math.sin(t * 7.5) * 0.36;
      torsoPivot.rotation.z = Math.sin(t * 3.5) * 0.04;
    } else if (action === 'nod') {
      headPivot.rotation.x = Math.sin(t * 5.2) * 0.2;
      armLPivot.rotation.set(-0.6, 0, 0.1);
      armRPivot.rotation.set(-0.6, 0, -0.1);
    } else {
      // Lively idle breathing
      rig.position.y = Math.sin(t * 2.5) * 0.03;
      headPivot.rotation.y = Math.sin(t * 1.1) * 0.1;
    }
  }

  return { root, headPivot, armLPivot, armRPivot, pose };
}

function buildFishCartoon(color = 0xf97316, scale = 1) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.SphereGeometry(0.24, 14, 12),
    new THREE.MeshStandardMaterial({ color, roughness: 0.28 })
  );
  body.scale.set(1.55, 0.85, 0.6);
  addOutline(body, 1.07);
  const tailPivot = new THREE.Group();
  tailPivot.position.x = -0.34;
  const tail = new THREE.Mesh(
    new THREE.ConeGeometry(0.18, 0.32, 6),
    new THREE.MeshStandardMaterial({ color: 0xfb923c, roughness: 0.35 })
  );
  tail.rotation.z = -Math.PI / 2;
  tail.position.x = -0.12;
  addOutline(tail, 1.07);
  tailPivot.add(tail);

  // Expressive white cartoon fish eyes!
  const eyeW = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 10), new THREE.MeshBasicMaterial({ color: 0xffffff }));
  eyeW.position.set(0.23, 0.06, 0.11);
  const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.034, 8, 8), new THREE.MeshBasicMaterial({ color: 0x111111 }));
  pupil.position.set(0.27, 0.06, 0.15);
  const eyeW2 = eyeW.clone(); eyeW2.position.z = -0.11;
  const pupil2 = pupil.clone(); pupil2.position.z = -0.15;

  g.add(body, tailPivot, eyeW, pupil, eyeW2, pupil2);
  g.scale.setScalar(scale);
  g.userData = { tailPivot };
  return g;
}

function buildCoconutPalm(x, z) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x8b5a2b, roughness: 0.85 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x3f9133, roughness: 0.65 });
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.24, 4.6, 8), trunkMat);
  trunk.position.y = 2.3;
  trunk.rotation.z = x > 0 ? -0.1 : 0.1;
  g.add(trunk);
  const crown = new THREE.Group();
  crown.position.set(x > 0 ? 0.22 : -0.22, 4.5, 0);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const frond = new THREE.Mesh(new THREE.ConeGeometry(0.32, 2.2, 5), leafMat);
    frond.rotation.z = 1.15;
    frond.rotation.y = a;
    frond.position.set(Math.cos(a) * 0.9, -0.15, Math.sin(a) * 0.9);
    crown.add(frond);
  }
  g.add(crown);
  g.userData = { crown };
  return g;
}

// === WORLD 1: MINA PADI (10 FAST-CUT EXPRESSIVE ACTION SCENES — DIRECTLY INSPIRED BY REFERENCE!) ===
function buildMinaPadiCinema(scene) {
  scene.background = makeSkyTexture('#2589E5', '#8FD3FA', '#FFF4D4');
  scene.fog = new THREE.Fog(0xBEE6FA, 18, 46);

  scene.add(new THREE.HemisphereLight(0xfffde8, 0x3b7334, 1.12));
  const sun = new THREE.DirectionalLight(0xfff1cc, 1.35);
  sun.position.set(10, 18, 12);
  sun.castShadow = true;
  scene.add(sun);

  // Fluffy 3D Clouds
  const clouds = [];
  const cloudMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  for (let i = 0; i < 6; i++) {
    const cl = new THREE.Group();
    for (let j = 0; j < 3; j++) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.9 + (j === 1 ? 0.35 : 0), 12, 10), cloudMat);
      puff.position.set((j - 1) * 1.1, j === 1 ? 0.3 : 0, 0);
      cl.add(puff);
    }
    cl.position.set(-12 + i * 5.2, 10.5 + (i % 2) * 1.4, -18 - (i % 3) * 3);
    scene.add(cl);
    clouds.push(cl);
  }

  // Flooded paddy water surface
  const water = new THREE.Mesh(
    new THREE.PlaneGeometry(42, 42),
    new THREE.MeshStandardMaterial({ color: 0x67a3a6, roughness: 0.16, metalness: 0.22 })
  );
  water.rotation.x = -Math.PI / 2;
  scene.add(water);

  // Lush Grassy Bunds (Pematang) with dark outline edge feel
  const bundMat = new THREE.MeshStandardMaterial({ color: 0x76b82a, roughness: 0.8 });
  const bundCenter = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.56, 32), bundMat);
  bundCenter.position.set(0, 0.22, 0);
  const bundCross = new THREE.Mesh(new THREE.BoxGeometry(30, 0.56, 1.4), bundMat);
  bundCross.position.set(0, 0.22, -4.5);
  scene.add(bundCenter, bundCross);

  // Harvest Canal Trench (Hook Shot 1)
  const canalL = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.35, 13), new THREE.MeshStandardMaterial({ color: 0x7b6344 }));
  canalL.position.set(-1.35, 0.14, 4.5);
  const canalR = canalL.clone();
  canalR.position.x = 1.35;
  scene.add(canalL, canalR);

  // Village Houses + Indonesian Red-White Flag + Coconut Palms
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xf7e4c6, roughness: 0.82 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0xc94a29, roughness: 0.72 });
  const winMat = new THREE.MeshStandardMaterial({ color: 0x3b82f6, roughness: 0.3 });
  for (const hx of [-7, 0, 7]) {
    const h = new THREE.Group();
    const base = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.8, 2.3), wallMat);
    base.position.y = 0.9;
    addOutline(base, 1.03);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(2.4, 1.4, 4), roofMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 2.45;
    addOutline(roof, 1.03);
    const win = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.55, 0.1), winMat);
    win.position.set(0.65, 1.0, 1.16);
    h.add(base, roof, win);
    h.position.set(hx, 0.25, -13);
    scene.add(h);
  }

  // Fluttering Red-White Flag!
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 4.4, 8), new THREE.MeshStandardMaterial({ color: 0xcccccc }));
  pole.position.set(-3.2, 2.4, -10.5);
  const flagRed = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.34, 0.04), new THREE.MeshBasicMaterial({ color: 0xdc2626 }));
  flagRed.position.set(0.55, 1.95, 0);
  const flagWhite = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.34, 0.04), new THREE.MeshBasicMaterial({ color: 0xffffff }));
  flagWhite.position.set(0.55, 1.61, 0);
  pole.add(flagRed, flagWhite);
  scene.add(pole);

  const palms = [buildCoconutPalm(-9.5, -9.5), buildCoconutPalm(-3.8, -11.5), buildCoconutPalm(4.2, -11.2), buildCoconutPalm(9.5, -9.2)];
  palms.forEach((p) => scene.add(p));

  // Swaying Golden & Lush Green Rice Stalks
  const stalks = [];
  const greenMat = new THREE.MeshStandardMaterial({ color: 0x4ca626, roughness: 0.7 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xf0b418, roughness: 0.6 });
  for (let row = -5; row <= 6; row++) {
    for (const side of [-1, 1]) {
      for (let col = 1; col <= 4; col++) {
        const x = side * (1.55 + col * 1.05);
        const z = row * 1.45;
        if (Math.abs(z + 4.5) < 1.1) continue;
        const tuft = new THREE.Group();
        tuft.position.set(x, 0, z);
        const isGolden = z > 0.8;
        for (let b = 0; b < 3; b++) {
          const blade = new THREE.Mesh(
            new THREE.ConeGeometry(0.085, isGolden ? 2.45 : 1.75, 5),
            isGolden ? goldMat : greenMat
          );
          blade.position.set((b - 1) * 0.14, isGolden ? 1.18 : 0.84, (b % 2) * 0.08);
          blade.rotation.z = (b - 1) * 0.16;
          tuft.add(blade);
        }
        scene.add(tuft);
        stalks.push({ mesh: tuft, phase: x * 0.6 + z * 0.5 });
      }
    }
  }

  // Animated Orange Fish (canal + paddy + hero macro predator fish!)
  const fishes = [];
  for (let i = 0; i < 16; i++) {
    const f = buildFishCartoon(i % 2 === 0 ? 0xf97316 : 0xf59e0b, 0.72 + (i % 3) * 0.14);
    const inCanal = i < 7;
    f.position.set(inCanal ? ((i % 3) - 1) * 0.38 : (i % 2 === 0 ? -3.4 : 3.4), 0.2, inCanal ? 2.4 + i * 0.85 : -2.2 + (i - 7) * 0.9);
    scene.add(f);
    fishes.push({ mesh: f, inCanal, baseX: f.position.x, baseZ: f.position.z, phase: i * 0.9 });
  }

  // Hero Macro Pest Bug + Falling Action + Water Ripple (Shot 7!)
  const macroGroup = new THREE.Group();
  macroGroup.position.set(-3.4, 0, -1.2);
  const bug = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), new THREE.MeshStandardMaterial({ color: 0x5c2c12 }));
  bug.scale.set(1.3, 0.8, 0.9);
  addOutline(bug, 1.12);
  macroGroup.add(bug);
  const macroRipple = new THREE.Mesh(
    new THREE.RingGeometry(0.14, 0.22, 24),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8, side: THREE.DoubleSide })
  );
  macroRipple.rotation.x = -Math.PI / 2;
  macroRipple.position.y = 0.06;
  macroGroup.add(macroRipple);
  const heroFish = buildFishCartoon(0xf97316, 1.05);
  heroFish.position.set(-1.3, 0.16, 0.2);
  macroGroup.add(heroFish);
  scene.add(macroGroup);

  // Pesticide Spray Mist Particles (Shot 5!)
  const mistParticles = [];
  const mistMat = new THREE.MeshBasicMaterial({ color: 0xe6f9ff, transparent: true, opacity: 0.65 });
  for (let i = 0; i < 16; i++) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), mistMat);
    scene.add(m);
    mistParticles.push({ mesh: m, phase: i / 16 });
  }

  // Textured Golden Harvest Baskets Pyramids + White Pesticide Bottles (Shot 9!)
  const basketTex = makeBasketTexture();
  const basketMat = new THREE.MeshStandardMaterial({ map: basketTex, roughness: 0.7 });
  const harvestBaskets = [];
  const bCoords = [
    [-2.5, 0.6], [-1.75, 0.6], [-2.12, 1.25], [-1.35, 0.6], [-1.75, 1.25], [-1.95, 1.85],
    [2.5, 0.6], [1.75, 0.6], [2.12, 1.25], [1.35, 0.6], [1.75, 1.25], [1.95, 1.85]
  ];
  bCoords.forEach(([bx, by], idx) => {
    const bsk = new THREE.Mesh(new THREE.SphereGeometry(0.42, 14, 12), basketMat);
    bsk.scale.set(1, 0.88, 1);
    addOutline(bsk, 1.05);
    bsk.position.set(bx, by, -6.8);
    scene.add(bsk);
    harvestBaskets.push({ mesh: bsk, idx });
  });

  // White Pesticide Bottles with green caps (comparing -2/3 reduction!)
  const pestBottles = [];
  const bottleMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 });
  const capMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.4 });
  for (let i = 0; i < 6; i++) {
    const b = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.48, 0.2), bottleMat);
    addOutline(body, 1.06);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.14, 10), capMat);
    cap.position.y = 0.28;
    b.add(body, cap);
    b.position.set(1.25 + (i % 3) * 0.44, 0.42, -5.5 + Math.floor(i / 3) * 0.42);
    scene.add(b);
    pestBottles.push({ mesh: b, idx: i });
  }

  // Expressive Characters with Batik, Sarung, Caping, Peci & Lip-Sync!
  const petani = buildExpressiveActor({ shirtColor: 0x0d8a72, hatType: 'caping', scale: 0.96 });
  scene.add(petani.root);

  const juragan = buildExpressiveActor({ shirtTexture: makeBatikTexture(), hatType: 'peci', hasMustache: true, scale: 1.0 });
  scene.add(juragan.root);

  const workerSpray = buildExpressiveActor({ shirtTexture: makeSarungTexture(), hatType: 'caping', hasSprayTank: true, scale: 0.92 });
  workerSpray.root.position.set(2.4, 0.35, -1.6);
  scene.add(workerSpray.root);

  const workerWeed = buildExpressiveActor({ shirtTexture: makeSarungTexture(), hatType: 'caping', scale: 0.92 });
  workerWeed.root.position.set(4.1, 0.35, -1.3);
  workerWeed.root.rotation.y = -0.6;
  scene.add(workerWeed.root);

  // Blue Bucket, Red Bucket & Woven Fish Dip-Net Prop
  const blueBucket = new THREE.Mesh(
    new THREE.CylinderGeometry(0.3, 0.22, 0.46, 16),
    new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.35 })
  );
  addOutline(blueBucket, 1.06);
  scene.add(blueBucket);

  const redBucket = new THREE.Mesh(
    new THREE.CylinderGeometry(0.3, 0.22, 0.46, 16),
    new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35 })
  );
  addOutline(redBucket, 1.06);
  scene.add(redBucket);

  const dipNet = new THREE.Group();
  const netRim = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.055, 10, 20), new THREE.MeshStandardMaterial({ color: 0x22201d }));
  netRim.rotation.x = Math.PI / 2;
  const netBowl = new THREE.Mesh(
    new THREE.ConeGeometry(0.54, 0.55, 14, 1, true),
    new THREE.MeshStandardMaterial({ color: 0x3b3630, wireframe: true })
  );
  netBowl.position.y = -0.28;
  netBowl.rotation.x = Math.PI;
  const netFish1 = buildFishCartoon(0xf97316, 0.72); netFish1.position.set(-0.14, 0.06, 0.05);
  const netFish2 = buildFishCartoon(0xf59e0b, 0.68); netFish2.position.set(0.16, 0.1, -0.05); netFish2.rotation.y = 2.6;
  dipNet.add(netRim, netBowl, netFish1, netFish2);
  scene.add(dipNet);

  return {
    update(t, sceneIdx, localT, camera) {
      // Clouds drift gently
      clouds.forEach((c, idx) => { c.position.x = -14 + ((t * 0.35 + idx * 5.2) % 30); });
      // Palm crowns & rice stalks sway
      palms.forEach((p, i) => { p.userData.crown.rotation.z = Math.sin(t * 1.4 + i) * 0.06; });
      flagRed.rotation.y = Math.sin(t * 6) * 0.18;
      flagWhite.rotation.y = Math.sin(t * 6 + 0.3) * 0.18;
      stalks.forEach((s) => { s.mesh.rotation.z = Math.sin(t * 2.2 + s.phase) * 0.09; });

      // Swim fish
      fishes.forEach((f) => {
        f.mesh.userData.tailPivot.rotation.y = Math.sin(t * 13 + f.phase) * 0.55;
        if (f.inCanal) {
          f.mesh.position.z = 2.2 + ((t * 1.2 + f.phase) % 5.6);
          f.mesh.position.x = f.baseX + Math.sin(t * 3.2 + f.phase) * 0.2;
          f.mesh.rotation.y = -Math.PI / 2;
        } else {
          f.mesh.position.x = f.baseX + Math.sin(t * 1.5 + f.phase) * 0.8;
          f.mesh.position.z = f.baseZ + Math.cos(t * 1.3 + f.phase) * 0.65;
          f.mesh.rotation.y = Math.atan2(Math.cos(t * 1.5 + f.phase), -Math.sin(t * 1.3 + f.phase));
        }
      });

      // Reset visibility defaults
      dipNet.visible = false;
      blueBucket.visible = false;
      redBucket.visible = false;
      workerSpray.root.visible = false;
      workerWeed.root.visible = false;
      mistParticles.forEach((m) => { m.mesh.visible = false; });

      const s = sceneIdx % 8;

      if (s === 0) {
        // SHOT 1 (HOOK): Petani lifts overflowing woven net of gleaming orange fish right inside golden rice canal!
        petani.root.position.set(0, 0.45, 3.6);
        petani.root.rotation.y = 0;
        petani.pose('scoop', t, { mood: 'happy', talking: false });
        dipNet.visible = true;
        dipNet.position.set(0, 0.85 + Math.sin(t * 3.8) * 0.16, 4.45);
        netFish1.rotation.z = Math.sin(t * 14) * 0.25;
        netFish2.rotation.z = -Math.sin(t * 12) * 0.25;
        juragan.root.position.set(0, 0.48, -9);

        camera.position.set(Math.sin(t * 0.7) * 0.55, 2.35, 7.6 - Math.min(1.1, localT * 0.16));
        camera.lookAt(0, 1.45, 3.6);
      } else if (s === 1) {
        // SHOT 2 (ORIGIN): Aerial swoop down onto Petani kneeling on green bund pouring baby fish from blue bucket!
        petani.root.position.set(0, 0.48, -0.5);
        petani.root.rotation.y = -Math.PI / 2;
        petani.pose('pour', t, { mood: 'happy', talking: false });
        blueBucket.visible = true;
        blueBucket.position.set(-0.78, 1.02 + Math.sin(t * 3.2) * 0.08, -0.5);
        blueBucket.rotation.z = 1.05 + Math.sin(t * 3.2) * 0.18;

        const zoomP = Math.min(1, localT / 5.5);
        camera.position.set(-5.2 + zoomP * 2.2, 5.2 - zoomP * 2.5, 4.8 - zoomP * 2.2);
        camera.lookAt(-0.4, 1.05, -0.5);
      } else if (s === 2) {
        // SHOT 3 (CONFLICT CLOSE-UP): Juragan Darto strides on bund & dramatically talks with lip-sync + angry eyebrows!
        juragan.root.position.set(0, 0.48, -3.5);
        juragan.root.rotation.y = 0.15;
        juragan.pose('point_talk', t, { mood: 'skeptic', talking: true, lookX: -0.4 });
        petani.root.position.set(0, 0.48, -0.5);
        petani.root.rotation.y = Math.PI;
        petani.pose('idle', t, { mood: 'surprised' });

        // Tight expressive portrait shot like Juragan Darto in reference!
        camera.position.set(0.65 + Math.sin(t * 0.6) * 0.25, 2.35, -0.65);
        camera.lookAt(0, 2.15, -3.5);
      } else if (s === 3) {
        // SHOT 4 (CONTRAST — SAWAH JURAGAN DARTO): 2 workers actively spraying pesticide mist & bending pulling weeds!
        workerSpray.root.visible = true;
        workerWeed.root.visible = true;
        workerSpray.root.position.set(2.3, 0.3, -1.6);
        workerSpray.root.rotation.y = -0.3;
        workerSpray.pose('spray', t, { mood: 'skeptic' });
        workerWeed.pose('weed', t, { mood: 'skeptic' });

        // White pesticide mist spray cone streaming from worker!
        const sweepX = Math.sin(t * 3.4) * 0.8;
        mistParticles.forEach((m) => {
          m.mesh.visible = true;
          const p = (t * 1.4 + m.phase) % 1;
          m.mesh.position.set(2.3 + sweepX * p + (m.phase - 0.5) * 0.35, 1.35 - p * 1.0, -0.9 + p * 1.9);
          m.mesh.scale.setScalar(0.5 + p * 1.7);
        });

        camera.position.set(3.2 + Math.sin(t * 0.5) * 0.6, 3.8, 5.4);
        camera.lookAt(3.15, 1.15, -1.5);
      } else if (s === 4) {
        // SHOT 5 (MACRO ACTION — FISH BUMPS STALK & EATS FALLING BUG!):
        const cycle = (t * 0.55) % 1;
        if (cycle < 0.45) {
          // Bug clings to rice stem, drops into water!
          const drop = Math.max(0, (cycle - 0.15) / 0.3);
          bug.visible = true;
          bug.position.set(0, 1.45 - drop * drop * 1.36, 0);
          macroRipple.scale.setScalar(0.1 + drop * 0.3);
          heroFish.position.set(-1.5 + drop * 0.6, 0.16, 0.25);
        } else {
          // Fish lunges forward & CHOMPS bug in expanding water ripple!
          const lunge = (cycle - 0.45) / 0.55;
          bug.visible = lunge < 0.32;
          bug.position.set(0, 0.08, 0);
          macroRipple.scale.setScalar(0.5 + lunge * 3.4);
          macroRipple.material.opacity = Math.max(0, (1 - lunge) * 0.85);
          heroFish.position.set(-0.9 + lunge * 1.7, 0.18 + Math.sin(lunge * Math.PI) * 0.15, 0.25 - lunge * 0.25);
        }
        heroFish.rotation.y = 0;
        heroFish.userData.tailPivot.rotation.y = Math.sin(t * 18) * 0.65;

        camera.position.set(-2.3 + Math.sin(t * 0.7) * 0.35, 1.25, 1.55);
        camera.lookAt(-3.4, 0.45, -1.2);
      } else if (s === 5) {
        // SHOT 6 (SYMMETRICAL HARVEST PYRAMIDS POP-IN + PESTICIDE BOTTLES -2/3):
        petani.root.position.set(-3.3, 0.48, -6.4);
        petani.root.rotation.y = 0.45;
        petani.pose('nod', t, { mood: 'happy' });
        juragan.root.position.set(3.3, 0.48, -6.4);
        juragan.root.rotation.y = -0.45;
        juragan.pose('idle', t, { mood: 'surprised', lookX: -0.6 });

        harvestBaskets.forEach((b) => {
          const pop = Math.max(0.01, Math.min(1, (localT * 3.2) - (b.idx % 6) * 0.35));
          b.mesh.scale.set(pop, pop * 0.88, pop);
        });
        pestBottles.forEach((b) => {
          // 4 of 6 pesticide bottles shrink away (-2/3 reduction!)
          const keep = b.idx < 2 || localT < 2.2;
          const sc = keep ? 1 : Math.max(0.01, 1 - (localT - 2.2) * 1.5);
          b.mesh.scale.setScalar(sc);
        });

        camera.position.set(0, 4.9, 3.8);
        camera.lookAt(0, 0.95, -6.4);
      } else if (s === 6) {
        // SHOT 7 (PAYOFF WALK): Juragan Darto walks eagerly along the grassy bund carrying his red bucket!
        const walkX = -3.8 + Math.min(3.0, localT * 0.75);
        juragan.root.position.set(walkX, 0.48, -4.5);
        juragan.root.rotation.y = Math.PI / 2;
        juragan.pose('walk', t, { mood: 'happy' });
        redBucket.visible = true;
        redBucket.position.set(walkX + 0.55, 0.95 + Math.abs(Math.sin(t * 8.5)) * 0.1, -4.1);

        workerSpray.root.visible = true;
        workerSpray.root.position.set(walkX - 1.5, 0.48, -4.5);
        workerSpray.root.rotation.y = Math.PI / 2;
        workerSpray.pose('walk', t + 0.5, { mood: 'happy' });

        camera.position.set(walkX + 2.4, 2.55, -0.6);
        camera.lookAt(walkX, 1.65, -4.5);
      } else {
        // SHOT 8 (FINALE TWIST): Petani hands over fish, then points to spray tank & shakes head NO ("Obat hama bisa membunuh ikan!")
        petani.root.position.set(1.2, 0.48, -4.5);
        petani.root.rotation.y = -Math.PI / 2;
        petani.pose('shake_no', t, { mood: 'skeptic', talking: true, lookX: -0.3 });

        juragan.root.position.set(-0.9, 0.48, -4.5);
        juragan.root.rotation.y = Math.PI / 2;
        juragan.pose('nod', t, { mood: 'surprised' });

        workerSpray.root.visible = true;
        workerSpray.root.position.set(-2.3, 0.48, -4.5);
        workerSpray.root.rotation.y = Math.PI / 2;
        workerSpray.pose('idle', t, { mood: 'surprised' });

        redBucket.visible = true;
        redBucket.position.set(0.15, 0.72, -4.5);

        camera.position.set(-0.1, 2.4, -0.2);
        camera.lookAt(-0.2, 1.55, -4.5);
      }
    }
  };
}

// === WORLD 2: BETON ROMAWI SELF-HEALING (Dynamic Expressive 6-Shot CGI!) ===
function buildRomanCinema(scene) {
  scene.background = makeSkyTexture('#1A7AD4', '#86CEF7', '#FCE8C8');
  scene.fog = new THREE.Fog(0xB8E0F7, 16, 42);

  scene.add(new THREE.HemisphereLight(0xfffbe6, 0x184f6e, 1.15));
  const sun = new THREE.DirectionalLight(0xffe5b8, 1.45);
  sun.position.set(10, 16, 10);
  scene.add(sun);

  const sea = new THREE.Mesh(
    new THREE.PlaneGeometry(36, 36, 30, 30),
    new THREE.MeshStandardMaterial({ color: 0x0d809e, roughness: 0.2, metalness: 0.25, flatShading: true })
  );
  sea.rotation.x = -Math.PI / 2;
  scene.add(sea);

  const travMat = new THREE.MeshStandardMaterial({ color: 0xdcb884, roughness: 0.78 });
  const romanPier = new THREE.Group();
  const deck = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.85, 8.2), travMat);
  deck.position.set(-2.2, 2.3, 0);
  addOutline(deck, 1.02);
  romanPier.add(deck);
  for (const pz of [-2.6, 0, 2.6]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.75, 2.6, 14), travMat);
    col.position.set(-2.2, 0.9, pz);
    addOutline(col, 1.03);
    romanPier.add(col);
  }
  scene.add(romanPier);

  // Crumbling Modern Concrete Pillar
  const modMat = new THREE.MeshStandardMaterial({ color: 0x7b8590, roughness: 0.88 });
  const modPillar = new THREE.Mesh(new THREE.BoxGeometry(1.8, 3.2, 1.8), modMat);
  modPillar.position.set(2.3, 1.25, 0.4);
  addOutline(modPillar, 1.03);
  scene.add(modPillar);
  const flakes = [];
  for (let i = 0; i < 10; i++) {
    const fl = new THREE.Mesh(new THREE.DodecahedronGeometry(0.18), modMat);
    fl.position.set(2.3 + (i % 2 === 0 ? -0.95 : 0.95), 2.1 - (i % 4) * 0.35, 0.4 + ((i % 3) - 1) * 0.48);
    scene.add(fl);
    flakes.push({ mesh: fl, baseY: fl.position.y, phase: i * 0.6 });
  }

  // Macro Concrete Crack + White Lime Clasts + Growing Calcite Crystals!
  const crackGroup = new THREE.Group();
  crackGroup.position.set(0, 1.6, -13);
  const wallL = new THREE.Mesh(new THREE.BoxGeometry(2.8, 3.8, 1.5), travMat); wallL.position.x = -1.75; addOutline(wallL, 1.02);
  const wallR = new THREE.Mesh(new THREE.BoxGeometry(2.8, 3.8, 1.5), travMat); wallR.position.x = 1.75; addOutline(wallR, 1.02);
  crackGroup.add(wallL, wallR);

  const limeMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xe0f2fe, emissiveIntensity: 0.45 });
  const cL = new THREE.Mesh(new THREE.SphereGeometry(0.34, 16, 16), limeMat); cL.position.set(-0.42, 0.3, 0.58); addOutline(cL, 1.06);
  const cR = new THREE.Mesh(new THREE.SphereGeometry(0.3, 16, 16), limeMat); cR.position.set(0.42, -0.45, 0.58); addOutline(cR, 1.06);
  crackGroup.add(cL, cR);

  const crystals = [];
  const crysMat = new THREE.MeshStandardMaterial({ color: 0x7dd3fc, emissive: 0x38bdf8, emissiveIntensity: 0.6, roughness: 0.12 });
  for (let i = 0; i < 14; i++) {
    const cr = new THREE.Mesh(new THREE.OctahedronGeometry(0.3), crysMat);
    cr.position.set((i % 2 === 0 ? -0.22 : 0.22), -1.25 + i * 0.2, 0.56);
    cr.rotation.set(i, i * 0.8, 0.4);
    crackGroup.add(cr);
    crystals.push({ mesh: cr, idx: i });
  }
  scene.add(crackGroup);

  const arka = buildExpressiveActor({ shirtColor: 0x0f766e, hatType: 'hardhat', scale: 0.96 });
  arka.root.position.set(-2.2, 2.75, 1.5);
  scene.add(arka.root);

  const mandor = buildExpressiveActor({ shirtColor: 0xd97706, hatType: 'hair', hasMustache: true, scale: 1.0 });
  mandor.root.position.set(-2.2, 2.75, -1.2);
  scene.add(mandor.root);

  return {
    update(t, sceneIdx, localT, camera) {
      const pos = sea.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        pos.setZ(i, Math.sin(pos.getX(i) * 0.55 + t * 2.6) * 0.24 + Math.cos(pos.getY(i) * 0.45 + t * 2.1) * 0.2);
      }
      pos.needsUpdate = true;

      flakes.forEach((fl) => {
        const p = (t * 0.75 + fl.phase) % 1;
        fl.mesh.position.y = fl.baseY - p * 2.0;
        fl.mesh.rotation.x = t * 2.4 + fl.phase;
      });

      const s = sceneIdx % 4;
      if (s === 0) {
        arka.root.rotation.y = 0.55;
        arka.pose('point_talk', t, { mood: 'happy', talking: true, lookX: 0.4 });
        mandor.pose('idle', t, { mood: 'skeptic' });
        camera.position.set(0.4 + Math.sin(t * 0.5) * 0.9, 4.4, 8.6 - Math.min(1.2, localT * 0.18));
        camera.lookAt(0, 1.7, 0.3);
      } else if (s === 1) {
        mandor.root.rotation.y = 0.25;
        mandor.pose('shake_no', t, { mood: 'skeptic', talking: true });
        camera.position.set(-0.2 + Math.sin(t * 0.6) * 0.35, 4.6, 1.45);
        camera.lookAt(-2.2, 4.3, -1.2);
      } else if (s === 2) {
        crystals.forEach((c) => {
          const grow = Math.max(0.08, Math.min(1.55, (localT * 0.75) - c.idx * 0.09));
          c.mesh.scale.set(grow * 1.4, grow, grow);
        });
        camera.position.set(Math.sin(t * 0.7) * 0.6, 1.6, -8.1 - Math.min(0.9, localT * 0.15));
        camera.lookAt(0, 1.6, -12.5);
      } else {
        arka.root.rotation.y = -0.35;
        arka.pose('nod', t, { mood: 'happy', talking: true });
        mandor.root.rotation.y = 0.55;
        mandor.pose('nod', t + 0.4, { mood: 'happy' });
        camera.position.set(-5.2 + Math.sin(t * 0.4) * 0.7, 5.1, 4.4);
        camera.lookAt(-2.2, 3.8, 0.2);
      }
    }
  };
}

// === WORLD 3: CYBER DATA TUNNEL & EXPRESSIVE KIRO GUARDIAN ===
function buildCyberCinema(scene) {
  scene.background = new THREE.Color(0x09121a);
  scene.fog = new THREE.Fog(0x09121a, 10, 32);

  scene.add(new THREE.HemisphereLight(0x34d399, 0x0f172a, 1.0));
  const p1 = new THREE.PointLight(0x28c78e, 3.6, 22); p1.position.set(0, 4, 4); scene.add(p1);
  const p2 = new THREE.PointLight(0xe05a3a, 2.4, 18); p2.position.set(3, 2, -4); scene.add(p2);

  const rings = [];
  const ringMat = new THREE.MeshStandardMaterial({ color: 0x28c78e, emissive: 0x16a374, emissiveIntensity: 0.7 });
  for (let i = 0; i < 10; i++) {
    const r = new THREE.Mesh(new THREE.TorusGeometry(3.3, 0.065, 12, 32), ringMat);
    r.position.z = 5 - i * 2.2;
    scene.add(r);
    rings.push(r);
  }

  const ticket = new THREE.Mesh(
    new THREE.BoxGeometry(1.3, 0.76, 0.14),
    new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xd97706, emissiveIntensity: 0.65 })
  );
  addOutline(ticket, 1.04);
  scene.add(ticket);

  const shields = [];
  const shMat = new THREE.MeshStandardMaterial({ color: 0x28c78e, emissive: 0x10b981, emissiveIntensity: 0.5, transparent: true, opacity: 0.6 });
  for (let i = 0; i < 3; i++) {
    const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.08, 6), shMat);
    sh.rotation.x = Math.PI / 2;
    sh.position.set((i - 1) * 1.15, 1.85, -0.5);
    scene.add(sh);
    shields.push(sh);
  }

  const kiro = buildExpressiveActor({ shirtColor: 0xc85a32, hatType: 'kiro', isKiro: true, scale: 1.0 });
  kiro.root.position.set(0, -0.2, 2.0);
  scene.add(kiro.root);

  return {
    update(t, sceneIdx, _localT, camera) {
      rings.forEach((r) => { r.position.z += 0.08; if (r.position.z > 7) r.position.z -= 22; });
      ticket.rotation.y = t * 2.1;
      ticket.position.set(0, 1.9 + Math.sin(t * 3.5) * 0.25, 0.8);

      const s = sceneIdx % 4;
      shields.forEach((sh, i) => { sh.scale.setScalar(s >= 2 ? 1 + Math.sin(t * 3 + i) * 0.07 : 0.01); });

      if (s === 0) {
        kiro.pose('point_talk', t, { mood: 'happy', talking: true });
        camera.position.set(Math.sin(t * 0.7) * 0.75, 1.95, 5.8);
        camera.lookAt(0, 1.6, 1.6);
      } else if (s === 1) {
        kiro.pose('walk', t, { mood: 'surprised' });
        camera.position.set(1.8, 2.2, 4.2);
        camera.lookAt(0, 1.8, 0.8);
      } else {
        kiro.pose('shake_no', t, { mood: 'happy', talking: true });
        camera.position.set(Math.sin(t * 0.6) * 1.2, 2.1, 5.2);
        camera.lookAt(0, 1.65, 0.5);
      }
    }
  };
}

function createWebAudioSfx() {
  let ctx = null;
  const ensure = () => {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) ctx = new AC();
    }
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  };
  return {
    playCue(kind = 'pop') {
      const ac = ensure();
      if (!ac) return;
      const now = ac.currentTime;
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.connect(gain);
      gain.connect(ac.destination);
      if (kind === 'splash') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(380, now);
        osc.frequency.exponentialRampToValueAtTime(140, now + 0.16);
        gain.gain.setValueAtTime(0.08, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
        osc.start(now); osc.stop(now + 0.19);
      } else if (kind === 'chime') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(523.25, now);
        osc.frequency.setValueAtTime(659.25, now + 0.08);
        osc.frequency.setValueAtTime(783.99, now + 0.16);
        gain.gain.setValueAtTime(0.07, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
        osc.start(now); osc.stop(now + 0.44);
      } else {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(460, now);
        osc.frequency.exponentialRampToValueAtTime(720, now + 0.08);
        gain.gain.setValueAtTime(0.05, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
        osc.start(now); osc.stop(now + 0.11);
      }
    }
  };
}

function pickWorldType(item) {
  const hay = `${item?.id || ''} ${item?.title || ''} ${item?.topicArea || ''}`.toLowerCase();
  if (hay.includes('mina') || hay.includes('padi') || hay.includes('ikan') || hay.includes('subak') || hay.includes('sawah') || hay.includes('akar')) return 'minapadi';
  if (hay.includes('romawi') || hay.includes('beton') || hay.includes('derinkuyu') || hay.includes('laut')) return 'roman';
  if (hay.includes('cyber') || hay.includes('server') || hay.includes('session') || hay.includes('cve') || hay.includes('diretas')) return 'cyber';
  return 'minapadi';
}

class CGIStudio3DPlayer {
  constructor() {
    this.mountEl = null;
    this.displayCanvas = null;
    this.displayCtx = null;
    this.glCanvas = null;
    this.renderer = null;
    this.scene = null;
    this.camera = null;
    this.world = null;
    this.item = null;

    this.rafId = null;
    this.playing = false;
    this.recording = false;
    this.recorder = null;
    this.recordedChunks = [];
    this.ttsEnabled = false;
    this.sfx = createWebAudioSfx();

    this.sceneIdx = 0;
    this.sceneLocalT = 0;
    this.wordIdx = 0;
    this.words = [];
    this.wordTimer = 0;
    this.elapsed = 0;
    this.lastTs = 0;

    // Pro Motion Designer Features: Dual Mode (AI Cinema Pro Diorama vs 3D CGI), Safe Zone Overlay, Real Indonesian Neural Audio Sync!
    this.visualMode = 'cinema'; // 'cinema' | '3d'
    this.showSafeZone = false;
    this.cinemaImages = [];
    this.audioEl = null;
    this.audioTimeline = null;
    this.transitionFlash = 0;
    this.particles = Array.from({ length: 24 }, (_, i) => ({
      x: (i * 47) % W,
      y: (i * 89) % H,
      r: 1.8 + (i % 3) * 1.4,
      sp: 14 + (i % 5) * 9,
      ph: i * 0.7
    }));
  }

  destroyRenderer() {
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.audioEl) {
      this.audioEl.pause();
      this.audioEl = null;
    }
    if (this.renderer) {
      this.renderer.dispose();
      this.renderer = null;
    }
    this.scene = null;
    this.world = null;
  }

  _preloadCinemaFrames(item) {
    this.cinemaImages = [];
    if (!item) return;
    // Try loading up to 4 curated 9:16 AI Cinema Diorama frames for this episode
    if (item.id === 'anim-mina-padi-01') {
      ['01.jpg', '02.jpg', '03.jpg', '04.jpg'].forEach((fname) => {
        const im = new Image();
        im.src = `/assets/cinema/${item.id}/${fname}`;
        this.cinemaImages.push(im);
      });
      this.visualMode = 'cinema';
    } else {
      this.visualMode = '3d';
    }
  }

  setVisualMode(mode) {
    this.visualMode = mode === 'cinema' && this.cinemaImages.length ? 'cinema' : '3d';
    this.transitionFlash = 0.85;
    this._syncControls();
  }

  toggleSafeZone() {
    this.showSafeZone = !this.showSafeZone;
    this._syncControls();
  }

  attachAudioPack(voPack) {
    if (!voPack?.masterAudioUrl || !voPack?.timeline) return;
    this.audioTimeline = voPack.timeline;
    if (this.audioEl) {
      this.audioEl.pause();
    }
    this.audioEl = new Audio(voPack.masterAudioUrl);
    this.audioEl.preload = 'auto';
    this.audioEl.addEventListener('ended', () => {
      if (this.recording) this.stopRecording();
      this.stop();
    });
  }

  mount(container, item, initialScene = 0, modeOverride = null) {
    this.stop();
    this.mountEl = container;
    this.item = item;
    this.sceneIdx = initialScene;
    this.sceneLocalT = 1.4;
    this.wordIdx = 0;
    this.elapsed = 1.4;
    this.transitionFlash = 0;
    this.audioTimeline = item?.audioPack?.timeline || null;
    this._preloadCinemaFrames(item);
    if (modeOverride === '3d' || modeOverride === 'cinema') {
      this.visualMode = modeOverride === 'cinema' && this.cinemaImages.length ? 'cinema' : '3d';
    }
    if (item?.audioPack?.masterAudioUrl) {
      this.attachAudioPack(item.audioPack);
    }

    this.displayCanvas = container.querySelector('[data-cgi-canvas]');
    if (!this.displayCanvas) return;
    this.displayCanvas.width = W;
    this.displayCanvas.height = H;
    this.displayCtx = this.displayCanvas.getContext('2d');

    this.glCanvas = document.createElement('canvas');
    this.glCanvas.width = W;
    this.glCanvas.height = H;

    try {
      if (this.renderer) this.renderer.dispose();
      this.renderer = new THREE.WebGLRenderer({ canvas: this.glCanvas, antialias: true, preserveDrawingBuffer: true });
      this.renderer.setSize(W, H, false);
      this.renderer.setPixelRatio(1);
      this.renderer.shadowMap.enabled = true;

      this.scene = new THREE.Scene();
      this.camera = new THREE.PerspectiveCamera(45, W / H, 0.1, 110);
      const wt = pickWorldType(item);
      if (wt === 'roman') this.world = buildRomanCinema(this.scene);
      else if (wt === 'cyber') this.world = buildCyberCinema(this.scene);
      else this.world = buildMinaPadiCinema(this.scene);
    } catch (err) {
      this.displayCtx.fillStyle = '#101820';
      this.displayCtx.fillRect(0, 0, W, H);
      this.displayCtx.fillStyle = '#fff';
      this.displayCtx.font = '600 18px sans-serif';
      this.displayCtx.fillText(`WebGL error: ${err.message}`, 24, 120);
      return;
    }

    this._loadScene(this.sceneIdx, false);
    this.world.update(this.elapsed, this.sceneIdx, this.sceneLocalT, this.camera);
    this.renderer.render(this.scene, this.camera);
    this._renderCompositeFrame();
    this._syncControls();
    this._startLoop();
  }

  _startLoop() {
    if (this.rafId) return;
    this.lastTs = performance.now();
    const tick = (now) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTs) / 1000));
      this.lastTs = now;
      this.elapsed += this.playing ? dt : dt * 0.7;
      this.sceneLocalT += this.playing ? dt : dt * 0.4;
      if (this.transitionFlash > 0) this.transitionFlash = Math.max(0, this.transitionFlash - dt * 3.4);

      if (this.playing) {
        if (this.audioEl && this.audioTimeline && !this.audioEl.paused) {
          // Exact millisecond synchronization to REAL Indonesian Neural Voiceover (edge-tts)!
          const curT = this.audioEl.currentTime;
          const scList = this.audioTimeline.scenes || [];
          const activeSc = scList.find((s) => curT >= s.start && curT < s.end) || scList[scList.length - 1];
          if (activeSc && activeSc.sceneIdx !== this.sceneIdx) {
            this.sceneIdx = activeSc.sceneIdx;
            this._loadScene(this.sceneIdx, false);
            this.transitionFlash = 0.85;
          }
          if (activeSc?.words?.length) {
            this.words = activeSc.words.map((w) => w.word);
            let wIdx = 0;
            for (let i = 0; i < activeSc.words.length; i++) {
              if (curT >= activeSc.words[i].start) wIdx = i;
            }
            this.wordIdx = wIdx;
          }
        } else {
          this.wordTimer += dt;
          if (this.wordTimer >= 0.31) {
            this.wordTimer = 0;
            this.wordIdx++;
            const scenes = this.item?.animationPack?.scenes || [];
            if (this.wordIdx >= this.words.length && scenes.length) {
              if (this.recording && this.sceneIdx === scenes.length - 1) {
                this.stopRecording();
                this.stop();
              } else {
                this.sceneIdx = (this.sceneIdx + 1) % scenes.length;
                this._loadScene(this.sceneIdx, true);
                this.transitionFlash = 0.85;
              }
            }
          }
        }
      }

      if (this.visualMode === '3d' && this.world && this.renderer && this.scene && this.camera) {
        this.world.update(this.elapsed, this.sceneIdx, this.sceneLocalT, this.camera);
        this.renderer.render(this.scene, this.camera);
      }
      this._renderCompositeFrame();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  _loadScene(idx, withAudio) {
    const scenes = this.item?.animationPack?.scenes || [];
    const sc = scenes[idx];
    if (!sc) return;
    const cleanVo = String(sc.vo || '').replace(/^["“]|["”]$/g, '').trim();
    this.words = cleanVo.split(/\s+/).filter(Boolean);
    this.wordIdx = 0;
    this.wordTimer = 0;
    this.sceneLocalT = 0;

    if (this.mountEl) {
      const prog = this.mountEl.querySelector('[data-animatic-progress]');
      if (prog) {
        prog.innerHTML = scenes
          .map((_, i) => `<button type="button" class="animatic-seg ${i === idx ? 'active' : i < idx ? 'done' : ''}" data-animatic-jump="${i}" aria-label="Scene ${i + 1}"></button>`)
          .join('');
      }
    }

    if (withAudio) {
      this.sfx.playCue(idx === 0 ? 'splash' : idx === scenes.length - 1 ? 'chime' : 'pop');
      if (this.ttsEnabled) this._speak(cleanVo);
    }
  }

  _drawProMotionGraphics(ctx) {
    // Spring overshoot curve (After Effects easeOutBack feel!)
    const p = Math.min(1, this.sceneLocalT / 0.55);
    const c1 = 1.70158;
    const c3 = c1 + 1;
    const spring = 1 + c3 * Math.pow(p - 1, 3) + c1 * Math.pow(p - 1, 2);

    const wt = pickWorldType(this.item);
    let badgeTitle = '';
    let badgeValue = '';
    let badgeAccent = '#FACC15';
    let barPct = null;

    if (wt === 'minapadi') {
      const map = [
        { t: 'EKOLOGI NUSANTARA', v: 'PANEN IKAN DI SAWAH', c: '#FACC15' },
        { t: 'TAHAP AWAL', v: 'USIA PADI 7 HARI', c: '#38BDF8' },
        { t: 'KONFLIK CERITA', v: '"SAWAH JADI KOLAM?!"', c: '#FB923C' },
        { t: 'SAWAH KONVENSIONAL', v: 'SEMPROT KIMIA / MINGGU', c: '#F87171' },
        { t: 'MEKANISME ALAMI', v: 'HAMA → PAKAN IKAN', c: '#34D399' },
        { t: 'FAKTA 1.000+ TAHUN', v: 'OBAT HAMA -66%', c: '#34D399', bar: 0.34 },
        { t: 'MUSIM BERIKUTNYA', v: 'JURAGAN IKUT MINA PADI', c: '#FACC15' },
        { t: 'ATURAN EMAS', v: '✕ STOP PESTISIDA KIMIA', c: '#F87171' }
      ];
      const info = map[this.sceneIdx % map.length];
      badgeTitle = info.t;
      badgeValue = info.v;
      badgeAccent = info.c;
      barPct = info.bar ?? null;
    } else if (wt === 'roman') {
      const map = [
        { t: 'PERBANDINGAN NYATA', v: '2.000 THN VS 50 THN', c: '#FACC15' },
        { t: 'MITOS LAMA', v: 'BINTIK KAPUR "GAGAL"?', c: '#FB923C' },
        { t: 'RISET MIT 2023', v: 'KRISTAL SELF-HEALING', c: '#38BDF8', bar: 0.94 },
        { t: 'MASA DEPAN', v: 'BETON RAMAH IKLIM', c: '#34D399' }
      ];
      const info = map[this.sceneIdx % map.length];
      badgeTitle = info.t;
      badgeValue = info.v;
      badgeAccent = info.c;
      barPct = info.bar ?? null;
    } else {
      badgeTitle = 'CYBERBYTE VISUAL';
      badgeValue = this.sceneIdx >= 2 ? 'HTTPONLY + HSTS AKTIF' : 'SESSION COOKIE ALERT';
      badgeAccent = this.sceneIdx >= 2 ? '#34D399' : '#FB923C';
    }

    // Vox/Kurzgesagt Floating Editorial Graphic Card inside Upper-Center Safe Box (y = 115..195 on 960px!)
    ctx.save();
    ctx.translate(W * 0.45, 138);
    ctx.scale(spring, spring);
    ctx.translate(-W * 0.45, -138);

    const cardW = 356;
    const cardH = barPct !== null ? 86 : 66;
    const cardX = (W - cardW) / 2 - 14; // slightly left-centered to avoid right-side TikTok icon stack!
    const cardY = 108;

    ctx.fillStyle = 'rgba(14, 21, 29, 0.84)';
    ctx.strokeStyle = badgeAccent;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(cardX, cardY, cardW, cardH, 16);
    ctx.fill();
    ctx.stroke();

    // Accent dot + editorial category tag
    ctx.fillStyle = badgeAccent;
    ctx.beginPath();
    ctx.arc(cardX + 20, cardY + 21, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = '700 12.5px "JetBrains Mono", Consolas, monospace';
    ctx.fillStyle = '#CBD5E1';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(badgeTitle, cardX + 32, cardY + 21);

    // Bold graphic stat value
    ctx.font = '800 22px "Plus Jakarta Sans", "Segoe UI", sans-serif';
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(badgeValue, cardX + 18, cardY + 48);

    // Animated Data Bar (e.g. Pesticide shrinking to 34%!)
    if (barPct !== null) {
      const bx = cardX + 18;
      const by = cardY + 67;
      const bw = cardW - 36;
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, 9, 5);
      ctx.fill();
      const animFill = Math.max(barPct, 1 - (1 - barPct) * Math.min(1, this.sceneLocalT * 0.7));
      ctx.fillStyle = badgeAccent;
      ctx.beginPath();
      ctx.roundRect(bx, by, bw * animFill, 9, 5);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawSafeZoneGuide(ctx) {
    ctx.save();
    // Red hatched overlays showing exact TikTok / IG Reels / Shorts UI dead zones
    ctx.fillStyle = 'rgba(239, 68, 68, 0.24)';
    ctx.fillRect(0, 0, W, 102); // Top search/tabs bar
    ctx.fillRect(W - 84, 102, 84, H - 102); // Right like/comment/share buttons
    ctx.fillRect(0, H - 196, W - 84, 196); // Bottom caption/handle bar
    ctx.strokeStyle = '#34D399';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);
    ctx.strokeRect(18, 102, W - 102, H - 298);
    ctx.font = '700 12px "JetBrains Mono", Consolas, monospace';
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText('SAFE ZONE TIKTOK / REELS / SHORTS', 26, 120);
    ctx.restore();
  }

  _renderCompositeFrame() {
    if (!this.displayCtx) return;
    const ctx = this.displayCtx;

    if (this.visualMode === 'cinema' && this.cinemaImages.length) {
      // AI Cinema Pro Diorama Mode: Smooth 60fps Ken Burns parallax zoom + gentle sunlit floating particles!
      const imgIdx = Math.floor((this.sceneIdx / Math.max(1, (this.item?.animationPack?.scenes?.length || 4))) * this.cinemaImages.length) % this.cinemaImages.length;
      const img = this.cinemaImages[imgIdx];
      if (img && img.complete && img.naturalWidth > 0) {
        const zoom = 1.04 + Math.sin(this.elapsed * 0.45 + imgIdx) * 0.045;
        const panX = Math.sin(this.elapsed * 0.35 + imgIdx) * 14;
        const panY = Math.cos(this.elapsed * 0.3 + imgIdx) * 10;
        const dw = W * zoom;
        const dh = H * zoom;
        ctx.drawImage(img, (W - dw) / 2 + panX, (H - dh) / 2 + panY, dw, dh);
      } else {
        ctx.fillStyle = '#101820';
        ctx.fillRect(0, 0, W, H);
      }
      // Subtle sunlit ambient dust/water sparkle motes (prevents static-image feel!)
      ctx.save();
      for (const pt of this.particles) {
        const py = (pt.y - this.elapsed * pt.sp) % H;
        const fy = py < 0 ? py + H : py;
        const fx = pt.x + Math.sin(this.elapsed * 1.2 + pt.ph) * 14;
        ctx.fillStyle = `rgba(255, 248, 214, ${(0.25 + 0.35 * Math.abs(Math.sin(this.elapsed * 2 + pt.ph))).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(fx, fy, pt.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    } else if (this.glCanvas) {
      ctx.drawImage(this.glCanvas, 0, 0, W, H);
    }

    // Subtle bottom cinematic contrast scrim so captions pop with >= 12:1 contrast
    const grad = ctx.createLinearGradient(0, H * 0.58, 0, H);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, 'rgba(8,12,18,0.68)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, H * 0.58, W, H * 0.42);

    // Vox / Kurzgesagt Pro Motion Graphics Callout Card
    this._drawProMotionGraphics(ctx);

    // Center-Safe-Zone Viral Yellow/White Karaoke Subtitles (y = 71% = well above TikTok/Reels bottom 20% UI dead zone!)
    if (this.words.length) {
      const windowSize = 3;
      const chunkStart = Math.floor(this.wordIdx / windowSize) * windowSize;
      const slice = this.words.slice(chunkStart, chunkStart + windowSize);
      const yBase = H * 0.71;

      ctx.save();
      ctx.font = '800 38px "Plus Jakarta Sans", "Segoe UI", sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round';

      const gap = 11;
      const widths = slice.map((w) => ctx.measureText(w).width);
      const totalW = widths.reduce((a, b) => a + b, 0) + gap * (slice.length - 1);
      // Center slightly within horizontal safe area (left of right-edge TikTok buttons!)
      let cursorX = Math.max(24, ((W - 54) - totalW) / 2);

      slice.forEach((w, i) => {
        const isCurrent = chunkStart + i === this.wordIdx;
        ctx.lineWidth = 9;
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.94)';
        ctx.strokeText(w, cursorX, yBase);
        ctx.fillStyle = isCurrent ? '#FACC15' : '#FFFFFF';
        ctx.fillText(w, cursorX, yBase);
        cursorX += widths[i] + gap;
      });
      ctx.restore();
    }

    // Smooth Whip-Flash Transition Wipe between shots
    if (this.transitionFlash > 0.01) {
      ctx.fillStyle = `rgba(255, 252, 242, ${(this.transitionFlash * 0.42).toFixed(2)})`;
      ctx.fillRect(0, 0, W, H);
    }

    if (this.showSafeZone) {
      this._drawSafeZoneGuide(ctx);
    }
  }

  _speak(text) {
    try {
      if (!('speechSynthesis' in window)) return;
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'id-ID';
      u.rate = 1.08;
      window.speechSynthesis.speak(u);
    } catch {}
  }

  togglePlay(item) {
    if (item && this.item?.id !== item.id) this.mount(this.mountEl, item, 0);
    this.playing = !this.playing;
    if (this.playing) {
      if (this.audioEl) {
        this.audioEl.currentTime = 0;
        this.audioEl.play().catch(() => {});
      }
      this._loadScene(this.sceneIdx, !this.audioEl);
    } else {
      if (this.audioEl) this.audioEl.pause();
      try { window.speechSynthesis?.cancel(); } catch {}
    }
    this._syncControls();
  }

  stop() {
    this.playing = false;
    if (this.audioEl) {
      this.audioEl.pause();
      this.audioEl.currentTime = 0;
    }
    try { window.speechSynthesis?.cancel(); } catch {}
    this._syncControls();
  }

  jumpScene(idx) {
    const scenes = this.item?.animationPack?.scenes || [];
    if (!scenes.length) return;
    this.sceneIdx = ((idx % scenes.length) + scenes.length) % scenes.length;
    this._loadScene(this.sceneIdx, this.playing);
    this.sceneLocalT = 1.8;
  }

  toggleTts() {
    this.ttsEnabled = !this.ttsEnabled;
    if (!this.ttsEnabled) { try { window.speechSynthesis?.cancel(); } catch {} }
    this._syncControls();
  }

  startRecording() {
    if (!this.displayCanvas || typeof MediaRecorder === 'undefined') {
      throw new Error('Browser tidak mendukung MediaRecorder canvas.');
    }
    const stream = this.displayCanvas.captureStream(30);
    const mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp9') ? 'video/webm;codecs=vp9' : 'video/webm';
    this.recordedChunks = [];
    this.recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 5000000 });
    this.recorder.ondataavailable = (e) => { if (e.data && e.data.size > 0) this.recordedChunks.push(e.data); };
    this.recorder.onstop = () => {
      const blob = new Blob(this.recordedChunks, { type: mime });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${this.item?.id || 'ai-studio-hq'}-3d-cgi-9x16.webm`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      this.recording = false;
      this._syncControls();
    };
    this.sceneIdx = 0;
    this.wordIdx = 0;
    this.playing = true;
    this.recording = true;
    this._loadScene(0, true);
    this.recorder.start();
    this._syncControls();
  }

  stopRecording() {
    if (this.recorder && this.recorder.state !== 'inactive') this.recorder.stop();
    this.recording = false;
    this._syncControls();
  }

  _syncControls() {
    if (!this.mountEl) return;
    const playBtn = this.mountEl.querySelector('[data-animatic-play]');
    const safeBtn = this.mountEl.querySelector('[data-toggle-safezone]');
    const recBtn = this.mountEl.querySelector('[data-animatic-record]');
    if (playBtn) playBtn.textContent = this.playing ? 'Pause Preview' : (this.audioEl ? 'Play + VO Indonesia' : 'Play Preview 9:16');
    if (safeBtn) {
      safeBtn.classList.toggle('btn-sage', this.showSafeZone);
      safeBtn.classList.toggle('btn-secondary', !this.showSafeZone);
    }
    this.mountEl.querySelectorAll('[data-visual-mode]').forEach((b) => {
      b.classList.toggle('active', b.dataset.visualMode === this.visualMode);
    });
    if (recBtn) {
      recBtn.textContent = this.recording ? 'Stop & Unduh .webm' : 'Rekam Kanvas (.webm)';
      recBtn.classList.toggle('btn-primary', this.recording);
      recBtn.classList.toggle('btn-secondary', !this.recording);
    }
  }
}

export const cgiStudio3d = new CGIStudio3DPlayer();
