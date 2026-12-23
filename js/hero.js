import { assetUrl } from './config.js';

// Stage starts in film seconds, read off the client's video: dough, sauce and mozzarella, the oven, the finished pinsa.
const STARTS = [0, 1.6, 4.2, 7.0];
const FILM_END = 10; // the film runs 10.03 s; stop just short of the last frame
const HOLD = 1; // the finished pinsa stays on screen for a beat before the page moves on
// The film as still frames cut from the client's video (the oven shot, wide 063-092 and tall 050-073, is a made picture of an
// electric oven, because the restaurant has no wood-fired one), so the scroll can stop on any moment on any device:
// wide screens get 16:9 frames at 15 per second, tall screens a centred 9:16 crop at 12 per second.
const SETS = { wide: { dir: 'd', count: 151 }, tall: { dir: 'm', count: 120 } };

const pickSet = () => (matchMedia('(max-aspect-ratio: 1/1)').matches ? SETS.tall : SETS.wide);
const frameUrl = (set, i) => assetUrl(`assets/img/hero-frames/${set.dir}/${String(i).padStart(3, '0')}.webp`);

// A few frames spread through the film, fetched while the page rests, so the first scroll has pictures to show.
export function warmFrames() {
  const set = pickSet();
  for (let i = 0; i < set.count; i += 16) Object.assign(new Image(), { fetchPriority: 'low', src: frameUrl(set, i) });
}

