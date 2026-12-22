import { EMAIL } from './config.js';
import { t, lang } from './i18n.js';

// The small form on the contact page: posted to the same Apps Script as the bookings, which keeps it on its own tab
// and mails it to the restaurant. Nothing leaves the page until the message, name and email are there.

export function initContactForm() {
  const form = document.querySelector('[data-contact-form]');
  const error = form.querySelector('[data-error]');
  const send = form.querySelector('.contact-send');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const v = (n) => (form.elements[n]?.value || '').trim();
    let first = null;
    for (const [id, bad] of [['cf-message', !v('message')], ['cf-name', v('name').length < 2], ['cf-email', !EMAIL.test(v('email'))]]) {
      const input = form.querySelector(`#${id}`);
      input.setAttribute('aria-invalid', String(bad));
      form.querySelector(`#${id}-err`).hidden = !bad;
      if (bad && !first) first = input;
    }
    if (first) return first.focus();
    const url = form.dataset.bookingUrl;
    error.textContent = '';
    if (!url) { error.textContent = t('Formularul nu e încă activ. Scrie-ne pe WhatsApp sau sună la {phone}.', { phone: '0773 957 224' }); return; }
    send.disabled = true;
    send.textContent = t('Se trimite…');
    try {
      const res = await fetch(url, { method: 'POST', body: JSON.stringify({
        kind: 'message', topic: v('topic'), message: v('message'), name: v('name'), email: v('email'), source: v('source'), lang, website: v('website'),
      }) });
      if (!(await res.json()).ok) throw new Error('refused');
      const done = document.createElement('p');
      done.className = 'contact-done';
      done.setAttribute('role', 'status');
      done.textContent = t('Mesajul a ajuns la noi. Îți răspundem pe email, la {email}.', { email: v('email') });
      form.replaceChildren(form.querySelector('.footer-label'), done);
    } catch {
      error.textContent = t('Nu am putut trimite mesajul. Încearcă din nou sau scrie-ne pe WhatsApp.');
      send.disabled = false;
      send.textContent = t('Trimite mesajul');
    }
  });
}
