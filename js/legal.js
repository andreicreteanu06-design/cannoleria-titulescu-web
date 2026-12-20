import { initLanguage, lang } from './i18n.js';
import { initNav } from './nav.js';
import { consentManager } from './consent.js';

await initLanguage();
initNav();

// In EN or IT, show the translation kept in the page's <template>; the note says the Romanian text is the binding one.
const langNote = document.querySelector('[data-lang-note]');
if (langNote) langNote.hidden = lang === 'ro';
const doc = document.querySelector('.legal-doc');
const translation = document.querySelector(`template[data-legal-lang="${lang}"]`);
if (doc && translation) {
  doc.replaceChildren(translation.content.cloneNode(true));
  doc.lang = lang;
}

// Mount preferences dialog only (banner stays off until tracking/maps gating is approved).
consentManager.mount({ showBanner: false });

// Expose manager on legal pages so the visitor can test/adjust saved preferences directly.
window.__consentManager = consentManager;
