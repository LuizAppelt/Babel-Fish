import mascotSvg from '../../assets/babel_mascot.svg';

export type MascotState =
  | 'idle'
  | 'typing'
  | 'filtering'
  | 'loading'
  | 'success'
  | 'error'
  | 'celebrate'
  | 'love';

// Pixel-art speech bubble frame (24x16 viewBox, crispEdges, themed via CSS vars)
function pixelBubble(innerSvg: string, extraClass = ''): string {
  return `
    <svg class="babel-bubble-svg ${extraClass}" viewBox="0 0 24 16" shape-rendering="crispEdges" aria-hidden="true">
      <!-- Border (stepped pixel outline) -->
      <rect x="2" y="0" width="20" height="1" class="px-border"/>
      <rect x="1" y="1" width="1" height="1" class="px-border"/>
      <rect x="22" y="1" width="1" height="1" class="px-border"/>
      <rect x="0" y="2" width="1" height="9" class="px-border"/>
      <rect x="23" y="2" width="1" height="9" class="px-border"/>
      <rect x="1" y="11" width="1" height="1" class="px-border"/>
      <rect x="22" y="11" width="1" height="1" class="px-border"/>
      <rect x="2" y="12" width="7" height="1" class="px-border"/>
      <rect x="13" y="12" width="9" height="1" class="px-border"/>
      <!-- Tail -->
      <rect x="9" y="13" width="1" height="1" class="px-border"/>
      <rect x="12" y="13" width="1" height="1" class="px-border"/>
      <rect x="10" y="14" width="2" height="1" class="px-border"/>
      <!-- Fill -->
      <rect x="2" y="1" width="20" height="1" class="px-fill"/>
      <rect x="1" y="2" width="22" height="9" class="px-fill"/>
      <rect x="2" y="11" width="20" height="1" class="px-fill"/>
      <rect x="9" y="12" width="4" height="1" class="px-fill"/>
      <rect x="10" y="13" width="2" height="1" class="px-fill"/>
      ${innerSvg}
    </svg>
  `;
}

const TYPING_BUBBLE = pixelBubble(`
  <rect class="px-ink babel-dot babel-dot-1" x="6" y="6" width="2" height="2"/>
  <rect class="px-ink babel-dot babel-dot-2" x="11" y="6" width="2" height="2"/>
  <rect class="px-ink babel-dot babel-dot-3" x="16" y="6" width="2" height="2"/>
`, 'bubble-typing');

const FILTERING_BUBBLE = pixelBubble(`
  <!-- Pixel '?' -->
  <rect class="px-ink" x="10" y="3" width="4" height="1"/>
  <rect class="px-ink" x="9" y="4" width="1" height="1"/>
  <rect class="px-ink" x="14" y="4" width="1" height="2"/>
  <rect class="px-ink" x="13" y="6" width="1" height="1"/>
  <rect class="px-ink" x="11" y="7" width="2" height="1"/>
  <rect class="px-ink" x="11" y="9" width="2" height="1"/>
`, 'bubble-filtering');

const LOADING_BUBBLE = pixelBubble(`
  <!-- Pixel sparkle ✨ -->
  <g class="babel-sparkle-main">
    <rect x="11" y="2" width="2" height="1" fill="#ffd612"/>
    <rect x="11" y="3" width="2" height="2" fill="#ffd612"/>
    <rect x="8" y="5" width="8" height="2" fill="#ffd612"/>
    <rect x="11" y="7" width="2" height="2" fill="#ffd612"/>
    <rect x="11" y="9" width="2" height="1" fill="#ffd612"/>
    <rect x="11" y="5" width="2" height="2" fill="#fffabe"/>
  </g>
  <g class="babel-sparkle-mini">
    <rect x="5" y="3" width="1" height="3" fill="#2da8ff"/>
    <rect x="4" y="4" width="3" height="1" fill="#2da8ff"/>
    <rect x="18" y="7" width="1" height="3" fill="#34ce62"/>
    <rect x="17" y="8" width="3" height="1" fill="#34ce62"/>
  </g>
`, 'bubble-loading');

const SUCCESS_BUBBLE = pixelBubble(`
  <!-- Pixel '!' in Antigravity green -->
  <rect x="11" y="3" width="2" height="5" fill="#34ce62"/>
  <rect x="11" y="9" width="2" height="1" fill="#34ce62"/>
`, 'bubble-success');

const CELEBRATE_BUBBLE = pixelBubble(`
  <!-- Pixel '✓' in Antigravity green -->
  <rect x="7" y="7" width="2" height="1" fill="#34ce62"/>
  <rect x="8" y="8" width="2" height="1" fill="#34ce62"/>
  <rect x="9" y="9" width="2" height="1" fill="#34ce62"/>
  <rect x="11" y="8" width="2" height="1" fill="#34ce62"/>
  <rect x="12" y="7" width="2" height="1" fill="#34ce62"/>
  <rect x="13" y="6" width="2" height="1" fill="#34ce62"/>
  <rect x="14" y="5" width="2" height="1" fill="#34ce62"/>
  <rect x="15" y="4" width="2" height="1" fill="#34ce62"/>
`, 'bubble-celebrate');

