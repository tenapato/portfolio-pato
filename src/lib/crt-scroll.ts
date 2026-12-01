const GLYPHS = '!<>-_\\/[]{}=+*^?#01アカサタナハマヤラワ学';
const DECODE = '.section-heading, .section-intro, .about-copy > p, .contact-section .eyebrow, .contact-section h2';
// Project cards are revealed by mountAsciiReveal, so they are not listed here.
const ITEMS = '.technology-list li, .portrait, .project-filters, .grep-line, .career-entry, .contact-section > p:not(.eyebrow):not(.crt-cmd), .contact-section .outline-button';
const STAGGER_CAP = 8;

const sleep = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms));

type Decode = { finish: () => void; done: Promise<void> };

/**
 * Scrambles an element's text into random glyphs and sweeps it back to the real text.
 * Works on text nodes so inner spans keep their colors. If React rewrites a node
 * mid-animation (a locale switch), that node is left alone from then on.
 */
export function decodeText(element: HTMLElement, duration?: number): Decode {
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  const nodes: { node: Text; final: string; written: string }[] = [];
  while (walker.nextNode()) {
    const node = walker.currentNode as Text;
    if (node.data.trim()) nodes.push({ node, final: node.data, written: node.data });
  }
  const length = nodes.reduce((total, entry) => total + entry.final.length, 0) || 1;
  const total = duration ?? Math.min(1100, 260 + length * 9);
  const start = performance.now();
  let frame = 0;
  let resolve = () => {};
  const done = new Promise<void>((r) => (resolve = r));

  function write(t: number) {
    let offset = 0;
    for (const entry of nodes) {
      if (entry.node.data !== entry.written) { offset += entry.final.length; continue; }
      let text = '';
      for (let i = 0; i < entry.final.length; i++) {
        const char = entry.final[i];
        text += char === ' ' || t >= (offset + i) / length ? char : GLYPHS[(Math.random() * GLYPHS.length) | 0];
      }
      entry.node.data = entry.written = text;
      offset += entry.final.length;
    }
  }

  function tick(now: number) {
    const t = Math.min(1, (now - start) / total);
    write(t);
    if (t < 1) frame = requestAnimationFrame(tick);
    else resolve();
  }
  frame = requestAnimationFrame(tick);

  return {
    done,
    finish() {
      cancelAnimationFrame(frame);
      write(1);
      resolve();
    },
  };
}

/**
 * Terminal-style scroll reveal for the homepage sections:
 * a prompt types its command, the heading and copy decode, then the section's items
 * stagger in and the portrait powers on like a CRT. Also adds the scanline overlay.
 */
