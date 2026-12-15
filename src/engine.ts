import * as THREE from 'three';
import { AudioManager } from './audio';
import { ARENAS, buildArena, BuiltArena, preloadArenaAssets } from './arenas';
import { FPSArmsRig, GummyCharacterRig, preloadCharacterModel } from './character';
import { BOT_DIFFICULTIES, getColorDef, getDifficultyDef, PLAYER_COLORS, PLAYER_SUITS } from './data/cosmetics';
import { buildWeaponMesh, MELEE_WEAPONS, RANGED_WEAPONS, WEAPONS } from './data/weapons';
import {
  ArenaId,
  FighterStats,
  GameMode,
  HudSnapshot,
  KillfeedEntry,
  LobbyConfig,
  PlayerColorId,
  ScreenState,
  Settings,
  SuitId,
  TeamDraftState,
  WeaponDef,
} from './types';

interface FighterEntity {
  id: string;
  name: string;
  isHuman: boolean;
  localSlot: number; // 0..3 or -1 for bot
  team: number; // 0 FFA, 1 Team A, 2 Team B
  colorId: PlayerColorId;
  suitId: SuitId;
  rig: GummyCharacterRig;
  fpsArms: FPSArmsRig | null;
  camera: THREE.PerspectiveCamera | null;

  pos: THREE.Vector3;
  vel: THREE.Vector3;
  yaw: number;
  pitch: number;
  grounded: boolean;
  crouching: boolean;
  sprinting: boolean;

  health: number;
  maxHealth: number;
  stun: number;
  maxStun: number;
  lives: number;

  weapon: WeaponDef | null;
  ammo: number;
  attackCooldown: number;
  punchSide: number;
  chargingPunch: boolean;
  chargeTime: number;

  grabbingTargetId: string | null;
  grabbedById: string | null;
  grabTime: number;
  grabTension: number;
  grabPullX: number;
  grabPullY: number;

  // Inertia & impact feedback state
  prevYaw: number;
  prevGrounded: boolean;
  hitMarkerAlpha: number;
  camShake: number;
  camPunchPitch: number;
  camPunchRoll: number;

  isKnockedOut: boolean;
  koTimer: number;
  koReviveProgress: number; // 0..100
  koCountThisLife: number; // 0, 1, 2, 3 (birds!)
  koIdleTime: number; // seconds since last button press while KO
  koFalseHopeShake: number;

  isDead: boolean;
  deathPos: THREE.Vector3;
  autoRespawnTimer: number;
  deathGraceTimer: number;

  lastAttackerId: string | null;
  lastDamageTime: number;
  damageIndicatorAngle: number | null;
  damageIndicatorAlpha: number;

  // Stats
  eliminations: number;
  knockoutsCaused: number;
  timesKnockedOut: number;

  // Bot AI state
  aiStrafeDir: number;
  aiDecisionTimer: number;
  aiTargetId: string | null;
  aiMashAccum: number;

  // Previous gamepad button states for edge detection
  prevGpButtons: boolean[];
}

interface WorldPickup {
  id: number;
  def: WeaponDef;
  mesh: THREE.Group;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  thrownById: string | null;
  isThrownProjectile: boolean;
  bounces: number;
  age: number;
}

interface Projectile {
  mesh: THREE.Mesh;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  ownerId: string;
  weapon: WeaponDef;
  age: number;
  maxAge: number;
}

interface Particle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  age: number;
  maxAge: number;
  gravity: number;
}

const TUTORIAL_STEPS = [
  'Paso 1/6: Muévete con WASD y mira alrededor con el ratón (haz clic en la pantalla).',
  'Paso 2/6: Salta con ESPACIO, corre con SHIFT o agáchate con C / CTRL.',
  'Paso 3/6: Golpea al rival con CLIC IZQUIERDO o mantén CLIC DERECHO para un golpe cargado.',
  'Paso 4/6: Acércate a un rival y pulsa CLIC DERECHO para agarrarlo y lanzarlo.',
  'Paso 5/6: Recoge un arma con E, úsala con CLIC IZQUIERDO o lánzala a su cara con G.',
  'Paso 6/6: ¡Te han noqueado! Machaca ESPACIO rápidamente para levantarte antes de que llegue a 0.',
];

export class GameEngine {
  public readonly canvas: HTMLCanvasElement;
  public readonly renderer: THREE.WebGLRenderer;
  public readonly scene: THREE.Scene;
  public readonly mainCamera: THREE.PerspectiveCamera;
  public readonly audio: AudioManager;

  public settings: Settings;
  public lobby: LobbyConfig;
  public screen: ScreenState = 'title';
  public previousScreenBeforeModal: ScreenState = 'title';
  public pointerLocked = false;
  public scoreboardOpen = false;

  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private arena: BuiltArena | null = null;
  private titleGroup = new THREE.Group();
  private lobbyPreviewGroup = new THREE.Group();
  private podiumGroup = new THREE.Group();
  private worldGroup = new THREE.Group();

  private lobbyPreviewRig: GummyCharacterRig | null = null;
  public lobbyPreviewYaw = 0.25;
  public lobbyShowCharacter3D = false;
  public arenaPreviews: Partial<Record<ArenaId, string>> = {};
  private titleFighters: { rig: GummyCharacterRig; basePos: THREE.Vector3; phase: number; side: number }[] = [];
  private podiumRigs: GummyCharacterRig[] = [];

  // Captain Team Color Draft state
  public teamDraft: TeamDraftState = {
    active: false,
    timeRemaining: 0,
    maxTime: 15,
    captains: [],
  };
  private teamDraftBotTimer = 0;
  private teamDraftEmitAccum = 0;

  private fighters: FighterEntity[] = [];
  private pickups: WorldPickup[] = [];
  private projectiles: Projectile[] = [];
  private particles: Particle[] = [];
  private killfeed: KillfeedEntry[] = [];
  private nextId = 1;

  private keys = new Set<string>();
  private mouseLeftDown = false;
  private mouseRightDown = false;
  private elapsed = 0;
  private hitstopTimer = 0;
  private weaponSpawnTimer = 0;
  public matchTimeRemaining = 300;
  public suddenDeath = false;

  // Tutorial state
  public tutorialStep = 0;
  public tutorialDone = false;
  private tutorialMoveDist = 0;

  // Callbacks
  public onScreenChange?: (screen: ScreenState) => void;
  public onHudUpdate?: (hud: HudSnapshot) => void;
  public onTeamDraftUpdate?: (draft: TeamDraftState) => void;

  private hudEmitAccum = 0;
  private lastResultsStats: FighterStats[] = [];
  private winnerText = '';

  constructor(canvas: HTMLCanvasElement, settings: Settings, lobby: LobbyConfig, audio: AudioManager) {
    this.canvas = canvas;
    this.settings = settings;
    this.lobby = lobby;
    this.audio = audio;

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x161b3a);
    this.scene.fog = new THREE.Fog(0x1e2550, 38, 125);

