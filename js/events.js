import { esc } from './esc.js';

// The events on Evenimente, from data/events.json. The build writes them into the page for search engines; the browser
// draws them again, so one that has passed changes column on its own. No date yet: the poster says it will follow.
export const upcoming = (events, today) => events.filter((e) => !e.date || e.date >= today)
  .sort((a, b) => (a.date ?? '9').localeCompare(b.date ?? '9'));

export const past = (events, today) => events.filter((e) => e.date && e.date < today).sort((a, b) => b.date.localeCompare(a.date));

const start = (e) => e.date + (e.time ? `T${e.time}` : '');

function when(e, t, locale) {
  if (!e.date) return `<p class="event-when">${esc(t('Data urmează'))}</p>`;
  const part = (o) => new Date(`${e.date}T12:00`).toLocaleDateString(locale, o);
  const rest = [part({ month: 'long' }), part({ weekday: 'long' }), e.time].filter(Boolean).join(', ');
  return `<time class="event-when" datetime="${esc(start(e))}"><b>${esc(part({ day: 'numeric' }))}</b> ${esc(rest)}</time>`;
}

const photo = (e, asset) => (e.image ? `<img class="event-img" src="${esc(asset(e.image))}" alt="" loading="lazy" decoding="async">` : '');
const words = (e, t) => `<h3 class="event-title" lang="it">${esc(e.title)}</h3>
  <p class="event-text">${esc(t(e.text))}</p>`;

export const eventsHtml = (events, { t, locale, asset }) => events.map((e) => `<li class="event">
  ${photo(e, asset)}
  ${when(e, t, locale)}
  ${words(e, t)}
  ${e.page ? `<a class="btn btn-primary" href="${esc(e.page)}">${esc(t('Detalii și rezervări'))}</a>` : ''}
</li>`).join('');

export const pastHtml = (events, { t, locale, asset }) => events.map((e) => `<li class="event is-past">
  ${photo(e, asset)}
  <time class="event-when" datetime="${esc(e.date)}">${esc(new Date(`${e.date}T12:00`).toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' }))}</time>
  ${words(e, t)}
</li>`).join('');

export const eventNodes = (events, { t, url, restaurant }) => events.filter((e) => e.date).map((e) => ({
  '@type': 'Event', name: e.title, description: t(e.text), startDate: start(e),
  eventStatus: 'https://schema.org/EventScheduled', eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
  url: url + (e.page ?? 'evenimente'), location: { '@id': restaurant }, organizer: { '@id': restaurant },
}));

export const today = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Bucharest' }); // 2027-01-15
