import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { MaterialTextureSet } from './textures';

/**
 * Optional safe GLTF loader hook with graceful procedural fallback.
 * Never throws or crashes on 404/CORS failure.
 */
export async function loadOptionalModel(
  url: string | null,
  fallbackBuilder: () => THREE.Group
): Promise<THREE.Group> {
  if (!url) return fallbackBuilder();
  try {
    const loader = new GLTFLoader();
    const gltf = await loader.loadAsync(url);
    return gltf.scene;
  } catch {
    return fallbackBuilder();
  }
}

export function createContactShadow(
  textures: MaterialTextureSet,
  radius: number,
  opacity = 0.48
): THREE.Mesh {
  const geo = new THREE.CircleGeometry(radius, 20);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    map: textures.contactShadowMap,
    transparent: true,
    opacity,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0.025;
  mesh.renderOrder = 1;
  return mesh;
}

export function createCoconutPalm(
  textures: MaterialTextureSet,
  height = 9.5,
  bend = 0.9
): THREE.Group {
  const group = new THREE.Group();

  const trunkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(bend * 0.25, height * 0.35, bend * 0.1),
    new THREE.Vector3(bend * 0.72, height * 0.7, -bend * 0.08),
    new THREE.Vector3(bend, height, 0),
  ]);
  const trunkGeo = new THREE.TubeGeometry(trunkCurve, 12, 0.24, 7, false);
  const pos = trunkGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const yNorm = THREE.MathUtils.clamp(pos.getY(i) / height, 0, 1);
    const shrink = 1 - yNorm * 0.42;
    const center = trunkCurve.getPoint(yNorm);
    pos.setX(i, center.x + (pos.getX(i) - center.x) * shrink);
    pos.setZ(i, center.z + (pos.getZ(i) - center.z) * shrink);
  }
  trunkGeo.computeVertexNormals();

  const trunkMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.barkMap,
    roughness: 0.92,
    metalness: 0.02,
  });
  const trunk = new THREE.Mesh(trunkGeo, trunkMat);
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  group.add(trunk);

  // Crown cluster
  const crown = new THREE.Group();
  crown.position.set(bend, height, 0);
  crown.name = 'crown';

  const nutMat = new THREE.MeshStandardMaterial({ color: 0x4f3b1f, roughness: 0.72, metalness: 0.04 });
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const nut = new THREE.Mesh(new THREE.SphereGeometry(0.18, 7, 6), nutMat);
    nut.position.set(Math.cos(a) * 0.24, -0.22, Math.sin(a) * 0.24);
    crown.add(nut);
  }

  const frondShape = new THREE.Shape();
  frondShape.moveTo(0, 0);
  frondShape.quadraticCurveTo(1.1, 0.55, 2.2, 0.34);
  frondShape.quadraticCurveTo(3.15, 0.14, 3.6, -0.02);
  frondShape.quadraticCurveTo(3.0, -0.22, 2.1, -0.36);
  frondShape.quadraticCurveTo(1.0, -0.5, 0, 0);
  const frondGeo = new THREE.ShapeGeometry(frondShape, 8);
  // Natural tropical downward arch along frond length
  const fPos = frondGeo.attributes.position;
  for (let i = 0; i < fPos.count; i++) {
    const x = fPos.getX(i);
    const y = fPos.getY(i);
    fPos.setZ(i, -x * x * 0.16 - Math.abs(y) * 0.18);
  }
  frondGeo.computeVertexNormals();

  const frondMat = new THREE.MeshStandardMaterial({
    color: 0x2f4d24,
    roughness: 0.72,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });

  const frondCount = 11;
  for (let i = 0; i < frondCount; i++) {
    const frond = new THREE.Mesh(frondGeo, frondMat);
    frond.rotation.order = 'YXZ';
    frond.rotation.y = (i / frondCount) * Math.PI * 2 + (i % 2) * 0.14;
    frond.rotation.x = Math.PI * 0.42;
    frond.rotation.z = -0.08 - (i % 3) * 0.14;
    frond.castShadow = true;
    crown.add(frond);
  }
  group.add(crown);
  return group;
}

