const RAMP = ' .,:;-~=+*#%@';
const CELL_WIDTH = 6;
const CELL_HEIGHT = 10;
const STAGGER_MS = 90;
const SCAN_MS = 650;
const HOLD_MS = 350;
const RESOLVE_MS = 650;
const IMAGE_WAIT_MS = 1200;

const sleep = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms));

type Art = {
  canvas: HTMLCanvasElement;
  context: CanvasRenderingContext2D;
  levels: Uint8Array;
  columns: number;
  rows: number;
  width: number;
  height: number;
};

function loaded(image: HTMLImageElement) {
  if (image.complete && image.naturalWidth) return Promise.resolve(true);
  return new Promise<boolean>((resolve) => {
    const timer = window.setTimeout(() => resolve(false), IMAGE_WAIT_MS);
    image.addEventListener('load', () => { window.clearTimeout(timer); resolve(true); }, { once: true });
    image.addEventListener('error', () => { window.clearTimeout(timer); resolve(false); }, { once: true });
  });
}

/** Samples a screenshot at one pixel per character cell, honouring the site's object-fit. */
async function createArt(image: HTMLImageElement): Promise<Art | null> {
  if (!(await loaded(image))) return null;
  const box = image.parentElement?.getBoundingClientRect();
  if (!box?.width || !box.height) return null;

  const columns = Math.ceil(box.width / CELL_WIDTH);
  const rows = Math.ceil(box.height / CELL_HEIGHT);
  const sample = document.createElement('canvas');
  sample.width = columns;
  sample.height = rows;
  const sampleContext = sample.getContext('2d', { willReadFrequently: true });
  if (!sampleContext) return null;

  const style = getComputedStyle(image);
  sampleContext.fillStyle = getComputedStyle(image.parentElement!).backgroundColor || '#0b1729';
  sampleContext.fillRect(0, 0, columns, rows);
  // Cells are taller than they are wide, so scale in "pixel" space and squash vertically.
  const fit = style.objectFit === 'contain' ? Math.min : Math.max;
  const scale = fit(columns / image.naturalWidth, (rows * CELL_HEIGHT / CELL_WIDTH) / image.naturalHeight);
  const width = image.naturalWidth * scale;
  const height = image.naturalHeight * scale * CELL_WIDTH / CELL_HEIGHT;
  const alignTop = style.objectPosition.split(' ')[1] === '0%';
  sampleContext.drawImage(image, (columns - width) / 2, alignTop ? 0 : (rows - height) / 2, width, height);

  let pixels: Uint8ClampedArray;
  try {
    pixels = sampleContext.getImageData(0, 0, columns, rows).data;
  } catch {
    return null; // A cross-origin image would taint the canvas; just skip the effect.
  }

  const levels = new Uint8Array(columns * rows);
  for (let i = 0; i < levels.length; i++) {
    const brightness = (pixels[i * 4] * .299 + pixels[i * 4 + 1] * .587 + pixels[i * 4 + 2] * .114) / 255;
    levels[i] = brightness > .94 ? 1 : brightness < .06 ? 0 : Math.max(1, Math.round(brightness * (RAMP.length - 1)));
  }

  const canvas = document.createElement('canvas');
  canvas.className = 'ascii-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = box.width * ratio;
  canvas.height = box.height * ratio;
  const context = canvas.getContext('2d');
  if (!context) return null;
  context.scale(ratio, ratio);
  context.font = `${CELL_HEIGHT - 1}px ${getComputedStyle(document.documentElement).getPropertyValue('--font-mono')}`;
  context.textBaseline = 'top';
  image.after(canvas);
  return { canvas, context, levels, columns, rows, width: box.width, height: box.height };
}

/** Prints rows top to bottom; the newest rows flicker through random characters. */
function draw({ context, levels, columns, rows, width, height }: Art, progress: number) {
  context.fillStyle = '#0b1729';
  context.fillRect(0, 0, width, height);
  const edge = progress * (rows + 4);
  for (let y = 0; y < rows && y <= edge; y++) {
    const leading = edge - y < 3;
    for (let x = 0; x < columns; x++) {
      let level = levels[y * columns + x];
      if (!level) continue;
      if (leading) level = 1 + ((Math.random() * (RAMP.length - 1)) | 0);
      context.fillStyle = leading ? '#ccffef' : `rgba(100, 255, 218, ${.25 + level / RAMP.length * .75})`;
      context.fillText(RAMP[level], x * CELL_WIDTH, y * CELL_HEIGHT);
    }
  }
}

/**
 * Project cards enter as green ASCII renderings of their screenshots, then resolve
 * into the real image. Cards added later (after a filter change) get the same entrance.
 */
export function mountAsciiReveal(grid: HTMLElement): () => void {
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  if (motion.matches) return () => {};

  const runs = new WeakMap<HTMLElement, symbol>();
  const timers = new Set<number>();
  let disposed = false;
  grid.setAttribute('data-ascii', '');

  function later(fn: () => void, ms: number) {
    const id = window.setTimeout(() => { timers.delete(id); fn(); }, ms);
    timers.add(id);
  }

  async function play(card: HTMLElement) {
    const run = Symbol('run');
    runs.set(card, run);
    const current = () => !disposed && runs.get(card) === run && card.isConnected;
    card.setAttribute('data-ascii-in', '');

    const images = Array.from(card.querySelectorAll<HTMLImageElement>('.project-artwork img'));
    if (!images.length) return;
    card.setAttribute('data-ascii-state', 'scan');
    const arts = (await Promise.all(images.map(createArt))).filter((art): art is Art => art !== null);
    if (!current() || !arts.length) {
      arts.forEach((art) => art.canvas.remove());
      if (runs.get(card) === run) card.removeAttribute('data-ascii-state');
      return;
    }

    const start = performance.now();
    await new Promise<void>((resolve) => {
      const frame = (now: number) => {
        if (!current()) return resolve();
        const t = Math.min(1, (now - start) / SCAN_MS);
        arts.forEach((art) => draw(art, t));
        if (t < 1) requestAnimationFrame(frame);
        else resolve();
      };
      requestAnimationFrame(frame);
    });
    if (current()) await sleep(HOLD_MS);
    if (current()) {
      card.setAttribute('data-ascii-state', 'resolve');
      await sleep(RESOLVE_MS);
    }
    arts.forEach((art) => art.canvas.remove());
    if (runs.get(card) === run) card.removeAttribute('data-ascii-state');
  }

  const observer = new IntersectionObserver((entries) => {
    let index = 0;
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      const card = entry.target as HTMLElement;
      observer.unobserve(card);
      later(() => play(card), index++ * STAGGER_MS);
    }
  }, { threshold: .15 });

  const watch = () => grid.querySelectorAll<HTMLElement>('.project-card:not([data-ascii-in])').forEach((card) => observer.observe(card));
  const children = new MutationObserver(watch);
  children.observe(grid, { childList: true });
  watch();

  function teardown() {
    disposed = true;
    observer.disconnect();
    children.disconnect();
    timers.forEach((id) => window.clearTimeout(id));
    grid.removeAttribute('data-ascii');
    grid.querySelectorAll('.ascii-canvas').forEach((canvas) => canvas.remove());
    grid.querySelectorAll('.project-card').forEach((card) => {
      card.removeAttribute('data-ascii-in');
      card.removeAttribute('data-ascii-state');
    });
  }

  const onMotionChange = () => motion.matches && teardown();
  motion.addEventListener('change', onMotionChange);
  return () => {
    motion.removeEventListener('change', onMotionChange);
    if (!disposed) teardown();
  };
}