const ERROR_BUBBLE = pixelBubble(`
  <!-- Pixel 'x' in Antigravity coral -->
  <rect x="8" y="4" width="2" height="1" fill="#f85c5c"/>
  <rect x="14" y="4" width="2" height="1" fill="#f85c5c"/>
  <rect x="9" y="5" width="2" height="1" fill="#f85c5c"/>
  <rect x="13" y="5" width="2" height="1" fill="#f85c5c"/>
  <rect x="10" y="6" width="4" height="1" fill="#f85c5c"/>
  <rect x="9" y="7" width="2" height="1" fill="#f85c5c"/>
  <rect x="13" y="7" width="2" height="1" fill="#f85c5c"/>
  <rect x="8" y="8" width="2" height="1" fill="#f85c5c"/>
  <rect x="14" y="8" width="2" height="1" fill="#f85c5c"/>
`, 'bubble-error');

const LOVE_BUBBLE = pixelBubble(`
  <!-- Pixel heart ♥ in Antigravity coral -->
  <rect x="8" y="4" width="3" height="1" fill="#f85c5c"/>
  <rect x="13" y="4" width="3" height="1" fill="#f85c5c"/>
  <rect x="7" y="5" width="10" height="2" fill="#f85c5c"/>
  <rect x="8" y="5" width="1" height="1" fill="#ffb9b9"/>
  <rect x="8" y="7" width="8" height="1" fill="#f85c5c"/>
  <rect x="9" y="8" width="6" height="1" fill="#f85c5c"/>
  <rect x="10" y="9" width="4" height="1" fill="#f85c5c"/>
  <rect x="11" y="10" width="2" height="1" fill="#f85c5c"/>
`, 'bubble-love');

// Eyelid pixel overlay injected inside #babel-fish for natural periodic blinks
const EYELIDS_SVG = `
  <g id="babel-eyelids" aria-hidden="true">
    <rect x="23" y="14" width="3" height="4" fill="#ffd612"/>
    <rect x="23" y="16" width="3" height="1" fill="#24243a"/>
    <rect x="31" y="14" width="2" height="4" fill="#ffd612"/>
    <rect x="31" y="16" width="2" height="1" fill="#24243a"/>
  </g>
`;

const ENHANCED_MASCOT_SVG = mascotSvg.replace(
  /(<g id="babel-fish">[\s\S]*?)(<\/g>)/,
  `$1${EYELIDS_SVG}$2`,
);

export class BabelMascot {
  private root: HTMLElement;
  private bubbleSlot: HTMLElement;
  private spriteBtn: HTMLButtonElement;
  private state: MascotState = 'idle';
  private typingTimer: number | null = null;
  private filterTimer: number | null = null;
  private transientTimer: number | null = null;
  private exitTimer: number | null = null;
  private isLoading = false;

  constructor(mountEl: HTMLElement) {
    mountEl.innerHTML = `
      <div class="babel-mascot" data-state="idle">
        <div class="babel-bubble-slot" aria-live="polite"></div>
        <button type="button" class="babel-sprite" aria-label="Mascote Babel" title="Babel">${ENHANCED_MASCOT_SVG}</button>
      </div>
    `;

    this.root = mountEl.querySelector('.babel-mascot') as HTMLElement;
    this.bubbleSlot = mountEl.querySelector('.babel-bubble-slot') as HTMLElement;
    this.spriteBtn = mountEl.querySelector('.babel-sprite') as HTMLButtonElement;

    // Trigger entrance swim-in on the next frame so it plays reliably when the tab opens
    window.requestAnimationFrame(() => {
      this.root.classList.add('is-entering');
      window.setTimeout(() => {
        this.root.classList.remove('is-entering');
      }, 780);
    });

    // Easter egg: clicking Babel triggers a playful hop + heart bubble
    this.spriteBtn.addEventListener('click', () => {
      this.notifyLove();
    });

    this.applyState('idle');
  }

  public getState(): MascotState {
    return this.state;
  }

  public setReady(ready: boolean): void {
    this.root.classList.toggle('is-ready', ready && !this.isLoading);
  }

  public notifyTyping(): void {
    if (this.isLoading) return;
    this.clearTimer('filter');
    this.clearTimer('transient');
    this.applyState('typing');

    this.clearTimer('typing');
    this.typingTimer = window.setTimeout(() => {
      this.typingTimer = null;
      if (!this.isLoading && this.state === 'typing') {
        this.applyState('idle');
      }
    }, 1350);
  }

