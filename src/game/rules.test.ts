import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BOSS_ENEMY_COUNT,
  BOSS_ENEMY_HP,
  BOSS_FREEZE_HIT_THRESHOLD,
  BOSS_FREEZE_SECONDS,
  BOSS_SLOW_SECONDS,
  DEV_UNLOCK_PASSWORD,
  FINAL_BOSS_MISSION_ID,
  HIT_DISTRACT_SECONDS,
  PEN_BOUNDS,
  PLAYER_RUN_SPEED,
  PLAYER_SLOW_SPEED,
  checkDevUnlockPassword,
  clampDt,
  defaultSaveData,
  formatVillageClock,
  getPlayerMoveSpeed,
  groundHeightAt,
  isPlayerLookingAt,
  lockMissionsToProgress,
  parseSaveData,
  recordMissionCompletion,
  resolveCircleCollisions,
  stepBossEnemies,
  stepCowHerding,
  stepPlayerJump,
  stepThreatAI,
  tryHitBossEnemies,
  tryHitThreat,
  updateStaminaAndOil,
} from './rules';
import { translateRuntimeText } from './i18n';
import type { CowState, ThreatState } from './types';

test('clampDt caps large frame spikes and rejects invalid values', () => {
  assert.equal(clampDt(0.016), 0.016);
  assert.equal(clampDt(2.5), 0.05);
  assert.equal(clampDt(-0.2), 0);
  assert.equal(clampDt(Number.NaN), 0);
});

test('groundHeightAt is finite and smooth around origin', () => {
  const h0 = groundHeightAt(0, 0, 1);
  const h1 = groundHeightAt(0.5, 0.5, 1);
  assert.ok(Number.isFinite(h0));
  assert.ok(Math.abs(h1 - h0) < 0.5);
});

test('resolveCircleCollisions pushes player out of tree trunk and clamps world radius', () => {
  const out = resolveCircleCollisions(0.2, 0, 0.5, [{ x: 0, z: 0, r: 1 }], 40);
  assert.ok(Math.hypot(out.x, out.z) >= 1.49);

  const rim = resolveCircleCollisions(100, 0, 0.5, [], 40);
  assert.ok(Math.hypot(rim.x, rim.z) <= 40.01);
});

test('updateStaminaAndOil drains stamina while sprinting and turns off lamp at 0 oil', () => {
  const s1 = updateStaminaAndOil({
    stamina: 50,
    oil: 0.1,
    isMoving: true,
    isSprinting: true,
    lampOn: true,
    oilDrainRate: 1,
    dt: 0.2,
  });
  assert.ok(s1.stamina < 50);
  assert.equal(s1.effectiveSprint, true);
  assert.equal(s1.oil, 0);
  assert.equal(s1.lampOn, false);
});

test('stepCowHerding spooks cow when player sprints closely and marks penned inside pen bounds', () => {
  const cow: CowState = {
    id: 1,
    name: 'Kalu',
    x: 2,
    z: 0,
    vx: 0,
    vz: 0,
    yaw: 0,
    penned: false,
    spookTimer: 0,
    calmTimer: 0,
    wanderAngle: 0,
    wanderTimer: 2,
  };
  const r = stepCowHerding(cow, 0, 0, true, true, 0.05, []);
  assert.equal(r.spookedNow, true);
  assert.ok(cow.x > 2);

  cow.x = (PEN_BOUNDS.minX + PEN_BOUNDS.maxX) * 0.5;
  cow.z = (PEN_BOUNDS.minZ + PEN_BOUNDS.maxZ) * 0.5;
  const r2 = stepCowHerding(cow, 30, 30, false, true, 0.05, []);
  assert.equal(r2.newlyPenned, true);
  assert.equal(cow.penned, true);
});

test('isPlayerLookingAt accurately detects objects inside forward camera cone', () => {
  // yaw=0 looks toward -Z
  assert.equal(isPlayerLookingAt(0, 0, 0, 0, -10, 0.5, 30), true);
  assert.equal(isPlayerLookingAt(0, 0, 0, 0, 10, 0.5, 30), false);
});

test('watcher stalker freezes when player looks directly at it and moves when unobserved', () => {
  const watcher: ThreatState = {
    kind: 'watcher',
    x: 0,
    z: -10,
    yaw: 0,
    mode: 'stalk',
    timer: 0,
    alertness: 0,
    patrolIndex: 0,
    telegraphTimer: 0,
    distractTimer: 0,
  };
  stepThreatAI({
    threat: watcher,
    playerX: 0,
    playerZ: 0,
    playerYaw: 0, // looking straight at -Z
    lampOn: true,
    nightProgress: 0.2,
    patrolPoints: [],
    dt: 0.05,
    graceActive: false,
  });
  assert.equal(watcher.mode, 'frozen');
  assert.equal(watcher.z, -10);

  stepThreatAI({
    threat: watcher,
    playerX: 0,
    playerZ: 0,
    playerYaw: Math.PI, // looking away at +Z
    lampOn: true,
    nightProgress: 0.2,
    patrolPoints: [],
    dt: 0.05,
    graceActive: false,
  });
  assert.equal(watcher.mode, 'approach');
  assert.ok(watcher.z > -10);
});

