// Side panel on small screens: a native modal <dialog>, so focus trap, Escape and the inert page come free.
export function initNav() {
  const dialog = document.getElementById('site-menu');
  const toggle = document.querySelector('[data-menu-open]');
  let viaLink = false;

  toggle.addEventListener('click', () => {
    viaLink = false;
    dialog.showModal();
    toggle.setAttribute('aria-expanded', 'true');
  });
  dialog.querySelector('[data-menu-close]').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (e) => {
    if (e.target.closest('a[href^="#"]')) { viaLink = true; dialog.close(); }
    else if (e.target === dialog) dialog.close(); // the dimmed page beside the panel is the dialog's own backdrop
  });
  dialog.addEventListener('close', () => {
    toggle.setAttribute('aria-expanded', 'false');
    if (!viaLink) toggle.focus(); // a chosen link moves the reader on; anything else returns to the button
  });
}

// The header stays clear over the film and turns solid once the hero has scrolled under it.
export function initHeaderState() {
  const header = document.querySelector('[data-header]');
  const hero = document.getElementById('hero');
  new IntersectionObserver(([entry]) => header.classList.toggle('is-solid', !entry.isIntersecting), {
    rootMargin: `-${header.offsetHeight}px 0px 0px 0px`,
  }).observe(hero);
}

// The navigation marks the section being read.
export function initScrollSpy() {
  const links = [...document.querySelectorAll('.nav-link, .site-menu-list a')];
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      const id = e.target.id === 'hero' ? 'acasa' : e.target.id;
      for (const a of links) a.hash === `#${id}` ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current');
    }
  }, { rootMargin: '-45% 0px -50% 0px' });
  // every section, linked or not, so the mark clears over the planner and the questions
  for (const el of document.querySelectorAll('main section[id], footer[id]')) io.observe(el);
}

// On phones, a reserve-and-call bar once the film is behind; it steps aside where the planner and the contacts already are.
export function initActionBar() {
  const bar = document.querySelector('[data-action-bar]');
  const hero = document.getElementById('hero');
  const quiet = [document.getElementById('rezervare'), document.getElementById('contact')];
  const seen = new Map();
  const update = () => { bar.hidden = seen.get(hero) || quiet.some((el) => seen.get(el)); };
  const io = new IntersectionObserver((entries) => { for (const e of entries) seen.set(e.target, e.isIntersecting); update(); }, { rootMargin: '-80px 0px -20% 0px' }); // the top 80px sit under the header
  for (const el of [hero, ...quiet]) io.observe(el);
}
