import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RathriAudio } from './audio';
import { buildMissionWorld, type BuiltMissionWorld } from './missions';
import {
  BOSS_SLOW_SECONDS,
  FINAL_BOSS_MISSION_ID,
  PEN_BOUNDS,
  WORLD_RADIUS,
  clampDt,
  formatVillageClock,
  getMissionMeta,
  getPlayerMoveSpeed,
  groundHeightAt,
  isInsideBox,
  loadSave,
  lockMissionsToProgress,
  persistSave,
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
import { createProceduralTextures, type MaterialTextureSet } from './textures';
import type {
  GamePhase,
  HudSnapshot,
  Language,
  MissionId,
  MobileInputState,
  QualityLevel,
  RadarBlip,
  RunSummary,
  SaveData,
} from './types';

function detectSoftwareGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function disposeObjectTree(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) {
      mesh.geometry.dispose();
    }
    const mat = (mesh as { material?: THREE.Material | THREE.Material[] }).material;
    if (Array.isArray(mat)) {
      mat.forEach((m) => m.dispose());
    } else if (mat) {
      mat.dispose();
    }
  });
}

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onRunComplete: (summary: RunSummary, save: SaveData) => void;
  onSaveChange: (save: SaveData) => void;
  onPhaseChange: (phase: GamePhase) => void;
}

const _skyColorA = new THREE.Color();
const _skyColorB = new THREE.Color();
const _skyColorOut = new THREE.Color();

