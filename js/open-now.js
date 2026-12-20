import { t } from './i18n.js';

// Open or closed right now, from the published hours (the footer and the FAQ say the same).
// shortcut: knows no holidays or one-off closures; add them here if the restaurant publishes any.
const HOURS = { weekday: ['10:30', '22:00'], weekend: ['12:30', '22:00'] };
const toMin = (s) => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };
const hoursFor = (dow) => HOURS[dow === 0 || dow === 6 ? 'weekend' : 'weekday'];

// The restaurant's clock, whatever the visitor's time zone.
function bucharest(date) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Bucharest', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
    .formatToParts(date).map((x) => [x.type, x.value]));
  return { dow: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(p.weekday), min: Number(p.hour) * 60 + Number(p.minute) };
}

export function openStatus(date = new Date()) {
  const { dow, min } = bucharest(date);
  const [from, to] = hoursFor(dow);
  if (min >= toMin(from) && min < toMin(to)) return { open: true, until: to };
  if (min < toMin(from)) return { open: false, day: 'today', at: from };
  return { open: false, day: 'tomorrow', at: hoursFor((dow + 1) % 7)[0] };
}

export function initOpenNow() {
  const s = openStatus();
  const text = s.open ? t('Deschis acum, până la {time}', { time: s.until })
    : s.day === 'today' ? t('Închis acum. Deschidem azi la {time}.', { time: s.at })
      : t('Închis acum. Deschidem mâine la {time}.', { time: s.at });
  for (const el of document.querySelectorAll('[data-open-now]')) {
    el.textContent = text;
    el.dataset.open = String(s.open);
    el.hidden = false;
  }
}