export function createRubberTree(textures: MaterialTextureSet, scale = 1): THREE.Group {
  const group = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.barkMap,
    roughness: 0.9,
    metalness: 0.02,
  });

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18 * scale, 0.34 * scale, 4.4 * scale, 8), trunkMat);
  trunk.position.y = 2.2 * scale;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  group.add(trunk);

  // Tapping bowl & diagonal scar band (signature Sri Lankan rubber estate detail)
  const bowlMat = new THREE.MeshStandardMaterial({ color: 0x2c201a, roughness: 0.6, metalness: 0.08 });
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.11 * scale, 0.07 * scale, 0.13 * scale, 8), bowlMat);
  bowl.position.set(0.24 * scale, 1.05 * scale, 0);
  group.add(bowl);

  const canopyMat = new THREE.MeshStandardMaterial({
    color: 0x1e3319,
    roughness: 0.85,
    metalness: 0.0,
  });
  const offsets = [
    [0, 5.2, 0, 1.9],
    [-0.95, 4.7, 0.5, 1.35],
    [0.9, 4.85, -0.45, 1.4],
    [0.1, 4.5, 0.95, 1.25],
  ];
  offsets.forEach(([x, y, z, r]) => {
    const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(r * scale, 0), canopyMat);
    puff.position.set(x * scale, y * scale, z * scale);
    puff.scale.y = 0.72;
    puff.castShadow = true;
    group.add(puff);
  });

  return group;
}

export function createClayHut(textures: MaterialTextureSet): THREE.Group {
  const group = new THREE.Group();

  const plinthMat = new THREE.MeshStandardMaterial({
    color: 0x5d3524,
    roughness: 0.92,
    metalness: 0.02,
  });
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(6.6, 0.42, 5.4), plinthMat);
  plinth.position.y = 0.21;
  plinth.receiveShadow = true;
  plinth.castShadow = true;
  group.add(plinth);

  const wallMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.clayWallMap,
    bumpMap: textures.clayBump,
    bumpScale: 0.06,
    roughness: 0.95,
    metalness: 0.01,
  });
  const walls = new THREE.Mesh(new THREE.BoxGeometry(5.6, 2.75, 4.3), wallMat);
  walls.position.set(0, 1.78, -0.2);
  walls.castShadow = true;
  walls.receiveShadow = true;
  group.add(walls);

  // Dark wooden doorway recessed inside front face
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.woodMap,
    bumpMap: textures.woodBump,
    bumpScale: 0.05,
    roughness: 0.78,
    metalness: 0.04,
  });
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.15, 2.0, 0.14), woodMat);
  door.position.set(0, 1.42, 1.97);
  group.add(door);

  const frameTop = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.14, 0.22), woodMat);
  frameTop.position.set(0, 2.45, 2.0);
  group.add(frameTop);

  // Verandah wooden pillars
  for (const px of [-2.4, -1.1, 1.1, 2.4]) {
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 2.4, 7), woodMat);
    pillar.position.set(px, 1.62, 2.45);
    pillar.castShadow = true;
    group.add(pillar);
  }

  // Faint warm oil-lamp window glow
  const winGlowMat = new THREE.MeshStandardMaterial({
    color: 0xffb156,
    emissive: 0xff8c2b,
    emissiveIntensity: 1.6,
    roughness: 0.35,
  });
  const win = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.72, 0.08), winGlowMat);
  win.position.set(-1.65, 1.85, 1.96);
  group.add(win);

  // Sloped cadjan thatched gable roof (4-sided pyramid overhang)
  const roofMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.thatchMap,
    roughness: 0.96,
    metalness: 0.0,
  });
  const roof = new THREE.Mesh(new THREE.ConeGeometry(5.15, 2.35, 4), roofMat);
  roof.rotation.y = Math.PI * 0.25;
  roof.scale.set(1.12, 1, 0.98);
  roof.position.set(0, 4.18, 0.18);
  roof.castShadow = true;
  roof.receiveShadow = true;
  group.add(roof);

  // Roof ridge beam
  const ridge = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 2.4, 6), woodMat);
  ridge.rotation.z = Math.PI * 0.5;
  ridge.position.set(0, 5.26, 0.18);
  group.add(ridge);

  // Clay water pot (kalaya) on verandah corner
  const potMat = new THREE.MeshStandardMaterial({ color: 0x8d482a, roughness: 0.82, metalness: 0.03 });
  const pot = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), potMat);
  pot.position.set(2.05, 0.65, 2.1);
  group.add(pot);

  return group;
}

