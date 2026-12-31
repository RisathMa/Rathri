import type {
  BoxBounds,
  CircleCollider,
  CowState,
  Language,
  MissionId,
  MissionMeta,
  SaveData,
  ThreatState,
  Vec2,
} from './types';
import { DEV_UNLOCK_WRONG_REACTIONS_SI } from './i18n';

export const SAVE_STORAGE_KEY = 'rathri_save_v1';

export const WORLD_RADIUS = 56;

export const PEN_BOUNDS: BoxBounds = {
  minX: -12,
  maxX: 0,
  minZ: -20,
  maxZ: -9,
};

export const PEN_GATE_CENTER: Vec2 = { x: -6, z: -9 };

export const HIT_DISTRACT_SECONDS = 5.0;
export const HIT_RANGE = 7.0;
export const HIT_COOLDOWN = 0.8;
export const JUMP_VELOCITY = 7.0;
export const GRAVITY = 18.5;

export const FINAL_BOSS_MISSION_ID: MissionId = 6;
export const BOSS_ENEMY_COUNT = 5;
export const BOSS_ENEMY_HP = 2;
export const BOSS_FREEZE_HIT_THRESHOLD = 11;
export const BOSS_FREEZE_SECONDS = 8.0;
export const BOSS_SLOW_SECONDS = 2.0;
export const BOSS_ENEMY_SPEED = 3.6;
export const PLAYER_SLOW_SPEED = 2.7;
export const PLAYER_RUN_SPEED = 8.6;

export interface JumpState {
  yOffset: number;
  vy: number;
  grounded: boolean;
}

export function stepPlayerJump(
  state: JumpState,
  jumpPressed: boolean,
  dt: number
): { state: JumpState; jumpedNow: boolean; landedNow: boolean } {
  let { yOffset, vy, grounded } = state;
  let jumpedNow = false;
  let landedNow = false;

  if (jumpPressed && grounded) {
    vy = JUMP_VELOCITY;
    grounded = false;
    jumpedNow = true;
  }

  if (!grounded) {
    vy -= GRAVITY * dt;
    yOffset += vy * dt;
    if (yOffset <= 0) {
      yOffset = 0;
      vy = 0;
      grounded = true;
      landedNow = true;
    }
  }

  return { state: { yOffset, vy, grounded }, jumpedNow, landedNow };
}

export function tryHitThreat(params: {
  playerX: number;
  playerZ: number;
  playerYaw: number;
  threat: ThreatState;
  hitCooldown: number;
  range?: number;
}): { attempted: boolean; hit: boolean; newCooldown: number } {
  const { playerX, playerZ, playerYaw, threat, hitCooldown, range = HIT_RANGE } = params;
  if (hitCooldown > 0) {
    return { attempted: false, hit: false, newCooldown: hitCooldown };
  }

  const dx = threat.x - playerX;
  const dz = threat.z - playerZ;
  const dist = Math.hypot(dx, dz);
  if (dist > range) {
    return { attempted: true, hit: false, newCooldown: HIT_COOLDOWN * 0.65 };
  }

  // Forward cone check (generous so frantic horror hits feel responsive; point-blank always hits)
  const fx = -Math.sin(playerYaw);
  const fz = -Math.cos(playerYaw);
  const dot = dist > 0.01 ? (dx / dist) * fx + (dz / dist) * fz : 1;
  if (dist < 2.2 || dot >= 0.15) {
    threat.distractTimer = HIT_DISTRACT_SECONDS;
    threat.mode = 'retreat';
    threat.timer = HIT_DISTRACT_SECONDS;
    threat.alertness = 0;
    threat.telegraphTimer = 0;
    return { attempted: true, hit: true, newCooldown: HIT_COOLDOWN };
  }

  return { attempted: true, hit: false, newCooldown: HIT_COOLDOWN * 0.65 };
}

export function getPlayerMoveSpeed(params: {
  sprinting: boolean;
  slowTimer: number;
  missionId: MissionId;
}): number {
  if (params.slowTimer > 0) {
    return PLAYER_SLOW_SPEED;
  }
  if (params.missionId === FINAL_BOSS_MISSION_ID) {
    return params.sprinting ? PLAYER_RUN_SPEED : 5.0;
  }
  return params.sprinting ? 8.2 : 4.6;
}

