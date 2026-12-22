import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

// The Google Apps Script behind the booking form runs at Google, not here: its rules are plain functions, checked in Node.
const ctx = vm.createContext({});
vm.runInContext(readFileSync('google-apps-script/Rezervari.gs', 'utf8'), ctx);
const only = (name) => ({}, info) => test.skip(info.project.name !== name, `${name} only`);

const NOW = { today: '2026-12-21', minutes: 9 * 60 }; // a Monday, 09:00 in Bucharest
const good = { date: '2026-12-22', time: '19:30', people: 4, name: 'Ioana Popescu', email: 'ioana@example.com', phone: '', occasion: '', extras: [], note: '', lang: 'ro', website: '' };
const check = (over, now = NOW) => ctx.checkBooking_({ ...good, ...over }, now);

// The whole script with Google's services played by stand-ins: what a stranger who posts straight to the address can make it do.
function google({ quota = 100, free = true } = {}) {
  const log = { mails: [], rows: [], locks: 0 };
  const cache = new Map();
  const g = vm.createContext({
    console: { error() {} },
    LockService: { getScriptLock: () => ({
      waitLock() { log.locks++; if (!free) throw new Error('Lock timeout'); },
      tryLock() { log.locks++; return free; },
      releaseLock() {},
    }) },
    CacheService: { getScriptCache: () => ({ get: (k) => cache.get(k) ?? null, put: (k, v) => cache.set(k, v) }) },
    MailApp: { getRemainingDailyQuota: () => quota - log.mails.length, sendEmail: (m) => log.mails.push(m) },
    SpreadsheetApp: { getActiveSpreadsheet: () => ({ getSheetByName: (name) => ({ appendRow: (r) => log.rows.push([name, ...r]) }) }) },
    Utilities: { formatDate: () => `${NOW.today} 09:00`, newBlob: (text) => text },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: (text) => ({ setMimeType: () => JSON.parse(text) }) },
  });
  vm.runInContext(readFileSync('google-apps-script/Rezervari.gs', 'utf8'), g);
  const post = (body) => g.doPost({ postData: { contents: typeof body === 'string' ? body : JSON.stringify(body) } });
  return { log, post, book: (over) => post({ ...good, ...over }) };
}
const message = { kind: 'message', topic: 'O întrebare', message: 'Aveți loc?', name: 'Ioana Popescu', email: 'ioana@example.com', source: '', lang: 'ro', website: '' };

