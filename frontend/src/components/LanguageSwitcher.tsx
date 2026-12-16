import { useTranslation } from "react-i18next";

export function LanguageSwitcher() {
  const { i18n, t } = useTranslation();
  const resolvedLanguage = i18n.resolvedLanguage?.split("-")[0];
  const currentLanguage =
    resolvedLanguage === "es" || resolvedLanguage === "fr"
      ? resolvedLanguage
      : "en";
  const languages = [
    { code: "en", label: t("common.switchToEnglish") },
    { code: "es", label: t("common.switchToSpanish") },
    { code: "fr", label: t("common.switchToFrench") },
  ] as const;

  return (
    <div
      role="group"
      aria-label={t("common.switchLanguage")}
      className="inline-flex shrink-0 border border-white/10"
    >
      {languages.map(({ code, label }) => (
        <button
          key={code}
          type="button"
          onClick={() => void i18n.changeLanguage(code)}
          aria-label={label}
          aria-pressed={currentLanguage === code}
          title={label}
          className={`border-r border-white/10 px-2 py-1 text-[10px] font-bold tracking-[1px] transition-colors last:border-r-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#fabc4d] focus-visible:outline-offset-1 ${
            currentLanguage === code
              ? "bg-[#fabc4d] text-[#141312]"
              : "text-[#e6e1df] hover:bg-white/5 hover:text-[#fabc4d]"
          }`}
        >
          {code.toUpperCase()}
        </button>
      ))}
    </div>
  );
}
