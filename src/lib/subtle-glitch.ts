const BURST_MS = 700;

/** One short burst across the visible portrait and project cards, then a long rest. */
export function mountSubtleGlitch(root: HTMLElement) {
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let timer: number | undefined;
  let burstTimer: number | undefined;
  let active: HTMLElement | null = null;
  let previous: HTMLElement | null = null;
  let overlays: HTMLElement[] = [];

  function stopBurst() {
    window.clearTimeout(burstTimer);
    overlays.forEach((overlay) => overlay.remove());
    overlays = [];
    active?.classList.remove('is-glitching');
    active = null;
  }

  function eligible(element: HTMLElement) {
    const rect = element.getBoundingClientRect();
    const visibleHeight = Math.min(rect.bottom, window.innerHeight) - Math.max(rect.top, 0);
    const visibleWidth = Math.min(rect.right, window.innerWidth) - Math.max(rect.left, 0);
    return rect.width > 0 && rect.height > 0
      && visibleHeight >= Math.min(rect.height * 0.6, window.innerHeight * 0.6)
      && visibleWidth >= rect.width * 0.8
      && !element.matches(':hover, :focus-within');
  }

  function schedule() {
    window.clearTimeout(timer);
    if (!document.hidden && !motion.matches) {
      timer = window.setTimeout(play, 15000 + Math.random() * 10000);
    }
  }

  function play() {
    if (document.hidden || motion.matches) return;
    // Query at playback time so filters never leave stale cards in the pool.
    const candidates = Array.from(root.querySelectorAll<HTMLElement>('[data-subtle-glitch]')).filter(eligible);
    const alternatives = candidates.filter((candidate) => candidate !== previous);
    const pool = alternatives.length ? alternatives : candidates;
    if (!pool.length || document.querySelector('dialog[open]')) {
      schedule();
      return;
    }

    const target = pool[Math.floor(Math.random() * pool.length)];
    // Take both snapshots before inserting either one; never clone an overlay.
    const copies = [target.cloneNode(true), target.cloneNode(true)] as HTMLElement[];
    overlays = copies.map((copy, index) => {
      const overlay = document.createElement('div');
      overlay.className = `glitch-slice glitch-slice--${index + 1}`;
      overlay.setAttribute('aria-hidden', 'true');
      overlay.setAttribute('inert', '');
      copy.classList.add('glitch-copy');
      [copy, ...Array.from(copy.querySelectorAll<HTMLElement>('*'))].forEach((node) => {
        node.removeAttribute('id');
        node.removeAttribute('data-subtle-glitch');
        node.removeAttribute('autofocus');
        if (node.matches('a, button, input, select, textarea, [tabindex]')) node.tabIndex = -1;
      });
      overlay.appendChild(copy);
      target.appendChild(overlay);
      return overlay;
    });
    active = target;
    previous = target;
    target.classList.add('is-glitching');
    burstTimer = window.setTimeout(() => {
      stopBurst();
      schedule();
    }, BURST_MS);
  }

  function reset() {
    stopBurst();
    schedule();
  }

  function onInteraction(event: Event) {
    if (active && event.target instanceof Node && active.contains(event.target)) reset();
  }

  function onScroll() {
    if (active && !eligible(active)) reset();
  }

  document.addEventListener('visibilitychange', reset);
  motion.addEventListener('change', reset);
  root.addEventListener('pointerover', onInteraction);
  root.addEventListener('pointerdown', onInteraction);
  root.addEventListener('focusin', onInteraction);
  // Clicking a filter or opening a preview also cancels an in-flight burst.
  root.addEventListener('click', reset);
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', reset);
  schedule();

  return () => {
    window.clearTimeout(timer);
    stopBurst();
    document.removeEventListener('visibilitychange', reset);
    motion.removeEventListener('change', reset);
    root.removeEventListener('pointerover', onInteraction);
    root.removeEventListener('pointerdown', onInteraction);
    root.removeEventListener('focusin', onInteraction);
    root.removeEventListener('click', reset);
    window.removeEventListener('scroll', onScroll);
    window.removeEventListener('resize', reset);
  };
}
