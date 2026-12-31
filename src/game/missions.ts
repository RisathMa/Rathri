import * as THREE from 'three';
import {
  PEN_BOUNDS,
  WORLD_RADIUS,
  groundHeightAt,
} from './rules';
import {
  createBanyanTree,
  createClayHut,
  createCoconutPalm,
  createCowModel,
  createEscapeLorry,
  createLeopardModel,
  createPandamTorch,
  createPickupItem,
  createRubberTree,
  createSpiritSilhouette,
  createWalauwaFacade,
  createWoodenPen,
} from './props';
import type { MaterialTextureSet } from './textures';
import type { CircleCollider, CowState, MissionId, ThreatState, Vec2 } from './types';

export interface ActiveInteractable {
  id: string;
  label: string;
  x: number;
  z: number;
  radius: number;
  done: boolean;
  mesh: THREE.Group;
  kind: 'lamp' | 'bell' | 'sigil' | 'truck';
}

export interface TorchEntry {
  flame: THREE.Sprite;
  light: THREE.PointLight | null;
  baseIntensity: number;
  phase: number;
}

export interface CowEntity {
  state: CowState;
  group: THREE.Group;
  legs: THREE.Mesh[];
  head: THREE.Group;
}

export interface BuiltMissionWorld {
  missionId: MissionId;
  root: THREE.Group;
  colliders: CircleCollider[];
  spawn: { x: number; z: number; yaw: number };
  skyStart: number;
  skyEnd: number;
  fogDensityStart: number;
  fogDensityEnd: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensityStart: number;
  dirColor: number;
  dirIntensityStart: number;
  torches: TorchEntry[];
  swayingCrowns: { obj: THREE.Object3D; phase: number; amp: number }[];
  cows: CowEntity[];
  interactables: ActiveInteractable[];
  threat: {
    state: ThreatState;
    group: THREE.Group;
    legs?: THREE.Mesh[];
    patrolPoints: Vec2[];
  };
  bossEnemies?: {
    state: ThreatState;
    group: THREE.Group;
    legs?: THREE.Mesh[];
  }[];
  oilDrainRate: number;
  introCaption: string;
  dispose: () => void;
}

function makeTerrain(
  missionId: MissionId,
  textures: MaterialTextureSet,
  tintHex: number
): THREE.Mesh {
  const size = WORLD_RADIUS * 2.55;
  const segs = 46;
  const geo = new THREE.PlaneGeometry(size, size, segs, segs);
  geo.rotateX(-Math.PI * 0.5);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    pos.setY(i, groundHeightAt(x, z, missionId));
  }
  geo.computeVertexNormals();

  const mat = new THREE.MeshStandardMaterial({
    color: tintHex,
    map: missionId === 2 ? textures.clayWallMap : textures.grassMap,
    roughness: 0.94,
    metalness: 0.02,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  return mesh;
}

function makeCabookPath(
  missionId: MissionId,
  textures: MaterialTextureSet,
  width: number,
  length: number,
  curveAmp: number
): THREE.Mesh {
  const segs = 36;
  const geo = new THREE.PlaneGeometry(width, length, 4, segs);
  geo.rotateX(-Math.PI * 0.5);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const localX = pos.getX(i);
    const z = pos.getZ(i);
    const x = localX + Math.sin(z * 0.055) * curveAmp;
    pos.setX(i, x);
    pos.setY(i, groundHeightAt(x, z, missionId) + 0.045);
  }
  geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.cabookMap,
    bumpMap: textures.cabookBump,
    bumpScale: 0.08,
    roughness: 0.92,
    metalness: 0.02,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  return mesh;
}

