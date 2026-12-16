import { useTranslation } from "react-i18next";

export function LanguageSwitcher() {
  const { i18n, t } = useTranslation();
  const currentLanguage =
    i18n.resolvedLanguage === "es" || i18n.resolvedLanguage === "fr"
      ? i18n.resolvedLanguage
      : "en";
  const nextLanguage =
    currentLanguage === "en" ? "es" : currentLanguage === "es" ? "fr" : "en";
  const nextLanguageLabel =
    nextLanguage === "en"
      ? t("common.switchToEnglish")
      : nextLanguage === "es"
        ? t("common.switchToSpanish")
        : t("common.switchToFrench");

  return (
    <button
      type="button"
      onClick={() => void i18n.changeLanguage(nextLanguage)}
      aria-label={t("common.switchLanguage")}
      title={nextLanguageLabel}
      className="border border-white/10 px-2 py-1 text-[10px] font-bold tracking-[1px] text-[#e6e1df] transition-colors hover:border-[#fabc4d]/50 hover:text-[#fabc4d]"
    >
      {nextLanguage.toUpperCase()}
    </button>
  );
}
