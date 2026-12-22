// Cannoleria Titulescu: online bookings. Runs as a Google Apps Script web app bound to the "Rezervări" Google Sheet.
// The site posts each booking here; the script checks it, writes a row and emails the guest their confirmation.
// Setup (one time): CITESTE-MA.md next to this file. The rules below mirror js/planner.js and js/config.js: change both together.

const TZ = 'Europe/Bucharest';
const SHEET_NAME = 'Rezervări';
const RESTAURANT_EMAIL = 'cannoleria.titulescu@gmail.com'; // gets a copy of every booking and the guests' replies
const PHONE = '0773 957 224';
const ADDRESS = 'Cannoleria Titulescu, Șos. Nicolae Titulescu 92, București';
const MAPS = 'https://www.google.com/maps/dir/?api=1&destination=Cannoleria%20Titulescu%2C%20%C8%98os.%20Nicolae%20Titulescu%2092%2C%20Bucure%C8%99ti';
const HOURS = { weekday: ['10:30', '21:00'], weekend: ['12:30', '21:00'] }; // last table an hour before the 22:00 close
const CLOSED_DAYS = ['2026-12-25', '2026-12-26'];
const DAYS_AHEAD = 60;
const LEAD_MIN = 60;
const MAX_PEOPLE = 8;
const STAY_MIN = 90; // shortcut: every table gets 90 minutes in the calendar; change if the restaurant times tables differently
const OCCASIONS = ['Prânz de lucru', 'Cină', 'Aniversare', 'Cu familia'];
const EXTRAS = ['Vin cu copii', 'Cineva are o alergie', 'Mâncăm de post sau vegan'];
const EMAIL = /^[^\s@<>()[\]\\,;:"]+@[^\s@<>()[\]\\,;:"]+\.[^\s@<>()[\]\\,;:"]{2,}$/; // one plain address: no list, no "Name <address>"
const PER_EMAIL_LIMIT = 3; // bookings per inbox in 6 hours: the form must not become a way to mail strangers
const BOOKING_RESERVE = 20; // emails of the day's quota that contact messages leave for bookings
const MAX_BODY = 10000; // characters; the longest honest booking is under 2,000
// The contact page's small form: its own tab, mailed only to the restaurant, kept MESSAGE_DAYS days.
const MESSAGES_SHEET = 'Mesaje';
const TOPICS = ['O întrebare', 'Un eveniment sau un grup', 'O tavă de mini cannoli', 'O sugestie'];
const SOURCES = ['Google', 'Instagram sau TikTok', 'De la un prieten', 'Am trecut pe lângă'];
const MESSAGE_DAYS = 30; // shortcut: a month to answer; set it to what the privacy policy says

function doPost(e) {
  let lock;
  try {
    if (e.postData.contents.length > MAX_BODY) return reply_({ ok: false, error: 'shape' });
    const b = JSON.parse(e.postData.contents);
    if (b.website) return reply_({ ok: true, status: 'confirmed' }); // the hidden field only bots fill in
    const now = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm').split(' ');
    const [h, m] = now[1].split(':').map(Number);
    const verdict = b.kind === 'message' ? checkMessage_(b) : checkBooking_(b, { today: now[0], minutes: h * 60 + m });
    if (!verdict.ok) return reply_(verdict);
    lock = LockService.getScriptLock(); // only after the checks, so junk never keeps a guest waiting
    if (!lock.tryLock(10000)) return reply_({ ok: false, error: 'busy' });
    if (b.kind === 'message') return message_(b);
    if (overLimit_('n', b.email, 2)) return reply_({ ok: false, error: 'busy' });

    sheet_().appendRow([new Date(), b.date, b.time, b.people === 'more' ? `peste ${MAX_PEOPLE}` : b.people, b.name, b.email, b.phone,
      b.occasion, b.extras.join(', '), b.note, b.lang, verdict.status === 'group' ? 'grup: de sunat' : 'confirmată'].map(cell_));

    const mail = emailFor_(b, verdict.status);
    const attachments = verdict.status === 'confirmed' ? [Utilities.newBlob(icsText_(b), 'text/calendar', 'cannoleria-titulescu.ics')] : [];
    MailApp.sendEmail({ to: b.email, subject: mail.subject, htmlBody: mail.html, name: 'Cannoleria Titulescu', replyTo: RESTAURANT_EMAIL, attachments });
    MailApp.sendEmail({ to: RESTAURANT_EMAIL, subject: `Rezervare nouă: ${b.date} ${b.time}, ${b.people === 'more' ? `peste ${MAX_PEOPLE}` : b.people} pers., ${b.name}`,
      body: [b.name, b.email, b.phone, b.occasion, b.extras.join(', '), b.note].filter(String).join('\n'), name: 'Site Cannoleria Titulescu', replyTo: b.email });
    return reply_({ ok: true, status: verdict.status });
  } catch (err) {
    console.error(err);
    return reply_({ ok: false, error: 'server' });
  } finally {
    if (lock) lock.releaseLock();
  }
}

// Counts per inbox, not per spelling: dots and +labels before the @ reach the same person.
function overLimit_(kind, email, spare) {
  const [box, domain] = email.toLowerCase().split('@');
  const key = `${kind}:${box.replace(/\+.*|\./g, '')}@${domain}`;
  const cache = CacheService.getScriptCache();
  const count = Number(cache.get(key) || 0);
  if (count >= PER_EMAIL_LIMIT || MailApp.getRemainingDailyQuota() < spare) return true;
  cache.put(key, String(count + 1), 6 * 60 * 60);
  return false;
}

function message_(m) {
  if (overLimit_('m', m.email, BOOKING_RESERVE)) return reply_({ ok: false, error: 'busy' });
  sheet_(MESSAGES_SHEET).appendRow([new Date(), m.topic, m.message, m.name, m.email, m.source, m.lang].map(cell_));
  MailApp.sendEmail({ to: RESTAURANT_EMAIL, subject: `Mesaj de pe site: ${m.topic}, ${m.name}`, replyTo: m.email, name: 'Site Cannoleria Titulescu',
    body: [m.message, '', `${m.name} <${m.email}>`, m.source && `A aflat de noi: ${m.source}`].filter((x) => x !== '').join('\n') });
  return reply_({ ok: true });
}

function checkMessage_(m) {
  const no = (error) => ({ ok: false, error });
  const str = (v, lo, hi) => typeof v === 'string' && v.trim().length >= lo && v.length <= hi;
  if (!TOPICS.includes(m.topic)) return no('topic');
  if (!str(m.message, 1, 1000)) return no('message');
  if (!str(m.name, 2, 80) || CONTROL.test(m.name)) return no('name');
  if (!str(m.email, 3, 120) || !EMAIL.test(m.email)) return no('email');
  if (m.source !== '' && !SOURCES.includes(m.source)) return no('source');
  if (!['ro', 'en', 'it'].includes(m.lang)) return no('lang');
  return { ok: true };
}

// Every rule the planner follows, checked again here: anyone can post to this address, not only the site.
function checkBooking_(b, now) {
  const no = (error) => ({ ok: false, error });
  if (!b || typeof b !== 'object') return no('shape');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(b.date)) return no('date');
  const [y, mo, d] = b.date.split('-').map(Number);
  const day = new Date(Date.UTC(y, mo - 1, d));
  if (day.getUTCMonth() !== mo - 1 || day.getUTCDate() !== d) return no('date');
  const [ty, tm, td] = now.today.split('-').map(Number);
  const ahead = Math.round((day - Date.UTC(ty, tm - 1, td)) / 86400000);
  if (ahead < 0 || ahead > DAYS_AHEAD || CLOSED_DAYS.includes(b.date)) return no('date');
  if (!/^\d{2}:(00|30)$/.test(b.time)) return no('time');
  const [from, to] = HOURS[[0, 6].includes(day.getUTCDay()) ? 'weekend' : 'weekday'].map(min_);
  const at = min_(b.time);
  if (at < from || at > to || (ahead === 0 && at < now.minutes + LEAD_MIN)) return no('time');
  if (!(b.people === 'more' || (Number.isInteger(b.people) && b.people >= 1 && b.people <= MAX_PEOPLE))) return no('people');
  if (typeof b.name !== 'string' || b.name.trim().length < 2 || b.name.length > 80 || CONTROL.test(b.name)) return no('name');
  if (typeof b.email !== 'string' || b.email.length > 200 || !EMAIL.test(b.email)) return no('email'); // the cache takes keys up to 250
  if (typeof b.phone !== 'string' || !/^[0-9 +().-]{0,30}$/.test(b.phone)) return no('phone');
  if (typeof b.note !== 'string' || b.note.length > 500) return no('note');
  if (!(b.occasion === '' || OCCASIONS.includes(b.occasion))) return no('occasion');
  if (!Array.isArray(b.extras) || b.extras.length > EXTRAS.length || !b.extras.every((x) => EXTRAS.includes(x))) return no('extras');
  if (!['ro', 'en', 'it'].includes(b.lang)) return no('lang');
  return { ok: true, status: b.people === 'more' ? 'group' : 'confirmed' };
}