    this.mainCamera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.1, 220);

    this.hemiLight = new THREE.HemisphereLight(0xeef6ff, 0x3b3060, 1.5);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff7e6, 2.4);
    this.sunLight.position.set(18, 32, 16);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 95;
    const d = 28;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.scene.add(this.sunLight);

    this.scene.add(this.worldGroup);
    this.scene.add(this.titleGroup);
    this.scene.add(this.lobbyPreviewGroup);
    this.scene.add(this.podiumGroup);

    this.applyGraphicsQuality();
    this.resize();
    this.bindInputs();
  }

  public async init(): Promise<void> {
    await Promise.all([preloadCharacterModel(), preloadArenaAssets()]);
    this.generateArenaPreviews();
    this.setupTitleScene();
    this.setupLobbyPreviewScene();
    this.setScreen('title');
  }

  private generateArenaPreviews(): void {
    const width = 480;
    const height = 270;
    let rt: THREE.WebGLRenderTarget | null = null;
    try {
      rt = new THREE.WebGLRenderTarget(width, height, {
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
        format: THREE.RGBAFormat,
        type: THREE.UnsignedByteType,
      });
      const prevTarget = this.renderer.getRenderTarget();
      const prevShadow = this.renderer.shadowMap.enabled;
      this.renderer.shadowMap.enabled = false;

      const cam = new THREE.PerspectiveCamera(48, width / height, 0.2, 220);
      const angles: Record<ArenaId, { pos: [number, number, number]; look: [number, number, number] }> = {
        space: { pos: [21, 13.5, 24], look: [0, 0.8, 0] },
        dojo: { pos: [21, 12.5, 23], look: [0, 1.4, 0] },
        blocks: { pos: [23, 14.5, 24], look: [0, 1.8, 0] },
        volcano: { pos: [22, 13, 24], look: [0, 0.4, 0] },
      };

      const pixels = new Uint8Array(width * height * 4);
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');

      const srgbLut = new Uint8Array(256);
      for (let i = 0; i < 256; i++) {
        const lin = i / 255;
        const mapped = lin <= 0.0031308 ? lin * 12.92 : 1.055 * Math.pow(lin, 1 / 2.4) - 0.055;
        srgbLut[i] = Math.max(0, Math.min(255, Math.round(mapped * 255)));
      }

      for (const meta of ARENAS) {
        const tempScene = new THREE.Scene();
        tempScene.background = new THREE.Color(meta.skyColor);
        tempScene.fog = new THREE.Fog(meta.fogColor, 36, 125);
        tempScene.add(new THREE.HemisphereLight(0xf3f8ff, 0x3b3060, 1.45));
        const dir = new THREE.DirectionalLight(0xfff7e6, 2.0);
        dir.position.set(18, 30, 16);
        tempScene.add(dir);

        const built = buildArena(meta.id);
        tempScene.add(built.group);

        const a = angles[meta.id];
        cam.position.set(a.pos[0], a.pos[1], a.pos[2]);
        cam.lookAt(a.look[0], a.look[1], a.look[2]);

        this.renderer.setRenderTarget(rt);
        this.renderer.setViewport(0, 0, width, height);
        this.renderer.setScissorTest(false);
        this.renderer.clear();
        this.renderer.render(tempScene, cam);

        if (ctx) {
          this.renderer.readRenderTargetPixels(rt, 0, 0, width, height, pixels);
          const img = ctx.createImageData(width, height);
          const dst = img.data;
          for (let y = 0; y < height; y++) {
            const srcRow = (height - 1 - y) * width * 4;
            const dstRow = y * width * 4;
            for (let x = 0; x < width * 4; x += 4) {
              dst[dstRow + x] = srgbLut[pixels[srcRow + x]];
              dst[dstRow + x + 1] = srgbLut[pixels[srcRow + x + 1]];
              dst[dstRow + x + 2] = srgbLut[pixels[srcRow + x + 2]];
              dst[dstRow + x + 3] = 255;
            }
          }
          ctx.putImageData(img, 0, 0);
          this.arenaPreviews[meta.id] = canvas.toDataURL('image/jpeg', 0.88);
        }
      }

      this.renderer.setRenderTarget(prevTarget);
      this.renderer.shadowMap.enabled = prevShadow;
      this.resize();
    } catch {
      // Fallback: CSS gradient cards will still render cleanly
    } finally {
      rt?.dispose();
    }
  }

  public applyGraphicsQuality(): void {
    const q = this.settings.graphicsQuality;
    const maxDpr = q === 'low' ? 1 : q === 'medium' ? 1.5 : 2;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
    this.renderer.shadowMap.enabled = q !== 'low';
    const mapRes = q === 'high' ? 2048 : 1024;
    if (this.sunLight.shadow.mapSize.x !== mapRes) {
      this.sunLight.shadow.mapSize.set(mapRes, mapRes);
      this.sunLight.shadow.map?.dispose();
      this.sunLight.shadow.map = null;
    }
  }

  public resize(): void {
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    this.renderer.setSize(w, h, false);
    this.mainCamera.aspect = w / h;
    this.mainCamera.updateProjectionMatrix();
    for (const f of this.fighters) {
      if (f.camera) {
        f.camera.aspect = w / h;
        f.camera.updateProjectionMatrix();
      }
    }
  }

  private bindInputs(): void {
    window.addEventListener('keydown', (e) => {
      if (e.code === 'Tab' && this.screen === 'playing') {
        e.preventDefault();
        this.scoreboardOpen = true;
        return;
      }
      if (e.code === 'Escape') {
        if (this.screen === 'playing') {
          this.pauseGame();
        } else if (this.screen === 'paused') {
          this.resumeGame();
        }
        return;
      }
      const wasDown = this.keys.has(e.code);
      this.keys.add(e.code);

      if (this.screen === 'playing' && !wasDown) {
        if (e.code === 'KeyL' && this.lobby.mode !== 'local') {
          this.togglePointerLock();
          return;
        }
        const p0 = this.getHumanPlayer(0);
        if (p0) {
          if (p0.isDead) {
            if (
              e.code === 'Space' &&
              p0.deathGraceTimer <= 0 &&
              p0.lives > 0 &&
              this.lobby.rules.respawnMode === 'manual'
            ) {
              e.preventDefault();
              this.manualRevivePlayer(0);
            }
          } else if (p0.isKnockedOut) {
            this.handleKnockoutMash(p0);
          } else {
            if (e.code === 'KeyE') this.tryPickupWeapon(p0);
            if (e.code === 'KeyG') this.tryThrowWeapon(p0);
            if (e.code === 'KeyJ') this.triggerPrimaryAttack(p0);
            if (e.code === 'KeyK') this.triggerSecondaryAction(p0);
          }
        }
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
      if (e.code === 'Tab') this.scoreboardOpen = false;
      if (e.code === 'KeyK' && this.screen === 'playing') {
        const p0 = this.getHumanPlayer(0);
        if (p0 && !p0.isDead && !p0.isKnockedOut) {
          this.releaseSecondaryAction(p0);
        }
      }
    });

    this.canvas.addEventListener('mousedown', (e) => {
      this.audio.unlock();
      if (this.screen !== 'playing') return;
      const p0 = this.getHumanPlayer(0);
      if (p0 && p0.isKnockedOut) {
        this.handleKnockoutMash(p0);
        return;
      }
      if (!this.pointerLocked && this.lobby.mode !== 'local') {
        this.requestPointerLock();
      }
      if (e.button === 0) {
        this.mouseLeftDown = true;
        if (p0 && !p0.isDead) this.triggerPrimaryAttack(p0);
      } else if (e.button === 2) {
        this.mouseRightDown = true;
        if (p0 && !p0.isDead) this.triggerSecondaryAction(p0);
      }
    });

    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) this.mouseLeftDown = false;
      if (e.button === 2) {
        this.mouseRightDown = false;
        const p0 = this.getHumanPlayer(0);
        if (p0 && this.screen === 'playing' && !p0.isDead && !p0.isKnockedOut) {
          this.releaseSecondaryAction(p0);
        }
      }
    });

    // Prevent native browser right-click menu across the entire game viewport (canvas + overlays)
    window.addEventListener('contextmenu', (e) => e.preventDefault());

    window.addEventListener('mousemove', (e) => {
      if (this.screen !== 'playing' || !this.pointerLocked) return;
      const p0 = this.getHumanPlayer(0);
      if (!p0 || p0.isDead || p0.isKnockedOut) return;
      this.applyLookDelta(p0, e.movementX, e.movementY, this.settings.mouseSensitivity * 0.0022);
    });

    document.addEventListener('pointerlockchange', () => {
      this.pointerLocked = document.pointerLockElement === this.canvas;
      this.emitHud();
    });
  }

  public requestPointerLock(): void {
    try {
      const res = this.canvas.requestPointerLock?.() as unknown as Promise<void> | undefined;
      if (res && typeof res.catch === 'function') {
        void res.catch(() => {});
      }
    } catch {
      // Ignore pointer lock rejection in headless/automated browsers
    }
  }

  public exitPointerLock(): void {
    if (document.pointerLockElement) {
      try {
        document.exitPointerLock?.();
      } catch {
        // Ignore
      }
    }
  }

  public togglePointerLock(): void {
    if (this.lobby.mode === 'local') return;
    if (this.pointerLocked || document.pointerLockElement === this.canvas) {
      this.exitPointerLock();
    } else {
      this.requestPointerLock();
    }
    this.emitHud();
  }

  public applyLookDelta(f: FighterEntity, dx: number, dy: number, scale: number): void {
    f.yaw -= dx * scale;
    const inv = this.settings.invertY ? -1 : 1;
    f.pitch = Math.max(-1.25, Math.min(1.25, f.pitch - dy * scale * inv));
    f.fpsArms?.addLookInertia(dx, dy);
  }

  public handleTouchLook(dx: number, dy: number): void {
    if (this.screen !== 'playing') return;
    const p0 = this.getHumanPlayer(0);
    if (!p0 || p0.isDead || p0.isKnockedOut) return;
    this.applyLookDelta(p0, dx, dy, this.settings.mouseSensitivity * 0.005);
  }

  private setupTitleScene(): void {
    this.titleGroup.clear();
    this.titleFighters = [];
    const arenaPreview = buildArena('blocks');
    this.titleGroup.add(arenaPreview.group);

    const combos: [PlayerColorId, SuitId, number, number][] = [
      ['red', 'base', -3.2, 0],
      ['blue', 'shark', 3.2, 0],
      ['green', 'frog', 0, -4.5],
      ['yellow', 'astronaut', 0, 4.5],
    ];
    combos.forEach(([col, suit, x, z], idx) => {
      const rig = new GummyCharacterRig(col, suit);
      rig.root.position.set(x, 2.75, z);
      rig.root.lookAt(0, 2.75, 0);
      this.titleGroup.add(rig.root);
      this.titleFighters.push({ rig, basePos: new THREE.Vector3(x, 2.75, z), phase: idx * 1.6, side: idx % 2 === 0 ? 1 : -1 });
    });
  }

  private setupLobbyPreviewScene(): void {
    this.lobbyPreviewGroup.clear();
    const ped = new THREE.Mesh(
      new THREE.CylinderGeometry(1.45, 1.7, 0.45, 24),
      new THREE.MeshStandardMaterial({ color: 0x3b82f6, roughness: 0.35 })
    );
    ped.position.set(0, -0.22, 0);
    ped.receiveShadow = true;
    this.lobbyPreviewGroup.add(ped);

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1.52, 0.08, 10, 32),
      new THREE.MeshStandardMaterial({ color: 0xffd43b, emissive: 0xaa7700, roughness: 0.3 })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.set(0, 0.02, 0);
    this.lobbyPreviewGroup.add(ring);

    this.lobbyPreviewRig = new GummyCharacterRig(this.lobby.playerColor, this.lobby.playerSuit);
    this.lobbyPreviewGroup.add(this.lobbyPreviewRig.root);
  }

  public refreshLobbyPreview(): void {
    const previewColor = this.lobby.mode === 'teams' ? this.lobby.teamColors.team1 : this.lobby.playerColor;
    this.lobbyPreviewRig?.applyAppearance(previewColor, this.lobby.playerSuit);
  }

  public setLobbyCharacterPreviewVisible(visible: boolean): void {
    this.lobbyShowCharacter3D = visible;
    this.lobbyPreviewGroup.visible = this.screen === 'lobby' && visible;
    if (this.lobbyPreviewGroup.visible) {
      this.refreshLobbyPreview();
    }
  }

  public setScreen(next: ScreenState): void {
    if (next === 'settings' || next === 'controls') {
      if (this.screen !== 'settings' && this.screen !== 'controls') {
        this.previousScreenBeforeModal = this.screen;
      }
    }
    this.screen = next;
    if (next !== 'team_select') {
      this.teamDraft.active = false;
    }
    if (next !== 'playing') {
      this.exitPointerLock();
      this.scoreboardOpen = false;
    }

    this.titleGroup.visible = next === 'title' || ((next === 'settings' || next === 'controls') && this.previousScreenBeforeModal === 'title');
    this.lobbyPreviewGroup.visible = next === 'lobby' && this.lobbyShowCharacter3D;
    this.podiumGroup.visible = next === 'results';
    this.worldGroup.visible =
      next === 'playing' ||
      next === 'paused' ||
      ((next === 'settings' || next === 'controls') && this.previousScreenBeforeModal === 'paused');

    if (this.titleGroup.visible) {
      this.scene.background = new THREE.Color(0x5aa9ff);
      this.scene.fog = new THREE.Fog(0x7cc4ff, 35, 120);
    } else if (next === 'lobby' || next === 'team_select') {
      this.scene.background = new THREE.Color(0x1b1433);
      this.scene.fog = new THREE.Fog(0x1b1433, 14, 42);
    } else if (this.podiumGroup.visible) {
      this.scene.background = new THREE.Color(0x1f295a);
      this.scene.fog = new THREE.Fog(0x1f295a, 18, 60);
    } else if (this.arena) {
      this.scene.background = new THREE.Color(this.arena.meta.skyColor);
      this.scene.fog = new THREE.Fog(this.arena.meta.fogColor, 34, 125);
    }

    this.onScreenChange?.(next);
    this.emitHud();
  }

  public startTeamColorDraft(): void {
    this.teamDraft = {
      active: true,
      maxTime: 15,
      timeRemaining: 15,
      captains: [
        { team: 1, label: 'Capitán Equipo 1 (Tú)', isHuman: true, color: null, confirmed: false },
        { team: 2, label: 'Capitán Equipo 2 (Rivales)', isHuman: false, color: null, confirmed: false },
      ],
    };
    this.teamDraftBotTimer = 2.6;
    this.teamDraftEmitAccum = 0;
    this.setScreen('team_select');
  }

  public isTeamColorTakenByOther(team: 1 | 2, color: PlayerColorId): boolean {
    return this.teamDraft.captains.some((c) => c.team !== team && c.color === color);
  }

  public pickTeamCaptainColor(team: 1 | 2, color: PlayerColorId): boolean {
    if (!this.teamDraft.active) return false;
    if (this.isTeamColorTakenByOther(team, color)) return false;
    const cap = this.teamDraft.captains.find((c) => c.team === team);
    if (!cap) return false;
    cap.color = color;
    if (team === 1) this.lobby.teamColors.team1 = color;
    if (team === 2) this.lobby.teamColors.team2 = color;
    this.audio.playPickup();

    // If human captain picked, let rival captain choose an available color shortly after
    if (team === 1) {
      const botCap = this.teamDraft.captains.find((c) => c.team === 2);
      if (botCap && !botCap.color) {
        this.teamDraftBotTimer = Math.min(this.teamDraftBotTimer, 0.75);
      }
    }
    this.onTeamDraftUpdate?.(this.teamDraft);
    return true;
  }

  public confirmTeamCaptainPick(team: 1 | 2): void {
    if (!this.teamDraft.active) return;
    const cap = this.teamDraft.captains.find((c) => c.team === team);
    if (!cap) return;
    if (!cap.color) {
      const free = PLAYER_COLORS.map((c) => c.id).find((id) => !this.isTeamColorTakenByOther(team, id));
      if (free) {
        cap.color = free;
        if (team === 1) this.lobby.teamColors.team1 = free;
        if (team === 2) this.lobby.teamColors.team2 = free;
      }
    }
    cap.confirmed = true;
    // Immediately resolve any AI captain that hasn't picked yet
    for (const other of this.teamDraft.captains) {
      if (!other.isHuman) {
        if (!other.color) {
          const available = PLAYER_COLORS.map((c) => c.id).filter(
            (id) => !this.isTeamColorTakenByOther(other.team, id)
          );
          const chosen = available[Math.floor(Math.random() * available.length)] ?? 'orange';
          other.color = chosen;
          if (other.team === 1) this.lobby.teamColors.team1 = chosen;
          if (other.team === 2) this.lobby.teamColors.team2 = chosen;
        }
        other.confirmed = true;
      }
    }
    if (this.teamDraft.captains.every((c) => c.confirmed)) {
      this.finalizeTeamDraftAndStart();
    } else {
      this.onTeamDraftUpdate?.(this.teamDraft);
    }
  }

  private finalizeTeamDraftAndStart(): void {
    const cap1 = this.teamDraft.captains.find((c) => c.team === 1);
    const cap2 = this.teamDraft.captains.find((c) => c.team === 2);
    const allIds = PLAYER_COLORS.map((c) => c.id);
    const c1 = cap1?.color ?? allIds[0];
    const c2 = cap2?.color && cap2.color !== c1 ? cap2.color : (allIds.find((id) => id !== c1) ?? 'orange');
    this.lobby.teamColors = { team1: c1, team2: c2 };
    this.teamDraft.active = false;
    this.startMatch('teams');
  }

  private updateTeamDraft(dt: number): void {
    if (!this.teamDraft.active) return;
    this.teamDraft.timeRemaining = Math.max(0, this.teamDraft.timeRemaining - dt);

    // Bot captain picks automatically from remaining unlocked colors
    const botCap = this.teamDraft.captains.find((c) => !c.isHuman);
    if (botCap && !botCap.color) {
      this.teamDraftBotTimer -= dt;
      if (this.teamDraftBotTimer <= 0) {
        const available = PLAYER_COLORS.map((c) => c.id).filter(
          (id) => !this.isTeamColorTakenByOther(botCap.team, id)
        );
        const chosen = available[Math.floor(Math.random() * available.length)] ?? 'orange';
        botCap.color = chosen;
        botCap.confirmed = true;
        if (botCap.team === 2) this.lobby.teamColors.team2 = chosen;
        this.audio.playClick();
        this.onTeamDraftUpdate?.(this.teamDraft);
      }
    }

    if (this.teamDraft.timeRemaining <= 0) {
      this.finalizeTeamDraftAndStart();
      return;
    }

    this.teamDraftEmitAccum += dt;
    if (this.teamDraftEmitAccum >= 0.1) {
      this.teamDraftEmitAccum = 0;
      this.onTeamDraftUpdate?.(this.teamDraft);
    }
  }

  public startMatch(overrideMode?: GameMode, overrideArena?: ArenaId): void {
    if (overrideMode) this.lobby.mode = overrideMode;
    if (overrideArena) this.lobby.arena = overrideArena;

    this.worldGroup.clear();
    this.fighters = [];
    this.pickups = [];
    this.projectiles = [];
    this.particles = [];
    this.killfeed = [];
    this.suddenDeath = false;
    this.tutorialStep = 0;
    this.tutorialDone = false;
    this.tutorialMoveDist = 0;

    const arenaId: ArenaId = this.lobby.mode === 'tutorial' ? 'dojo' : this.lobby.arena;
    this.arena = buildArena(arenaId);
    this.worldGroup.add(this.arena.group);

    this.matchTimeRemaining =
      this.lobby.mode === 'tutorial' ? 0 : this.lobby.rules.matchTimeSeconds;
    this.weaponSpawnTimer = 2.0;

    this.spawnMatchFighters();
    this.spawnInitialWeapons();

    this.setScreen('playing');
    if (this.lobby.mode !== 'local') {
      this.requestPointerLock();
    }
  }

  private spawnMatchFighters(): void {
    if (!this.arena) return;
    const mode = this.lobby.mode;
    const lives = mode === 'tutorial' ? 99 : this.lobby.rules.lives;
    const colorOrder: PlayerColorId[] = ['red', 'blue', 'green', 'yellow', 'purple', 'orange'];
    const suitOrder: SuitId[] = ['base', 'frog', 'shark', 'panda', 'astronaut', 'robot'];

    const createFighter = (
      name: string,
      isHuman: boolean,
      localSlot: number,
      team: number,
      colorId: PlayerColorId,
      suitId: SuitId,
      spawnIdx: number
    ): FighterEntity => {
      const rig = new GummyCharacterRig(colorId, suitId);
      const sp = this.arena!.spawnPoints[spawnIdx % this.arena!.spawnPoints.length].clone();
      rig.root.position.copy(sp);
      this.worldGroup.add(rig.root);

      let camera: THREE.PerspectiveCamera | null = null;
      let fpsArms: FPSArmsRig | null = null;
      if (isHuman) {
        camera = new THREE.PerspectiveCamera(74, window.innerWidth / window.innerHeight, 0.08, 220);
        fpsArms = new FPSArmsRig(colorId, suitId);
        camera.add(fpsArms.root);
        this.worldGroup.add(camera);
        // Hide own body in 1st-person mode
        rig.root.visible = false;
      }

      // Face toward center of arena for clear opening sightline (-Z is Three.js camera forward)
      const yaw = Math.atan2(sp.x, sp.z);

      return {
        id: `f_${this.nextId++}`,
        name,
        isHuman,
        localSlot,
        team,
        colorId,
        suitId,
        rig,
        fpsArms,
        camera,
        pos: sp,
        vel: new THREE.Vector3(),
        yaw,
        pitch: 0,
        grounded: false,
        crouching: false,
        sprinting: false,
        health: 100,
        maxHealth: 100,
        stun: 0,
        maxStun: 100,
        lives,
        weapon: null,
        ammo: 0,
        attackCooldown: 0,
        punchSide: 1,
        chargingPunch: false,
        chargeTime: 0,
        grabbingTargetId: null,
        grabbedById: null,
        grabTime: 0,
        grabTension: 0,
        grabPullX: 0,
        grabPullY: 0,
        prevYaw: yaw,
        prevGrounded: false,
        hitMarkerAlpha: 0,
        camShake: 0,
        camPunchPitch: 0,
        camPunchRoll: 0,
        isKnockedOut: false,
        koTimer: 0,
        koReviveProgress: 0,
        koCountThisLife: 0,
        koIdleTime: 0,
        koFalseHopeShake: 0,
        isDead: false,
        deathPos: sp.clone(),
        autoRespawnTimer: 0,
        deathGraceTimer: 0,
        lastAttackerId: null,
        lastDamageTime: 0,
        damageIndicatorAngle: null,
        damageIndicatorAlpha: 0,
        eliminations: 0,
        knockoutsCaused: 0,
        timesKnockedOut: 0,
        aiStrafeDir: Math.random() > 0.5 ? 1 : -1,
        aiDecisionTimer: 0.5,
        aiTargetId: null,
        aiMashAccum: 0,
        prevGpButtons: [],
      };
    };

    if (mode === 'local') {
      const count = Math.max(2, Math.min(4, this.lobby.localPlayerCount));
      for (let i = 0; i < count; i++) {
        const col = i === 0 ? this.lobby.playerColor : colorOrder[(i + 1) % colorOrder.length];
        const suit = i === 0 ? this.lobby.playerSuit : suitOrder[i % suitOrder.length];
        this.fighters.push(createFighter(`Jugador ${i + 1}`, true, i, 0, col, suit, i));
      }
    } else if (mode === 'teams') {
      const teamSize = Math.max(1, Math.min(5, this.lobby.teamSize));
      const t1Color = this.lobby.teamColors.team1;
      const t2Color =
        this.lobby.teamColors.team2 !== t1Color
          ? this.lobby.teamColors.team2
          : (colorOrder.find((c) => c !== t1Color) ?? 'orange');
      this.lobby.teamColors = { team1: t1Color, team2: t2Color };

      // Team 1: All players share Captain 1's chosen color (keeping their own suit/disguise)
      this.fighters.push(createFighter('Tú', true, 0, 1, t1Color, this.lobby.playerSuit, 0));
      for (let i = 1; i < teamSize; i++) {
        this.fighters.push(createFighter(`Aliado ${i}`, false, -1, 1, t1Color, suitOrder[i % suitOrder.length], i * 2));
      }
      // Team 2: All players share Captain 2's chosen color
      for (let i = 0; i < teamSize; i++) {
        this.fighters.push(createFighter(`Rival ${i + 1}`, false, -1, 2, t2Color, suitOrder[(i + 2) % suitOrder.length], i * 2 + 1));
      }
    } else if (mode === 'tutorial') {
      this.fighters.push(createFighter('Tú', true, 0, 1, this.lobby.playerColor, this.lobby.playerSuit, 0));
      const dummy = createFighter('Bot de Práctica', false, -1, 2, 'yellow', 'robot', 1);
      dummy.pos.set(0, 1.2, -3.5);
      dummy.rig.root.position.copy(dummy.pos);
      this.fighters.push(dummy);
    } else {
      // FFA or Practice vs Bots
      this.fighters.push(createFighter('Tú', true, 0, 0, this.lobby.playerColor, this.lobby.playerSuit, 0));
      const botNames = ['Gomoso', 'Rebote', 'Chicle', 'Muelle', 'Plastilín'];
      const botCount = mode === 'practice' ? 3 : 4;
      for (let i = 0; i < botCount; i++) {
        const col = colorOrder.filter((c) => c !== this.lobby.playerColor)[i % 5];
        const suit = suitOrder[(i + 1) % suitOrder.length];
        this.fighters.push(createFighter(botNames[i % botNames.length], false, -1, 0, col, suit, i + 1));
      }
    }
  }

  private getAllowedWeapons(): WeaponDef[] {
    const { firearmsEnabled, meleeEnabled } = this.lobby.rules;
    if (this.lobby.mode === 'tutorial') return WEAPONS;
    const pool: WeaponDef[] = [];
    if (meleeEnabled) pool.push(...MELEE_WEAPONS);
    if (firearmsEnabled) pool.push(...RANGED_WEAPONS);
    return pool;
  }

  private spawnInitialWeapons(): void {
    if (!this.arena) return;
    const pool = this.getAllowedWeapons();
    if (pool.length === 0) return;
    for (const sp of this.arena.weaponSpawnPoints) {
      const def = pool[Math.floor(Math.random() * pool.length)];
      this.spawnPickup(def, sp.clone());
    }
  }

  private spawnPickup(def: WeaponDef, pos: THREE.Vector3, vel?: THREE.Vector3, thrownById: string | null = null): WorldPickup {
    const mesh = buildWeaponMesh(def);
    mesh.position.copy(pos);
    this.worldGroup.add(mesh);
    const p: WorldPickup = {
      id: this.nextId++,
      def,
      mesh,
      pos: pos.clone(),
      vel: vel ? vel.clone() : new THREE.Vector3(),
      thrownById,
      isThrownProjectile: thrownById !== null,
      bounces: 0,
      age: 0,
    };
    this.pickups.push(p);
    return p;
  }

  public getHumanPlayer(slot = 0): FighterEntity | undefined {
    return this.fighters.find((f) => f.isHuman && f.localSlot === slot);
  }

  public pauseGame(): void {
    if (this.screen !== 'playing') return;
    this.setScreen('paused');
  }

  public resumeGame(): void {
    if (this.screen !== 'paused') return;
    this.setScreen('playing');
    if (this.lobby.mode !== 'local') {
      this.requestPointerLock();
    }
  }

  public manualRevivePlayer(slot = 0): void {
    const p = this.getHumanPlayer(slot);
    if (p && p.isDead && p.lives > 0) {
      this.respawnFighter(p);
      this.audio.playRevive();
      if (this.lobby.mode !== 'local' && slot === 0) this.requestPointerLock();
      this.emitHud();
    }
  }

  public triggerKnockoutTest(): void {
    const p0 = this.getHumanPlayer(0);
    if (p0 && !p0.isDead && !p0.isKnockedOut) {
      this.enterKnockout(p0, null);
    }
  }

  public skipTutorial(): void {
    this.tutorialDone = true;
    this.setScreen('title');
  }

  private getDamageMult(): number {
    if (this.lobby.rules.damageLevel === 'low') return 0.65;
    if (this.lobby.rules.damageLevel === 'high') return 1.5;
    return 1.0;
  }

  private isEnemy(a: FighterEntity, b: FighterEntity): boolean {
    if (a.id === b.id) return false;
    if (a.team > 0 && a.team === b.team) return false;
    return true;
  }

  private getForwardVector(f: FighterEntity): THREE.Vector3 {
    return new THREE.Vector3(
      -Math.sin(f.yaw) * Math.cos(f.pitch),
      Math.sin(f.pitch),
      -Math.cos(f.yaw) * Math.cos(f.pitch)
    ).normalize();
  }

  private triggerPrimaryAttack(f: FighterEntity): void {
    if (f.attackCooldown > 0 || f.isDead || f.isKnockedOut) return;

    // If currently grabbing a rival, primary click THROWS them forward!
    if (f.grabbingTargetId) {
      this.releaseGrab(f, true);
      return;
    }

    if (!f.weapon) {
      // Fast alternating left/right gummy punches
      f.attackCooldown = 0.26;
      f.punchSide *= -1;
      const sideKey: 'left' | 'right' = f.punchSide < 0 ? 'left' : 'right';
      f.fpsArms?.triggerPunch(sideKey, { heavy: false });
      f.rig.triggerPunch(f.punchSide, false);
      f.camPunchRoll += f.punchSide * 0.018;
      this.audio.playRubberPunch(false);
      this.performMeleeHit(f, 8, 22, 8.2, 2.7, false, sideKey, false);
      if (this.lobby.mode === 'tutorial' && this.tutorialStep === 2) {
        this.advanceTutorial(3);
      }
      return;
    }

    const w = f.weapon;
    f.attackCooldown = w.cooldown;

    if (w.category === 'melee') {
      f.fpsArms?.triggerPunch('right', { meleeSwing: true });
      f.rig.triggerPunch(1, true);
      f.camPunchRoll -= 0.025;
      this.audio.playWeaponSound(w.sound);
      this.performMeleeHit(f, w.healthDamage, w.stunDamage, w.knockback, w.range + 0.15, true, 'right', true);
      if (this.lobby.mode === 'tutorial' && this.tutorialStep === 4) {
        this.advanceTutorial(5);
      }
    } else {
      // Ranged firearm
      if (f.ammo <= 0) {
        f.weapon = null;
        f.fpsArms?.setWeapon(null);
        f.rig.setEquippedWeapon(null);
        return;
      }
      f.ammo -= 1;
      f.fpsArms?.triggerRecoil();
      f.camPunchPitch += 0.025;
      this.audio.playWeaponSound(w.sound);
      this.fireRangedWeapon(f, w);
      if (f.ammo <= 0) {
        f.weapon = null;
        f.fpsArms?.setWeapon(null);
        f.rig.setEquippedWeapon(null);
      }
      if (this.lobby.mode === 'tutorial' && this.tutorialStep === 4) {
        this.advanceTutorial(5);
      }
    }
  }

  private triggerSecondaryAction(f: FighterEntity): void {
    if (f.isDead || f.isKnockedOut) return;

    if (f.grabbingTargetId) {
      this.releaseGrab(f, true);
      return;
    }

    // Try grabbing a nearby rival (standing or knocked out!)
    const target = this.findTargetInFront(f, 3.2, 0.52, true);
    if (target && !target.isDead) {
      f.grabbingTargetId = target.id;
      f.grabTime = 0;
      f.grabTension = 0.35;
      target.grabbedById = f.id;
      f.camPunchPitch += 0.03;
      this.audio.playGrab();
      if (this.lobby.mode === 'tutorial' && this.tutorialStep === 3) {
        this.advanceTutorial(4);
      }
      return;
    }

    // Otherwise start charging a heavy knockback punch!
    f.chargingPunch = true;
    f.chargeTime = 0;
  }

  private releaseSecondaryAction(f: FighterEntity): void {
    // Hold-and-release (>0.28s) throws the grabbed rival; quick-click keeps holding so you can drag & throw with LMB
    if (f.grabbingTargetId) {
      if (f.grabTime >= 0.28) {
        this.releaseGrab(f, true);
      }
      return;
    }
    if (f.chargingPunch) {
      const power = Math.min(1, f.chargeTime / 0.55);
      f.chargingPunch = false;
      f.chargeTime = 0;
      if (power > 0.14) {
        f.attackCooldown = 0.44;
        f.fpsArms?.triggerPunch('both', { heavy: true });
        f.rig.triggerPunch(1, true);
        // Elastic forward lunge impulse on charged haymaker
        const fwd = this.getForwardVector(f);
        const lunge = 3.2 + power * 4.4;
        f.vel.x += fwd.x * lunge;
        f.vel.z += fwd.z * lunge;
        f.camPunchPitch += 0.04 * power;
        this.audio.playRubberPunch(true);
        this.performMeleeHit(f, 14 + power * 11, 35 + power * 26, 15 + power * 11, 3.1, true, 'both', true);
        if (this.lobby.mode === 'tutorial' && this.tutorialStep === 2) {
          this.advanceTutorial(3);
        }
      }
    }
  }

  private releaseGrab(f: FighterEntity, throwForward: boolean): void {
    if (!f.grabbingTargetId) return;
    const victim = this.fighters.find((x) => x.id === f.grabbingTargetId);
    f.grabbingTargetId = null;
    f.grabTime = 0;
    f.grabTension = 0;
    f.grabPullX = 0;
    f.grabPullY = 0;
    if (victim) {
      victim.grabbedById = null;
      if (throwForward) {
        const fwd = this.getForwardVector(f);
        // Preserve a portion of elastic swing velocity for super fun whip-throws!
        const swingCarry = victim.vel.clone().multiplyScalar(0.42);
        victim.vel.copy(fwd.clone().multiplyScalar(18.5)).add(swingCarry);
        victim.vel.y = Math.max(6.8, victim.vel.y + 6.4);
        victim.grounded = false;
        victim.lastAttackerId = f.id;
        victim.lastDamageTime = this.elapsed;
        f.fpsArms?.triggerGrabThrow();
        f.rig.triggerPunch(1, true);
        f.camPunchPitch += 0.055;
        f.camShake = Math.max(f.camShake, 0.14);
        this.spawnHitBurst(victim.pos.clone().add(new THREE.Vector3(0, 1.0, 0)), 0xffffff, 6);
        this.audio.playThrow();
      }
    }
  }

  private tryPickupWeapon(f: FighterEntity): void {
    let best: WorldPickup | null = null;
    let bestDist = 3.2;
    for (const p of this.pickups) {
      if (p.isThrownProjectile) continue;
      const d = p.pos.distanceTo(f.pos);
      if (d < bestDist) {
        bestDist = d;
        best = p;
      }
    }
    if (!best) return;
    // Drop current weapon if holding one
    if (f.weapon) {
      this.spawnPickup(f.weapon, f.pos.clone().add(new THREE.Vector3(0, 1.0, 0)));
    }
    f.weapon = best.def;
    f.ammo = best.def.ammo;
    f.fpsArms?.setWeapon(best.def);
    f.rig.setEquippedWeapon(best.def);
    this.removePickup(best);
    this.audio.playPickup();
  }

  private tryThrowWeapon(f: FighterEntity): void {
    if (!f.weapon) return;
    const def = f.weapon;
    f.weapon = null;
    f.ammo = 0;
    f.fpsArms?.setWeapon(null);
    f.rig.setEquippedWeapon(null);

    // Crisp right-arm whip animation & subtle camera kick
    f.fpsArms?.triggerThrowWhip();
    f.rig.triggerThrow();
    f.camPunchPitch -= 0.035;
    f.camPunchRoll += 0.028;

    const eyeH = f.crouching ? 1.05 : 1.48;
    const eyePos = new THREE.Vector3(f.pos.x, f.pos.y + eyeH, f.pos.z);
    const fwd = this.getForwardVector(f);
    const right = new THREE.Vector3(Math.cos(f.yaw), 0, -Math.sin(f.yaw));

    // Find exact aim point along crosshair ray (snap distance to enemy/crate under crosshair for pinpoint throws!)
    let aimDist = 16.0;
    const aimedEnemy = this.findTargetInFront(f, 28, 0.94, true);
    if (aimedEnemy) {
      aimDist = Math.max(2.0, eyePos.distanceTo(aimedEnemy.pos.clone().add(new THREE.Vector3(0, 1.25, 0))));
    } else if (this.arena) {
      for (const cr of this.arena.crates) {
        if (!cr.alive) continue;
        const cPos = new THREE.Vector3(cr.x, cr.y + 0.6, cr.z);
        const to = cPos.clone().sub(eyePos);
        const d = to.length();
        if (d < aimDist && d > 1.0 && to.normalize().dot(fwd) > 0.95) {
          aimDist = d;
        }
      }
    }

    const aimPoint = eyePos.clone().addScaledVector(fwd, aimDist);
    const start = eyePos.clone().addScaledVector(fwd, 0.78).addScaledVector(right, 0.14);
    start.y -= 0.06;

    // Solve ballistic throw velocity to intersect crosshair aim point cleanly
    const throwSpeed = 31.0;
    const gravity = 13.5;
    const toTarget = aimPoint.clone().sub(start);
    const dist = Math.max(1.0, toTarget.length());
    const flightTime = Math.min(0.9, dist / throwSpeed);
    const vel = toTarget.divideScalar(flightTime);
    vel.y += 0.5 * gravity * flightTime;
    // Clamp total speed so close throws stay snappy and long throws stay responsive
    if (vel.length() > 36) vel.setLength(36);

    const pk = this.spawnPickup(def, start, vel, f.id);
    pk.mesh.lookAt(aimPoint);
    this.audio.playThrow();
    if (this.lobby.mode === 'tutorial' && this.tutorialStep === 4) {
      this.advanceTutorial(5);
    }
  }

  private removePickup(p: WorldPickup): void {
    this.worldGroup.remove(p.mesh);
    const idx = this.pickups.indexOf(p);
    if (idx >= 0) this.pickups.splice(idx, 1);
  }

  private findTargetInFront(
    attacker: FighterEntity,
    range: number,
    minDot: number,
    includeKnockedOut: boolean
  ): FighterEntity | null {
    const fwd = this.getForwardVector(attacker);
    const eyeH = attacker.crouching ? 1.05 : 1.45;
    const origin = new THREE.Vector3(attacker.pos.x, attacker.pos.y + eyeH, attacker.pos.z);
    let best: FighterEntity | null = null;
    let bestScore = Infinity;

    for (const target of this.fighters) {
      if (!this.isEnemy(attacker, target) || target.isDead) continue;
      if (!includeKnockedOut && target.isKnockedOut) continue;

      // Project aim ray onto target's vertical body capsule [0.25 .. 1.68] for accurate up/down aiming
      const dx = target.pos.x - origin.x;
      const dz = target.pos.z - origin.z;
      const horizDist = Math.hypot(dx, dz);
      const tProj = Math.max(0, Math.min(range, dx * fwd.x + dz * fwd.z));
      const rayY = origin.y + fwd.y * tProj;
      const clampedY = Math.max(target.pos.y + 0.25, Math.min(target.pos.y + 1.68, rayY));
      const targetPt = new THREE.Vector3(target.pos.x, clampedY, target.pos.z);

      const to = targetPt.sub(origin);
      const dist = to.length();
      if (dist > range || dist < 0.01) continue;

      const dot = to.normalize().dot(fwd);
      // Point-blank forgiveness so brawling right in front of an enemy never whiffs
      const effMinDot = horizDist < 1.35 ? Math.min(minDot, 0.22) : minDot;
      if (dot >= effMinDot) {
        // Prioritize targets closest to the center crosshair, then by distance
        const score = (1 - dot) * 5.0 + dist * 0.35;
        if (score < bestScore) {
          bestScore = score;
          best = target;
        }
      }
    }
    return best;
  }

  private performMeleeHit(
    attacker: FighterEntity,
    hpDmg: number,
    stunDmg: number,
    knockback: number,
    range: number,
    canDisarm: boolean,
    side: 'left' | 'right' | 'both' = 'right',
    heavy = false
  ): void {
    const fwd = this.getForwardVector(attacker);
    const eyeH = attacker.crouching ? 1.05 : 1.42;
    const origin = new THREE.Vector3(attacker.pos.x, attacker.pos.y + eyeH, attacker.pos.z);
    let connected = false;

    // Check destructible crates first
    if (this.arena) {
      for (const crate of this.arena.crates) {
        if (!crate.alive) continue;
        const cPos = new THREE.Vector3(crate.x, crate.y + 0.6, crate.z);
        const to = cPos.clone().sub(origin);
        if (to.length() <= range + 0.55 && to.normalize().dot(fwd) > 0.4) {
          this.damageCrate(crate, hpDmg + stunDmg * 0.5);
          connected = true;
        }
      }
    }

    const target = this.findTargetInFront(attacker, range, 0.42, true);
    if (target) {
      connected = true;
      // Disarm firearm holders on strong unarmed or melee hit!
      if (canDisarm && target.weapon && target.weapon.category === 'ranged') {
        const droppedDef = target.weapon;
        target.weapon = null;
        target.ammo = 0;
        target.fpsArms?.setWeapon(null);
        target.rig.setEquippedWeapon(null);
        const flyVel = new THREE.Vector3((Math.random() - 0.5) * 9, 8.5, (Math.random() - 0.5) * 9);
        this.spawnPickup(droppedDef, target.pos.clone().add(new THREE.Vector3(0, 1.4, 0)), flyVel);
        this.audio.playDisarm();
        this.addKillfeed(`${attacker.name} desarmó a ${target.name}!`, '#38bdf8');
      }

      const kbVec = fwd.clone().setY(heavy ? 0.42 : 0.32).normalize().multiplyScalar(knockback);
      this.applyDamage(target, attacker, hpDmg, stunDmg, kbVec);
      this.spawnHitBurst(target.pos.clone().add(new THREE.Vector3(0, 1.25, 0)), heavy ? 0xff9f1c : 0xffe033, heavy ? 12 : 8);

      // Punchy impact feedback: hitstop, elastic arm recoil bounce, camera kick, hitmarker!
      attacker.hitMarkerAlpha = 1.0;
      attacker.camShake = Math.max(attacker.camShake, heavy ? 0.24 : 0.12);
      attacker.camPunchPitch += heavy ? 0.045 : 0.02;
      if (attacker.isHuman) {
        this.hitstopTimer = Math.max(this.hitstopTimer, heavy ? 0.046 : 0.026);
        this.audio.playHitConfirm(heavy);
      }
    }

    if (connected) {
      attacker.fpsArms?.triggerImpactBounce(side, heavy ? 1.25 : 0.85);
      attacker.rig.triggerImpactRecoil(side === 'left' ? -1 : side === 'right' ? 1 : 0, heavy ? 1.2 : 0.85);
    }
  }

  private fireRangedWeapon(attacker: FighterEntity, w: WeaponDef): void {
    const pellets = w.pellets ?? 1;
    const spread = w.spread ?? 0.015;
    const baseFwd = this.getForwardVector(attacker);
    const start = attacker.pos
      .clone()
      .add(new THREE.Vector3(0, 1.42, 0))
      .addScaledVector(baseFwd, 0.7);

    const projColor =
      w.sound === 'laser'
        ? 0x22d3ee
        : w.sound === 'tennis'
        ? 0xd9f99d
        : w.sound === 'confetti'
        ? 0xf472b6
        : w.sound === 'flare'
        ? 0xff5500
        : 0xfde047;

    for (let i = 0; i < pellets; i++) {
      const dir = baseFwd.clone();
      dir.x += (Math.random() - 0.5) * spread * 2;
      dir.y += (Math.random() - 0.5) * spread * 2;
      dir.z += (Math.random() - 0.5) * spread * 2;
      dir.normalize();

      const radius = w.splashRadius ? 0.16 : w.sound === 'tennis' ? 0.12 : 0.075;
      const mesh = new THREE.Mesh(
        new THREE.SphereGeometry(radius, 8, 6),
        new THREE.MeshStandardMaterial({
          color: projColor,
          emissive: projColor,
          emissiveIntensity: 0.7,
        })
      );
      mesh.position.copy(start);
      this.worldGroup.add(mesh);

      this.projectiles.push({
        mesh,
        pos: start.clone(),
        vel: dir.multiplyScalar(w.projectileSpeed ?? 60),
        ownerId: attacker.id,
        weapon: w,
        age: 0,
        maxAge: w.range / (w.projectileSpeed ?? 60),
      });
    }
  }

  private damageCrate(crate: { alive: boolean; hp: number; mesh: THREE.Object3D; x: number; y: number; z: number; respawnTimer: number }, amount: number): void {
    crate.hp -= amount;
    if (crate.hp <= 0) {
      crate.alive = false;
      crate.mesh.visible = false;
      crate.respawnTimer = 18;
      this.audio.playCrateBreak();
      this.spawnHitBurst(new THREE.Vector3(crate.x, crate.y + 0.6, crate.z), 0xd99b43, 12);
      const pool = this.getAllowedWeapons();
      if (pool.length > 0) {
        const def = pool[Math.floor(Math.random() * pool.length)];
        this.spawnPickup(def, new THREE.Vector3(crate.x, crate.y + 0.7, crate.z), new THREE.Vector3(0, 4.5, 0));
      }
    }
  }

  private applyDamage(
    victim: FighterEntity,
    attacker: FighterEntity | null,
    hpDmg: number,
    stunDmg: number,
    knockback: THREE.Vector3
  ): void {
    if (victim.isDead) return;
    const mult = this.getDamageMult();
    victim.vel.add(knockback);
    if (knockback.y > 0.5) victim.grounded = false;

    if (attacker) {
      victim.lastAttackerId = attacker.id;
      victim.lastDamageTime = this.elapsed;
      // Directional damage indicator angle relative to victim's view yaw
      const dx = attacker.pos.x - victim.pos.x;
      const dz = attacker.pos.z - victim.pos.z;
      const angleToAttacker = Math.atan2(-dx, -dz);
      victim.damageIndicatorAngle = angleToAttacker - victim.yaw;
      victim.damageIndicatorAlpha = 1.0;
    }

    // Muerte Instantánea rule: any attack immediately removes 1 life without knockout!
    if (this.lobby.rules.instantDeath && this.lobby.mode !== 'tutorial') {
      this.killFighter(victim, attacker, '¡Muerte instantánea!');
      return;
    }

    victim.health = Math.max(0, victim.health - hpDmg * mult);
    victim.stun = Math.min(victim.maxStun, victim.stun + stunDmg * mult);

    if (victim.health <= 0) {
      this.killFighter(victim, attacker, attacker?.weapon?.name ?? 'combate');
      return;
    }

    if (!victim.isKnockedOut && victim.stun >= victim.maxStun) {
      this.enterKnockout(victim, attacker);
    }
  }

  private enterKnockout(victim: FighterEntity, attacker: FighterEntity | null): void {
    if (victim.isKnockedOut || victim.isDead) return;
    // Release any grab
    if (victim.grabbingTargetId) this.releaseGrab(victim, false);

    victim.isKnockedOut = true;
    victim.koTimer = 10.0;
    victim.koReviveProgress = 0;
    victim.koIdleTime = 0;
    victim.koFalseHopeShake = 0;
    victim.koCountThisLife = Math.min(3, victim.koCountThisLife + 1);
    victim.timesKnockedOut += 1;

    if (attacker) {
      attacker.knockoutsCaused += 1;
      this.addKillfeed(`${attacker.name} noqueó a ${victim.name}! 💫`, '#facc15');
    }
    this.audio.playKnockout();

    if (victim.isHuman) {
      victim.rig.root.visible = true; // Show ragdoll body in 3rd person!
    }
  }

  private handleKnockoutMash(f: FighterEntity): void {
    if (!f.isKnockedOut || f.isDead) return;
    f.koIdleTime = 0;

    // 3rd Knockout: FALSE HOPE mechanic!
    // Fills fast up to 85-90%, then vibrates and recedes slightly with each press while 3 birds spin faster!
    if (f.koCountThisLife >= 3) {
      if (f.koReviveProgress < 86) {
        f.koReviveProgress = Math.min(89, f.koReviveProgress + 14);
      } else {
        f.koReviveProgress = Math.max(82, f.koReviveProgress - (1.8 + Math.random() * 2.2));
        f.koFalseHopeShake = 0.45;
      }
      return;
    }

    // 1st KO: normal (~9 presses to 100%). 2nd KO: +50% more presses needed!
    const baseGain = 11.5;
    const gain = f.koCountThisLife === 2 ? baseGain / 1.5 : baseGain;
    f.koReviveProgress = Math.min(100, f.koReviveProgress + gain);

    if (f.koReviveProgress >= 100) {
      // Recovered!
      f.isKnockedOut = false;
      f.stun = 0;
      f.koReviveProgress = 0;
      f.koTimer = 0;
      f.vel.y = 4.5;
      if (f.isHuman) f.rig.root.visible = false;
      this.audio.playRevive();
      if (this.lobby.mode === 'tutorial' && this.tutorialStep === 5) {
        this.tutorialDone = true;
        this.addKillfeed('¡Tutorial completado! 🎉', '#4ade80');
      }
    }
  }

  private killFighter(victim: FighterEntity, attacker: FighterEntity | null, cause: string): void {
    if (victim.isDead) return;
    if (victim.grabbingTargetId) this.releaseGrab(victim, false);
    if (victim.grabbedById) {
      const grabber = this.fighters.find((x) => x.id === victim.grabbedById);
      if (grabber) grabber.grabbingTargetId = null;
      victim.grabbedById = null;
    }

    victim.isDead = true;
    victim.isKnockedOut = false;
    victim.health = 0;
    victim.lives = Math.max(0, victim.lives - 1);
    victim.deathPos.copy(victim.pos);
    victim.autoRespawnTimer = 2.6;
    victim.deathGraceTimer = 0.35;
    if (victim.isHuman) {
      victim.rig.root.visible = true;
      if (this.lobby.mode !== 'local' && victim.localSlot === 0) {
        this.exitPointerLock();
      }
    }

    // Credit recent attacker if fell into void/lava
    let credit = attacker;
    if (!credit && victim.lastAttackerId && this.elapsed - victim.lastDamageTime < 6.0) {
      credit = this.fighters.find((x) => x.id === victim.lastAttackerId) ?? null;
    }
    if (credit && this.isEnemy(credit, victim)) {
      credit.eliminations += 1;
      this.addKillfeed(`${credit.name} eliminó a ${victim.name} (${cause})`, '#ff5e6c');
    } else {
      this.addKillfeed(`${victim.name} cayó (${cause})`, '#f97316');
    }

    this.audio.playDeathTrumpet();
    this.checkWinCondition();
  }

  private respawnFighter(f: FighterEntity): void {
    if (!this.arena) return;
    const sp = this.arena.spawnPoints[Math.floor(Math.random() * this.arena.spawnPoints.length)].clone();
    f.pos.copy(sp);
    f.vel.set(0, 0, 0);
    f.health = f.maxHealth;
    f.stun = 0;
    f.isDead = false;
    f.isKnockedOut = false;
    f.koCountThisLife = 0; // Bird count resets on respawn!
    f.koTimer = 0;
    f.koReviveProgress = 0;
    f.weapon = null;
    f.ammo = 0;
    f.fpsArms?.setWeapon(null);
    f.rig.setEquippedWeapon(null);
    f.rig.root.position.copy(sp);
    if (f.isHuman) f.rig.root.visible = false;
  }

  private checkWinCondition(): void {
    if (this.lobby.mode === 'tutorial' || this.screen !== 'playing') return;

    if (this.lobby.mode === 'teams') {
      const t1Alive = this.fighters.some((f) => f.team === 1 && (f.lives > 0 || !f.isDead));
      const t2Alive = this.fighters.some((f) => f.team === 2 && (f.lives > 0 || !f.isDead));
      if (!t1Alive || !t2Alive) {
        const t1Name = getColorDef(this.lobby.teamColors.team1).name;
        const t2Name = getColorDef(this.lobby.teamColors.team2).name;
        this.finishMatch(t1Alive ? `¡Equipo ${t1Name} Gana!` : `¡Equipo ${t2Name} Gana!`);
      }
      return;
    }

    const alive = this.fighters.filter((f) => f.lives > 0 || !f.isDead);
    if (alive.length <= 1) {
      const winner = alive[0];
      this.finishMatch(winner ? `¡${winner.name} Gana!` : '¡Empate!');
    }
  }

  private resolveTimeUp(): void {
    if (this.lobby.mode === 'teams') {
      const t1Lives = this.fighters.filter((f) => f.team === 1).reduce((s, f) => s + f.lives, 0);
      const t2Lives = this.fighters.filter((f) => f.team === 2).reduce((s, f) => s + f.lives, 0);
      if (t1Lives !== t2Lives) {
        const t1Name = getColorDef(this.lobby.teamColors.team1).name;
        const t2Name = getColorDef(this.lobby.teamColors.team2).name;
        this.finishMatch(
          t1Lives > t2Lives ? `¡Equipo ${t1Name} Gana por Vidas!` : `¡Equipo ${t2Name} Gana por Vidas!`
        );
        return;
      }
    }
    const sorted = [...this.fighters].sort((a, b) => b.lives - a.lives || b.eliminations - a.eliminations);
    if (sorted.length >= 2 && sorted[0].lives === sorted[1].lives && sorted[0].eliminations === sorted[1].eliminations) {
      // Activate Muerte Súbita (1 life!)
      this.suddenDeath = true;
      for (const f of this.fighters) {
        if (!f.isDead && f.lives > 1) f.lives = 1;
      }
      this.addKillfeed('⚡ ¡MUERTE SÚBITA! Todos a 1 vida ⚡', '#ef4444');
      return;
    }
    this.finishMatch(`¡${sorted[0]?.name ?? 'Ganador'} Gana!`);
  }

  private finishMatch(winnerLabel: string): void {
    this.winnerText = winnerLabel;
    this.lastResultsStats = this.buildScoreboard();
    this.buildPodiumScene();
    this.audio.playVictoryFanfare();
    this.setScreen('results');
  }

  private buildPodiumScene(): void {
    this.podiumGroup.clear();
    this.podiumRigs = [];

    const floor = new THREE.Mesh(
      new THREE.CylinderGeometry(8, 8.5, 0.5, 32),
      new THREE.MeshStandardMaterial({ color: 0x2e2956, roughness: 0.5 })
    );
    floor.position.y = -0.25;
    floor.receiveShadow = true;
    this.podiumGroup.add(floor);

    const heights = [2.0, 1.3, 0.85];
    const xPos = [0, -2.2, 2.2];
    const colors = [0xffd43b, 0xcbd5e1, 0xd97706];

    const top3 = this.lastResultsStats.slice(0, 3);
    top3.forEach((st, idx) => {
      const h = heights[idx];
      const ped = new THREE.Mesh(
        new THREE.BoxGeometry(1.75, h, 1.75),
        new THREE.MeshStandardMaterial({ color: colors[idx], roughness: 0.32 })
      );
      ped.position.set(xPos[idx], h / 2, 0);
      ped.castShadow = true;
      ped.receiveShadow = true;
      this.podiumGroup.add(ped);

      const rig = new GummyCharacterRig(st.colorId, st.suitId);
      rig.root.position.set(xPos[idx], h, 0);
      this.podiumGroup.add(rig.root);
      this.podiumRigs.push(rig);
    });
  }

  public getResultsData(): { winnerText: string; stats: FighterStats[] } {
    return { winnerText: this.winnerText, stats: this.lastResultsStats };
  }

  private advanceTutorial(nextStep: number): void {
    if (this.tutorialStep >= nextStep) return;
    this.tutorialStep = nextStep;
    this.audio.playPickup();
    if (nextStep === 5) {
      // Trigger knockout on player so they practice mashing to recover!
      const p0 = this.getHumanPlayer(0);
      if (p0 && !p0.isKnockedOut) {
        this.enterKnockout(p0, null);
      }
    }
  }

  private addKillfeed(text: string, color: string): void {
    this.killfeed.unshift({ id: this.nextId++, text, color, age: 0 });
    if (this.killfeed.length > 5) this.killfeed.pop();
  }

  private spawnHitBurst(pos: THREE.Vector3, color: number, count: number): void {
    const mat = new THREE.MeshBasicMaterial({ color });
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.085, 6, 6), mat);
      m.position.copy(pos);
      this.worldGroup.add(m);
      this.particles.push({
        mesh: m,
        vel: new THREE.Vector3((Math.random() - 0.5) * 9, 2 + Math.random() * 6, (Math.random() - 0.5) * 9),
        age: 0,
        maxAge: 0.45 + Math.random() * 0.25,
        gravity: 16,
      });
    }
  }

  public step(dt: number): void {
    const clamped = Math.min(0.05, Math.max(0.0001, dt));
    this.elapsed += clamped;

    if (this.titleGroup.visible) {
      this.updateTitleScene(clamped);
    }
    if (this.lobbyPreviewGroup.visible && this.lobbyPreviewRig) {
      this.lobbyPreviewRig.root.rotation.y = this.lobbyPreviewYaw;
      this.lobbyPreviewRig.updateAnimation(clamped, 1.4, {
        isRagdoll: false,
        isGrabbing: false,
        birdCount: 0,
        birdSpinBoost: 0,
      });
    }
    if (this.podiumGroup.visible) {
      this.podiumRigs.forEach((rig, idx) => {
        rig.updateAnimation(clamped, 0, {
          isRagdoll: false,
          isGrabbing: false,
          isCelebrating: idx === 0,
          birdCount: 0,
          birdSpinBoost: 0,
        });
      });
    }

    if (this.screen === 'team_select') {
      this.updateTeamDraft(clamped);
    } else if (this.screen === 'playing') {
      this.updateGameplay(clamped);
    }
  }

  private updateTitleScene(dt: number): void {
    // Slow-motion comedic gummy battle!
    const slowDt = dt * 0.35;
    const t = this.elapsed * 0.35;
    for (const tf of this.titleFighters) {
      const angle = t * 0.8 + tf.phase;
      const bounceDeriv = Math.cos(t * 2.2 + tf.phase) * 3.5;
      tf.rig.root.position.set(
        Math.cos(angle) * 2.7,
        2.75 + Math.abs(Math.sin(t * 2.2 + tf.phase)) * 0.45,
        Math.sin(angle) * 2.7
      );
      tf.rig.root.lookAt(0, 2.75, 0);
      if (Math.sin(t * 3.1 + tf.phase) > 0.88) tf.rig.triggerPunch(tf.side, false);
      tf.rig.updateAnimation(slowDt, 4.5, {
        isRagdoll: false,
        isGrabbing: false,
        birdCount: tf.phase > 3 ? 1 : 0,
        birdSpinBoost: 0,
        velY: bounceDeriv,
        yawRate: 0.8 * tf.side,
      });
    }
    this.mainCamera.position.set(Math.cos(this.elapsed * 0.16) * 11, 7.2, Math.sin(this.elapsed * 0.16) * 11);
    this.mainCamera.lookAt(0, 3.6, 0);
  }

  private updateGameplay(dt: number): void {
    if (!this.arena) return;

    // Crisp micro-hitstop on heavy/melee/thrown impacts (particles & HUD still decay smoothly)
    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      this.updateParticles(dt * 0.5);
      for (const f of this.fighters) {
        if (f.camShake > 0) f.camShake = Math.max(0, f.camShake - dt * 1.4);
      }
      return;
    }

    this.arena.update(dt, this.elapsed);

    // Match timer
    if (this.lobby.mode !== 'tutorial' && this.lobby.rules.matchTimeSeconds > 0 && !this.suddenDeath) {
      this.matchTimeRemaining = Math.max(0, this.matchTimeRemaining - dt);
      if (this.matchTimeRemaining <= 0) {
        this.resolveTimeUp();
        return;
      }
    }

    // Periodic weapon spawning
    const pool = this.getAllowedWeapons();
    if (pool.length > 0 && this.pickups.length < 10) {
      this.weaponSpawnTimer -= dt;
      if (this.weaponSpawnTimer <= 0) {
        this.weaponSpawnTimer = 6.5;
        const sp = this.arena.weaponSpawnPoints[Math.floor(Math.random() * this.arena.weaponSpawnPoints.length)];
        const def = pool[Math.floor(Math.random() * pool.length)];
        this.spawnPickup(def, sp.clone());
      }
    }

    // Poll hardware gamepads
    const gamepads = navigator.getGamepads ? navigator.getGamepads() : [];

    // Update fighters
    for (const f of this.fighters) {
      if (f.attackCooldown > 0) f.attackCooldown = Math.max(0, f.attackCooldown - dt);
      if (f.damageIndicatorAlpha > 0) f.damageIndicatorAlpha = Math.max(0, f.damageIndicatorAlpha - dt * 1.4);
      if (f.koFalseHopeShake > 0) f.koFalseHopeShake = Math.max(0, f.koFalseHopeShake - dt);
      if (f.hitMarkerAlpha > 0) f.hitMarkerAlpha = Math.max(0, f.hitMarkerAlpha - dt * 5.2);
      if (f.camShake > 0) f.camShake = Math.max(0, f.camShake - dt * 2.2);
      f.camPunchPitch *= Math.exp(-dt * 14);
      f.camPunchRoll *= Math.exp(-dt * 14);

      if (f.isDead) {
        if (f.deathGraceTimer > 0) f.deathGraceTimer = Math.max(0, f.deathGraceTimer - dt);
        f.rig.updateAnimation(dt, 0, {
          isRagdoll: true,
          isGrabbing: false,
          birdCount: 0,
          birdSpinBoost: 0,
        });
        if (f.isHuman) {
          const gp = gamepads[f.localSlot];
          if (gp) {
            const startBtn = Boolean(gp.buttons[9]?.pressed);
            if (startBtn && !f.prevGpButtons[9]) this.pauseGame();
            f.prevGpButtons[9] = startBtn;

            const selectBtn = Boolean(gp.buttons[8]?.pressed);
            if (selectBtn && !f.prevGpButtons[8] && f.localSlot === 0 && this.lobby.mode !== 'local') {
              this.togglePointerLock();
            }
            f.prevGpButtons[8] = selectBtn;

            const jumpBtn = Boolean(gp.buttons[0]?.pressed);
            if (
              jumpBtn &&
              !f.prevGpButtons[0] &&
              f.deathGraceTimer <= 0 &&
              f.lives > 0 &&
              this.lobby.rules.respawnMode === 'manual'
            ) {
              this.manualRevivePlayer(f.localSlot);
            }
            f.prevGpButtons[0] = jumpBtn;
          }
        }
        if (f.lives > 0 && (!f.isHuman || this.lobby.rules.respawnMode === 'auto')) {
          f.autoRespawnTimer -= dt;
          if (f.autoRespawnTimer <= 0) {
            this.respawnFighter(f);
          }
        }
        continue;
      }

      if (f.isKnockedOut) {
        this.updateKnockedOutFighter(f, dt, gamepads);
        continue;
      }

      // Passive stun decay
      if (f.stun > 0) f.stun = Math.max(0, f.stun - dt * 5.5);

      const preVelY = f.vel.y;
      if (f.isHuman) {
        this.updateHumanInput(f, dt, gamepads);
      } else {
        this.updateBotAI(f, dt);
      }

      this.integrateFighterPhysics(f, dt);

      // Elastic landing bounce on FPS arms when touching down from a jump/fall
      if (f.grounded && !f.prevGrounded && preVelY < -3.5) {
        f.fpsArms?.triggerLandingBounce(preVelY);
      }
      f.prevGrounded = f.grounded;

      // Elastic spring-damper grab dragging!
      if (f.grabbingTargetId) {
        const vic = this.fighters.find((x) => x.id === f.grabbingTargetId);
        if (!vic || vic.isDead) {
          f.grabbingTargetId = null;
          f.grabTime = 0;
          f.grabTension = 0;
          f.grabPullX = 0;
          f.grabPullY = 0;
        } else {
          f.grabTime += dt;
          const fwd = this.getForwardVector(f);
          const right = new THREE.Vector3(Math.cos(f.yaw), 0, -Math.sin(f.yaw));
          const holdPos = f.pos.clone().add(new THREE.Vector3(0, 0.85, 0)).addScaledVector(fwd, 1.65);
          // Prevent dragging victim below grabber's floor plane
          holdPos.y = Math.max(f.pos.y + 0.15, holdPos.y);

          // Spring-damper tether pulls victim elastically so they swing with weighty gummy momentum!
          const toHold = holdPos.clone().sub(vic.pos);
          const stretchDist = toHold.length();
          const springK = 92;
          vic.vel.addScaledVector(toHold, springK * dt);
          vic.vel.multiplyScalar(Math.exp(-10.5 * dt));
          vic.pos.addScaledVector(vic.vel, dt);

          // Hard tether max stretch clamp so rival never gets stuck behind a wall
          const afterOffset = vic.pos.clone().sub(holdPos);
          if (afterOffset.length() > 1.25) {
            afterOffset.setLength(1.25);
            vic.pos.copy(holdPos).add(afterOffset);
          }
          vic.grounded = false;

          // Compute live elastic tension & camera-space pull for FPS arms!
          const lagVec = vic.pos.clone().sub(holdPos);
          f.grabTension = Math.min(1, stretchDist / 1.15);
          f.grabPullX = lagVec.dot(right) * 0.22;
          f.grabPullY = lagVec.y * 0.22;
        }
      } else {
        f.grabTension *= Math.exp(-dt * 12);
        f.grabPullX *= Math.exp(-dt * 12);
        f.grabPullY *= Math.exp(-dt * 12);
      }

      // Compute yaw rate & local movement speeds for spring inertia
      const rawDyaw = f.yaw - f.prevYaw;
      const dYaw = Math.atan2(Math.sin(rawDyaw), Math.cos(rawDyaw));
      const yawRate = dYaw / Math.max(0.001, dt);
      f.prevYaw = f.yaw;

      const sinY = Math.sin(f.yaw);
      const cosY = Math.cos(f.yaw);
      const fwdSpeed = -sinY * f.vel.x - cosY * f.vel.z;
      const strafeSpeed = cosY * f.vel.x - sinY * f.vel.z;

      // Sync visual rig
      f.rig.root.position.copy(f.pos);
      f.rig.root.rotation.y = f.yaw + Math.PI;
      const horizSpeed = Math.hypot(f.vel.x, f.vel.z);
      const chargeRatio = f.chargingPunch ? Math.min(1, f.chargeTime / 0.55) : 0;
      f.rig.updateAnimation(dt, horizSpeed, {
        isRagdoll: false,
        isGrabbing: f.grabbingTargetId !== null,
        birdCount: f.koCountThisLife,
        birdSpinBoost: 0,
        crouching: f.crouching,
        velY: f.vel.y,
        yawRate,
        chargeRatio,
        grabTension: f.grabTension,
      });

      if (f.fpsArms) {
        f.fpsArms.update(dt, {
          moveSpeed: horizSpeed,
          strafeSpeed,
          fwdSpeed,
          velY: f.vel.y,
          sprinting: f.sprinting,
          grabbing: f.grabbingTargetId !== null,
          grabTension: f.grabTension,
          grabPullX: f.grabPullX,
          grabPullY: f.grabPullY,
          chargeRatio,
          hasWeapon: f.weapon !== null,
          isMeleeWeapon: f.weapon?.category === 'melee',
        });
      }
    }

    this.updatePickups(dt);
    this.updateProjectiles(dt);
    this.updateParticles(dt);

    // Decay killfeed
    for (let i = this.killfeed.length - 1; i >= 0; i--) {
      this.killfeed[i].age += dt;
      if (this.killfeed[i].age > 6.5) this.killfeed.splice(i, 1);
    }

    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.05) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }
  }

  private updateKnockedOutFighter(f: FighterEntity, dt: number, gamepads: (Gamepad | null)[]): void {
    f.koTimer -= dt;
    f.koIdleTime += dt;

    // Gentle gravity/friction for ragdoll body
    this.integrateFighterPhysics(f, dt);
    f.vel.x *= 0.88;
    f.vel.z *= 0.88;
    f.rig.root.position.copy(f.pos);

    const isFalseHope = f.koCountThisLife >= 3;
    const urgency = isFalseHope ? 1.0 : Math.max(0, 1 - f.koTimer / 10);
    if (f.isHuman && f.localSlot === 0) {
      this.audio.tickBirdChirp(dt, urgency);
    }

    // Check gamepad face button mashing for human players
    if (f.isHuman) {
      const gp = gamepads[f.localSlot];
      if (gp) {
        for (let b = 0; b < 4; b++) {
          const pressed = Boolean(gp.buttons[b]?.pressed);
          if (pressed && !f.prevGpButtons[b]) {
            this.handleKnockoutMash(f);
          }
          f.prevGpButtons[b] = pressed;
        }
      }
    } else {
      // Bot mashing recovery based on difficulty
      const diff = getDifficultyDef(this.lobby.botDifficulty);
      f.aiMashAccum += dt * diff.mashRate;
      if (f.aiMashAccum >= 1) {
        f.aiMashAccum -= 1;
        this.handleKnockoutMash(f);
      }
    }

    f.rig.updateAnimation(dt, 0, {
      isRagdoll: true,
      isGrabbing: false,
      birdCount: f.koCountThisLife,
      birdSpinBoost: isFalseHope ? 1.2 + (10 - f.koTimer) * 0.25 : urgency * 0.5,
    });

    if (f.koTimer <= 0) {
      this.killFighter(f, null, 'Noqueo agotado');
    }
  }

  private updateHumanInput(f: FighterEntity, dt: number, gamepads: (Gamepad | null)[]): void {
    let moveForward = 0;
    let moveRight = 0;
    let wantJump = false;
    let wantSprint = false;
    let wantCrouch = false;

    const useKeyboard = this.lobby.mode !== 'local';
    if (useKeyboard && f.localSlot === 0) {
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveForward += 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveForward -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) moveRight += 1;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) moveRight -= 1;
      if (this.keys.has('Space')) wantJump = true;
      if (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight')) wantSprint = true;
      if (this.keys.has('ControlLeft') || this.keys.has('KeyC')) wantCrouch = true;

      if (this.mouseLeftDown && f.weapon?.category === 'ranged' && f.attackCooldown <= 0) {
        this.triggerPrimaryAttack(f);
      }
      if (f.chargingPunch) {
        f.chargeTime += dt;
      }
    }

    // Hardware Gamepad API (works in both single-player and exclusively in local split-screen!)
    const gp = gamepads[f.localSlot];
    if (gp) {
      const dead = 0.18;
      const lx = Math.abs(gp.axes[0] ?? 0) > dead ? gp.axes[0] : 0;
      const ly = Math.abs(gp.axes[1] ?? 0) > dead ? gp.axes[1] : 0;
      const rx = Math.abs(gp.axes[2] ?? 0) > dead ? gp.axes[2] : 0;
      const ry = Math.abs(gp.axes[3] ?? 0) > dead ? gp.axes[3] : 0;

      moveRight += lx;
      moveForward -= ly;
      if (rx !== 0 || ry !== 0) {
        this.applyLookDelta(f, rx * 42 * dt, ry * 36 * dt, this.settings.gamepadSensitivity * 0.065);
      }
      if (gp.buttons[0]?.pressed) wantJump = true; // A / Cross
      if (gp.buttons[10]?.pressed) wantSprint = true; // L3
      if (gp.buttons[1]?.pressed) wantCrouch = true; // B / Circle

      // Start button pauses
      const startBtn = Boolean(gp.buttons[9]?.pressed);
      if (startBtn && !f.prevGpButtons[9]) this.pauseGame();
      f.prevGpButtons[9] = startBtn;

      // Select / Back button (8) toggles mouse lock/unlock on PC
      const selectBtn = Boolean(gp.buttons[8]?.pressed);
      if (selectBtn && !f.prevGpButtons[8] && f.localSlot === 0 && this.lobby.mode !== 'local') {
        this.togglePointerLock();
      }
      f.prevGpButtons[8] = selectBtn;

      // Track A button edge so holding jump across death does not instantly auto-revive
      f.prevGpButtons[0] = Boolean(gp.buttons[0]?.pressed);

      // R2 trigger (7): Attack / Shoot
      const r2 = Boolean(gp.buttons[7]?.pressed);
      if (r2 && (!f.prevGpButtons[7] || f.weapon?.category === 'ranged')) {
        this.triggerPrimaryAttack(f);
      }
      f.prevGpButtons[7] = r2;

      // L2 trigger (6): Grab / Charged punch
      const l2 = Boolean(gp.buttons[6]?.pressed);
      if (l2 && !f.prevGpButtons[6]) this.triggerSecondaryAction(f);
      if (!l2 && f.prevGpButtons[6]) this.releaseSecondaryAction(f);
      if (l2 && f.chargingPunch) f.chargeTime += dt;
      f.prevGpButtons[6] = l2;

      // X (2): Pickup weapon; Y (3): Throw weapon
      const bx = Boolean(gp.buttons[2]?.pressed);
      if (bx && !f.prevGpButtons[2]) this.tryPickupWeapon(f);
      f.prevGpButtons[2] = bx;

      const by = Boolean(gp.buttons[3]?.pressed);
      if (by && !f.prevGpButtons[3]) this.tryThrowWeapon(f);
      f.prevGpButtons[3] = by;
    }

    f.crouching = wantCrouch;
    f.sprinting = wantSprint && !wantCrouch && moveForward > 0.2;

    const baseSpeed = f.crouching ? 4.4 : f.sprinting ? 10.6 : 7.4;
    const len = Math.hypot(moveForward, moveRight);
    if (len > 0.01) {
      const nf = moveForward / Math.max(1, len);
      const nr = moveRight / Math.max(1, len);
      const sin = Math.sin(f.yaw);
      const cos = Math.cos(f.yaw);
      const wishX = -sin * nf + cos * nr;
      const wishZ = -cos * nf - sin * nr;
      const accel = f.grounded ? 14 : 4.5;
      f.vel.x += (wishX * baseSpeed - f.vel.x) * Math.min(1, dt * accel);
      f.vel.z += (wishZ * baseSpeed - f.vel.z) * Math.min(1, dt * accel);

      if (this.lobby.mode === 'tutorial' && this.tutorialStep === 0) {
        this.tutorialMoveDist += baseSpeed * dt;
        if (this.tutorialMoveDist > 3.5) this.advanceTutorial(1);
      }
    } else if (f.grounded) {
      f.vel.x *= Math.max(0, 1 - dt * 10);
      f.vel.z *= Math.max(0, 1 - dt * 10);
    }

    if (wantJump && f.grounded) {
      f.vel.y = 9.4;
      f.grounded = false;
      this.audio.playJump();
      if (this.lobby.mode === 'tutorial' && this.tutorialStep === 1) {
        this.advanceTutorial(2);
      }
    }
    if (wantCrouch && this.lobby.mode === 'tutorial' && this.tutorialStep === 1) {
      this.advanceTutorial(2);
    }
  }

  private updateBotAI(f: FighterEntity, dt: number): void {
    if (this.lobby.mode === 'tutorial') {
      // Gentle training dummy in tutorial
      f.vel.x *= 0.85;
      f.vel.z *= 0.85;
      const p0 = this.getHumanPlayer(0);
      if (p0) {
        f.yaw = Math.atan2(-(p0.pos.x - f.pos.x), -(p0.pos.z - f.pos.z));
      }
      return;
    }

    const diff = getDifficultyDef(this.lobby.botDifficulty);
    f.aiDecisionTimer -= dt;
    if (f.aiDecisionTimer <= 0) {
      f.aiDecisionTimer = 0.55 + Math.random() * 0.55;
      f.aiStrafeDir = Math.random() > 0.5 ? 1 : -1;
      // Pick closest living enemy
      let closest: FighterEntity | null = null;
      let minD = Infinity;
      for (const other of this.fighters) {
        if (!this.isEnemy(f, other) || other.isDead) continue;
        const d = f.pos.distanceTo(other.pos);
        if (d < minD) {
          minD = d;
          closest = other;
        }
      }
      f.aiTargetId = closest?.id ?? null;
    }

    const target = this.fighters.find((x) => x.id === f.aiTargetId && !x.isDead);
    if (!target) return;

    // Seek nearby weapon if unarmed
    if (!f.weapon && this.pickups.length > 0) {
      const near = this.pickups.find((p) => !p.isThrownProjectile && p.pos.distanceTo(f.pos) < 8);
      if (near) {
        const dx = near.pos.x - f.pos.x;
        const dz = near.pos.z - f.pos.z;
        f.yaw = Math.atan2(-dx, -dz);
        const spd = 6.8 * diff.speedMult;
        f.vel.x += (-Math.sin(f.yaw) * spd - f.vel.x) * Math.min(1, dt * 8);
        f.vel.z += (-Math.cos(f.yaw) * spd - f.vel.z) * Math.min(1, dt * 8);
        if (near.pos.distanceTo(f.pos) < 2.3) this.tryPickupWeapon(f);
        return;
      }
    }

    const dx = target.pos.x - f.pos.x;
    const dz = target.pos.z - f.pos.z;
    const dist = Math.hypot(dx, dz);
    const desiredYaw = Math.atan2(-dx, -dz) + (Math.random() - 0.5) * diff.aimError;
    f.yaw += Math.atan2(Math.sin(desiredYaw - f.yaw), Math.cos(desiredYaw - f.yaw)) * Math.min(1, dt * 7);
    f.pitch = Math.max(-0.5, Math.min(0.5, (target.pos.y - f.pos.y) / Math.max(2, dist)));

    const preferredRange = f.weapon?.category === 'ranged' ? 10 : 2.1;
    const spd = 6.8 * diff.speedMult;
    let wishX = 0;
    let wishZ = 0;

    // Stay away from falling off outer edge
    if (Math.hypot(f.pos.x, f.pos.z) > 21) {
      wishX = -f.pos.x;
      wishZ = -f.pos.z;
    } else {
      const fwdX = -Math.sin(f.yaw);
      const fwdZ = -Math.cos(f.yaw);
      const rightX = Math.cos(f.yaw);
      const rightZ = -Math.sin(f.yaw);
      const moveFwd = dist > preferredRange ? 1 : dist < preferredRange * 0.6 ? -0.5 : 0.1;
      wishX = fwdX * moveFwd + rightX * f.aiStrafeDir * 0.45;
      wishZ = fwdZ * moveFwd + rightZ * f.aiStrafeDir * 0.45;
    }

    const wLen = Math.hypot(wishX, wishZ) || 1;
    f.vel.x += ((wishX / wLen) * spd - f.vel.x) * Math.min(1, dt * 8);
    f.vel.z += ((wishZ / wLen) * spd - f.vel.z) * Math.min(1, dt * 8);

    // Attack when in range
    const attackRange = f.weapon ? f.weapon.range * 0.85 : 2.5;
    if (dist <= attackRange && f.attackCooldown <= 0 && Math.random() < dt * 4.5 * diff.attackRate) {
      this.triggerPrimaryAttack(f);
    }
  }

  private integrateFighterPhysics(f: FighterEntity, dt: number): void {
    if (!this.arena || f.grabbedById) return;

    // Check low-gravity hazard zone
    let gravity = 24.0;
    for (const h of this.arena.hazards) {
      const horiz = Math.hypot(f.pos.x - h.x, f.pos.z - h.z);
      if (horiz <= h.radius && f.pos.y >= h.y - 0.5 && f.pos.y <= h.y + h.height) {
        if (h.type === 'low_gravity') {
          gravity = 10.5;
        } else if (h.type === 'trampoline' && f.vel.y < 12) {
          f.vel.y = h.boostY ?? 16.5;
          f.grounded = false;
          this.audio.playTrampoline();
        } else if (h.type === 'fan') {
          f.vel.y = Math.min(h.boostY ?? 14, f.vel.y + 38 * dt);
          f.grounded = false;
        } else if (h.type === 'laser_gate' && h.active && !f.isKnockedOut) {
          const push = new THREE.Vector3(f.pos.x - h.x, 4.5, f.pos.z - h.z).normalize().multiplyScalar(11);
          this.applyDamage(f, null, 22, 18, push);
        }
      }
    }

    f.vel.y -= gravity * dt;
    const prevY = f.pos.y;
    f.pos.x += f.vel.x * dt;
    f.pos.y += f.vel.y * dt;
    f.pos.z += f.vel.z * dt;

    f.grounded = false;
    const radius = 0.42;
    const height = f.crouching ? 1.25 : 1.7;

    for (const c of this.arena.colliders) {
      const overlapX = f.pos.x + radius > c.minX && f.pos.x - radius < c.maxX;
      const overlapZ = f.pos.z + radius > c.minZ && f.pos.z - radius < c.maxZ;
      if (!overlapX || !overlapZ) continue;

      // Landing on top of platform
      if (prevY >= c.maxY - 0.35 && f.pos.y <= c.maxY && f.vel.y <= 0) {
        f.pos.y = c.maxY;
        f.vel.y = 0;
        f.grounded = true;
        if (c.isMoving) {
          f.pos.x += (c.velX ?? 0) * dt;
          f.pos.z += (c.velZ ?? 0) * dt;
        }
      } else if (f.pos.y < c.maxY - 0.3 && f.pos.y + height > c.minY) {
        // Horizontal push-out from solid walls/blocks
        const penL = f.pos.x + radius - c.minX;
        const penR = c.maxX - (f.pos.x - radius);
        const penF = f.pos.z + radius - c.minZ;
        const penB = c.maxZ - (f.pos.z - radius);
        const minPen = Math.min(penL, penR, penF, penB);
        if (minPen === penL) f.pos.x -= penL;
        else if (minPen === penR) f.pos.x += penR;
        else if (minPen === penF) f.pos.z -= penF;
        else f.pos.z += penB;
      }
    }

    // Lava or out-of-bounds fall hazard (-1 life instantly!)
    if (this.arena.meta.lavaY !== undefined && f.pos.y <= this.arena.meta.lavaY + 0.15) {
      this.killFighter(f, null, 'Lava de goma');
    } else if (f.pos.y < this.arena.meta.fallY) {
      this.killFighter(f, null, 'Caída al vacío');
    }
  }

  private updatePickups(dt: number): void {
    if (!this.arena) return;
    const segDelta = new THREE.Vector3();
    const closestOnSeg = new THREE.Vector3();
    const prevPos = new THREE.Vector3();

    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const p = this.pickups[i];
      p.age += dt;

      if (p.isThrownProjectile) {
        prevPos.copy(p.pos);
        p.vel.y -= 13.5 * dt;
        p.pos.addScaledVector(p.vel, dt);
        p.mesh.position.copy(p.pos);
        p.mesh.rotation.x += dt * 16;
        p.mesh.rotation.z += dt * 11;

        segDelta.subVectors(p.pos, prevPos);
        const segLenSq = segDelta.lengthSq();
        let hitSomething = false;

        // 1. Swept segment-to-capsule check against enemy fighters (no tunneling!)
        for (const f of this.fighters) {
          if (f.id === p.thrownById || f.isDead) continue;
          // Find closest point along travel segment to fighter's torso/head vertical axis
          let t = 0;
          if (segLenSq > 1e-6) {
            const fx = f.pos.x - prevPos.x;
            const fz = f.pos.z - prevPos.z;
            const fy = f.pos.y + 1.05 - prevPos.y;
            t = Math.max(0, Math.min(1, (fx * segDelta.x + fy * segDelta.y + fz * segDelta.z) / segLenSq));
          }
          closestOnSeg.copy(prevPos).addScaledVector(segDelta, t);
          const capY = Math.max(f.pos.y + 0.22, Math.min(f.pos.y + 1.72, closestOnSeg.y));
          const dist = Math.hypot(closestOnSeg.x - f.pos.x, closestOnSeg.y - capY, closestOnSeg.z - f.pos.z);

          if (dist < 0.72) {
            const thrower = this.fighters.find((x) => x.id === p.thrownById) ?? null;
            const isHeadshot = closestOnSeg.y >= f.pos.y + 1.22;
            const hpDmg = isHeadshot ? 16 : 11;
            const stunDmg = isHeadshot ? 72 : 52;
            const kb = p.vel.clone().normalize().setY(0.35).normalize().multiplyScalar(isHeadshot ? 14.5 : 11.5);
            this.applyDamage(f, thrower, hpDmg, stunDmg, kb);
            this.audio.playWeaponSound(p.def.sound);
            this.spawnHitBurst(closestOnSeg, isHeadshot ? 0xff9f1c : 0xfacc15, isHeadshot ? 14 : 10);

            if (thrower) {
              thrower.hitMarkerAlpha = 1.0;
              if (thrower.isHuman) {
                this.hitstopTimer = Math.max(this.hitstopTimer, 0.045);
                this.audio.playHitConfirm(true);
              }
            }
            if (isHeadshot && thrower) {
              this.addKillfeed(`🎯 ${thrower.name} le dio en la cara a ${f.name} con ${p.def.name}!`, '#fde047');
            }

            // Elastic bounce-off after smacking rival
            p.isThrownProjectile = false;
            p.vel.set(-p.vel.x * 0.2 + (Math.random() - 0.5) * 4, 4.8, -p.vel.z * 0.2 + (Math.random() - 0.5) * 4);
            hitSomething = true;
            break;
          }
        }

        // 2. Swept check against destructible crates
        if (!hitSomething) {
          for (const cr of this.arena.crates) {
            if (!cr.alive) continue;
            const cPos = new THREE.Vector3(cr.x, cr.y + 0.6, cr.z);
            let t = 0;
            if (segLenSq > 1e-6) {
              t = Math.max(0, Math.min(1, cPos.clone().sub(prevPos).dot(segDelta) / segLenSq));
            }
            closestOnSeg.copy(prevPos).addScaledVector(segDelta, t);
            if (closestOnSeg.distanceTo(cPos) < 0.92) {
              this.damageCrate(cr, 48);
              this.audio.playWeaponSound(p.def.sound);
              const thrower = this.fighters.find((x) => x.id === p.thrownById) ?? null;
              if (thrower) thrower.hitMarkerAlpha = 1.0;
              p.isThrownProjectile = false;
              p.vel.set((Math.random() - 0.5) * 4, 4.5, (Math.random() - 0.5) * 4);
              hitSomething = true;
              break;
            }
          }
        }

        // 3. Elastic bounce off arena floors and walls so thrown weapons don't phase through geometry
        if (!hitSomething) {
          for (const c of this.arena.colliders) {
            const insideX = p.pos.x + 0.22 > c.minX && p.pos.x - 0.22 < c.maxX;
            const insideZ = p.pos.z + 0.22 > c.minZ && p.pos.z - 0.22 < c.maxZ;
            const insideY = p.pos.y + 0.22 > c.minY && p.pos.y - 0.22 < c.maxY;
            if (!insideX || !insideZ || !insideY) continue;

            if (prevPos.y >= c.maxY - 0.1 && p.vel.y <= 0) {
              p.pos.y = c.maxY + 0.25;
              p.vel.y = Math.abs(p.vel.y) * 0.42;
              p.vel.x *= 0.62;
              p.vel.z *= 0.62;
            } else {
              p.pos.copy(prevPos);
              p.vel.x *= -0.45;
              p.vel.z *= -0.45;
              p.vel.y = Math.max(2.5, p.vel.y * 0.5);
            }
            p.bounces += 1;
            this.spawnHitBurst(p.pos, 0xe2e8f0, 4);
            if (p.bounces >= 1 || p.vel.length() < 6) {
              p.isThrownProjectile = false;
            }
            break;
          }
        }
      } else {
        // Bobbing & spinning weapon pickup on ground
        if (p.vel.lengthSq() > 0.05) {
          p.vel.y -= 20 * dt;
          p.pos.addScaledVector(p.vel, dt);
          for (const c of this.arena.colliders) {
            if (p.pos.x >= c.minX && p.pos.x <= c.maxX && p.pos.z >= c.minZ && p.pos.z <= c.maxZ) {
              if (p.pos.y <= c.maxY + 0.55 && p.pos.y >= c.minY) {
                p.pos.y = c.maxY + 0.55;
                p.vel.set(0, 0, 0);
              }
            }
          }
        }
        p.mesh.position.set(p.pos.x, p.pos.y + Math.sin(this.elapsed * 3 + p.id) * 0.12, p.pos.z);
        p.mesh.rotation.y += dt * 1.8;
      }

      if (p.pos.y < -14 || p.age > 45) {
        this.removePickup(p);
      }
    }
  }

  private updateProjectiles(dt: number): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.age += dt;
      if (pr.weapon.splashRadius) pr.vel.y -= 14 * dt;
      pr.pos.addScaledVector(pr.vel, dt);
      pr.mesh.position.copy(pr.pos);

      let hit = false;
      const attacker = this.fighters.find((x) => x.id === pr.ownerId) ?? null;

      // Hit crates
      if (this.arena) {
        for (const cr of this.arena.crates) {
          if (!cr.alive) continue;
          if (pr.pos.distanceTo(new THREE.Vector3(cr.x, cr.y + 0.6, cr.z)) < 0.85) {
            this.damageCrate(cr, pr.weapon.healthDamage);
            hit = true;
            break;
          }
        }
      }

      // Hit fighters
      if (!hit) {
        for (const f of this.fighters) {
          if (f.id === pr.ownerId || f.isDead) continue;
          const center = f.pos.clone().add(new THREE.Vector3(0, 1.0, 0));
          if (pr.pos.distanceTo(center) < 0.78) {
            const kb = pr.vel.clone().normalize().multiplyScalar(pr.weapon.knockback);
            this.applyDamage(f, attacker, pr.weapon.healthDamage, pr.weapon.stunDamage, kb);
            this.spawnHitBurst(pr.pos, pr.weapon.accentColor, 6);
            hit = true;
            break;
          }
        }
      }

      // Splash damage on expiry or hit
      if ((hit || pr.age >= pr.maxAge) && pr.weapon.splashRadius) {
        this.spawnHitBurst(pr.pos, 0xff7b00, 14);
        for (const f of this.fighters) {
          if (f.isDead) continue;
          const d = f.pos.distanceTo(pr.pos);
          if (d < pr.weapon.splashRadius) {
            const falloff = 1 - d / pr.weapon.splashRadius;
            const kb = f.pos.clone().sub(pr.pos).normalize().multiplyScalar(pr.weapon.knockback * falloff);
            kb.y = 6 * falloff;
            this.applyDamage(f, attacker, pr.weapon.healthDamage * falloff, pr.weapon.stunDamage * falloff, kb);
          }
        }
      }

      if (hit || pr.age >= pr.maxAge) {
        this.worldGroup.remove(pr.mesh);
        this.projectiles.splice(i, 1);
      }
    }
  }

  private updateParticles(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.age += dt;
      pt.vel.y -= pt.gravity * dt;
      pt.mesh.position.addScaledVector(pt.vel, dt);
      const s = Math.max(0.01, 1 - pt.age / pt.maxAge);
      pt.mesh.scale.setScalar(s);
      if (pt.age >= pt.maxAge) {
        this.worldGroup.remove(pt.mesh);
        this.particles.splice(i, 1);
      }
    }
  }

  public render(): void {
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);

    if (this.lobbyPreviewGroup.visible) {
      this.renderer.setScissorTest(false);
      this.renderer.setViewport(0, 0, w, h);
      const wide = w > 760;
      const aspect = w / h;
      const dist = 4.3;
      const halfW = dist * Math.tan(THREE.MathUtils.degToRad(this.mainCamera.fov / 2)) * aspect;
      this.lobbyPreviewGroup.position.set(wide ? -halfW * 0.48 : 0, wide ? -0.15 : 0.2, 0);
      this.mainCamera.position.set(0, 1.15, dist);
      this.mainCamera.lookAt(0, 0.85, 0);
      this.renderer.render(this.scene, this.mainCamera);
      return;
    }

    if (this.podiumGroup.visible) {
      this.renderer.setScissorTest(false);
      this.renderer.setViewport(0, 0, w, h);
      this.mainCamera.position.set(Math.sin(this.elapsed * 0.35) * 2.2, 3.2, 7.6);
      this.mainCamera.lookAt(0, 1.8, 0);
      this.renderer.render(this.scene, this.mainCamera);
      return;
    }

    if (this.titleGroup.visible || !this.worldGroup.visible) {
      this.renderer.setScissorTest(false);
      this.renderer.setViewport(0, 0, w, h);
      this.renderer.render(this.scene, this.mainCamera);
      return;
    }

    // Playing or Paused: support 1-player full screen OR 2-4 player split-screen!
    const humans = this.fighters.filter((f) => f.isHuman && f.camera);
    if (humans.length <= 1) {
      this.renderer.setScissorTest(false);
      this.renderer.setViewport(0, 0, w, h);
      const p0 = humans[0];
      if (p0 && p0.camera) {
        const showThird = p0.isKnockedOut || p0.isDead;
        p0.rig.root.visible = showThird;
        if (p0.fpsArms) p0.fpsArms.root.visible = !showThird;
        this.positionPlayerCamera(p0, w / h);
        this.renderer.render(this.scene, p0.camera);
      } else {
        this.renderer.render(this.scene, this.mainCamera);
      }
      return;
    }

    // Split-screen rendering (2, 3, or 4 players)
    // Per-camera visibility ensures every player sees their OWN 1st-person arms
    // and sees the FULL 3D gummy body (not floating arms!) of all other players.
    this.renderer.setScissorTest(true);
    const cols = 2;
    const rows = humans.length > 2 ? 2 : 1;
    const cellW = Math.floor(w / cols);
    const cellH = Math.floor(h / rows);

    humans.forEach((p, idx) => {
      if (!p.camera) return;
      for (const other of humans) {
        const isSelf = other === p;
        const showThird = other.isKnockedOut || other.isDead;
        other.rig.root.visible = isSelf ? showThird : true;
        if (other.fpsArms) {
          other.fpsArms.root.visible = isSelf ? !showThird : false;
        }
      }
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const x = col * cellW;
      const y = (rows - 1 - row) * cellH;
      this.renderer.setViewport(x, y, cellW, cellH);
      this.renderer.setScissor(x, y, cellW, cellH);
      this.positionPlayerCamera(p, cellW / Math.max(1, cellH));
      this.renderer.render(this.scene, p.camera);
    });
    this.renderer.setScissorTest(false);
  }

  private positionPlayerCamera(f: FighterEntity, aspect: number): void {
    if (!f.camera) return;
    f.camera.aspect = aspect;
    f.camera.updateProjectionMatrix();

    if (f.isDead || f.isKnockedOut) {
      // 3rd-person camera focusing on ragdoll body!
      if (f.fpsArms) f.fpsArms.root.visible = false;
      const focus = f.isDead ? f.deathPos : f.pos;
      const orbitA = f.isDead && f.lives <= 0 ? 0.6 : this.elapsed * 0.65;
      f.camera.position.set(
        focus.x + Math.sin(orbitA) * 4.4,
        focus.y + 2.6,
        focus.z + Math.cos(orbitA) * 4.4
      );
      f.camera.lookAt(focus.x, focus.y + 0.5, focus.z);
    } else {
      // 1st-person camera with elastic arms always visible!
      if (f.fpsArms) f.fpsArms.root.visible = true;
      const eyeH = f.crouching ? 1.05 : 1.48;
      const shakeAmp = f.camShake * 0.045;
      const sx = shakeAmp > 0.0005 ? Math.sin(this.elapsed * 75) * shakeAmp : 0;
      const sy = shakeAmp > 0.0005 ? Math.cos(this.elapsed * 63) * shakeAmp : 0;
      f.camera.position.set(f.pos.x + sx, f.pos.y + eyeH + sy, f.pos.z);
      f.camera.rotation.order = 'YXZ';
      f.camera.rotation.y = f.yaw;
      f.camera.rotation.x = Math.max(-1.3, Math.min(1.3, f.pitch + f.camPunchPitch));
      f.camera.rotation.z = f.camPunchRoll;
    }
  }

  public buildScoreboard(): FighterStats[] {
    return this.fighters
      .map((f) => ({
        id: f.id,
        name: f.name,
        isHuman: f.isHuman,
        localSlot: f.localSlot,
        team: f.team,
        colorId: f.colorId,
        suitId: f.suitId,
        eliminations: f.eliminations,
        knockoutsCaused: f.knockoutsCaused,
        timesKnockedOut: f.timesKnockedOut,
        livesRemaining: f.lives,
      }))
      .sort((a, b) => b.livesRemaining - a.livesRemaining || b.eliminations - a.eliminations);
  }

  public getHudSnapshot(): HudSnapshot {
    const p0 = this.getHumanPlayer(0);
    let pickupPrompt: string | null = null;
    let targetingEnemy = false;
    let grabbingName: string | null = null;

    if (p0 && !p0.isDead && !p0.isKnockedOut) {
      for (const pk of this.pickups) {
        if (!pk.isThrownProjectile && pk.pos.distanceTo(p0.pos) < 3.2) {
          pickupPrompt = `[E] Recoger ${pk.def.name}`;
          break;
        }
      }
      targetingEnemy = this.findTargetInFront(p0, p0.weapon?.range ?? 18, 0.94, true) !== null;
      if (p0.grabbingTargetId) {
        grabbingName = this.fighters.find((x) => x.id === p0.grabbingTargetId)?.name ?? null;
      }
    }

    const koShowHelp = Boolean(
      p0?.isKnockedOut &&
        (this.lobby.mode === 'tutorial' || this.lobby.mode === 'practice' || (p0?.koIdleTime ?? 0) >= 2.0)
    );

    return {
      health: Math.ceil(p0?.health ?? 0),
      maxHealth: p0?.maxHealth ?? 100,
      stun: Math.ceil(p0?.stun ?? 0),
      maxStun: p0?.maxStun ?? 100,
      lives: p0?.lives ?? 0,
      weaponName: p0?.weapon ? p0.weapon.name : 'Puños Elásticos',
      weaponCategory: p0?.weapon ? p0.weapon.category : 'unarmed',
      ammo: p0?.ammo ?? 0,
      maxAmmo: p0?.weapon?.ammo ?? 0,
      targetingEnemy,
      hitMarkerAlpha: p0?.hitMarkerAlpha ?? 0,
      chargeRatio: p0?.chargingPunch ? Math.min(1, p0.chargeTime / 0.55) : 0,
      grabTension: p0?.grabTension ?? 0,
      pickupPrompt,
      grabbingName,
      damageIndicatorAngle: p0?.damageIndicatorAngle ?? null,
      damageIndicatorAlpha: p0?.damageIndicatorAlpha ?? 0,
      isKnockedOut: Boolean(p0?.isKnockedOut),
      koTimer: Math.max(0, p0?.koTimer ?? 0),
      koReviveProgress: p0?.koReviveProgress ?? 0,
      koBirds: p0?.koCountThisLife ?? 0,
      koShowHelp,
      koFalseHopeShake: (p0?.koFalseHopeShake ?? 0) > 0,
      isDead: Boolean(p0?.isDead),
      canRevive: Boolean(p0?.isDead && (p0?.lives ?? 0) > 0 && this.lobby.rules.respawnMode === 'manual'),
      autoRespawnTimer: Math.max(0, p0?.autoRespawnTimer ?? 0),
      timerSeconds: this.matchTimeRemaining,
      suddenDeath: this.suddenDeath,
      killfeed: [...this.killfeed],
      scoreboard: this.buildScoreboard(),
      tutorialStep: this.tutorialStep,
      tutorialText: TUTORIAL_STEPS[Math.min(this.tutorialStep, TUTORIAL_STEPS.length - 1)],
      tutorialDone: this.tutorialDone,
      pointerLocked: this.pointerLocked,
      localSplitCount: this.lobby.mode === 'local' ? this.fighters.filter((f) => f.isHuman).length : 1,
    };
  }

  private emitHud(): void {
    this.onHudUpdate?.(this.getHudSnapshot());
  }

  public getDebugState() {
    const p0 = this.getHumanPlayer(0);
    const mappedScreen: 'title' | 'playing' | 'gameover' =
      this.screen === 'results' ? 'gameover' : this.screen === 'playing' || this.screen === 'paused' ? 'playing' : 'title';
    return {
      screen: mappedScreen,
      uiScreen: this.screen,
      score: p0?.eliminations ?? 0,
      lives: p0?.lives ?? this.lobby.rules.lives,
      arena: this.lobby.arena,
      mode: this.lobby.mode,
      player: {
        x: Math.round((p0?.pos.x ?? 0) * 100) / 100,
        y: Math.round((p0?.pos.y ?? 0) * 100) / 100,
        z: Math.round((p0?.pos.z ?? 0) * 100) / 100,
        hp: Math.round(p0?.health ?? 100),
        stun: Math.round(p0?.stun ?? 0),
        ko: Boolean(p0?.isKnockedOut),
        dead: Boolean(p0?.isDead),
      },
      matchTimeRemaining: Math.round(this.matchTimeRemaining),
    };
  }
}

export { ARENAS, BOT_DIFFICULTIES, PLAYER_COLORS, PLAYER_SUITS, getColorDef };