export function tryHitBossEnemies(params: {
  playerX: number;
  playerZ: number;
  playerYaw: number;
  enemies: ThreatState[];
  hitCooldown: number;
  hitCount: number;
  hitFreezeTimer: number;
  range?: number;
}): {
  attempted: boolean;
  hit: boolean;
  eliminated: boolean;
  triggeredFreeze: boolean;
  allEliminated: boolean;
  newCooldown: number;
  newHitCount: number;
  newFreezeTimer: number;
  hitIndex: number;
  triggeredSlow: boolean;
} {
  const {
    playerX,
    playerZ,
    playerYaw,
    enemies,
    hitCooldown,
    hitCount,
    hitFreezeTimer,
    range = HIT_RANGE,
  } = params;

  if (hitFreezeTimer > 0 || hitCooldown > 0) {
    return {
      attempted: false,
      hit: false,
      eliminated: false,
      triggeredFreeze: false,
      allEliminated: enemies.every((e) => Boolean(e.eliminated)),
      newCooldown: hitCooldown,
      newHitCount: hitCount,
      newFreezeTimer: hitFreezeTimer,
      hitIndex: -1,
      triggeredSlow: false,
    };
  }

  const nextHitCount = hitCount + 1;
  let newFreezeTimer = 0;
  let triggeredFreeze = false;
  if (nextHitCount >= BOSS_FREEZE_HIT_THRESHOLD) {
    newFreezeTimer = BOSS_FREEZE_SECONDS;
    triggeredFreeze = true;
  }

  // Find closest living enemy within range and generous forward cone
  const fx = -Math.sin(playerYaw);
  const fz = -Math.cos(playerYaw);
  let bestIdx = -1;
  let bestDist = Infinity;

  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];
    if (e.eliminated) continue;
    const dx = e.x - playerX;
    const dz = e.z - playerZ;
    const dist = Math.hypot(dx, dz);
    if (dist > range) continue;
    const dot = dist > 0.01 ? (dx / dist) * fx + (dz / dist) * fz : 1;
    if (dist < 2.4 || dot >= 0.05) {
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = i;
      }
    }
  }

  let hit = false;
  let eliminated = false;
  let triggeredSlow = false;
  if (bestIdx >= 0) {
    const target = enemies[bestIdx];
    hit = true;
    triggeredSlow = true;
    const hp = (target.hp ?? BOSS_ENEMY_HP) - 1;
    target.hp = Math.max(0, hp);
    target.hitFlashTimer = 0.25;
    if (target.hp <= 0) {
      target.eliminated = true;
      target.distractTimer = 0;
      eliminated = true;
    } else {
      target.distractTimer = HIT_DISTRACT_SECONDS;
      target.mode = 'retreat';
      target.timer = HIT_DISTRACT_SECONDS;
    }
  }

  const allEliminated = enemies.every((e) => Boolean(e.eliminated));
  return {
    attempted: true,
    hit,
    eliminated,
    triggeredFreeze,
    allEliminated,
    newCooldown: hit ? HIT_COOLDOWN : HIT_COOLDOWN * 0.55,
    newHitCount: triggeredFreeze ? 0 : nextHitCount,
    newFreezeTimer,
    hitIndex: bestIdx,
    triggeredSlow,
  };
}

