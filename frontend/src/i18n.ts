import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import axios from "axios";
import en from "./locales/en.json";
import es from "./locales/es.json";
import fr from "./locales/fr.json";

const storedLanguage = window.localStorage.getItem("tastesync-language");
const initialLanguage =
  storedLanguage === "es" || storedLanguage === "fr" ? storedLanguage : "en";

function persistLanguage(language: string) {
  const supportedLanguage =
    language === "es" || language === "fr" ? language : "en";
  const secureCookie = window.location.protocol === "https:" ? "; Secure" : "";

  window.localStorage.setItem("tastesync-language", supportedLanguage);
  document.cookie = `tastesync-language=${supportedLanguage}; Path=/; SameSite=Lax${secureCookie}`;
  axios.defaults.headers.common["Accept-Language"] = supportedLanguage;
  document.documentElement.lang = supportedLanguage;
}

export const i18nReady = i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    es: { translation: es },
    fr: { translation: fr },
  },
  lng: initialLanguage,
  fallbackLng: "en",
  interpolation: {
    escapeValue: false,
  },
});

persistLanguage(initialLanguage);
i18n.on("languageChanged", persistLanguage);

export default i18n;