export function initHero(gsap, ScrollTrigger) {
  const hero = document.getElementById('hero');
  const poster = hero.querySelector('.hero-poster');
  const canvas = hero.querySelector('.hero-frames');
  const intro = hero.querySelector('[data-hero-intro]');
  const captions = [...hero.querySelectorAll('[data-caption]')];
  const actions = hero.querySelector('[data-hero-actions]');
  const meta = hero.querySelector('[data-hero-meta]');
  const steps = [...hero.querySelectorAll('.step')];

  // Still hero: the CSS base layout, every line visible, the finished pinsa as the picture.
  const showStill = () => {
    document.documentElement.classList.remove('js');
    poster.previousElementSibling?.remove(); // the tall-screen opening picture would win over the line below
    poster.src = poster.dataset.posterEnd;
  };
  if (navigator.connection?.saveData) return showStill();

  let current = -1;
  const mark = (t) => {
    const i = STARTS.findLastIndex((s) => t >= s);
    if (i === current) return;
    captions[current]?.removeAttribute('aria-current');
    steps[current]?.classList.remove('is-active');
    captions[i].setAttribute('aria-current', 'step');
    steps[i].classList.add('is-active');
    current = i;
  };

  // One timeline whose clock is the film's clock, so text always lands on the frame it describes.
  const film = (onTime) => {
    const tl = gsap.timeline({ paused: true, defaults: { ease: 'none' }, onUpdate: () => onTime(tl.time()) });
    // Explicit start values: the CSS entrance is still running when this is built, so computed opacity reads 0.
    tl.fromTo(intro, { opacity: 1, y: 0 }, { opacity: 0, y: -32, duration: 0.7, ease: 'power1.in' }, 0.15);
    captions.forEach((c, i) => {
      tl.fromTo(c, { opacity: 0, y: 28 }, { opacity: 1, y: 0, duration: 0.45, ease: 'power2.out' }, i ? STARTS[i] : 0.6);
      if (i < STARTS.length - 1) tl.to(c, { opacity: 0, y: -20, duration: 0.3, ease: 'power1.in' }, STARTS[i + 1] - 0.3);
    });
    steps.forEach((s, i) => {
      const end = STARTS[i + 1] ?? FILM_END;
      tl.fromTo(s.querySelector('.step-fill'), { scaleX: 0 }, { scaleX: 1, duration: end - STARTS[i] }, STARTS[i]);
    });
    tl.fromTo(meta, { autoAlpha: 1 }, { autoAlpha: 0, duration: 0.3 }, 8.3);
    tl.fromTo(actions, { autoAlpha: 0, y: 16 }, { autoAlpha: 1, y: 0, duration: 0.4, ease: 'power2.out' }, 8.6);
    tl.set({}, {}, FILM_END + HOLD);
    mark(0);
    return tl;
  };

  // --- the frames: drawn to a canvas, cover-fitted like the poster under it ---
  const set = pickSet();
  const frames = new Array(set.count);
  const ctx = canvas.getContext('2d');
  let want = 0;
  let queued = false;

  // Fine film grain over every frame: the cleaned-up picture looks filmed, not smoothed. Drawn here, it costs no download.
  const tile = Object.assign(document.createElement('canvas'), { width: 256, height: 256 });
  const noise = new ImageData(256, 256);
  for (let p = 0; p < noise.data.length; p += 4) {
    noise.data.fill(Math.random() < 0.5 ? 0 : 255, p, p + 3);
    noise.data[p + 3] = Math.random() * 11; // out of 255: felt, not seen
  }
  tile.getContext('2d').putImageData(noise, 0, 0);
  const grain = ctx.createPattern(tile, 'repeat');

  const nearest = (i) => {
    for (let d = 0; d < set.count; d++) {
      if (frames[i - d]) return i - d;
      if (frames[i + d]) return i + d;
    }
    return -1;
  };
  const draw = () => {
    queued = false;
    const i = nearest(want);
    if (i < 0) return;
    const img = frames[i];
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const w = Math.round(canvas.clientWidth * dpr);
    const h = Math.round(canvas.clientHeight * dpr);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    ctx.imageSmoothingQuality = 'high'; // the default 'low' is plain bilinear and softens frames stretched to a large screen; resizing resets it, so set it per draw
    const s = Math.max(w / img.naturalWidth, h / img.naturalHeight);
    const dw = img.naturalWidth * s;
    const dh = img.naturalHeight * s;
    ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
    grain.setTransform(new DOMMatrix().translate((i * 97) % 256, (i * 151) % 256)); // each frame its own grain, or it looks like dust on the glass
    ctx.fillStyle = grain;
    ctx.fillRect(0, 0, w, h);
    canvas.dataset.frame = i; // read by the tests
    canvas.classList.add('is-ready');
  };
  const redraw = () => { if (!queued) { queued = true; requestAnimationFrame(draw); } };
  const show = (t) => { want = Math.round((Math.min(t, FILM_END) / FILM_END) * (set.count - 1)); redraw(); };

  // Coarse first (every 16th frame), then finer, six at a time, so a fast scroll always has a near frame to show.
  const load = () => {
    const order = new Set();
    for (let step = 16; step >= 1; step /= 2) for (let i = 0; i < set.count; i += step) order.add(i);
    const queue = [...order];
    let loaded = 0;
    canvas.dataset.count = set.count;
    const pump = () => {
      const i = queue.shift();
      if (i === undefined) return;
      const img = new Image();
      img.src = frameUrl(set, i);
      img.decode().then(() => {
        frames[i] = img;
        canvas.dataset.loaded = ++loaded;
        if (Math.abs(i - want) <= 16) redraw();
      }, () => {}).finally(pump);
    };
    for (let k = 0; k < 6; k++) pump();
  };
  const afterPageLoad = (fn) => (document.readyState === 'complete' ? fn() : addEventListener('load', fn, { once: true }));

  gsap.matchMedia().add(
    // The callback runs only while one condition matches, so `motion` and `reduce` together cover every visitor.
    { motion: '(prefers-reduced-motion: no-preference)', reduce: '(prefers-reduced-motion: reduce)' },
    ({ conditions }) => {
      if (conditions.reduce) return showStill();
      ScrollTrigger.config({ ignoreMobileResize: true }); // the phone's address bar sliding away is not a resize
      const tl = film((t) => { show(t); mark(t); });
      ScrollTrigger.create({ trigger: hero.parentElement, start: 'top top', end: 'bottom bottom', scrub: 0.5, animation: tl });
      addEventListener('resize', redraw);
      afterPageLoad(load);
      return () => removeEventListener('resize', redraw);
    },
  );
}
