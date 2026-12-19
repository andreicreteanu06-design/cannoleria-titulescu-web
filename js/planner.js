import { waUrl } from './config.js';
import { esc } from './data.js';

// The Cannoleria table planner: guests, a month calendar, the day's hours, then a name.
// There is no booking system behind it: the hours are the opening hours, and the request leaves as a WhatsApp message.
// Nothing here says a table is confirmed; the restaurant confirms by replying.

const HOURS = { weekday: ['10:30', '21:00'], weekend: ['12:30', '21:00'] }; // last request an hour before the 22:00 close
const DAYS_AHEAD = 60;
const LEAD_MIN = 60; // today's hours stop an hour before now
const MAX_PEOPLE = 8;

const pad = (n) => String(n).padStart(2, '0');
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const toMin = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
const toTime = (min) => `${pad(Math.floor(min / 60))}:${pad(min % 60)}`;
const fmt = (d, o) => new Intl.DateTimeFormat('ro-RO', o).format(d);
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const dayLong = (d) => fmt(d, { weekday: 'long', day: 'numeric', month: 'long' });
const people = (p) => (p === 'more' ? `mai mult de ${MAX_PEOPLE} persoane` : p === 1 ? 'o persoană' : `${p} persoane`);
const arrow = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;

export function slotsFor(date, now = new Date()) {
  const [from, to] = HOURS[[0, 6].includes(date.getDay()) ? 'weekend' : 'weekday'];
  const out = [];
  for (let m = toMin(from); m <= toMin(to); m += 30) out.push(toTime(m));
  if (ymd(date) !== ymd(now)) return out;
  const earliest = now.getHours() * 60 + now.getMinutes() + LEAD_MIN;
  return out.filter((t) => toMin(t) >= earliest);
}

