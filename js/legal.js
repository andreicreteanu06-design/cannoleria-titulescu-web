import { initLanguage, lang } from './i18n.js';
import { initNav } from './nav.js';
import { consentManager } from './consent.js';

await initLanguage();
initNav();

// Reveal the translated binding-language note when the visitor switches to EN or IT.
const langNote = document.querySelector('[data-lang-note]');
if (langNote) langNote.hidden = lang === 'ro';

// Mount preferences dialog only (banner stays off until tracking/maps gating is approved).
consentManager.mount({ showBanner: false });

// Expose manager on legal pages so the visitor can test/adjust saved preferences directly.
window.__consentManager = consentManager;
