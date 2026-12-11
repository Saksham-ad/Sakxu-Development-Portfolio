import { COLLECTIONS } from '../config/constants.js';

export async function getTranslationsForLocale(db, locale = 'en') {
  const doc = await db.collection(COLLECTIONS.TRANSLATIONS).findOne({ locale });
  if (doc) return doc.strings || {};
  const fallback = await db.collection(COLLECTIONS.TRANSLATIONS).findOne({ isDefault: true });
  return fallback?.strings || {};
}

export function t(strings, key, fallback = '') {
  return strings?.[key] || fallback || key;
}
