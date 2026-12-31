export type MissionId = 1 | 2 | 3 | 4 | 5 | 6;

export type GamePhase = 'title' | 'playing' | 'paused' | 'complete' | 'gameover';

export type QualityLevel = 'high' | 'medium' | 'low';

export type Language = 'en' | 'si';

export interface Vec2 {
  x: number;
  z: number;
}

export interface CircleCollider {
  x: number;
  z: number;
  r: number;
  label?: string;
}

export interface BoxBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface MissionMeta {
  id: MissionId;
  code: string;
  title: string;
  sinhalaSubtitle: string;
  timeLabel: string;
  objectiveLabel: string;
  targetCount: number;
  implementedLevel: 'full' | 'playable-stub';
  description: string;
  startHour: number;
  durationSeconds: number;
}

export interface SaveData {
  unlockedMission: MissionId;
  completed: MissionId[];
  bestTimes: Partial<Record<MissionId, number>>;
  hardMode: boolean;
  muted: boolean;
  quality: QualityLevel;
  language: Language;
  devUnlocked: boolean;
}

export interface RadarBlip {
  x: number;
  z: number;
  kind: 'objective' | 'cow' | 'cow-penned' | 'item' | 'threat' | 'pen';
  urgent?: boolean;
}

export interface HudSnapshot {
  phase: GamePhase;
  missionId: MissionId;
  missionTitle: string;
  objectiveText: string;
  progress: number;
  target: number;
  clockText: string;
  nightProgress: number; // 0 = start of mission, 1 = time limit reached
  stamina: number; // 0..100
  staminaGhost: number; // 0..100 trailing bar
  oil: number; // 0..100
  sanity: number; // 0..100
  fear: number; // 0..1
  lampOn: boolean;
  hardMode: boolean;
  muted: boolean;
  pointerLocked: boolean;
  interactPrompt: string | null;
  caption: string | null;
  playerX: number;
  playerZ: number;
  playerYOffset: number;
  playerYaw: number;
  isGrounded: boolean;
  runToggleOn: boolean;
  hitCooldown: number;
  enemyDistractedSeconds: number;
  hitFreezeSeconds: number;
  hitCount: number;
  playerSlowSeconds: number;
  threatDistance: number;
  radarBlips: RadarBlip[];
  elapsedSeconds: number;
  scaresTriggered: number;
  deathReason: string | null;
  quality: QualityLevel;
  isTouch: boolean;
}

export interface RunSummary {
  missionId: MissionId;
  missionTitle: string;
  outcome: 'complete' | 'gameover';
  clearTimeSeconds: number;
  bestTimeSeconds: number | null;
  progress: number;
  target: number;
  scaresTriggered: number;
  reason: string;
}

export interface CowState {
  id: number;
  name: string;
  x: number;
  z: number;
  vx: number;
  vz: number;
  yaw: number;
  penned: boolean;
  spookTimer: number;
  calmTimer: number;
  wanderAngle: number;
  wanderTimer: number;
}

export interface ThreatState {
  kind: 'leopard' | 'mohini' | 'watcher' | 'banyan-shade' | 'storm-spirit';
  x: number;
  z: number;
  yaw: number;
  mode: 'stalk' | 'approach' | 'retreat' | 'lunge' | 'frozen';
  timer: number;
  alertness: number; // 0..1
  patrolIndex: number;
  telegraphTimer: number;
  distractTimer: number; // > 0 means stunned/distracted after being hit (5s)
  hp?: number;
  maxHp?: number;
  eliminated?: boolean;
  hitFlashTimer?: number;
}

export interface MobileInputState {
  moveX: number;
  moveY: number;
  sprint: boolean;
  lookDeltaX: number;
  lookDeltaY: number;
}
