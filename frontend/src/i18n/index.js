import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import reunivo from './reunivo.json';

// Every text the app shows lives in reunivo.json, grouped by area:
//   app (shared components, login, nav, chat) · owner (my tags, messages, lost) · finder (the scanned-QR page)
//   studio (admin Print Studio) · errors (one message per API error code, matching the backend's ErrorCode)
// Components:  const { t } = useTranslation();  t('owner.myTags.title')
// Plain modules: import i18n from '../i18n'; i18n.t(...)  (initialised synchronously, so it works at import time)
// Plurals: t('key', { count }) with key_one / key_other. Values: t('key', { name }) with {{name}} in the JSON.
// To add a language: add its JSON beside this one and list it under resources.
i18n.use(initReactI18next).init({
  resources: { en: { translation: reunivo } },
  lng: 'en',
  fallbackLng: 'en',
  initAsync: false, // ready before the first render, so t() never shows a raw key
  interpolation: { escapeValue: false }, // React already escapes
  returnNull: false,
});

export default i18n;
