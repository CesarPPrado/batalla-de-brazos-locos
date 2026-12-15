import { LobbyConfig, Settings } from './types';

const memoryFallback = new Map<string, unknown>();

export const DEFAULT_SETTINGS: Settings = {
  mouseSensitivity: 1.0,
  gamepadSensitivity: 1.0,
  invertY: false,
  masterVolume: 0.85,
  musicVolume: 0.55,
  sfxVolume: 0.9,
  graphicsQuality: 'medium',
  permissionsAccepted: false,
};

export const DEFAULT_LOBBY: LobbyConfig = {
  mode: 'ffa',
  arena: 'space',
  playerColor: 'red',
  playerSuit: 'base',
  teamSize: 3,
  teamColors: { team1: 'blue', team2: 'orange' },
  botDifficulty: 'soldado',
  localPlayerCount: 2,
  rules: {
    firearmsEnabled: true,
    meleeEnabled: true,
    damageLevel: 'medium',
    lives: 3,
    instantDeath: false,
    respawnMode: 'manual',
    matchTimeSeconds: 300,
  },
};

const STORAGE_KEY = 'ecab_prefs_v1';

export async function loadPreferences(): Promise<{ settings: Settings; lobby: LobbyConfig }> {
  let raw: Record<string, unknown> | null = null;
  try {
    if (window.pillowfort?.storage) {
      raw = await Promise.race([
        window.pillowfort.storage.get<Record<string, unknown>>(STORAGE_KEY, undefined),
        new Promise<null>((resolve) => setTimeout(() => resolve(null), 600)),
      ]);
    } else {
      const str = window.localStorage.getItem(STORAGE_KEY);
      raw = str ? JSON.parse(str) : null;
    }
  } catch {
    raw = (memoryFallback.get(STORAGE_KEY) as Record<string, unknown>) ?? null;
  }

  const savedSettings = (raw?.settings as Partial<Settings>) ?? {};
  const savedLobby = (raw?.lobby as Partial<LobbyConfig>) ?? {};
  const savedRules = (savedLobby.rules as Partial<LobbyConfig['rules']>) ?? {};

  return {
    settings: {
      ...DEFAULT_SETTINGS,
      ...savedSettings,
      mouseSensitivity: Number.isFinite(savedSettings.mouseSensitivity)
        ? Math.min(3, Math.max(0.2, savedSettings.mouseSensitivity!))
        : DEFAULT_SETTINGS.mouseSensitivity,
      gamepadSensitivity: Number.isFinite(savedSettings.gamepadSensitivity)
        ? Math.min(3, Math.max(0.2, savedSettings.gamepadSensitivity!))
        : DEFAULT_SETTINGS.gamepadSensitivity,
      masterVolume: Number.isFinite(savedSettings.masterVolume)
        ? Math.min(1, Math.max(0, savedSettings.masterVolume!))
        : DEFAULT_SETTINGS.masterVolume,
      musicVolume: Number.isFinite(savedSettings.musicVolume)
        ? Math.min(1, Math.max(0, savedSettings.musicVolume!))
        : DEFAULT_SETTINGS.musicVolume,
      sfxVolume: Number.isFinite(savedSettings.sfxVolume)
        ? Math.min(1, Math.max(0, savedSettings.sfxVolume!))
        : DEFAULT_SETTINGS.sfxVolume,
    },
    lobby: {
      ...DEFAULT_LOBBY,
      ...savedLobby,
      teamColors: {
        ...DEFAULT_LOBBY.teamColors,
        ...(savedLobby.teamColors ?? {}),
      },
      rules: {
        ...DEFAULT_LOBBY.rules,
        ...savedRules,
        lives: Number.isFinite(savedRules.lives)
          ? Math.min(99, Math.max(1, Math.round(savedRules.lives!)))
          : DEFAULT_LOBBY.rules.lives,
      },
    },
  };
}

export function savePreferences(settings: Settings, lobby: LobbyConfig): void {
  const payload = { settings, lobby };
  memoryFallback.set(STORAGE_KEY, payload);
  try {
    if (window.pillowfort?.storage) {
      void window.pillowfort.storage.set(STORAGE_KEY, payload);
    } else {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    }
  } catch {
    // Sandboxed iframe without pillowfort storage: memory fallback already updated
  }
}

export function setTouchGamepadActive(
  active: boolean,
  onLook?: (dx: number, dy: number) => void
): void {
  if (!active) {
    window.pillowfort?.gamepad?.setControls(null);
    return;
  }
  window.pillowfort?.gamepad?.setControls({
    dpad: 'wasd',
    a: { label: 'Golpe', key: 'J' },
    b: { label: 'Salto', key: 'Space' },
    x: { label: 'Agarre', key: 'K' },
    y: { label: 'Arma', key: 'E' },
    look: onLook,
  });
}
