import { test, expect } from '@playwright/test';

const only = (name) => ({}, info) => test.skip(info.project.name !== name, `${name} only`);

// The site assistant answers only from what the page and the menu already say. No AI, nothing sent anywhere.
async function ask(page, q) {
  const box = page.locator('[data-assist]');
  const answers = box.locator('.assist-a');
  const before = await answers.count();
  await box.getByLabel('Întrebarea ta').fill(q);
  await box.getByRole('button', { name: 'Întreabă' }).click();
  await expect(answers).toHaveCount(before + 1);
  return answers.last();
}

test.describe('site assistant', () => {
  test.beforeEach(only('desktop'));

  test('opens from the corner, answers the usual questions and closes with Escape', async ({ page }) => {
    const outside = [];
    page.on('request', (r) => { if (!r.url().startsWith('http://localhost:4173')) outside.push(r.url()); });
    await page.goto('/meniu');
    const toggle = page.getByRole('button', { name: 'Asistentul Cannoleria' });
    await toggle.click();
    const box = page.locator('[data-assist]');
    await expect(box).toBeVisible();
    await expect(box.getByLabel('Întrebarea ta')).toBeFocused();

    await box.getByRole('button', { name: 'Care e programul?' }).click();
    await expect(box.locator('.assist-a').last()).toContainText('10:30');

    expect(await (await ask(page, 'cât costă crudo?')).textContent()).toMatch(/Crudo.*62 lei/s);
    await expect(await ask(page, 'aveți ceva cu trufe')).toContainText('Trufe');

    const reserve = await ask(page, 'vreau să rezerv o masă sâmbătă');
    await expect(reserve.getByRole('link', { name: 'Alege ziua și ora' })).toHaveAttribute('href', './#rezervare');
    await expect(reserve).not.toContainText(/confirmat/i);

    await expect((await ask(page, 'unde sunteți?')).getByRole('link', { name: 'Indicații în Google Maps' })).toHaveAttribute('href', /google\.com\/maps\/dir\//);

    const unknown = await ask(page, 'xyzzy plugh');
    await expect(unknown.getByRole('link', { name: '0773 957 224' })).toHaveAttribute('href', 'tel:+40773957224');

    await page.keyboard.press('Escape');
    await expect(box).toBeHidden();
    await expect(toggle).toBeFocused();
    expect(outside).toEqual([]);
  });

  test('says what it does before anyone opens it, then greets', async ({ page }) => {
    await page.goto('/meniu');
    const toggle = page.getByRole('button', { name: 'Asistentul Cannoleria' });
    await expect(toggle).toHaveAccessibleName('Asistentul Cannoleria'); // the hint says what it helps with, the button only names it
    await expect(toggle.locator('img.assist-avatar')).toHaveAttribute('src', /asistent-avatar/);
    await expect.poll(() => toggle.locator('img.assist-avatar').evaluate((i) => i.complete && i.naturalWidth > 0)).toBe(true);
    const hint = page.locator('[data-assist-hint]');
    await expect(hint).toBeVisible({ timeout: 9000 });
    await expect(hint).toContainText('meniu');
    await hint.getByRole('button', { name: /meniu/ }).click();
    const box = page.locator('[data-assist]');
    await expect(box).toBeVisible();
    await expect(hint).toBeHidden();
    await expect(box.locator('.assist-hello')).toContainText('deschiși');
    await expect(box.locator('.assist-hello')).not.toContainText('alergeni'); // the menu lists allergen groups, not allergens per dish
    await expect(box).not.toContainText('pe WhatsApp');
    await expect(box.getByRole('button', { name: 'Care e programul?' })).toBeVisible(); // the hello leaves the suggestions in place
    await page.reload();
    await page.waitForTimeout(7000);
    await expect(hint).toBeHidden(); // once a visit
  });

  test('the hint closes on its own button and stays closed', async ({ page }) => {
    await page.goto('/povestea');
    const hint = page.locator('[data-assist-hint]');
    await expect(hint).toBeVisible({ timeout: 9000 });
    await hint.getByRole('button', { name: 'Închide' }).click();
    await expect(hint).toBeHidden();
    await expect(page.locator('[data-assist]')).toBeHidden();
  });

  test('answers in the language the visitor chose', async ({ page }) => {
    await page.goto('/?lang=en');
    await page.waitForSelector('.pin-spacer');
    await page.evaluate(() => { const e = document.querySelector('#hero').closest('.pin-spacer'); window.scrollTo(0, e.offsetTop + e.offsetHeight); }); // past the film, where the button shows
    await page.getByRole('button', { name: 'The Cannoleria assistant' }).click();
    const box = page.locator('[data-assist]');
    await box.getByLabel('Your question').fill('what are your opening hours?');
    await box.getByRole('button', { name: 'Ask', exact: true }).click();
    await expect(box.locator('.assist-a').last()).toContainText('10:30');
    await expect(box.locator('.assist-a').last()).toContainText(/Monday/);
  });
});

test.describe('site assistant on a phone', () => {
  test.beforeEach(only('mobile'));

  test('a long answer stays inside the window, nothing on top of it', async ({ page }) => {
    await page.goto('/contact');
    await page.locator('.assist-toggle').click();
    await page.locator('#assist-q').fill('ceva fără carne');
    await page.locator('.assist-send').click();
    const box = page.locator('[data-assist]');
    await expect(box.locator('.assist-log .assist-a')).toHaveCount(1);
    const at = (sel) => box.locator(sel).evaluate((e) => { const r = e.getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top, bottom: r.bottom }; });
    const win = await box.evaluate((e) => { const r = e.getBoundingClientRect(); const c = getComputedStyle(e); return { left: r.left + parseFloat(c.paddingLeft), right: r.right - parseFloat(c.paddingRight) }; });
    for (const sel of ['.assist-form', '.assist-log', '.assist-send']) {
      const r = await at(sel);
      expect(r.left, sel).toBeGreaterThanOrEqual(win.left - 1);
      expect(r.right, sel).toBeLessThanOrEqual(win.right + 1);
    }
    const log = await at('.assist-log');
    const note = await at('.assist-note');
    expect(note.bottom).toBeLessThanOrEqual(log.top);
    expect(await box.locator('.assist-hello').evaluate((e, top) => !e.offsetParent || (e.firstElementChild.getBoundingClientRect().bottom <= top), log.top), 'the greeting is not under the answers').toBe(true);
    expect(await box.locator('.assist-log').evaluate((l) => Math.abs(l.querySelector('.assist-q').getBoundingClientRect().top - l.getBoundingClientRect().top)), 'the answer is read from its question').toBeLessThan(4);
  });

  test('stays clear of the reserve and call bar', async ({ page }) => {
    await page.goto('/meniu');
    await page.locator('#meniu').scrollIntoViewIfNeeded();
    const bar = page.locator('[data-action-bar]');
    await expect(bar).toBeVisible();
    const a = await page.getByRole('button', { name: 'Asistentul Cannoleria' }).boundingBox();
    const b = await bar.boundingBox();
    expect(a.y + a.height).toBeLessThanOrEqual(b.y);
    expect(a.height).toBeGreaterThanOrEqual(44);
  });
});

