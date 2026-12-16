import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { LanguageSwitcher } from './LanguageSwitcher';

function LegalLinks({
  linkClassName,
  showLanguageSwitcher,
}: {
  linkClassName: string;
  showLanguageSwitcher: boolean;
}) {
  const { t } = useTranslation();
  return (
    <>
      <span>© 2026 TasteSync</span>
      <Link to="/terms" className={linkClassName}>
        {t('common.terms')}
      </Link>
      <span aria-hidden="true">•</span>
      <Link to="/privacy" className={linkClassName}>
        {t('common.privacy')}
      </Link>
      <span aria-hidden="true">•</span>
      <Link to="/status" className={linkClassName}>
        {t('common.status')}
      </Link>
      {showLanguageSwitcher && <LanguageSwitcher />}
    </>
  );
}

// Render the footer and allow navigation to Terms and Privacy
// without reloading the entire page thanks to Link
export const Footer: React.FC<{ variant?: 'page' | 'sidebar' }> = ({ variant = 'page' }) => {
  const { t } = useTranslation();
  if (variant === 'sidebar') {
    return (
      <nav
        aria-label={t('common.legal')}
        className="mt-3 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 px-1 text-center text-[10px] leading-4 text-[#a88a83]"
      >
        <LegalLinks
          linkClassName="transition-colors hover:text-[#fabc4d]"
          showLanguageSwitcher={false}
        />
      </nav>
    );
  }

  return (
    <footer className="w-full py-4 text-center text-xs text-gray-400 border-t border-gray-800 bg-gray-950/80 mt-auto">
      <div className="flex flex-wrap justify-center items-center gap-4 sm:gap-6 px-4">
        <LegalLinks
          linkClassName="hover:text-indigo-400 transition-colors"
          showLanguageSwitcher
        />
      </div>
    </footer>
  );
};

export default Footer;