function addNaturalPerimeter(
  root: THREE.Group,
  textures: MaterialTextureSet,
  missionId: MissionId,
  colliders: CircleCollider[],
  swayingCrowns: { obj: THREE.Object3D; phase: number; amp: number }[],
  count: number,
  radius: number
): void {
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + ((i * 37) % 10) * 0.02;
    const r = radius + ((i * 17) % 7) * 1.4;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const usePalm = i % 2 === 0;
    const tree = usePalm
      ? createCoconutPalm(textures, 8.2 + (i % 4) * 1.1, (i % 2 === 0 ? 1 : -1) * 0.85)
      : createRubberTree(textures, 0.92 + (i % 3) * 0.14);
    tree.position.set(x, groundHeightAt(x, z, missionId), z);
    tree.rotation.y = a + Math.PI * 0.5;
    root.add(tree);
    if (usePalm) {
      const crown = tree.getObjectByName('crown');
      if (crown) swayingCrowns.push({ obj: crown, phase: i * 0.7, amp: 0.035 });
    }
    colliders.push({ x, z, r: 0.55 });
  }
}

function addGrassInstances(
  root: THREE.Group,
  missionId: MissionId,
  count: number,
  spread: number,
  colorHex: number
): THREE.InstancedMesh {
  const bladeGeo = new THREE.PlaneGeometry(0.45, 0.42);
  bladeGeo.translate(0, 0.2, 0);
  const bladeMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    roughness: 0.94,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.InstancedMesh(bladeGeo, bladeMat, count);
  const dummy = new THREE.Object3D();
  const c = new THREE.Color();

  for (let i = 0; i < count; i++) {
    const angle = i * 2.39996;
    const r = 6 + Math.sqrt(i / count) * spread;
    const x = Math.cos(angle) * r;
    const z = Math.sin(angle) * r;
    // Skip cabook road corridor
    if (missionId === 1 && Math.abs(x - Math.sin(z * 0.055) * 3.5) < 3.4) {
      dummy.position.set(0, -10, 0);
      dummy.scale.set(0.001, 0.001, 0.001);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      continue;
    }
    const y = groundHeightAt(x, z, missionId);
    const s = 0.72 + ((i * 13) % 10) * 0.045;
    dummy.position.set(x, y, z);
    dummy.rotation.set(((i % 5) - 2) * 0.06, angle, ((i % 7) - 3) * 0.04);
    dummy.scale.set(s, s * (0.75 + (i % 3) * 0.16), s);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    c.setHex(colorHex).offsetHSL(0, 0, ((i % 5) - 2) * 0.025);
    mesh.setColorAt(i, c);
  }
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.computeBoundingSphere();
  root.add(mesh);
  return mesh;
}