test('on the home page it waits until the film has played through', async ({ page }, info) => {
  await page.goto('/');
  const toggle = page.getByRole('button', { name: 'Asistentul Cannoleria' });
  if (info.project.name === 'reduced-motion') return expect(toggle).toBeVisible(); // the still hero has no film to wait for
  await expect(toggle).toBeHidden();
  await page.waitForTimeout(5500); // the hint's usual delay passes: it waits too
  await expect(page.locator('[data-assist-hint]')).toBeHidden();
  const end = await page.evaluate(() => { const e = document.querySelector('#hero').closest('.pin-spacer') ?? document.querySelector('#hero'); return e.offsetTop + e.offsetHeight - innerHeight; });
  await page.evaluate((y) => window.scrollTo(0, y - 200), end);
  await expect(toggle).toBeHidden();
  await page.evaluate((y) => window.scrollTo(0, y + 20), end);
  await expect(toggle).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect(toggle).toBeHidden(); // back over the film, it steps aside again
});

// What a guest really asks, with what the answer must say and must never say. The clock is fixed three days before the Christmas closing.
const CASES = {
  ro: [
    // hours
    ['Care e programul?', /10:30 și 22:00.*12:30 și 22:00/s],
    ['sunteți deschiși acum?', /^Deschis acum, până la 22:00/],
    ['sunteti deschisi duminica?', /Duminică, 27 decembrie: deschis între 12:30 și 22:00/],
    ['aveți deschis de Crăciun?', /închiși vineri, 25 decembrie și sâmbătă, 26 decembrie/, /25 decembrie: deschis/],
    ['deschis pe 25 decembrie?', /închiși vineri, 25 decembrie/, /25 decembrie: deschis/],
    ['sunteti deschisi de revelion?', /Joi, 31 decembrie.*sună-ne/s],
    ['pana la ce ora e bucataria deschisa?', /22:00.*ultima comandă/s],
    ['aveti deschis de Paste?', /Paște/, /Ravioli/],
    // reservations
    ['vreau o masa pentru 4 persoane sambata', /închiși.*26 decembrie/s, /calendarul de mai sus/],
    ['pot sa rezerv pentru diseara?', /confirmarea îți vine pe email.*21:00/s, /mai sus/],
    ['avem o aniversare, suntem 15', /câți sunteți și ziua/, /Desertul zilei/],
    ['cum anulez rezervarea?', /răspunde la emailul de confirmare/],
    ['faceti tavolata?', /câți sunteți și ziua/],
    ['când e seara de carbonara?', /pagina Evenimente/],
    ['ce evenimente aveți?', /pagina Evenimente/],
    // diets and allergies: never a dish that breaks the rule
    ['Aveți preparate vegane sau de post?', /Marinara.*Vegan/s, /mozzarella/i],
    ['aveti ceva fara carne?', /Margherita.*Cannelloni/s, /Lasagna|Crudo|Diavola|Napoli|Creveți|Tonno/],
    ['ceva vegetarian?', /Ortolana/, /Lasagna|Crudo|Speck|Tonno/],
    ['fara porc?', /Margherita/, /Porchetta|Lasagna|Diavola|Mortadella/],
    ['ceva fara lactoza', /Marinara.*alergie/s, /Margherita|Diavola|Crudo/],
    ['aveti ceva fara gluten?', /niciun preparat.*fără gluten/s, /ultima pagină/],
    ['sunt alergic la nuci', /Mortadella pistacchio e burrata.*Spune-ne ce nu poți mânca/s],
    ['aveti lactoza in diavola?', /Diavola are lactate în ingrediente/],
    ['margherita are carne?', /Margherita nu are carne/],
    ['diavola e picanta?', /Diavola are ceva picant/],
    ['ce pinsa nu e picanta?', /Margherita/, /Diavola/],
    ['pinsa fara ciuperci', /Margherita/, /Boscaiola|Cotto și funghi/],
    ['unde gasesc alergenii?', /ultima pagină a meniului/, /Nicolae Titulescu 92/],
    // dishes and prices
    ['cat costa tiramisu?', /Tiramisù autentic, 28 lei/, /Pinsa romana/],
    ['cât costă crudo?', /^Crudo, 62 lei, 490 g/],
    ['cat costa margerita?', /Margherita, 48 lei/],
    ['cat costa cannoli?', /Cannolo sicilian, 26 lei.*100 lei.*140 lei/s, /Pinsa romana/],
    ['cat costa o pinsa?', /Pinsa romana: 48–62 lei/],
    ['cate grame are diavola?', /450 g/],
    ['care e cea mai ieftina pinsa?', /48 lei.*Margherita.*Marinara/s],
    ['ce mancare aveti sub 40 de lei?', /Panino Picante \(37 lei\)/, /Margherita/],
    ['ce pinsa imi recomanzi?', /Trufe, cotto, 64 lei/],
    ['ce e mai popular?', /Trufe, cotto/, /Crodino/],
    ['ce deserturi aveti?', /Tiramisù autentic.*Millefoglie/s],
    ['ce vinuri aveti?', /Vin la pahar.*Morellino/s, /Limoncello/],
    ['ce vin rosu aveti?', /Morellino/, /Mirata Fiano/],
    ['aveti cafea?', /Cappuccino/],
    ['aveti bere?', /Birra Moretti Draft.*Peroni/s],
    ['ce salate aveti?', /Salată Tricolore/],
    ['aveti apa?', /Apă plată/],
    ['aveti paste?', /Ravioli.*Cannelloni/s],
    ['ce aveti fara alcool?', /Hugo Zero/, /Negroni/],
    ['cat de mare e o pinsa?', /320.*500 g/s, /Chinotto/],
    ['ce e pinsa?', /ruda romană a pizzei/],
    ['aveti pizza?', /Pizza nu e în meniu/],
    ['aveti sushi?', /„sushi”/],
    // what the site does not say is said plainly
    ['aveți parcare?', /nu scrie nimic despre parcare/],
    ['acceptati tichete de masa?', /nu scrie nimic despre tichete de masă/, /calendar/],
    ['se poate plati cu cardul?', /nu scrie nimic despre plata cu cardul/],
    ['livrati la domiciliu?', /nu scrie nimic despre livrare/],
    ['aveti meniu pentru copii?', /Vin cu copii/],
    ['aveti meniul zilei la pranz?', /meniu al zilei.*10:30/s],
    // the house
    ['ce premii ati luat?', /RADAR de Media.*2023.*2024/s, /Tiramisù/],
    ['numar de telefon pentru rezervari', /0773 957 224/],
    ['care e emailul?', /titulescu@cannoleria\.ro/],
    ['cum ajung cu metroul?', /Nicolae Titulescu 92.*Google Maps/s],
    // found by asking things the rules were not written for
    ['aveti pinsa cu creveti?', /Trufe, creveți și burrata.*zucchine/s, /A\.O\.P/],
    ['aveti locuri maine la pranz?', /Miercuri, 23 decembrie.*10:30/s, /meniu al zilei/],
    ['lucrati sambata?', /închiși.*26 decembrie.*12:30 și 22:00/s],
    ['aveti pinsa cu ananas?', /„ananas”/],
    ['cat dureaza sa vina mancarea?', /Nu găsesc răspunsul/],
    ['tiramisu are alcool?', /nu scrie toate ingredientele la Tiramisù autentic/, /Peroni/],
    ['ce contine tiramisu?', /nu scrie toate ingredientele la Tiramisù autentic/],
    ['ce beri aveti la draft?', /^Birra Moretti Draft, 18 lei/, /Ichnusa/],
    ['ceva cu carne de vita', /Lasagna.*Ravioli.*Ossobuco/s],
    ['panino fara carne', /Vegan, 37 lei/, /Margherita/],
    ['aveti un desert fara lactoza?', /nu scrie toate ingredientele/, /Tonno/],
    ['de unde aduceti ingredientele?', /100% italiene/],
    ['quattro formaggi', /^4 Formaggi, 58 lei/, /Margherita/],
    ['unde gasesc meniul?', /Pinsa: 48–64 lei/, /„unde”/],
    ['pinsa fara branza', /Marinara/, /Margherita|Diavola/],
    ['pinsa fara peste', /Margherita/, /Napoli|Tonno|Trufe, creveți/],
    ['vreau ceva cu peste, fara creveti', /Napoli.*Tonno/s, /Margherita|Trufe, creveți/],
    ['lasagna are porc?', /Lasagna alla bolognese are carne de porc/],
    ['desert vegan', /nu scrie toate ingredientele/, /Marinara/],
    ['aveti espresso decofeinizat?', /Nu găsesc „decofeinizat” în meniu.*Espresso, 12 lei/s],
    ['aveti ceva cu branza?', /4 Formaggi/, /Marinara/],
    ['cum va contactez?', /0773 957 224/],
    ['aveti meniu in engleza?', /colțul din dreapta sus/],
    ['salut', /Ciao/],
    ['multumesc', /drag/],
  ],
  en: [
    ['are you open on Sunday?', /Sunday 27 December.*12:30.*22:00/s],
    ['are you open on Christmas?', /closed.*25 December.*26 December/s],
    ['do you have vegan options?', /Marinara.*Vegan/s],
    ['anything gluten free?', /gluten/],
    ['how much is a pinsa?', /48–62 lei/],
    ['what desserts do you have?', /tiramisù.*Millefoglie/s],
    ['do you have beer?', /Birra Moretti Draft/],
    ['what do you recommend?', /64 lei/],
    ['something without meat', /Margherita/, /Lasagna|Crudo|Diavola/],
    ['do you have parking?', /parking/],
    ['pinsa without cheese', /Marinara/, /Margherita|Ravioli/],
    ['I want to book a table for two', /confirmation comes by email/],
    ['where are you?', /Nicolae Titulescu 92/],
    ["what's the address?", /Nicolae Titulescu 92/],
    ['is the diavola spicy?', /Diavola: the ingredients include something spicy/, /allergy/],
    ['thanks', /Titulescu/],
  ],
  it: [
    ['siete aperti adesso?', /22:00/],
    ['quali dolci avete?', /Tiramisù.*Millefoglie/s, /Tè/],
    ['senza glutine?', /glutine/, /Peroni/],
    ['cosa mi consigliate?', /64 lei/],
    ['quanto costa una pinsa?', /48–62 lei/],
    ['quanto pesa una pinsa?', /320.*500 g/],
    ['pinsa senza formaggio', /Marinara/, /Margherita/],
    ['avete il parcheggio?', /parcheggio/],
    ['vorrei prenotare un tavolo', /email/],
  ],
};

