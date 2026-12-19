import { whatsappUrl, assetUrl } from './config.js';
import { t } from './i18n.js';
import { getMenu } from './data.js';

// The menu as a book: a cover, a contents page, the printed menu paginated to the paper size, a back cover.
// Wide screens show two pages side by side; phones show one page and turn it toward the reader.

// The data will come from a spreadsheet later, so every value is escaped before it meets the page.
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const EPS = 0.1; // px of depth between stacked leaves, so flat pages never fight for the same plane
const SINGLE = '(max-width: 39.99rem)';
const STILL = '(prefers-reduced-motion: reduce)';

const leader = '<span class="dish-leader" aria-hidden="true"></span>';
const dish = (i) => `<div class="dish">
  <p class="dish-line"><span class="dish-name">${esc(i.label)}</span>${leader}<span class="dish-price">${esc(i.price)} lei</span></p>
  ${i.desc || i.size ? `<p class="dish-desc">${esc([i.desc, i.size].filter(Boolean).join(', '))}</p>` : ''}
</div>`;

// Every piece of a page, in reading order. `keep` holds a heading to the block after it; `start` opens a new page.
function blocks(menu) {
  const out = [];
  for (const c of menu.chapters) {
    out.push({ start: c.id, keep: true, html: `<h3 class="chapter-title">${esc(c.name)}</h3>` });
    for (const s of c.sections) {
      if (s.title !== c.name) {
        out.push({ keep: true, html: `<h4 class="sect-title">${esc(s.title)}</h4>${s.lead ? `<p class="sect-lead">${esc(s.lead)}</p>` : ''}` });
      }
      for (const i of s.items) out.push({ html: dish(i) });
    }
  }
  const a = menu.allergens;
  out.push({ start: 'alergeni', keep: true, html: `<h3 class="chapter-title">${esc(t('Alergeni'))}</h3>` });
  out.push({ keep: true, html: `<p class="allergen-intro">${esc(a.intro)}</p>` });
  a.groups.forEach((g, n) => out.push({ html: `<p class="allergen"><span class="allergen-n">${n + 1}</span>${esc(g)}</p>` }));
  out.push({ html: `<p class="allergen-notice">${esc(a.notice)}</p>` });
  return out;
}

// Fill a probe page block by block; when one spills, it moves to a fresh page with any heading tied to it.
function paginate(probe, list) {
  const pages = [];
  let cur = [];
  const fits = () => probe.scrollHeight <= probe.clientHeight;
  const flush = () => { if (cur.length) pages.push(cur); cur = []; probe.innerHTML = ''; };
  for (const b of list) {
    if (b.start) flush();
    probe.insertAdjacentHTML('beforeend', b.html);
    cur.push(b);
    if (fits() || cur.length === 1) continue;
    const carry = [cur.pop()];
    while (cur.length && cur.at(-1).keep) carry.unshift(cur.pop());
    if (cur.length) pages.push(cur);
    cur = carry;
    probe.innerHTML = cur.map((x) => x.html).join('');
  }
  flush();
  return pages;
}

const coverHtml = () => `<div class="cover-label"><img src="${assetUrl('assets/img/logo-cannoleria.png')}" width="236" height="116" alt="Cannoleria, La tradizione continua"></div>
  <p class="cover-place">Titulescu</p>
  <p class="cover-sub" lang="it">Il menù</p>
  <button class="btn btn-olive btn-glow cover-cta" type="button" data-book-open>${esc(t('Deschide meniul'))}</button>`;
const backHtml = () => `<p class="back-name">Cannoleria Titulescu</p>
  <p>Șos. Nicolae Titulescu 92<br>${esc(t('Sector 1, București'))}</p>
  <p>0773 957 224</p>`;

