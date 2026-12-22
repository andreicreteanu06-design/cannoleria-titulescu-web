// "Cât costă o pinsa?" on the home page: the answer takes its numbers from the menu, so it changes with it.
// Used by js/main.js in the browser and by scripts/build.mjs for the page search engines read.
export const PRICE_ANSWER = 'Pinsa romana costă între {a} și {b} de lei, pinsa gourmet și cea cu fructe de mare între {c} și {d} de lei. Toate prețurile sunt în meniu.';

// null when one of the sections is gone: the answer then keeps the numbers it was built with.
export function pinsaPrices(menu) {
  const of = (...titles) => menu.chapters.flatMap((c) => c.sections).filter((s) => titles.includes(s.key ?? s.title)).flatMap((s) => s.items.map((i) => Number(i.price))).filter(Boolean);
  const [roma, rest] = [of('Pinsa romana'), of('Pinsa gourmet', 'Pinsa cu fructe de mare')];
  return roma.length && rest.length ? { a: Math.min(...roma), b: Math.max(...roma), c: Math.min(...rest), d: Math.max(...rest) } : null;
}
