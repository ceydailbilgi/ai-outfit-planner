import { lang } from './i18n';

// Google Play'in istediği herkese açık sayfalar (docs/ klasörü GitHub Pages ile yayınlanır).
const PAGES_BASE = process.env.EXPO_PUBLIC_PAGES_URL || 'https://ceydailbilgi.github.io/ai-outfit-planner';
const suffix = lang === 'tr' ? '' : '-en';

export const PRIVACY_POLICY_URL = `${PAGES_BASE}/privacy-policy${suffix}.html`;
export const DELETE_ACCOUNT_URL = `${PAGES_BASE}/delete-account${suffix}.html`;
