import { t, locale } from './i18n.js';
import { CLOSED_DAYS } from './config.js';

// Open or closed right now, from the published hours (the footer and the FAQ say the same) and the closed days.
const HOURS = { weekday: ['10:30', '22:00'], weekend: ['12:30', '22:00'] };
const toMin = (s) => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };
const hoursFor = (dow) => HOURS[dow === 0 || dow === 6 ? 'weekend' : 'weekday'];

// The restaurant's calendar and clock, whatever the visitor's time zone.
function bucharest(date) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Bucharest', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
    .formatToParts(date).map((x) => [x.type, x.value]));
  return { day: Date.UTC(+p.year, p.month - 1, +p.day), min: Number(p.hour) * 60 + Number(p.minute) };
}
const ymd = (utc) => new Date(utc).toISOString().slice(0, 10);
const dowOf = (utc) => new Date(utc).getUTCDay();
const closed = (utc) => CLOSED_DAYS.includes(ymd(utc));

export const todayYmd = () => ymd(bucharest(new Date()).day);
// The hours of one day ('AAAA-LL-ZZ'), or null when the restaurant is closed that day.
export const hoursOn = (day) => (CLOSED_DAYS.includes(day) ? null : hoursFor(dowOf(Date.parse(day))));

export function openStatus(date = new Date()) {
  const { day, min } = bucharest(date);
  const [from, to] = hoursFor(dowOf(day));
  if (!closed(day) && min >= toMin(from) && min < toMin(to)) return { open: true, until: to };
  if (!closed(day) && min < toMin(from)) return { open: false, day: 'today', at: from };
  for (let k = 1; k <= 14; k++) {
    const next = day + k * 864e5;
    if (closed(next)) continue;
    const at = hoursFor(dowOf(next))[0];
    return k === 1 ? { open: false, day: 'tomorrow', at } : { open: false, day: 'later', at, date: ymd(next) };
  }
  return { open: false, day: 'later', at: from, date: ymd(day + 15 * 864e5) };
}

export function openText(s = openStatus()) {
  return s.open ? t('Deschis acum, până la {time}', { time: s.until })
    : s.day === 'today' ? t('Închis acum. Deschidem azi la {time}.', { time: s.at })
      : s.day === 'tomorrow' ? t('Închis acum. Deschidem mâine la {time}.', { time: s.at })
        : t('Închis acum. Deschidem {day} la {time}.', { day: new Intl.DateTimeFormat(locale, { weekday: 'long', timeZone: 'UTC' }).format(new Date(`${s.date}T00:00:00Z`)), time: s.at });
}

export function initOpenNow() {
  const s = openStatus();
  const text = openText(s);
  for (const el of document.querySelectorAll('[data-open-now]')) {
    el.textContent = text;
    el.dataset.open = String(s.open);
    el.hidden = false;
  }
}
