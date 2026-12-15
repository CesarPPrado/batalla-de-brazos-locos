export interface GamepadNavCallbacks {
  onShoulderTab?: (dir: -1 | 1) => void;
  onRotatePreview?: (deltaX: number) => void;
  onNavigateSfx?: () => void;
}

type Direction = 'up' | 'down' | 'left' | 'right';

export class GamepadMenuNavigator {
  private root: HTMLElement;
  private callbacks: GamepadNavCallbacks;
  private activeEl: HTMLElement | null = null;
  private lastFocusKey: string | null = null;
  private prevButtons = new Map<number, boolean>();
  private navHoldDir: Direction | null = null;
  private navRepeatTimer = 0;
  private screenCooldown = 0;
  private usingGamepad = false;

  constructor(root: HTMLElement, callbacks: GamepadNavCallbacks = {}) {
    this.root = root;
    this.callbacks = callbacks;

    window.addEventListener('pointermove', () => {
      if (this.usingGamepad) {
        this.usingGamepad = false;
        this.clearFocusVisual();
      }
    });
  }

  public onScreenChanged(resetFocus = true): void {
    this.screenCooldown = 0.22;
    this.navHoldDir = null;
    this.navRepeatTimer = 0;
    this.syncCurrentButtons();
    if (resetFocus) {
      this.activeEl = null;
      this.lastFocusKey = null;
    }
    if (this.usingGamepad) {
      this.restoreOrPickDefaultFocus();
    }
  }

  public onContentRerendered(): void {
    if (!this.usingGamepad) return;
    this.restoreOrPickDefaultFocus();
  }

  public update(dt: number, enabled: boolean): void {
    const gps = navigator.getGamepads ? navigator.getGamepads() : [];
    const activeGps: Gamepad[] = [];
    for (const g of gps) {
      if (g && g.connected) activeGps.push(g);
    }
    if (activeGps.length === 0) return;

    if (!enabled) {
      this.syncButtonsFromList(activeGps);
      return;
    }

    if (this.screenCooldown > 0) {
      this.screenCooldown = Math.max(0, this.screenCooldown - dt);
      this.syncButtonsFromList(activeGps);
      return;
    }

    // Aggregate inputs from any connected gamepad (so any player's controller can drive menus)
    let dir: Direction | null = null;
    let rightStickX = 0;
    const pressedNow = new Map<number, boolean>();
    const watchBtns = [0, 1, 4, 5, 9, 12, 13, 14, 15];
    for (const idx of watchBtns) pressedNow.set(idx, false);

    for (const gp of activeGps) {
      for (const idx of watchBtns) {
        if (gp.buttons[idx]?.pressed) pressedNow.set(idx, true);
      }
      const lx = gp.axes[0] ?? 0;
      const ly = gp.axes[1] ?? 0;
      const rx = gp.axes[2] ?? 0;
      if (Math.abs(rx) > 0.22) rightStickX += rx;

      if (!dir) {
        if (gp.buttons[12]?.pressed || ly < -0.5) dir = 'up';
        else if (gp.buttons[13]?.pressed || ly > 0.5) dir = 'down';
        else if (gp.buttons[14]?.pressed || lx < -0.5) dir = 'left';
        else if (gp.buttons[15]?.pressed || lx > 0.5) dir = 'right';
      }
    }

    if (Math.abs(rightStickX) > 0.22) {
      this.callbacks.onRotatePreview?.(rightStickX * dt);
    }

    const justPressed = (btn: number): boolean =>
      Boolean(pressedNow.get(btn)) && !Boolean(this.prevButtons.get(btn));

    // Directional navigation with initial delay + smooth repeat
    if (dir) {
      this.usingGamepad = true;
      if (dir !== this.navHoldDir) {
        this.navHoldDir = dir;
        this.navRepeatTimer = 0.28;
        this.handleDirection(dir);
      } else {
        this.navRepeatTimer -= dt;
        if (this.navRepeatTimer <= 0) {
          this.navRepeatTimer = 0.13;
          this.handleDirection(dir);
        }
      }
    } else {
      this.navHoldDir = null;
      this.navRepeatTimer = 0;
    }

    // A (0): Activate focused element
    if (justPressed(0)) {
      this.usingGamepad = true;
      if (!this.activeEl || !this.activeEl.isConnected) {
        this.restoreOrPickDefaultFocus();
      }
      if (this.activeEl && this.activeEl.isConnected) {
        this.lastFocusKey = this.getElementKey(this.activeEl);
        this.activeEl.click();
      }
    }

    // B (1): Back / Close / Resume
    if (justPressed(1)) {
      this.usingGamepad = true;
      const backBtn = this.root.querySelector<HTMLElement>(
        '[data-gp-back], [data-act="close"], [data-act="back"], [data-act="resume"], [data-act="menu"]'
      );
      backBtn?.click();
    }

    // LB (4) / RB (5): Switch tabs
    if (justPressed(4)) {
      this.usingGamepad = true;
      this.callbacks.onShoulderTab?.(-1);
    }
    if (justPressed(5)) {
      this.usingGamepad = true;
      this.callbacks.onShoulderTab?.(1);
    }

    // Start (9): Primary start / confirm / resume action
    if (justPressed(9)) {
      this.usingGamepad = true;
      const startBtn = this.root.querySelector<HTMLElement>(
        '[data-gp-start], [data-act="start"], [data-act="resume"], [data-act="confirm-draft"], [data-act="play"]'
      );
      startBtn?.click();
    }

    for (const [k, v] of pressedNow) {
      this.prevButtons.set(k, v);
    }
  }