export function stepBossEnemies(params: {
  enemies: ThreatState[];
  playerX: number;
  playerZ: number;
  dt: number;
  graceActive: boolean;
}): { caughtPlayer: boolean; grazedPlayer: boolean } {
  const { enemies, playerX, playerZ, dt, graceActive } = params;
  let caughtPlayer = false;
  let grazedPlayer = false;

  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];
    if (e.eliminated) continue;
    if (e.hitFlashTimer && e.hitFlashTimer > 0) {
      e.hitFlashTimer = Math.max(0, e.hitFlashTimer - dt);
    }

    const dx = playerX - e.x;
    const dz = playerZ - e.z;
    const dist = Math.hypot(dx, dz) || 1;

    if (e.distractTimer > 0) {
      e.distractTimer = Math.max(0, e.distractTimer - dt);
      e.mode = 'retreat';
      const fleeSpeed = 4.6;
      e.x -= (dx / dist) * fleeSpeed * dt;
      e.z -= (dz / dist) * fleeSpeed * dt;
      e.yaw = dampAngle(e.yaw, Math.atan2(-dx, -dz), 6, dt);
      continue;
    }

    // All living boss enemies relentlessly chase the player
    e.mode = 'approach';
    e.alertness = 1;
    const speed = BOSS_ENEMY_SPEED + (i % 3) * 0.22;
    e.x += (dx / dist) * speed * dt;
    e.z += (dz / dist) * speed * dt;
    e.yaw = dampAngle(e.yaw, Math.atan2(dx, dz), 6, dt);

    // Subtle separation push so all 5 enemies fan out rather than stacking on 1 pixel
    for (let j = i + 1; j < enemies.length; j++) {
      const o = enemies[j];
      if (o.eliminated) continue;
      const sx = e.x - o.x;
      const sz = e.z - o.z;
      const sd = Math.hypot(sx, sz);
      if (sd > 0.001 && sd < 2.2) {
        const push = (2.2 - sd) * 0.5 * 2.5 * dt;
        e.x += (sx / sd) * push;
        e.z += (sz / sd) * push;
        o.x -= (sx / sd) * push;
        o.z -= (sz / sd) * push;
      }
    }

    if (!graceActive && dist < 2.5) {
      grazedPlayer = true;
    }
    if (!graceActive && dist < 1.55) {
      caughtPlayer = true;
    }
  }

  return { caughtPlayer, grazedPlayer };
}

export const MISSIONS: readonly MissionMeta[] = [
  {
    id: 1,
    code: 'I',
    title: 'The Missing Cattle',
    sinhalaSubtitle: 'Haraka Hoyanna',
    timeLabel: 'Dusk to Night',
    objectiveLabel: 'Cattle Penned',
    targetCount: 4,
    implementedLevel: 'full',
    description:
      'Four village cattle have wandered past the rubber edge before dusk. Guide them gently back into the timber pen before full darkness — sprint too close and they bolt.',
    startHour: 18 + 15 / 60,
    durationSeconds: 300,
  },
  {
    id: 2,
    code: 'II',
    title: 'Lanterns of the Walauwa',
    sinhalaSubtitle: 'Walauwe Pahan',
    timeLabel: 'Midnight',
    objectiveLabel: 'Lamp Parts',
    targetCount: 5,
    implementedLevel: 'playable-stub',
    description:
      'Recover five brass oil-lamp parts across the decaying colonial manor courtyard and relight the shrine while evading the roaming white silhouette.',
    startHour: 0,
    durationSeconds: 300,
  },
  {
    id: 3,
    code: 'III',
    title: 'Paddy Field Fog',
    sinhalaSubtitle: 'Kumbura Miduma',
    timeLabel: '01:30 AM',
    objectiveLabel: 'Bells Struck',
    targetCount: 3,
    implementedLevel: 'playable-stub',
    description:
      'Cross the flooded bunds to strike three temple-edge signal bells. The stalker in the mist moves only when your back is turned.',
    startHour: 1.5,
    durationSeconds: 260,
  },
  {
    id: 4,
    code: 'IV',
    title: 'Banyan Crossroads',
    sinhalaSubtitle: 'Handi Handiya',
    timeLabel: '03:00 AM',
    objectiveLabel: 'Sigils Lit',
    targetCount: 4,
    implementedLevel: 'playable-stub',
    description:
      'Kindle four chalk-and-brass ritual sigils around the ancient banyan roots. Whispers bleed both oil and calm.',
    startHour: 3,
    durationSeconds: 240,
  },
  {
    id: 5,
    code: 'V',
    title: 'Dawn Escape',
    sinhalaSubtitle: 'Aluyama Panaganna',
    timeLabel: 'Pre-Dawn',
    objectiveLabel: 'Road Reached',
    targetCount: 1,
    implementedLevel: 'playable-stub',
    description:
      'Outrun the storm-lit village collapse along the cabook lane and reach the idling lorry at the main road before the darkness closes.',
    startHour: 5.25,
    durationSeconds: 180,
  },
  {
    id: 6,
    code: 'VI',
    title: 'The Final Reckoning',
    sinhalaSubtitle: 'Anthima Sathana',
    timeLabel: 'Blood Moon',
    objectiveLabel: 'Enemies Defeated',
    targetCount: 5,
    implementedLevel: 'full',
    description:
      'Five folklore spirits hunt you at once. Outrun them, strike each enemy twice to eliminate it, and beware: every 11th strike freezes your hitting power for 8 seconds.',
    startHour: 3.5,
    durationSeconds: 360,
  },
];

