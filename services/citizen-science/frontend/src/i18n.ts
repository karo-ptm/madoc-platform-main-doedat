import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import nl from './translations/nl/citizen-science.json';
import en from './translations/en/citizen-science.json';
import fr from './translations/fr/citizen-science.json';
import de from './translations/de/citizen-science.json';

void i18n.use(initReactI18next).init({
  lng: 'nl',
  fallbackLng: 'en',
  resources: {
    nl: { 'citizen-science': nl },
    en: { 'citizen-science': en },
    fr: { 'citizen-science': fr },
    de: { 'citizen-science': de },
  },
  interpolation: { escapeValue: false },
});

export default i18n;