export class RathriEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private hemiLight: THREE.HemisphereLight;
  private dirLight: THREE.DirectionalLight;
  private lampLight: THREE.SpotLight;
  private lampTarget: THREE.Object3D;
  private lampHalo: THREE.PointLight;
  private textures: MaterialTextureSet;
  private audio = new RathriAudio();
  private world: BuiltMissionWorld | null = null;
  private fireflies: THREE.Points | null = null;
  private fireflyBaseY: Float32Array = new Float32Array(0);
  private fog: THREE.FogExp2;

  private save: SaveData;
  private phase: GamePhase = 'title';
  private missionId: MissionId = 1;
  private elapsedSeconds = 0;
  private animTime = 0;
  private graceTimer = 4.0;
  private lastHudPush = 0;
  private frameId = 0;
  private lastFrameMs = 0;
  private disposed = false;

  // Player state
  private playerX = 0;
  private playerZ = 12;
  private playerYOffset = 0;
  private playerVy = 0;
  private playerGrounded = true;
  private runToggleOn = false;
  private hitCooldown = 0;
  private hitSwingTimer = 0;
  private hitstopTimer = 0;
  private hitCount = 0;
  private hitFreezeTimer = 0;
  private playerSlowTimer = 0;
  private pendingJump = false;
  private playerYaw = 0.16;
  private playerPitch = -0.04;
  private stamina = 100;
  private staminaGhost = 100;
  private oil = 100;
  private sanity = 100;
  private fear = 0;
  private lampOn = true;
  private walkBobDist = 0;
  private cameraTrauma = 0;
  private scaresTriggered = 0;
  private lastStingTime = -10;
  private deathReason: string | null = null;
  private interactPrompt: string | null = null;
  private caption: string | null = null;
  private captionTimer = 0;
  private progress = 0;
  private pointerLocked = false;
  private dragLooking = false;
  private lastDragX = 0;
  private lastDragY = 0;

  // Input state
  private keys = new Set<string>();
  private justPressed = new Set<string>();
  private mobileInput: MobileInputState = {
    moveX: 0,
    moveY: 0,
    sprint: false,
    lookDeltaX: 0,
    lookDeltaY: 0,
  };
  private isTouch = false;

  // Listeners bound refs
  private resizeObserver: ResizeObserver;
  private onKeyDownBound: (e: KeyboardEvent) => void;
  private onKeyUpBound: (e: KeyboardEvent) => void;
  private onMouseMoveBound: (e: MouseEvent) => void;
  private onMouseDownBound: (e: MouseEvent) => void;
  private onMouseUpBound: () => void;
  private onPointerLockChangeBound: () => void;
  private onBlurBound: () => void;
  private onContextLostBound: (e: Event) => void;
  private onContextRestoredBound: () => void;

  constructor(container: HTMLElement, callbacks: EngineCallbacks, initialSave: SaveData) {
    this.container = container;
    this.callbacks = callbacks;
    this.save = { ...initialSave };
    this.audio.setMuted(this.save.muted);
    this.isTouch =
      typeof window !== 'undefined' &&
      ('ontouchstart' in window || navigator.maxTouchPoints > 0 || window.innerWidth <= 820);

    this.isSoftwareGl = detectSoftwareGl();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.applyQuality(this.save.quality);

    const rect = this.container.getBoundingClientRect();
    const w = Math.max(1, rect.width || window.innerWidth);
    const h = Math.max(1, rect.height || window.innerHeight);
    this.renderer.setSize(w, h);
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.setAttribute('data-testid', 'game-canvas');
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x1e1920);
    this.fog = new THREE.FogExp2(0x1e1920, 0.024);
    this.scene.fog = this.fog;

    // Zero-dependency procedural studio environment map on every device
    try {
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      pmrem.dispose();
    } catch {
      // Safe fallback if PMREM unavailable
    }

    const initialAspect = w / h;
    this.camera = new THREE.PerspectiveCamera(initialAspect < 0.85 ? 80 : 68, initialAspect, 0.15, 160);
    this.scene.add(this.camera);

    // Balanced warm/cool lighting rig
    this.hemiLight = new THREE.HemisphereLight(0x736b88, 0x3b2416, 1.05);
    this.scene.add(this.hemiLight);

    this.dirLight = new THREE.DirectionalLight(0xffb36c, 1.35);
    this.dirLight.position.set(-22, 18, -28);
    this.dirLight.castShadow = !this.isSoftwareGl && this.save.quality !== 'low';
    this.dirLight.shadow.mapSize.set(1024, 1024);
    this.dirLight.shadow.camera.near = 2;
    this.dirLight.shadow.camera.far = 90;
    const sd = 34;
    this.dirLight.shadow.camera.left = -sd;
    this.dirLight.shadow.camera.right = sd;
    this.dirLight.shadow.camera.top = sd;
    this.dirLight.shadow.camera.bottom = -sd;
    this.dirLight.shadow.bias = -0.0005;
    this.dirLight.shadow.normalBias = 0.02;
    this.scene.add(this.dirLight);

    // Handheld brass oil lamp / torch cone
    this.lampLight = new THREE.SpotLight(0xffc982, 16, 26, Math.PI * 0.28, 0.58, 1.35);
    this.lampTarget = new THREE.Object3D();
    this.lampLight.position.set(0.24, -0.2, -0.1);
    this.lampTarget.position.set(0, -0.2, -6);
    this.camera.add(this.lampLight);
    this.camera.add(this.lampTarget);
    this.lampLight.target = this.lampTarget;

    // Warm local spill near player hands
    this.lampHalo = new THREE.PointLight(0xffa752, 2.2, 6.5, 1.6);
    this.lampHalo.position.set(0.18, -0.22, -0.3);
    this.camera.add(this.lampHalo);

    this.textures = createProceduralTextures(this.renderer.capabilities.getMaxAnisotropy());
    this.createFireflies();

    // Load Mission 1 immediately for the Live World Camera Tour title stage
    this.loadMission(1, 'title');

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Bind listeners
    this.onKeyDownBound = this.handleKeyDown.bind(this);
    this.onKeyUpBound = this.handleKeyUp.bind(this);
    this.onMouseMoveBound = this.handleMouseMove.bind(this);
    this.onMouseDownBound = this.handleMouseDown.bind(this);
    this.onMouseUpBound = this.handleMouseUp.bind(this);
    this.onPointerLockChangeBound = this.handlePointerLockChange.bind(this);
    this.onBlurBound = this.handleBlur.bind(this);
    this.onContextLostBound = (e: Event) => e.preventDefault();
    this.onContextRestoredBound = () => this.renderer.render(this.scene, this.camera);

    window.addEventListener('keydown', this.onKeyDownBound);
    window.addEventListener('keyup', this.onKeyUpBound);
    window.addEventListener('mousemove', this.onMouseMoveBound);
    window.addEventListener('mouseup', this.onMouseUpBound);
    window.addEventListener('blur', this.onBlurBound);
    document.addEventListener('visibilitychange', this.onBlurBound);
    document.addEventListener('pointerlockchange', this.onPointerLockChangeBound);
    this.renderer.domElement.addEventListener('mousedown', this.onMouseDownBound);
    this.renderer.domElement.addEventListener('webglcontextlost', this.onContextLostBound);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.onContextRestoredBound);

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);

    this.lastFrameMs = performance.now();
    this.scheduleNextFrame();
  }

  private createFireflies(): void {
    const count = 75;
    const positions = new Float32Array(count * 3);
    this.fireflyBaseY = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 4 + Math.random() * 34;
      const y = 0.8 + Math.random() * 3.6;
      positions[i * 3] = Math.cos(a) * r;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = Math.sin(a) * r;
      this.fireflyBaseY[i] = y;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xffd27a,
      map: this.textures.flameMap,
      size: 0.48,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.fireflies = new THREE.Points(geo, mat);
    this.scene.add(this.fireflies);

    // Subtle misty Sri Lankan dusk moon glow behind the estate horizon
    const moonGeo = new THREE.PlaneGeometry(18, 18);
    const moonMat = new THREE.MeshBasicMaterial({
      color: 0xe6d4b3,
      map: this.textures.flameMap,
      transparent: true,
      opacity: 0.42,
      fog: false,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const moon = new THREE.Mesh(moonGeo, moonMat);
    moon.position.set(-18, 26, -98);
    this.scene.add(moon);
  }

  private setPhase(phase: GamePhase): void {
    this.phase = phase;
    const domState = phase === 'complete' ? 'gameover' : phase;
    if (typeof document !== 'undefined') {
      document.body.dataset.state = domState;
      document.body.dataset.mission = String(this.missionId);
    }
    if (phase !== 'playing') {
      this.keys.clear();
      this.justPressed.clear();
      this.dragLooking = false;
      if (document.pointerLockElement === this.renderer.domElement) {
        try {
          document.exitPointerLock?.();
        } catch {
          // Ignore exitPointerLock error in sandboxed iframes
        }
      }
    }
    this.callbacks.onPhaseChange(phase);
    this.pushHud(true);
  }

  private loadMission(id: MissionId, targetPhase: GamePhase): void {
    if (this.world) {
      this.scene.remove(this.world.root);
      disposeObjectTree(this.world.root);
      this.world = null;
    }
    this.missionId = id;
    this.world = buildMissionWorld(id, this.textures);
    this.scene.add(this.world.root);

    this.playerX = this.world.spawn.x;
    this.playerZ = this.world.spawn.z;
    this.playerYOffset = 0;
    this.playerVy = 0;
    this.playerGrounded = true;
    this.runToggleOn = false;
    this.hitCooldown = 0;
    this.hitSwingTimer = 0;
    this.hitstopTimer = 0;
    this.hitCount = 0;
    this.hitFreezeTimer = 0;
    this.playerSlowTimer = 0;
    this.pendingJump = false;
    this.playerYaw = this.world.spawn.yaw;
    this.playerPitch = -0.04;
    this.stamina = 100;
    this.staminaGhost = 100;
    this.oil = 100;
    this.sanity = 100;
    this.fear = 0;
    this.lampOn = true;
    this.elapsedSeconds = 0;
    this.graceTimer = 4.0;
    this.cameraTrauma = 0;
    this.scaresTriggered = 0;
    this.deathReason = null;
    this.progress = 0;
    this.interactPrompt = null;
    this.showCaption(this.world.introCaption, 5.5);

    this.scene.background = new THREE.Color(this.world.skyStart);
    this.fog.color.setHex(this.world.skyStart);
    this.fog.density = this.world.fogDensityStart;
    this.hemiLight.color.setHex(this.world.hemiSky);
    this.hemiLight.groundColor.setHex(this.world.hemiGround);
    this.hemiLight.intensity = this.world.hemiIntensityStart;
    this.dirLight.color.setHex(this.world.dirColor);
    this.dirLight.intensity = this.world.dirIntensityStart;

    this.syncCameraToPlayer(0);
    this.setPhase(targetPhase);
  }

  public startMission(id: MissionId = this.missionId, unlockAudio = true): void {
    if (unlockAudio) {
      this.audio.unlock();
    }
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    this.loadMission(id, 'playing');
    if (unlockAudio) {
      this.audio.playTempleBell(0.2);
      if (id === 2 || id === 4 || id === 6) {
        this.audio.playDistantDrum(0.18);
      }
      if (id === 6) {
        this.audio.playDistantThunder(0.24);
        this.audio.playSinhalaWhisper(0.22);
      }
    }
  }

  public resume(): void {
    if (this.phase === 'paused') {
      this.audio.unlock();
      this.setPhase('playing');
    }
  }

  public pause(): void {
    if (this.phase === 'playing') {
      this.audio.pause();
      this.setPhase('paused');
    }
  }

  public returnToTitle(): void {
    this.audio.pause();
    this.loadMission(1, 'title');
  }

  public restartMission(): void {
    this.startMission(this.missionId);
  }

  public toggleMute(): void {
    this.save = { ...this.save, muted: !this.save.muted };
    this.audio.setMuted(this.save.muted);
    persistSave(this.save);
    this.callbacks.onSaveChange(this.save);
    this.pushHud(true);
  }

  public toggleHardMode(): void {
    this.save = { ...this.save, hardMode: !this.save.hardMode };
    persistSave(this.save);
    this.callbacks.onSaveChange(this.save);
    this.pushHud(true);
  }

  public setQuality(q: QualityLevel): void {
    this.save = { ...this.save, quality: q };
    this.applyQuality(q);
    persistSave(this.save);
    this.callbacks.onSaveChange(this.save);
    this.pushHud(true);
  }

  public toggleLamp(): void {
    if (this.phase !== 'playing') return;
    if (!this.lampOn && this.oil <= 0.5) {
      this.showCaption('The oil lamp is dry.', 2.2);
      return;
    }
    this.lampOn = !this.lampOn;
    this.audio.unlock();
    this.audio.playLampToggle(this.lampOn);
    this.pushHud(true);
  }

  public triggerInteract(): void {
    if (this.phase !== 'playing' || !this.world) return;
    this.audio.unlock();
    this.performInteract();
  }

  public triggerJump(): void {
    if (this.phase !== 'playing') return;
    this.audio.unlock();
    this.pendingJump = true;
  }

  public toggleRun(): void {
    if (this.phase !== 'playing') return;
    this.audio.unlock();
    this.runToggleOn = !this.runToggleOn;
    this.pushHud(true);
  }

  public triggerHit(): void {
    if (this.phase !== 'playing' || !this.world) return;
    this.audio.unlock();
    this.performHit();
  }

  public setMobileInput(patch: Partial<MobileInputState>): void {
    if (patch.moveX !== undefined) this.mobileInput.moveX = patch.moveX;
    if (patch.moveY !== undefined) this.mobileInput.moveY = patch.moveY;
    if (patch.sprint !== undefined) this.mobileInput.sprint = patch.sprint;
    if (patch.lookDeltaX) this.mobileInput.lookDeltaX += patch.lookDeltaX;
    if (patch.lookDeltaY) this.mobileInput.lookDeltaY += patch.lookDeltaY;
  }

  public unlockAllMissions(): void {
    this.save = { ...this.save, unlockedMission: 6, devUnlocked: true };
    persistSave(this.save);
    this.callbacks.onSaveChange({ ...this.save });
  }

  public lockMissions(): void {
    this.save = lockMissionsToProgress(this.save);
    persistSave(this.save);
    this.callbacks.onSaveChange({ ...this.save });
  }

  public setLanguage(lang: Language): void {
    this.save = { ...this.save, language: lang };
    persistSave(this.save);
    this.callbacks.onSaveChange({ ...this.save });
    this.pushHud(true);
  }

  private applyQuality(q: QualityLevel): void {
    const dpr = this.isSoftwareGl ? 1 : q === 'high' ? Math.min(window.devicePixelRatio, 2) : q === 'medium' ? 1.25 : 1;
    this.renderer.setPixelRatio(dpr);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && q !== 'low';
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    if (this.dirLight) {
      this.dirLight.castShadow = !this.isSoftwareGl && q !== 'low';
    }
  }

  private showCaption(text: string, duration = 3.6): void {
    this.caption = text;
    this.captionTimer = duration;
  }

  private handleResize(): void {
    const rect = this.container.getBoundingClientRect();
    const w = Math.max(1, rect.width || window.innerWidth);
    const h = Math.max(1, rect.height || window.innerHeight);
    const aspect = w / h;
    this.camera.fov = aspect < 0.85 ? 80 : 68;
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  private handleKeyDown(e: KeyboardEvent): void {
    const target = e.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT' ||
        target.isContentEditable)
    ) {
      return;
    }
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    if (this.phase === 'title' && (e.code === 'Enter' || e.code === 'Space')) {
      this.startMission(this.missionId);
      return;
    }
    if (e.code === 'Escape' || e.code === 'KeyP') {
      if (this.phase === 'playing') this.pause();
      else if (this.phase === 'paused') this.resume();
      return;
    }
    if (e.code === 'KeyM') {
      this.toggleMute();
      return;
    }
    if (e.code === 'KeyR' && (this.phase === 'playing' || this.phase === 'paused')) {
      this.restartMission();
      return;
    }
    if (!this.keys.has(e.code)) {
      this.justPressed.add(e.code);
    }
    this.keys.add(e.code);
  }

  private handleKeyUp(e: KeyboardEvent): void {
    this.keys.delete(e.code);
  }

  private handleBlur(): void {
    this.keys.clear();
    this.justPressed.clear();
    this.dragLooking = false;
    this.mobileInput.moveX = 0;
    this.mobileInput.moveY = 0;
    this.mobileInput.sprint = false;
  }

  private handlePointerLockChange(): void {
    this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
    this.pushHud(true);
  }

  private handleMouseDown(e: MouseEvent): void {
    if (this.phase !== 'playing') return;
    this.audio.unlock();
    if (e.button === 0 && !this.isTouch) {
      this.dragLooking = true;
      this.lastDragX = e.clientX;
      this.lastDragY = e.clientY;
      // Request pointer lock opportunistically on desktop clicks (fails harmlessly in restricted iframes)
      try {
        if (document.pointerLockElement !== this.renderer.domElement && this.renderer.domElement.requestPointerLock) {
          this.renderer.domElement.requestPointerLock();
        }
      } catch {
        // Drag-to-look remains active as fallback
      }
    }
  }

  private handleMouseUp(): void {
    this.dragLooking = false;
  }

  private handleMouseMove(e: MouseEvent): void {
    if (this.phase !== 'playing') return;
    if (this.pointerLocked) {
      this.playerYaw -= e.movementX * 0.0024;
      this.playerPitch = THREE.MathUtils.clamp(this.playerPitch - e.movementY * 0.0022, -0.78, 0.72);
    } else if (this.dragLooking) {
      const dx = e.clientX - this.lastDragX;
      const dy = e.clientY - this.lastDragY;
      this.lastDragX = e.clientX;
      this.lastDragY = e.clientY;
      this.playerYaw -= dx * 0.0042;
      this.playerPitch = THREE.MathUtils.clamp(this.playerPitch - dy * 0.0038, -0.78, 0.72);
    }
  }

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.frameId = window.setTimeout(() => this.tick(), 16);
    } else {
      this.frameId = requestAnimationFrame(() => this.tick());
    }
  }

  private afterSoftwareDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (gl && typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (state === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(cb, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    } else {
      this.frameId = window.setTimeout(cb, 80);
    }
  }

  private tick(): void {
    if (this.disposed) return;
    const now = performance.now();
    const rawDt = (now - this.lastFrameMs) / 1000;
    this.lastFrameMs = now;
    const dt = clampDt(rawDt);
    this.animTime += dt;

    if (this.phase === 'playing') {
      this.stepGameplay(dt);
    } else if (this.phase === 'title') {
      this.stepTitleFlyover();
    }

    this.animateWorldProps(dt);
    this.renderer.render(this.scene, this.camera);

    if (now - this.lastHudPush > 95) {
      this.pushHud(false);
    }

    if (this.isSoftwareGl) {
      this.afterSoftwareDraw(() => this.tick());
    } else {
      this.frameId = requestAnimationFrame(() => this.tick());
    }
  }

  private stepTitleFlyover(): void {
    // Gentle atmospheric camera sweep down the misty Sri Lankan laterite road toward the hut & pen
    const t = this.animTime * 0.14;
    const cx = Math.sin(t) * 4.5 + 1.5;
    const cz = 14.5 + Math.cos(t * 0.8) * 3.0;
    const cy = groundHeightAt(cx, cz, this.missionId) + 3.0;
    this.camera.position.set(cx, cy, cz);
    this.camera.lookAt(-2.5, 2.0, -11.5);
    this.lampLight.intensity = 0;
    this.lampHalo.intensity = 0;
  }

  private stepGameplay(dt: number): void {
    const world = this.world;
    if (!world) return;
    const meta = getMissionMeta(this.missionId);

    this.elapsedSeconds += dt;
    this.graceTimer = Math.max(0, this.graceTimer - dt);
    if (this.captionTimer > 0) {
      this.captionTimer -= dt;
      if (this.captionTimer <= 0) this.caption = null;
    }

    // Brief impact hitstop keeps camera shake & swing alive while freezing sim
    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      this.hitSwingTimer = Math.max(0, this.hitSwingTimer - dt);
      this.cameraTrauma = Math.max(0, this.cameraTrauma - dt * 1.2);
      this.syncCameraToPlayer(dt);
      return;
    }

    // Consume one-shot keys
    if (this.justPressed.has('KeyF')) this.toggleLamp();
    if (this.justPressed.has('KeyE')) this.performInteract();
    if (this.justPressed.has('Space')) this.pendingJump = true;
    if (this.justPressed.has('KeyQ')) this.performHit();
    this.justPressed.clear();

    this.hitCooldown = Math.max(0, this.hitCooldown - dt);
    this.hitSwingTimer = Math.max(0, this.hitSwingTimer - dt);
    this.playerSlowTimer = Math.max(0, this.playerSlowTimer - dt);
    if (this.hitFreezeTimer > 0) {
      this.hitFreezeTimer = Math.max(0, this.hitFreezeTimer - dt);
      if (this.hitFreezeTimer <= 0) {
        this.showCaption('Your hitting power is restored! Strike again!', 2.6);
      }
    }

    // Jump physics
    const jumpRes = stepPlayerJump(
      { yOffset: this.playerYOffset, vy: this.playerVy, grounded: this.playerGrounded },
      this.pendingJump,
      dt
    );
    this.pendingJump = false;
    this.playerYOffset = jumpRes.state.yOffset;
    this.playerVy = jumpRes.state.vy;
    this.playerGrounded = jumpRes.state.grounded;
    if (jumpRes.jumpedNow) {
      this.audio.playJump();
      this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.08);
    } else if (jumpRes.landedNow) {
      this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.14);
    }

    // Mobile look deltas
    if (this.mobileInput.lookDeltaX !== 0 || this.mobileInput.lookDeltaY !== 0) {
      this.playerYaw -= this.mobileInput.lookDeltaX * 0.0055;
      this.playerPitch = THREE.MathUtils.clamp(
        this.playerPitch - this.mobileInput.lookDeltaY * 0.0045,
        -0.78,
        0.72
      );
      this.mobileInput.lookDeltaX = 0;
      this.mobileInput.lookDeltaY = 0;
    }

    // Movement input
    const forwardIn =
      (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0) -
      (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0) -
      this.mobileInput.moveY;
    const strafeIn =
      (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0) -
      (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0) +
      this.mobileInput.moveX;

    const inputMag = Math.hypot(forwardIn, strafeIn);
    const isMoving = inputMag > 0.08;
    const wantsSprint =
      this.keys.has('ShiftLeft') ||
      this.keys.has('ShiftRight') ||
      this.mobileInput.sprint ||
      this.runToggleOn;

    const resource = updateStaminaAndOil({
      stamina: this.stamina,
      oil: this.oil,
      isMoving,
      isSprinting: wantsSprint,
      lampOn: this.lampOn,
      oilDrainRate: world.oilDrainRate,
      dt,
    });
    this.stamina = resource.stamina;
    this.staminaGhost = THREE.MathUtils.damp(this.staminaGhost, this.stamina, 2.2, dt);
    this.oil = resource.oil;
    this.lampOn = resource.lampOn;

    if (isMoving) {
      const nf = forwardIn / Math.max(1, inputMag);
      const ns = strafeIn / Math.max(1, inputMag);
      const speed = getPlayerMoveSpeed({
        sprinting: resource.effectiveSprint,
        slowTimer: this.playerSlowTimer,
        missionId: this.missionId,
      });
      const fx = -Math.sin(this.playerYaw);
      const fz = -Math.cos(this.playerYaw);
      const rx = Math.cos(this.playerYaw);
      const rz = -Math.sin(this.playerYaw);

      const dx = (fx * nf + rx * ns) * speed * dt;
      const dz = (fz * nf + rz * ns) * speed * dt;
      const resolved = resolveCircleCollisions(
        this.playerX + dx,
        this.playerZ + dz,
        0.55,
        world.colliders,
        WORLD_RADIUS - 3
      );
      this.walkBobDist += Math.hypot(resolved.x - this.playerX, resolved.z - this.playerZ);
      this.playerX = resolved.x;
      this.playerZ = resolved.z;
    }

    // Dynamic dusk-to-night progression
    const nightProgress = Math.min(1, this.elapsedSeconds / meta.durationSeconds);
    _skyColorA.setHex(world.skyStart);
    _skyColorB.setHex(world.skyEnd);
    _skyColorOut.copy(_skyColorA).lerp(_skyColorB, nightProgress);
    this.scene.background = _skyColorOut;
    this.fog.color.copy(_skyColorOut);
    this.fog.density = THREE.MathUtils.lerp(world.fogDensityStart, world.fogDensityEnd, nightProgress);
    this.hemiLight.intensity = THREE.MathUtils.lerp(world.hemiIntensityStart, world.hemiIntensityStart * 0.42, nightProgress);
    this.dirLight.intensity = THREE.MathUtils.lerp(world.dirIntensityStart, world.dirIntensityStart * 0.32, nightProgress);

    // Update cattle (Mission 1)
    let pennedCount = 0;
    let nearestPrompt: string | null = null;
    for (const cow of world.cows) {
      const r = stepCowHerding(
        cow.state,
        this.playerX,
        this.playerZ,
        resource.effectiveSprint,
        this.lampOn,
        dt,
        world.colliders
      );
      if (r.newlyPenned) {
        this.audio.playTempleBell(0.32);
        this.audio.playCowMoo();
        this.showCaption(`${cow.state.name} is safely inside the pen.`, 3.2);
      } else if (r.spookedNow) {
        this.audio.playCowMoo();
        this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.18);
        this.showCaption(`Too fast! You startled ${cow.state.name}. Walk slowly.`, 2.8);
      }
      if (cow.state.penned) pennedCount++;

      // Sync cow mesh & gait
      cow.group.position.set(cow.state.x, groundHeightAt(cow.state.x, cow.state.z, this.missionId), cow.state.z);
      cow.group.rotation.y = cow.state.yaw;
      const spd = Math.hypot(cow.state.vx, cow.state.vz);
      const swing = spd > 0.2 ? Math.sin(this.animTime * spd * 3.5 + cow.state.id) * 0.34 : 0;
      cow.legs.forEach((leg, li) => {
        leg.rotation.x = li % 2 === 0 ? swing : -swing;
      });
      cow.head.rotation.x = cow.state.calmTimer > 0 ? 0.18 : 0;

      if (!cow.state.penned && Math.hypot(cow.state.x - this.playerX, cow.state.z - this.playerZ) < 3.6) {
        nearestPrompt = `Calm ${cow.state.name} [E]`;
      }
    }

    // Update interactables (Missions 2-5)
    let doneInteractables = 0;
    for (const item of world.interactables) {
      if (item.done) {
        doneInteractables++;
        continue;
      }
      const d = Math.hypot(item.x - this.playerX, item.z - this.playerZ);
      if (d < item.radius) {
        nearestPrompt = `${item.label} [E]`;
      }
      if (item.kind === 'lamp' || item.kind === 'sigil') {
        item.mesh.rotation.y += dt * 0.9;
      }
    }
    this.interactPrompt = nearestPrompt;

    // Progress tally
    this.progress = this.missionId === 1 ? pennedCount : doneInteractables;
    if (this.progress >= meta.targetCount) {
      this.finishMission('complete', 'All objectives completed before darkness closed in.');
      return;
    }

    // Check dusk-to-night timeout (only lethal in missions where time runs out)
    if (this.elapsedSeconds >= meta.durationSeconds) {
      this.finishMission('gameover', 'Total darkness swallowed the village.');
      return;
    }

    // Update threat AI (Mission 6 uses 5 simultaneous chasing boss enemies!)
    if (this.missionId === FINAL_BOSS_MISSION_ID && world.bossEnemies) {
      const states = world.bossEnemies.map((b) => b.state);
      const bossRes = stepBossEnemies({
        enemies: states,
        playerX: this.playerX,
        playerZ: this.playerZ,
        dt,
        graceActive: this.graceTimer > 0,
      });

      let defeated = 0;
      let closestDist = 99;
      world.bossEnemies.forEach((b) => {
        if (b.state.eliminated) {
          defeated++;
          b.group.visible = false;
          return;
        }
        b.group.visible = true;
        b.group.position.set(b.state.x, groundHeightAt(b.state.x, b.state.z, 6), b.state.z);
        if (b.state.distractTimer > 0) {
          b.group.rotation.y = b.state.yaw + Math.sin(this.animTime * 11) * 0.2;
          b.group.rotation.z = Math.sin(this.animTime * 9) * 0.1;
        } else {
          b.group.rotation.y = b.state.yaw;
          b.group.rotation.z = 0;
        }
        // Subtle scale pulse when hit once (1 HP left)
        const s = b.state.hitFlashTimer && b.state.hitFlashTimer > 0 ? 1.15 : b.state.hp === 1 ? 0.9 : 1.0;
        b.group.scale.setScalar(s);
        if (b.legs) {
          const legMove = 0.58;
          b.legs.forEach((leg, li) => {
            leg.rotation.x = Math.sin(this.animTime * 9 + (li % 2) * Math.PI) * legMove;
          });
        }
        const d = Math.hypot(b.state.x - this.playerX, b.state.z - this.playerZ);
        if (d < closestDist) closestDist = d;
      });

      this.progress = defeated;
      if (bossRes.grazedPlayer && this.playerSlowTimer <= 0) {
        this.playerSlowTimer = BOSS_SLOW_SECONDS;
      }

      if (defeated >= world.bossEnemies.length) {
        this.finishMission('complete', 'All five nightmares have been vanquished! Dawn belongs to you.');
        return;
      }

      const fearTarget = THREE.MathUtils.clamp(1 - (closestDist - 3) / 18, 0, 1);
      this.fear = THREE.MathUtils.damp(this.fear, fearTarget, 3.8, dt);

      if (bossRes.caughtPlayer) {
        this.audio.playSting();
        this.audio.playGrowl();
        this.finishMission('gameover', 'Overwhelmed by the five spirits in the blood-moon clearing.');
        return;
      }
    } else {
      const threatRes = stepThreatAI({
        threat: world.threat.state,
        playerX: this.playerX,
        playerZ: this.playerZ,
        playerYaw: this.playerYaw,
        lampOn: this.lampOn,
        nightProgress,
        patrolPoints: world.threat.patrolPoints,
        dt,
        graceActive: this.graceTimer > 0,
      });
      const ts = world.threat.state;
      world.threat.group.position.set(ts.x, groundHeightAt(ts.x, ts.z, this.missionId), ts.z);
      // Subtle dazed wobble when distracted after being hit
      if (ts.distractTimer > 0) {
        world.threat.group.rotation.y = ts.yaw + Math.sin(this.animTime * 10) * 0.16;
        world.threat.group.rotation.z = Math.sin(this.animTime * 8) * 0.08;
      } else {
        world.threat.group.rotation.y = ts.yaw;
        world.threat.group.rotation.z = 0;
      }
      if (world.threat.legs) {
        const legMove = ts.distractTimer > 0 ? 0.55 : ts.mode === 'stalk' ? 0.3 : 0.6;
        world.threat.legs.forEach((leg, li) => {
          leg.rotation.x = Math.sin(this.animTime * 8 + (li % 2) * Math.PI) * legMove;
        });
      }

      if (threatRes.triggeredSting && this.animTime - this.lastStingTime > 8) {
        this.lastStingTime = this.animTime;
        this.scaresTriggered++;
        this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.45);
        this.audio.playGrowl();
        this.audio.playSting();
        this.showCaption(
          this.missionId === 1
            ? 'Something growls between the rubber trees…'
            : 'You are not alone here.',
          3.0
        );
      }

      const threatDist = Math.hypot(ts.x - this.playerX, ts.z - this.playerZ);
      const fearTarget = THREE.MathUtils.clamp(1 - (threatDist - 3) / 20, 0, 1);
      this.fear = THREE.MathUtils.damp(this.fear, fearTarget, 3.5, dt);

      // Sanity gently drains in darkness or near threat (especially Mission 4)
      const sanityDrain = (this.lampOn ? 0 : 1.5) + this.fear * (this.missionId === 4 ? 4.5 : 1.6);
      this.sanity = THREE.MathUtils.clamp(this.sanity - sanityDrain * dt + (this.lampOn && this.fear < 0.2 ? 0.8 * dt : 0), 0, 100);

      if (threatRes.caughtPlayer) {
        this.audio.playSting();
        this.audio.playGrowl();
        const reason =
          this.missionId === 1
            ? 'The shadow leopard caught you in the dark.'
            : 'The entity claimed you in the mist.';
        this.finishMission('gameover', reason);
        return;
      }
    }

    // Update camera & handheld oil lamp
    this.cameraTrauma = Math.max(0, this.cameraTrauma - dt * 1.4);
    const targetFov = resource.effectiveSprint ? 74 : 68;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 7, dt);
      this.camera.updateProjectionMatrix();
    }
    this.syncCameraToPlayer(dt);

    const lampFlicker = 0.92 + Math.sin(this.animTime * 11.7) * 0.04 + Math.sin(this.animTime * 23.1) * 0.03;
    const oilScale = this.oil < 20 ? THREE.MathUtils.clamp(this.oil / 20, 0.25, 1) : 1;
    this.lampLight.intensity = this.lampOn ? 16 * lampFlicker * oilScale : 0;
    this.lampHalo.intensity = this.lampOn ? 2.4 * lampFlicker * oilScale : 0;

    this.audio.update(dt, {
      moving: isMoving,
      sprinting: resource.effectiveSprint,
      fear: this.fear,
      stamina: this.stamina,
      paused: false,
      missionId: this.missionId,
      nightProgress,
    });
  }

  private performHit(): void {
    const world = this.world;
    if (!world || this.hitCooldown > 0) return;

    // Mission 6 Final Boss multi-enemy hit logic (2 hits eliminates each; 11th hit freezes 8s)
    if (this.missionId === FINAL_BOSS_MISSION_ID && world.bossEnemies) {
      if (this.hitFreezeTimer > 0) {
        this.showCaption(`Hitting power frozen! Wait ${this.hitFreezeTimer.toFixed(1)}s…`, 1.4);
        this.pushHud(true);
        return;
      }

      this.hitSwingTimer = 0.28;
      const res = tryHitBossEnemies({
        playerX: this.playerX,
        playerZ: this.playerZ,
        playerYaw: this.playerYaw,
        enemies: world.bossEnemies.map((b) => b.state),
        hitCooldown: this.hitCooldown,
        hitCount: this.hitCount,
        hitFreezeTimer: this.hitFreezeTimer,
      });

      this.hitCooldown = res.newCooldown;
      this.hitCount = res.newHitCount;
      this.hitFreezeTimer = res.newFreezeTimer;

      if (res.triggeredFreeze) {
        this.audio.playSting();
        this.audio.playFreezeChill();
        this.showCaption('11th strike! Your hitting power is frozen for 8 seconds!', 4.2);
      }

      if (res.hit) {
        this.hitstopTimer = 0.055;
        this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.55);
        this.audio.playHitImpact();
        this.audio.playGrowl();
        // Slow player for 2 seconds after striking before full sprint resumes
        this.playerSlowTimer = BOSS_SLOW_SECONDS;
        if (res.eliminated) {
          this.audio.playTempleBell(0.35);
          this.showCaption('Enemy eliminated! Slowed for 2 seconds before full sprint.', 3.2);
        } else if (!res.triggeredFreeze) {
          this.showCaption('Hit landed (1 left)! Slowed for 2s — enemy distracted 5s.', 3.2);
        }
        if (res.allEliminated) {
          this.progress = world.bossEnemies.length;
          this.finishMission('complete', 'All five nightmares have been vanquished! Dawn belongs to you.');
          return;
        }
      } else if (res.attempted && !res.triggeredFreeze) {
        this.audio.playSwing();
        this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.14);
        this.showCaption(`Swing missed (${this.hitCount}/11 before freeze).`, 1.8);
      }
      this.pushHud(true);
      return;
    }

    this.hitSwingTimer = 0.28;
    const res = tryHitThreat({
      playerX: this.playerX,
      playerZ: this.playerZ,
      playerYaw: this.playerYaw,
      threat: world.threat.state,
      hitCooldown: this.hitCooldown,
    });
    this.hitCooldown = res.newCooldown;

    if (res.hit) {
      this.hitstopTimer = 0.05;
      this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.5);
      this.audio.playHitImpact();
      this.audio.playGrowl();
      this.showCaption('Direct hit! The enemy is distracted for 5 seconds.', 3.4);
      this.pushHud(true);
    } else if (res.attempted) {
      this.audio.playSwing();
      this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.14);
      this.showCaption('Missed — strike when the enemy is closer.', 1.8);
      this.pushHud(true);
    }
  }

  private performInteract(): void {
    const world = this.world;
    if (!world) return;

    // Mission 1: calm & guide nearest unpenned cow toward the wooden pen gate
    if (this.missionId === 1) {
      for (const cow of world.cows) {
        if (cow.state.penned) continue;
        const d = Math.hypot(cow.state.x - this.playerX, cow.state.z - this.playerZ);
        if (d < 4.2) {
          cow.state.calmTimer = 5.0;
          cow.state.spookTimer = 0;
          const gx = (PEN_BOUNDS.minX + PEN_BOUNDS.maxX) * 0.5 - cow.state.x;
          const gz = PEN_BOUNDS.maxZ - 2 - cow.state.z;
          const gd = Math.hypot(gx, gz) || 1;
          cow.state.vx = (gx / gd) * 2.8;
          cow.state.vz = (gz / gd) * 2.8;
          this.audio.playCowMoo();
          this.showCaption(`${cow.state.name} turns calmly toward the pen.`, 2.6);
          if (isInsideBox(cow.state.x, cow.state.z, PEN_BOUNDS, 0.8)) {
            cow.state.penned = true;
          }
          this.pushHud(true);
          return;
        }
      }
      return;
    }

    // Missions 2-5 interactables
    for (const item of world.interactables) {
      if (item.done) continue;
      if (Math.hypot(item.x - this.playerX, item.z - this.playerZ) < item.radius + 0.8) {
        item.done = true;
        if (item.kind === 'lamp') {
          item.mesh.visible = false;
          this.oil = Math.min(100, this.oil + 28);
          this.audio.playPickup();
          this.showCaption('Collected a brass lamp part (+oil).', 2.8);
        } else if (item.kind === 'bell') {
          this.audio.playTempleBell(0.45);
          this.showCaption('The signal bell rings through the paddy mist.', 3.0);
        } else if (item.kind === 'sigil') {
          this.sanity = Math.min(100, this.sanity + 22);
          this.oil = Math.min(100, this.oil + 15);
          this.audio.playTempleBell(0.35);
          this.showCaption('A banyan sigil ignites against the whisper.', 3.0);
        } else if (item.kind === 'truck') {
          this.audio.playPickup();
        }
        this.pushHud(true);
        return;
      }
    }
  }

  private finishMission(outcome: 'complete' | 'gameover', reason: string): void {
    this.deathReason = outcome === 'gameover' ? reason : null;
    const meta = getMissionMeta(this.missionId);
    if (outcome === 'complete') {
      this.save = recordMissionCompletion(this.save, this.missionId, this.elapsedSeconds);
      persistSave(this.save);
      this.callbacks.onSaveChange(this.save);
      this.audio.playTempleBell(0.4);
    }
    const summary: RunSummary = {
      missionId: this.missionId,
      missionTitle: meta.title,
      outcome,
      clearTimeSeconds: this.elapsedSeconds,
      bestTimeSeconds: this.save.bestTimes[this.missionId] ?? null,
      progress: this.progress,
      target: meta.targetCount,
      scaresTriggered: this.scaresTriggered,
      reason,
    };
    this.setPhase(outcome);
    this.callbacks.onRunComplete(summary, this.save);
  }

  private syncCameraToPlayer(_dt: number): void {
    const bobY = this.playerGrounded ? Math.sin(this.walkBobDist * 2.15) * 0.065 : 0;
    const shake = this.cameraTrauma * this.cameraTrauma * 0.06;
    const sx = (Math.random() - 0.5) * shake;
    const sy = (Math.random() - 0.5) * shake;
    // Dynamic torch-strike camera roll & pitch dip during Hit swing
    const swingPhase = this.hitSwingTimer > 0 ? Math.sin((this.hitSwingTimer / 0.28) * Math.PI) : 0;
    const swingRoll = swingPhase * -0.14;
    const swingPitch = swingPhase * 0.06;

    const groundY = groundHeightAt(this.playerX, this.playerZ, this.missionId);
    this.camera.position.set(
      this.playerX + sx,
      groundY + 1.66 + this.playerYOffset + bobY + sy,
      this.playerZ
    );
    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.y = this.playerYaw;
    this.camera.rotation.x = this.playerPitch + swingPitch;
    this.camera.rotation.z = sx * 0.5 + swingRoll;
  }

  private animateWorldProps(_dt: number): void {
    const world = this.world;
    if (!world) return;
    const t = this.animTime;

    for (const torch of world.torches) {
      const f = 0.88 + Math.sin(t * 9.5 + torch.phase) * 0.11;
      torch.flame.scale.set(0.66 * f, 0.92 * f, 1);
      if (torch.light) {
        torch.light.intensity = torch.baseIntensity * f;
      }
    }

    for (const c of world.swayingCrowns) {
      c.obj.rotation.z = Math.sin(t * 1.1 + c.phase) * c.amp;
      c.obj.rotation.x = Math.cos(t * 0.8 + c.phase) * c.amp * 0.6;
    }

    if (this.fireflies) {
      const pos = this.fireflies.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i++) {
        pos.setY(i, this.fireflyBaseY[i] + Math.sin(t * 1.4 + i * 0.9) * 0.32);
      }
      pos.needsUpdate = true;
    }
  }

  private buildRadarBlips(): RadarBlip[] {
    const blips: RadarBlip[] = [];
    const world = this.world;
    if (!world) return blips;

    if (this.missionId === 1) {
      blips.push({
        x: (PEN_BOUNDS.minX + PEN_BOUNDS.maxX) * 0.5,
        z: (PEN_BOUNDS.minZ + PEN_BOUNDS.maxZ) * 0.5,
        kind: 'pen',
      });
      for (const c of world.cows) {
        blips.push({
          x: c.state.x,
          z: c.state.z,
          kind: c.state.penned ? 'cow-penned' : 'cow',
        });
      }
    } else {
      for (const item of world.interactables) {
        if (!item.done) {
          blips.push({ x: item.x, z: item.z, kind: 'objective' });
        }
      }
    }

    if (this.missionId === FINAL_BOSS_MISSION_ID && world.bossEnemies) {
      for (const b of world.bossEnemies) {
        if (b.state.eliminated) continue;
        const d = Math.hypot(b.state.x - this.playerX, b.state.z - this.playerZ);
        blips.push({ x: b.state.x, z: b.state.z, kind: 'threat', urgent: d < 12 });
      }
      return blips;
    }

    const ts = world.threat.state;
    const dThreat = Math.hypot(ts.x - this.playerX, ts.z - this.playerZ);
    if (dThreat < 30 || ts.alertness > 0.3) {
      blips.push({ x: ts.x, z: ts.z, kind: 'threat', urgent: dThreat < 14 });
    }
    return blips;
  }

  private pushHud(force: boolean): void {
    const now = performance.now();
    if (!force && now - this.lastHudPush < 80) return;
    this.lastHudPush = now;
    const meta = getMissionMeta(this.missionId);
    const ts = this.world?.threat.state;
    const threatDistance = ts ? Math.hypot(ts.x - this.playerX, ts.z - this.playerZ) : 99;

    const snap: HudSnapshot = {
      phase: this.phase,
      missionId: this.missionId,
      missionTitle: meta.title,
      objectiveText: meta.objectiveLabel,
      progress: this.progress,
      target: meta.targetCount,
      clockText: formatVillageClock(meta.startHour, this.elapsedSeconds),
      nightProgress: Math.min(1, this.elapsedSeconds / meta.durationSeconds),
      stamina: this.stamina,
      staminaGhost: this.staminaGhost,
      oil: this.oil,
      sanity: this.sanity,
      fear: this.fear,
      lampOn: this.lampOn,
      hardMode: this.save.hardMode,
      muted: this.save.muted,
      pointerLocked: this.pointerLocked,
      interactPrompt: this.interactPrompt,
      caption: this.caption,
      playerX: this.playerX,
      playerZ: this.playerZ,
      playerYOffset: this.playerYOffset,
      playerYaw: this.playerYaw,
      isGrounded: this.playerGrounded,
      runToggleOn: this.runToggleOn,
      hitCooldown: this.hitCooldown,
      enemyDistractedSeconds:
        this.missionId === FINAL_BOSS_MISSION_ID && this.world?.bossEnemies
          ? Math.max(0, ...this.world.bossEnemies.map((b) => (b.state.eliminated ? 0 : b.state.distractTimer)))
          : (this.world?.threat.state.distractTimer ?? 0),
      hitFreezeSeconds: this.hitFreezeTimer,
      hitCount: this.hitCount,
      playerSlowSeconds: this.playerSlowTimer,
      threatDistance,
      radarBlips: this.buildRadarBlips(),
      elapsedSeconds: this.elapsedSeconds,
      scaresTriggered: this.scaresTriggered,
      deathReason: this.deathReason,
      quality: this.save.quality,
      isTouch: this.isTouch,
    };

    if (typeof document !== 'undefined') {
      document.body.dataset.px = this.playerX.toFixed(1);
      document.body.dataset.pz = this.playerZ.toFixed(1);
      document.body.dataset.py = this.playerYOffset.toFixed(2);
      document.body.dataset.run = this.runToggleOn ? 'on' : 'off';
      document.body.dataset.distract = (this.world?.threat.state.distractTimer ?? 0).toFixed(1);
      document.body.dataset.freeze = this.hitFreezeTimer.toFixed(1);
      document.body.dataset.hits = String(this.hitCount);
      document.body.dataset.slow = this.playerSlowTimer.toFixed(1);
      document.body.dataset.lamp = this.lampOn ? 'on' : 'off';
    }

    this.callbacks.onHudUpdate(snap);
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    this.resizeObserver.disconnect();
    window.removeEventListener('keydown', this.onKeyDownBound);
    window.removeEventListener('keyup', this.onKeyUpBound);
    window.removeEventListener('mousemove', this.onMouseMoveBound);
    window.removeEventListener('mouseup', this.onMouseUpBound);
    window.removeEventListener('blur', this.onBlurBound);
    document.removeEventListener('visibilitychange', this.onBlurBound);
    document.removeEventListener('pointerlockchange', this.onPointerLockChangeBound);
    this.renderer.domElement.removeEventListener('mousedown', this.onMouseDownBound);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLostBound);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.onContextRestoredBound);

    if (this.world) {
      this.scene.remove(this.world.root);
      disposeObjectTree(this.world.root);
    }
    if (this.fireflies) {
      this.fireflies.geometry.dispose();
      (this.fireflies.material as THREE.Material).dispose();
    }
    this.textures.dispose();
    this.audio.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