export function createPandamTorch(
  textures: MaterialTextureSet,
  withPointLight = true
): { group: THREE.Group; flame: THREE.Sprite; light: THREE.PointLight | null } {
  const group = new THREE.Group();

  const poleMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.woodMap,
    roughness: 0.88,
    metalness: 0.05,
  });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.065, 1.85, 7), poleMat);
  pole.position.y = 0.925;
  pole.castShadow = true;
  group.add(pole);

  const cupMat = new THREE.MeshStandardMaterial({
    color: 0x7b5626,
    roughness: 0.36,
    metalness: 0.72,
  });
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.07, 0.16, 8), cupMat);
  cup.position.y = 1.88;
  group.add(cup);

  const clothMat = new THREE.MeshStandardMaterial({
    color: 0x2a1812,
    roughness: 0.95,
    emissive: 0x992e0a,
    emissiveIntensity: 0.8,
  });
  const wick = new THREE.Mesh(new THREE.SphereGeometry(0.09, 7, 6), clothMat);
  wick.position.y = 1.98;
  group.add(wick);

  const spriteMat = new THREE.SpriteMaterial({
    map: textures.flameMap,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const flame = new THREE.Sprite(spriteMat);
  flame.position.y = 2.22;
  flame.scale.set(0.68, 0.92, 1);
  group.add(flame);

  let light: THREE.PointLight | null = null;
  if (withPointLight) {
    light = new THREE.PointLight(0xff9c42, 4.6, 17, 1.6);
    light.position.y = 2.25;
    group.add(light);
  }

  return { group, flame, light };
}

export function createWoodenPen(
  textures: MaterialTextureSet,
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number
): THREE.Group {
  const group = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.woodMap,
    bumpMap: textures.woodBump,
    bumpScale: 0.05,
    roughness: 0.9,
    metalness: 0.03,
  });

  const postGeo = new THREE.CylinderGeometry(0.09, 0.11, 1.48, 6);
  const railGeo = new THREE.BoxGeometry(1, 0.1, 0.09);

  const buildFenceSegment = (x1: number, z1: number, x2: number, z2: number) => {
    const len = Math.hypot(x2 - x1, z2 - z1);
    const steps = Math.max(1, Math.round(len / 2.2));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const post = new THREE.Mesh(postGeo, woodMat);
      post.position.set(THREE.MathUtils.lerp(x1, x2, t), 0.74, THREE.MathUtils.lerp(z1, z2, t));
      post.castShadow = true;
      group.add(post);
    }
    const angle = Math.atan2(x2 - x1, z2 - z1);
    for (const ry of [0.5, 0.98]) {
      const rail = new THREE.Mesh(railGeo, woodMat);
      rail.scale.x = len;
      rail.position.set((x1 + x2) * 0.5, ry, (z1 + z2) * 0.5);
      rail.rotation.y = angle + Math.PI * 0.5;
      rail.castShadow = true;
      group.add(rail);
    }
  };

  // Back, left, right, and wide front gate opening centered around x = -6
  buildFenceSegment(minX, minZ, maxX, minZ);
  buildFenceSegment(minX, minZ, minX, maxZ);
  buildFenceSegment(maxX, minZ, maxX, maxZ);
  buildFenceSegment(minX, maxZ, minX + 2.6, maxZ);
  buildFenceSegment(maxX - 2.6, maxZ, maxX, maxZ);

  // Subtle hay bed inside pen for clear visual landmark
  const hayMat = new THREE.MeshStandardMaterial({
    color: 0x7b6330,
    roughness: 0.96,
    metalness: 0,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const hay = new THREE.Mesh(
    new THREE.PlaneGeometry((maxX - minX) * 0.85, (maxZ - minZ) * 0.82),
    hayMat
  );
  hay.rotation.x = -Math.PI * 0.5;
  hay.position.set((minX + maxX) * 0.5, 0.05, (minZ + maxZ) * 0.5);
  hay.receiveShadow = true;
  group.add(hay);

  // Two gate marker torches (emissive without extra point lights to stay within budget)
  const gateTorchL = createPandamTorch(textures, false);
  gateTorchL.group.position.set(minX + 2.6, 0, maxZ);
  group.add(gateTorchL.group);
  const gateTorchR = createPandamTorch(textures, true);
  gateTorchR.group.position.set(maxX - 2.6, 0, maxZ);
  group.add(gateTorchR.group);

  return group;
}

export function createCowModel(
  textures: MaterialTextureSet,
  coatHex = 0xc9b79c
): { group: THREE.Group; legs: THREE.Mesh[]; head: THREE.Group } {
  const group = new THREE.Group();
  group.add(createContactShadow(textures, 1.15, 0.45));

  const coatMat = new THREE.MeshStandardMaterial({
    color: coatHex,
    roughness: 0.86,
    metalness: 0.02,
  });
  const darkMat = new THREE.MeshStandardMaterial({
    color: 0x2c2017,
    roughness: 0.72,
    metalness: 0.05,
  });
  const hornMat = new THREE.MeshStandardMaterial({
    color: 0xd8cdb8,
    roughness: 0.48,
    metalness: 0.08,
  });

  // Body barrel + zebu shoulder hump (distinctive Sri Lankan village cow silhouette)
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.72, 1.48), coatMat);
  body.position.set(0, 1.02, 0);
  body.castShadow = true;
  group.add(body);

  const hump = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 7), coatMat);
  hump.scale.set(0.85, 0.9, 1.05);
  hump.position.set(0, 1.4, 0.42);
  group.add(hump);

  // Legs
  const legs: THREE.Mesh[] = [];
  const legGeo = new THREE.CylinderGeometry(0.085, 0.065, 0.76, 6);
  const legPos: [number, number][] = [
    [-0.24, 0.5],
    [0.24, 0.5],
    [-0.24, -0.5],
    [0.24, -0.5],
  ];
  legPos.forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(legGeo, coatMat);
    leg.position.set(lx, 0.38, lz);
    leg.castShadow = true;
    group.add(leg);
    legs.push(leg);
  });

  // Head + muzzle + ears + horns + brass neck bell
  const head = new THREE.Group();
  head.position.set(0, 1.24, 0.86);

  const skull = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.42, 0.54), coatMat);
  skull.castShadow = true;
  head.add(skull);

  const muzzle = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.24, 0.22), darkMat);
  muzzle.position.set(0, -0.09, 0.32);
  head.add(muzzle);

  for (const sx of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.09, 0.14), coatMat);
    ear.position.set(sx * 0.3, 0.08, -0.08);
    ear.rotation.z = sx * -0.35;
    head.add(ear);

    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.28, 6), hornMat);
    horn.position.set(sx * 0.16, 0.28, -0.08);
    horn.rotation.z = sx * -0.45;
    head.add(horn);
  }

  // Pale reflective eye glints so cattle read clearly in dusk/torchlight
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xf4df9c });
  for (const sx of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.032, 6, 6), eyeMat);
    eye.position.set(sx * 0.17, 0.07, 0.24);
    head.add(eye);
  }
  group.add(head);

  // Brass cowbell collar
  const bellMat = new THREE.MeshStandardMaterial({
    color: 0xd4a448,
    roughness: 0.28,
    metalness: 0.86,
  });
  const bell = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.16, 8), bellMat);
  bell.position.set(0, 0.72, 0.74);
  group.add(bell);

  // Tail
  const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.045, 0.65, 5), darkMat);
  tail.position.set(0, 0.78, -0.82);
  tail.rotation.x = 0.28;
  group.add(tail);

  return { group, legs, head };
}

