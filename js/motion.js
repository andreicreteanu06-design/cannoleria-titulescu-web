// Scroll-led motion for the sections after the film. Everything here is decoration on content that is already
// readable: under reduced motion, or without GSAP, nothing is hidden and nothing moves.

// Headings rise word by word out of a mask; the words stay plain text for screen readers.
function splitWords(el) {
  el.innerHTML = el.textContent.trim().split(/\s+/)
    .map((w) => `<span class="w"><span class="wi">${w.replace(/[&<>]/g, (c) => `&#${c.charCodeAt(0)};`)}</span></span>`).join(' ');
  return el.querySelectorAll('.wi');
}

export function initMotion(gsap, ScrollTrigger) {
  const mm = gsap.matchMedia();
  mm.add({ motion: '(prefers-reduced-motion: no-preference)', wide: '(min-width: 64rem)' }, ({ conditions: c }) => {
    if (!c.motion) return;
    const once = (trigger, start = 'top 85%') => ({ trigger, start, once: true });

    for (const h of document.querySelectorAll('[data-split]')) {
      const words = splitWords(h);
      gsap.from(words, { yPercent: 115, rotate: 4, duration: 1.1, ease: 'expo.out', stagger: 0.06, scrollTrigger: once(h, 'top 88%') });
    }

    // Pictures open like a shutter and settle from a slight zoom.
    for (const f of document.querySelectorAll('[data-reveal]')) {
      gsap.fromTo(f, { clipPath: 'inset(14% 8% 14% 8% round 6px)' }, { clipPath: 'inset(0% 0% 0% 0% round 6px)', duration: 1.5, ease: 'expo.out', scrollTrigger: once(f) });
      gsap.from(f.querySelector('img'), { scale: 1.22, duration: 1.8, ease: 'expo.out', scrollTrigger: once(f) });
    }
    for (const f of document.querySelectorAll('[data-parallax]')) {
      gsap.fromTo(f.querySelector('img'), { yPercent: -7 }, { yPercent: 7, ease: 'none', scrollTrigger: { trigger: f, start: 'top bottom', end: 'bottom top', scrub: true } });
    }

    // The neighbourhood line lights up word by word as it is read.
    for (const p of document.querySelectorAll('[data-highlight]')) {
      const words = splitWords(p);
      gsap.fromTo(words, { opacity: 0.16 }, { opacity: 1, stagger: 0.1, ease: 'none', scrollTrigger: { trigger: p, start: 'top 80%', end: 'bottom 50%', scrub: true } });
    }

    for (const g of document.querySelectorAll('[data-stagger]')) {
      const run = () => gsap.from(g.children, { y: 28, opacity: 0, duration: 0.9, ease: 'power3.out', stagger: 0.09, scrollTrigger: once(g) });
      g.children.length ? run() : g.addEventListener('filled', run, { once: true });
    }

    // Galerie: on wide screens the strip travels sideways while the section holds still.
    if (c.wide) {
      const section = document.getElementById('galerie');
      const viewport = section.querySelector('[data-gallery]');
      const track = viewport.firstElementChild;
      const bar = section.querySelector('[data-gallery-progress]');
      const distance = () => track.scrollWidth - viewport.clientWidth;
      section.classList.add('is-pinned');
      const tl = gsap.timeline({ scrollTrigger: { trigger: section, start: 'top top', end: () => `+=${distance()}`, pin: true, scrub: 0.6, invalidateOnRefresh: true } });
      tl.to(track, { x: () => -distance(), ease: 'none' }, 0).fromTo(bar, { scaleX: 0 }, { scaleX: 1, ease: 'none' }, 0);
      for (const img of track.querySelectorAll('img')) {
        gsap.fromTo(img, { scale: 1.15 }, { scale: 1, ease: 'none', scrollTrigger: { trigger: img.parentElement, containerAnimation: tl, start: 'left right', end: 'center center', scrub: true } });
      }
      return () => section.classList.remove('is-pinned');
    }
  });
}
