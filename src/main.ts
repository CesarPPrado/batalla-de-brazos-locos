import * as THREE from 'three';
import { AudioManager } from './audio';
import { GameEngine } from './engine';
import { DEFAULT_LOBBY, DEFAULT_SETTINGS, loadPreferences } from './platform';
import { GameUI } from './ui';
import { ArenaId, GameMode } from './types';

async function bootstrap(): Promise<void> {
  const canvas = document.getElementById('game-canvas') as HTMLCanvasElement | null;
  const uiRoot = document.getElementById('ui-root');
  if (!canvas || !uiRoot) return;

  const settings = { ...DEFAULT_SETTINGS };
  const lobby = {
    ...DEFAULT_LOBBY,
    teamColors: { ...DEFAULT_LOBBY.teamColors },
    rules: { ...DEFAULT_LOBBY.rules },
  };

  const audio = new AudioManager(settings);
  const engine = new GameEngine(canvas, settings, lobby, audio);
  const ui = new GameUI(uiRoot, engine);

  void loadPreferences().then((prefs) => {
    Object.assign(engine.settings, prefs.settings);
    Object.assign(engine.lobby, prefs.lobby);
    Object.assign(engine.lobby.teamColors, prefs.lobby.teamColors);
    Object.assign(engine.lobby.rules, prefs.lobby.rules);
    audio.updateSettings(engine.settings);
    engine.applyGraphicsQuality();
    engine.refreshLobbyPreview();
    if (engine.screen === 'title' || engine.screen === 'lobby' || engine.screen === 'settings') {
      ui.renderScreen(engine.screen);
    }
  });

  // Unlock WebAudio on first user gesture
  const unlockOnce = () => {
    audio.unlock();
    window.removeEventListener('pointerdown', unlockOnce);
    window.removeEventListener('keydown', unlockOnce);
  };
  window.addEventListener('pointerdown', unlockOnce);
  window.addEventListener('keydown', unlockOnce);

  // Resize & WebGL context loss safety
  window.addEventListener('resize', () => engine.resize());
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
  });

  await engine.init();

  // Register deterministic window.game handle for testing and inspection
  window.game = {
    get state() {
      return engine.getDebugState();
    },
    sim(seconds: number) {
      const steps = Math.max(1, Math.round(seconds * 60));
      for (let i = 0; i < steps; i++) {
        engine.step(1 / 60);
      }
      engine.render();
    },
    pause() {
      engine.pauseGame();
    },
    resume() {
      engine.resumeGame();
    },
    startQuickMatch(mode?: GameMode, arena?: ArenaId) {
      engine.startMatch(mode ?? 'ffa', arena ?? 'space');
    },
    triggerKnockoutTest() {
      engine.triggerKnockoutTest();
    },
  };

  // Main animation loop using THREE.Timer
  const timer = new THREE.Timer();
  const loop = (time: number) => {
    requestAnimationFrame(loop);
    timer.update(time);
    const dt = Math.min(0.05, timer.getDelta());
    engine.step(dt);
    ui.updateGamepadNav(dt);
    engine.render();
  };
  requestAnimationFrame(loop);
}

void bootstrap();