// A value starting with = + - @, after any spaces or invisible characters, could run as a formula in the Sheet.
function cell_(v) {
  return typeof v === 'string' && /^[\s\p{C}]*[=+\-@]|^[\t\r]/u.test(v) ? `'${v}` : v;
}
const CONTROL = /[\p{Cc}\u2028\u2029]/u; // a new line in a name would reach the subject of an email

const min_ = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
const pad_ = (n) => String(n).padStart(2, '0');
function stamps_(b) {
  const end = min_(b.time) + STAY_MIN;
  const day = b.date.replace(/-/g, '');
  return [`${day}T${b.time.replace(':', '')}00`, `${day}T${pad_(Math.floor(end / 60))}${pad_(end % 60)}00`]; // shortcut: a table never runs past midnight
}
const fold_ = (line) => line.match(/.{1,70}/g).join('\r\n '); // calendar files wrap long lines
const icsEsc_ = (s) => String(s).replace(/[\\;,]/g, (c) => `\\${c}`).replace(/\r?\n/g, '\\n');

function icsText_(b) {
  const [start, end] = stamps_(b);
  const t = TEXT[b.lang];
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Cannoleria Titulescu//Rezervari//RO', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'BEGIN:VEVENT',
    `UID:${start}-${Math.random().toString(36).slice(2)}@cannoleriatitulescu.ro`,
    `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '')}`,
    `DTSTART;TZID=${TZ}:${start}`, `DTEND;TZID=${TZ}:${end}`,
    `SUMMARY:${icsEsc_(t.event)}`, `LOCATION:${icsEsc_(ADDRESS)}`,
    `DESCRIPTION:${icsEsc_(t.eventNote(guests_(b), PHONE))}`,
    'END:VEVENT', 'END:VCALENDAR'].map(fold_).join('\r\n') + '\r\n';
}

