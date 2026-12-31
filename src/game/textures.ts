import * as THREE from 'three';

export interface MaterialTextureSet {
  cabookMap: THREE.CanvasTexture;
  cabookBump: THREE.CanvasTexture;
  grassMap: THREE.CanvasTexture;
  clayWallMap: THREE.CanvasTexture;
  clayBump: THREE.CanvasTexture;
  thatchMap: THREE.CanvasTexture;
  woodMap: THREE.CanvasTexture;
  woodBump: THREE.CanvasTexture;
  barkMap: THREE.CanvasTexture;
  contactShadowMap: THREE.CanvasTexture;
  flameMap: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

// Deterministic pseudo-random for reproducible crisp procedural textures
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function configureTexture(
  tex: THREE.CanvasTexture,
  isColor: boolean,
  repeatX: number,
  repeatY: number,
  maxAniso: number
): THREE.CanvasTexture {
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = Math.min(8, Math.max(1, maxAniso));
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures(maxAniso: number): MaterialTextureSet {
  const rand = mulberry32(19480204);

  // 1. Sri Lankan laterite (cabook) dirt path
  const [cabookC, cabookCtx] = makeCanvas(256);
  const [cabookBC, cabookBCtx] = makeCanvas(256);
  cabookCtx.fillStyle = '#6c3824';
  cabookCtx.fillRect(0, 0, 256, 256);
  cabookBCtx.fillStyle = '#808080';
  cabookBCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1800; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const r = 1 + rand() * 4.5;
    const tone = Math.floor(rand() * 40);
    cabookCtx.fillStyle =
      rand() > 0.45
        ? `rgba(${96 + tone}, ${45 + Math.floor(tone * 0.5)}, ${28 + Math.floor(tone * 0.4)}, 0.42)`
        : `rgba(${52 + tone}, ${28 + Math.floor(tone * 0.4)}, ${18 + Math.floor(tone * 0.3)}, 0.45)`;
    cabookCtx.beginPath();
    cabookCtx.arc(x, y, r, 0, Math.PI * 2);
    cabookCtx.fill();

    const bv = Math.floor(85 + rand() * 140);
    cabookBCtx.fillStyle = `rgba(${bv},${bv},${bv},0.35)`;
    cabookBCtx.beginPath();
    cabookBCtx.arc(x, y, r, 0, Math.PI * 2);
    cabookBCtx.fill();
  }
  const cabookMap = configureTexture(new THREE.CanvasTexture(cabookC), true, 12, 12, maxAniso);
  const cabookBump = configureTexture(new THREE.CanvasTexture(cabookBC), false, 12, 12, maxAniso);

  // 2. Damp tropical estate grass & leaf litter
  const [grassC, grassCtx] = makeCanvas(256);
  grassCtx.fillStyle = '#24311c';
  grassCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2400; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const w = 1 + rand() * 3;
    const h = 4 + rand() * 10;
    const gPick = rand();
    if (gPick < 0.7) {
      grassCtx.fillStyle = `rgba(${28 + Math.floor(rand() * 34)}, ${48 + Math.floor(rand() * 38)}, ${22 + Math.floor(rand() * 18)}, 0.55)`;
    } else if (gPick < 0.9) {
      grassCtx.fillStyle = `rgba(${58 + Math.floor(rand() * 28)}, ${46 + Math.floor(rand() * 20)}, ${24 + Math.floor(rand() * 12)}, 0.42)`;
    } else {
      grassCtx.fillStyle = `rgba(${18 + Math.floor(rand() * 12)}, ${28 + Math.floor(rand() * 14)}, ${14 + Math.floor(rand() * 10)}, 0.5)`;
    }
    grassCtx.save();
    grassCtx.translate(x, y);
    grassCtx.rotate((rand() - 0.5) * 0.9);
    grassCtx.fillRect(-w * 0.5, -h * 0.5, w, h);
    grassCtx.restore();
  }
  const grassMap = configureTexture(new THREE.CanvasTexture(grassC), true, 18, 18, maxAniso);

  // 3. Weathered clay plaster wall (wattle & daub / lime-washed walauwa)
  const [clayC, clayCtx] = makeCanvas(256);
  const [clayBC, clayBCtx] = makeCanvas(256);
  clayCtx.fillStyle = '#8b7359';
  clayCtx.fillRect(0, 0, 256, 256);
  clayBCtx.fillStyle = '#888888';
  clayBCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 650; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const r = 4 + rand() * 18;
    const dark = rand() > 0.5;
    clayCtx.fillStyle = dark ? 'rgba(48, 36, 26, 0.14)' : 'rgba(165, 144, 114, 0.13)';
    clayCtx.beginPath();
    clayCtx.arc(x, y, r, 0, Math.PI * 2);
    clayCtx.fill();

