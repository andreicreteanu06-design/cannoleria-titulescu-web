// Cannoleria Titulescu: the menu on the site, kept by the restaurant in the "Meniu" tab of the same Google Sheet as the bookings.
// One row is one dish. The site asks doGet for the finished rows; no other tab is ever read here.
// Setup (one time): run pregatesteMeniul. Guide for the restaurant: GHID-MENIU.md. Needs Rezervari.gs in the same project (reply_).

const MENU_SHEET = 'Meniu';
const MENU_HEAD = ['Secțiune', 'Nume', 'Ingrediente', 'Gramaj', 'Preț (lei)', 'Ascunde', 'Stare', 'Nume în engleză', 'Ingrediente în engleză', 'Nume în italiană', 'Ingrediente în italiană'];
const MENU_NOTES = ['Alege din listă unde apare în meniu.', 'Așa cum vrei să apară pe site.', 'Separate prin virgulă. Se traduc singure.', 'De exemplu 380 g sau 330 ml.',
  'Doar cifre: 48. Pentru două mărimi: 12 / 25.', 'Bifează când preparatul nu e disponibil. Dispare de pe site până scoți bifa.', 'Se completează singură. „Pe site” înseamnă că totul e în regulă.',
  'Se completează singure. Le poți corecta.', '', '', ''];
const MENU_WIDTHS = [170, 230, 380, 90, 90, 80, 230, 200, 320, 200, 320];
const MENU_ROOM = 300; // rows ready to type in: the menu has 118
const COL = { name: 2, desc: 3, hide: 6, state: 7, en: 8, it: 10 }; // en and it: the name, then the ingredients beside it
const MENU_PRICE = /^[1-9]\d{0,3}( \/ [1-9]\d{0,3})*$/;
// The sections and their order belong to the site (data/menu.json); a new one is added in both places.
const MENU_SECTIONS = ['Pinsa romana', 'Pinsa gourmet', 'Pinsa cu fructe de mare', 'Pinsa vegană', 'Pinsa de post', 'Panino din aluat de pinsa', 'Antipasti & salate', 'Al forno', 'Dolci', 'Gelato', 'Espresso', 'Bar fără alcool', 'Cocktailuri fără alcool', 'Aperitivo Cannoleria', 'Prosecco & frizzante', 'Spritz & gin', 'Vinul casei', 'Vin la sticlă', 'Bere', 'Digestive'];

function doGet() {
  const s = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(MENU_SHEET);
  const rows = s ? s.getDataRange().getValues().slice(1).map(menuRow_) : [];
  return reply_({ ok: true, dishes: rows.filter((r) => !r.hidden && !missing_(r)).map(({ hidden, ...dish }) => ({ ...dish, price: Number(dish.price) || dish.price })) });
}

function menuRow_(cells) {
  const [section, name, desc, size, price, , , enName, enDesc, itName, itDesc] = cells.map((v) => String(v).replace(/\s+/g, ' ').trim());
  return { section, name, desc, size, price: price.replace(/ ?(lei|ron)\.?$/i, '').replace(/ ?\/ ?/g, ' / '), hidden: cells[5] === true,
    en: { name: enName, desc: enDesc }, it: { name: itName, desc: itDesc } };
}

// What keeps a dish off the site, in the owner's words; empty when nothing does.
function missing_(r) {
  if (!MENU_SECTIONS.includes(r.section)) return 'Alege secțiunea din listă';
  if (!r.name) return 'Scrie numele';
  if (r.name.length > 80) return 'Numele e prea lung (cel mult 80 de caractere)';
  if (r.desc.length > 220) return 'Ingredientele sunt prea lungi (cel mult 220 de caractere)';
  if (r.size.length > 30) return 'Gramajul e prea lung (cel mult 30 de caractere)';
  if (!MENU_PRICE.test(r.price)) return 'Scrie prețul doar cu cifre: 48 sau 12 / 25';
  return '';
}

// Google runs this at every change in the spreadsheet: it says next to each changed dish whether it is on the site, and translates new text.
function onEdit(e) {
  const s = e.range.getSheet();
  if (s.getName() !== MENU_SHEET) return;
  const first = Math.max(2, e.range.getRow());
  const count = e.range.getLastRow() - first + 1;
  if (count < 1) return;
  const touched = (col) => e.range.getColumn() <= col && col <= e.range.getLastColumn();
  const rows = s.getRange(first, 1, count, MENU_HEAD.length).getValues().map(menuRow_);
  const state = (r) => (r.section || r.name || r.desc || r.size || r.price ? missing_(r) || (r.hidden ? 'Ascuns' : 'Pe site') : '');
  s.getRange(first, COL.state, count, 1).setValues(rows.map((r) => [state(r)])); // first, so a slow translation never holds it back
  rows.forEach((r, i) => ['en', 'it'].forEach((lang) => {
    if (touched(COL[lang]) || touched(COL[lang] + 1)) return; // typed or pasted by hand
    if (touched(COL.name)) s.getRange(first + i, COL[lang]).setValue(isRomanian_(r.name) ? translate_(r.name, lang) : '');
    if (touched(COL.desc)) s.getRange(first + i, COL[lang] + 1).setValue(translate_(r.desc, lang));
  }));
}

// "Margherita" would come back as a daisy: only a name with Romanian words in it is translated, the rest show as they are.
const isRomanian_ = (name) => /[ăâîșțşţ]|\b(cu|sau|din)\b/i.test(name);
function translate_(text, lang) {
  try { return text && LanguageApp.translate(text, 'ro', lang); } catch (err) { console.error(err); return ''; } // the site then shows the Romanian
}