  private syncCurrentButtons(): void {
    const gps = navigator.getGamepads ? navigator.getGamepads() : [];
    const active: Gamepad[] = [];
    for (const g of gps) if (g && g.connected) active.push(g);
    this.syncButtonsFromList(active);
  }

  private syncButtonsFromList(activeGps: Gamepad[]): void {
    const watchBtns = [0, 1, 4, 5, 9, 12, 13, 14, 15];
    for (const idx of watchBtns) {
      let down = false;
      for (const gp of activeGps) {
        if (gp.buttons[idx]?.pressed) {
          down = true;
          break;
        }
      }
      this.prevButtons.set(idx, down);
    }
  }

  private getFocusableElements(): HTMLElement[] {
    // If a modal overlay is open inside root, restrict focus strictly to the top-most modal
    const overlays = this.root.querySelectorAll<HTMLElement>('.arcade-overlay');
    const scope: HTMLElement = overlays.length > 0 ? overlays[overlays.length - 1] : this.root;
    const raw = scope.querySelectorAll<HTMLElement>(
      'button:not([disabled]):not(.disabled), input[type="range"]:not([disabled]), [data-gp-focusable="true"]'
    );
    const list: HTMLElement[] = [];
    for (const el of raw) {
      const rect = el.getBoundingClientRect();
      if (rect.width > 4 && rect.height > 4 && el.offsetParent !== null) {
        list.push(el);
      }
    }
    return list;
  }

  private getElementKey(el: HTMLElement): string | null {
    const attrs = [
      'data-gp-id',
      'data-act',
      'data-tab',
      'data-mode',
      'data-arena',
      'data-color',
      'data-suit',
      'data-diff',
      'data-teamsize',
      'data-localcount',
      'data-draft-color',
      'data-set',
      'data-qual',
      'data-lives-delta',
    ];
    for (const a of attrs) {
      const v = el.getAttribute(a);
      if (v !== null) return `${a}:${v}`;
    }
    const rule = el.getAttribute('data-rule');
    if (rule) return `rule:${rule}:${el.getAttribute('data-val') ?? ''}`;
    return null;
  }

  private restoreOrPickDefaultFocus(): void {
    const list = this.getFocusableElements();
    if (list.length === 0) {
      this.activeEl = null;
      return;
    }

    if (this.lastFocusKey) {
      const match = list.find((el) => this.getElementKey(el) === this.lastFocusKey);
      if (match) {
        this.setFocus(match);
        return;
      }
    }

    const preferred =
      list.find((el) => el.hasAttribute('data-gp-default')) ??
      list.find((el) => el.classList.contains('active')) ??
      list.find((el) => el.classList.contains('primary')) ??
      list[0];
    this.setFocus(preferred);
  }

  private handleDirection(dir: Direction): void {
    const list = this.getFocusableElements();
    if (list.length === 0) return;

    if (!this.activeEl || !this.activeEl.isConnected || !list.includes(this.activeEl)) {
      this.restoreOrPickDefaultFocus();
      this.callbacks.onNavigateSfx?.();
      return;
    }

    // If focused element is a range slider, Left/Right adjusts value cleanly!
    if (this.activeEl instanceof HTMLInputElement && this.activeEl.type === 'range' && (dir === 'left' || dir === 'right')) {
      const step = Number(this.activeEl.step) || 1;
      const min = Number(this.activeEl.min);
      const max = Number(this.activeEl.max);
      const cur = Number(this.activeEl.value);
      const next = Math.max(min, Math.min(max, cur + (dir === 'right' ? step : -step)));
      if (next !== cur) {
        this.activeEl.value = String(Math.round(next * 1000) / 1000);
        this.activeEl.dispatchEvent(new Event('input', { bubbles: true }));
        this.callbacks.onNavigateSfx?.();
      }
      return;
    }

    const curRect = this.activeEl.getBoundingClientRect();
    const cx = curRect.left + curRect.width / 2;
    const cy = curRect.top + curRect.height / 2;

    let best: HTMLElement | null = null;
    let bestScore = Infinity;

    for (const cand of list) {
      if (cand === this.activeEl) continue;
      const r = cand.getBoundingClientRect();
      const tx = r.left + r.width / 2;
      const ty = r.top + r.height / 2;
      const dx = tx - cx;
      const dy = ty - cy;

      let primary = 0;
      let secondary = 0;
      if (dir === 'right') {
        if (dx <= 6) continue;
        primary = dx;
        secondary = Math.abs(dy);
      } else if (dir === 'left') {
        if (dx >= -6) continue;
        primary = -dx;
        secondary = Math.abs(dy);
      } else if (dir === 'down') {
        if (dy <= 6) continue;
        primary = dy;
        secondary = Math.abs(dx);
      } else {
        if (dy >= -6) continue;
        primary = -dy;
        secondary = Math.abs(dx);
      }

      // Strongly prefer aligned elements along the movement axis
      const score = primary + secondary * 2.4;
      if (score < bestScore) {
        bestScore = score;
        best = cand;
      }
    }

    if (!best && list.length > 1) {
      // Gentle wrap-around in DOM order
      const idx = list.indexOf(this.activeEl);
      const step = dir === 'right' || dir === 'down' ? 1 : -1;
      best = list[(idx + step + list.length) % list.length];
    }

    if (best && best !== this.activeEl) {
      this.setFocus(best);
      this.callbacks.onNavigateSfx?.();
    }
  }

  private clearFocusVisual(): void {
    this.root.querySelectorAll('.gp-focus').forEach((el) => el.classList.remove('gp-focus'));
  }

  private setFocus(el: HTMLElement): void {
    this.clearFocusVisual();
    this.activeEl = el;
    this.lastFocusKey = this.getElementKey(el);
    el.classList.add('gp-focus');
    el.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  }
}
