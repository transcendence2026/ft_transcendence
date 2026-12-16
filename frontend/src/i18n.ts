import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import en from "./locales/en.json";
import es from "./locales/es.json";

const storedLanguage = window.localStorage.getItem("tastesync-language");
const initialLanguage = storedLanguage === "es" ? "es" : "en";

export const i18nReady = i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    es: { translation: es },
  },
  lng: initialLanguage,
  fallbackLng: "en",
  interpolation: {
    escapeValue: false,
  },
});

i18n.on("languageChanged", (language) => {
  const supportedLanguage = language === "es" ? "es" : "en";
  window.localStorage.setItem("tastesync-language", supportedLanguage);
  document.documentElement.lang = supportedLanguage;
});

document.documentElement.lang = initialLanguage;

export default i18n;