// Run once from the editor: makes the tab and fills it with the menu the site has now. A tab that has anything in it is left alone.
function pregatesteMeniul() {
  const s = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(MENU_SHEET) || SpreadsheetApp.getActiveSpreadsheet().insertSheet(MENU_SHEET);
  if (s.getLastRow() > 0) return;
  const body = (col, cols) => s.getRange(2, col, MENU_ROOM, cols);
  body(1, 5).setNumberFormat('@'); // plain text, or Google turns "12 / 10" into a date
  body(COL.en, 4).setNumberFormat('@').setFontColor('#7a6f68');
  body(1, MENU_HEAD.length).setWrap(true).setVerticalAlignment('middle');
  s.getRange(1, 1, 1, MENU_HEAD.length).setValues([MENU_HEAD]).setNotes([MENU_NOTES]).setFontWeight('bold').setFontColor('#F4EBDD').setBackground('#551E26');
  s.getRange(2, 1, MENU_START.length, MENU_HEAD.length).setValues(MENU_START.map(([section, name, desc, size, price, ...translated]) => [section, name, desc, size, price, false, 'Pe site', ...translated]));
  body(1, 1).setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(MENU_SECTIONS, true).setAllowInvalid(false).setHelpText('Alege secțiunea din listă.').build());
  body(COL.hide, 1).insertCheckboxes();
  const colour = (rule, back) => rule.setBackground(back).setRanges([body(COL.state, 1)]).build();
  s.setConditionalFormatRules([
    colour(SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo('Pe site'), '#dfe8d8'),
    colour(SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo('Ascuns'), '#e6e1da'),
    colour(SpreadsheetApp.newConditionalFormatRule().whenCellNotEmpty(), '#f6c7a8'),
  ]);
  MENU_WIDTHS.forEach((w, i) => s.setColumnWidth(i + 1, w));
  s.setFrozenRows(1);
}