function calendarUrl_(b) {
  const t = TEXT[b.lang];
  const q = { action: 'TEMPLATE', text: t.event, dates: stamps_(b).join('/'), ctz: TZ, location: ADDRESS, details: t.eventNote(guests_(b), PHONE) };
  return 'https://calendar.google.com/calendar/render?' + Object.keys(q).map((k) => `${k}=${encodeURIComponent(q[k])}`).join('&');
}

const html_ = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
function guests_(b) {
  const t = TEXT[b.lang];
  return b.people === 'more' ? t.more(MAX_PEOPLE) : b.people === 1 ? t.one : t.many(b.people);
}
function dayLong_(b) {
  const t = TEXT[b.lang];
  const [y, m, d] = b.date.split('-').map(Number);
  return t.day(t.weekdays[new Date(Date.UTC(y, m - 1, d)).getUTCDay()], d, t.months[m - 1]);
}

// Anyone can type a stranger's address and an advert as the name. The email greets by name only when it reads like one: letters, no link, no number.
const greeting_ = (name) => (/^[\p{L}\p{M} .'’-]{2,40}$/u.test(name) && !/\.\p{L}{2}/u.test(name) ? name : '');

// The guest's email, in the language they booked in. No exclamation marks, no dashes: the house voice.
function emailFor_(b, status) {
  const t = TEXT[b.lang];
  const booked = status === 'confirmed';
  const button = (href, label) => `<a href="${html_(href)}" style="display:inline-block;margin:6px 8px 6px 0;padding:12px 18px;border-radius:999px;background:#D96A32;color:#24211F;font-weight:600;text-decoration:none">${html_(label)}</a>`;
  const lines = booked ? t.booked(html_(guests_(b)), html_(dayLong_(b)), b.time) : t.group(html_(dayLong_(b)), b.time);
  const html = `<div style="background:#F4EBDD;padding:32px 16px;font-family:Arial,Helvetica,sans-serif;color:#24211F">
  <div style="max-width:560px;margin:0 auto;background:#FBF6EC;border-radius:18px;padding:32px">
    <p style="margin:0 0 4px;font-family:Georgia,serif;font-size:28px;color:#551E26">Cannoleria Titulescu</p>
    <p style="margin:0 0 24px;color:#5b524c">${html_(t.tag)}</p>
    <p style="font-size:17px">${html_(t.hello(greeting_(b.name)))}</p>
    ${lines.map((l) => `<p style="font-size:17px;line-height:1.5">${l}</p>`).join('')}
    <p style="line-height:1.5">${html_(ADDRESS)}, Sectorul 1</p>
    <p>${booked ? button(calendarUrl_(b), t.addCalendar) : ''}${button(MAPS, t.directions)}</p>
    ${booked ? `<p style="color:#5b524c;font-size:14px">${html_(t.icsNote)}</p>` : ''}
    <p style="line-height:1.5">${html_(t.change(PHONE))}</p>
    <p style="margin-top:24px">${html_(t.bye)}</p>
  </div>
</div>`;
  return { subject: booked ? t.subject(dayLong_(b), b.time) : t.groupSubject, html };
}

const TEXT = {
  ro: {
    tag: 'Pinsa romana pe Șos. Nicolae Titulescu 92',
    hello: (n) => (n ? `Bună, ${n},` : 'Bună,'),
    booked: (g, d, t) => [`Masa e rezervată pentru ${g}, ${d}, la ora ${t}.`, 'Te așteptăm.'],
    group: (d, t) => [`Am primit cererea ta pentru un grup de peste 8 persoane, ${d}, la ora ${t}.`, 'Te contactăm ca să pregătim masa împreună.'],
    subject: (d, t) => `Masa ta la Cannoleria Titulescu e rezervată: ${d}, ora ${t}`,
    groupSubject: 'Am primit cererea ta pentru grup la Cannoleria Titulescu',
    addCalendar: 'Adaugă în Google Calendar', directions: 'Indicații în Google Maps',
    icsNote: 'Pentru Apple Calendar sau Outlook, deschide fișierul atașat.',
    change: (p) => `Dacă nu mai poți veni sau vrei să schimbi ceva, răspunde la acest email sau sună-ne la ${p}.`,
    bye: 'Pe curând, echipa Cannoleria Titulescu',
    event: 'Masă la Cannoleria Titulescu',
    eventNote: (g, p) => `Rezervare pentru ${g}. Telefon: ${p}.`,
    one: 'o persoană', many: (n) => `${n} persoane`, more: (n) => `mai mult de ${n} persoane`,
    day: (w, d, m) => `${w}, ${d} ${m}`,
    weekdays: ['duminică', 'luni', 'marți', 'miercuri', 'joi', 'vineri', 'sâmbătă'],
    months: ['ianuarie', 'februarie', 'martie', 'aprilie', 'mai', 'iunie', 'iulie', 'august', 'septembrie', 'octombrie', 'noiembrie', 'decembrie'],
  },
  en: {
    tag: 'Pinsa romana on Șos. Nicolae Titulescu 92',
    hello: (n) => (n ? `Hello ${n},` : 'Hello,'),
    booked: (g, d, t) => [`Your table is booked for ${g}, ${d}, at ${t}.`, 'We look forward to seeing you.'],
    group: (d, t) => [`We have your request for a group of more than 8, ${d}, at ${t}.`, 'We will get in touch to plan the table with you.'],
    subject: (d, t) => `Your table at Cannoleria Titulescu is booked: ${d}, ${t}`,
    groupSubject: 'We have your group request at Cannoleria Titulescu',
    addCalendar: 'Add to Google Calendar', directions: 'Directions in Google Maps',
    icsNote: 'For Apple Calendar or Outlook, open the attached file.',
    change: (p) => `If you can no longer come or want to change something, reply to this email or call us on ${p}.`,
    bye: 'See you soon, the Cannoleria Titulescu team',
    event: 'Table at Cannoleria Titulescu',
    eventNote: (g, p) => `Booking for ${g}. Phone: ${p}.`,
    one: 'one person', many: (n) => `${n} people`, more: (n) => `more than ${n} people`,
    day: (w, d, m) => `${w} ${d} ${m}`,
    weekdays: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
    months: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
  },
  it: {
    tag: 'Pinsa romana in Șos. Nicolae Titulescu 92',
    hello: (n) => (n ? `Ciao ${n},` : 'Ciao,'),
    booked: (g, d, t) => [`Il tavolo è prenotato per ${g}, ${d}, alle ${t}.`, 'Ti aspettiamo.'],
    group: (d, t) => [`Abbiamo ricevuto la tua richiesta per un gruppo di più di 8 persone, ${d}, alle ${t}.`, 'Ti contattiamo per preparare il tavolo insieme.'],
    subject: (d, t) => `Il tuo tavolo da Cannoleria Titulescu è prenotato: ${d}, ore ${t}`,
    groupSubject: 'Abbiamo ricevuto la tua richiesta per un gruppo da Cannoleria Titulescu',
    addCalendar: 'Aggiungi a Google Calendar', directions: 'Indicazioni su Google Maps',
    icsNote: 'Per Apple Calendar o Outlook, apri il file allegato.',
    change: (p) => `Se non puoi più venire o vuoi cambiare qualcosa, rispondi a questa email o chiamaci al ${p}.`,
    bye: 'A presto, la squadra di Cannoleria Titulescu',
    event: 'Tavolo da Cannoleria Titulescu',
    eventNote: (g, p) => `Prenotazione per ${g}. Telefono: ${p}.`,
    one: 'una persona', many: (n) => `${n} persone`, more: (n) => `più di ${n} persone`,
    day: (w, d, m) => `${w} ${d} ${m}`,
    weekdays: ['domenica', 'lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato'],
    months: ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'],
  },
};

function sheet_(name = SHEET_NAME) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  return ss.getSheetByName(name) || ss.insertSheet(name);
}
function reply_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

// Run once from the editor: the header row and the nightly clean-up.
function setup() {
  const s = sheet_();
  if (s.getLastRow() === 0) s.appendRow(['Primită', 'Ziua', 'Ora', 'Persoane', 'Nume', 'Email', 'Telefon', 'Ocazia', 'De știut', 'Mesaj', 'Limba', 'Stare']);
  s.setFrozenRows(1);
  const m = sheet_(MESSAGES_SHEET);
  if (m.getLastRow() === 0) m.appendRow(['Primit', 'Despre', 'Mesaj', 'Nume', 'Email', 'A aflat de noi', 'Limba']);
  m.setFrozenRows(1);
  ScriptApp.getProjectTriggers().filter((t) => t.getHandlerFunction() === 'purgeOld').forEach((t) => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('purgeOld').timeBased().everyDays(1).atHour(4).inTimezone(TZ).create();
}

// The privacy policy keeps booking data at most a day after the visit: each night, rows for past days go, and messages older than MESSAGE_DAYS.
function purgeOld() {
  const s = sheet_();
  const today = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd');
  const rows = s.getDataRange().getValues();
  for (let r = rows.length - 1; r >= 1; r--) {
    const day = rows[r][1] instanceof Date ? Utilities.formatDate(rows[r][1], TZ, 'yyyy-MM-dd') : String(rows[r][1]);
    if (day < today) s.deleteRow(r + 1);
  }
  const m = sheet_(MESSAGES_SHEET);
  const oldest = Date.now() - MESSAGE_DAYS * 24 * 60 * 60 * 1000;
  const msgs = m.getDataRange().getValues();
  for (let r = msgs.length - 1; r >= 1; r--) if (msgs[r][0] instanceof Date && msgs[r][0].getTime() < oldest) m.deleteRow(r + 1);
}