export function initPlanner() {
  const root = document.querySelector('[data-planner]');
  const main = root.querySelector('[data-planner-main]');
  const sum = {
    people: root.querySelector('[data-sum-people]'),
    date: root.querySelector('[data-sum-date]'),
    time: root.querySelector('[data-sum-time]'),
  };
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const last = new Date(today);
  last.setDate(last.getDate() + DAYS_AHEAD);
  const open = (d) => d >= today && d <= last && slotsFor(d).length > 0;

  const state = { people: 2, date: null, time: null, step: 'pick', view: new Date(today.getFullYear(), today.getMonth(), 1), name: '', note: '' };
  // Like a good host, the first open day is already chosen, so the hours show at once.
  for (const d = new Date(today); d <= last; d.setDate(d.getDate() + 1)) {
    if (open(d)) { state.date = ymd(d); break; }
  }

  function summary() {
    sum.people.textContent = cap(people(state.people));
    sum.date.textContent = state.date ? cap(dayLong(parse(state.date))) : 'Alege';
    sum.time.textContent = state.time || 'Alege';
  }

  function calendar() {
    const v = state.view;
    const firstDow = (v.getDay() + 6) % 7; // Monday first
    const daysIn = new Date(v.getFullYear(), v.getMonth() + 1, 0).getDate();
    const cells = Array.from({ length: firstDow }, () => '<span class="cal-blank" aria-hidden="true"></span>');
    for (let n = 1; n <= daysIn; n++) {
      const d = new Date(v.getFullYear(), v.getMonth(), n);
      const key = ymd(d);
      const ok = open(d);
      const label = `${dayLong(d)}${ok ? '' : ', indisponibil'}`;
      cells.push(`<button type="button" class="cal-day${key === ymd(today) ? ' is-today' : ''}" data-date="${key}" aria-label="${label}" aria-pressed="${key === state.date}"${ok ? '' : ' disabled'}>${n}</button>`);
    }
    const prevOff = v <= new Date(today.getFullYear(), today.getMonth(), 1);
    const nextOff = new Date(v.getFullYear(), v.getMonth() + 1, 1) > last;
    return `<div class="planner-cal">
      <div class="cal-head">
        <p class="cal-month" aria-live="polite">${cap(fmt(v, { month: 'long', year: 'numeric' }))}</p>
        <button type="button" class="cal-nav" data-month="-1" aria-label="Luna anterioară"${prevOff ? ' disabled' : ''}>${arrow('M15 5l-7 7 7 7')}</button>
        <button type="button" class="cal-nav" data-month="1" aria-label="Luna următoare"${nextOff ? ' disabled' : ''}>${arrow('M9 5l7 7-7 7')}</button>
      </div>
      <div class="cal-dow" aria-hidden="true"><span>L</span><span>Ma</span><span>Mi</span><span>J</span><span>V</span><span>S</span><span>D</span></div>
      <div class="cal-grid">${cells.join('')}</div>
    </div>`;
  }

  function slots() {
    if (!state.date) return '<div class="planner-slots"><p class="slots-empty">Alege o zi din calendar.</p></div>';
    const d = parse(state.date);
    const list = slotsFor(d);
    const row = (t) => `<div class="slot-row${t === state.time ? ' is-chosen' : ''}">
      <button type="button" class="slot" data-slot="${t}" aria-pressed="${t === state.time}" aria-label="${dayLong(d)}, ora ${t}">${t}</button>
      ${t === state.time ? '<button type="button" class="slot-go" data-go>Continuă</button>' : ''}
    </div>`;
    const lunch = list.filter((t) => toMin(t) < 16 * 60);
    const later = list.filter((t) => toMin(t) >= 16 * 60);
    const group = (title, ts) => (ts.length ? `<div class="slot-group"><p class="slot-group-title">${title}</p>${ts.map(row).join('')}</div>` : '');
    return `<div class="planner-slots">
      <p class="slots-day">${cap(fmt(d, { weekday: 'long' }))} <span>${fmt(d, { day: 'numeric', month: 'long' })}</span></p>
      <div class="slots-list">${group('Prânz', lunch)}${group('După-amiază și seară', later)}</div>
    </div>`;
  }

  function pick() {
    const chips = [...Array(MAX_PEOPLE).keys()].map((i) => i + 1).concat('more')
      .map((p) => `<button type="button" class="people-chip" data-people="${p}" aria-pressed="${p === state.people}" aria-label="${p === 'more' ? `Mai mult de ${MAX_PEOPLE} persoane` : people(p)}">${p === 'more' ? `${MAX_PEOPLE}+` : p}</button>`)
      .join('');
    return `<div class="planner-step planner-pick">
      <div class="planner-people"><p class="planner-h" id="planner-people-h">Câte persoane?</p><div class="people-chips" role="group" aria-labelledby="planner-people-h">${chips}</div></div>
      ${calendar()}
      ${slots()}
    </div>`;
  }

  function details() {
    return `<form class="planner-step planner-form" novalidate>
      <button type="button" class="planner-back" data-back>${arrow('M15 5l-7 7 7 7')}Înapoi</button>
      <p class="planner-h">Pe ce nume rezervăm?</p>
      <div class="field">
        <label for="pl-name">Nume</label>
        <input id="pl-name" name="name" autocomplete="name" required value="${esc(state.name)}" aria-describedby="pl-name-err">
        <p class="field-error" id="pl-name-err" hidden>Scrie-ne numele pe care ținem masa.</p>
      </div>
      <div class="field">
        <label for="pl-note">Ceva ce trebuie să știm? <span class="field-opt">(opțional)</span></label>
        <textarea id="pl-note" name="note" rows="3" placeholder="O alergie, un scaun pentru copii, o aniversare">${esc(state.note)}</textarea>
      </div>
      <button type="submit" class="btn btn-primary btn-glow planner-send">Trimite cererea pe WhatsApp</button>
      <p class="planner-fine">Se deschide WhatsApp cu mesajul gata scris. Masa e rezervată după ce îți răspundem.</p>
    </form>`;
  }

  function message() {
    const note = state.note.trim();
    return `Bună ziua, sunt ${state.name.trim()}. Aș dori o masă pentru ${people(state.people)}, ${dayLong(parse(state.date))}, la ora ${state.time}.${note ? `\nDe știut: ${note}` : ''}`;
  }

  function sent() {
    return `<div class="planner-step planner-sent" role="status" tabindex="-1">
      <p class="planner-h">Cererea e gata în WhatsApp</p>
      <p>Masa e rezervată după ce îți răspundem acolo. Dacă WhatsApp nu s-a deschis, <a class="link-quiet" href="${esc(waUrl(message()))}" target="_blank" rel="noopener">deschide-l de aici</a>.</p>
      <button type="button" class="planner-back" data-restart>Fă altă cerere</button>
    </div>`;
  }

  function render(focusSel) {
    main.innerHTML = { pick, details, sent }[state.step]();
    root.dataset.step = state.step;
    summary();
    if (focusSel) main.querySelector(focusSel)?.focus({ preventScroll: true });
  }

  main.addEventListener('click', (e) => {
    const t = e.target.closest('button');
    if (!t) return;
    if (t.dataset.people) { state.people = t.dataset.people === 'more' ? 'more' : Number(t.dataset.people); return render(`[data-people="${t.dataset.people}"]`); }
    if (t.dataset.month) { state.view = new Date(state.view.getFullYear(), state.view.getMonth() + Number(t.dataset.month), 1); return render(`[data-month="${t.dataset.month}"]:not(:disabled)`); }
    if (t.dataset.date) { state.date = t.dataset.date; state.time = null; return render(`[data-date="${t.dataset.date}"]`); }
    if (t.dataset.slot) { state.time = t.dataset.slot; return render('[data-go]'); }
    if ('go' in t.dataset) { state.step = 'details'; return render('#pl-name'); }
    if ('back' in t.dataset) { state.step = 'pick'; return render(`[data-slot="${state.time}"]`); }
    if ('restart' in t.dataset) { Object.assign(state, { step: 'pick', time: null, note: '' }); return render('[data-people]'); }
  });
  main.addEventListener('input', (e) => { if (e.target.name in state) state[e.target.name] = e.target.value; });
  main.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = main.querySelector('#pl-name');
    const err = main.querySelector('#pl-name-err');
    const bad = name.value.trim().length < 2;
    name.setAttribute('aria-invalid', String(bad));
    err.hidden = !bad;
    if (bad) { name.focus(); return; }
    window.open(waUrl(message()), '_blank', 'noopener');
    state.step = 'sent';
    render('.planner-sent');
  });

  render();
}