export function getMissionMeta(id: MissionId): MissionMeta {
  return MISSIONS.find((m) => m.id === id) ?? MISSIONS[0];
}

export function clampDt(rawDt: number): number {
  if (!Number.isFinite(rawDt) || rawDt <= 0) return 0;
  return Math.min(rawDt, 0.05);
}

export function groundHeightAt(x: number, z: number, missionId: MissionId = 1): number {
  if (missionId === 2) {
    // Mostly flat manor courtyard with gentle outer embankment
    const dist = Math.hypot(x, z);
    const outerRise = Math.max(0, (dist - 30) * 0.08);
    return outerRise;
  }
  if (missionId === 3) {
    // Flooded paddy flatness with subtle bund undulation
    return Math.sin(x * 0.09) * 0.04 + Math.cos(z * 0.09) * 0.04;
  }
  if (missionId === 4) {
    const dist = Math.hypot(x, z);
    return Math.max(0, dist - 22) * 0.06 + Math.sin(x * 0.12) * Math.cos(z * 0.12) * 0.14;
  }
  if (missionId === 5) {
    return Math.sin(z * 0.06) * 0.12 + Math.max(0, Math.abs(x) - 10) * 0.09;
  }
  if (missionId === 6) {
    const dist = Math.hypot(x, z);
    return Math.max(0, dist - 28) * 0.09;
  }
  // Mission 1: gently rolling rural Sri Lankan estate around a flat cabook lane
  const laneDist = Math.abs(x - Math.sin(z * 0.055) * 3.5);
  const laneFlatten = Math.min(1, Math.max(0, (laneDist - 3.5) / 6));
  const hills =
    Math.sin(x * 0.06) * Math.cos(z * 0.055) * 0.65 +
    Math.sin((x + z) * 0.035) * 0.45;
  const rim = Math.max(0, (Math.hypot(x, z) - 38) * 0.16);
  return hills * laneFlatten + rim;
}

export function isInsideBox(x: number, z: number, box: BoxBounds, margin = 0): boolean {
  return (
    x >= box.minX + margin &&
    x <= box.maxX - margin &&
    z >= box.minZ + margin &&
    z <= box.maxZ - margin
  );
}

export function distSq(ax: number, az: number, bx: number, bz: number): number {
  const dx = bx - ax;
  const dz = bz - az;
  return dx * dx + dz * dz;
}

export function normalizeAngle(a: number): number {
  let r = a;
  while (r > Math.PI) r -= Math.PI * 2;
  while (r < -Math.PI) r += Math.PI * 2;
  return r;
}

export function dampAngle(current: number, target: number, lambda: number, dt: number): number {
  const diff = normalizeAngle(target - current);
  return current + diff * (1 - Math.exp(-lambda * dt));
}

