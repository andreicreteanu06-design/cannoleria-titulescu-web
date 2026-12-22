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
  if (!hero) return header.classList.add('is-solid'); // pages without the film start under a solid header
  new IntersectionObserver(([entry]) => header.classList.toggle('is-solid', !entry.isIntersecting), {
    rootMargin: `-${header.offsetHeight}px 0px 0px 0px`,
  }).observe(hero);
}

// On phones, a reserve and call bar stays in reach.
export function initActionBar() {
  const bar = document.querySelector('[data-action-bar]');
  const hero = document.getElementById('hero');
  // Hidden over the film, the booking and the contact block, which already hold the same two actions.
  const quiet = [hero, document.getElementById('rezervare'), document.getElementById('contact')].filter(Boolean);
  const seen = new Map();
  const update = () => { bar.hidden = quiet.some((el) => seen.get(el)); };
  const io = new IntersectionObserver((entries) => { for (const e of entries) seen.set(e.target, e.isIntersecting); update(); }, { rootMargin: '-80px 0px -20% 0px' }); // the top 80px sit under the header
  for (const el of quiet) io.observe(el);
  update();
}
