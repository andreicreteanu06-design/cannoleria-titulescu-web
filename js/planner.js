import { waUrl, CLOSED_DAYS } from './config.js';
import { t, locale } from './i18n.js';
import { esc } from './data.js';

// The Cannoleria table planner: guests, a month calendar, the day's hours, then a name.
// There is no booking system behind it: the hours are the opening hours, and the request leaves as a WhatsApp message.
// Nothing here says a table is confirmed; the restaurant confirms by replying.

const HOURS = { weekday: ['10:30', '21:00'], weekend: ['12:30', '21:00'] }; // last request an hour before the 22:00 close
const DAYS_AHEAD = 60;
const LEAD_MIN = 60; // today's hours stop an hour before now
const MAX_PEOPLE = 8;
const DOW = ['L', 'Ma', 'Mi', 'J', 'V', 'S', 'D']; // Monday first, as the restaurant writes it
// One-tap answers on the name step, so a guest can say the usual things without typing. All optional.
const OCCASIONS = ['Prânz de lucru', 'Cină', 'Aniversare', 'Cu familia'];
const EXTRAS = ['Vin cu copii', 'Cineva are o alergie', 'Mâncăm de post sau vegan'];

const pad = (n) => String(n).padStart(2, '0');
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const toMin = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
const toTime = (min) => `${pad(Math.floor(min / 60))}:${pad(min % 60)}`;
const fmt = (d, o) => new Intl.DateTimeFormat(locale, o).format(d);
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const dayLong = (d) => fmt(d, { weekday: 'long', day: 'numeric', month: 'long' });
const people = (p) => (p === 'more' ? t('mai mult de {n} persoane', { n: MAX_PEOPLE }) : p === 1 ? t('o persoană') : t('{n} persoane', { n: p }));
const WA_ICON = '<svg class="wa-icon" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"/></svg>';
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
  const open = (d) => d >= today && d <= last && !CLOSED_DAYS.includes(ymd(d)) && slotsFor(d).length > 0;

  const state = { people: 2, date: null, time: null, step: 'pick', view: new Date(today.getFullYear(), today.getMonth(), 1), name: '', note: '', occasion: '', extras: [] };
  // Like a good host, the first open day is already chosen, so the hours show at once.
  for (const d = new Date(today); d <= last; d.setDate(d.getDate() + 1)) {
    if (open(d)) { state.date = ymd(d); break; }
  }

  function summary() {
    sum.people.textContent = cap(people(state.people));
    sum.date.textContent = state.date ? cap(dayLong(parse(state.date))) : t('Alege');
    sum.time.textContent = state.time || t('Alege');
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
      const label = `${dayLong(d)}${ok ? '' : t(', indisponibil')}`;
      cells.push(`<button type="button" class="cal-day${key === ymd(today) ? ' is-today' : ''}" data-date="${key}" aria-label="${label}" aria-pressed="${key === state.date}"${ok ? '' : ' disabled'}>${n}</button>`);
    }
    const prevOff = v <= new Date(today.getFullYear(), today.getMonth(), 1);
    const nextOff = new Date(v.getFullYear(), v.getMonth() + 1, 1) > last;
    return `<div class="planner-cal">
      <div class="cal-head">
        <p class="cal-month" aria-live="polite">${cap(fmt(v, { month: 'long', year: 'numeric' }))}</p>
        <button type="button" class="cal-nav" data-month="-1" aria-label="${t('Luna anterioară')}"${prevOff ? ' disabled' : ''}>${arrow('M15 5l-7 7 7 7')}</button>
        <button type="button" class="cal-nav" data-month="1" aria-label="${t('Luna următoare')}"${nextOff ? ' disabled' : ''}>${arrow('M9 5l7 7-7 7')}</button>
      </div>
      <div class="cal-dow" aria-hidden="true">${DOW.map((x) => `<span>${t(x)}</span>`).join('')}</div>
      <div class="cal-grid">${cells.join('')}</div>
    </div>`;
  }

  function slots() {
    if (!state.date) return `<div class="planner-slots"><p class="slots-empty">${t('Alege o zi din calendar.')}</p></div>`;
    const d = parse(state.date);
    const list = slotsFor(d);
    const row = (slot) => `<div class="slot-row${slot === state.time ? ' is-chosen' : ''}">
      <button type="button" class="slot" data-slot="${slot}" aria-pressed="${slot === state.time}" aria-label="${t('{day}, ora {time}', { day: dayLong(d), time: slot })}">${slot}</button>
      ${slot === state.time ? `<button type="button" class="slot-go" data-go>${t('Continuă')}</button>` : ''}
    </div>`;
    const lunch = list.filter((t) => toMin(t) < 16 * 60);
    const later = list.filter((t) => toMin(t) >= 16 * 60);
    const group = (title, ts) => (ts.length ? `<div class="slot-group"><p class="slot-group-title">${title}</p>${ts.map(row).join('')}</div>` : '');
    return `<div class="planner-slots">
      <p class="slots-day">${cap(fmt(d, { weekday: 'long' }))} <span>${fmt(d, { day: 'numeric', month: 'long' })}</span></p>
      <div class="slots-list">${group(t('Prânz'), lunch)}${group(t('După-amiază și seară'), later)}</div>
    </div>`;
  }

  function pick() {
    const chips = [...Array(MAX_PEOPLE).keys()].map((i) => i + 1).concat('more')
      .map((p) => `<button type="button" class="people-chip" data-people="${p}" aria-pressed="${p === state.people}" aria-label="${p === 'more' ? t('Mai mult de {n} persoane', { n: MAX_PEOPLE }) : people(p)}">${p === 'more' ? `${MAX_PEOPLE}+` : p}</button>`)
      .join('');
    return `<div class="planner-step planner-pick">
      <div class="planner-people"><p class="planner-h" id="planner-people-h">${t('Câte persoane?')}</p><div class="people-chips" role="group" aria-labelledby="planner-people-h">${chips}</div></div>
      ${calendar()}
      ${slots()}
    </div>`;
  }

  function details() {
    return `<form class="planner-step planner-form" novalidate>
      <button type="button" class="planner-back" data-back>${arrow('M15 5l-7 7 7 7')}${t('Înapoi')}</button>
      <p class="planner-h">${t('Pe ce nume rezervăm?')}</p>
      <div class="field">
        <label for="pl-name">${t('Nume')}</label>
        <input id="pl-name" name="name" autocomplete="name" required value="${esc(state.name)}" aria-describedby="pl-name-err">
        <p class="field-error" id="pl-name-err" hidden>${t('Scrie-ne numele pe care ținem masa.')}</p>
      </div>
      ${chips('Ocazia', 'occasion', OCCASIONS, (o) => o === state.occasion)}
      ${chips('De știut', 'extra', EXTRAS, (x) => state.extras.includes(x))}
      <div class="field">
        <label for="pl-note">${t('Ceva ce trebuie să știm?')} <span class="field-opt">${t('(opțional)')}</span></label>
        <textarea id="pl-note" name="note" rows="3" placeholder="${t('O alergie, un scaun pentru copii, o aniversare')}">${esc(state.note)}</textarea>
      </div>
      <button type="submit" class="btn btn-whatsapp planner-send">${WA_ICON}${t('Trimite cererea pe WhatsApp')}</button>
      <p class="planner-fine">${t('Se deschide WhatsApp cu mesajul gata scris. Masa e rezervată după ce îți răspundem.')}</p>
    </form>`;
  }

  function chips(title, key, list, on) {
    const id = `pl-${key}-h`;
    return `<div class="planner-chips"><p class="planner-chips-h" id="${id}">${t(title)} <span class="field-opt">${t('(opțional)')}</span></p>
      <div class="people-chips" role="group" aria-labelledby="${id}">${list.map((x) => `<button type="button" class="people-chip planner-chip" data-${key}="${x}" aria-pressed="${on(x)}">${t(x)}</button>`).join('')}</div></div>`;
  }

  function message() {
    const low = (x) => t(x).toLocaleLowerCase(locale);
    const know = [...state.extras.map(low), state.note.trim()].filter(Boolean).join('; ');
    return t('Bună ziua, sunt {name}. Aș dori o masă pentru {people}, {day}, la ora {time}.', { name: state.name.trim(), people: people(state.people), day: dayLong(parse(state.date)), time: state.time })
      + (state.occasion ? `\n${t('Ocazia:')} ${low(state.occasion)}.` : '')
      + (know ? `\n${t('De știut:')} ${know}` : '');
  }

  function sent() {
    return `<div class="planner-step planner-sent" role="status" tabindex="-1">
      <p class="planner-h">${t('Cererea e gata în WhatsApp')}</p>
      <p>${t('Masa e rezervată după ce îți răspundem acolo. Dacă WhatsApp nu s-a deschis,')} <a class="link-quiet" href="${esc(waUrl(message()))}" target="_blank" rel="noopener">${t('deschide-l de aici')}</a>.</p>
      <button type="button" class="planner-back" data-restart>${t('Fă altă cerere')}</button>
    </div>`;
  }

  function render(focusSel) {
    main.innerHTML = { pick, details, sent }[state.step]();
    root.dataset.step = state.step;
    summary();
    if (focusSel) main.querySelector(focusSel)?.focus({ preventScroll: true });
  }

  main.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.people) { state.people = b.dataset.people === 'more' ? 'more' : Number(b.dataset.people); return render(`[data-people="${b.dataset.people}"]`); }
    if (b.dataset.month) { state.view = new Date(state.view.getFullYear(), state.view.getMonth() + Number(b.dataset.month), 1); return render(`[data-month="${b.dataset.month}"]:not(:disabled)`); }
    if (b.dataset.date) { state.date = b.dataset.date; state.time = null; return render(`[data-date="${b.dataset.date}"]`); }
    if (b.dataset.slot) { state.time = b.dataset.slot; return render('[data-go]'); }
    if (b.dataset.occasion) { state.occasion = state.occasion === b.dataset.occasion ? '' : b.dataset.occasion; return render(`[data-occasion="${b.dataset.occasion}"]`); }
    if (b.dataset.extra) { const x = b.dataset.extra; state.extras = state.extras.includes(x) ? state.extras.filter((e) => e !== x) : [...state.extras, x]; return render(`[data-extra="${x}"]`); }
    if ('go' in b.dataset) { state.step = 'details'; return render('#pl-name'); }
    if ('back' in b.dataset) { state.step = 'pick'; return render(`[data-slot="${state.time}"]`); }
    if ('restart' in b.dataset) { Object.assign(state, { step: 'pick', time: null, note: '', occasion: '', extras: [] }); return render('[data-people]'); }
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