export function buildMissionWorld(
  missionId: MissionId,
  textures: MaterialTextureSet
): BuiltMissionWorld {
  const root = new THREE.Group();
  const colliders: CircleCollider[] = [];
  const torches: TorchEntry[] = [];
  const swayingCrowns: { obj: THREE.Object3D; phase: number; amp: number }[] = [];
  const cows: CowEntity[] = [];
  const interactables: ActiveInteractable[] = [];

  const registerTorch = (x: number, z: number, withLight: boolean, phase: number) => {
    const t = createPandamTorch(textures, withLight);
    t.group.position.set(x, groundHeightAt(x, z, missionId), z);
    root.add(t.group);
    torches.push({
      flame: t.flame,
      light: t.light,
      baseIntensity: t.light ? t.light.intensity : 0,
      phase,
    });
    colliders.push({ x, z, r: 0.28 });
  };

  if (missionId === 1) {
    // MISSION 1 — "The Missing Cattle" (Dusk to Night) — Full flagship scene
    root.add(makeTerrain(1, textures, 0xffffff));
    root.add(makeCabookPath(1, textures, 5.2, 86, 3.5));

    // Village clay hut beside the pen (strong spawn landmark)
    const hut = createClayHut(textures);
    hut.position.set(8.8, groundHeightAt(8.8, -14.5, 1), -14.5);
    hut.rotation.y = -0.6;
    root.add(hut);
    colliders.push({ x: 8.8, z: -14.5, r: 3.4, label: 'hut' });

    // Wooden cattle pen (target goal)
    const pen = createWoodenPen(
      textures,
      PEN_BOUNDS.minX,
      PEN_BOUNDS.maxX,
      PEN_BOUNDS.minZ,
      PEN_BOUNDS.maxZ
    );
    pen.position.y = groundHeightAt(-6, -14.5, 1);
    root.add(pen);

    // Secondary abandoned hut far across estate
    const hut2 = createClayHut(textures);
    hut2.position.set(-22, groundHeightAt(-22, 12, 1), 12);
    hut2.rotation.y = 1.1;
    root.add(hut2);
    colliders.push({ x: -22, z: 12, r: 3.4, label: 'hut' });

    // Guide pandam torches along laterite path (budget <= 4 active point lights)
    registerTorch(2.8, -2.5, true, 0.2);
    registerTorch(-2.6, 12.5, true, 1.4);
    registerTorch(14.5, 8.0, true, 2.7);
    registerTorch(-16.0, -4.5, false, 3.8);
    registerTorch(5.2, -11.5, false, 4.9);

    // Signature interior palms & rubber estate groves
    const interiorTrees: [number, number, boolean][] = [
      [-15, 2, true],
      [14, -4, true],
      [19, 14, false],
      [-18, -20, false],
      [4, 21, true],
      [-8, 26, false],
      [22, -20, true],
    ];
    interiorTrees.forEach(([x, z, palm], idx) => {
      const t = palm
        ? createCoconutPalm(textures, 9.2 + (idx % 3) * 0.9, idx % 2 === 0 ? 0.9 : -0.8)
        : createRubberTree(textures, 1.05);
      t.position.set(x, groundHeightAt(x, z, 1), z);
      root.add(t);
      if (palm) {
        const crown = t.getObjectByName('crown');
        if (crown) swayingCrowns.push({ obj: crown, phase: idx * 1.1, amp: 0.04 });
      }
      colliders.push({ x, z, r: 0.55 });
    });

    addNaturalPerimeter(root, textures, 1, colliders, swayingCrowns, 36, 40);
    addGrassInstances(root, 1, 220, 34, 0x304a26);

    // 4 village cattle placed in reachable spots around the estate
    const cowSpawns: { name: string; x: number; z: number; coat: number }[] = [
      { name: 'Kalu', x: -5.5, z: 3.5, coat: 0xcab69b },
      { name: 'Sudu', x: 11.5, z: 5.5, coat: 0xd8d0c2 },
      { name: 'Ratu', x: -13.5, z: 16.5, coat: 0x8d4a2a },
      { name: 'Nanda', x: 15.0, z: -18.5, coat: 0xa68966 },
    ];
    cowSpawns.forEach((cs, idx) => {
      const model = createCowModel(textures, cs.coat);
      model.group.position.set(cs.x, groundHeightAt(cs.x, cs.z, 1), cs.z);
      root.add(model.group);
      cows.push({
        state: {
          id: idx + 1,
          name: cs.name,
          x: cs.x,
          z: cs.z,
          vx: 0,
          vz: 0,
          yaw: Math.random() * Math.PI * 2,
          penned: false,
          spookTimer: 0,
          calmTimer: 0,
          wanderAngle: idx * 1.4,
          wanderTimer: 2 + idx,
        },
        group: model.group,
        legs: model.legs,
        head: model.head,
      });
    });

    // Stalking shadow leopard
    const leopard = createLeopardModel(textures);
    const lx = -26;
    const lz = 24;
    leopard.group.position.set(lx, groundHeightAt(lx, lz, 1), lz);
    root.add(leopard.group);

    return {
      missionId: 1,
      root,
      colliders,
      spawn: { x: 0, z: 12, yaw: 0.16 }, // Facing cabook path toward pen & hut landmark
      skyStart: 0x1e1920,
      skyEnd: 0x08070a,
      fogDensityStart: 0.022,
      fogDensityEnd: 0.044,
      hemiSky: 0x736b88,
      hemiGround: 0x3b2416,
      hemiIntensityStart: 1.05,
      dirColor: 0xffb36c,
      dirIntensityStart: 1.35,
      torches,
      swayingCrowns,
      cows,
      interactables,
      threat: {
        state: {
          kind: 'leopard',
          x: lx,
          z: lz,
          yaw: 0,
          mode: 'stalk',
          timer: 0,
          alertness: 0,
          patrolIndex: 0,
          telegraphTimer: 0,
          distractTimer: 0,
        },
        group: leopard.group,
        legs: leopard.legs,
        patrolPoints: [
          { x: -24, z: 22 },
          { x: 22, z: 18 },
          { x: 24, z: -20 },
          { x: -24, z: -18 },
        ],
      },
      oilDrainRate: 0.35,
      introCaption: 'Dusk settles over the estate. Guide all four cattle back into the timber pen.',
      dispose: () => {},
    };
  }

  if (missionId === 2) {
    // MISSION 2 — "Lanterns of the Walauwa" (Midnight courtyard stub/slice)
    root.add(makeTerrain(2, textures, 0x82786a));
    const walauwa = createWalauwaFacade(textures);
    walauwa.position.set(0, 0, -14);
    root.add(walauwa);
    colliders.push({ x: 0, z: -14, r: 6.2 });

    registerTorch(-4.2, -7.2, true, 0.3);
    registerTorch(4.2, -7.2, true, 1.8);
    registerTorch(-5.4, 4.5, true, 2.9);
    registerTorch(5.4, 4.5, false, 4.1);
    addNaturalPerimeter(root, textures, 2, colliders, swayingCrowns, 28, 34);

    const partCoords: Vec2[] = [
      { x: -12, z: -2 },
      { x: 11, z: -4 },
      { x: -10, z: 11 },
      { x: 13, z: 12 },
      { x: 0, z: 19 },
    ];
    partCoords.forEach((p, idx) => {
      const mesh = createPickupItem(0xe5b24c, 'lamp');
      mesh.position.set(p.x, groundHeightAt(p.x, p.z, 2), p.z);
      root.add(mesh);
      interactables.push({
        id: `lamp-${idx}`,
        label: 'Brass Lamp Part',
        x: p.x,
        z: p.z,
        radius: 2.6,
        done: false,
        mesh,
        kind: 'lamp',
      });
    });

    const mohini = createSpiritSilhouette(textures, 0xe4dfd4);
    mohini.position.set(16, 0, -18);
    root.add(mohini);

    return {
      missionId: 2,
      root,
      colliders,
      spawn: { x: 0, z: 10, yaw: 0 },
      skyStart: 0x0b0f18,
      skyEnd: 0x040509,
      fogDensityStart: 0.032,
      fogDensityEnd: 0.048,
      hemiSky: 0x5c7296,
      hemiGround: 0x241d17,
      hemiIntensityStart: 0.72,
      dirColor: 0x9ab4df,
      dirIntensityStart: 0.9,
      torches,
      swayingCrowns,
      cows,
      interactables,
      threat: {
        state: {
          kind: 'mohini',
          x: 16,
          z: -18,
          yaw: 0,
          mode: 'stalk',
          timer: 0,
          alertness: 0,
          patrolIndex: 0,
          telegraphTimer: 0,
          distractTimer: 0,
        },
        group: mohini,
        patrolPoints: [
          { x: 14, z: -12 },
          { x: -14, z: -10 },
          { x: -15, z: 12 },
          { x: 15, z: 14 },
        ],
      },
      oilDrainRate: 0.65,
      introCaption: 'The walauwa courtyard smells of damp lime. Collect five brass lamp parts.',
      dispose: () => {},
    };
  }

  if (missionId === 3) {
    // MISSION 3 — "Paddy Field Fog" (Flooded bunds + watcher stalker)
    root.add(makeTerrain(3, textures, 0x3b4e38));
    // Flooded water sheet
    const waterGeo = new THREE.PlaneGeometry(110, 110);
    waterGeo.rotateX(-Math.PI * 0.5);
    const waterMat = new THREE.MeshStandardMaterial({
      color: 0x1a282c,
      roughness: 0.14,
      metalness: 0.35,
      transparent: true,
      opacity: 0.72,
    });
    const water = new THREE.Mesh(waterGeo, waterMat);
    water.position.y = -0.02;
    root.add(water);

    // Raised cabook cross bunds
    const bund1 = makeCabookPath(3, textures, 3.8, 70, 0);
    bund1.position.y = 0.08;
    root.add(bund1);
    const bund2 = makeCabookPath(3, textures, 3.8, 56, 0);
    bund2.rotation.y = Math.PI * 0.5;
    bund2.position.y = 0.08;
    root.add(bund2);

    registerTorch(0, -14, true, 0.5);
    registerTorch(-16, 0, true, 1.5);
    registerTorch(16, 0, true, 2.5);
    addNaturalPerimeter(root, textures, 3, colliders, swayingCrowns, 26, 38);
    addGrassInstances(root, 3, 240, 32, 0x3d5b34);

    const bellCoords: Vec2[] = [
      { x: 0, z: -22 },
      { x: -20, z: 0 },
      { x: 20, z: 0 },
    ];
    bellCoords.forEach((p, idx) => {
      const mesh = createPickupItem(0xd99b44, 'bell');
      mesh.position.set(p.x, 0.05, p.z);
      root.add(mesh);
      interactables.push({
        id: `bell-${idx}`,
        label: 'Signal Bell',
        x: p.x,
        z: p.z,
        radius: 2.8,
        done: false,
        mesh,
        kind: 'bell',
      });
    });

    const watcher = createSpiritSilhouette(textures, 0x262930);
    watcher.position.set(0, 0, -28);
    root.add(watcher);

    return {
      missionId: 3,
      root,
      colliders,
      spawn: { x: 0, z: 18, yaw: 0 },
      skyStart: 0x162026,
      skyEnd: 0x090d11,
      fogDensityStart: 0.042,
      fogDensityEnd: 0.056,
      hemiSky: 0x708b99,
      hemiGround: 0x1e261f,
      hemiIntensityStart: 0.88,
      dirColor: 0xaec8d6,
      dirIntensityStart: 0.72,
      torches,
      swayingCrowns,
      cows,
      interactables,
      threat: {
        state: {
          kind: 'watcher',
          x: 0,
          z: -28,
          yaw: 0,
          mode: 'stalk',
          timer: 0,
          alertness: 0,
          patrolIndex: 0,
          telegraphTimer: 0,
          distractTimer: 0,
        },
        group: watcher,
        patrolPoints: [],
      },
      oilDrainRate: 0.55,
      introCaption: 'Keep your eyes on the figure in the mist. Strike all three signal bells.',
      dispose: () => {},
    };
  }

  if (missionId === 4) {
    // MISSION 4 — "Banyan Crossroads (Handi Handiya)" (3:00 AM sigil ritual)
    root.add(makeTerrain(4, textures, 0x2f2d28));
    const banyan = createBanyanTree(textures);
    banyan.position.set(0, groundHeightAt(0, 0, 4), 0);
    root.add(banyan);
    colliders.push({ x: 0, z: 0, r: 2.15 });

    registerTorch(0, 6.5, true, 0.4);
    registerTorch(0, -6.5, true, 1.9);
    registerTorch(6.5, 0, false, 3.2);
    registerTorch(-6.5, 0, false, 4.4);
    addNaturalPerimeter(root, textures, 4, colliders, swayingCrowns, 30, 34);

    const sigilCoords: Vec2[] = [
      { x: 0, z: -12 },
      { x: 12, z: 0 },
      { x: 0, z: 12 },
      { x: -12, z: 0 },
    ];
    sigilCoords.forEach((p, idx) => {
      const mesh = createPickupItem(0xe86b3a, 'sigil');
      mesh.position.set(p.x, groundHeightAt(p.x, p.z, 4), p.z);
      root.add(mesh);
      interactables.push({
        id: `sigil-${idx}`,
        label: 'Crossroads Sigil',
        x: p.x,
        z: p.z,
        radius: 2.8,
        done: false,
        mesh,
        kind: 'sigil',
      });
    });

    const shade = createSpiritSilhouette(textures, 0x2a1414);
    shade.position.set(-18, 0, -18);
    root.add(shade);

    return {
      missionId: 4,
      root,
      colliders,
      spawn: { x: 0, z: 17, yaw: 0 },
      skyStart: 0x160f16,
      skyEnd: 0x060307,
      fogDensityStart: 0.036,
      fogDensityEnd: 0.055,
      hemiSky: 0x6b5670,
      hemiGround: 0x2b1815,
      hemiIntensityStart: 0.72,
      dirColor: 0xc293a8,
      dirIntensityStart: 0.68,
      torches,
      swayingCrowns,
      cows,
      interactables,
      threat: {
        state: {
          kind: 'banyan-shade',
          x: -18,
          z: -18,
          yaw: 0,
          mode: 'stalk',
          timer: 0,
          alertness: 0,
          patrolIndex: 0,
          telegraphTimer: 0,
          distractTimer: 0,
        },
        group: shade,
        patrolPoints: [
          { x: -15, z: -15 },
          { x: 15, z: -15 },
          { x: 15, z: 15 },
          { x: -15, z: 15 },
        ],
      },
      oilDrainRate: 0.9,
      introCaption: 'Three in the morning beneath the banyan roots. Kindle all four sigils.',
      dispose: () => {},
    };
  }

  // MISSION 5 — "Dawn Escape" (Stormy burning road dash to the truck)
  if (missionId === 5) {
    root.add(makeTerrain(5, textures, 0x452d22));
    root.add(makeCabookPath(5, textures, 6.4, 96, 1.5));

    const truck = createEscapeLorry(textures);
    truck.position.set(0, groundHeightAt(0, -34, 5), -34);
    root.add(truck);
    interactables.push({
      id: 'truck-escape',
      label: 'Board Escape Lorry',
      x: 0,
      z: -34,
      radius: 5.5,
      done: false,
      mesh: truck,
      kind: 'truck',
    });

    registerTorch(-4.6, 12, true, 0.2);
    registerTorch(4.6, 0, true, 1.4);
    registerTorch(-4.6, -14, true, 2.7);
    registerTorch(4.6, -24, false, 3.6);
    addNaturalPerimeter(root, textures, 5, colliders, swayingCrowns, 32, 36);

    const storm = createSpiritSilhouette(textures, 0xff7838);
    storm.position.set(0, 0, 32);
    root.add(storm);

    return {
      missionId: 5,
      root,
      colliders,
      spawn: { x: 0, z: 22, yaw: 0 },
      skyStart: 0x3b1f16,
      skyEnd: 0x6b3a22,
      fogDensityStart: 0.025,
      fogDensityEnd: 0.036,
      hemiSky: 0xd47d4a,
      hemiGround: 0x381e12,
      hemiIntensityStart: 1.15,
      dirColor: 0xffa058,
      dirIntensityStart: 1.5,
      torches,
      swayingCrowns,
      cows,
      interactables,
      threat: {
        state: {
          kind: 'storm-spirit',
          x: 0,
          z: 32,
          yaw: Math.PI,
          mode: 'approach',
          timer: 0,
          alertness: 0.8,
          patrolIndex: 0,
          telegraphTimer: 0,
          distractTimer: 0,
        },
        group: storm,
        patrolPoints: [{ x: 0, z: -20 }],
      },
      oilDrainRate: 0.3,
      introCaption: 'First light breaks through smoke. Sprint down the cabook lane to the lorry!',
      dispose: () => {},
    };
  }

  // MISSION 6 — "The Final Reckoning" (Final Boss Arena: 5 enemies, 2 hits each, 11th hit freezes 8s)
  root.add(makeTerrain(6, textures, 0x3f2c27));
  // Subtle ritual ring etched on the clearing floor
  const ringGeo = new THREE.RingGeometry(16, 16.5, 48);
  ringGeo.rotateX(-Math.PI * 0.5);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xc25438,
    transparent: true,
    opacity: 0.5,
    side: THREE.DoubleSide,
  });
  const arenaRing = new THREE.Mesh(ringGeo, ringMat);
  arenaRing.position.y = 0.06;
  root.add(arenaRing);

  // Ancient banyan sentinel behind northern edge
  const banyan = createBanyanTree(textures);
  banyan.position.set(0, 0, -28);
  root.add(banyan);
  colliders.push({ x: 0, z: -28, r: 2.2 });

  // 4 lit flaming pandam torches framing the battle clearing + 4 unlit rim beacons
  const torchAngles = [0, Math.PI * 0.25, Math.PI * 0.5, Math.PI * 0.75, Math.PI, Math.PI * 1.25, Math.PI * 1.5, Math.PI * 1.75];
  torchAngles.forEach((a, i) => {
    const r = 17.2;
    registerTorch(Math.cos(a) * r, Math.sin(a) * r, i % 2 === 0, i * 0.7);
  });
  addNaturalPerimeter(root, textures, 6, colliders, swayingCrowns, 36, 36);

  // 5 distinct folklore boss enemies surrounding the arena
  const bossSpecs: {
    kind: ThreatState['kind'];
    x: number;
    z: number;
    tint: number;
    isLeopard?: boolean;
  }[] = [
    { kind: 'leopard', x: 0, z: -18, tint: 0x3a2015, isLeopard: true },
    { kind: 'mohini', x: -16, z: -12, tint: 0xe6dfd6 },
    { kind: 'watcher', x: 16, z: -12, tint: 0x353b4a },
    { kind: 'banyan-shade', x: -18, z: 8, tint: 0x5c2420 },
    { kind: 'storm-spirit', x: 18, z: 8, tint: 0xf27d3a },
  ];

  const bossEnemies = bossSpecs.map((spec) => {
    let group: THREE.Group;
    let legs: THREE.Mesh[] | undefined;
    if (spec.isLeopard) {
      const m = createLeopardModel(textures);
      group = m.group;
      legs = m.legs;
    } else {
      group = createSpiritSilhouette(textures, spec.tint);
    }
    group.position.set(spec.x, groundHeightAt(spec.x, spec.z, 6), spec.z);
    root.add(group);
    return {
      state: {
        kind: spec.kind,
        x: spec.x,
        z: spec.z,
        yaw: Math.atan2(-spec.x, 12 - spec.z),
        mode: 'approach' as const,
        timer: 0,
        alertness: 1,
        patrolIndex: 0,
        telegraphTimer: 0,
        distractTimer: 0,
        hp: 2,
        maxHp: 2,
        eliminated: false,
        hitFlashTimer: 0,
      },
      group,
      legs,
    };
  });

  return {
    missionId: 6,
    root,
    colliders,
    spawn: { x: 0, z: 12, yaw: 0 },
    skyStart: 0x260c0e,
    skyEnd: 0x120506,
    fogDensityStart: 0.02,
    fogDensityEnd: 0.028,
    hemiSky: 0xa64a42,
    hemiGround: 0x29140e,
    hemiIntensityStart: 1.05,
    dirColor: 0xff805c,
    dirIntensityStart: 1.4,
    torches,
    swayingCrowns,
    cows,
    interactables,
    threat: {
      state: bossEnemies[0].state,
      group: bossEnemies[0].group,
      legs: bossEnemies[0].legs,
      patrolPoints: [],
    },
    bossEnemies,
    oilDrainRate: 0.25,
    introCaption: 'Final Boss: All 5 spirits hunt you! Hit each twice to win. 11th hit freezes power for 8s.',
    dispose: () => {},
  };
}