    const bv = dark ? 95 : 155;
    clayBCtx.fillStyle = `rgba(${bv},${bv},${bv},0.16)`;
    clayBCtx.beginPath();
    clayBCtx.arc(x, y, r * 0.8, 0, Math.PI * 2);
    clayBCtx.fill();
  }
  // Monsoon damp stain near bottom
  const grad = clayCtx.createLinearGradient(0, 175, 0, 256);
  grad.addColorStop(0, 'rgba(30, 34, 22, 0)');
  grad.addColorStop(1, 'rgba(28, 32, 20, 0.55)');
  clayCtx.fillStyle = grad;
  clayCtx.fillRect(0, 175, 256, 81);

  const clayWallMap = configureTexture(new THREE.CanvasTexture(clayC), true, 2, 1, maxAniso);
  const clayBump = configureTexture(new THREE.CanvasTexture(clayBC), false, 2, 1, maxAniso);

  // 4. Cadjan thatched coconut-leaf roof
  const [thatchC, thatchCtx] = makeCanvas(256);
  thatchCtx.fillStyle = '#4e3c24';
  thatchCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 2) {
    const shade = Math.floor((rand() - 0.5) * 32);
    thatchCtx.fillStyle = `rgb(${84 + shade}, ${64 + Math.floor(shade * 0.8)}, ${38 + Math.floor(shade * 0.5)})`;
    thatchCtx.fillRect(0, y, 256, 2);
  }
  for (let i = 0; i < 900; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    thatchCtx.strokeStyle = rand() > 0.4 ? 'rgba(130, 102, 58, 0.45)' : 'rgba(36, 26, 14, 0.55)';
    thatchCtx.lineWidth = 1.2;
    thatchCtx.beginPath();
    thatchCtx.moveTo(x, y);
    thatchCtx.lineTo(x + (rand() - 0.5) * 18, y + 10 + rand() * 18);
    thatchCtx.stroke();
  }
  const thatchMap = configureTexture(new THREE.CanvasTexture(thatchC), true, 3, 2, maxAniso);

  // 5. Weathered jack/coconut timber planks
  const [woodC, woodCtx] = makeCanvas(256);
  const [woodBC, woodBCtx] = makeCanvas(256);
  woodCtx.fillStyle = '#4a311f';
  woodCtx.fillRect(0, 0, 256, 256);
  woodBCtx.fillStyle = '#7c7c7c';
  woodBCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 360; i++) {
    const y = rand() * 256;
    const shade = Math.floor((rand() - 0.5) * 28);
    woodCtx.fillStyle = `rgba(${72 + shade}, ${48 + Math.floor(shade * 0.7)}, ${30 + Math.floor(shade * 0.5)}, 0.55)`;
    woodCtx.fillRect(0, y, 256, 1 + rand() * 3);
    const bv = 100 + Math.floor(rand() * 80);
    woodBCtx.fillStyle = `rgba(${bv},${bv},${bv},0.4)`;
    woodBCtx.fillRect(0, y, 256, 1.5);
  }
  const woodMap = configureTexture(new THREE.CanvasTexture(woodC), true, 2, 2, maxAniso);
  const woodBump = configureTexture(new THREE.CanvasTexture(woodBC), false, 2, 2, maxAniso);

  // 6. Palm / rubber bark
  const [barkC, barkCtx] = makeCanvas(256);
  barkCtx.fillStyle = '#4e4135';
  barkCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 12) {
    barkCtx.fillStyle = 'rgba(26, 20, 14, 0.45)';
    barkCtx.fillRect(0, y, 256, 3);
    barkCtx.fillStyle = 'rgba(110, 96, 80, 0.25)';
    barkCtx.fillRect(0, y + 3, 256, 4);
  }
  for (let i = 0; i < 400; i++) {
    barkCtx.fillStyle = rand() > 0.5 ? 'rgba(32, 26, 18, 0.35)' : 'rgba(72, 78, 52, 0.25)';
    barkCtx.fillRect(rand() * 256, rand() * 256, 2 + rand() * 8, 8 + rand() * 20);
  }
  const barkMap = configureTexture(new THREE.CanvasTexture(barkC), true, 1, 5, maxAniso);

  // 7. Soft radial contact shadow disc
  const [shadC, shadCtx] = makeCanvas(128);
  const sg = shadCtx.createRadialGradient(64, 64, 8, 64, 64, 62);
  sg.addColorStop(0, 'rgba(0, 0, 0, 0.65)');
  sg.addColorStop(0.55, 'rgba(0, 0, 0, 0.32)');
  sg.addColorStop(1, 'rgba(0, 0, 0, 0)');
  shadCtx.fillStyle = sg;
  shadCtx.fillRect(0, 0, 128, 128);
  const contactShadowMap = new THREE.CanvasTexture(shadC);
  contactShadowMap.colorSpace = THREE.SRGBColorSpace;

  // 8. Soft glow / flame sprite
  const [flC, flCtx] = makeCanvas(64);
  const fg = flCtx.createRadialGradient(32, 32, 2, 32, 32, 30);
  fg.addColorStop(0, 'rgba(255, 244, 196, 1)');
  fg.addColorStop(0.35, 'rgba(255, 165, 58, 0.85)');
  fg.addColorStop(0.75, 'rgba(196, 68, 18, 0.25)');
  fg.addColorStop(1, 'rgba(0, 0, 0, 0)');
  flCtx.fillStyle = fg;
  flCtx.fillRect(0, 0, 64, 64);
  const flameMap = new THREE.CanvasTexture(flC);
  flameMap.colorSpace = THREE.SRGBColorSpace;

  return {
    cabookMap,
    cabookBump,
    grassMap,
    clayWallMap,
    clayBump,
    thatchMap,
    woodMap,
    woodBump,
    barkMap,
    contactShadowMap,
    flameMap,
    dispose: () => {
      cabookMap.dispose();
      cabookBump.dispose();
      grassMap.dispose();
      clayWallMap.dispose();
      clayBump.dispose();
      thatchMap.dispose();
      woodMap.dispose();
      woodBump.dispose();
      barkMap.dispose();
      contactShadowMap.dispose();
      flameMap.dispose();
    },
  };
}
