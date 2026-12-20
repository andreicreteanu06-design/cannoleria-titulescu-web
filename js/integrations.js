import { t } from './i18n.js';
import { clearCookiesByPrefix } from './consent.js';

// Modular third-party integration adapters (prepared, disabled by default).
// Nothing here downloads external scripts or opens external connections unless BOTH:
//   1. the service is explicitly enabled in config (enabled: true + valid ID), AND
//   2. the visitor has granted consent for its category.

function injectScriptOnce(id, src, attrs = {}) {
  if (document.getElementById(id)) return false;
  const s = document.createElement('script');
  s.id = id;
  s.async = true;
  s.src = src;
  for (const [k, v] of Object.entries(attrs)) s.setAttribute(k, v);
  document.head.append(s);
  return true;
}

// ---------------------------------------------------------------------------
// 1. Google Consent Mode v2 (Basic mode: default all denied; script loads only after consent)
// ---------------------------------------------------------------------------
export function initGoogleConsentModeV2(consent) {
  window.dataLayer = window.dataLayer || [];
  window.gtag = window.gtag || function gtag() { window.dataLayer.push(arguments); };

  const signalsFor = (state) => {
    const analytics = Boolean(state.preferences.analytics);
    const marketing = Boolean(state.preferences.marketing);
    return {
      analytics_storage: analytics ? 'granted' : 'denied',
      ad_storage: marketing ? 'granted' : 'denied',
      ad_user_data: marketing ? 'granted' : 'denied',
      ad_personalization: marketing ? 'granted' : 'denied',
    };
  };

  // Default state is strictly denied before any interaction.
  window.gtag('consent', 'default', {
    analytics_storage: 'denied',
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
    wait_for_update: 500,
  });

  const sync = (state) => {
    window.gtag('consent', 'update', signalsFor(state));
  };
  if (consent.getState().decided) sync(consent.getState());
  return consent.onChange(sync);
}

// ---------------------------------------------------------------------------
// 2. Google Analytics 4 (modular, Basic mode)
// ---------------------------------------------------------------------------
export function initGA4(consent, cfg = {}) {
  if (!cfg.enabled || !cfg.measurementId) return { active: false, stop() {} };
  let configured = false;

  const apply = (state) => {
    if (state.preferences.analytics) {
      if (!configured) {
        injectScriptOnce(
          'cannoleria-ga4-script',
          `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(cfg.measurementId)}`
        );
        window.gtag('js', new Date());
        window.gtag('config', cfg.measurementId, {
          anonymize_ip: true,
          allow_google_signals: false,
          allow_ad_personalization_signals: false,
        });
        configured = true;
      }
    } else {
      clearCookiesByPrefix(['_ga', '_gid', '_gat']);
    }
  };

  apply(consent.getState());
  const stop = consent.onChange(apply);
  return { active: true, stop };
}

// ---------------------------------------------------------------------------
// 3. Microsoft Clarity Consent API v2 + masking helper (NEVER uses deprecated v1 API)
// ---------------------------------------------------------------------------
export function applyClarityMasking(selectors = ['#rezervare', '[data-planner]', 'a[href*="wa.me"]']) {
  for (const sel of selectors) {
    for (const el of document.querySelectorAll(sel)) {
      el.setAttribute('data-clarity-mask', 'true');
    }
  }
}

export function initClarityConsentApiV2(consent) {
  window.clarity = window.clarity || function clarity() {
    (window.clarity.q = window.clarity.q || []).push(arguments);
  };

  const sync = (state) => {
    const analytics = Boolean(state.preferences.analytics);
    const marketing = Boolean(state.preferences.marketing);
    window.clarity('consentv2', {
      ad_Storage: marketing ? 'granted' : 'denied',
      analytics_Storage: analytics ? 'granted' : 'denied',
    });
    if (!analytics) clearCookiesByPrefix(['_clck', '_clsk']);
  };

  sync(consent.getState());
  return consent.onChange(sync);
}

export function initClarity(consent, cfg = {}) {
  if (!cfg.enabled || !cfg.projectId) return { active: false, stop() {} };
  applyClarityMasking(cfg.maskSelectors);
  let loaded = false;

  const apply = (state) => {
    if (state.preferences.analytics && !loaded) {
      injectScriptOnce(
        'cannoleria-clarity-script',
        `https://www.clarity.ms/tag/${encodeURIComponent(cfg.projectId)}`
      );
      loaded = true;
    }
  };

  apply(consent.getState());
  const stop = consent.onChange(apply);
  return { active: true, stop };
}