// The menu as it stood on the site when the tab was made: section, name, ingredients, size, price, then the English and Italian name and ingredients.
// An empty name means the same name in that language.
const MENU_START = [
  ['Pinsa romana', 'Margherita', 'Sos de roșii și mozzarella', '380 g', '48', '', 'Tomato sauce and mozzarella', '', 'Salsa di pomodoro e mozzarella'],
  ['Pinsa romana', 'Napoli', 'Sos de roșii, mozzarella, anșoa și oregano', '390 g', '58', '', 'Tomato sauce, mozzarella, anchovies and oregano', '', 'Salsa di pomodoro, mozzarella, alici e origano'],
  ['Pinsa romana', 'Diavola', 'Sos de roșii, mozzarella, salam picant ventricina, peperoncino și pătrunjel', '450 g', '59', '', 'Tomato sauce, mozzarella, spicy ventricina salami, peperoncino and parsley', '', 'Salsa di pomodoro, mozzarella, salame piccante ventricina, peperoncino e prezzemolo'],
  ['Pinsa romana', 'Cotto și funghi', 'Mozzarella, prosciutto cotto, ciuperci și pătrunjel', '450 g', '58', 'Cotto and mushrooms', 'Mozzarella, prosciutto cotto, mushrooms and parsley', 'Cotto e funghi', 'Mozzarella, prosciutto cotto, funghi e prezzemolo'],
  ['Pinsa romana', 'Crudo', 'Sos de roșii, mozzarella, rucola, roșii cherry, prosciutto crudo, parmezan și ulei de măsline', '490 g', '62', '', 'Tomato sauce, mozzarella, rocket, cherry tomatoes, prosciutto crudo, parmesan and olive oil', '', 'Salsa di pomodoro, mozzarella, rucola, pomodorini, prosciutto crudo, parmigiano e olio d\'oliva'],
  ['Pinsa romana', 'Boscaiola', 'Mozzarella, ciuperci, salsiccia romana (cârnați proaspeți ca la Roma), piper și pătrunjel', '440 g', '62', '', 'Mozzarella, mushrooms, salsiccia romana (fresh Roman-style sausage), pepper and parsley', '', 'Mozzarella, funghi, salsiccia romana, pepe e prezzemolo'],
  ['Pinsa romana', '4 Formaggi', 'Mozzarella, gorgonzola, mix de parmezan parmigiano reggiano, pecorino romano și edam', '400 g', '58', '', 'Mozzarella, gorgonzola, a parmigiano reggiano blend, pecorino romano and edam', '', 'Mozzarella, gorgonzola, mix di parmigiano reggiano, pecorino romano ed edam'],
  ['Pinsa romana', 'Ortolana', 'Mozzarella, pecorino, zucchine, vinete, ardei copți, piper și pătrunjel', '400 g', '56', '', 'Mozzarella, pecorino, courgette, aubergine, roasted peppers, pepper and parsley', '', 'Mozzarella, pecorino, zucchine, melanzane, peperoni arrostiti, pepe e prezzemolo'],
  ['Pinsa romana', 'Salsiccia și cartofi la cuptor', 'Mozzarella, cremă de trufe, salsiccia romana (cârnați proaspeți ca la Roma), cartofi cu rozmarin, parmezan și pătrunjel', '460 g', '60', 'Salsiccia and roast potatoes', 'Mozzarella, truffle cream, salsiccia romana (fresh Roman-style sausage), rosemary potatoes, parmesan and parsley', 'Salsiccia e patate al forno', 'Mozzarella, crema di tartufo, salsiccia romana, patate al rosmarino, parmigiano e prezzemolo'],
  ['Pinsa romana', 'Basilico, burrata și roșii cherry', 'Sos de roșii, burrata artizanală, busuioc, roșii cherry, ulei de măsline', '400 g', '56', 'Basil, burrata and cherry tomatoes', 'Tomato sauce, artisan burrata, basil, cherry tomatoes, olive oil', 'Basilico, burrata e pomodorini', 'Salsa di pomodoro, burrata artigianale, basilico, pomodorini, olio d\'oliva'],
  ['Pinsa gourmet', 'Salsiccia, pecorino și sparanghel', 'Mozzarella, salsiccia romana (cârnați proaspeți ca la Roma), cremă de sparanghel, parmezan, pecorino și piper', '450 g', '60', 'Salsiccia, pecorino and asparagus', 'Mozzarella, salsiccia romana (fresh Roman-style sausage), asparagus cream, parmesan, pecorino and pepper', 'Salsiccia, pecorino e asparagi', 'Mozzarella, salsiccia romana, crema di asparagi, parmigiano, pecorino e pepe'],
  ['Pinsa gourmet', 'Vinete, salam picant', 'Mozzarella, vinete, salam picant, cremă burrata artizanală, oregano, pătrunjel și peperoncino', '490 g', '62', 'Aubergine and spicy salami', 'Mozzarella, aubergine, spicy salami, artisan burrata cream, oregano, parsley and peperoncino', 'Melanzane e salame piccante', 'Mozzarella, melanzane, salame piccante, crema di burrata artigianale, origano, prezzemolo e peperoncino'],
  ['Pinsa gourmet', 'Trufe, cotto', 'Mozzarella, cremă de trufe, prosciutto cotto, cremă burrata artizanală, pătrunjel și peperoncino', '450 g', '64', 'Truffle and cotto', 'Mozzarella, truffle cream, prosciutto cotto, artisan burrata cream, parsley and peperoncino', 'Tartufo e cotto', 'Mozzarella, crema di tartufo, prosciutto cotto, crema di burrata artigianale, prezzemolo e peperoncino'],
  ['Pinsa gourmet', 'Anșoa și zucchine', 'Mozzarella, anșoa, zucchine, parmezan parmigiano reggiano, piper și pătrunjel', '380 g', '58', 'Anchovies and courgette', 'Mozzarella, anchovies, courgette, parmigiano reggiano, pepper and parsley', 'Alici e zucchine', 'Mozzarella, alici, zucchine, parmigiano reggiano, pepe e prezzemolo'],
  ['Pinsa gourmet', 'Gricia', 'Mozzarella, guanciale, pecorino romano, mix de parmezan parmigiano reggiano, piper și pătrunjel', '420 g', '64', '', 'Mozzarella, guanciale, pecorino romano, a parmigiano reggiano blend, pepper and parsley', '', 'Mozzarella, guanciale, pecorino romano, mix di parmigiano reggiano, pepe e prezzemolo'],
  ['Pinsa gourmet', 'Speck și zucchine', 'Mozzarella, speck, gorgonzola, zucchine, mix de parmezan parmigiano reggiano', '450 g', '64', 'Speck and courgette', 'Mozzarella, speck, gorgonzola, courgette, a parmigiano reggiano blend', 'Speck e zucchine', 'Mozzarella, speck, gorgonzola, zucchine, mix di parmigiano reggiano'],
  ['Pinsa gourmet', 'Mortadella pistacchio e burrata', 'Mozzarella, mortadella, cremă de burrata artizanală, pesto de fistic și pătrunjel', '470 g', '64', '', 'Mozzarella, mortadella, artisan burrata cream, pistachio pesto and parsley', '', 'Mozzarella, mortadella, crema di burrata artigianale, pesto di pistacchio e prezzemolo'],
  ['Pinsa gourmet', 'Guanciale și cartofi la cuptor', 'Mozzarella, guanciale, cartofi la cuptor cu rozmarin, parmezan, piper și pătrunjel', '490 g', '64', 'Guanciale and roast potatoes', 'Mozzarella, guanciale, roast rosemary potatoes, parmesan, pepper and parsley', 'Guanciale e patate al forno', 'Mozzarella, guanciale, patate al forno al rosmarino, parmigiano, pepe e prezzemolo'],
  ['Pinsa gourmet', 'Tonno', 'Ton, sos de roșii, salată iceberg, ceapă roșie, maioneză, pătrunjel', '440 g', '62', '', 'Tuna, tomato sauce, iceberg lettuce, red onion, mayonnaise, parsley', '', 'Tonno, salsa di pomodoro, lattuga iceberg, cipolla rossa, maionese, prezzemolo'],
  ['Pinsa cu fructe de mare', 'Trufe, creveți și burrata', 'Mozzarella, cremă de trufe, creveți, cremă de burrata artizanală, peperoncino și pătrunjel', '475 g', '64', 'Truffle, prawns and burrata', 'Mozzarella, truffle cream, prawns, artisan burrata cream, peperoncino and parsley', 'Tartufo, gamberi e burrata', 'Mozzarella, crema di tartufo, gamberi, crema di burrata artigianale, peperoncino e prezzemolo'],
  ['Pinsa cu fructe de mare', 'Creveți, pesto de fistic și burrata', 'Mozzarella, creveți, pesto de fistic, cremă de burrata artizanală, pătrunjel', '500 g', '64', 'Prawns, pistachio pesto and burrata', 'Mozzarella, prawns, pistachio pesto, artisan burrata cream, parsley', 'Gamberi, pesto di pistacchio e burrata', 'Mozzarella, gamberi, pesto di pistacchio, crema di burrata artigianale, prezzemolo'],
  ['Pinsa cu fructe de mare', 'Creveți, cremă de trufe și zucchine', 'Cremă de trufe, creveți, zucchine, roșii cherry, pătrunjel și peperoncino', '450 g', '64', 'Prawns, truffle cream and courgette', 'Truffle cream, prawns, courgette, cherry tomatoes, parsley and peperoncino', 'Gamberi, crema di tartufo e zucchine', 'Crema di tartufo, gamberi, zucchine, pomodorini, prezzemolo e peperoncino'],
  ['Pinsa vegană', 'Focaccia', 'Rozmarin și ulei de măsline', '220 g', '23', '', 'Rosemary and olive oil', '', 'Rosmarino e olio d\'oliva'],
  ['Pinsa vegană', 'Vegana', 'Cremă de sparanghel, ciuperci, vinete, zucchine, ardei copt și pătrunjel', '400 g', '58', '', 'Asparagus cream, mushrooms, aubergine, courgette, roasted pepper and parsley', '', 'Crema di asparagi, funghi, melanzane, zucchine, peperone arrostito e prezzemolo'],
  ['Pinsa vegană', 'Cartofi și cremă de trufe', 'Cartofi la cuptor cu rozmarin, cremă de trufe, piper și pătrunjel', '320 g', '56', 'Potatoes and truffle cream', 'Roast rosemary potatoes, truffle cream, pepper and parsley', 'Patate e crema di tartufo', 'Patate al forno al rosmarino, crema di tartufo, pepe e prezzemolo'],
  ['Pinsa vegană', 'Ulei picant', '', '', '5', 'Chilli oil', '', 'Olio piccante', ''],
  ['Pinsa de post', 'Marinara', 'Sos de roșii, usturoi și oregano', '320 g', '48', '', 'Tomato sauce, garlic and oregano', '', 'Salsa di pomodoro, aglio e origano'],
  ['Pinsa de post', 'Vegana', 'Cremă de sparanghel, ciuperci, vinete, zucchine, ardei copt și pătrunjel', '400 g', '58', '', 'Asparagus cream, mushrooms, aubergine, courgette, roasted pepper and parsley', '', 'Crema di asparagi, funghi, melanzane, zucchine, peperone arrostito e prezzemolo'],
  ['Pinsa de post', 'Vinete și pesto de pătrunjel', 'Sos de roșii, vinete, roșii cherry, usturoi și pătrunjel', '400 g', '52', 'Aubergine and parsley pesto', 'Tomato sauce, aubergine, cherry tomatoes, garlic and parsley', 'Melanzane e pesto di prezzemolo', 'Salsa di pomodoro, melanzane, pomodorini, aglio e prezzemolo'],
  ['Pinsa de post', 'Cartofi și trufe', 'Cartofi la cuptor, cremă de trufe, piper și pătrunjel', '400 g', '56', 'Potatoes and truffle', 'Roast potatoes, truffle cream, pepper and parsley', 'Patate e tartufo', 'Patate al forno, crema di tartufo, pepe e prezzemolo'],
  ['Pinsa de post', 'Ciuperci și pesto de pătrunjel', 'Sos de roșii, ciuperci, usturoi și pătrunjel', '350 g', '52', 'Mushrooms and parsley pesto', 'Tomato sauce, mushrooms, garlic and parsley', 'Funghi e pesto di prezzemolo', 'Salsa di pomodoro, funghi, aglio e prezzemolo'],
  ['Panino din aluat de pinsa', 'Panino Picante', 'Salam picant ventricina, rucola, vinete, cremă de burrata artizanală, ardei copt, sos verde', '200 g', '37', '', 'Spicy ventricina salami, rocket, aubergine, artisan burrata cream, roasted pepper, green sauce', '', 'Salame piccante ventricina, rucola, melanzane, crema di burrata artigianale, peperone arrostito, salsa verde'],
  ['Panino din aluat de pinsa', 'Panino Porchetta', 'Porchetta, cremă de burrata artizanală, cremă de cartofi, sos verde', '250 g', '37', '', 'Porchetta, artisan burrata cream, potato cream, green sauce', '', 'Porchetta, crema di burrata artigianale, crema di patate, salsa verde'],
  ['Panino din aluat de pinsa', 'Panino Mortadella', 'Mortadella, cremă de burrata artizanală, baby spanac, pesto de fistic', '260 g', '37', '', 'Mortadella, artisan burrata cream, baby spinach, pistachio pesto', '', 'Mortadella, crema di burrata artigianale, spinacino, pesto di pistacchio'],
  ['Panino din aluat de pinsa', 'Vegan', 'Cremă de ardei copți, ciuperci, zucchine, vinete, sos verde, rucola', '220 g', '37', '', 'Roasted pepper cream, mushrooms, courgette, aubergine, green sauce, rocket', '', 'Crema di peperoni arrostiti, funghi, zucchine, melanzane, salsa verde, rucola'],
  ['Antipasti & salate', 'Antipasto all’italiana', 'Rucola, prosciutto crudo, prosciutto cotto, salam picant ventricina, pecorino, măsline verzi, roșii semi dry și focaccia', '300 g', '56', '', 'Rocket, prosciutto crudo, prosciutto cotto, spicy ventricina salami, pecorino, green olives, semi-dried tomatoes and focaccia', '', 'Rucola, prosciutto crudo, prosciutto cotto, salame piccante ventricina, pecorino, olive verdi, pomodori semi secchi e focaccia'],
  ['Antipasti & salate', 'Salată Tricolore', 'Rucola, salată iceberg, baby spanac, roșii cherry, cremă de burrata artizanală, oțet balsamic, ulei de măsline, oregano și focaccia', '280 g', '42', 'Tricolore salad', 'Rocket, iceberg lettuce, baby spinach, cherry tomatoes, artisan burrata cream, balsamic vinegar, olive oil, oregano and focaccia', 'Insalata Tricolore', 'Rucola, lattuga iceberg, spinacino, pomodorini, crema di burrata artigianale, aceto balsamico, olio d\'oliva, origano e focaccia'],
  ['Antipasti & salate', 'Salată Crudo', 'Rucola, roșii cherry, prosciutto crudo, baby spanac, salată iceberg, Grana Padano felii, ulei de măsline, suc de lămâie și focaccia', '280 g', '42', 'Crudo salad', 'Rocket, cherry tomatoes, prosciutto crudo, baby spinach, iceberg lettuce, shaved Grana Padano, olive oil, lemon juice and focaccia', 'Insalata Crudo', 'Rucola, pomodorini, prosciutto crudo, spinacino, lattuga iceberg, scaglie di Grana Padano, olio d\'oliva, succo di limone e focaccia'],
  ['Antipasti & salate', 'Salată cu creveți', 'Rucola, baby spanac, salată iceberg, creveți, roșii semi dry, ceapă roșie, peperoncino, lămâie, ulei de măsline și focaccia', '240 g', '48', 'Prawn salad', 'Rocket, baby spinach, iceberg lettuce, prawns, semi-dried tomatoes, red onion, peperoncino, lemon, olive oil and focaccia', 'Insalata di gamberi', 'Rucola, spinacino, lattuga iceberg, gamberi, pomodori semi secchi, cipolla rossa, peperoncino, limone, olio d\'oliva e focaccia'],
  ['Antipasti & salate', 'Măsline siciliene', '', '100 g', '17', 'Sicilian olives', '', 'Olive siciliane', ''],
  ['Al forno', 'Lasagna alla bolognese', 'Sos de roșii, paste de ou, carne de vită și porc, mozzarella, mix de parmezan Grana Padano, sos beșamel și condimente', '320 g', '56', '', 'Tomato sauce, egg pasta, beef and pork, mozzarella, a Grana Padano blend, béchamel and seasoning', '', 'Salsa di pomodoro, pasta all\'uovo, carne di manzo e maiale, mozzarella, mix di Grana Padano, besciamella e spezie'],
  ['Al forno', 'Ravioli', 'Paste umplute cu rasol de vită, cremă de pecorino și piper', '300 g', '55', '', 'Pasta filled with boiled beef, pecorino cream and pepper', '', 'Pasta ripiena di bollito di manzo, crema di pecorino e pepe'],
  ['Al forno', 'Agnolotti', 'Paste umplute cu burrata și busuioc în sos de roșii', '320 g', '55', '', 'Pasta filled with burrata and basil in tomato sauce', '', 'Pasta ripiena di burrata e basilico in salsa di pomodoro'],
  ['Al forno', 'Agnolotti pistacchio e burrata', 'Paste umplute cu burrata, sos de roșii, busuioc și pesto de fistic', '330 g', '58', '', 'Pasta filled with burrata, tomato sauce, basil and pistachio pesto', '', 'Pasta ripiena di burrata, salsa di pomodoro, basilico e pesto di pistacchio'],
  ['Al forno', 'Cannelloni cu ricotta și spanac', 'Paste umplute cu ricotta și spanac', '450 g', '55', 'Cannelloni with ricotta and spinach', 'Pasta filled with ricotta and spinach', 'Cannelloni ricotta e spinaci', 'Pasta ripiena di ricotta e spinaci'],
  ['Al forno', 'Creveți A.O.P.', 'Creveți, usturoi, ulei de măsline, peperoncino și focaccia', '200 g', '54', 'Prawns A.O.P.', 'Prawns, garlic, olive oil, peperoncino and focaccia', 'Gamberi A.O.P.', 'Gamberi, aglio, olio d\'oliva, peperoncino e focaccia'],
  ['Al forno', 'Parmigiana de vinete', 'Sos de roșii, mozzarella, parmezan, vinete și condimente, focaccia', '350 g', '52', 'Aubergine parmigiana', 'Tomato sauce, mozzarella, parmesan, aubergine and seasoning, focaccia', 'Parmigiana di melanzane', 'Salsa di pomodoro, mozzarella, parmigiano, melanzane e spezie, focaccia'],
  ['Al forno', 'Arrosticini de oaie', 'Frigărui tradiționale din zona Abruzzo, focaccia', '220 g', '53', 'Mutton arrosticini', 'Traditional skewers from Abruzzo, focaccia', 'Arrosticini di pecora', 'Spiedini tradizionali abruzzesi, focaccia'],
  ['Al forno', 'Ossobuco de vită', 'Ossobuco în sos de hribi, Grana Padano, lapte, unt, smântână, făină de orez și focaccia', '400 g', '74', 'Beef ossobuco', 'Ossobuco in porcini sauce, Grana Padano, milk, butter, cream, rice flour and focaccia', 'Ossobuco di manzo', 'Ossobuco in salsa di porcini, Grana Padano, latte, burro, panna, farina di riso e focaccia'],
  ['Al forno', 'Cartofi la cuptor', 'Cartofi la cuptor cu rozmarin', '150 g', '18', 'Roast potatoes', 'Roast potatoes with rosemary', 'Patate al forno', 'Patate al forno al rosmarino'],
  ['Dolci', 'Cannolo sicilian', 'Umplut pe loc cu creme proaspete făcute de noi. Întrebați de gusturile zilei.', '100 g', '26', 'Sicilian cannolo', 'Filled on the spot with fresh creams we make ourselves. Ask about today\'s flavours.', 'Cannolo siciliano', 'Riempito al momento con creme fresche fatte da noi. Chiedete i gusti del giorno.'],
  ['Dolci', 'Mini cannoli, 12 bucăți, 4 arome', '', '', '100', 'Mini cannoli, 12 pieces, 4 flavours', '', 'Mini cannoli, 12 pezzi, 4 gusti', ''],
  ['Dolci', 'Mini cannoli, 20 bucăți, 5 arome', '', '', '140', 'Mini cannoli, 20 pieces, 5 flavours', '', 'Mini cannoli, 20 pezzi, 5 gusti', ''],
  ['Dolci', 'Tiramisù autentic', 'Rețetă preluată de Chef Andrea Di Russo de la bunica lui', '130 g', '28', 'Authentic tiramisù', 'Chef Andrea Di Russo\'s grandmother\'s recipe', 'Tiramisù autentico', 'La ricetta della nonna dello Chef Andrea Di Russo'],
  ['Dolci', 'Profiterol italian', 'Cu ciocolată gianduia și vanilie', '130 g', '25', 'Italian profiterole', 'With gianduia chocolate and vanilla', 'Profiterole', 'Con cioccolato gianduia e vaniglia'],
  ['Dolci', 'Babà napoletan', 'Desert din zona Napoli, însiropat în rom (clasic) sau cu cremă de fistic', '230 g', '32', 'Neapolitan babà', 'A dessert from Naples, soaked in rum (classic) or with pistachio cream', 'Babà napoletano', 'Dolce napoletano, bagnato al rum (classico) o con crema di pistacchio'],
  ['Dolci', 'Torta della nonna', 'Cu muguri de pin și cremă de vanilie', '100 g', '24', '', 'With pine nuts and vanilla cream', '', 'Con pinoli e crema alla vaniglia'],
  ['Dolci', 'Tartă cu lămâie', 'Cu cremă de lămâie', '100 g', '24', 'Lemon tart', 'With lemon cream', 'Crostata al limone', 'Con crema al limone'],
  ['Dolci', 'Millefoglie', 'Cu cremă de ricotta și cremă de vanilie', '200 g', '30', '', 'With ricotta cream and vanilla cream', '', 'Con crema di ricotta e crema alla vaniglia'],
  ['Dolci', 'Desertul zilei', 'Întrebați ce aromă avem azi', '130 g', '28', 'Dessert of the day', 'Ask what flavour we have today', 'Dolce del giorno', 'Chiedete il gusto di oggi'],
  ['Gelato', 'Sapori d’Italia', 'Întrebați ce arome avem azi', '135 g', '36', '', 'Ask what flavours we have today', '', 'Chiedete i gusti di oggi'],
  ['Gelato', 'Affogato al caffè', 'Espresso, înghețată', '110 g', '34', '', 'Espresso, ice cream', '', 'Espresso, gelato'],
  ['Espresso', 'Espresso', '', '30 ml', '12', '', '', '', ''],
  ['Espresso', 'Espresso doppio', '', '60 ml', '18', '', '', '', ''],
  ['Espresso', 'Espresso tonic', 'Espresso, apă tonică, gheață', '150 ml', '21', '', 'Espresso, tonic water, ice', '', 'Espresso, acqua tonica, ghiaccio'],
  ['Espresso', 'Cappuccino', 'Espresso, lapte', '140 ml', '18', '', 'Espresso, milk', '', 'Espresso, latte'],
  ['Espresso', 'Caffè macchiato', 'Espresso, lapte', '35 ml', '13', '', 'Espresso, milk', '', 'Espresso, latte'],
  ['Espresso', 'Caffè corretto cu digestiv', 'Espresso, grappa sau sambuca', '50 ml', '18', 'Caffè corretto with a digestif', 'Espresso, grappa or sambuca', 'Caffè corretto', 'Espresso, grappa o sambuca'],
  ['Espresso', 'Caffè latte', 'Espresso, lapte', '180 ml', '21', '', 'Espresso, milk', '', 'Espresso, latte'],
  ['Espresso', 'Caffè latte mandorla', 'Espresso doppio, lapte, sirop de migdale, gheață', '180 ml', '22', '', 'Double espresso, milk, almond syrup, ice', '', 'Espresso doppio, latte, sciroppo di mandorla, ghiaccio'],
  ['Espresso', 'Ceai', 'Întrebați ce arome avem', '200 ml', '17', 'Tea', 'Ask which flavours we have', 'Tè', 'Chiedete quali gusti abbiamo'],
  ['Bar fără alcool', 'Apă plată sau minerală italiană', '', '250 ml / 750 ml', '12 / 25', 'Italian still or sparkling water', '', 'Acqua naturale o frizzante italiana', ''],
  ['Bar fără alcool', 'San Pellegrino, apă tonică', '', '200 ml', '14', 'San Pellegrino tonic water', '', 'San Pellegrino, acqua tonica', ''],
  ['Bar fără alcool', 'Pepsi / Pepsi Max', '', '250 ml', '17', '', '', '', ''],
  ['Bar fără alcool', 'Cola siciliană', '', '270 ml', '18', 'Sicilian cola', '', 'Cola siciliana', ''],
  ['Bar fără alcool', 'Succo di frutta', 'Suc de fructe (produs ambalat). Întrebați ce arome avem.', '330 ml', '18', '', 'Fruit juice (packaged product). Ask which flavours we have.', '', 'Succo di frutta (prodotto confezionato). Chiedete quali gusti abbiamo.'],
  ['Bar fără alcool', 'Cocco e limone', 'Suc de cocos și lime', '270 ml', '18', '', 'Coconut and lime juice', '', 'Succo di cocco e lime'],
  ['Bar fără alcool', 'Limonadă clasică', 'Apă, suc de lămâie, sirop de zahăr, gheață', '350 ml', '23', 'Classic lemonade', 'Water, lemon juice, sugar syrup, ice', 'Limonata classica', 'Acqua, succo di limone, sciroppo di zucchero, ghiaccio'],
  ['Bar fără alcool', 'Limonadă fragola', 'Apă, suc de lămâie, sirop de fragola, gheață', '350 ml', '25', 'Strawberry lemonade', 'Water, lemon juice, strawberry syrup, ice', 'Limonata alla fragola', 'Acqua, succo di limone, sciroppo di fragola, ghiaccio'],
  ['Bar fără alcool', 'Limonadă siciliană', 'Apă, suc de lămâie, sirop de zahăr, Sanbitter, apă tonică, gheață', '350 ml', '25', 'Sicilian lemonade', 'Water, lemon juice, sugar syrup, Sanbitter, tonic water, ice', 'Limonata siciliana', 'Acqua, succo di limone, sciroppo di zucchero, Sanbitter, acqua tonica, ghiaccio'],
  ['Bar fără alcool', 'Limonadă milaneză', 'Apă, suc de lămâie, sirop de zahăr, sirop de migdale, Crodino, apă tonică, gheață', '350 ml', '25', 'Milanese lemonade', 'Water, lemon juice, sugar syrup, almond syrup, Crodino, tonic water, ice', 'Limonata milanese', 'Acqua, succo di limone, sciroppo di zucchero, sciroppo di mandorla, Crodino, acqua tonica, ghiaccio'],
  ['Cocktailuri fără alcool', 'Hugo Zero', 'Sirop de soc, prosecco 0, apă minerală, lime, gheață', '250 ml', '38', '', 'Elderflower syrup, prosecco 0, sparkling water, lime, ice', '', 'Sciroppo di sambuco, prosecco 0, acqua frizzante, lime, ghiaccio'],
  ['Cocktailuri fără alcool', 'Limoncello Spritz Zero', 'Limoncello 0, prosecco 0, apă minerală, felie de lămâie, gheață', '250 ml', '38', '', 'Limoncello 0, prosecco 0, sparkling water, lemon slice, ice', '', 'Limoncello 0, prosecco 0, acqua frizzante, fetta di limone, ghiaccio'],
  ['Cocktailuri fără alcool', 'Arancia Spritz Zero', 'Aperitiv 0, prosecco 0, apă minerală, felie de portocală, gheață', '250 ml', '38', '', 'Aperitif 0, prosecco 0, sparkling water, orange slice, ice', '', 'Aperitivo 0, prosecco 0, acqua frizzante, fetta d\'arancia, ghiaccio'],
  ['Aperitivo Cannoleria', 'Chinotto aperitiv', 'Cu portocale amare din Sicilia', '200 ml', '17', 'Chinotto aperitif', 'With bitter oranges from Sicily', 'Chinotto aperitivo', 'Con arance amare di Sicilia'],
  ['Aperitivo Cannoleria', 'Crodino aperitiv', 'Ierburi, rădăcini, cel mai popular aperitiv din Italia', '100 ml', '15', 'Crodino aperitif', 'Herbs and roots, Italy\'s most popular aperitif', 'Crodino aperitivo', 'Erbe e radici, l\'aperitivo più diffuso in Italia'],
  ['Aperitivo Cannoleria', 'Sanbitter aperitiv', 'Un bitter fără alcool', '100 ml', '15', 'Sanbitter aperitif', 'An alcohol-free bitter', 'Sanbitter aperitivo', 'Un bitter analcolico'],
  ['Prosecco & frizzante', 'Prosecco la pahar', '', '150 ml', '21', 'Prosecco by the glass', '', 'Prosecco al calice', ''],
  ['Prosecco & frizzante', 'Grande Vento', 'Extra dry', '200 ml', '25', '', 'Extra dry', '', 'Extra dry'],
  ['Prosecco & frizzante', 'Foss Marai D.O.C.G.', 'Brut', '750 ml', '180', '', 'Brut', '', 'Brut'],
  ['Prosecco & frizzante', 'Camul D.O.C.G.', 'Extra dry', '750 ml', '175', '', 'Extra dry', '', 'Extra dry'],
  ['Spritz & gin', 'Gin tonic clasic', 'Gin italian, apă tonică, lime, piper, rozmarin, gheață', '250 ml', '38', 'Classic gin and tonic', 'Italian gin, tonic water, lime, pepper, rosemary, ice', 'Gin tonic classico', 'Gin italiano, acqua tonica, lime, pepe, rosmarino, ghiaccio'],
  ['Spritz & gin', 'Fresco Gin', 'Gin italian, lichior de soc, apă tonică, busuioc, gheață', '250 ml', '38', '', 'Italian gin, elderflower liqueur, tonic water, basil, ice', '', 'Gin italiano, liquore di sambuco, acqua tonica, basilico, ghiaccio'],
  ['Spritz & gin', 'Blackcurrant Gin', 'Gin italian infuzat cu coacăze, apă tonică, mentă, gheață', '250 ml', '38', '', 'Italian gin infused with blackcurrant, tonic water, mint, ice', '', 'Gin italiano infuso al ribes, acqua tonica, menta, ghiaccio'],
  ['Spritz & gin', 'Clementine Gin', 'Gin italian infuzat cu clementine, apă tonică, felie de portocală, gheață', '250 ml', '38', '', 'Italian gin infused with clementine, tonic water, orange slice, ice', '', 'Gin italiano infuso alla clementina, acqua tonica, fetta d\'arancia, ghiaccio'],
  ['Spritz & gin', 'Frutti di Bosco Gin', 'Gin italian infuzat cu fructe de pădure, apă tonică, mentă, gheață', '250 ml', '38', '', 'Italian gin infused with forest berries, tonic water, mint, ice', '', 'Gin italiano infuso ai frutti di bosco, acqua tonica, menta, ghiaccio'],
  ['Spritz & gin', 'Vino Spritz', 'Vinul casei alb, lichior de piersică, suc de lămâie, apă minerală, felie de lămâie, gheață', '250 ml', '38', '', 'White house wine, peach liqueur, lemon juice, sparkling water, lemon slice, ice', '', 'Vino bianco della casa, liquore alla pesca, succo di limone, acqua frizzante, fetta di limone, ghiaccio'],
  ['Spritz & gin', 'Aperol Siciliano', 'Aperol, prosecco, suc de portocale roșii, felie de portocală, gheață', '250 ml', '38', '', 'Aperol, prosecco, blood orange juice, orange slice, ice', '', 'Aperol, prosecco, succo d\'arancia rossa, fetta d\'arancia, ghiaccio'],
  ['Spritz & gin', 'Dolce Negroni', 'Gin italian infuzat cu clementine, Campari, vermouth rosso, felie de portocală, gheață', '90 ml', '38', '', 'Italian gin infused with clementine, Campari, vermouth rosso, orange slice, ice', '', 'Gin italiano infuso alla clementina, Campari, vermouth rosso, fetta d\'arancia, ghiaccio'],
  ['Spritz & gin', 'Sarti Spritz', 'Sarti, prosecco, apă minerală, felie de lime, gheață', '250 ml', '38', '', 'Sarti, prosecco, sparkling water, lime slice, ice', '', 'Sarti, prosecco, acqua frizzante, fetta di lime, ghiaccio'],
  ['Spritz & gin', 'Aperol / Campari / Limoncello Spritz', 'Aperol, Campari sau Limoncello, prosecco, apă minerală, felie de portocală sau lămâie, gheață', '250 ml', '38', '', 'Aperol, Campari or Limoncello, prosecco, sparkling water, orange or lemon slice, ice', '', 'Aperol, Campari o Limoncello, prosecco, acqua frizzante, fetta d\'arancia o di limone, ghiaccio'],
  ['Spritz & gin', 'Negroni clasic / Sbagliato', 'Gin sau prosecco, Campari, vermouth rosso, felie de portocală, gheață', '90 ml', '38', 'Classic Negroni / Sbagliato', 'Gin or prosecco, Campari, vermouth rosso, orange slice, ice', 'Negroni classico / Sbagliato', 'Gin o prosecco, Campari, vermouth rosso, fetta d\'arancia, ghiaccio'],
  ['Spritz & gin', 'Hugo', 'Prosecco, sirop de soc, mentă, lime, apă minerală, gheață', '250 ml', '38', '', 'Prosecco, elderflower syrup, mint, lime, sparkling water, ice', '', 'Prosecco, sciroppo di sambuco, menta, lime, acqua frizzante, ghiaccio'],
  ['Vinul casei', 'Vin la pahar', 'Alb, roșu sau rosé: Chardonnay Trevenezie, Cabernet Sauvignon Veneto, Raboso', '150 ml', '22', 'Wine by the glass', 'White, red or rosé: Chardonnay Trevenezie, Cabernet Sauvignon Veneto, Raboso', 'Vino al calice', 'Bianco, rosso o rosato: Chardonnay Trevenezie, Cabernet Sauvignon Veneto, Raboso'],
  ['Vinul casei', 'Vin la carafă', 'Alb, roșu sau rosé', '500 ml', '43', 'Wine by the carafe', 'White, red or rosé', 'Vino in caraffa', 'Bianco, rosso o rosato'],
  ['Vin la sticlă', 'Cantina Frentana, „Una storia dal sapore antico”', 'Alb: Trebbiano d’Abruzzo sau Pecorino Abruzzo D.O.C. Roșu: Montepulciano d’Abruzzo. Rosé: Cerasuolo d’Abruzzo.', '750 ml', '125', '', 'White: Trebbiano d’Abruzzo or Pecorino Abruzzo D.O.C. Red: Montepulciano d’Abruzzo. Rosé: Cerasuolo d’Abruzzo.', '', 'Bianco: Trebbiano d’Abruzzo o Pecorino Abruzzo D.O.C. Rosso: Montepulciano d’Abruzzo. Rosato: Cerasuolo d’Abruzzo.'],
  ['Vin la sticlă', 'Morellino di Scansano D.O.C.G.', 'Roșu, Sangiovese Roggiano', '750 ml', '155', '', 'Red, Sangiovese Roggiano', '', 'Rosso, Sangiovese Roggiano'],
  ['Vin la sticlă', 'Mirata Fiano D.O.P.', 'Alb, Sannio', '750 ml', '140', '', 'White, Sannio', '', 'Bianco, Sannio'],
  ['Vin la sticlă', 'Cantine Leonardo da Vinci', 'Alb: Trebbiano Duomo di Faenza 1502. Roșu: Sangiovese Riserva Roca di Casena 1502. Rosé: Sangiovese Portocanale 1502.', '750 ml', '125', '', 'White: Trebbiano Duomo di Faenza 1502. Red: Sangiovese Riserva Roca di Casena 1502. Rosé: Sangiovese Portocanale 1502.', '', 'Bianco: Trebbiano Duomo di Faenza 1502. Rosso: Sangiovese Riserva Roca di Casena 1502. Rosato: Sangiovese Portocanale 1502.'],
  ['Bere', 'Messina, cristalli di sale', 'Bere siciliană cu cristale de sare', '500 ml', '25', '', 'Sicilian beer with salt crystals', '', 'Birra siciliana con cristalli di sale'],
  ['Bere', 'Ichnusa', 'Bere blondă nefiltrată din Sardinia', '500 ml', '25', '', 'Unfiltered lager from Sardinia', '', 'Birra bionda non filtrata della Sardegna'],
  ['Bere', 'Raffo Grezza', 'Bere blondă nefiltrată din Puglia', '450 ml', '25', '', 'Unfiltered lager from Puglia', '', 'Birra bionda non filtrata della Puglia'],
  ['Bere', 'Birra Moretti Draft', '', '400 ml', '18', '', '', '', ''],
  ['Bere', 'Peroni Nastro Azzurro', 'Cu sau fără alcool', '330 ml', '17', '', 'With or without alcohol', '', 'Con o senza alcol'],
  ['Bere', 'Bere cu ghimbir fără alcool', '', '270 ml', '16', 'Alcohol-free ginger beer', '', 'Ginger beer analcolica', ''],
  ['Digestive', 'Limoncello, Grappa, Sambuca, Amaro, Amaretto, Fernet, Brandy Vecchia Romagna', '', '50 ml', '20', '', '', '', ''],
  ['Digestive', 'Whiskey', '', '50 ml', '25', '', '', '', ''],
  ['Digestive', 'Vodka', '', '50 ml', '20', '', '', '', ''],
];
