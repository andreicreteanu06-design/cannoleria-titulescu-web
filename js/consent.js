import { t } from './i18n.js';

// Centralized consent management for Cannoleria Titulescu (Legea nr. 506/2004 art. 4(5) + GDPR).
// Prepared and modular: does NOT mount a banner automatically and does NOT enable any tracker on its own.

export const CONSENT_STORAGE_KEY = 'cannoleria_consent_v1';
export const CONSENT_VERSION = 1;
// How long a choice holds before the banner asks again (politica-de-confidentialitate.html, section 7, says 6 months).
export const CONSENT_MAX_AGE_DAYS = 182;
export const CONSENT_CATEGORIES = ['necessary', 'preferences', 'analytics', 'marketing'];

const DEFAULT_PREFS = Object.freeze({
  necessary: true,
  preferences: false,
  analytics: false,
  marketing: false,
});

function readStored() {
  try {
    const raw = localStorage.getItem(CONSENT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || parsed.version !== CONSENT_VERSION || typeof parsed.preferences !== 'object') return null;
    if (parsed.timestamp && Date.now() - Date.parse(parsed.timestamp) > CONSENT_MAX_AGE_DAYS * 864e5) return null;
    return {
      version: CONSENT_VERSION,
      decided: true,
      timestamp: parsed.timestamp || null,
      preferences: {
        necessary: true,
        preferences: Boolean(parsed.preferences.preferences),
        analytics: Boolean(parsed.preferences.analytics),
        marketing: Boolean(parsed.preferences.marketing),
      },
    };
  } catch {
    return null;
  }
}

function writeStored(record) {
  try {
    localStorage.setItem(CONSENT_STORAGE_KEY, JSON.stringify(record));
  } catch {
    // Private browsing or blocked storage: keep decision in memory for this session.
  }
}

function clearStored() {
  try {
    localStorage.removeItem(CONSENT_STORAGE_KEY);
  } catch {
    // Ignore storage access errors.
  }
}

export function clearCookiesByPrefix(prefixes) {
  if (typeof document === 'undefined' || !document.cookie) return;
  const host = location.hostname;
  const domains = ['', host, host.includes('.') ? `.${host}` : ''].filter(Boolean);
  const cookies = document.cookie.split(';').map((c) => c.trim().split('=')[0]).filter(Boolean);
  for (const name of cookies) {
    if (!prefixes.some((p) => name === p || name.startsWith(p))) continue;
    document.cookie = `${name}=; Max-Age=0; path=/; SameSite=Lax`;
    for (const d of domains) {
      document.cookie = `${name}=; Max-Age=0; path=/; domain=${d}; SameSite=Lax`;
    }
  }
}

