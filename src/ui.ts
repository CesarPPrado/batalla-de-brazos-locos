import { ARENAS } from './arenas';
import { BOT_DIFFICULTIES, getColorDef, PLAYER_COLORS, PLAYER_SUITS } from './data/cosmetics';
import { GameEngine } from './engine';
import { savePreferences, setTouchGamepadActive } from './platform';
import { HudSnapshot, MatchTimeOption, ScreenState } from './types';

function formatTimer(seconds: number, unlimited: boolean): string {
  if (unlimited) return '∞';
  const s = Math.max(0, Math.ceil(seconds));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export class GameUI {
  private root: HTMLElement;
  private engine: GameEngine;
  private hudContainer: HTMLElement | null = null;
  private draggingPreview = false;
  private lastDragX = 0;
  private showActiveRulesModal = false;

  constructor(root: HTMLElement, engine: GameEngine) {
    this.root = root;
    this.engine = engine;
    this.engine.onScreenChange = (s) => this.renderScreen(s);
    this.engine.onHudUpdate = (snap) => this.updateHud(snap);
  }

  private clickSfx(): void {
    this.engine.audio.unlock();
    this.engine.audio.playClick();
  }

  private getConnectedGamepadCount(): number {
    const gps = navigator.getGamepads ? navigator.getGamepads() : [];
    let c = 0;
    for (const g of gps) if (g) c++;
    return c;
  }

  public renderScreen(screen: ScreenState): void {
    this.showActiveRulesModal = false;
    setTouchGamepadActive(
      screen === 'playing' && this.engine.lobby.mode !== 'local',
      (dx, dy) => this.engine.handleTouchLook(dx, dy)
    );

    this.root.innerHTML = '';
    this.hudContainer = null;

    switch (screen) {
      case 'title':
        this.renderTitle();
        break;
      case 'lobby':
        this.renderLobby();
        break;
      case 'settings':
        this.renderSettings();
        break;
      case 'controls':
        this.renderControls();
        break;
      case 'playing':
        this.renderPlayingHud();
        this.updateHud(this.engine.getHudSnapshot());
        break;
      case 'paused':
        this.renderPauseMenu();
        break;
      case 'results':
        this.renderResults();
        break;
    }
  }

  private renderTitle(): void {
    const el = document.createElement('div');
    el.className = 'title-screen';
    el.innerHTML = `
      <div class="logo-wrap">
        <div class="logo-badge">¡COMBATE RAGDOLL 3D!</div>
        <h1 class="logo-title">EPIC CRAZY<br/>ARMS BATTLES</h1>
        <p class="logo-sub">¡Brazos locos, armas absurdas y noqueos épicos!</p>
      </div>
      <div class="title-menu interactive">
        <button class="arc-btn primary" data-act="play">Jugar / Crear Partida</button>
        <div class="title-menu-row">
          <button class="arc-btn blue" data-act="practice">Modo Práctica</button>
          <button class="arc-btn purple" data-act="tutorial">Tutorial</button>
        </div>
        <div class="title-menu-row">
          <button class="arc-btn yellow sm" data-act="settings">Configuración General</button>
          <button class="arc-btn sm" data-act="controls">Controles</button>
        </div>
      </div>
    `;
    el.querySelector('[data-act="play"]')?.addEventListener('click', () => {
      this.clickSfx();
      this.engine.setScreen('lobby');
    });
    el.querySelector('[data-act="practice"]')?.addEventListener('click', () => {
      this.clickSfx();
      this.engine.lobby.mode = 'practice';
      this.engine.setScreen('lobby');
    });
    el.querySelector('[data-act="tutorial"]')?.addEventListener('click', () => {
      this.clickSfx();
      this.engine.startMatch('tutorial', 'dojo');
    });
    el.querySelector('[data-act="settings"]')?.addEventListener('click', () => {
      this.clickSfx();
      this.engine.setScreen('settings');
    });
    el.querySelector('[data-act="controls"]')?.addEventListener('click', () => {
      this.clickSfx();
      this.engine.setScreen('controls');
    });
    this.root.appendChild(el);
  }

  private renderLobby(): void {
    const l = this.engine.lobby;
    const r = l.rules;
    const gpCount = this.getConnectedGamepadCount();

    const el = document.createElement('div');
    el.className = 'lobby-screen';
    el.innerHTML = `
      <div class="lobby-top">
        <button class="arc-btn red sm" data-act="back">← Volver</button>
        <div class="hud-pill" style="font-size:1.25rem;color:var(--c-yellow)">SALA DE PREPARACIÓN</div>
        <button class="arc-btn yellow sm" data-act="settings">Ajustes</button>
      </div>

      <div class="lobby-preview-zone" id="preview-drag">
        <div class="lobby-drag-hint">↔ Arrastra para rotar tu personaje</div>
        <div style="display:flex;flex-direction:column;gap:8px;">
          <div>
            <div class="sec-title">Color Gomoso</div>
            <div class="swatch-row">
              ${PLAYER_COLORS.map(
                (c) =>
                  `<button class="swatch ${l.playerColor === c.id ? 'active' : ''}" data-color="${c.id}" title="${c.name}" style="background:${c.css}"></button>`
              ).join('')}
            </div>
          </div>
          <div>
            <div class="sec-title">Traje / Skin</div>
            <div class="chip-grid">
              ${PLAYER_SUITS.map(
                (s) => `<button class="chip ${l.playerSuit === s.id ? 'active' : ''}" data-suit="${s.id}">${s.name}</button>`
              ).join('')}
            </div>
          </div>
        </div>
      </div>

      <div class="lobby-config">
        <div>
          <div class="sec-title">Modo de Juego</div>
          <div class="chip-grid">
            <button class="chip ${l.mode === 'ffa' ? 'active' : ''}" data-mode="ffa">Todos contra Todos (FFA)</button>
            <button class="chip ${l.mode === 'teams' ? 'active' : ''}" data-mode="teams">Equipos (${l.teamSize}v${l.teamSize})</button>
            <button class="chip ${l.mode === 'practice' ? 'active' : ''}" data-mode="practice">Práctica vs Bots</button>
            <button class="chip ${l.mode === 'local' ? 'active' : ''}" data-mode="local">Multijugador Local</button>
          </div>
          ${
            l.mode === 'teams'
              ? `<div style="margin-top:6px;display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                  <span class="rule-label">Tamaño de equipo:</span>
                  ${[1, 2, 3, 4, 5]
                    .map((n) => `<button class="chip ${l.teamSize === n ? 'active' : ''}" data-teamsize="${n}">${n}v${n}</button>`)
                    .join('')}
                </div>`
              : ''
          }
          ${
            l.mode === 'practice' || l.mode === 'ffa' || l.mode === 'teams'
              ? `<div style="margin-top:6px;display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                  <span class="rule-label">Dificultad Bots:</span>
                  ${BOT_DIFFICULTIES.map(
                    (d) => `<button class="chip ${l.botDifficulty === d.id ? 'active' : ''}" data-diff="${d.id}">${d.name}</button>`
                  ).join('')}
                </div>`
              : ''
          }
          ${
            l.mode === 'local'
              ? `<div style="margin-top:6px;padding:8px 10px;border-radius:10px;background:rgba(56,189,248,0.16);border:2px solid #38bdf8;">
                  <div style="font-weight:700;font-size:0.85rem;color:#7dd3fc;">
                    🎮 Mandos detectados: <b>${gpCount}</b> (Exclusivo con mandos / Gamepad API)
                  </div>
                  <div style="margin-top:5px;display:flex;gap:6px;align-items:center;">
                    <span class="rule-label">Jugadores pantalla dividida:</span>
                    ${[2, 3, 4]
                      .map((n) => `<button class="chip ${l.localPlayerCount === n ? 'active' : ''}" data-localcount="${n}">${n} Jugadores</button>`)
                      .join('')}
                  </div>
                </div>`
              : ''
          }
        </div>

        <div>
          <div class="sec-title">Selector de Arena (4 Arenas)</div>
          <div class="arena-grid">
            ${ARENAS.map(
              (a) => `
              <button class="arena-card ${l.arena === a.id ? 'active' : ''}" data-arena="${a.id}">
                <div class="arena-card-title">${a.name}</div>
                <div class="arena-card-desc">${a.desc}</div>
              </button>`
            ).join('')}
          </div>
        </div>

        <div>
          <div class="sec-title">Reglas de Combate</div>
          <div class="rules-grid">
            <div class="rule-item">
              <span class="rule-label">Armas de Fuego</span>
              <div class="chip-grid">
                <button class="chip ${r.firearmsEnabled ? 'active' : ''}" data-rule="firearms" data-val="1">ON</button>
                <button class="chip ${!r.firearmsEnabled ? 'active' : ''}" data-rule="firearms" data-val="0">OFF</button>
              </div>
            </div>
            <div class="rule-item">
              <span class="rule-label">Armas Blancas</span>
              <div class="chip-grid">
                <button class="chip ${r.meleeEnabled ? 'active' : ''}" data-rule="melee" data-val="1">ON</button>
                <button class="chip ${!r.meleeEnabled ? 'active' : ''}" data-rule="melee" data-val="0">OFF</button>
              </div>
            </div>
            <div class="rule-item">
              <span class="rule-label">Nivel de Daño</span>
              <div class="chip-grid">
                <button class="chip ${r.damageLevel === 'low' ? 'active' : ''}" data-rule="dmg" data-val="low">Bajo</button>
                <button class="chip ${r.damageLevel === 'medium' ? 'active' : ''}" data-rule="dmg" data-val="medium">Medio</button>
                <button class="chip ${r.damageLevel === 'high' ? 'active' : ''}" data-rule="dmg" data-val="high">Alto</button>
              </div>
            </div>
            <div class="rule-item">
              <span class="rule-label">Vidas (1 - 99): <b style="color:var(--c-yellow)">${r.lives}</b></span>
              <div style="display:flex;align-items:center;gap:6px;">
                <button class="chip" data-lives-delta="-1">-1</button>
                <input type="range" min="1" max="99" value="${r.lives}" data-rule="lives" style="width:100%" />
                <button class="chip" data-lives-delta="1">+1</button>
              </div>
            </div>
            <div class="rule-item">
              <span class="rule-label">Muerte Instantánea</span>
              <div class="chip-grid">
                <button class="chip ${r.instantDeath ? 'active' : ''}" data-rule="instant" data-val="1">ON</button>
                <button class="chip ${!r.instantDeath ? 'active' : ''}" data-rule="instant" data-val="0">OFF</button>
              </div>
            </div>
            <div class="rule-item">
              <span class="rule-label">Reaparición</span>
              <div class="chip-grid">
                <button class="chip ${r.respawnMode === 'manual' ? 'active' : ''}" data-rule="respawn" data-val="manual">Manual</button>
                <button class="chip ${r.respawnMode === 'auto' ? 'active' : ''}" data-rule="respawn" data-val="auto">Automática</button>
              </div>
            </div>
            <div class="rule-item" style="grid-column:1 / -1;">
              <span class="rule-label">Tiempo de Partida</span>
              <div class="chip-grid">
                ${(
                  [
                    [60, '1 Min.'],
                    [300, '5 Min.'],
                    [600, '10 Min.'],
                    [900, '15 Min.'],
                    [1200, '20 Min.'],
                    [0, 'Sin Tiempo'],
                  ] as [MatchTimeOption, string][]
                )
                  .map(
                    ([sec, label]) =>
                      `<button class="chip ${r.matchTimeSeconds === sec ? 'active' : ''}" data-rule="time" data-val="${sec}">${label}</button>`
                  )
                  .join('')}
              </div>
            </div>
          </div>
          ${
            !r.firearmsEnabled && !r.meleeEnabled
              ? `<div style="margin-top:6px;font-size:0.82rem;color:#fde047;font-weight:700;">🥊 ¡Modo Puño Limpio activado! (Sin armas)</div>`
              : ''
          }
        </div>
      </div>

      <div class="lobby-bottom">
        <div class="hud-pill" style="font-size:0.9rem;">
          ${ARENAS.find((a) => a.id === l.arena)?.name ?? ''}
        </div>
        <button class="arc-btn primary" data-act="start">¡INICIAR BATALLA!</button>
      </div>
    `;

    // Drag to rotate 3D preview
    const dragZone = el.querySelector('#preview-drag') as HTMLElement | null;
    dragZone?.addEventListener('pointerdown', (e) => {
      if ((e.target as HTMLElement).closest('button')) return;
      this.draggingPreview = true;
      this.lastDragX = e.clientX;
    });
    window.addEventListener('pointermove', (e) => {
      if (!this.draggingPreview) return;
      const dx = e.clientX - this.lastDragX;
      this.lastDragX = e.clientX;
      this.engine.lobbyPreviewYaw += dx * 0.012;
    });
    window.addEventListener('pointerup', () => {
      this.draggingPreview = false;
    });

    el.querySelector('[data-act="back"]')?.addEventListener('click', () => {
      this.clickSfx();
      this.engine.setScreen('title');
    });
    el.querySelector('[data-act="settings"]')?.addEventListener('click', () => {
      this.clickSfx();
      this.engine.setScreen('settings');
    });
    el.querySelector('[data-act="start"]')?.addEventListener('click', () => {
      this.clickSfx();
      savePreferences(this.engine.settings, this.engine.lobby);
      this.engine.startMatch();
    });

    el.querySelectorAll('[data-color]').forEach((btn) =>
      btn.addEventListener('click', () => {
        this.clickSfx();
        l.playerColor = btn.getAttribute('data-color') as typeof l.playerColor;
        this.engine.refreshLobbyPreview();
        savePreferences(this.engine.settings, l);
        this.renderLobby();
      })
    );
    el.querySelectorAll('[data-suit]').forEach((btn) =>
      btn.addEventListener('click', () => {
        this.clickSfx();
        l.playerSuit = btn.getAttribute('data-suit') as typeof l.playerSuit;
        this.engine.refreshLobbyPreview();
        savePreferences(this.engine.settings, l);
        this.renderLobby();
      })
    );
    el.querySelectorAll('[data-mode]').forEach((btn) =>
      btn.addEventListener('click', () => {
        this.clickSfx();
        l.mode = btn.getAttribute('data-mode') as typeof l.mode;
        this.renderLobby();
      })
    );
    el.querySelectorAll('[data-teamsize]').forEach((btn) =>
      btn.addEventListener('click', () => {
        this.clickSfx();
        l.teamSize = Number(btn.getAttribute('data-teamsize'));
        this.renderLobby();
      })
    );
    el.querySelectorAll('[data-diff]').forEach((btn) =>
      btn.addEventListener('click', () => {
        this.clickSfx();
        l.botDifficulty = btn.getAttribute('data-diff') as typeof l.botDifficulty;
        this.renderLobby();
      })
    );
    el.querySelectorAll('[data-localcount]').forEach((btn) =>
      btn.addEventListener('click', () => {
        this.clickSfx();
        l.localPlayerCount = Number(btn.getAttribute('data-localcount'));
        this.renderLobby();
      })
    );
    el.querySelectorAll('[data-arena]').forEach((btn) =>
      btn.addEventListener('click', () => {
        this.clickSfx();
        l.arena = btn.getAttribute('data-arena') as typeof l.arena;
        this.renderLobby();
      })
    );
    el.querySelectorAll('[data-rule]').forEach((node) => {
      const rule = node.getAttribute('data-rule');
      if (rule === 'lives') {
        node.addEventListener('input', () => {
          r.lives = Number((node as HTMLInputElement).value);
          this.renderLobby();
        });
      } else {
        node.addEventListener('click', () => {
          this.clickSfx();
          const val = node.getAttribute('data-val') ?? '';
          if (rule === 'firearms') r.firearmsEnabled = val === '1';
          if (rule === 'melee') r.meleeEnabled = val === '1';
          if (rule === 'dmg') r.damageLevel = val as typeof r.damageLevel;
          if (rule === 'instant') r.instantDeath = val === '1';
          if (rule === 'respawn') r.respawnMode = val as typeof r.respawnMode;
          if (rule === 'time') r.matchTimeSeconds = Number(val) as MatchTimeOption;
          this.renderLobby();
        });
      }
    });
    el.querySelectorAll('[data-lives-delta]').forEach((btn) =>
      btn.addEventListener('click', () => {
        this.clickSfx();
        r.lives = Math.max(1, Math.min(99, r.lives + Number(btn.getAttribute('data-lives-delta'))));
        this.renderLobby();
      })
    );

    this.root.innerHTML = '';
    this.root.appendChild(el);
  }

  private renderSettings(): void {
    const s = this.engine.settings;
    const el = document.createElement('div');
    el.className = 'arcade-overlay';
    el.innerHTML = `
      <div class="arcade-panel">
        <div class="arcade-panel-header">
          <h2 class="arcade-panel-title">Configuración General</h2>
          <button class="arc-btn red sm" data-act="close">✕</button>
        </div>
        <div class="arcade-panel-body">
          <div class="setting-row">
            <span>Sensibilidad Ratón (${s.mouseSensitivity.toFixed(1)}x)</span>
            <input type="range" min="0.2" max="2.5" step="0.1" value="${s.mouseSensitivity}" data-set="mouse" />
          </div>
          <div class="setting-row">
            <span>Sensibilidad Mando (${s.gamepadSensitivity.toFixed(1)}x)</span>
            <input type="range" min="0.2" max="2.5" step="0.1" value="${s.gamepadSensitivity}" data-set="gp" />
          </div>
          <div class="setting-row">
            <span>Invertir Eje Y</span>
            <button class="chip ${s.invertY ? 'active' : ''}" data-set="invertY">${s.invertY ? 'ON' : 'OFF'}</button>
          </div>
          <div class="setting-row">
            <span>Volumen Maestro (${Math.round(s.masterVolume * 100)}%)</span>
            <input type="range" min="0" max="1" step="0.05" value="${s.masterVolume}" data-set="master" />
          </div>
          <div class="setting-row">
            <span>Volumen Música (${Math.round(s.musicVolume * 100)}%)</span>
            <input type="range" min="0" max="1" step="0.05" value="${s.musicVolume}" data-set="music" />
          </div>
          <div class="setting-row">
            <span>Volumen Efectos SFX (${Math.round(s.sfxVolume * 100)}%)</span>
            <input type="range" min="0" max="1" step="0.05" value="${s.sfxVolume}" data-set="sfx" />
          </div>
          <div class="setting-row">
            <span>Calidad Gráfica</span>
            <div class="chip-grid">
              <button class="chip ${s.graphicsQuality === 'low' ? 'active' : ''}" data-qual="low">Baja</button>
              <button class="chip ${s.graphicsQuality === 'medium' ? 'active' : ''}" data-qual="medium">Media</button>
              <button class="chip ${s.graphicsQuality === 'high' ? 'active' : ''}" data-qual="high">Alta</button>
            </div>
          </div>
          <div class="setting-row">
            <span>Pantalla Completa</span>
            <button class="arc-btn blue sm" data-act="fullscreen">Alternar Pantalla Completa</button>
          </div>
        </div>
        <div class="arcade-panel-footer">
          <button class="arc-btn primary sm" data-act="close">Guardar y Volver</button>
        </div>
      </div>
    `;

    el.querySelectorAll('[data-act="close"]').forEach((b) =>
      b.addEventListener('click', () => {
        this.clickSfx();
        savePreferences(this.engine.settings, this.engine.lobby);
        this.engine.setScreen(this.engine.previousScreenBeforeModal);
      })
    );
    el.querySelector('[data-act="fullscreen"]')?.addEventListener('click', () => {
      this.clickSfx();
      if (!document.fullscreenElement) {
        void document.documentElement.requestFullscreen?.().catch(() => {});
      } else {
        void document.exitFullscreen?.().catch(() => {});
      }
    });
    el.querySelector('[data-set="invertY"]')?.addEventListener('click', () => {
      this.clickSfx();
      s.invertY = !s.invertY;
      this.renderSettings();
    });
    el.querySelectorAll('[data-qual]').forEach((b) =>
      b.addEventListener('click', () => {
        this.clickSfx();
        s.graphicsQuality = b.getAttribute('data-qual') as typeof s.graphicsQuality;
        this.engine.applyGraphicsQuality();
        this.renderSettings();
      })
    );
    el.querySelectorAll('input[data-set]').forEach((inp) =>
      inp.addEventListener('input', () => {
        const key = inp.getAttribute('data-set');
        const val = Number((inp as HTMLInputElement).value);
        if (key === 'mouse') s.mouseSensitivity = val;
        if (key === 'gp') s.gamepadSensitivity = val;
        if (key === 'master') s.masterVolume = val;
        if (key === 'music') s.musicVolume = val;
        if (key === 'sfx') s.sfxVolume = val;
        this.engine.audio.updateSettings(s);
      })
    );

    this.root.innerHTML = '';
    this.root.appendChild(el);
  }

  private renderControls(): void {
    const el = document.createElement('div');
    el.className = 'arcade-overlay';
    el.innerHTML = `
      <div class="arcade-panel">
        <div class="arcade-panel-header">
          <h2 class="arcade-panel-title">Controles del Juego</h2>
          <button class="arc-btn red sm" data-act="close">✕</button>
        </div>
        <div class="arcade-panel-body">
          <div class="sec-title">Teclado y Ratón (PC)</div>
          <div class="rules-grid">
            <div class="rule-item"><span class="rule-label">WASD</span><span>Moverse</span></div>
            <div class="rule-item"><span class="rule-label">Ratón</span><span>Cámara en 1ª Persona</span></div>
            <div class="rule-item"><span class="rule-label">Espacio</span><span>Saltar / Levantarse (Noqueo)</span></div>
            <div class="rule-item"><span class="rule-label">Shift / Ctrl o C</span><span>Correr / Agacharse</span></div>
            <div class="rule-item"><span class="rule-label">Clic Izquierdo</span><span>Golpear / Disparar / Lanzar rival</span></div>
            <div class="rule-item"><span class="rule-label">Clic Derecho</span><span>Agarrar rival / Golpe cargado</span></div>
            <div class="rule-item"><span class="rule-label">Tecla E / Tecla G</span><span>Recoger arma / Lanzar arma</span></div>
            <div class="rule-item"><span class="rule-label">Tab / ESC</span><span>Puntuaciones / Pausa</span></div>
          </div>
          <div class="sec-title">Mandos / Gamepads (Multijugador Local 2-4 Jugadores)</div>
          <div class="rules-grid">
            <div class="rule-item"><span class="rule-label">Stick Izq / Der</span><span>Moverse / Girar cámara</span></div>
            <div class="rule-item"><span class="rule-label">R2 / L2</span><span>Atacar-Disparar / Agarrar</span></div>
            <div class="rule-item"><span class="rule-label">A / B / X / Y</span><span>Saltar / Agachar / Recoger / Lanzar</span></div>
            <div class="rule-item"><span class="rule-label">Start</span><span>Menú de Pausa</span></div>
          </div>
        </div>
        <div class="arcade-panel-footer">
          <button class="arc-btn primary sm" data-act="close">¡Entendido!</button>
        </div>
      </div>
    `;
    el.querySelectorAll('[data-act="close"]').forEach((b) =>
      b.addEventListener('click', () => {
        this.clickSfx();
        this.engine.setScreen(this.engine.previousScreenBeforeModal);
      })
    );
    this.root.innerHTML = '';
    this.root.appendChild(el);
  }

  private renderPauseMenu(): void {
    const r = this.engine.lobby.rules;
    const el = document.createElement('div');
    el.className = 'arcade-overlay';
    el.innerHTML = `
      <div class="arcade-panel" style="width:min(460px,94vw);">
        <div class="arcade-panel-header">
          <h2 class="arcade-panel-title">PAUSA</h2>
        </div>
        <div class="arcade-panel-body">
          ${
            this.showActiveRulesModal
              ? `<div class="rules-grid">
                  <div class="rule-item"><span class="rule-label">Armas de Fuego</span><b>${r.firearmsEnabled ? 'ON' : 'OFF'}</b></div>
                  <div class="rule-item"><span class="rule-label">Armas Blancas</span><b>${r.meleeEnabled ? 'ON' : 'OFF'}</b></div>
                  <div class="rule-item"><span class="rule-label">Daño</span><b>${r.damageLevel === 'low' ? 'Bajo' : r.damageLevel === 'high' ? 'Alto' : 'Medio'}</b></div>
                  <div class="rule-item"><span class="rule-label">Vidas</span><b>${r.lives}</b></div>
                  <div class="rule-item"><span class="rule-label">Muerte Instantánea</span><b>${r.instantDeath ? 'ON' : 'OFF'}</b></div>
                  <div class="rule-item"><span class="rule-label">Reaparición</span><b>${r.respawnMode === 'manual' ? 'Manual' : 'Automática'}</b></div>
                </div>
                <button class="arc-btn blue sm" data-act="toggle-rules">← Volver a Pausa</button>`
              : `<button class="arc-btn primary" data-act="resume">Reanudar</button>
                <button class="arc-btn blue" data-act="restart">Reiniciar Partida</button>
                <button class="arc-btn yellow" data-act="settings">Configuración General</button>
                <button class="arc-btn purple" data-act="toggle-rules">Reglas Activas</button>
                <button class="arc-btn red" data-act="quit">Salir al Menú Principal</button>`
          }
        </div>
      </div>
    `;
    el.querySelector('[data-act="resume"]')?.addEventListener('click', () => {
      this.clickSfx();
      this.engine.resumeGame();
    });
    el.querySelector('[data-act="restart"]')?.addEventListener('click', () => {
      this.clickSfx();
      this.engine.startMatch();
    });
    el.querySelector('[data-act="settings"]')?.addEventListener('click', () => {
      this.clickSfx();
      this.engine.setScreen('settings');
    });
    el.querySelector('[data-act="toggle-rules"]')?.addEventListener('click', () => {
      this.clickSfx();
      this.showActiveRulesModal = !this.showActiveRulesModal;
      this.renderPauseMenu();
    });
    el.querySelector('[data-act="quit"]')?.addEventListener('click', () => {
      this.clickSfx();
      this.engine.setScreen('title');
    });
    this.root.innerHTML = '';
    this.root.appendChild(el);
  }

  private renderResults(): void {
    const { winnerText, stats } = this.engine.getResultsData();
    const el = document.createElement('div');
    el.className = 'title-screen';
    el.style.background = 'linear-gradient(180deg, rgba(16,12,32,0.4) 0%, rgba(16,12,32,0.88) 70%)';
    el.innerHTML = `
      <div class="logo-wrap" style="margin-top:4px;">
        <div class="logo-badge">¡FIN DE PARTIDA!</div>
        <h1 class="logo-title" style="font-size:clamp(1.9rem,4.5vw,3.4rem);">${winnerText}</h1>
      </div>
      <div class="arcade-panel interactive" style="width:min(700px,95vw);max-height:52dvh;">
        <div class="arcade-panel-body" style="padding:10px 14px;">
          <table class="score-table">
            <thead>
              <tr>
                <th>Jugador</th>
                <th>Eliminaciones</th>
                <th>Noqueos causados</th>
                <th>Veces noqueado</th>
                <th>Vidas restantes</th>
              </tr>
            </thead>
            <tbody>
              ${stats
                .map(
                  (s) => `
                  <tr>
                    <td><span style="display:inline-block;width:12px;height:12px;border-radius:50%;background:${getColorDef(s.colorId).css};margin-right:6px;"></span><b>${s.name}</b></td>
                    <td>${s.eliminations}</td>
                    <td>${s.knockoutsCaused}</td>
                    <td>${s.timesKnockedOut}</td>
                    <td>${s.livesRemaining}</td>
                  </tr>`
                )
                .join('')}
            </tbody>
          </table>
        </div>
        <div class="arcade-panel-footer" style="justify-content:center;">
          <button class="arc-btn primary" data-act="rematch">Revancha</button>
          <button class="arc-btn blue" data-act="menu">Volver al Menú</button>
        </div>
      </div>
    `;
    el.querySelector('[data-act="rematch"]')?.addEventListener('click', () => {
      this.clickSfx();
      this.engine.startMatch();
    });
    el.querySelector('[data-act="menu"]')?.addEventListener('click', () => {
      this.clickSfx();
      this.engine.setScreen('title');
    });
    this.root.appendChild(el);
  }

  private renderPlayingHud(): void {
    const hud = document.createElement('div');
    hud.className = 'hud-root';
    this.hudContainer = hud;
    this.root.appendChild(hud);
  }

  private updateHud(snap: HudSnapshot): void {
    if (!this.hudContainer || this.engine.screen !== 'playing') return;

    const unlimited = this.engine.lobby.rules.matchTimeSeconds === 0 || this.engine.lobby.mode === 'tutorial';
    const splitOverlay =
      snap.localSplitCount === 2
        ? `<div class="split-grid-2"><div class="split-line-v"></div></div>`
        : snap.localSplitCount > 2
        ? `<div class="split-grid-2"><div class="split-line-v"></div><div class="split-line-h"></div></div>`
        : '';

    const dmgRot = snap.damageIndicatorAngle !== null ? (snap.damageIndicatorAngle * 180) / Math.PI : 0;

    let centerOverlays = '';
    if (!snap.isDead && !snap.isKnockedOut && snap.localSplitCount === 1) {
      const chClasses = `crosshair ${snap.targetingEnemy ? 'target' : ''} ${snap.hitMarkerAlpha > 0.15 ? 'hit' : ''}`;
      centerOverlays += `<div class="${chClasses}"></div>`;
      if (snap.chargeRatio > 0.05) {
        const ringScale = (0.72 + snap.chargeRatio * 0.62).toFixed(2);
        centerOverlays += `<div class="charge-ring" style="opacity:${(0.35 + snap.chargeRatio * 0.65).toFixed(2)};transform:translate(-50%,-50%) scale(${ringScale});"></div>`;
      }
      if (snap.damageIndicatorAlpha > 0.05) {
        centerOverlays += `<div class="dmg-ring" style="opacity:${snap.damageIndicatorAlpha.toFixed(2)};transform:rotate(${dmgRot.toFixed(0)}deg);"></div>`;
      }
      if (!snap.pointerLocked && this.engine.lobby.mode !== 'local' && !window.matchMedia('(pointer: coarse)').matches) {
        centerOverlays += `<div class="pointer-hint" data-act="lock">Haz clic para controlar la cámara • ESC: Pausa</div>`;
      }
      if (snap.grabbingName) {
        centerOverlays += `<div class="prompt-banner">💪 Agarrando a ${snap.grabbingName} — ¡Clic Izq. para LANZAR!</div>`;
      } else if (snap.pickupPrompt) {
        centerOverlays += `<div class="prompt-banner">${snap.pickupPrompt}</div>`;
      }
    }

    if (this.engine.lobby.mode === 'tutorial') {
      centerOverlays += `
        <div class="tutorial-box">
          <div style="font-size:0.92rem;font-weight:700;color:#fef08a;">
            ${snap.tutorialDone ? '🎉 ¡Tutorial Completado! Ya dominas Epic Crazy Arms Battles.' : snap.tutorialText}
          </div>
          <button class="arc-btn red sm" data-act="skip-tut">${snap.tutorialDone ? 'Finalizar' : 'Omitir'}</button>
        </div>
      `;
    }

    if (snap.isKnockedOut) {
      const birdsStr = '🐤'.repeat(Math.max(1, snap.koBirds));
      centerOverlays += `
        <div class="ko-overlay">
          <div class="ko-title">¡NOQUEADO! ${birdsStr} — ${snap.koTimer.toFixed(1)}s</div>
          <div class="ko-bar-track">
            <div class="ko-bar-fill ${snap.koFalseHopeShake ? 'shake' : ''}" style="width:${Math.min(100, snap.koReviveProgress).toFixed(1)}%"></div>
          </div>
          ${snap.koShowHelp ? `<div class="ko-help">¡Presiona botones rápidamente para levantarte!</div>` : ''}
        </div>
      `;
    }

    if (snap.isDead) {
      centerOverlays += `
        <div class="death-overlay">
          <h2 class="death-title">Has muerto! ☠</h2>
          ${
            snap.canRevive
              ? `<button class="arc-btn primary" data-act="revive">Revivir (${snap.lives} vidas)</button>`
              : snap.lives > 0
              ? `<div class="hud-pill">Reapareciendo en ${snap.autoRespawnTimer.toFixed(1)}s...</div>`
              : `<div class="hud-pill" style="color:#fb7185;">Sin vidas restantes — Esperando fin de partida</div>`
          }
        </div>
      `;
    }

    if (this.engine.scoreboardOpen) {
      centerOverlays += `
        <div class="arcade-overlay" style="background:rgba(15,12,28,0.55);pointer-events:none;">
          <div class="arcade-panel" style="width:min(620px,92vw);">
            <div class="arcade-panel-header"><h2 class="arcade-panel-title">Tabla de Puntuaciones</h2></div>
            <div class="arcade-panel-body">
              <table class="score-table">
                <thead><tr><th>Jugador</th><th>Elim.</th><th>Noqueos</th><th>Vidas</th></tr></thead>
                <tbody>
                  ${snap.scoreboard
                    .map(
                      (s) =>
                        `<tr><td><b>${s.name}</b></td><td>${s.eliminations}</td><td>${s.knockoutsCaused}</td><td>${s.livesRemaining}</td></tr>`
                    )
                    .join('')}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      `;
    }

    this.hudContainer.innerHTML = `
      ${splitOverlay}
      <div class="hud-top-bar">
        <div style="display:flex;gap:8px;align-items:center;">
          <button class="arc-btn sm interactive" data-act="pause" style="min-height:38px;padding:6px 12px;">⏸</button>
          <div class="hud-pill">❤️ Vidas: <span style="color:var(--c-yellow)">${snap.lives}</span></div>
        </div>
        <div class="hud-pill hud-timer" style="${snap.suddenDeath ? 'color:#ff4d5e;border-color:#ff4d5e;' : ''}">
          ${snap.suddenDeath ? '⚡ MUERTE SÚBITA' : formatTimer(snap.timerSeconds, unlimited)}
        </div>
        <div class="hud-killfeed">
          ${snap.killfeed.map((k) => `<div class="kf-item" style="border-left-color:${k.color}">${k.text}</div>`).join('')}
        </div>
      </div>

      ${centerOverlays}

      <div class="hud-bottom-left">
        <div class="bar-wrap">
          <div class="bar-head"><span>SALUD</span><span>${snap.health}/${snap.maxHealth}</span></div>
          <div class="bar-track"><div class="bar-fill hp ${snap.health < 30 ? 'low' : ''}" style="width:${(snap.health / snap.maxHealth) * 100}%"></div></div>
        </div>
        <div class="bar-wrap">
          <div class="bar-head"><span>ATURDIMIENTO ${snap.koBirds > 0 ? '🐤'.repeat(snap.koBirds) : ''}</span><span>${snap.stun}%</span></div>
          <div class="bar-track"><div class="bar-fill stun" style="width:${(snap.stun / snap.maxStun) * 100}%"></div></div>
        </div>
      </div>

      <div class="hud-bottom-right">
        <div class="weapon-card">
          <div class="weapon-name">${snap.weaponName}</div>
          <div class="weapon-meta">
            ${
              snap.weaponCategory === 'ranged'
                ? `Munición: ${snap.ammo} / ${snap.maxAmmo} • [G] Lanzar`
                : snap.weaponCategory === 'melee'
                ? `Arma Blanca (Noqueo) • [G] Lanzar`
                : `Clic Izq: Puño • Clic Der: Agarre / Cargado`
            }
          </div>
        </div>
      </div>
    `;

    this.hudContainer.querySelector('[data-act="pause"]')?.addEventListener('click', () => {
      this.clickSfx();
      this.engine.pauseGame();
    });
    this.hudContainer.querySelector('[data-act="revive"]')?.addEventListener('click', () => {
      this.clickSfx();
      this.engine.manualRevivePlayer();
    });
    this.hudContainer.querySelector('[data-act="skip-tut"]')?.addEventListener('click', () => {
      this.clickSfx();
      this.engine.skipTutorial();
    });
    this.hudContainer.querySelector('[data-act="lock"]')?.addEventListener('click', () => {
      this.engine.audio.unlock();
      this.engine.requestPointerLock();
    });
  }
}