test.describe('the assistant answers what was asked', () => {
  test.beforeEach(only('desktop'));
  for (const [lang, cases] of Object.entries(CASES)) {
    test(`${lang}: ${cases.length} questions a guest asks`, async ({ page }) => {
      await page.clock.setFixedTime(new Date('2026-12-22T12:00:00+02:00'));
      await page.goto(`/contact?lang=${lang}`);
      await page.locator('.assist-toggle').click();
      for (const [q, says, never] of cases) {
        const answers = page.locator('[data-assist] .assist-log .assist-a');
        const n = await answers.count();
        await page.locator('#assist-q').fill(q);
        await page.locator('.assist-send').click();
        await expect(answers).toHaveCount(n + 1);
        const text = await answers.last().evaluate((a) => [...a.querySelectorAll('p:not(.assist-acts)')].map((p) => p.textContent).join('\n'));
        expect.soft(text, q).toMatch(says);
        if (never) expect.soft(text, q).not.toMatch(never);
        if (lang !== 'ro') expect.soft(text, q).not.toMatch(/[ăîșțĂÎȘȚ](?![^\n]*Titulescu)/); // the street keeps its Romanian name
      }
      expect(await page.evaluate(() => [...window.__i18nMissing])).toEqual([]);
    });
  }

  test('an answer about the menu leads to that chapter, from any page', async ({ page }) => {
    const askNow = async (q) => { await page.locator('#assist-q').fill(q); await page.locator('.assist-send').click(); };
    await page.goto('/contact');
    await page.locator('.assist-toggle').click();
    await askNow('ce deserturi aveti?');
    await page.locator('.assist-log').getByRole('link', { name: 'Deschide meniul' }).click();
    await expect(page).toHaveURL(/\/meniu/);
    await page.locator('.assist-toggle').click();
    await askNow('ce deserturi aveti?');
    await page.locator('.assist-log').getByRole('link', { name: 'Deschide meniul' }).click();
    await expect(page.locator('[data-assist]')).toBeHidden();
    await expect(page.locator('.book').getByText('Tiramisù autentic')).toBeVisible();
  });

  test('a question the site cannot answer goes into the WhatsApp message', async ({ page }) => {
    await page.goto('/contact');
    await page.locator('.assist-toggle').click();
    await page.locator('#assist-q').fill('aveți parcare?');
    await page.locator('.assist-send').click();
    await expect(page.locator('.assist-log .btn-whatsapp')).toHaveAttribute('href', new RegExp(encodeURIComponent('aveți parcare?').replace(/[?]/g, '\\?')));
  });
});