test('save serialization unlocks next mission and keeps best time', () => {
  const base = defaultSaveData();
  const s1 = recordMissionCompletion(base, 1, 95.4);
  assert.equal(s1.unlockedMission, 2);
  assert.deepEqual(s1.completed, [1]);
  assert.equal(s1.bestTimes[1], 95.4);

  const s2 = recordMissionCompletion(s1, 1, 120);
  assert.equal(s2.bestTimes[1], 95.4);

  const parsed = parseSaveData(JSON.stringify(s2));
  assert.equal(parsed.unlockedMission, 2);
  assert.equal(parsed.bestTimes[1], 95.4);

  const corrupt = parseSaveData('{not-json');
  assert.equal(corrupt.unlockedMission, 1);
});

test('formatVillageClock advances cleanly from dusk into night', () => {
  assert.equal(formatVillageClock(18.25, 0, 0.35), '18:15');
  assert.equal(formatVillageClock(18.25, 180, 0.35), '19:18');
});

test('stepPlayerJump launches upward, reaches peak height, and lands smoothly', () => {
  let j = { yOffset: 0, vy: 0, grounded: true };
  const takeoff = stepPlayerJump(j, true, 0.016);
  assert.equal(takeoff.jumpedNow, true);
  assert.equal(takeoff.state.grounded, false);
  assert.ok(takeoff.state.yOffset > 0);
  j = takeoff.state;

  let landed = false;
  for (let i = 0; i < 80; i++) {
    const step = stepPlayerJump(j, false, 0.02);
    j = step.state;
    if (step.landedNow) {
      landed = true;
      break;
    }
  }
  assert.equal(landed, true);
  assert.equal(j.yOffset, 0);
  assert.equal(j.grounded, true);
});

test('tryHitThreat distracts enemy for 5 seconds and prevents capture during distraction', () => {
  const threat: ThreatState = {
    kind: 'leopard',
    x: 0,
    z: -3,
    yaw: 0,
    mode: 'approach',
    timer: 0,
    alertness: 1,
    patrolIndex: 0,
    telegraphTimer: 0,
    distractTimer: 0,
  };

  const miss = tryHitThreat({
    playerX: 0,
    playerZ: 12,
    playerYaw: 0,
    threat,
    hitCooldown: 0,
  });
  assert.equal(miss.hit, false);
  assert.equal(threat.distractTimer, 0);

  const landed = tryHitThreat({
    playerX: 0,
    playerZ: 0,
    playerYaw: 0,
    threat,
    hitCooldown: 0,
  });
  assert.equal(landed.hit, true);
  assert.equal(threat.distractTimer, HIT_DISTRACT_SECONDS);
  assert.equal(threat.mode, 'retreat');

  // Even right next to the player, distracted enemy flees and cannot catch them for 5s
  const ai = stepThreatAI({
    threat,
    playerX: 0,
    playerZ: 0,
    playerYaw: 0,
    lampOn: true,
    nightProgress: 0.5,
    patrolPoints: [],
    dt: 0.05,
    graceActive: false,
  });
  assert.equal(ai.caughtPlayer, false);
  assert.ok(threat.distractTimer > 4.9 && threat.distractTimer < 5.0);
  assert.ok(threat.z < -3); // retreated further away

  // After 5 seconds pass, enemy resumes stalking
  stepThreatAI({
    threat,
    playerX: 0,
    playerZ: 0,
    playerYaw: 0,
    lampOn: true,
    nightProgress: 0.5,
    patrolPoints: [],
    dt: 5.0,
    graceActive: false,
  });
  assert.equal(threat.distractTimer, 0);
  assert.equal(threat.mode, 'stalk');
});

test('Final Boss Mission 6: 2 hits eliminate each of 5 enemies and all chase player', () => {
  const enemies: ThreatState[] = Array.from({ length: BOSS_ENEMY_COUNT }, (_, i) => ({
    kind: 'leopard',
    x: 0,
    z: -3 - i * 10,
    yaw: 0,
    mode: 'approach',
    timer: 0,
    alertness: 1,
    patrolIndex: 0,
    telegraphTimer: 0,
    distractTimer: 0,
    hp: BOSS_ENEMY_HP,
    maxHp: BOSS_ENEMY_HP,
    eliminated: false,
  }));

  // First hit drops HP 2 -> 1 and distracts enemy for 5s
  const h1 = tryHitBossEnemies({
    playerX: 0,
    playerZ: 0,
    playerYaw: 0,
    enemies,
    hitCooldown: 0,
    hitCount: 0,
    hitFreezeTimer: 0,
  });
  assert.equal(h1.hit, true);
  assert.equal(h1.eliminated, false);
  assert.equal(h1.triggeredSlow, true);
  assert.equal(enemies[0].hp, 1);
  assert.equal(enemies[0].distractTimer, HIT_DISTRACT_SECONDS);

  // Second hit eliminates enemy 0
  const h2 = tryHitBossEnemies({
    playerX: 0,
    playerZ: 0,
    playerYaw: 0,
    enemies,
    hitCooldown: 0,
    hitCount: h1.newHitCount,
    hitFreezeTimer: 0,
  });
  assert.equal(h2.hit, true);
  assert.equal(h2.eliminated, true);
  assert.equal(enemies[0].eliminated, true);

  // All remaining living enemies chase player toward Z = 0
  const startZ = enemies[1].z;
  stepBossEnemies({
    enemies,
    playerX: 0,
    playerZ: 0,
    dt: 0.1,
    graceActive: false,
  });
  assert.ok(enemies[1].z > startZ);
});