  public notifyFiltering(pulse = false): void {
    if (this.isLoading || this.state === 'typing') return;
    this.clearTimer('transient');
    this.applyState('filtering');

    if (pulse) {
      this.triggerHop();
    }

    this.clearTimer('filter');
    this.filterTimer = window.setTimeout(() => {
      this.filterTimer = null;
      if (!this.isLoading && this.state === 'filtering') {
        this.applyState('idle');
      }
    }, 2000);
  }

  public clearFiltering(): void {
    this.clearTimer('filter');
    if (!this.isLoading && this.state === 'filtering') {
      this.applyState('idle');
    }
  }

  public setLoading(loading: boolean): void {
    this.isLoading = loading;
    if (loading) {
      this.root.classList.remove('is-ready');
      this.clearAllTimers();
      this.applyState('loading');
    } else if (this.state === 'loading') {
      this.applyState('idle');
    }
  }

  public notifySuccess(): void {
    this.isLoading = false;
    this.clearAllTimers();
    this.triggerHop();
    this.applyState('success');
    this.scheduleReturnToIdle('success', 2000);
  }

  public notifyCelebrate(): void {
    if (this.isLoading) return;
    this.clearAllTimers();
    this.triggerHop();
    this.applyState('celebrate');
    this.scheduleReturnToIdle('celebrate', 1600);
  }

  public notifyError(): void {
    this.isLoading = false;
    this.clearAllTimers();
    this.triggerShake();
    this.applyState('error');
    this.scheduleReturnToIdle('error', 2200);
  }

  public notifyLove(): void {
    if (this.isLoading) return;
    this.clearAllTimers();
    this.triggerHop();
    this.applyState('love');
    this.scheduleReturnToIdle('love', 1400);
  }

  public forceState(next: MascotState): void {
    this.clearAllTimers();
    this.isLoading = next === 'loading';
    this.applyState(next);
  }

  private triggerHop(): void {
    this.root.classList.remove('is-pulsing', 'is-shaking');
    void this.root.offsetWidth;
    this.root.classList.add('is-pulsing');
  }

  private triggerShake(): void {
    this.root.classList.remove('is-pulsing', 'is-shaking');
    void this.root.offsetWidth;
    this.root.classList.add('is-shaking');
  }

  private scheduleReturnToIdle(expectedState: MascotState, ms: number): void {
    this.clearTimer('transient');
    this.transientTimer = window.setTimeout(() => {
      this.transientTimer = null;
      if (!this.isLoading && this.state === expectedState) {
        this.applyState('idle');
      }
    }, ms);
  }

  private applyState(next: MascotState): void {
    const changed = this.state !== next;
    this.state = next;
    this.root.dataset.state = next;

    if (this.exitTimer !== null) {
      window.clearTimeout(this.exitTimer);
      this.exitTimer = null;
    }

    if (!changed && (next === 'idle' || this.bubbleSlot.childElementCount > 0)) return;

    if (next === 'idle') {
      const existing = this.bubbleSlot.firstElementChild;
      if (existing) {
        existing.classList.add('is-exiting');
        this.exitTimer = window.setTimeout(() => {
          this.exitTimer = null;
          if (this.state === 'idle') {
            this.bubbleSlot.innerHTML = '';
          }
        }, 160);
      } else {
        this.bubbleSlot.innerHTML = '';
      }
      return;
    }

    switch (next) {
      case 'typing':
        this.bubbleSlot.innerHTML = TYPING_BUBBLE;
        break;
      case 'filtering':
        this.bubbleSlot.innerHTML = FILTERING_BUBBLE;
        break;
      case 'loading':
        this.bubbleSlot.innerHTML = LOADING_BUBBLE;
        break;
      case 'success':
        this.bubbleSlot.innerHTML = SUCCESS_BUBBLE;
        break;
      case 'celebrate':
        this.bubbleSlot.innerHTML = CELEBRATE_BUBBLE;
        break;
      case 'error':
        this.bubbleSlot.innerHTML = ERROR_BUBBLE;
        break;
      case 'love':
        this.bubbleSlot.innerHTML = LOVE_BUBBLE;
        break;
    }
  }

  private clearTimer(kind: 'typing' | 'filter' | 'transient'): void {
    if (kind === 'typing' && this.typingTimer !== null) {
      window.clearTimeout(this.typingTimer);
      this.typingTimer = null;
    } else if (kind === 'filter' && this.filterTimer !== null) {
      window.clearTimeout(this.filterTimer);
      this.filterTimer = null;
    } else if (kind === 'transient' && this.transientTimer !== null) {
      window.clearTimeout(this.transientTimer);
      this.transientTimer = null;
    }
  }

  private clearAllTimers(): void {
    this.clearTimer('typing');
    this.clearTimer('filter');
    this.clearTimer('transient');
  }
}
