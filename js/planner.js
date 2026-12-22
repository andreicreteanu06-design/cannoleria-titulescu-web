import { waUrl, CLOSED_DAYS, WA_ICON, EMAIL } from './config.js';
import { t, locale } from './i18n.js';
import { esc } from './data.js';

// The Cannoleria table planner: guests, a month calendar with the day's hours beside it, then a name and an email.
// The booking goes to the restaurant's Google Apps Script web app (google-apps-script/Rezervari.gs), whose address sits in
// data-booking-url on [data-planner]. It writes the Sheet and emails the guest; only its answer makes the page say "booked".
// A group of more than 8 stays a request the restaurant answers. "Contact us directly" opens WhatsApp with the request written out.

const HOURS = { weekday: ['10:30', '21:00'], weekend: ['12:30', '21:00'] }; // last request an hour before the 22:00 close
const DAYS_AHEAD = 60;
const LEAD_MIN = 60; // today's hours stop an hour before now
const MAX_PEOPLE = 8;
const DOW = ['L', 'Ma', 'Mi', 'J', 'V', 'S', 'D']; // Monday first, as the restaurant writes it
// One-tap answers on the name step, so a guest can say the usual things without typing. All optional.
const OCCASIONS = ['Prânz de lucru', 'Cină', 'Aniversare', 'Cu familia'];
const EXTRAS = ['Vin cu copii', 'Cineva are o alergie', 'Mâncăm de post sau vegan'];
const ADDRESS = 'Cannoleria Titulescu, Șos. Nicolae Titulescu 92, București';
const PHONE = '0773 957 224';
const STAY_MIN = 90; // shortcut: every table gets 90 minutes in the guest's calendar, as in Rezervari.gs; change both together

