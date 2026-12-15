export type ScreenState =
  | 'title'
  | 'lobby'
  | 'team_select'
  | 'settings'
  | 'controls'
  | 'playing'
  | 'paused'
  | 'results';

export type LobbyTab = 'mode' | 'arena' | 'rules' | 'character';

export interface TeamCaptainSlot {
  team: 1 | 2;
  label: string;
  isHuman: boolean;
  color: PlayerColorId | null;
  confirmed: boolean;
}

export interface TeamDraftState {
  active: boolean;
  timeRemaining: number;
  maxTime: number;
  captains: TeamCaptainSlot[];
}

export type GameMode = 'ffa' | 'teams' | 'practice' | 'local' | 'tutorial';

export type BotDifficulty =
  | 'recluta'
  | 'soldado'
  | 'sargento'
  | 'teniente'
  | 'capitan';

export type ArenaId = 'space' | 'dojo' | 'blocks' | 'volcano';

export type SuitId =
  | 'base'
  | 'frog'
  | 'shark'
  | 'panda'
  | 'astronaut'
  | 'robot';

export type PlayerColorId =
  | 'red'
  | 'yellow'
  | 'green'
  | 'blue'
  | 'purple'
  | 'orange';

export type DamageLevel = 'low' | 'medium' | 'high';
export type RespawnMode = 'manual' | 'auto';
export type GraphicsQuality = 'low' | 'medium' | 'high';
export type MatchTimeOption = 60 | 300 | 600 | 900 | 1200 | 0;

export interface CombatRules {
  firearmsEnabled: boolean;
  meleeEnabled: boolean;
  damageLevel: DamageLevel;
  lives: number;
  instantDeath: boolean;
  respawnMode: RespawnMode;
  matchTimeSeconds: MatchTimeOption;
}

export interface Settings {
  mouseSensitivity: number;
  gamepadSensitivity: number;
  invertY: boolean;
  masterVolume: number;
  musicVolume: number;
  sfxVolume: number;
  graphicsQuality: GraphicsQuality;
  permissionsAccepted: boolean;
}

export interface LobbyConfig {
  mode: GameMode;
  arena: ArenaId;
  playerColor: PlayerColorId;
  playerSuit: SuitId;
  teamSize: number; // 1..5 for teams mode
  teamColors: { team1: PlayerColorId; team2: PlayerColorId };
  botDifficulty: BotDifficulty;
  localPlayerCount: number; // 2..4
  rules: CombatRules;
}

export type WeaponCategory = 'melee' | 'ranged';

export type WeaponSoundType =
  | 'pan'
  | 'squeak'
  | 'wood'
  | 'metal'
  | 'slap'
  | 'guitar'
  | 'spring'
  | 'pistol'
  | 'revolver'
  | 'shotgun'
  | 'smg'
  | 'rifle'
  | 'sniper'
  | 'suction'
  | 'tennis'
  | 'flare'
  | 'minigun'
  | 'foam_grenade'
  | 'laser'
  | 'confetti';

export interface WeaponDef {
  id: string;
  name: string;
  category: WeaponCategory;
  healthDamage: number;
  stunDamage: number;
  knockback: number;
  range: number;
  cooldown: number;
  ammo: number; // 0 for infinite melee
  pellets?: number;
  spread?: number;
  projectileSpeed?: number;
  splashRadius?: number;
  color: number;
  accentColor: number;
  sound: WeaponSoundType;
  shape:
    | 'pan'
    | 'bat'
    | 'foam_bat'
    | 'sword'
    | 'katana'
    | 'hammer'
    | 'mallet'
    | 'fish'
    | 'guitar'
    | 'pipe'
    | 'wrench'
    | 'golf'
    | 'stop_sign'
    | 'baguette'
    | 'spring_glove'
    | 'pistol'
    | 'revolver'
    | 'dual_pistols'
    | 'sawed_off'
    | 'shotgun'
    | 'smg'
    | 'rifle'
    | 'sniper'
    | 'crossbow'
    | 'tennis_cannon'
    | 'flare_gun'
    | 'minigun'
    | 'grenade_launcher'
    | 'laser_pistol'
    | 'confetti_cannon';
}

export interface FighterStats {
  id: string;
  name: string;
  isHuman: boolean;
  localSlot: number; // 0..3 for human, -1 for bot
  team: number; // 0 = FFA, 1 = Team A, 2 = Team B
  colorId: PlayerColorId;
  suitId: SuitId;
  eliminations: number;
  knockoutsCaused: number;
  timesKnockedOut: number;
  livesRemaining: number;
}

export interface KillfeedEntry {
  id: number;
  text: string;
  color: string;
  age: number;
}

export interface HudSnapshot {
  health: number;
  maxHealth: number;
  stun: number;
  maxStun: number;
  lives: number;
  weaponName: string;
  weaponCategory: 'unarmed' | WeaponCategory;
  ammo: number;
  maxAmmo: number;
  targetingEnemy: boolean;
  hitMarkerAlpha: number;
  chargeRatio: number;
  grabTension: number;
  pickupPrompt: string | null;
  grabbingName: string | null;
  damageIndicatorAngle: number | null;
  damageIndicatorAlpha: number;
  isKnockedOut: boolean;
  koTimer: number;
  koReviveProgress: number; // 0..100
  koBirds: number; // 0..3
  koShowHelp: boolean;
  koFalseHopeShake: boolean;
  isDead: boolean;
  canRevive: boolean;
  autoRespawnTimer: number;
  timerSeconds: number;
  suddenDeath: boolean;
  killfeed: KillfeedEntry[];
  scoreboard: FighterStats[];
  tutorialStep: number;
  tutorialText: string;
  tutorialDone: boolean;
  pointerLocked: boolean;
  localSplitCount: number;
}

export interface GameHandle {
  state: {
    screen: 'title' | 'playing' | 'gameover';
    uiScreen: ScreenState;
    score: number;
    lives: number;
    arena: ArenaId;
    mode: GameMode;
    player: { x: number; y: number; z: number; hp: number; stun: number; ko: boolean; dead: boolean };
    matchTimeRemaining: number;
    [key: string]: unknown;
  };
  sim(seconds: number): void;
  pause(): void;
  resume(): void;
  startQuickMatch(mode?: GameMode, arena?: ArenaId): void;
  triggerKnockoutTest(): void;
}

declare global {
  interface Window {
    game?: GameHandle;
    pillowfort?: {
      storage?: {
        get<T = unknown>(key: string, defaultValue?: T): Promise<T | null>;
        set<T>(key: string, value: T): Promise<T>;
        delete(key: string): Promise<void>;
        onAutoSave?: (cb: (reason: string) => unknown, opts?: { intervalMs?: number; key?: string }) => () => void;
      };
      gamepad?: {
        setControls(controls: Record<string, unknown> | null): void;
      };
    };
  }
}