export function createLeopardModel(textures: MaterialTextureSet): {
  group: THREE.Group;
  legs: THREE.Mesh[];
  eyes: THREE.Mesh[];
} {
  const group = new THREE.Group();
  group.add(createContactShadow(textures, 1.05, 0.55));

  const furMat = new THREE.MeshStandardMaterial({
    color: 0x221710,
    roughness: 0.8,
    metalness: 0.06,
  });
  const spotMat = new THREE.MeshStandardMaterial({
    color: 0x6b4720,
    roughness: 0.78,
    metalness: 0.04,
  });

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.46, 1.56), furMat);
  torso.position.set(0, 0.78, 0);
  torso.castShadow = true;
  group.add(torso);

  const shoulder = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.52, 0.62), spotMat);
  shoulder.position.set(0, 0.82, 0.42);
  group.add(shoulder);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.36, 0.46), furMat);
  head.position.set(0, 0.94, 0.92);
  group.add(head);

  const eyes: THREE.Mesh[] = [];
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xffb336 });
  for (const sx of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.16, 4), furMat);
    ear.position.set(sx * 0.16, 1.18, 0.86);
    group.add(ear);

    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.045, 7, 7), eyeMat);
    eye.position.set(sx * 0.13, 0.97, 1.15);
    group.add(eye);
    eyes.push(eye);
  }

  const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 1.1, 6), furMat);
  tail.position.set(0, 0.76, -1.16);
  tail.rotation.x = 1.18;
  group.add(tail);

  const legs: THREE.Mesh[] = [];
  const legGeo = new THREE.CylinderGeometry(0.075, 0.055, 0.66, 6);
  [
    [-0.2, 0.5],
    [0.2, 0.5],
    [-0.2, -0.52],
    [0.2, -0.52],
  ].forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(legGeo, furMat);
    leg.position.set(lx, 0.33, lz);
    group.add(leg);
    legs.push(leg);
  });

  return { group, legs, eyes };
}