const pad = (n) => String(n).padStart(2, '0');
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const toMin = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
const toTime = (min) => `${pad(Math.floor(min / 60))}:${pad(min % 60)}`;
const fmt = (d, o) => new Intl.DateTimeFormat(locale, o).format(d);
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const dayLong = (d) => fmt(d, { weekday: 'long', day: 'numeric', month: 'long' });
const people = (p) => (p === 'more' ? t('mai mult de {n} persoane', { n: MAX_PEOPLE }) : p === 1 ? t('o persoană') : t('{n} persoane', { n: p }));
const icsEsc = (s) => s.replace(/[\\;,]/g, (c) => `\\${c}`);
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

  const state = { people: 2, date: null, time: null, step: 'pick', view: new Date(today.getFullYear(), today.getMonth(), 1), name: '', email: '', phone: '', website: '', note: '', occasion: '', extras: [], status: '' };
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
      .map((p) => `<button type="button" class="people-chip" data-people="${p}" aria-pressed="${p === state.people}" aria-label="${p === 'more' ? t('{n}+ persoane', { n: MAX_PEOPLE }) : p === 1 ? t('1 persoană') : people(p)}">${p === 'more' ? `${MAX_PEOPLE}+` : p}</button>`)
      .join('');
    return `<div class="planner-step planner-pick">
      <div class="planner-people"><p class="planner-h" id="planner-people-h">${t('Câte persoane?')}</p><div class="people-chips" role="group" aria-labelledby="planner-people-h">${chips}</div></div>
      ${calendar()}
      ${slots()}
    </div>`;
  }

  function details() {
    const field = (id, key, label, attrs, { optional = false, note = '', error = '' } = {}) => `<div class="field">
        <label for="${id}">${t(label)}${optional ? ` <span class="field-opt">${t('(opțional)')}</span>` : ''}</label>
        <input id="${id}" name="${key}" ${attrs} value="${esc(state[key])}"${error ? ` aria-describedby="${id}-err${note ? ` ${id}-note` : ''}"` : ''}>
        ${note ? `<p class="field-note" id="${id}-note">${t(note)}</p>` : ''}
        ${error ? `<p class="field-error" id="${id}-err" hidden>${t(error)}</p>` : ''}
      </div>`;
    return `<form class="planner-step planner-form" novalidate>
      <button type="button" class="planner-back" data-back>${arrow('M15 5l-7 7 7 7')}${t('Înapoi')}</button>
      <p class="planner-h">${t('Pe ce nume rezervăm?')}</p>
      ${field('pl-name', 'name', 'Nume', 'autocomplete="name" required', { error: 'Scrie-ne numele pe care ținem masa.' })}
      ${field('pl-email', 'email', 'Email', 'type="email" inputmode="email" autocomplete="email" required', { note: 'Aici îți trimitem confirmarea.', error: 'Scrie o adresă de email, ca să-ți trimitem confirmarea.' })}
      ${field('pl-phone', 'phone', 'Telefon', 'type="tel" autocomplete="tel"', { optional: true })}
      <input class="hp" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
      ${chips('Ocazia', 'occasion', OCCASIONS, (o) => o === state.occasion)}
      ${chips('De știut', 'extra', EXTRAS, (x) => state.extras.includes(x))}
      <div class="field">
        <label for="pl-note">${t('Ceva ce trebuie să știm?')} <span class="field-opt">${t('(opțional)')}</span></label>
        <textarea id="pl-note" name="note" rows="3" placeholder="${t('O alergie, un scaun pentru copii, o aniversare')}">${esc(state.note)}</textarea>
      </div>
      <button type="submit" class="btn btn-primary planner-send">${t('Rezervă masa')}</button>
      <p class="planner-error" role="alert" data-error></p>
      <p class="planner-fine">${t('Confirmarea îți vine pe email imediat. Pentru grupuri de peste 8 persoane, te contactăm noi.')}</p>
      <p class="planner-fine">${t('Folosim datele doar pentru rezervare. Dacă ne spui despre o alergie, ești de acord să folosim informația ca să pregătim masa. Detalii în')} <a class="link-quiet" href="${new URL('../politica-de-confidentialitate.html', import.meta.url)}" target="_blank" rel="noopener">${t('politica de confidențialitate')}</a>.</p>
      <div class="planner-direct">
        <p>${t('Preferi să vorbim?')}</p>
        <button type="button" class="btn btn-whatsapp" data-wa>${WA_ICON}${t('Contactează-ne direct')}</button>
      </div>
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
    const when = { name: state.name.trim(), people: people(state.people), day: dayLong(parse(state.date)), time: state.time };
    return (when.name ? t('Bună ziua, sunt {name}. Aș dori o masă pentru {people}, {day}, la ora {time}.', when) : t('Bună ziua, aș dori o masă pentru {people}, {day}, la ora {time}.', when))
      + (state.occasion ? `\n${t('Ocazia:')} ${low(state.occasion)}.` : '')
      + (know ? `\n${t('De știut:')} ${know}` : '');
  }

  // The table in the guest's own calendar: a Google Calendar link and a file for Apple Calendar or Outlook, in Bucharest time.
  function calendarLinks() {
    const day = state.date.replaceAll('-', '');
    const [start, end] = [toMin(state.time), toMin(state.time) + STAY_MIN].map((m) => `${day}T${toTime(m).replace(':', '')}00`);
    const title = t('Masă la Cannoleria Titulescu');
    const note = t('Rezervare pentru {people}. Telefon: {phone}.', { people: people(state.people), phone: PHONE });
    const google = `https://calendar.google.com/calendar/render?${new URLSearchParams({ action: 'TEMPLATE', text: title, dates: `${start}/${end}`, ctz: 'Europe/Bucharest', location: ADDRESS, details: note })}`;
    const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Cannoleria Titulescu//Rezervari//RO', 'BEGIN:VEVENT',
      `UID:${start}-${Date.now()}@cannoleriatitulescu.ro`, `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '')}`,
      `DTSTART;TZID=Europe/Bucharest:${start}`, `DTEND;TZID=Europe/Bucharest:${end}`,
      `SUMMARY:${icsEsc(title)}`, `LOCATION:${icsEsc(ADDRESS)}`, `DESCRIPTION:${icsEsc(note)}`, 'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n');
    return { google, ics: `data:text/calendar;charset=utf-8,${encodeURIComponent(ics)}` };
  }

  function sent() {
    const when = { day: cap(dayLong(parse(state.date))), time: state.time, people: people(state.people), email: esc(state.email.trim()) };
    const again = `<button type="button" class="planner-back" data-restart>${t('Fă altă rezervare')}</button>`;
    if (state.status === 'group') {
      return `<div class="planner-step planner-sent" role="status" tabindex="-1">
      <p class="planner-h">${t('Am primit cererea pentru grup')}</p>
      <p>${t('{day}, ora {time}. Te contactăm la {email} ca să pregătim masa împreună.', when)}</p>
      ${again}
    </div>`;
    }
    const cal = calendarLinks();
    return `<div class="planner-step planner-sent" role="status" tabindex="-1">
      <p class="planner-h">${t('Masa e rezervată')}</p>
      <p>${t('{day}, ora {time}, pentru {people}. Ți-am trimis confirmarea la {email}.', when)}</p>
      <p class="planner-chips-h">${t('Adaugă în calendar')}</p>
      <div class="planner-cal-links">
        <a class="btn btn-ghost" href="${esc(cal.google)}" target="_blank" rel="noopener">Google Calendar</a>
        <a class="btn btn-ghost" href="${esc(cal.ics)}" download="cannoleria-titulescu.ics">${t('Apple sau Outlook')}</a>
      </div>
      ${again}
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
    if ('restart' in b.dataset) { Object.assign(state, { step: 'pick', time: null, note: '', occasion: '', extras: [], status: '' }); return render('[data-people]'); }
    if ('wa' in b.dataset) window.open(waUrl(message()), '_blank', 'noopener');
  });
  main.addEventListener('input', (e) => { if (e.target.name in state) state[e.target.name] = e.target.value; });
  main.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fail = (text) => { const box = main.querySelector('[data-error]'); box.textContent = text; };
    let first = null;
    for (const [id, bad] of [['pl-name', state.name.trim().length < 2], ['pl-email', !EMAIL.test(state.email.trim())]]) {
      const input = main.querySelector(`#${id}`);
      input.setAttribute('aria-invalid', String(bad));
      main.querySelector(`#${id}-err`).hidden = !bad;
      first ||= bad && input;
    }
    if (first) return first.focus();
    const url = root.dataset.bookingUrl;
    if (!url) return fail(t('Rezervările online nu sunt încă active. Scrie-ne pe WhatsApp sau sună la {phone}.', { phone: PHONE }));
    const send = main.querySelector('.planner-send');
    send.disabled = true;
    send.textContent = t('Se trimite…');
    fail('');
    try {
      // text/plain, the default for a string body: Apps Script answers it without a CORS preflight
      const r = await fetch(url, { method: 'POST', body: JSON.stringify({
        date: state.date, time: state.time, people: state.people, name: state.name.trim(), email: state.email.trim(), phone: state.phone.trim(),
        occasion: state.occasion, extras: state.extras, note: state.note.trim(), lang: (document.documentElement.lang || 'ro').slice(0, 2), website: state.website,
      }) });
      const res = await r.json();
      if (!r.ok || !res.ok) throw new Error(res.error || String(r.status));
      state.status = res.status;
      state.step = 'sent';
      render('.planner-sent');
    } catch {
      send.disabled = false;
      send.textContent = t('Rezervă masa');
      fail(t('Nu am putut trimite rezervarea. Încearcă din nou sau scrie-ne pe WhatsApp.'));
    }
  });

  render();
}