test.describe('booking script against abuse', () => {
  test.beforeEach(only('desktop'));

  test('an ordinary booking writes one row and sends two emails', () => {
    const s = google();
    expect(s.book({})).toEqual({ ok: true, status: 'confirmed' });
    expect(s.log.rows).toHaveLength(1);
    expect(s.log.mails.map((m) => m.to)).toEqual(['ioana@example.com', 'cannoleria.titulescu@gmail.com']);
  });

  test('one inbox gets at most three confirmations, however its address is spelled', () => {
    const s = google();
    for (const email of ['victima@example.com', 'Victima@Example.com', 'victima+1@example.com', 'victima+2@example.com', 'vic.tima@example.com', 'x<victima@example.com>', 'victima@example.com,', 'victima@example.com;a']) s.book({ email });
    expect(s.log.mails.filter((m) => m.to !== 'cannoleria.titulescu@gmail.com').map((m) => m.to)).toHaveLength(3);
  });

  test('the confirmation never carries a link or an advert typed as a name', () => {
    for (const name of ['Ai câștigat 500 lei, intră pe premiu-fals.com', 'www.premiu-fals.com', 'https://x.ro/a', 'Sună la 0900 123 456']) {
      const s = google();
      expect(s.book({ name }).ok, name).toBe(true);
      expect(s.log.mails[0].htmlBody, name).not.toContain(name);
      expect(s.log.mails[0].htmlBody).toContain('Bună,');
      expect(s.log.rows[0]).toContain(name); // the restaurant still sees what was typed
    }
    for (const name of ['Ana-Maria Ștefănescu', "Sean O'Neil", 'Dr. Popa', 'J. R. Ionescu']) {
      const s = google();
      s.book({ name });
      expect(s.log.mails[0].htmlBody.replace(/&#39;/g, "'"), name).toContain(`Bună, ${name},`);
    }
  });

  test('refuses hidden control characters in a name and a repeated list', () => {
    expect(check({ name: 'Ioana\r\nBcc: altcineva@example.com' }).ok).toBe(false);
    expect(ctx.checkMessage_({ ...message, name: 'Ioana\nBcc: x' }).ok).toBe(false);
    expect(check({ extras: Array(5000).fill('Vin cu copii') }).ok).toBe(false);
  });

  test('junk is turned away before it can hold up a real booking', () => {
    const s = google();
    for (const junk of ['nu e json', 'null', '[]', '{}', 'x'.repeat(50_000), { ...good, email: 'x' }, { ...message, topic: 'x' }, { ...good, website: 'bot' }]) s.post(junk);
    expect(s.log).toEqual({ mails: [], rows: [], locks: 0 });
    expect(s.post(JSON.stringify({ ...good, plin: 'x'.repeat(50_000) })).ok).toBe(false);
  });

  test('a busy moment answers "busy", never an error page', () => {
    expect(google({ free: false }).book({})).toEqual({ ok: false, error: 'busy' });
  });

  test('messages stop before they eat the emails the bookings need', () => {
    const s = google({ quota: 30 });
    for (let i = 0; i < 30; i++) s.post({ ...message, email: `om${i}@example.com` });
    expect(s.log.mails.length).toBeLessThanOrEqual(11);
    expect(s.book({}).ok).toBe(true);
  });
});

// The same rules are written twice, in the page and in the script: a change to one without the other would confirm a table on a closed day.
test('the page and the script follow the same rules', ({}, info) => {
  test.skip(info.project.name !== 'desktop', 'desktop only');
  const js = readFileSync('js/planner.js', 'utf8') + readFileSync('js/config.js', 'utf8') + readFileSync('js/contact-form.js', 'utf8');
  for (const name of ['HOURS', 'DAYS_AHEAD', 'LEAD_MIN', 'MAX_PEOPLE', 'STAY_MIN', 'OCCASIONS', 'EXTRAS', 'CLOSED_DAYS', 'EMAIL']) {
    const found = [...js.matchAll(new RegExp(`const ${name} = (.+?);(?: *//.*)?$`, 'gm'))].map((m) => m[1]);
    expect(found, `${name} is written once in the page`).toHaveLength(1);
    expect(String(vm.runInNewContext(`JSON.stringify(${name === 'EMAIL' ? `${found[0]}.source` : `(${found[0]})`})`)), name).toBe(vm.runInContext(`JSON.stringify(${name === 'EMAIL' ? 'EMAIL.source' : name})`, ctx));
  }
});

test.describe('booking script', () => {
  test.beforeEach(only('desktop'));

  test('confirms a table within the opening hours, and a group over eight stays a request', () => {
    expect(check({})).toEqual({ ok: true, status: 'confirmed' });
    expect(check({ people: 'more' })).toEqual({ ok: true, status: 'group' });
    expect(check({ date: '2026-12-21', time: '19:00' }, { today: '2026-12-21', minutes: 18 * 60 }).ok).toBe(true);
    expect(check({ date: '2027-01-02', time: '12:30', phone: '+40 722 000 000', occasion: 'Aniversare', extras: ['Vin cu copii'], note: 'Tort', lang: 'en' }).ok).toBe(true);
  });

  test('refuses what the planner would never send', () => {
    for (const bad of [
      { date: '2026-12-20' }, // yesterday
      { date: '2027-03-01' }, // past the 60 days the calendar shows
      { date: '2026-12-25' }, // closed for Christmas
      { date: '2026-12-32' },
      { time: '10:00' }, // before a weekday opening
      { date: '2027-01-02', time: '11:00' }, // a Saturday opens at 12:30
      { time: '21:30' }, // after the last table
      { time: '19:15' }, // not on the half hour
      { people: 0 }, { people: 9 }, { people: '4' },
      { name: 'I' }, { name: 'x'.repeat(81) },
      { email: 'ioana' }, { email: 'ioana@example' }, { email: 'io ana@example.com' },
      { phone: 'call me' }, { note: 'x'.repeat(501) },
      { occasion: 'Nuntă' }, { extras: ['Altceva'] }, { extras: 'Vin cu copii' },
      { lang: 'de' },
    ]) expect(check(bad).ok, JSON.stringify(bad)).toBe(false);
    expect(check({ date: '2026-12-21', time: '18:30' }, { today: '2026-12-21', minutes: 18 * 60 }).ok, 'today, less than an hour from now').toBe(false);
  });

  test('keeps formulas out of the Sheet', () => {
    expect(ctx.cell_('=HYPERLINK("http://x")')).toBe('\'=HYPERLINK("http://x")');
    expect(ctx.cell_('+40 722')).toBe('\'+40 722');
    expect(ctx.cell_('Ioana')).toBe('Ioana');
  });

  test('a formula hidden behind a space or a new line stays text too', () => {
    for (const v of [' =IMPORTXML("http://x","//a")', '\n=1+1', '\u00a0+1', '  @x', '\u200b=1', '\ufeff=1']) expect(ctx.cell_(v), JSON.stringify(v)).toBe(`'${v}`);
    expect(ctx.cell_(' Ioana = Popescu')).toBe(' Ioana = Popescu');
  });

  test('the calendar file and link hold the table, in Bucharest time', () => {
    const ics = ctx.icsText_({ ...good, note: 'Tort; lumânări, două' });
    expect(ics).toContain('DTSTART;TZID=Europe/Bucharest:20261222T193000');
    expect(ics).toContain('DTEND;TZID=Europe/Bucharest:20261222T210000');
    expect(ics).toMatch(/^BEGIN:VCALENDAR\r\n/);
    expect(ics).toContain('LOCATION:Cannoleria Titulescu\\, Șos. Nicolae Titulescu 92\\, București');
    const url = new URL(ctx.calendarUrl_(good));
    expect(url.searchParams.get('dates')).toBe('20261222T193000/20261222T210000');
    expect(url.searchParams.get('ctz')).toBe('Europe/Bucharest');
  });

  test('the email says the table is booked, in the guest\'s language, and escapes what they typed', () => {
    const ro = ctx.emailFor_({ ...good, name: '<b>Ioana</b>' }, 'confirmed');
    expect(ro.subject).toContain('rezervată');
    expect(ro.html).not.toContain('<b>Ioana</b>');
    expect(ctx.emailFor_(good, 'confirmed').html).toContain('Bună, Ioana Popescu,');
    expect(vm.runInContext('html_', ctx)('<b>"\'&')).toBe('&lt;b&gt;&quot;&#39;&amp;');
    expect(ro.html).toContain('marți, 22 decembrie');
    expect(ro.html).toContain('0773 957 224');
    expect(ro.html).toContain('calendar.google.com');
    const en = ctx.emailFor_({ ...good, lang: 'en' }, 'confirmed');
    expect(en.subject).toMatch(/booked/i);
    expect(en.html).toContain('Tuesday 22 December');
    const group = ctx.emailFor_({ ...good, people: 'more' }, 'group');
    expect(group.subject).not.toContain('rezervată');
    expect(group.html).not.toContain('calendar.google.com');
    for (const m of [ro, en, group]) expect(m.subject + m.html).not.toMatch(/!|—/);
  });

  test('takes a contact message only with a known topic, a message, a name and an email', () => {
    const msg = { kind: 'message', topic: 'O întrebare', message: 'Aveți loc pentru 12 persoane vineri?', name: 'Ioana Popescu', email: 'ioana@example.com', source: '', lang: 'ro', website: '' };
    expect(ctx.checkMessage_(msg)).toEqual({ ok: true });
    expect(ctx.checkMessage_({ ...msg, source: 'Google', lang: 'it' }).ok).toBe(true);
    for (const bad of [
      { topic: 'Altceva' }, { topic: '' }, { message: '' }, { message: 'x'.repeat(1001) },
      { name: 'I' }, { email: 'ioana@example' }, { source: 'Facebook ads' }, { lang: 'de' },
    ]) expect(ctx.checkMessage_({ ...msg, ...bad }).ok, JSON.stringify(bad)).toBe(false);
  });
});