export function formatVillageClock(startHour: number, elapsedSeconds: number, timeScale = 0.35): string {
  // 1 real second advances ~21 game seconds so dusk falls noticeably over 5 minutes
  const totalMinutes = Math.floor(startHour * 60 + elapsedSeconds * timeScale);
  const wrapped = ((totalMinutes % 1440) + 1440) % 1440;
  const hh = Math.floor(wrapped / 60);
  const mm = wrapped % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

export function formatTimer(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const mm = Math.floor(s / 60);
  const ss = s % 60;
  return `${mm}:${String(ss).padStart(2, '0')}`;
}

export function resolveCircleCollisions(
  x: number,
  z: number,
  radius: number,
  colliders: readonly CircleCollider[],
  worldRadius = WORLD_RADIUS - 3
): Vec2 {
  let nx = x;
  let nz = z;

  for (let i = 0; i < colliders.length; i++) {
    const c = colliders[i];
    const minDist = radius + c.r;
    const dx = nx - c.x;
    const dz = nz - c.z;
    const d2 = dx * dx + dz * dz;
    if (d2 < minDist * minDist) {
      const d = Math.sqrt(d2);
      if (d > 0.0001) {
        const push = minDist - d;
        nx += (dx / d) * push;
        nz += (dz / d) * push;
      } else {
        nx += minDist;
      }
    }
  }

  const distFromCenter = Math.hypot(nx, nz);
  if (distFromCenter > worldRadius) {
    const scale = worldRadius / distFromCenter;
    nx *= scale;
    nz *= scale;
  }

  return { x: nx, z: nz };
}

export function updateStaminaAndOil(params: {
  stamina: number;
  oil: number;
  isMoving: boolean;
  isSprinting: boolean;
  lampOn: boolean;
  oilDrainRate: number;
  dt: number;
}): { stamina: number; oil: number; effectiveSprint: boolean; lampOn: boolean } {
  const { isMoving, oilDrainRate, dt } = params;
  let stamina = params.stamina;
  let oil = params.oil;
  let lampOn = params.lampOn;
  let effectiveSprint = params.isSprinting && isMoving && stamina > 2;

  if (effectiveSprint) {
    stamina = Math.max(0, stamina - 26 * dt);
    if (stamina <= 0.1) effectiveSprint = false;
  } else {
    const regen = isMoving ? 10 : 18;
    stamina = Math.min(100, stamina + regen * dt);
  }

  if (lampOn && oil > 0) {
    oil = Math.max(0, oil - oilDrainRate * dt);
    if (oil <= 0.01) lampOn = false;
  }

  return { stamina, oil, effectiveSprint, lampOn };
}

export function isPlayerLookingAt(
  playerX: number,
  playerZ: number,
  playerYaw: number,
  targetX: number,
  targetZ: number,
  coneDotThreshold = 0.55,
  maxDistance = 36
): boolean {
  const dx = targetX - playerX;
  const dz = targetZ - playerZ;
  const d = Math.hypot(dx, dz);
  if (d < 0.001 || d > maxDistance) return false;
  // In Three.js camera facing -Z when yaw = 0: forward = (-sin(yaw), -cos(yaw))
  const fx = -Math.sin(playerYaw);
  const fz = -Math.cos(playerYaw);
  const dot = (dx / d) * fx + (dz / d) * fz;
  return dot >= coneDotThreshold;
}

export function stepCowHerding(
  cow: CowState,
  playerX: number,
  playerZ: number,
  playerSprinting: boolean,
  lampOn: boolean,
  dt: number,
  colliders: readonly CircleCollider[]
): { newlyPenned: boolean; spookedNow: boolean } {
  if (cow.penned) {
    cow.wanderTimer -= dt;
    if (cow.wanderTimer <= 0) {
      cow.wanderTimer = 2 + Math.random() * 2.5;
      cow.wanderAngle = Math.random() * Math.PI * 2;
    }
    const tx = cow.x + Math.cos(cow.wanderAngle) * 0.45 * dt;
    const tz = cow.z + Math.sin(cow.wanderAngle) * 0.45 * dt;
    if (isInsideBox(tx, tz, PEN_BOUNDS, 1.3)) {
      cow.x = tx;
      cow.z = tz;
      cow.yaw = dampAngle(cow.yaw, cow.wanderAngle, 3, dt);
    }
    cow.vx = 0;
    cow.vz = 0;
    return { newlyPenned: false, spookedNow: false };
  }

  let spookedNow = false;
  cow.spookTimer = Math.max(0, cow.spookTimer - dt);
  cow.calmTimer = Math.max(0, cow.calmTimer - dt);

  const dxFromPlayer = cow.x - playerX;
  const dzFromPlayer = cow.z - playerZ;
  const dPlayer = Math.hypot(dxFromPlayer, dzFromPlayer);

  let desiredVx = 0;
  let desiredVz = 0;

  if (dPlayer < 4.8 && playerSprinting && cow.spookTimer <= 0) {
    cow.spookTimer = 2.6;
    spookedNow = true;
  }

  if (cow.spookTimer > 0 && dPlayer > 0.01) {
    // Bolt away wildly from the sprinting player
    const speed = 5.4;
    desiredVx = (dxFromPlayer / dPlayer) * speed;
    desiredVz = (dzFromPlayer / dPlayer) * speed;
  } else if (dPlayer < 10.5 && dPlayer > 0.01) {
    // Herding zone: gentle pressure pushes the cow away from player, biased slightly toward pen gate
    const pushStrength = (1 - dPlayer / 10.5) * (lampOn ? 3.1 : 2.3);
    const awayX = dxFromPlayer / dPlayer;
    const awayZ = dzFromPlayer / dPlayer;

    const penCenterX = (PEN_BOUNDS.minX + PEN_BOUNDS.maxX) * 0.5;
    const penCenterZ = (PEN_BOUNDS.minZ + PEN_BOUNDS.maxZ) * 0.5;
    const goalX = cow.z > PEN_BOUNDS.maxZ - 1 ? PEN_GATE_CENTER.x : penCenterX;
    const goalZ = cow.z > PEN_BOUNDS.maxZ - 1 ? PEN_GATE_CENTER.z : penCenterZ;

    const gx = goalX - cow.x;
    const gz = goalZ - cow.z;
    const gd = Math.hypot(gx, gz) || 1;
    const calmBonus = cow.calmTimer > 0 ? 0.55 : 0.25;

    desiredVx = (awayX * (1 - calmBonus) + (gx / gd) * calmBonus) * pushStrength;
    desiredVz = (awayZ * (1 - calmBonus) + (gz / gd) * calmBonus) * pushStrength;
  } else {
    // Idle grazing wander
    cow.wanderTimer -= dt;
    if (cow.wanderTimer <= 0) {
      cow.wanderTimer = 3 + Math.random() * 4;
      cow.wanderAngle = Math.random() * Math.PI * 2;
    }
    const wanderSpeed = 0.35;
    desiredVx = Math.cos(cow.wanderAngle) * wanderSpeed;
    desiredVz = Math.sin(cow.wanderAngle) * wanderSpeed;
  }

  const blend = 1 - Math.exp(-4.5 * dt);
  cow.vx += (desiredVx - cow.vx) * blend;
  cow.vz += (desiredVz - cow.vz) * blend;

  const speed = Math.hypot(cow.vx, cow.vz);
  if (speed > 0.1) {
    const resolved = resolveCircleCollisions(cow.x + cow.vx * dt, cow.z + cow.vz * dt, 0.9, colliders, WORLD_RADIUS - 6);
    cow.x = resolved.x;
    cow.z = resolved.z;
    cow.yaw = dampAngle(cow.yaw, Math.atan2(cow.vx, cow.vz), 5, dt);
  }

  if (isInsideBox(cow.x, cow.z, PEN_BOUNDS, 0.8)) {
    cow.penned = true;
    cow.spookTimer = 0;
    return { newlyPenned: true, spookedNow };
  }

  return { newlyPenned: false, spookedNow };
}

export function stepThreatAI(params: {
  threat: ThreatState;
  playerX: number;
  playerZ: number;
  playerYaw: number;
  lampOn: boolean;
  nightProgress: number;
  patrolPoints: readonly Vec2[];
  dt: number;
  graceActive: boolean;
}): { caughtPlayer: boolean; triggeredSting: boolean } {
  const { threat, playerX, playerZ, playerYaw, lampOn, nightProgress, patrolPoints, dt, graceActive } = params;
  const dPlayer = Math.hypot(playerX - threat.x, playerZ - threat.z);
  let triggeredSting = false;

  // Distracted state after player lands a Hit: enemy retreats/wanders harmlessly for 5 seconds
  if (threat.distractTimer > 0) {
    threat.distractTimer = Math.max(0, threat.distractTimer - dt);
    threat.alertness = 0;
    threat.telegraphTimer = 0;
    threat.mode = 'retreat';

    // Flee away initially, then pace confusedly at a safe distance
    const dx = threat.x - playerX;
    const dz = threat.z - playerZ;
    const dist = Math.hypot(dx, dz) || 1;
    if (dist < 14) {
      const fleeSpeed = 5.4;
      threat.x += (dx / dist) * fleeSpeed * dt;
      threat.z += (dz / dist) * fleeSpeed * dt;
      threat.yaw = dampAngle(threat.yaw, Math.atan2(dx, dz), 6, dt);
    } else {
      // Circling confused orbit far from player
      const tangentX = -dz / dist;
      const tangentZ = dx / dist;
      threat.x += tangentX * 2.2 * dt;
      threat.z += tangentZ * 2.2 * dt;
      threat.yaw = dampAngle(threat.yaw, Math.atan2(tangentX, tangentZ), 5, dt);
    }

    if (threat.distractTimer <= 0) {
      threat.mode = 'stalk';
      threat.timer = 0;
    }
    return { caughtPlayer: false, triggeredSting: false };
  }

  if (threat.kind === 'watcher') {
    const seen = isPlayerLookingAt(playerX, playerZ, playerYaw, threat.x, threat.z, 0.45, 34);
    if (seen || graceActive) {
      threat.mode = 'frozen';
      threat.alertness = Math.max(0, threat.alertness - dt * 0.4);
      return { caughtPlayer: false, triggeredSting: false };
    }
    threat.mode = 'approach';
    const speed = 2.8 + nightProgress * 2.2 + (lampOn ? 0.5 : 0);
    const inv = dPlayer > 0.01 ? 1 / dPlayer : 0;
    threat.x += (playerX - threat.x) * inv * speed * dt;
    threat.z += (playerZ - threat.z) * inv * speed * dt;
    threat.yaw = Math.atan2(playerX - threat.x, playerZ - threat.z);
    threat.alertness = Math.min(1, threat.alertness + dt * 0.8);
    return { caughtPlayer: !graceActive && dPlayer < 1.85, triggeredSting: false };
  }

  const detectRange = (lampOn ? 18 : 11) + nightProgress * 8;
  const baseSpeed =
    threat.kind === 'storm-spirit'
      ? 3.7 + nightProgress * 1.1
      : threat.kind === 'mohini'
      ? 2.2 + nightProgress * 1.1
      : 2.3 + nightProgress * 1.9;

  if (threat.mode === 'retreat') {
    threat.timer -= dt;
    const dx = threat.x - playerX;
    const dz = threat.z - playerZ;
    const inv = Math.hypot(dx, dz) > 0.01 ? 1 / Math.hypot(dx, dz) : 0;
    threat.x += dx * inv * 6.5 * dt;
    threat.z += dz * inv * 6.5 * dt;
    threat.yaw = Math.atan2(dx, dz);
    if (threat.timer <= 0 || dPlayer > 28) {
      threat.mode = 'stalk';
      threat.timer = 2.0;
    }
    return { caughtPlayer: false, triggeredSting: false };
  }

  if (threat.mode === 'telegraph' as never) {
    // defensive guard
    threat.mode = 'approach';
  }

  if (!graceActive && dPlayer < detectRange) {
    if (threat.mode === 'stalk') {
      threat.mode = 'approach';
      threat.telegraphTimer = 0.65;
      triggeredSting = true;
    }
    threat.alertness = Math.min(1, threat.alertness + dt * 0.75);

    if (threat.telegraphTimer > 0) {
      threat.telegraphTimer -= dt;
      threat.yaw = Math.atan2(playerX - threat.x, playerZ - threat.z);
      return { caughtPlayer: false, triggeredSting };
    }

    const inv = dPlayer > 0.01 ? 1 / dPlayer : 0;
    const chaseSpeed = dPlayer < 6.5 ? baseSpeed * 1.25 : baseSpeed;
    threat.x += (playerX - threat.x) * inv * chaseSpeed * dt;
    threat.z += (playerZ - threat.z) * inv * chaseSpeed * dt;
    threat.yaw = Math.atan2(playerX - threat.x, playerZ - threat.z);

    // Leopard temporarily retreats if blinded right at close range by lamp flare
    if (dPlayer < 1.8 && !graceActive) {
      return { caughtPlayer: true, triggeredSting };
    }
    return { caughtPlayer: false, triggeredSting };
  }

  // Patrol ring
  threat.mode = 'stalk';
  threat.alertness = Math.max(0, threat.alertness - dt * 0.35);
  if (patrolPoints.length > 0) {
    const wp = patrolPoints[threat.patrolIndex % patrolPoints.length];
    const dx = wp.x - threat.x;
    const dz = wp.z - threat.z;
    const wd = Math.hypot(dx, dz);
    if (wd < 2.2) {
      threat.patrolIndex = (threat.patrolIndex + 1) % patrolPoints.length;
    } else {
      const patrolSpeed = baseSpeed * 0.78;
      threat.x += (dx / wd) * patrolSpeed * dt;
      threat.z += (dz / wd) * patrolSpeed * dt;
      threat.yaw = dampAngle(threat.yaw, Math.atan2(dx, dz), 4, dt);
    }
  }

  return { caughtPlayer: false, triggeredSting: false };
}

export function defaultSaveData(): SaveData {
  return {
    unlockedMission: 1,
    completed: [],
    bestTimes: {},
    hardMode: false,
    muted: false,
    quality: 'high',
    language: 'en',
    devUnlocked: false,
  };
}

export function getEarnedUnlockMission(completed: MissionId[]): MissionId {
  if (!completed.length) return 1;
  const maxCompleted = Math.max(...completed);
  return Math.min(6, Math.max(1, maxCompleted + 1)) as MissionId;
}

export function lockMissionsToProgress(save: SaveData): SaveData {
  const earned = getEarnedUnlockMission(save.completed);
  return {
    ...save,
    unlockedMission: earned < 6 ? earned : 1,
    devUnlocked: false,
  };
}

export function parseSaveData(raw: string | null): SaveData {
  const fallback = defaultSaveData();
  if (!raw) return fallback;
  try {
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    const unlocked =
      typeof parsed.unlockedMission === 'number' && parsed.unlockedMission >= 1 && parsed.unlockedMission <= 6
        ? (Math.floor(parsed.unlockedMission) as MissionId)
        : 1;
    const completed = Array.isArray(parsed.completed)
      ? parsed.completed.filter((id): id is MissionId => typeof id === 'number' && id >= 1 && id <= 6)
        : [];
    const quality =
      parsed.quality === 'high' || parsed.quality === 'medium' || parsed.quality === 'low'
        ? parsed.quality
        : 'high';
    const language: Language = parsed.language === 'si' ? 'si' : 'en';
    const earned = getEarnedUnlockMission(Array.from(new Set(completed)));
    const devUnlocked = Boolean(parsed.devUnlocked) || unlocked > earned;
    return {
      unlockedMission: unlocked,
      completed: Array.from(new Set(completed)),
      bestTimes: parsed.bestTimes && typeof parsed.bestTimes === 'object' ? parsed.bestTimes : {},
      hardMode: Boolean(parsed.hardMode),
      muted: Boolean(parsed.muted),
      quality,
      language,
      devUnlocked,
    };
  } catch {
    return fallback;
  }
}

export function recordMissionCompletion(
  save: SaveData,
  missionId: MissionId,
  clearTimeSeconds: number
): SaveData {
  const completed = Array.from(new Set([...save.completed, missionId]));
  const prevBest = save.bestTimes[missionId];
  const bestTimes = { ...save.bestTimes };
  if (prevBest === undefined || clearTimeSeconds < prevBest) {
    bestTimes[missionId] = Math.round(clearTimeSeconds * 10) / 10;
  }
  const nextUnlock = Math.min(6, Math.max(save.unlockedMission, missionId + 1)) as MissionId;
  return {
    ...save,
    completed,
    bestTimes,
    unlockedMission: nextUnlock,
  };
}

export function loadSave(): SaveData {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return defaultSaveData();
    return parseSaveData(window.localStorage.getItem(SAVE_STORAGE_KEY));
  } catch {
    return defaultSaveData();
  }
}

