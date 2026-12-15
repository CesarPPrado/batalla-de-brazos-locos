import { ARENAS } from './arenas';
import { BOT_DIFFICULTIES, getColorDef, PLAYER_COLORS, PLAYER_SUITS } from './data/cosmetics';
import { GameEngine } from './engine';
import { GamepadMenuNavigator } from './gamepadNav';
import { savePreferences, setTouchGamepadActive } from './platform';
import { GameMode, HudSnapshot, LobbyTab, MatchTimeOption, PlayerColorId, ScreenState, TeamDraftState } from './types';

function formatTimer(seconds: number, unlimited: boolean): string {
  if (unlimited) return '∞';
  const s = Math.max(0, Math.ceil(seconds));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

const LOBBY_TABS: { id: LobbyTab; icon: string; label: string }[] = [
  { id: 'mode', icon: '🕹️', label: 'Modo de Juego' },
  { id: 'arena', icon: '🗺️', label: 'Selector de Arenas' },
  { id: 'rules', icon: '⚔️', label: 'Reglas de Combate' },
  { id: 'character', icon: '🎨', label: 'Personaje / Disfraces' },
];

interface HudRefs {
  splitOverlay: HTMLElement;
  livesVal: HTMLElement;
  lockBtn: HTMLButtonElement;
  timerPill: HTMLElement;
  killfeed: HTMLElement;
  crosshair: HTMLElement;
  chargeRing: HTMLElement;
  dmgRing: HTMLElement;
  pointerHint: HTMLElement;
  promptBanner: HTMLElement;
  tutorialBox: HTMLElement;
  tutorialText: HTMLElement;
  tutorialSkipBtn: HTMLButtonElement;
  koOverlay: HTMLElement;
  koTitle: HTMLElement;
  koBarFill: HTMLElement;
  koHelp: HTMLElement;
  deathOverlay: HTMLElement;
  reviveBtn: HTMLButtonElement;
  deathAutoPill: HTMLElement;
  deathNoLivesPill: HTMLElement;
  scoreboardOverlay: HTMLElement;
  scoreboardBody: HTMLElement;
  hpText: HTMLElement;
  hpFill: HTMLElement;
  stunLabel: HTMLElement;
  stunText: HTMLElement;
  stunFill: HTMLElement;
  weaponName: HTMLElement;
  weaponMeta: HTMLElement;
}

export class GameUI {
  private root: HTMLElement;
  private engine: GameEngine;
  private hudContainer: HTMLElement | null = null;
  private hudRefs: HudRefs | null = null;
  private lastKillfeedSig = '';
  private lastSplitCount = -1;

  private lobbyTab: LobbyTab = 'mode';
  private draggingPreview = false;
  private lastDragX = 0;
  private showActiveRulesModal = false;
  private showPermissionsModal = false;

  private draftTimerEl: HTMLElement | null = null;
  private lastDraftSig = '';

  private gpNav: GamepadMenuNavigator;

  constructor(root: HTMLElement, engine: GameEngine) {
    this.root = root;
    this.engine = engine;
    this.engine.onScreenChange = (s) => this.renderScreen(s);
    this.engine.onHudUpdate = (snap) => this.updateHud(snap);
    this.engine.onTeamDraftUpdate = (draft) => this.updateTeamDraftView(draft);

    this.gpNav = new GamepadMenuNavigator(this.root, {
      onShoulderTab: (dir) => {
        if (this.engine.screen !== 'lobby' || this.showPermissionsModal) return;
        const idx = LOBBY_TABS.findIndex((t) => t.id === this.lobbyTab);
        const nextIdx = (idx + dir + LOBBY_TABS.length) % LOBBY_TABS.length;
        this.clickSfx();
        this.setLobbyTab(LOBBY_TABS[nextIdx].id);
      },
      onRotatePreview: (delta) => {
        if (this.engine.screen === 'lobby' && this.lobbyTab === 'character') {
          this.engine.lobbyPreviewYaw += delta * 2.8;
        }
      },
      onNavigateSfx: () => {
        this.engine.audio.unlock();
        this.engine.audio.playClick();
      },
    });

    // Global drag handlers bound ONCE (fixes listener leak on lobby re-renders)
    window.addEventListener('pointermove', (e) => {
      if (!this.draggingPreview) return;
      const dx = e.clientX - this.lastDragX;
      this.lastDragX = e.clientX;
      this.engine.lobbyPreviewYaw += dx * 0.012;
    });
    window.addEventListener('pointerup', () => {
      this.draggingPreview = false;
    });
  }

  public updateGamepadNav(dt: number): void {
    const menusActive = this.engine.screen !== 'playing' || this.showPermissionsModal;
    this.gpNav.update(dt, menusActive);
  }

  private clickSfx(): void {
    this.engine.audio.unlock();
    this.engine.audio.playClick();
  }

  private getConnectedGamepadCount(): number {
    const gps = navigator.getGamepads ? navigator.getGamepads() : [];
    let c = 0;
    for (const g of gps) if (g && g.connected) c++;
    return c;
  }

  private setLobbyTab(tab: LobbyTab): void {
    this.lobbyTab = tab;
    this.engine.setLobbyCharacterPreviewVisible(tab === 'character');
    this.renderLobby();
    this.gpNav.onContentRerendered();
  }

  private launchFromLobby(): void {
    savePreferences(this.engine.settings, this.engine.lobby);
    if (this.engine.lobby.mode === 'teams') {
      this.engine.startTeamColorDraft();
    } else {
      this.engine.startMatch();
    }
  }

  public renderScreen(screen: ScreenState): void {
    this.showActiveRulesModal = false;
    this.draggingPreview = false;
    this.draftTimerEl = null;
    this.lastDraftSig = '';

    // Show first-time safety/permissions banner automatically on Title screen
    if (screen === 'title' && !this.engine.settings.permissionsAccepted) {
      this.showPermissionsModal = true;
    } else if (screen === 'playing') {
      this.showPermissionsModal = false;
    }

    this.engine.setLobbyCharacterPreviewVisible(screen === 'lobby' && this.lobbyTab === 'character');

    setTouchGamepadActive(
      screen === 'playing' && this.engine.lobby.mode !== 'local',
      (dx, dy) => this.engine.handleTouchLook(dx, dy)
    );

    this.root.innerHTML = '';
    this.hudContainer = null;
    this.hudRefs = null;
    this.lastKillfeedSig = '';
    this.lastSplitCount = -1;

    switch (screen) {
      case 'title':
        this.renderTitle();
        break;
      case 'lobby':
        this.renderLobby();
        break;
      case 'team_select':
        this.renderTeamSelect();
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

    if (this.showPermissionsModal && screen !== 'playing') {
      this.appendPermissionsModal();
    }

    this.gpNav.onScreenChanged(true);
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
        <button class="arc-btn primary" data-act="play" data-gp-default>Jugar / Crear Partida</button>
        <div class="title-menu-row">
          <button class="arc-btn blue" data-act="practice">Modo Práctica</button>
          <button class="arc-btn purple" data-act="tutorial">Tutorial</button>
        </div>
        <div class="title-menu-row">
          <button class="arc-btn yellow sm" data-act="settings">Configuración General</button>
          <button class="arc-btn sm" data-act="controls">Controles</button>
        </div>
        <button class="arc-btn sm" style="background:linear-gradient(180deg,#334155,#1e293b);" data-act="permissions">
          🔒 Permisos y Seguridad del Navegador
        </button>
        <div class="gp-bar-hint">🎮 Compatible con Mando en menús (Stick/D-Pad • A Aceptar • B Volver)</div>
      </div>
    `;
    el.querySelector('[data-act="play"]')?.addEventListener('click', () => {
      this.clickSfx();
      this.engine.setScreen('lobby');
    });
    el.querySelector('[data-act="practice"]')?.addEventListener('click', () => {
      this.clickSfx();
      this.engine.lobby.mode = 'practice';
      this.lobbyTab = 'mode';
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
    el.querySelector('[data-act="permissions"]')?.addEventListener('click', () => {
      this.clickSfx();
      this.showPermissionsModal = true;
      this.renderScreen(this.engine.screen);
    });
    this.root.appendChild(el);
  }

  private appendPermissionsModal(): void {
    const overlay = document.createElement('div');
    overlay.className = 'arcade-overlay';
    overlay.innerHTML = `
      <div class="arcade-panel" style="width:min(680px,95vw);">
        <div class="arcade-panel-header" style="background:linear-gradient(90deg,#16a34a,#0284c7);">
          <h2 class="arcade-panel-title">🔒 Permisos del Navegador y Seguridad</h2>
          <button class="arc-btn red sm" data-act="close-perm" data-gp-back>✕</button>
        </div>
        <div class="arcade-panel-body">
          <div class="perm-badge-safe">
            ✅ 100% Seguro y Local: Este juego se ejecuta completamente en tu navegador.
            NO solicita cámara, micrófono, ubicación ni acceso a tus archivos, y NO envía datos personales.
          </div>
          <div class="perm-list">
            <div class="perm-item">
              <strong>🖱️ Bloqueo de Puntero (Pointer Lock)</strong>
              Permite mover la cámara en 1ª persona libremente sin que el ratón salga de la ventana. Puedes bloquearlo o liberarlo en cualquier momento con la tecla <b>L</b>, botón <b>Select</b> (mando) o el botón en pantalla.
            </div>
            <div class="perm-item">
              <strong>🔊 Audio del Navegador</strong>
              Necesita un clic inicial para activar la música arcade y los efectos de sonido locales (Web Audio API).
            </div>
            <div class="perm-item">
              <strong>🎮 Mandos / Gamepad API</strong>
              Detecta controles conectados por USB o Bluetooth para navegar por todos los menús y jugar en pantalla dividida.
            </div>
            <div class="perm-item">
              <strong>🖥️ Pantalla Completa (Opcional)</strong>
              Oculta las barras del navegador para jugar sin distracciones. Se puede salir en cualquier momento con <b>ESC</b>.
            </div>
          </div>
          <div style="font-size:0.82rem;color:#cbd5e1;">
            Por seguridad del navegador, el puntero y la pantalla completa solo se activan cuando tú haces clic o pulsas el acceso directo.
          </div>
        </div>
        <div class="arcade-panel-footer">
          <button class="arc-btn blue sm" data-act="perm-fullscreen">🖥️ Activar Pantalla Completa</button>
          <button class="arc-btn primary sm" data-act="perm-accept" data-gp-default>✅ Entendido, Activar Audio y Jugar</button>
        </div>
      </div>
    `;

    const acceptAndClose = () => {
      this.clickSfx();
      this.engine.settings.permissionsAccepted = true;
      savePreferences(this.engine.settings, this.engine.lobby);
      this.showPermissionsModal = false;
      overlay.remove();
      this.gpNav.onScreenChanged(true);
    };

    overlay.querySelector('[data-act="perm-accept"]')?.addEventListener('click', acceptAndClose);
    overlay.querySelector('[data-act="close-perm"]')?.addEventListener('click', acceptAndClose);
    overlay.querySelector('[data-act="perm-fullscreen"]')?.addEventListener('click', () => {
      this.clickSfx();
      if (!document.fullscreenElement) {
        void document.documentElement.requestFullscreen?.().catch(() => {});
      }
      acceptAndClose();
    });

    this.root.appendChild(overlay);
  }

  private renderLobby(): void {
    const l = this.engine.lobby;
    const r = l.rules;
    const gpCount = this.getConnectedGamepadCount();
    const activeArena = ARENAS.find((a) => a.id === l.arena) ?? ARENAS[0];
    const modeLabels: Record<GameMode, string> = {
      ffa: 'Todos contra Todos',
      teams: `Equipos ${l.teamSize}v${l.teamSize}`,
      practice: 'Práctica vs Bots',
      local: `Local (${l.localPlayerCount}J)`,
      tutorial: 'Tutorial',
    };

    let stageHtml = '';
    if (this.lobbyTab === 'mode') {
      const modeCards: { id: GameMode; icon: string; title: string; desc: string }[] = [
        {
          id: 'ffa',
          icon: '⚔️',
          title: 'Todos contra Todos (FFA)',
          desc: 'Batalla caótica individual: cada luchador pelea por su cuenta hasta quedar en pie.',
        },
        {
          id: 'teams',
          icon: '🛡️',
          title: `Equipos (${l.teamSize}v${l.teamSize})`,
          desc: 'Escuadrones con selección de color por Capitán antes de iniciar para distinguir aliados y rivales.',
        },
        {
          id: 'practice',
          icon: '🤖',
          title: 'Práctica vs Bots',
          desc: 'Entrena armas, agarres y noqueos frente a bots con dificultad ajustable.',
        },
        {
          id: 'local',
          icon: '🎮',
          title: 'Multijugador Local',
          desc: 'Pantalla dividida para 2 a 4 jugadores en el mismo equipo usando mandos (Gamepad API).',
        },
      ];

      let subOptions = '';
      if (l.mode === 'teams') {
        subOptions = `
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <span class="rule-label">Tamaño de equipo:</span>
            ${[1, 2, 3, 4, 5]
              .map((n) => `<button class="chip ${l.teamSize === n ? 'active' : ''}" data-teamsize="${n}">${n}v${n}</button>`)
              .join('')}
          </div>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <span class="rule-label">Dificultad Bots:</span>
            ${BOT_DIFFICULTIES.map(
              (d) => `<button class="chip ${l.botDifficulty === d.id ? 'active' : ''}" data-diff="${d.id}">${d.name}</button>`
            ).join('')}
          </div>
        `;
      } else if (l.mode === 'local') {
        subOptions = `
          <div style="font-weight:700;font-size:0.9rem;color:#7dd3fc;">
            🎮 Mandos detectados: <b style="color:var(--c-yellow)">${gpCount}</b> (Exclusivo con mandos / Gamepad API)
          </div>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <span class="rule-label">Jugadores pantalla dividida:</span>
            ${[2, 3, 4]
              .map((n) => `<button class="chip ${l.localPlayerCount === n ? 'active' : ''}" data-localcount="${n}">${n} Jugadores</button>`)
              .join('')}
          </div>
        `;
      } else {
        subOptions = `
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <span class="rule-label">Dificultad de Bots:</span>
            ${BOT_DIFFICULTIES.map(
              (d) => `<button class="chip ${l.botDifficulty === d.id ? 'active' : ''}" data-diff="${d.id}">${d.name}</button>`
            ).join('')}
          </div>
        `;
      }

      stageHtml = `
        <div class="mode-cards-grid">
          ${modeCards
            .map(
              (m) => `
              <button class="mode-card ${l.mode === m.id ? 'active' : ''}" data-mode="${m.id}" ${l.mode === m.id ? 'data-gp-default' : ''}>
                <div class="mode-card-head">
                  <span class="mode-card-title">${m.icon} ${m.title}</span>
                  ${l.mode === m.id ? `<span class="chip active" style="pointer-events:none;">SELECCIONADO</span>` : ''}
                </div>
                <div class="mode-card-desc">${m.desc}</div>
              </button>`
            )
            .join('')}
        </div>
        <div class="mode-subpanel">${subOptions}</div>
      `;
    } else if (this.lobbyTab === 'arena') {
      stageHtml = `
        <div class="arena-showcase-grid">
          ${ARENAS.map((a) => {
            const previewUrl = this.engine.arenaPreviews[a.id];
            const isSel = l.arena === a.id;
            return `
              <button class="arena-big-card ${isSel ? 'active' : ''}" data-arena="${a.id}" ${isSel ? 'data-gp-default' : ''}>
                ${
                  previewUrl
                    ? `<img class="arena-preview-img" src="${previewUrl}" alt="${a.name}" />`
                    : `<div class="arena-preview-img" style="background:linear-gradient(135deg,#${a.skyColor.toString(16).padStart(6, '0')},#${a.fogColor.toString(16).padStart(6, '0')});"></div>`
                }
                ${isSel ? `<div class="arena-selected-pill">✓ SELECCIONADA</div>` : ''}
                <div class="arena-card-scrim">
                  <div class="arena-card-title" style="font-size:1.25rem;margin-bottom:4px;">${a.name}</div>
                  <div class="arena-card-desc" style="font-size:0.86rem;">${a.desc}</div>
                </div>
              </button>
            `;
          }).join('')}
        </div>
      `;
    } else if (this.lobbyTab === 'rules') {
      stageHtml = `
        <div class="rules-stage-grid">
          <div class="rule-card-big">
            <div class="rule-card-title">🔫 Armas de Fuego</div>
            <div class="chip-grid">
              <button class="chip ${r.firearmsEnabled ? 'active' : ''}" data-rule="firearms" data-val="1" data-gp-default>ON</button>
              <button class="chip ${!r.firearmsEnabled ? 'active' : ''}" data-rule="firearms" data-val="0">OFF</button>
            </div>
          </div>
          <div class="rule-card-big">
            <div class="rule-card-title">🍳 Armas Blancas</div>
            <div class="chip-grid">
              <button class="chip ${r.meleeEnabled ? 'active' : ''}" data-rule="melee" data-val="1">ON</button>
              <button class="chip ${!r.meleeEnabled ? 'active' : ''}" data-rule="melee" data-val="0">OFF</button>
            </div>
          </div>
          <div class="rule-card-big">
            <div class="rule-card-title">💥 Nivel de Daño</div>
            <div class="chip-grid">
              <button class="chip ${r.damageLevel === 'low' ? 'active' : ''}" data-rule="dmg" data-val="low">Bajo</button>
              <button class="chip ${r.damageLevel === 'medium' ? 'active' : ''}" data-rule="dmg" data-val="medium">Medio</button>
              <button class="chip ${r.damageLevel === 'high' ? 'active' : ''}" data-rule="dmg" data-val="high">Alto</button>
            </div>
          </div>
          <div class="rule-card-big">
            <div class="rule-card-title">❤️ Vidas (1 - 99): <span style="color:#fff;">${r.lives}</span></div>
            <div style="display:flex;align-items:center;gap:8px;">
              <button class="chip" data-lives-delta="-1">-1</button>
              <input type="range" min="1" max="99" value="${r.lives}" data-rule="lives" style="width:100%" />
              <button class="chip" data-lives-delta="1">+1</button>
            </div>
          </div>
          <div class="rule-card-big">
            <div class="rule-card-title">☠️ Muerte Instantánea</div>
            <div class="chip-grid">
              <button class="chip ${r.instantDeath ? 'active' : ''}" data-rule="instant" data-val="1">ON</button>
              <button class="chip ${!r.instantDeath ? 'active' : ''}" data-rule="instant" data-val="0">OFF</button>
            </div>
          </div>
          <div class="rule-card-big">
            <div class="rule-card-title">🔄 Reaparición</div>
            <div class="chip-grid">
              <button class="chip ${r.respawnMode === 'manual' ? 'active' : ''}" data-rule="respawn" data-val="manual">Manual</button>
              <button class="chip ${r.respawnMode === 'auto' ? 'active' : ''}" data-rule="respawn" data-val="auto">Automática</button>
            </div>
          </div>
          <div class="rule-card-big wide">
            <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;">
              <div class="rule-card-title" style="margin:0;">⏱️ Tiempo de Partida</div>
              ${
                !r.firearmsEnabled && !r.meleeEnabled
                  ? `<span style="font-size:0.88rem;color:#fde047;font-weight:700;">🥊 ¡Modo Puño Limpio activado! (Sin armas)</span>`
                  : ''
              }
            </div>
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
      `;
    } else {
      const isTeams = l.mode === 'teams';
      stageHtml = `
        <div class="char-stage-grid">
          <div class="char-3d-stage" id="preview-drag">
            <div class="lobby-drag-hint">↔ Arrastra (o usa Stick Derecho) para rotar tu personaje</div>
            <div class="hud-pill" style="font-size:0.9rem;">
              ${PLAYER_SUITS.find((s) => s.id === l.playerSuit)?.name ?? 'Cuerpo base'}
            </div>
          </div>
          <div class="char-options-panel">
            <div>
              <div class="sec-title" style="font-size:1.2rem;">🎨 Color Gomoso</div>
              ${
                isTeams
                  ? `<div class="team-lock-banner">
                      🛡️ <b>Modo Equipos activo:</b> el color de todo tu equipo lo elige tu <b>Capitán</b> en la pantalla previa al combate para evitar confusiones. Aquí puedes personalizar libremente tu <b>disfraz</b>.
                    </div>`
                  : `<div class="swatch-row" style="gap:12px;">
                      ${PLAYER_COLORS.map(
                        (c) =>
                          `<button class="swatch lg ${l.playerColor === c.id ? 'active' : ''}" data-color="${c.id}" title="${c.name}" style="background:${c.css}" ${l.playerColor === c.id ? 'data-gp-default' : ''}></button>`
                      ).join('')}
                    </div>`
              }
            </div>
            <div>
              <div class="sec-title" style="font-size:1.2rem;">🎭 Traje / Disfraz</div>
              <div class="suit-cards-grid">
                ${PLAYER_SUITS.map(
                  (s) =>
                    `<button class="suit-card ${l.playerSuit === s.id ? 'active' : ''}" data-suit="${s.id}" ${isTeams && l.playerSuit === s.id ? 'data-gp-default' : ''}>${s.name}</button>`
                ).join('')}
              </div>
            </div>
          </div>
        </div>
      `;
    }

    const tabIdx = LOBBY_TABS.findIndex((t) => t.id === this.lobbyTab);
    const nextTab = LOBBY_TABS[(tabIdx + 1) % LOBBY_TABS.length];

    const el = document.createElement('div');
    el.className = `lobby-shell ${this.lobbyTab === 'character' ? 'char-view' : ''}`;
    el.innerHTML = `
      <div class="lobby-header">
        <button class="arc-btn red sm" data-act="back" data-gp-back>← Volver</button>
        <div class="hud-pill" style="font-size:1.2rem;color:var(--c-yellow)">
          SALA DE PREPARACIÓN <span style="font-size:0.78rem;color:#cbd5e1;font-family:var(--font-body);">(LB / RB cambian de vista)</span>
        </div>
        <button class="arc-btn yellow sm" data-act="settings">⚙️ Ajustes</button>
      </div>

      <div class="lobby-tabs">
        ${LOBBY_TABS.map(
          (t) => `
          <button class="lobby-tab ${this.lobbyTab === t.id ? 'active' : ''}" data-tab="${t.id}">
            <span>${t.icon}</span><span>${t.label}</span>
          </button>`
        ).join('')}
      </div>

      <div class="lobby-stage">${stageHtml}</div>

      <div class="lobby-footer">
        <div class="lobby-summary-pills">
          <div class="summary-badge">Modo: <b>${modeLabels[l.mode]}</b></div>
          <div class="summary-badge">Arena: <b>${activeArena.name}</b></div>
          <div class="summary-badge">Vidas: <b>${r.lives}</b></div>
        </div>
        <div style="display:flex;gap:10px;align-items:center;">
          <button class="arc-btn blue sm" data-act="next-tab">Ir a ${nextTab.label} →</button>
          <button class="arc-btn primary" data-act="start" data-gp-start>
            ${l.mode === 'teams' ? '🛡️ ELEGIR COLORES Y JUGAR' : '⚔️ ¡INICIAR BATALLA!'}
          </button>
        </div>
      </div>
    `;

    // Drag to rotate 3D preview on Character tab
    const dragZone = el.querySelector('#preview-drag') as HTMLElement | null;
    dragZone?.addEventListener('pointerdown', (e) => {
      if ((e.target as HTMLElement).closest('button')) return;
      this.draggingPreview = true;
      this.lastDragX = e.clientX;
    });

    el.querySelectorAll('[data-tab]').forEach((btn) =>
      btn.addEventListener('click', () => {
        this.clickSfx();
        this.setLobbyTab(btn.getAttribute('data-tab') as LobbyTab);
      })
    );
    el.querySelector('[data-act="next-tab"]')?.addEventListener('click', () => {
      this.clickSfx();
      this.setLobbyTab(nextTab.id);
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
      this.launchFromLobby();
    });

    el.querySelectorAll('[data-color]').forEach((btn) =>
      btn.addEventListener('click', () => {
        this.clickSfx();
        l.playerColor = btn.getAttribute('data-color') as PlayerColorId;
        this.engine.refreshLobbyPreview();
        savePreferences(this.engine.settings, l);
        this.renderLobby();
        this.gpNav.onContentRerendered();
      })
    );
    el.querySelectorAll('[data-suit]').forEach((btn) =>
      btn.addEventListener('click', () => {
        this.clickSfx();
        l.playerSuit = btn.getAttribute('data-suit') as typeof l.playerSuit;
        this.engine.refreshLobbyPreview();
        savePreferences(this.engine.settings, l);
        this.renderLobby();
        this.gpNav.onContentRerendered();
      })
    );
    el.querySelectorAll('[data-mode]').forEach((btn) =>
      btn.addEventListener('click', () => {
        this.clickSfx();
        l.mode = btn.getAttribute('data-mode') as GameMode;
        this.renderLobby();
        this.gpNav.onContentRerendered();
      })
    );
    el.querySelectorAll('[data-teamsize]').forEach((btn) =>
      btn.addEventListener('click', () => {
        this.clickSfx();
        l.teamSize = Number(btn.getAttribute('data-teamsize'));
        this.renderLobby();
        this.gpNav.onContentRerendered();
      })
    );
    el.querySelectorAll('[data-diff]').forEach((btn) =>
      btn.addEventListener('click', () => {
        this.clickSfx();
        l.botDifficulty = btn.getAttribute('data-diff') as typeof l.botDifficulty;
        this.renderLobby();
        this.gpNav.onContentRerendered();
      })
    );
    el.querySelectorAll('[data-localcount]').forEach((btn) =>
      btn.addEventListener('click', () => {
        this.clickSfx();
        l.localPlayerCount = Number(btn.getAttribute('data-localcount'));
        this.renderLobby();
        this.gpNav.onContentRerendered();
      })
    );
    el.querySelectorAll('[data-arena]').forEach((btn) =>
      btn.addEventListener('click', () => {
        this.clickSfx();
        l.arena = btn.getAttribute('data-arena') as typeof l.arena;
        this.renderLobby();
        this.gpNav.onContentRerendered();
      })
    );
    el.querySelectorAll('[data-rule]').forEach((node) => {
      const rule = node.getAttribute('data-rule');
      if (rule === 'lives') {
        node.addEventListener('input', () => {
          r.lives = Number((node as HTMLInputElement).value);
          this.renderLobby();
          this.gpNav.onContentRerendered();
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
          this.gpNav.onContentRerendered();
        });
      }
    });
    el.querySelectorAll('[data-lives-delta]').forEach((btn) =>
      btn.addEventListener('click', () => {
        this.clickSfx();
        r.lives = Math.max(1, Math.min(99, r.lives + Number(btn.getAttribute('data-lives-delta'))));
        this.renderLobby();
        this.gpNav.onContentRerendered();
      })
    );

    this.root.innerHTML = '';
    this.root.appendChild(el);
  }

  private renderTeamSelect(): void {
    const draft = this.engine.teamDraft;
    const cap1 = draft.captains.find((c) => c.team === 1);
    const cap2 = draft.captains.find((c) => c.team === 2);
    const c1Def = cap1?.color ? getColorDef(cap1.color) : null;
    const c2Def = cap2?.color ? getColorDef(cap2.color) : null;

    this.lastDraftSig = `${cap1?.color ?? 'none'}|${cap1?.confirmed}|${cap2?.color ?? 'none'}|${cap2?.confirmed}`;

    const el = document.createElement('div');
    el.className = 'draft-screen';
    el.innerHTML = `
      <div style="width:min(880px,95vw);display:flex;align-items:center;justify-content:space-between;gap:12px;">
        <button class="arc-btn red sm" data-act="back" data-gp-back>← Volver</button>
        <div style="text-align:center;">
          <div class="logo-badge" style="margin-bottom:4px;">SELECCIÓN DE CAPITANES</div>
          <h2 class="arcade-panel-title" style="font-size:clamp(1.3rem,2.5vw,1.9rem);">Elige el Color de tu Equipo</h2>
        </div>
        <div class="hud-pill hud-timer" id="draft-timer">${Math.ceil(draft.timeRemaining)}s</div>
      </div>

      <div class="draft-captains">
        <div class="draft-card" style="border-color:${c1Def ? c1Def.css : 'var(--c-yellow)'};">
          <div class="sec-title" style="margin:0;font-size:1.2rem;">👑 ${cap1?.label ?? 'Equipo 1'}</div>
          <div style="width:68px;height:68px;border-radius:50%;border:4px solid var(--c-ink);background:${c1Def ? c1Def.css : '#332a57'};box-shadow:0 4px 0 var(--c-ink);"></div>
          <div style="font-weight:700;font-size:1rem;">
            ${c1Def ? `Color elegido: <b style="color:${c1Def.css}">${c1Def.name}</b>` : 'Esperando tu elección...'}
          </div>
          <div style="font-size:0.82rem;color:#cbd5e1;">
            Todos tus aliados usarán este color (conservando su disfraz).
          </div>
        </div>

        <div class="draft-card" style="border-color:${c2Def ? c2Def.css : 'rgba(255,255,255,0.2)'};">
          <div class="sec-title" style="margin:0;font-size:1.2rem;">🤖 ${cap2?.label ?? 'Equipo 2'}</div>
          <div style="width:68px;height:68px;border-radius:50%;border:4px solid var(--c-ink);background:${c2Def ? c2Def.css : '#332a57'};box-shadow:0 4px 0 var(--c-ink);"></div>
          <div style="font-weight:700;font-size:1rem;">
            ${c2Def ? `Bloqueó: <b style="color:${c2Def.css}">${c2Def.name}</b> 🔒` : 'Eligiendo color rival...'}
          </div>
          <div style="font-size:0.82rem;color:#cbd5e1;">
            Los colores elegidos se bloquean al instante para evitar solapamientos.
          </div>
        </div>
      </div>

      <div class="draft-swatches">
        ${PLAYER_COLORS.map((c) => {
          const lockedByOther = cap2?.color === c.id;
          const selectedByMe = cap1?.color === c.id;
          return `
            <button
              class="draft-color-btn ${selectedByMe ? 'selected' : ''} ${lockedByOther ? 'locked-other' : ''}"
              data-draft-color="${c.id}"
              style="background:${c.css};"
              ${lockedByOther ? 'disabled' : ''}
              ${selectedByMe || (!cap1?.color && !lockedByOther && c.id === 'blue') ? 'data-gp-default' : ''}
            >
              ${c.name}
              <span class="draft-lock-tag">
                ${selectedByMe ? '✓ TU EQUIPO' : lockedByOther ? '🔒 BLOQUEADO (RIVAL)' : 'DISPONIBLE'}
              </span>
            </button>
          `;
        }).join('')}
      </div>

      <div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap;justify-content:center;">
        <button class="arc-btn primary" data-act="confirm-draft" data-gp-start>
          ${cap1?.color ? '✅ Confirmar Color e Iniciar Batalla' : '🎲 Elegir Automático e Iniciar'}
        </button>
      </div>
    `;

    el.querySelector('[data-act="back"]')?.addEventListener('click', () => {
      this.clickSfx();
      this.engine.setScreen('lobby');
    });
    el.querySelectorAll('[data-draft-color]').forEach((btn) =>
      btn.addEventListener('click', () => {
        const col = btn.getAttribute('data-draft-color') as PlayerColorId;
        this.engine.pickTeamCaptainColor(1, col);
      })
    );
    el.querySelector('[data-act="confirm-draft"]')?.addEventListener('click', () => {
      this.clickSfx();
      this.engine.confirmTeamCaptainPick(1);
    });

    this.root.innerHTML = '';
    this.root.appendChild(el);
    this.draftTimerEl = el.querySelector('#draft-timer');
    this.gpNav.onContentRerendered();
  }

  private updateTeamDraftView(draft: TeamDraftState): void {
    if (this.engine.screen !== 'team_select') return;
    const cap1 = draft.captains.find((c) => c.team === 1);
    const cap2 = draft.captains.find((c) => c.team === 2);
    const sig = `${cap1?.color ?? 'none'}|${cap1?.confirmed}|${cap2?.color ?? 'none'}|${cap2?.confirmed}`;
    if (sig !== this.lastDraftSig) {
      this.renderTeamSelect();
      return;
    }
    if (this.draftTimerEl) {
      this.draftTimerEl.textContent = `${Math.ceil(draft.timeRemaining)}s`;
    }
  }

  private renderSettings(): void {
    const s = this.engine.settings;
    const el = document.createElement('div');
    el.className = 'arcade-overlay';
    el.innerHTML = `
      <div class="arcade-panel">
        <div class="arcade-panel-header">
          <h2 class="arcade-panel-title">Configuración General</h2>
          <button class="arc-btn red sm" data-act="close" data-gp-back>✕</button>
        </div>
        <div class="arcade-panel-body">
          <div class="setting-row">
            <span>Sensibilidad Ratón (${s.mouseSensitivity.toFixed(1)}x)</span>
            <input type="range" min="0.2" max="2.5" step="0.1" value="${s.mouseSensitivity}" data-set="mouse" data-gp-default />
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
            <span>Pantalla Completa y Permisos</span>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button class="arc-btn blue sm" data-act="fullscreen">Pantalla Completa</button>
              <button class="arc-btn sm" style="background:#334155;" data-act="permissions">🔒 Permisos</button>
            </div>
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
    el.querySelector('[data-act="permissions"]')?.addEventListener('click', () => {
      this.clickSfx();
      this.showPermissionsModal = true;
      this.renderScreen(this.engine.screen);
    });
    el.querySelector('[data-set="invertY"]')?.addEventListener('click', () => {
      this.clickSfx();
      s.invertY = !s.invertY;
      this.renderSettings();
      this.gpNav.onContentRerendered();
    });
    el.querySelectorAll('[data-qual]').forEach((b) =>
      b.addEventListener('click', () => {
        this.clickSfx();
        s.graphicsQuality = b.getAttribute('data-qual') as typeof s.graphicsQuality;
        this.engine.applyGraphicsQuality();
        this.renderSettings();
        this.gpNav.onContentRerendered();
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
        // Update adjacent label without destroying the focused range input
        const label = inp.previousElementSibling;
        if (label) {
          if (key === 'mouse') label.textContent = `Sensibilidad Ratón (${s.mouseSensitivity.toFixed(1)}x)`;
          if (key === 'gp') label.textContent = `Sensibilidad Mando (${s.gamepadSensitivity.toFixed(1)}x)`;
          if (key === 'master') label.textContent = `Volumen Maestro (${Math.round(s.masterVolume * 100)}%)`;
          if (key === 'music') label.textContent = `Volumen Música (${Math.round(s.musicVolume * 100)}%)`;
          if (key === 'sfx') label.textContent = `Volumen Efectos SFX (${Math.round(s.sfxVolume * 100)}%)`;
        }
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
          <button class="arc-btn red sm" data-act="close" data-gp-back>✕</button>
        </div>
        <div class="arcade-panel-body">
          <div class="sec-title">Teclado y Ratón (PC)</div>
          <div class="rules-grid">
            <div class="rule-item"><span class="rule-label">WASD</span><span>Moverse</span></div>
            <div class="rule-item"><span class="rule-label">Ratón</span><span>Cámara en 1ª Persona</span></div>
            <div class="rule-item"><span class="rule-label">Espacio</span><span>Saltar / Revivir / Levantarse (Noqueo)</span></div>
            <div class="rule-item"><span class="rule-label">Shift / Ctrl o C</span><span>Correr / Agacharse</span></div>
            <div class="rule-item"><span class="rule-label">Clic Izquierdo</span><span>Golpear / Disparar / Lanzar rival</span></div>
            <div class="rule-item"><span class="rule-label">Clic Derecho</span><span>Agarrar rival / Golpe cargado</span></div>
            <div class="rule-item"><span class="rule-label">Tecla E / Tecla G</span><span>Recoger arma / Lanzar arma</span></div>
            <div class="rule-item"><span class="rule-label">Tecla L</span><span>Bloquear / Desbloquear Ratón</span></div>
            <div class="rule-item"><span class="rule-label">Tab / ESC</span><span>Puntuaciones / Pausa</span></div>
          </div>
          <div class="sec-title">Mandos / Gamepads (Menús y Partida 1-4 Jugadores)</div>
          <div class="rules-grid">
            <div class="rule-item"><span class="rule-label">Stick Izq / D-Pad</span><span>Moverse / Navegar menús</span></div>
            <div class="rule-item"><span class="rule-label">Stick Derecho</span><span>Girar cámara / Rotar personaje</span></div>
            <div class="rule-item"><span class="rule-label">R2 / L2</span><span>Atacar-Disparar / Agarrar</span></div>
            <div class="rule-item"><span class="rule-label">A / B / X / Y</span><span>Saltar-Revivir / Agachar / Recoger / Lanzar</span></div>
            <div class="rule-item"><span class="rule-label">LB / RB</span><span>Cambiar de vista en Lobby</span></div>
            <div class="rule-item"><span class="rule-label">Select / Start</span><span>Bloquear Ratón / Pausa</span></div>
          </div>
        </div>
        <div class="arcade-panel-footer">
          <button class="arc-btn primary sm" data-act="close" data-gp-default>¡Entendido!</button>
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
                <button class="arc-btn blue sm" data-act="toggle-rules" data-gp-back data-gp-default>← Volver a Pausa</button>`
              : `<button class="arc-btn primary" data-act="resume" data-gp-default data-gp-back data-gp-start>Reanudar</button>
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
      this.gpNav.onContentRerendered();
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
          <button class="arc-btn primary" data-act="rematch" data-gp-default data-gp-start>Revancha</button>
          <button class="arc-btn blue" data-act="menu" data-gp-back>Volver al Menú</button>
        </div>
      </div>
    `;
    el.querySelector('[data-act="rematch"]')?.addEventListener('click', () => {
      this.clickSfx();
      this.launchFromLobby();
    });
    el.querySelector('[data-act="menu"]')?.addEventListener('click', () => {
      this.clickSfx();
      this.engine.setScreen('title');
    });
    this.root.appendChild(el);
  }

  /**
   * Builds a persistent HUD DOM skeleton ONCE per match.
   * Listeners stay attached across frames so buttons like "Revivir", "Pausa" and
   * "Bloquear/Desbloquear Ratón" always respond reliably on the very first click.
   */
  private renderPlayingHud(): void {
    const hud = document.createElement('div');
    hud.className = 'hud-root';
    hud.innerHTML = `
      <div data-ref="splitOverlay"></div>

      <div class="hud-top-bar">
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
          <button class="arc-btn sm interactive" data-act="pause" style="min-height:38px;padding:6px 12px;" title="Pausa (ESC / Start)">⏸</button>
          <div class="hud-pill">❤️ Vidas: <span data-ref="livesVal" style="color:var(--c-yellow)">0</span></div>
          <button
            class="lock-toggle-btn unlocked"
            data-act="toggle-lock"
            data-ref="lockBtn"
            title="Alterna el bloqueo del ratón para controlar la cámara o liberar el cursor (Tecla L o botón Select en mando)"
          >🔓 Ratón Libre [L / Select]</button>
        </div>
        <div class="hud-pill hud-timer" data-ref="timerPill">00:00</div>
        <div class="hud-killfeed" data-ref="killfeed"></div>
      </div>

      <div class="crosshair" data-ref="crosshair" style="display:none;"></div>
      <div class="charge-ring" data-ref="chargeRing" style="display:none;"></div>
      <div class="dmg-ring" data-ref="dmgRing" style="opacity:0;"></div>
      <div class="pointer-hint" data-act="lock" data-ref="pointerHint" style="display:none;">
        🖱️ Haz clic o pulsa [L] / [Select] para bloquear el ratón • ESC: Pausa
      </div>
      <div class="prompt-banner" data-ref="promptBanner" style="display:none;"></div>

      <div class="tutorial-box" data-ref="tutorialBox" style="display:none;">
        <div data-ref="tutorialText" style="font-size:0.92rem;font-weight:700;color:#fef08a;"></div>
        <button class="arc-btn red sm" data-act="skip-tut" data-ref="tutorialSkipBtn">Omitir</button>
      </div>

      <div class="ko-overlay" data-ref="koOverlay" style="display:none;">
        <div class="ko-title" data-ref="koTitle">¡NOQUEADO!</div>
        <div class="ko-bar-track">
          <div class="ko-bar-fill" data-ref="koBarFill" style="width:0%"></div>
        </div>
        <div class="ko-help" data-ref="koHelp" style="display:none;">¡Presiona botones rápidamente para levantarte!</div>
      </div>

      <div class="death-overlay" data-ref="deathOverlay" style="display:none;">
        <h2 class="death-title">Has muerto! ☠</h2>
        <button class="arc-btn primary" data-act="revive" data-ref="reviveBtn" style="display:none;">Revivir</button>
        <div class="hud-pill" data-ref="deathAutoPill" style="display:none;">Reapareciendo...</div>
        <div class="hud-pill" data-ref="deathNoLivesPill" style="display:none;color:#fb7185;">Sin vidas restantes — Esperando fin de partida</div>
      </div>

      <div class="arcade-overlay" data-ref="scoreboardOverlay" style="display:none;background:rgba(15,12,28,0.55);pointer-events:none;">
        <div class="arcade-panel" style="width:min(620px,92vw);">
          <div class="arcade-panel-header"><h2 class="arcade-panel-title">Tabla de Puntuaciones</h2></div>
          <div class="arcade-panel-body">
            <table class="score-table">
              <thead><tr><th>Jugador</th><th>Elim.</th><th>Noqueos</th><th>Vidas</th></tr></thead>
              <tbody data-ref="scoreboardBody"></tbody>
            </table>
          </div>
        </div>
      </div>

      <div class="hud-bottom-left">
        <div class="bar-wrap">
          <div class="bar-head"><span>SALUD</span><span data-ref="hpText">100/100</span></div>
          <div class="bar-track"><div class="bar-fill hp" data-ref="hpFill" style="width:100%"></div></div>
        </div>
        <div class="bar-wrap">
          <div class="bar-head"><span data-ref="stunLabel">ATURDIMIENTO</span><span data-ref="stunText">0%</span></div>
          <div class="bar-track"><div class="bar-fill stun" data-ref="stunFill" style="width:0%"></div></div>
        </div>
      </div>

      <div class="hud-bottom-right">
        <div class="weapon-card">
          <div class="weapon-name" data-ref="weaponName">Puños Elásticos</div>
          <div class="weapon-meta" data-ref="weaponMeta">Clic Izq: Puño • Clic Der: Agarre / Cargado</div>
        </div>
      </div>
    `;

    const q = <T extends HTMLElement>(ref: string) => hud.querySelector(`[data-ref="${ref}"]`) as T;
    this.hudRefs = {
      splitOverlay: q('splitOverlay'),
      livesVal: q('livesVal'),
      lockBtn: q<HTMLButtonElement>('lockBtn'),
      timerPill: q('timerPill'),
      killfeed: q('killfeed'),
      crosshair: q('crosshair'),
      chargeRing: q('chargeRing'),
      dmgRing: q('dmgRing'),
      pointerHint: q('pointerHint'),
      promptBanner: q('promptBanner'),
      tutorialBox: q('tutorialBox'),
      tutorialText: q('tutorialText'),
      tutorialSkipBtn: q<HTMLButtonElement>('tutorialSkipBtn'),
      koOverlay: q('koOverlay'),
      koTitle: q('koTitle'),
      koBarFill: q('koBarFill'),
      koHelp: q('koHelp'),
      deathOverlay: q('deathOverlay'),
      reviveBtn: q<HTMLButtonElement>('reviveBtn'),
      deathAutoPill: q('deathAutoPill'),
      deathNoLivesPill: q('deathNoLivesPill'),
      scoreboardOverlay: q('scoreboardOverlay'),
      scoreboardBody: q('scoreboardBody'),
      hpText: q('hpText'),
      hpFill: q('hpFill'),
      stunLabel: q('stunLabel'),
      stunText: q('stunText'),
      stunFill: q('stunFill'),
      weaponName: q('weaponName'),
      weaponMeta: q('weaponMeta'),
    };

    hud.querySelector('[data-act="pause"]')?.addEventListener('click', () => {
      this.clickSfx();
      this.engine.pauseGame();
    });
    hud.querySelector('[data-act="toggle-lock"]')?.addEventListener('click', () => {
      this.clickSfx();
      this.engine.togglePointerLock();
    });
    hud.querySelector('[data-act="revive"]')?.addEventListener('click', () => {
      this.clickSfx();
      this.engine.manualRevivePlayer(0);
    });
    hud.querySelector('[data-act="skip-tut"]')?.addEventListener('click', () => {
      this.clickSfx();
      this.engine.skipTutorial();
    });
    hud.querySelector('[data-act="lock"]')?.addEventListener('click', () => {
      this.engine.audio.unlock();
      this.engine.requestPointerLock();
    });

    this.hudContainer = hud;
    this.root.appendChild(hud);
  }

  private updateHud(snap: HudSnapshot): void {
    if (!this.hudContainer || !this.hudRefs || this.engine.screen !== 'playing') return;
    const r = this.hudRefs;

    const unlimited = this.engine.lobby.rules.matchTimeSeconds === 0 || this.engine.lobby.mode === 'tutorial';
    const isTouch = window.matchMedia('(pointer: coarse)').matches;

    if (snap.localSplitCount !== this.lastSplitCount) {
      this.lastSplitCount = snap.localSplitCount;
      r.splitOverlay.innerHTML =
        snap.localSplitCount === 2
          ? `<div class="split-grid-2"><div class="split-line-v"></div></div>`
          : snap.localSplitCount > 2
          ? `<div class="split-grid-2"><div class="split-line-v"></div><div class="split-line-h"></div></div>`
          : '';
    }

    r.livesVal.textContent = String(snap.lives);

    // Mouse lock toggle button visibility & state
    const showLockControl = this.engine.lobby.mode !== 'local' && !isTouch;
    r.lockBtn.style.display = showLockControl ? 'inline-flex' : 'none';
    if (showLockControl) {
      r.lockBtn.className = `lock-toggle-btn ${snap.pointerLocked ? 'locked' : 'unlocked'}`;
      r.lockBtn.textContent = snap.pointerLocked
        ? '🔒 Ratón Bloqueado [L / Select]'
        : '🔓 Ratón Libre [L / Select]';
    }

    // Timer
    r.timerPill.textContent = snap.suddenDeath ? '⚡ MUERTE SÚBITA' : formatTimer(snap.timerSeconds, unlimited);
    r.timerPill.style.color = snap.suddenDeath ? '#ff4d5e' : '';
    r.timerPill.style.borderColor = snap.suddenDeath ? '#ff4d5e' : '';

    // Killfeed (update only when changed)
    const kfSig = snap.killfeed.map((k) => k.id).join(',');
    if (kfSig !== this.lastKillfeedSig) {
      this.lastKillfeedSig = kfSig;
      r.killfeed.innerHTML = snap.killfeed
        .map((k) => `<div class="kf-item" style="border-left-color:${k.color}">${k.text}</div>`)
        .join('');
    }

    // Alive 1P center overlays
    const showAliveCenter = !snap.isDead && !snap.isKnockedOut && snap.localSplitCount === 1;
    r.crosshair.style.display = showAliveCenter ? 'block' : 'none';
    if (showAliveCenter) {
      r.crosshair.className = `crosshair ${snap.targetingEnemy ? 'target' : ''} ${snap.hitMarkerAlpha > 0.15 ? 'hit' : ''}`;
    }

    if (showAliveCenter && snap.chargeRatio > 0.05) {
      const ringScale = (0.72 + snap.chargeRatio * 0.62).toFixed(2);
      r.chargeRing.style.display = 'block';
      r.chargeRing.style.opacity = (0.35 + snap.chargeRatio * 0.65).toFixed(2);
      r.chargeRing.style.transform = `translate(-50%,-50%) scale(${ringScale})`;
    } else {
      r.chargeRing.style.display = 'none';
    }

    if (showAliveCenter && snap.damageIndicatorAlpha > 0.05) {
      const dmgRot = snap.damageIndicatorAngle !== null ? (snap.damageIndicatorAngle * 180) / Math.PI : 0;
      r.dmgRing.style.opacity = snap.damageIndicatorAlpha.toFixed(2);
      r.dmgRing.style.transform = `rotate(${dmgRot.toFixed(0)}deg)`;
    } else {
      r.dmgRing.style.opacity = '0';
    }

    const showPointerHint = showAliveCenter && !snap.pointerLocked && showLockControl;
    r.pointerHint.style.display = showPointerHint ? 'block' : 'none';

    if (showAliveCenter && snap.grabbingName) {
      r.promptBanner.style.display = 'block';
      r.promptBanner.textContent = `💪 Agarrando a ${snap.grabbingName} — ¡Clic Izq. para LANZAR!`;
    } else if (showAliveCenter && snap.pickupPrompt) {
      r.promptBanner.style.display = 'block';
      r.promptBanner.textContent = snap.pickupPrompt;
    } else {
      r.promptBanner.style.display = 'none';
    }

    // Tutorial banner
    if (this.engine.lobby.mode === 'tutorial') {
      r.tutorialBox.style.display = 'flex';
      r.tutorialText.textContent = snap.tutorialDone
        ? '🎉 ¡Tutorial Completado! Ya dominas Epic Crazy Arms Battles.'
        : snap.tutorialText;
      r.tutorialSkipBtn.textContent = snap.tutorialDone ? 'Finalizar' : 'Omitir';
    } else {
      r.tutorialBox.style.display = 'none';
    }

    // Knockout overlay
    if (snap.isKnockedOut) {
      const birdsStr = '🐤'.repeat(Math.max(1, snap.koBirds));
      r.koOverlay.style.display = 'block';
      r.koTitle.textContent = `¡NOQUEADO! ${birdsStr} — ${snap.koTimer.toFixed(1)}s`;
      r.koBarFill.className = `ko-bar-fill ${snap.koFalseHopeShake ? 'shake' : ''}`;
      r.koBarFill.style.width = `${Math.min(100, snap.koReviveProgress).toFixed(1)}%`;
      r.koHelp.style.display = snap.koShowHelp ? 'block' : 'none';
    } else {
      r.koOverlay.style.display = 'none';
    }

    // Death overlay (persistent button — 1 click / Space / Gamepad A works immediately!)
    if (snap.isDead) {
      r.deathOverlay.style.display = 'flex';
      if (snap.canRevive) {
        r.reviveBtn.style.display = 'inline-flex';
        r.reviveBtn.textContent = `Revivir (${snap.lives} vidas) • [Espacio / A]`;
        r.deathAutoPill.style.display = 'none';
        r.deathNoLivesPill.style.display = 'none';
      } else if (snap.lives > 0) {
        r.reviveBtn.style.display = 'none';
        r.deathAutoPill.style.display = 'inline-flex';
        r.deathAutoPill.textContent = `Reapareciendo en ${snap.autoRespawnTimer.toFixed(1)}s...`;
        r.deathNoLivesPill.style.display = 'none';
      } else {
        r.reviveBtn.style.display = 'none';
        r.deathAutoPill.style.display = 'none';
        r.deathNoLivesPill.style.display = 'inline-flex';
      }
    } else {
      r.deathOverlay.style.display = 'none';
    }

    // Scoreboard
    if (this.engine.scoreboardOpen) {
      r.scoreboardOverlay.style.display = 'flex';
      r.scoreboardBody.innerHTML = snap.scoreboard
        .map(
          (s) =>
            `<tr><td><span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:${getColorDef(s.colorId).css};margin-right:6px;"></span><b>${s.name}</b></td><td>${s.eliminations}</td><td>${s.knockoutsCaused}</td><td>${s.livesRemaining}</td></tr>`
        )
        .join('');
    } else {
      r.scoreboardOverlay.style.display = 'none';
    }

    // Bottom bars & weapon card
    r.hpText.textContent = `${snap.health}/${snap.maxHealth}`;
    r.hpFill.className = `bar-fill hp ${snap.health < 30 ? 'low' : ''}`;
    r.hpFill.style.width = `${(snap.health / snap.maxHealth) * 100}%`;

    r.stunLabel.textContent = `ATURDIMIENTO ${snap.koBirds > 0 ? '🐤'.repeat(snap.koBirds) : ''}`;
    r.stunText.textContent = `${snap.stun}%`;
    r.stunFill.style.width = `${(snap.stun / snap.maxStun) * 100}%`;

    r.weaponName.textContent = snap.weaponName;
    r.weaponMeta.textContent =
      snap.weaponCategory === 'ranged'
        ? `Munición: ${snap.ammo} / ${snap.maxAmmo} • [G] Lanzar`
        : snap.weaponCategory === 'melee'
        ? `Arma Blanca (Noqueo) • [G] Lanzar`
        : `Clic Izq: Puño • Clic Der: Agarre / Cargado`;
  }
}