// ---------------------------------------------------------------------------
// 4. Meta Pixel (modular, strictly blocked prior to marketing consent; zero form PII)
// ---------------------------------------------------------------------------
export function initMetaPixel(consent, cfg = {}) {
  if (!cfg.enabled || !cfg.pixelId) return { active: false, stop() {} };
  let loaded = false;

  const apply = (state) => {
    if (state.preferences.marketing) {
      if (!loaded) {
        if (!window.fbq) {
          const n = function fbq() {
            n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments);
          };
          n.queue = [];
          n.loaded = true;
          n.version = '2.0';
          window.fbq = n;
          window._fbq = n;
        }
        injectScriptOnce('cannoleria-meta-pixel', 'https://connect.facebook.net/en_US/fbevents.js');
        window.fbq('consent', 'grant');
        window.fbq('init', cfg.pixelId); // No Advanced Matching / no reservation form data
        window.fbq('track', 'PageView');
        loaded = true;
      } else if (window.fbq) {
        window.fbq('consent', 'grant');
      }
    } else {
      if (window.fbq) window.fbq('consent', 'revoke');
      clearCookiesByPrefix(['_fbp', '_fbc']);
    }
  };

  apply(consent.getState());
  const stop = consent.onChange(apply);
  return { active: true, stop };
}

// ---------------------------------------------------------------------------
// 5. Google Maps click-to-load facade (blocks cookies AND IP transmission to Google until user acts)
// ---------------------------------------------------------------------------
export function initGoogleMapsFacade(container, consent, options = {}) {
  if (!container) return { active: false, stop() {} };
  const src = options.src || container.dataset.consentSrc;
  const title = options.title || container.dataset.mapTitle || t('Hartă: Cannoleria Titulescu');
  const externalUrl = options.externalUrl || container.dataset.mapExternalUrl || '';
  if (!src) return { active: false, stop() {} };

  let manuallyLoaded = false;

  function renderFacade() {
    container.innerHTML = '';
    const box = document.createElement('div');
    box.className = 'map-facade';
    box.dataset.mapFacade = '';
    const linkHtml = externalUrl
      ? `<a class="link-quiet" href="${externalUrl}" target="_blank" rel="noopener">${t('Deschide în Google Maps')}</a>`
      : '';
    box.innerHTML = `
      <p class="map-facade-title">${t('Hartă interactivă Google Maps')}</p>
      <p class="map-facade-text">${t('Pentru a proteja confidențialitatea ta, harta se încarcă doar la cerere. Încărcarea transmite date tehnice (inclusiv adresa IP) către Google.')}</p>
      <div class="map-facade-actions">
        <button type="button" class="btn btn-primary" data-map-load>${t('Încarcă harta')}</button>
        ${linkHtml}
      </div>`;
    box.querySelector('[data-map-load]').addEventListener('click', () => {
      manuallyLoaded = true;
      renderIframe();
    });
    container.append(box);
  }

  function renderIframe() {
    container.innerHTML = '';
    const iframe = document.createElement('iframe');
    iframe.title = title;
    iframe.src = src;
    iframe.loading = 'lazy';
    iframe.referrerPolicy = 'no-referrer-when-downgrade';
    iframe.setAttribute('data-map-iframe', '');
    container.append(iframe);
  }

  const sync = (state) => {
    if (state.preferences.preferences || manuallyLoaded) {
      if (!container.querySelector('iframe[data-map-iframe]')) renderIframe();
    } else {
      manuallyLoaded = false;
      renderFacade();
    }
  };

  sync(consent.getState());
  const stop = consent.onChange((state) => {
    if (!state.preferences.preferences) manuallyLoaded = false;
    sync(state);
  });
  return { active: true, stop, load: () => { manuallyLoaded = true; renderIframe(); } };
}

// ---------------------------------------------------------------------------
// Single orchestrator for all optional services
// ---------------------------------------------------------------------------
export function initIntegrations(consent, services = {}) {
  const cleanups = [];
  const register = (res) => { if (typeof res === 'function') cleanups.push(res); else if (res?.stop) cleanups.push(res.stop); };

  if (services.ga4?.enabled || services.metaPixel?.enabled) {
    register(initGoogleConsentModeV2(consent));
  }
  if (services.clarity?.enabled) {
    register(initClarityConsentApiV2(consent));
  }
  register(initGA4(consent, services.ga4));
  register(initClarity(consent, services.clarity));
  register(initMetaPixel(consent, services.metaPixel));

  if (services.maps?.enabled) {
    for (const el of document.querySelectorAll('[data-consent-map]')) {
      register(initGoogleMapsFacade(el, consent));
    }
  }

  return () => { for (const fn of cleanups) fn(); };
}