export function mountCrtScroll(main: HTMLElement): () => void {
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const root = document.documentElement;
  const decodes = new Set<Decode>();
  const timers = new Set<number>();
  let disposed = false;
  let teardown = () => {};

  function mount() {
    if (motion.matches || disposed) return;
    root.classList.add('crt-on');

    const overlay = document.createElement('div');
    overlay.className = 'crt-overlay';
    overlay.setAttribute('aria-hidden', 'true');
    overlay.innerHTML = '<div class="crt-roll"></div>';
    document.body.appendChild(overlay);

    const sections = Array.from(main.querySelectorAll<HTMLElement>('section[id]'));
    const items = new Map<HTMLElement, HTMLElement[]>();
    for (const section of sections) {
      section.querySelectorAll<HTMLElement>(DECODE).forEach((element) => element.setAttribute('data-crt-decode', ''));
      const list = Array.from(section.querySelectorAll<HTMLElement>(ITEMS));
      const counts = new Map<Element | null, number>();
      for (const item of list) {
        const index = counts.get(item.parentElement) ?? 0;
        counts.set(item.parentElement, index + 1);
        item.setAttribute('data-crt-item', '');
        item.style.setProperty('--crt-i', String(Math.min(index, STAGGER_CAP)));
        item.querySelectorAll<HTMLImageElement>('.portrait-frame img').forEach((image) => image.setAttribute('data-crt-power', 'pending'));
      }
      items.set(section, list);
    }

    function run(fn: () => void, ms: number) {
      const id = window.setTimeout(() => { timers.delete(id); fn(); }, ms);
      timers.add(id);
    }

    async function decode(element: HTMLElement, duration?: number) {
      element.setAttribute('data-crt-revealed', '');
      const job = decodeText(element, duration);
      decodes.add(job);
      await job.done;
      decodes.delete(job);
    }

    async function typePrompt(prompt: HTMLElement | null) {
      const typed = prompt?.querySelector('.crt-typed');
      if (!prompt || !typed) return;
      typed.textContent = '';
      for (const char of prompt.dataset.command ?? '') {
        if (disposed) return;
        typed.textContent += char;
        await sleep(28 + Math.random() * 45);
      }
      await sleep(160);
      prompt.setAttribute('data-done', '');
    }

    function revealItems(list: HTMLElement[]) {
      for (const item of list) {
        item.setAttribute('data-crt-item', 'in');
        item.querySelectorAll<HTMLImageElement>('img[data-crt-power]').forEach((image) => {
          image.style.setProperty('--crt-delay', `${Number(item.style.getPropertyValue('--crt-i') || 0) * 70 + 180}ms`);
          image.setAttribute('data-crt-power', 'on');
          image.addEventListener('animationend', () => image.removeAttribute('data-crt-power'), { once: true });
        });
        // Hand transitions back to the site's own hover styles once the item is in.
        const settle = () => { item.removeAttribute('data-crt-item'); item.style.removeProperty('--crt-i'); };
        item.addEventListener('transitionend', settle, { once: true });
        run(settle, 1400);
      }
    }

    async function play(section: HTMLElement) {
      const targets = Array.from(section.querySelectorAll<HTMLElement>('[data-crt-decode]'));
      await typePrompt(section.querySelector<HTMLElement>('.crt-cmd'));
      if (disposed) return;
      const [first, ...rest] = targets;
      if (first) await decode(first, 420);
      if (disposed) return;
      rest.forEach((element, index) => run(() => decode(element, 650), index * 90));
      revealItems(items.get(section) ?? []);
    }

    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        observer.unobserve(entry.target);
        play(entry.target as HTMLElement);
      }
    }, { rootMargin: '0px 0px -25% 0px' });
    sections.forEach((section) => observer.observe(section));

    // The hero is already on screen: decode the name once the docker intro is gone.
    const name = main.querySelector<HTMLElement>('#hero-title');
    const intro = new MutationObserver(() => {
      if (root.hasAttribute('data-portfolio-intro')) return;
      intro.disconnect();
      if (name) decode(name, 900);
    });
    if (root.hasAttribute('data-portfolio-intro')) intro.observe(root, { attributes: true, attributeFilter: ['data-portfolio-intro'] });
    else if (name) decode(name, 900);

    teardown = () => {
      disposed = true;
      observer.disconnect();
      intro.disconnect();
      timers.forEach((id) => window.clearTimeout(id));
      timers.clear();
      decodes.forEach((job) => job.finish());
      decodes.clear();
      overlay.remove();
      root.classList.remove('crt-on');
      main.querySelectorAll('[data-crt-decode], [data-crt-revealed], [data-crt-item], [data-crt-power]').forEach((element) => {
        ['data-crt-decode', 'data-crt-revealed', 'data-crt-item', 'data-crt-power'].forEach((name) => element.removeAttribute(name));
        (element as HTMLElement).style.removeProperty('--crt-i');
      });
      main.querySelectorAll('.crt-cmd').forEach((prompt) => {
        prompt.removeAttribute('data-done');
        const typed = prompt.querySelector('.crt-typed');
        if (typed) typed.textContent = '';
      });
    };
  }

  // Turning on reduced motion mid-visit drops the whole layer and shows everything.
  function onMotionChange() {
    if (motion.matches) { teardown(); teardown = () => {}; }
  }

  mount();
  motion.addEventListener('change', onMotionChange);
  return () => {
    disposed = true;
    motion.removeEventListener('change', onMotionChange);
    teardown();
  };
}