export async function initMenu() {
  const section = document.getElementById('meniu');
  const stage = section.querySelector('[data-book-stage]');

  let menu;
  try {
    menu = await getMenu();
  } catch {
    stage.innerHTML = `<p class="menu-error">${esc(t('Meniul nu s-a încărcat. Reîncarcă pagina sau'))} <a class="link-quiet" data-whatsapp href="${whatsappUrl()}">${esc(t('întreabă-ne pe WhatsApp'))}</a>.</p>`;
    return;
  }
  // Measure with the faces the pages are set in, including the Romanian letters from the extended subsets.
  await Promise.all(['500 1em "Bodoni Moda"', 'italic 500 1em "Bodoni Moda"', '600 1em "Bodoni Moda"', '400 1em "Hanken Grotesk"']
    .map((f) => document.fonts.load(f, 'Aăâîșț')));

  stage.innerHTML = `<div class="book-shadow" aria-hidden="true"></div><div class="book" data-book aria-label="${esc(t('Meniul Cannoleria Titulescu'))}" role="group" tabindex="-1"></div>
    <div class="book-controls">
      <button class="book-btn" type="button" data-book-prev aria-label="${esc(t('Pagina anterioară'))}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button>
      <p class="book-status" data-book-status role="status"></p>
      <button class="book-btn" type="button" data-book-next aria-label="${esc(t('Pagina următoare'))}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button>
      <button class="book-contents" type="button" data-book-contents>${esc(t('Cuprins'))}</button>
    </div>`;
  const book = stage.querySelector('[data-book]');
  const statusEl = stage.querySelector('[data-book-status]');
  const prevBtn = stage.querySelector('[data-book-prev]');
  const nextBtn = stage.querySelector('[data-book-next]');
  const still = matchMedia(STILL);
  const single = matchMedia(SINGLE);

  let leaves = [];
  let faces = [];
  let chapterFace = {};
  let k = 0; // leaves turned
  let size = '';

  const max = () => (single.matches ? leaves.length - 1 : leaves.length);

  function build() {
    const isSingle = single.matches;
    book.dataset.mode = stage.dataset.mode = isSingle ? 'single' : 'spread';
    book.innerHTML = '<div class="leaf" aria-hidden="true" style="visibility:hidden"><div class="face page" data-probe></div></div>';
    const pages = paginate(book.querySelector('[data-probe]'), blocks(menu));
    size = `${book.offsetWidth}x${book.offsetHeight}`;

    // Face 0 is the cover, face 1 the contents; chapter n starts on face 2 + its first page.
    faces = [{ kind: 'cover' }, { kind: 'toc' }];
    chapterFace = {};
    for (const p of pages) {
      if (p[0].start) chapterFace[p[0].start] = faces.length;
      faces.push({ kind: 'page', html: p.map((b) => b.html).join('') });
    }
    if (!isSingle && faces.length % 2 === 0) faces.push({ kind: 'blank' }); // the back cover must land on a leaf's back
    faces.push({ kind: 'back' });

    const toc = [...menu.chapters.map((c) => [c.id, c.name]), ['alergeni', t('Alergeni')]]
      .map(([id, name]) => `<li><button type="button" data-goto="${esc(id)}"><span class="toc-name">${esc(name)}</span>${leader}<span class="toc-page" aria-hidden="true">${chapterFace[id]}</span></button></li>`)
      .join('');
    const face = (f, n, side) => {
      const base = `face face-${side}`;
      if (f.kind === 'cover') return `<div class="${base} cover" data-page="cover">${coverHtml()}</div>`;
      if (f.kind === 'back') return `<div class="${base} cover cover-back" data-page="back">${backHtml()}</div>`;
      if (f.kind === 'blank') return `<div class="${base} page" data-page="blank"></div>`;
      const body = f.kind === 'toc' ? `<h3 class="chapter-title">${esc(t('Cuprins'))}</h3><ol class="toc" role="list">${toc}</ol>` : f.html;
      return `<div class="${base} page${f.kind === 'toc' ? ' page-toc' : ''}" data-page="${n}">${body}<span class="folio" aria-hidden="true">${n}</span></div>`;
    };
    const pairs = isSingle
      ? faces.map((f, i) => [face(f, i, 'front'), `<div class="face face-back page" data-page="blank"></div>`])
      : faces.reduce((acc, f, i) => (i % 2 ? acc.at(-1).push(face(f, i, 'back')) : acc.push([face(f, i, 'front')]), acc), []);
    book.innerHTML = pairs.map(([front, back]) => `<div class="leaf">${front}${back}</div>`).join('');
    leaves = [...book.children];
    k = Math.min(k, max());
    show(k, true);
  }

  function show(target, instant = false) {
    const from = k;
    k = Math.max(0, Math.min(target, max()));
    const n = leaves.length;
    // A jump across several leaves riffles them one after another, in the direction of travel.
    const moving = [];
    leaves.forEach((leaf, j) => {
      const turned = j < k;
      if (turned !== leaf.classList.contains('is-turned')) moving.push(leaf);
      leaf.classList.toggle('is-turned', turned);
      leaf.style.transform = turned ? `rotateY(-180deg) translateZ(${-(j + 1) * EPS}px)` : `rotateY(0deg) translateZ(${(n - j) * EPS}px)`;
      leaf.style.zIndex = turned ? j + 1 : n - j;
    });
    if (k < from) moving.reverse();
    if (k > 0) leaves[0].classList.remove('is-peeking'); // opening cuts the invitation short
    moving.forEach((leaf, i) => { leaf.style.transitionDelay = instant || still.matches ? '0ms' : `${Math.min(i, 8) * 70}ms`; });

    // Only the faces in front of the reader stay in the reading and tab order.
    const isSingle = single.matches;
    const hadFocus = book.contains(document.activeElement);
    leaves.forEach((leaf, j) => {
      const [front, back] = leaf.children;
      front.inert = j !== k;
      back.inert = isSingle ? true : j !== k - 1;
    });
    // A contents link that just turned away would drop focus to the page; keep it on the book for the arrow keys.
    if (hadFocus && document.activeElement.closest('[inert]')) book.focus({ preventScroll: true });
    book.dataset.state = stage.dataset.state = k === 0 ? 'closed' : !isSingle && k === n ? 'end' : 'open';

    const interior = faces.length - 2;
    if (k === 0) statusEl.textContent = t('Coperta');
    else if (isSingle) statusEl.textContent = k === faces.length - 1 ? t('Coperta din spate') : t('Pagina {k} din {n}', { k, n: interior });
    else statusEl.textContent = k === n ? t('Coperta din spate') : t('Paginile {a}–{b} din {n}', { a: 2 * k - 1, b: 2 * k, n: interior });
    prevBtn.disabled = k === 0;
    nextBtn.disabled = k === max();
  }

  const go = (d) => show(k + d);
  const toFace = (f) => show(single.matches ? f : Math.ceil(f / 2));

  // The recommender asks for a chapter; the book opens there.
  document.addEventListener('menu:goto', (e) => { if (e.detail.chapter in chapterFace) toFace(chapterFace[e.detail.chapter]); });
  prevBtn.addEventListener('click', () => go(-1));
  nextBtn.addEventListener('click', () => go(1));
  stage.querySelector('[data-book-contents]').addEventListener('click', () => toFace(1));
  section.addEventListener('keydown', (e) => {
    if (e.target.closest('input, textarea, select')) return;
    if (e.key === 'ArrowRight') { go(1); e.preventDefault(); }
    if (e.key === 'ArrowLeft') { go(-1); e.preventDefault(); }
  });

  // A tap on a page turns it: the right page forward, the left page back. A sideways drag does the same.
  let down = null;
  let swiped = false;
  book.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY }; swiped = false; });
  book.addEventListener('pointerup', (e) => {
    if (!down) return;
    const dx = e.clientX - down.x;
    const dy = e.clientY - down.y;
    down = null;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) { swiped = true; go(dx < 0 ? 1 : -1); }
  });
  book.addEventListener('click', (e) => {
    if (swiped) { swiped = false; return; }
    if (e.target.closest('[data-book-open]')) return show(1);
    const goto = e.target.closest('[data-goto]');
    if (goto) return toFace(chapterFace[goto.dataset.goto]);
    if (e.target.closest('button, a')) return;
    const face = e.target.closest('.face');
    if (!face) return;
    if (single.matches) go(e.clientX < book.getBoundingClientRect().left + book.offsetWidth * 0.3 ? -1 : 1);
    else go(face.classList.contains('face-back') ? -1 : 1);
  });

  build();
  single.addEventListener('change', build);
  // The paper follows the viewport; a new size means a new pagination.
  new ResizeObserver(() => { if (`${book.offsetWidth}x${book.offsetHeight}` !== size) build(); }).observe(book);

  // Once, when the closed book first comes into view, the cover lifts a little to say it opens.
  if (!still.matches) {
    new IntersectionObserver(([e], io) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      if (k > 0) return;
      leaves[0].classList.add('is-peeking');
      leaves[0].addEventListener('animationend', (ev) => ev.currentTarget.classList.remove('is-peeking'), { once: true });
    }, { threshold: 0.6 }).observe(book);
  }
}