export function createConsentManager(options = {}) {
  const listeners = new Set();
  const initial = readStored();
  let state = initial || {
    version: CONSENT_VERSION,
    decided: false,
    timestamp: null,
    preferences: { ...DEFAULT_PREFS },
  };
  let bannerEl = null;
  let dialogEl = null;

  const notify = () => {
    const snap = getState();
    for (const fn of listeners) {
      try { fn(snap); } catch (err) { console.error('[consent] listener error', err); }
    }
  };

  function getState() {
    return {
      version: state.version,
      decided: state.decided,
      timestamp: state.timestamp,
      preferences: { ...state.preferences },
    };
  }

  function hasConsent(category) {
    if (category === 'necessary') return true;
    return Boolean(state.preferences[category]);
  }

  function commit(nextPrefs, decided = true) {
    state = {
      version: CONSENT_VERSION,
      decided,
      timestamp: decided ? new Date().toISOString() : null,
      preferences: {
        necessary: true,
        preferences: Boolean(nextPrefs.preferences),
        analytics: Boolean(nextPrefs.analytics),
        marketing: Boolean(nextPrefs.marketing),
      },
    };
    if (decided) writeStored(state);
    else clearStored();
    syncUi();
    notify();
    return getState();
  }

  function acceptAll() {
    return commit({ preferences: true, analytics: true, marketing: true }, true);
  }

  function rejectAll() {
    return commit({ preferences: false, analytics: false, marketing: false }, true);
  }

  function save(prefs) {
    return commit(prefs, true);
  }

  function revoke() {
    return commit({ ...DEFAULT_PREFS }, false);
  }

  function onChange(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  function syncUi() {
    if (bannerEl) bannerEl.hidden = state.decided;
    if (dialogEl) {
      for (const cat of ['preferences', 'analytics', 'marketing']) {
        const input = dialogEl.querySelector(`input[data-consent-cat="${cat}"]`);
        if (input) input.checked = Boolean(state.preferences[cat]);
      }
    }
  }

  function buildBanner() {
    const el = document.createElement('section');
    el.className = 'consent-banner';
    el.setAttribute('role', 'region');
    el.setAttribute('aria-label', t('Preferințe de confidențialitate'));
    el.dataset.consentBanner = '';
    el.hidden = state.decided;
    el.innerHTML = `
      <div>
        <p class="consent-banner-title">${t('Preferințe privind cookies și serviciile externe')}</p>
        <p class="consent-banner-text">${t('Folosim stocare strict necesară pentru funcționarea site-ului și a limbii alese. Serviciile opționale (hărți externe, analiză, marketing) se activează doar cu acordul tău.')} <a href="${options.policyUrl || 'politica-de-cookies.html'}">${t('Politica de cookies')}</a></p>
      </div>
      <div class="consent-actions">
        <button type="button" class="btn consent-btn-equal" data-consent-accept>${t('Acceptă toate')}</button>
        <button type="button" class="btn consent-btn-equal" data-consent-reject>${t('Refuză toate')}</button>
        <button type="button" class="btn consent-btn-custom" data-consent-open>${t('Personalizează')}</button>
      </div>`;
    el.querySelector('[data-consent-accept]').addEventListener('click', () => acceptAll());
    el.querySelector('[data-consent-reject]').addEventListener('click', () => rejectAll());
    el.querySelector('[data-consent-open]').addEventListener('click', () => openPreferences());
    return el;
  }

  function buildDialog() {
    const d = document.createElement('dialog');
    d.className = 'consent-dialog';
    d.setAttribute('aria-labelledby', 'consent-dialog-title');
    d.dataset.consentDialog = '';
    const cats = [
      {
        id: 'necessary',
        name: t('Strict necesare'),
        desc: t('Necesare pentru funcționarea de bază a site-ului, salvarea limbii selectate și reținerea preferințelor tale de confidențialitate. Nu pot fi dezactivate.'),
        disabled: true,
        checked: true,
      },
      {
        id: 'preferences',
        name: t('Preferințe și conținut extern'),
        desc: t('Permite încărcarea conținutului extern încorporat, precum harta Google Maps. Fără acord, harta rămâne blocată până la o acțiune directă.'),
      },
      {
        id: 'analytics',
        name: t('Analytics'),
        desc: t('Permite servicii de analiză statistică (Google Analytics 4, Microsoft Clarity) numai dacă acestea sunt activate în configurația site-ului.'),
      },
      {
        id: 'marketing',
        name: t('Marketing'),
        desc: t('Permite instrumente de măsurare a campaniilor publicitare (Meta Pixel) numai dacă acestea sunt activate în configurația site-ului.'),
      },
    ];
    d.innerHTML = `
      <div class="consent-dialog-inner">
        <div class="consent-dialog-head">
          <h2 class="consent-dialog-title" id="consent-dialog-title">${t('Preferințe cookies')}</h2>
          <button type="button" class="consent-dialog-close" data-consent-close aria-label="${t('Închide')}">
            <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>
          </button>
        </div>
        <p class="consent-dialog-intro">${t('Alege ce categorii de servicii opționale permiți. Îți poți modifica sau retrage acordul oricând din linkul Preferințe cookies.')} <a href="${options.policyUrl || 'politica-de-cookies.html'}">${t('Vezi Politica de cookies')}</a></p>
        <div class="consent-cats">
          ${cats.map((c) => `
            <div class="consent-cat">
              <span class="consent-cat-name">${c.name}</span>
              <label class="consent-toggle">
                <input type="checkbox" data-consent-cat="${c.id}"${c.disabled ? ' checked disabled' : ''}${state.preferences[c.id] ? ' checked' : ''}>
                <span>${c.disabled ? t('Mereu activ') : t('Permite')}</span>
              </label>
              <p class="consent-cat-desc">${c.desc}</p>
            </div>`).join('')}
        </div>
        <div class="consent-dialog-foot">
          <button type="button" class="btn consent-btn-custom" data-consent-reject>${t('Refuză toate')}</button>
          <button type="button" class="btn consent-btn-equal" data-consent-save>${t('Salvează preferințele')}</button>
          <button type="button" class="btn consent-btn-equal" data-consent-accept>${t('Acceptă toate')}</button>
        </div>
      </div>`;
    d.querySelector('[data-consent-close]').addEventListener('click', () => d.close());
    d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
    d.querySelector('[data-consent-reject]').addEventListener('click', () => { rejectAll(); d.close(); });
    d.querySelector('[data-consent-accept]').addEventListener('click', () => { acceptAll(); d.close(); });
    d.querySelector('[data-consent-save]').addEventListener('click', () => {
      save({
        preferences: d.querySelector('[data-consent-cat="preferences"]').checked,
        analytics: d.querySelector('[data-consent-cat="analytics"]').checked,
        marketing: d.querySelector('[data-consent-cat="marketing"]').checked,
      });
      d.close();
    });
    return d;
  }

  function ensureDialog() {
    if (!dialogEl) {
      dialogEl = buildDialog();
      document.body.append(dialogEl);
    }
    syncUi();
    return dialogEl;
  }

  function mount({ showBanner = false } = {}) {
    if (showBanner && !bannerEl) {
      bannerEl = buildBanner();
      document.body.append(bannerEl);
    }
    ensureDialog();
    for (const btn of document.querySelectorAll('[data-open-consent]')) {
      btn.addEventListener('click', () => openPreferences());
    }
    syncUi();
  }

  function openPreferences() {
    const d = ensureDialog();
    if (!d.open) d.showModal();
  }

  function destroy() {
    bannerEl?.remove();
    dialogEl?.remove();
    bannerEl = null;
    dialogEl = null;
    listeners.clear();
  }

  return {
    getState,
    hasConsent,
    acceptAll,
    rejectAll,
    save,
    revoke,
    onChange,
    mount,
    openPreferences,
    destroy,
  };
}

export const consentManager = createConsentManager();
