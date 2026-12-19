import { t } from './i18n.js';

// Where media lives. Empty = served from this site. Later: the Cloudflare R2 public URL, e.g. 'https://media.example.com/'.
export const ASSET_BASE = '';
export const assetUrl = (path) => ASSET_BASE + path;

// The menu's data source. Today a local file; later a published Google Sheet, then Supabase, in the same JSON shape.
export const MENU_URL = 'data/menu.json';

// Reservations go to the restaurant's WhatsApp (same number as the phone line). Nothing here confirms a booking.
const WHATSAPP_NUMBER = '40773957224';
const WHATSAPP_TEXT = 'Bună ziua, aș dori să rezerv o masă la Cannoleria Titulescu.';
export const waUrl = (text) => `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`;
// A function, not a constant: the words are only known once the language has loaded.
export const whatsappUrl = () => waUrl(t(WHATSAPP_TEXT));
