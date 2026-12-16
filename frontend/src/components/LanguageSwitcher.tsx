import { useTranslation } from "react-i18next";

export function LanguageSwitcher() {
  const { i18n, t } = useTranslation();
  const currentLanguage = i18n.resolvedLanguage === "es" ? "es" : "en";
  const nextLanguage = currentLanguage === "en" ? "es" : "en";

  return (
    <button
      type="button"
      onClick={() => void i18n.changeLanguage(nextLanguage)}
      aria-label={t("common.switchLanguage")}
      title={t(currentLanguage === "en" ? "common.switchToSpanish" : "common.switchToEnglish")}
      className="border border-white/10 px-2 py-1 text-[10px] font-bold tracking-[1px] text-[#e6e1df] transition-colors hover:border-[#fabc4d]/50 hover:text-[#fabc4d]"
    >
      {nextLanguage.toUpperCase()}
    </button>
  );
}
