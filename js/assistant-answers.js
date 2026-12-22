import { t, locale, AND } from './i18n.js';
import { getMenu, getJson, price } from './data.js';
import { CLOSED_DAYS } from './config.js';
import { openText, todayYmd, hoursOn } from './open-now.js';
import { slotsFor } from './planner.js';

// What the site assistant knows. Every answer comes from the menu, the published hours or something the site already says;
// what the site does not say is said plainly and sent to the restaurant. The rules in answer() run top to bottom, the first match wins.
// Loaded when the window first opens.

const fold = (s) => s.toLocaleLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const words = (s) => fold(s).match(/[a-z0-9]+/g) ?? [];

// --- Days ---
const DOW = [/\bduminic|\bsunday|\bdomenic/, /\bluni\b|\bmonday|\blunedi/, /\bmarti\b|\btuesday|\bmartedi/, /\bmiercuri|\bwednesday|\bmercoledi/, /\bjoi\b|\bthursday|\bgiovedi/, /\bvineri\b|\bfriday|\bvenerdi/, /\bsambat|\bsaturday|\bsabato/];
const MONTHS = ['ianuar|januar|gennai', 'febr|febbr', 'martie|march|marzo', 'april', 'mai\\b|may\\b|maggio', 'iuni|june|giugno', 'iuli|july|luglio', 'august|agosto', 'sept|settem', 'octo|otto', 'noiem|novem', 'decem|dicem'];
const DATE = new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?(${MONTHS.join('|')})|\\b(december|january)\\s+(\\d{1,2})|\\b(\\d{1,2})[./](\\d{1,2})\\b`);
const FEASTS = [[/craciun|christmas|natale/, '12-25'], [/revelion|new year.?s eve|capodanno/, '12-31'], [/anul nou|new year/, '01-01']];
const FEAST_DAYS = ['12-24', '12-31', '01-01', '01-02', '05-01', '11-30', '12-01']; // open by the weekly hours, but worth a call
const EASTER = /\bpaste(le|lui)?\b|easter|pasqua/;
const addDays = (ymd, n) => new Date(Date.parse(ymd) + n * 864e5).toISOString().slice(0, 10);
const dayName = (ymd) => new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(ymd));
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

function dayAsked(q) {
  const now = todayYmd();
  const next = (md) => (`${now.slice(0, 4)}-${md}` >= now ? `${now.slice(0, 4)}-${md}` : `${+now.slice(0, 4) + 1}-${md}`);
  const feast = FEASTS.find(([re]) => re.test(q));
  if (feast) return next(feast[1]);
  const m = q.match(DATE);
  if (m) {
    const d = +(m[1] ?? m[4] ?? m[5]);
    const month = m[6] ? +m[6] : MONTHS.findIndex((re) => new RegExp(`^(${re})`).test(m[2] ?? m[3])) + 1;
    if (month >= 1 && month <= 12 && d >= 1 && d <= 31) return next(`${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`);
  }
  if (/\bpoimaine|day after tomorrow|dopodomani/.test(q)) return addDays(now, 2);
  if (/\bmaine\b|\btomorrow|\bdomani/.test(q)) return addDays(now, 1);
  if (/\b(azi|astazi|diseara|deseara)\b|\btoday|\btonight|\bstasera|\boggi/.test(q)) return now;
  const dow = DOW.findIndex((re) => re.test(q));
  return dow < 0 ? null : addDays(now, (dow - new Date(now).getUTCDay() + 7) % 7);
}

// --- What a dish holds, read from the ingredients printed in the Romanian menu ---
const FOOD = ['pinsa', 'panino', 'antipasti', 'forno'];
const EXTRAS = ['Focaccia', 'Ulei picant']; // printed among the pinse, but nobody means them by "o pinsa"
const PORK = /prosciutto|salam|salsiccia|guanciale|speck|mortadella|porchetta|\bporc\b|\bcotto\b|\bcrudo\b/;
const MEAT = new RegExp(`${PORK.source}|\\bcarne\\b|\\bvita\\b|\\boaie\\b`);
const FISH = /ansoa|crevet|\bton\b/;
const DAIRY = /mozzarella|burrata|parmezan|pecorino|gorgonzola|edam|grana padano|ricotta|lapte|\bunt\b|smantana|besamel/;
const NUTS = /fistic|pistacchio|migdale|gianduia|muguri de pin|amaretto/;
const SHRIMP = /crevet/;
const CHEESE_WORDS = 'branz\\w*|cascaval|cheese|formaggi\\w*';
const HOT = /picant|peperoncino/;
const NUT_WORDS = /\bnuc[ai]?\b|\balun|fistic|migdal|\bnuts?\b|hazelnut|pistac|almond|frutta secca|\bnoci\b|mandorl/;
const SHELL_WORDS = /crustace|crevet|fructe de mare|shrimp|prawn|shellfish|seafood|gamber|crostace/;
const HOT_WORDS = /picant|piccant|spicy|\biute\b/;
const NO = '(?:fara|without|no|senza|zero|non|not|nu)';
// [what it is called in the answer, the ingredients that count, the words a guest uses, whether it can be an allergy]
const PARTS = [
  ['carne de porc', PORK, /\bporc\b|\bpork\b|maiale/],
  ['carne sau pește', new RegExp(`${MEAT.source}|${FISH.source}`), /vegetar/],
  ['carne', MEAT, /\bcarne\b|\bmeat\b/],
  ['lactate', DAIRY, /lacto|lactat|latto|latticin|dairy|\blapte\b|\bmilk\b/, true],
  ['nuci, alune, fistic, migdale sau muguri de pin', NUTS, NUT_WORDS, true],
  ['creveți', SHRIMP, SHELL_WORDS, true],
  ['ceva picant', HOT, HOT_WORDS],
  ['alcool', /\brom\b|grappa|sambuca|lichior|prosecco(?! 0)|\bgin\b|vermouth|campari|aperol|limoncello(?! 0)/, /\balco/],
];

// --- Menu groups a guest asks for by a common word ---
const GROUPS = [
  [/gourmet/, (d) => d.key === 'Pinsa gourmet'],
  [/pins\w* roman/, (d) => d.key === 'Pinsa romana'],
  [/cannol/, (d) => /cannol/.test(d.ro)],
  [/inghetat|gelat|ice.?cream/, (d) => d.key === 'Gelato'],
  [/desert|dessert|dulci|\bdulce\b|prajitur|\btort\b|\bsweets?\b|\bcakes?\b|\bdolc[ei]\b/, (d) => d.chapter === 'dolci'],
  [/\bsalat|\bsalad|insalat/, (d) => /^salata/.test(d.ro)],
  [/\bpaste\b|\bpasta\b/, (d) => d.chapter === 'forno' && /\bpaste\b/.test(d.ro)],
  [/panin|sandvi|sandwich/, (d) => d.chapter === 'panino'],
  [/antipast|\bgustar|starter|appeti[sz]|antreu/, (d) => d.chapter === 'antipasti'],
  [/fructe de mare|seafood|frutti di mare|\bpeste\b(?! \d)|\bfish\b|\bpesce\b/, (d) => FOOD.includes(d.chapter) && FISH.test(d.ro)],
  [new RegExp(`\\b(${CHEESE_WORDS})`), (d) => FOOD.includes(d.chapter) && DAIRY.test(d.ro)],
  [/\bporc\b|\bpork\b|maiale/, (d) => FOOD.includes(d.chapter) && PORK.test(d.ro)],
  [/\bcarne\b|\bmeat\b/, (d) => FOOD.includes(d.chapter) && MEAT.test(d.ro)],
  [new RegExp(`${NO} alco|(alcohol|alco).?free|non.?alco|analcol`), (d) => ['Bar fără alcool', 'Cocktailuri fără alcool'].includes(d.key) || /fara alcool/.test(d.ro)],
  [/prosecco|sampani|spumant|sparkling wine|bollicin/, (d) => d.key === 'Prosecco & frizzante'],
  [/\bvin(uri\w*|ul)\b|(?<!\b(?:sa|pot|si|eu|voi) )\bvin\b(?! (?:cu|pe|in|maine|diseara|azi|la(?! (?:sticl|pahar|caraf))))|\bwines?\b|\bvin[oi]\b/, (d, q) => ['Vinul casei', 'Vin la sticlă'].includes(d.key)
    && [[/\brosu\b|\brosii\b|\bred\b|\bross[oi]\b/, /\brosu\b/], [/\balb\w?\b|\bwhite\b|\bbianc/, /\balb\b/], [/\brose\b|\brosat/, /\brose\b/]].every(([ask, is]) => !ask.test(q) || is.test(d.ro))],
  [/bautur|\bdrinks?\b|bevand|de baut|da bere/, null],
  [/\bbere(a)?\b|\bberi\b|\bbeers?\b|\bbirr[ae]\b/, (d) => d.key === 'Bere'],
  [/cocktail/, (d) => ['Spritz & gin', 'Cocktailuri fără alcool'].includes(d.key)],
  [/digestiv|\btari(e|i)\b|\bspirits\b|liquor/, (d) => d.key === 'Digestive'],
  [/\bcafe(a|le|lele|ua)?\b|\bcoffees?\b|\bcaffe\b/, (d) => d.key === 'Espresso' && d.name !== 'Ceai'],
  [/\bapa\b|\bwater\b|\bacqua\b/, (d) => /^(apa|san pellegrino)/.test(d.ro)],
  [/limonad|lemonade|limonat/, (d) => /^limonada/.test(d.ro)],
  [/\bsuc(uri)?\b|racoritoare|soft drink|\bjuices?\b|\bsucc[oh]|bibit/, (d) => d.key === 'Bar fără alcool'],
  [/aperitiv/, (d) => d.chapter === 'aperitivo'],
];

// --- What guests ask and the site does not say ---
const UNSAID = [
  [/parcar|parchez|parcam|\bparking\b|\bpark\b|parchegg/, 'parcare'],
  [/\blivr|deliver|\bwolt|glovo|\btazz|\bbolt\b|domiciliu|consegn|asporto|take.?away|la pachet/, 'livrare'],
  [/teras|\bafara\b|outdoor|outside|terrazz|all.aperto|dehor/, 'terasă'],
  [/\bcain|\bcatel|animal|\bpets?\b|\bdogs?\b|\bcan[ei]\b/, 'accesul cu animale'],
  [/tichet|bonuri de masa|sodexo|pluxee|edenred|meal voucher|buoni pasto/, 'tichete de masă'],
  [/card(uri)? cadou|gift card|voucher cadou|buono regalo/, 'carduri cadou'],
  [/\bcard(ul)?\b(?! cadou)|\bcards\b|\bcash\b|numerar|\bplat(esc|i|im|ii)\b|(?<!apa )\bplata\b|\bpay\b|\bpagare\b|contanti|\bcarta di/, 'plata cu cardul'],
  [/wi.?fi|internet/, 'wifi'],
  [/\bfum(at|ez|atori)\b|smok|\bfumar/, 'fumat'],
  [/rotile|rulant|wheelchair|carrozz/, 'accesul cu scaun rulant'],
  [/angaj|\bjobs?\b|lucrez la voi|hiring|\bcv\b|lavorare da voi/, 'angajări'],
  [/halal|kosher|cuser/, 'preparate halal sau kosher'],
  [/\bfactur|invoice|fattura/, 'facturi'],
  [/calori|kcal|nutriti/, 'calorii'],
  [/muzica|\bmusic\b|concert|karaoke|\bmusica\b/, 'muzică live'],
  [/potrivest|merge cu|\bpair|abbina/, 'ce vin merge cu fiecare preparat'],
];

// Words too common to search the menu with.
const STOP = new Set(`acest aceasta aici aduc aduceti ajuta alt altceva alta alte are asta atat atunci avea avem aveti avez aveau bine bun buna bune buni care cat cata cate cati ceva cel cea cele chiar cine como cum cumva daca dar data dati de del deci despre din doar dori doresc doua este eti eu fac face faceti fara fel fi fie foarte gasesc gasi imi ingrediente ingredient intreb la langa lei lista loc lor lua mai manca mananc mancare mare mea merge mi mie mult multe multi nevoie noi nostru nou nu oare ora ore pana pe pentru pinsa pinse pinsele pizza pizze pofta pot poate poti prea preparat preparate puteti restaurant sa sau se si spune spuneti stiu sub sunt suntem te toate tot trei un una unei unul vad va vine vin vor vreau vrea vreo vreun vreunul vrem voi zi zice zis costa pret pretul preturi preturile contine meniu meniul meniului gust gusturi gustul aroma arome
 unde menu menus without about all also and any anything can could cost costs dish dishes does eat food for from get give good has have here how into like looking more most much need not one our out please price prices serve some something tell than that the their them there these they thing this too two want was what when where which who will with would you your
  senza abbiamo anche avere avete cerco che chi come con cosa costano della delle dello di dove fate gli hanno ho il le lei loro mangiare molto nel nella non per piatti piatto piu posso prezzi prezzo qual quale quali qualcosa quanto quanta questo servite si siete sono sul tutto un una uno vorrei vostra vostro ingredienti`.split(/\s+/));

const HAVE = /\b(aveti|have|avete|serviti|serve|servite|vindeti|exista|gasesc|got)\b/;
const near = (a, b) => { // one letter off: "margerita", "cappucino"
  if (Math.min(a.length, b.length) < 5 || Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  return a.slice(i + 1) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i) || a.slice(i) === b.slice(i + 1);
};
const same = (a, b) => a === b || (Math.min(a.length, b.length) >= 4 && (a.startsWith(b) || b.startsWith(a)));
const inWords = (list, w, eq = same) => list.some((x) => eq(x, w));

export async function loadAnswers() {
  const [menu, favorites] = await Promise.all([getMenu(), getJson('data/favorites.json')]);
  const dishes = menu.chapters.flatMap((c) => c.sections.flatMap((s) => s.items.map((i) => ({
    ...i, chapter: c.id, key: s.key, section: s.title, ro: fold(`${i.name} ${i.roDesc ?? ''}`),
    title: [...new Set(words(`${i.label} ${i.name}`))], all: words(`${i.label} ${i.name} ${i.desc ?? ''} ${i.roDesc ?? ''}`),
    names: [i.label, i.name].filter((n) => !/\w\.\w\.|^vegan/i.test(n)).map((n) => words(n).filter((w) => w.length > 2 || /\d/.test(w))), // "creveți" does not ask for "Creveți A.O.P.", nor "vegan" for the panino Vegan
  }))));
  const pinse = dishes.filter((d) => d.chapter === 'pinsa' && !EXTRAS.includes(d.name));
  const food = dishes.filter((d) => FOOD.includes(d.chapter) && d.roDesc);

  const amounts = (list, field) => list.flatMap((d) => String(d[field] ?? '').match(/\d+/g) ?? []).map(Number);
  const range = (list) => { const p = amounts(list, 'price'); const [a, b] = [Math.min(...p), Math.max(...p)]; return price(a === b ? a : `${a}–${b}`); };
  const unique = (list) => list.filter((d, i) => list.findIndex((x) => x.name === d.name && x.price === d.price) === i);
  const line = (d) => `${d.label}, ${price(d.price)}${d.size ? `, ${d.size}` : ''}${d.desc ? `: ${d.desc}` : ''}`;
  const bySection = (list, one) => [...new Set(list.map((d) => d.section))].map((s) => `${s}: ${one(list.filter((d) => d.section === s))}`);
  const names = (list) => bySection(list, (g) => g.map((d) => `${d.label} (${price(d.price)})`).join('; '));
  // A short list says everything about each dish; a long one gives every name and price, by menu section.
  const listing = (found) => { const u = unique(found); return u.length <= 5 ? u.map(line) : names(u); };
  const reply = (lines, acts = [], found = []) => {
    const chapters = new Set(found.map((d) => d.chapter));
    return { text: [lines].flat().filter(Boolean).join('\n'), acts, chapter: chapters.size === 1 ? [...chapters][0] : null };
  };
  const dishReply = (intro, found, after, acts = ['menu', 'planner']) => reply([intro, ...listing(found), after], acts, found);

  const WEEK = () => t('De luni până vineri, între 10:30 și 22:00. Sâmbătă și duminică, între 12:30 și 22:00.'); // the footer and the questions on the home page say the same
  const ALLERGY = () => t('Dacă ai o alergie, spune-ne înainte să comanzi.');
  const closings = (asked) => { // the closed days ahead, when one is near or is the day asked about
    const now = todayYmd();
    const ahead = CLOSED_DAYS.filter((d) => d >= now);
    return ahead.includes(asked) || ahead.some((d) => d <= addDays(now, 14)) ? t('Suntem închiși {days}.', { days: ahead.map(dayName).join(AND) }) : '';
  };

  function hours(q, day) {
    if (!day && EASTER.test(q)) return reply(t('Programul de Paște nu e încă pe site. Sună-ne înainte să vii.'), ['call', 'whatsapp']);
    const [from, to] = (day && hoursOn(day)) || [];
    const feast = !!from && FEAST_DAYS.includes(day.slice(5));
    const kitchen = /bucatari|ultima comanda|kitchen|last order|cucina/.test(q);
    return reply([
      !day && openText(),
      from && t('{day}: deschis între {from} și {to}.', { day: cap(dayName(day)), from, to }),
      feast && t('E programul obișnuit. De sărbători se poate schimba, așa că sună-ne înainte să vii.'),
      closings(day),
      !from && WEEK(),
      kitchen && t('Ora pentru ultima comandă nu e pe site. Întreabă-ne la telefon.'),
    ], feast || kitchen ? ['call', 'planner'] : ['planner']);
  }

  const group = () => reply([t('Scrie-ne pe WhatsApp câți sunteți și ziua, iar noi îți spunem ce masă putem pregăti.'), t('Din calendarul de pe site poți rezerva pentru cel mult {n} persoane.', { n: 8 })], ['whatsapp', 'call']);

  function reserve(q, day) {
    if (/\banul|renunt|schimb|modific|cancel|\bchange\b|reschedul|disdi|annull|spostare/.test(q)) {
      return reply(t('Ca să schimbi sau să anulezi o rezervare, răspunde la emailul de confirmare sau sună-ne la {phone}.', { phone: '0773 957 224' }), ['call', 'whatsapp']);
    }
    const slots = day && hoursOn(day) ? slotsFor(new Date(`${day}T00:00:00`)) : [];
    return reply([
      t('Alegi ziua și ora, lași numele și emailul, iar confirmarea îți vine pe email.'),
      slots.length > 0 && t('{day}: în calendar sunt ore de la {from} până la {to}.', { day: cap(dayName(day)), from: slots[0], to: slots.at(-1) }),
      day && hoursOn(day) && !slots.length && t('Pentru {day} nu mai sunt ore în calendar. Sună-ne.', { day: dayName(day) }),
      closings(day),
    ], ['planner', 'whatsapp']);
  }

  const withoutDates = (q) => q.replace(DATE, ' ').replace(/\b\d{1,2}[.:]\d{2}\b|\b(ora|la|at|alle) \d{1,2}\b/g, ' ');
  const party = (q) => { // how many guests, when the question says so
    const m = withoutDates(q).match(/(\d+)\s*(?:de )?(?:persoan|pers\b|oameni|adult|invitat|people|person|guests|ospiti|colegi|prieteni)|\b(?:suntem|pentru|for|per|siamo|we are)\s+(\d+)\b/);
    return m ? +(m[1] ?? m[2]) : 0;
  };

  // A dish called by its whole name; the longest name wins ("Salată Crudo" over "Crudo").
  function namedIn(ws) {
    const hits = dishes.map((d) => [d, Math.max(0, ...d.names.filter((n) => n.length && n.every((w) => ws.some((x) => x === w || near(x, w)))).map((n) => n.length))]).filter(([, n]) => n > 0);
    const best = Math.max(0, ...hits.map(([, n]) => n));
    return hits.filter(([, n]) => n === best).map(([d]) => d);
  }

  // Dishes that hold most of the words asked for; a word in the name beats the same word in the ingredients when the question is about price.
  function search(terms, nameFirst) {
    const level = (d, w, eq) => (inWords(d.title, w, eq) ? 2 : inWords(d.all, w, eq) ? 1 : 0);
    const eqFor = new Map(terms.map((w) => [w, dishes.some((d) => level(d, w, same)) ? same : near]));
    const scored = dishes.map((d) => { const l = terms.map((w) => level(d, w, eqFor.get(w))); return [d, l.filter(Boolean).length, l.includes(2)]; }).filter(([, n]) => n);
    const best = Math.max(0, ...scored.map(([, n]) => n));
    const top = scored.filter(([, n]) => n === best);
    const inName = top.filter(([, , name]) => name);
    return (nameFirst && inName.length ? inName : top).map(([d]) => d);
  }

  return function answer(question) {
    const q = fold(question).replace(/[’`]/g, "'").replace(/\b(quattro|patru|four) (formaggi|branz\w*|cheeses?)/, '4 formaggi');
    const has = (re) => re.test(q);
    const ws = words(q);
    const day = dayAsked(q);
    const typed = (list) => question.match(/[\p{L}\d]+/gu).filter((w) => list.includes(fold(w))).join(' '); // the guest's own spelling

    if (ws.length <= 4 && has(/multumesc|\bmersi\b|\bthanks?\b|grazie/)) return reply(t('Cu drag. Te așteptăm pe Titulescu.'));
    if (ws.length <= 3 && has(/^(salut|buna|hei|hey|hi|hello|ciao|servus|neata|good (morning|evening|afternoon)|buongiorno|buonasera)\b/)) return reply(t('Ciao. Întreabă-mă de un preparat, de program sau de o masă.'));

    // A dish by name, and maybe what is in it.
    const named = namedIn(ws);
    const rest = ws.filter((w) => !named.some((d) => inWords(d.title, w))).join(' ');
    if (/glut|celiac/.test(q)) {
      return reply([t('Meniul nu are niciun preparat trecut ca fiind fără gluten, iar pinsa, panino și focaccia sunt din aluat.'), t('Dacă ai intoleranță la gluten sau boală celiacă, vorbește cu noi înainte să comanzi.')], ['call', 'whatsapp']);
    }
    const asked = named.length ? null : GROUPS.find(([re]) => has(re));
    const terms = ws.filter((w) => w.length > 2 && !STOP.has(w) && !/^\d+$/.test(w));
    const part = PARTS.find(([, , ask]) => ask.test(rest));
    const subject = named.length || !part || !has(/\b(are|e|este|contin\w*|is|does|has|contain\w*|ha)\b/) ? named : dishes.filter((d) => terms.some((w) => !part[2].test(w) && inWords(d.title, w))); // "tiramisu" for "Tiramisù autentic"
    const inGroup = asked && terms.some((w) => asked[0].test(w) && !part?.[2].test(w)); // "panino fără carne" asks for a list, "lasagna are porc" for a yes or a no
    if (part && subject.length && subject.length <= 3 && !inGroup) {
      const [what, holds, , allergy] = part;
      return reply([...unique(subject).map((d) => {
        if (holds.test(d.ro)) return t('{dish} are {what} în ingrediente.', { dish: d.label, what: t(what) });
        return food.includes(d) ? t('{dish} nu are {what} în ingredientele din meniu.', { dish: d.label, what: t(what) }) : t('Meniul nu scrie toate ingredientele la {dish}. Întreabă-ne înainte să comanzi.', { dish: d.label });
      }), ...unique(subject).map(line), allergy && ALLERGY()], ['menu', 'call'], subject);
    }
    // "panino fără carne" stays among the panini, "pinsa cu creveți" among the pinse.
    const pool = asked?.[1] ? dishes.filter((d) => asked[1](d, q)) : null;
    const within = (list) => {
      const inPool = pool ? list.filter((d) => pool.includes(d)) : [];
      const inPinsa = has(/\bpins/) ? list.filter((d) => d.chapter === 'pinsa') : [];
      return inPool.length ? inPool : inPinsa.length ? inPinsa : list;
    };
    const diet = (intro, list, ...more) => (pool?.length && pool.every((d) => d.chapter === 'dolci')
      ? dishReply(t('Meniul nu scrie toate ingredientele, mai ales la deserturi. Spune-ne ce nu poți mânca înainte să comanzi.'), [], '', ['call', 'whatsapp'])
      : dishReply(intro, within(list), ...more));

    // Diets and allergies: read from the ingredients, never guessed.
    const allergic = has(/alerg|allerg|intoler/);
    if (has(/vegan|\bde post\b|\bpost\b|postesc|lenten|\bmagro\b|quaresima/)) {
      return diet(t('Trecute în meniu ca vegane sau de post:'), dishes.filter((d) => ['Pinsa vegană', 'Pinsa de post'].includes(d.key) && d.name !== 'Ulei picant' || d.name === 'Vegan'));
    }
    if (has(new RegExp(`vegetar|${NO} (meat|carne)\\b(?! de)|meat.?(free|less)`))) return diet(t('Fără carne și fără pește, după ingredientele din meniu:'), food.filter((d) => !MEAT.test(d.ro) && !FISH.test(d.ro)));
    if (has(new RegExp(`${NO} (carne de |man\\w+ )?(porc|pork|maiale)|pork.?free`))) return diet(t('Fără porc, după ingredientele din meniu:'), food.filter((d) => !PORK.test(d.ro)));
    if (has(new RegExp(`lacto|lactat|latto|latticin|dairy|${NO} (lapte|milk|latte|${CHEESE_WORDS})\\b`))) return diet(t('Fără lactate, după ingredientele din meniu:'), food.filter((d) => !DAIRY.test(d.ro)), ALLERGY(), ['menu', 'call']);
    for (const [ask, holds, what] of [[NUT_WORDS, NUTS, PARTS[4][0]], [SHELL_WORDS, SHRIMP, PARTS[5][0]]]) {
      if (allergic && ask.test(q)) return dishReply(t('Au {what} în ingrediente:', { what: t(what) }), dishes.filter((d) => holds.test(d.ro)), t('Meniul nu scrie toate ingredientele, mai ales la deserturi. Spune-ne ce nu poți mânca înainte să comanzi.'), ['menu', 'call']);
    }
    if (allergic) return reply([t('Grupele de alergeni sunt pe ultima pagină a meniului. Meniul nu spune ce alergeni are fiecare preparat.'), ALLERGY()], ['menu', 'call'], [{ chapter: 'alergeni' }]);
    if (has(HOT_WORDS)) {
      return has(new RegExp(`${NO} (e |este |sunt |is |too |prea |e' )*(picant|piccant|spicy|iute)`))
        ? dishReply(t('Pinse fără nimic picant în ingrediente:'), pinse.filter((d) => !HOT.test(d.ro)))
        : dishReply(t('Cu salam picant, ulei picant sau peperoncino:'), within(dishes.filter((d) => HOT.test(d.ro))));
    }

    // Practical things. What the site does not say is said as such.
    if (has(/copi[il]|copil|\bkids?\b|\bchild|bambin/) && !has(/rezerv|\bbook|prenot/)) {
      return reply(t('Pe site nu e un meniu pentru copii. La rezervare poți bifa „Vin cu copii” și poți scrie că vrei un scaun pentru copii.'), ['planner', 'call']);
    }
    const unsaid = UNSAID.filter(([re]) => has(re)).map(([, topic]) => topic);
    if (unsaid.length) {
      return reply([
        t('Pe site nu scrie nimic despre {topic}. Întreabă-ne direct.', { topic: unsaid.map((x) => t(x)).join(AND) }),
        unsaid.includes('livrare') && t('Mini cannoli se iau acasă, la cutie, și îi comanzi pe WhatsApp.'),
      ], unsaid.includes('angajări') ? ['mail', 'call'] : ['ask', 'call']);
    }
    if (has(/telefon|\bphone|\bsuna\b|\bsun\b|\bcall\b|telefono|numar(ul)? (de|vostru)|\bvorbesc\b|\bvorbi\b|om real|\bhuman\b|speak to|parlare con|\bcontact/)) {
      return reply(t('Ne poți suna la {phone} sau ne poți scrie pe WhatsApp.', { phone: '0773 957 224' }), ['call', 'whatsapp']);
    }
    if (has(/\be.?mail|\bmail\b/) && !has(/confirm/)) return reply(t('Ne scrii la {email}.', { email: 'titulescu@cannoleria.ro' }), ['mail']);
    if (has(/instagram|\binsta\b|tik.?tok|facebook/)) return reply(t('Suntem pe Instagram și pe TikTok ca {name}.', { name: '@cannoleria.titulescu' }), ['instagram', 'tiktok']);
    if (has(/englez|\benglish\b|inglese|limba (italiana|engleza)|in italiana/)) return reply(t('Site-ul și meniul sunt și în engleză, și în italiană. Limba se schimbă din colțul din dreapta sus.'));
    if (has(/recenz|\breviews?\b|recension/)) return reply(t('Recenziile sunt pe Google. Linkul e pe pagina de contact.'), ['contact']);
    if (has(/\bpremi(u|i|ul|ile|ata|at|o)\b|\bawards?\b|\bprizes?\b/)) return reply(t('Pinsa Cannoleria a primit premiul RADAR de Media pentru cea mai bună pinsa romana din România, în 2023 și în 2024.'), ['story']);
    if (has(/\bchef|\bbucatar(ul)?\b|\bcuoco\b/)) return reply(t('Pe site apare Chef Andrea Di Russo, cu rețeta de tiramisù de la bunica lui.'), ['story']);
    if (has(/ingredient/) && has(/\bunde\b|italien|italian|proaspat|fresh|fresc|\bfrom\b/)) return reply(t('Sosul de roșii și mozzarella sunt făcute din produse 100% italiene.'), ['story']);
    if (has(/congelat|\bfrozen\b|surgelat/)) return reply(t('Unele produse pot fi congelate, în funcție de sezon. Întreabă-ne la comandă.'), ['call']);

    if (has(/\bserat(a|e|ele|elor)\b|\bseara (de |cu )?(paste|carbonara|amatriciana)|\b(ce|care) evenimente|evenimentele|(what|any|upcoming) events|(carbonara|amatriciana|pasta) (night|evening)|(che|quali|prossimi) eventi/)) return reply(t('Evenimentele noastre, cele care urmează și cele trecute, sunt pe pagina Evenimente.'), ['events']);
    if (party(q) > 8 || has(/peste 8|mai mul(t|ti) de 8|more than 8|(piu|oltre) (di )?8/) || (has(/\bgrup|\bgroup|gruppo|petrec|\bparty\b|\bfesta\b|aniversar|birthday|compleann|botez|\bnunta\b|corporate|tavolata|eveniment|\bevent|inchiri/) && !(has(/rezerv/) && party(q)))) return group();
    if (has(/rezerv|\bbook(ing)?\b|\breserv|prenot|\bloc(uri)?\b|availab|\bposto\b/)) return reserve(q, day);
    if (has(/\bpranz|\blunch\b|meniul? (al )?zilei|pranzo|menu del giorno|daily menu/)) return reply([t('Pe site e un singur meniu, întreg, fără un meniu al zilei.'), WEEK(), closings()], ['menu', 'planner']);
    if (has(/\bdeschi|\binchi(?!ri)|\bprogram(ul)?\b|\borar|\bopen|\bhours\b|\bclos(e|ed|ing)\b|\bapert|\bchius|la ce ora|what time|che ora|bucatari|\bkitchen\b|\bcucina\b/) || (day && ws.length <= 4)) return hours(q, day);
    if (has(/\b(o|un) mas[ae]\b|\bmese\b|\bmasa\b|\btables?\b|\btavol[oi]\b/) || party(q)) return reserve(q, day);
    if (has(/unde (sunt|va|e\b|este|ati|se afl|veni)|\badd?res|where (are|is|can)|\bdove\b|indirizz|cum (ajung|vin)|\bharta\b|\bmap\b|metro|autobuz|tramvai|\bbus\b|direction|get there|locati/)) {
      return reply([t('Suntem pe Șos. Nicolae Titulescu 92, în Sectorul 1, București.'), t('Traseul, cu mașina sau cu transportul în comun, îl vezi în Google Maps.')], ['directions']);
    }

    // The menu.
    const pinsaSize = () => { const g = amounts(pinse, 'size'); return t('O pinsa are între {min} și {max} g, în funcție de sortiment, și costă {price}.', { min: Math.min(...g), max: Math.max(...g), price: range(pinse) }); };
    if (!named.length && has(/\bpizz/)) return reply([t('Pizza nu e în meniu. Facem pinsa, ruda romană a pizzei: aluatul se întinde cu vârful degetelor, iar ingredientele se pun deasupra.'), pinsaSize()], ['menu', 'planner'], pinse);
    if (has(/\b(ce (e|este|inseamna)|what('?s| is| are)|cos'?e|cosa e|che cos'?e) (o |a |la |una )?pins[ae]\b/)) return reply([t('Pinsa e ruda romană a pizzei: aluatul se întinde cu vârful degetelor, iar ingredientele se pun deasupra.'), pinsaSize()], ['menu', 'planner'], pinse);
    if (!named.length && has(/cat de mare|grame|gramaj|portie|how big|\bsize\b|quanto e grande|grande|\bpesa\b|cantar|weigh|porzion|portion/)) return reply(pinsaSize(), ['menu', 'planner'], pinse);

    const cheapest = has(/(cel|cea|cele|most|piu|least).{0,12}(ieftin|cheap|economic)|cheapest/);
    if (cheapest || has(/(cel|cea|cele|most|piu).{0,12}(scump|expensive|\bcar[oaie]\b)/)) {
      const from = pool ?? pinse;
      const p = Math[cheapest ? 'min' : 'max'](...amounts(from, 'price'));
      const at = from.filter((d) => amounts([d], 'price').includes(p));
      return dishReply(cheapest ? t('Cel mai mic preț e {price}:', { price: price(p) }) : t('Cel mai mare preț e {price}:', { price: price(p) }), at);
    }
    const budget = q.match(/(?:sub|pana la|pana in|maxim|under|less than|below|up to|meno di|sotto|fino a)\s*(\d+)/);
    if (budget) {
      const under = (pool ?? food).filter((d) => !EXTRAS.includes(d.name) && Math.min(...amounts([d], 'price')) <= +budget[1]);
      if (under.length) return reply([t('Până la {price}:', { price: price(budget[1]) }), ...names(unique(under))], ['menu', 'planner'], under);
    }
    const asksInside = has(/contin|contain|ingredient|\bce are\b|what.?s in|what is in|cosa c'e/);
    const inside = (list) => asksInside && list.length === 1 && list[0].chapter === 'dolci' && t('Meniul nu scrie toate ingredientele la {dish}. Întreabă-ne înainte să comanzi.', { dish: list[0].label });
    // "espresso decofeinizat": the espresso is on the menu, the other word is not, and the answer says so.
    const missing = (list) => {
      const left = terms.filter((w) => !list.some((d) => inWords(d.all, w) || inWords(d.all, w, near)) && !asked?.[0].test(w));
      return left.length === 1 && terms.length <= 2 && ws.length <= 5 && has(HAVE) && t('Nu găsesc „{word}” în meniu. Cele mai apropiate:', { word: typed(left) });
    };
    if (named.length) return dishReply(missing(named), named, inside(named));

    const without = q.match(new RegExp(`\\b(?:fara|without|no|senza) (\\w{3,})`)); // "pinsa fara ciuperci"
    if (without && !STOP.has(without[1]) && without[1] !== 'alcool' && !has(/alco/)) {
      const fish = /^(peste|fish|pesce)$/.test(without[1]);
      const hold = new Set(dishes.filter((d) => (fish ? FISH.test(d.ro) : inWords(d.all, without[1])))); // exact words only: a near miss would list the very thing to leave out
      const left = pool && !fish ? pool.filter((d) => !hold.has(d)) : [];
      if (hold.size) return dishReply(t('Fără „{word}” în ingrediente:', { word: without[1] }), left.length ? left : pinse.filter((d) => !hold.has(d)));
    }
    if (asked && !pool) { // drinks: too many to list, so what there is and from what to what price
      const drinks = dishes.filter((d) => ['caffe', 'aperitivo', 'vino'].includes(d.chapter));
      return reply(bySection(drinks, range), ['menu', 'planner'], drinks);
    }
    if (pool?.length) {
      const cannoli = has(/cannol/);
      const more = terms.filter((w) => !asked[0].test(w) && !/alco/.test(w)); // "beri la draft", "carne de vită"
      const narrow = more.length ? search(more).filter((d) => pool.includes(d)) : [];
      return dishReply(!narrow.length && missing(pool), narrow.length ? narrow : pool, cannoli && t('Gusturile se schimbă de la o zi la alta. Mini cannoli vin pe tavă sau în cutie, de luat acasă.'), cannoli ? ['menu', 'whatsapp'] : undefined);
    }
    if (has(/recoman|recommend|consigli|popular|cea mai buna|cele mai bune|\bbest\b|prefer|favorit|favourite|specialit|\baleg\b|indragit|miglior|suggest/)) {
      const top = favorites.dishes.map((f) => dishes.find((d) => d.name === f.name)).filter(Boolean);
      return dishReply(t('Cele mai îndrăgite de la noi:'), top, '', ['taste', 'planner']);
    }
    const asksPrice = has(/\bcost|\bpret|\bcat (e|este|face|vine)\b|how much|\bprice|quanto|prezz|scump|ieftin|expensive|cheap/);
    const found = terms.length ? within(search(terms, asksPrice || asksInside)) : [];
    if (found.length) return dishReply(missing(found), found, inside(found));
    if (asksPrice) {
      const from = has(/\bpins/) ? pinse : dishes.filter((d) => [...FOOD, 'dolci'].includes(d.chapter) && !EXTRAS.includes(d.name));
      return reply(bySection(from, range), ['menu', 'planner'], from);
    }
    if (terms.length && terms.length <= 3 && has(HAVE)) {
      return reply(t('Nu găsesc „{word}” în meniu sau pe site. Întreabă-ne direct.', { word: typed(terms) }), ['ask', 'call']);
    }
    if (!terms.length && has(/meniu|\bmenu|\bpins|mancare|\bfood\b|\beat\b|mangiare|ce aveti|what do you have|cosa avete/)) {
      return reply(menu.chapters.map((c) => `${c.name}: ${range(dishes.filter((d) => d.chapter === c.id && !EXTRAS.includes(d.name)))}`), ['menu', 'planner']);
    }
    return reply(t('Nu găsesc răspunsul pe site. Te ajutăm direct:'), ['ask', 'call']);
  };
}
