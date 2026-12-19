import { assetUrl } from './config.js';

// Stage starts in film seconds, read off the client's video: dough, sauce and mozzarella, the oven, the finished pinsa.
const STARTS = [0, 1.6, 4.2, 7.0];
const FILM_END = 10; // the film runs 10.03 s; stop just short of the last frame
const HOLD = 1; // the finished pinsa stays on screen for a beat before the page moves on

export function initHero(gsap, ScrollTrigger) {
  const hero = document.getElementById('hero');
  const video = hero.querySelector('video');
  const intro = hero.querySelector('[data-hero-intro]');
  const captions = [...hero.querySelectorAll('[data-caption]')];
  const actions = hero.querySelector('[data-hero-actions]');
  const meta = hero.querySelector('[data-hero-meta]');
  const steps = [...hero.querySelectorAll('.step')];

  // Still hero: the CSS base layout, every line visible, the finished pinsa as the picture.
  const showStill = () => {
    document.documentElement.classList.remove('js');
    video.poster = video.dataset.posterEnd;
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

  // One timeline whose clock is the film's clock, so text always lands on the shot it describes.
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

  // The 4K file starts downloading only after the page itself has loaded.
  const load = () => {
    if (video.getAttribute('src')) return;
    video.preload = 'auto';
    video.src = assetUrl(video.dataset.src);
  };
  const afterPageLoad = (fn) =>
    document.readyState === 'complete' ? fn() : addEventListener('load', fn, { once: true });

  // Desktop: the scroll is the playhead. One seek at a time; a newer target waits for `seeked`.
  let want = 0;
  const seek = (t) => {
    want = Math.min(t, FILM_END);
    if (video.readyState >= 1 && !video.seeking && Math.abs(video.currentTime - want) > 0.01) video.currentTime = want;
  };
  video.addEventListener('seeked', () => seek(want));
  video.addEventListener('loadedmetadata', () => seek(want));

  const scrubbed = () => {
    const tl = film((t) => { seek(t); mark(t); });
    ScrollTrigger.create({ trigger: hero, start: 'top top', end: '+=300%', pin: true, scrub: 0.5, animation: tl });
    afterPageLoad(load);
  };

  // Phones and tablets: no pinning; the film plays once, muted, after the headline has had its moment.
  const autoplayed = () => {
    const tl = film(mark);
    let alive = true;
    const follow = () => { if (!video.paused) tl.time(video.currentTime); };
    const finish = () => tl.progress(1);
    gsap.ticker.add(follow);
    video.addEventListener('ended', finish);
    afterPageLoad(() => {
      if (!alive) return;
      load();
      setTimeout(() => alive && video.play().catch(showStill), 1600);
    });
    return () => {
      alive = false;
      gsap.ticker.remove(follow);
      video.removeEventListener('ended', finish);
      video.pause();
    };
  };

  gsap.matchMedia().add(
    // The callback runs only while one condition matches, so `motion` and `reduce` together cover every visitor.
    {
      big: '(min-width: 1024px) and (pointer: fine)',
      motion: '(prefers-reduced-motion: no-preference)',
      reduce: '(prefers-reduced-motion: reduce)',
    },
    ({ conditions }) => {
      if (conditions.reduce) return showStill();
      return conditions.big ? scrubbed() : autoplayed();
    },
  );
}