export function createSpiritSilhouette(textures: MaterialTextureSet, colorHex = 0xd9d5cc): THREE.Group {
  const group = new THREE.Group();
  group.add(createContactShadow(textures, 0.85, 0.5));

  const robeMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    emissive: colorHex,
    emissiveIntensity: 0.22,
    roughness: 0.9,
    metalness: 0.0,
    transparent: true,
    opacity: 0.92,
  });
  const skirt = new THREE.Mesh(new THREE.ConeGeometry(0.46, 1.95, 10), robeMat);
  skirt.position.y = 1.0;
  group.add(skirt);

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 0.72, 8), robeMat);
  torso.position.y = 1.92;
  group.add(torso);

  const hairMat = new THREE.MeshStandardMaterial({ color: 0x0b0a0c, roughness: 0.95 });
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.21, 10, 8), hairMat);
  head.position.y = 2.42;
  group.add(head);

  const drape = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.9, 0.26), hairMat);
  drape.position.set(0, 2.08, -0.14);
  group.add(drape);

  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xffd8b0 });
  for (const sx of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.025, 5, 5), eyeMat);
    eye.position.set(sx * 0.07, 2.43, 0.19);
    group.add(eye);
  }

  return group;
}

export function createPickupItem(
  colorHex: number,
  label: 'lamp' | 'bell' | 'sigil'
): THREE.Group {
  const group = new THREE.Group();
  const brassMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    emissive: colorHex,
    emissiveIntensity: 0.55,
    roughness: 0.25,
    metalness: 0.85,
  });

  if (label === 'bell') {
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x45311d, roughness: 0.88 });
    const postL = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 2.4, 6), frameMat);
    postL.position.set(-0.65, 1.2, 0);
    const postR = postL.clone();
    postR.position.x = 0.65;
    const beam = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.16, 0.22), frameMat);
    beam.position.y = 2.4;
    const bell = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.48, 12), brassMat);
    bell.position.y = 1.9;
    group.add(postL, postR, beam, bell);
  } else if (label === 'sigil') {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.06, 8, 24), brassMat);
    ring.rotation.x = Math.PI * 0.5;
    ring.position.y = 0.08;
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), brassMat);
    core.position.y = 0.85;
    group.add(ring, core);
  } else {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.12, 10), brassMat);
    base.position.y = 0.06;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 0.52, 8), brassMat);
    stem.position.y = 0.36;
    const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), brassMat);
    bowl.scale.y = 0.42;
    bowl.position.y = 0.64;
    group.add(base, stem, bowl);
  }

  return group;
}

export function createBanyanTree(textures: MaterialTextureSet): THREE.Group {
  const group = new THREE.Group();
  const barkMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.barkMap,
    roughness: 0.92,
    metalness: 0.02,
  });
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 2.0, 6.2, 10), barkMat);
  trunk.position.y = 3.1;
  trunk.castShadow = true;
  group.add(trunk);

  // Aerial roots hanging around ancient banyan
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const root = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, 5.4, 6), barkMat);
    root.position.set(Math.cos(a) * 2.45, 2.7, Math.sin(a) * 2.45);
    root.rotation.z = Math.cos(a) * 0.16;
    group.add(root);
  }

  const leafMat = new THREE.MeshStandardMaterial({ color: 0x182b16, roughness: 0.9 });
  [
    [0, 6.8, 0, 4.6],
    [-2.5, 5.9, 1.5, 3.0],
    [2.6, 6.0, -1.2, 3.1],
    [0.5, 5.8, -2.5, 2.8],
  ].forEach(([x, y, z, r]) => {
    const c = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), leafMat);
    c.scale.y = 0.56;
    c.position.set(x, y, z);
    c.castShadow = true;
    group.add(c);
  });

  return group;
}