export function persistSave(save: SaveData): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(save));
  } catch {
    // Ignore storage quota or private-mode errors safely
  }
}

export const DEV_UNLOCK_PASSWORD = '090507';

export const DEV_UNLOCK_WRONG_REACTIONS: ReadonlyArray<{
  emoji: string;
  title: string;
  message: string;
}> = [
  {
    emoji: '😂',
    title: 'Haha, nice try!',
    message: 'Play all missions to unlock them — no peeking past the village ghosts!',
  },
  {
    emoji: '🤣',
    title: 'Nope, busted!',
    message: 'Grab your oil lamp and play all missions to unlock them properly!',
  },
  {
    emoji: '👻',
    title: 'Boo! Wrong code!',
    message: 'Even the Walauwa spirits are giggling. Play all missions to unlock them!',
  },
  {
    emoji: '🤨',
    title: 'Sneaky sneaky...',
    message: 'That password went straight into the paddy mud! Play all missions to unlock them!',
  },
];

export function checkDevUnlockPassword(
  input: string,
  attemptIndex = 0,
  lang: Language = 'en'
): { ok: true } | { ok: false; emoji: string; title: string; message: string } {
  if (input.trim() === DEV_UNLOCK_PASSWORD) {
    return { ok: true };
  }
  const pool = lang === 'si' ? DEV_UNLOCK_WRONG_REACTIONS_SI : DEV_UNLOCK_WRONG_REACTIONS;
  const idx = Math.abs(Math.floor(attemptIndex)) % pool.length;
  return { ok: false, ...pool[idx] };
}