test('Final Boss Mission 6: 11th hit freezes hitting power for 8 seconds and player slow works for 2s', () => {
  const enemies: ThreatState[] = [
    {
      kind: 'mohini',
      x: 0,
      z: -3,
      yaw: 0,
      mode: 'approach',
      timer: 0,
      alertness: 1,
      patrolIndex: 0,
      telegraphTimer: 0,
      distractTimer: 0,
      hp: 2,
      maxHp: 2,
      eliminated: false,
    },
  ];

  // Reaching 11th hit triggers 8-second freeze
  const r = tryHitBossEnemies({
    playerX: 0,
    playerZ: 0,
    playerYaw: 0,
    enemies,
    hitCooldown: 0,
    hitCount: BOSS_FREEZE_HIT_THRESHOLD - 1,
    hitFreezeTimer: 0,
  });
  assert.equal(r.triggeredFreeze, true);
  assert.equal(r.newFreezeTimer, BOSS_FREEZE_SECONDS);

  // During freeze, hitting is blocked
  const blocked = tryHitBossEnemies({
    playerX: 0,
    playerZ: 0,
    playerYaw: 0,
    enemies,
    hitCooldown: 0,
    hitCount: r.newHitCount,
    hitFreezeTimer: 4.0,
  });
  assert.equal(blocked.attempted, false);

  // Player slow speed applies for 2 seconds, then full run outspeeds boss enemies
  assert.equal(
    getPlayerMoveSpeed({ sprinting: true, slowTimer: BOSS_SLOW_SECONDS, missionId: FINAL_BOSS_MISSION_ID }),
    PLAYER_SLOW_SPEED
  );
  assert.equal(
    getPlayerMoveSpeed({ sprinting: true, slowTimer: 0, missionId: FINAL_BOSS_MISSION_ID }),
    PLAYER_RUN_SPEED
  );
});

test('Dev unlock password accepts 090507 and returns funny play-all reaction on wrong guess', () => {
  assert.equal(DEV_UNLOCK_PASSWORD, '090507');
  assert.deepEqual(checkDevUnlockPassword('090507'), { ok: true });
  assert.deepEqual(checkDevUnlockPassword(' 090507 '), { ok: true });

  const w0 = checkDevUnlockPassword('123456', 0);
  assert.equal(w0.ok, false);
  if (!w0.ok) {
    assert.ok(w0.emoji.length > 0);
    assert.match(w0.message.toLowerCase(), /play all/);
  }

  const w1 = checkDevUnlockPassword('000000', 1);
  assert.equal(w1.ok, false);
  if (!w0.ok && !w1.ok) {
    assert.notEqual(w0.message, w1.message);
  }

  const siWrong = checkDevUnlockPassword('999999', 0, 'si');
  assert.equal(siWrong.ok, false);
  if (!siWrong.ok) {
    assert.ok(siWrong.emoji.length > 0);
    assert.match(siWrong.message, /මෙහෙයුම්/);
  }
});

test('lockMissionsToProgress relocks dev-unlocked missions back to earned progress', () => {
  const fresh = { ...defaultSaveData(), unlockedMission: 6 as const, devUnlocked: true };
  const relockedFresh = lockMissionsToProgress(fresh);
  assert.equal(relockedFresh.unlockedMission, 1);
  assert.equal(relockedFresh.devUnlocked, false);

  const earned2 = recordMissionCompletion(defaultSaveData(), 1, 80);
  const devEarned2 = { ...earned2, unlockedMission: 6 as const, devUnlocked: true };
  const relocked2 = lockMissionsToProgress(devEarned2);
  assert.equal(relocked2.unlockedMission, 2);
  assert.equal(relocked2.devUnlocked, false);

  assert.equal(
    translateRuntimeText('Swing missed (3/11 before freeze).', 'si'),
    'පහර වැදුණේ නෑ (අවහිර වීමට 3/11).'
  );
  assert.equal(translateRuntimeText('The oil lamp is dry.', 'en'), 'The oil lamp is dry.');
});