export function createWalauwaFacade(textures: MaterialTextureSet): THREE.Group {
  const group = new THREE.Group();
  const wallMat = new THREE.MeshStandardMaterial({
    color: 0xbcae97,
    map: textures.clayWallMap,
    bumpMap: textures.clayBump,
    bumpScale: 0.06,
    roughness: 0.9,
  });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x4b2f21, roughness: 0.78 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x5c2e20, roughness: 0.85 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(18, 5.4, 7.5), wallMat);
  body.position.y = 2.7;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // Colonial verandah columns
  for (let i = -3; i <= 3; i++) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 4.4, 10), wallMat);
    col.position.set(i * 2.5, 2.2, 5.2);
    col.castShadow = true;
    group.add(col);
  }

  const verandahDeck = new THREE.Mesh(new THREE.BoxGeometry(18.6, 0.65, 3.6), wallMat);
  verandahDeck.position.set(0, 0.32, 4.7);
  group.add(verandahDeck);

  const roofGeo = new THREE.ConeGeometry(13.6, 3.8, 4);
  roofGeo.rotateY(Math.PI * 0.25);
  const roof = new THREE.Mesh(roofGeo, roofMat);
  roof.scale.set(1.12, 1, 0.72);
  roof.position.set(0, 7.1, 0.9);
  roof.castShadow = true;
  roof.receiveShadow = true;
  group.add(roof);

  // Subtle upper fascia trim + warm window recesses
  const fascia = new THREE.Mesh(new THREE.BoxGeometry(19.2, 0.28, 10.6), trimMat);
  fascia.position.set(0, 5.25, 1.4);
  group.add(fascia);

  const winMat = new THREE.MeshStandardMaterial({
    color: 0x3b2416,
    emissive: 0x6b3a12,
    emissiveIntensity: 0.38,
    roughness: 0.6,
  });
  for (const wx of [-5.0, -2.5, 2.5, 5.0]) {
    const w = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.8, 0.14), winMat);
    w.position.set(wx, 2.5, 3.76);
    group.add(w);
  }

  const door = new THREE.Mesh(new THREE.BoxGeometry(2.2, 3.2, 0.25), trimMat);
  door.position.set(0, 1.9, 3.76);
  group.add(door);

  return group;
}

export function createEscapeLorry(textures: MaterialTextureSet): THREE.Group {
  const group = new THREE.Group();
  group.add(createContactShadow(textures, 3.2, 0.5));

  const cabMat = new THREE.MeshStandardMaterial({ color: 0x8f3320, roughness: 0.48, metalness: 0.25 });
  const bedMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: textures.woodMap, roughness: 0.88 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x181818, roughness: 0.92 });
  const headlightMat = new THREE.MeshBasicMaterial({ color: 0xfff0c2 });

  const cab = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.8, 1.8), cabMat);
  cab.position.set(0, 1.55, 1.45);
  cab.castShadow = true;
  group.add(cab);

  const bed = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.25, 3.4), bedMat);
  bed.position.set(0, 1.32, -1.2);
  bed.castShadow = true;
  group.add(bed);

  [
    [-1.12, 1.3],
    [1.12, 1.3],
    [-1.12, -1.7],
    [1.12, -1.7],
  ].forEach(([wx, wz]) => {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.34, 12), tireMat);
    wheel.rotation.z = Math.PI * 0.5;
    wheel.position.set(wx, 0.48, wz);
    group.add(wheel);
  });

  for (const hx of [-0.72, 0.72]) {
    const lamp = new THREE.Mesh(new THREE.CircleGeometry(0.22, 10), headlightMat);
    lamp.position.set(hx, 1.2, 2.37);
    group.add(lamp);
  }

  const beams = new THREE.SpotLight(0xffe9b5, 8, 28, Math.PI * 0.26, 0.6, 1.2);
  beams.position.set(0, 1.3, 2.4);
  beams.target.position.set(0, 0, 16);
  group.add(beams, beams.target);

  return group;
}
