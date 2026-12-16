import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

export const TermsOfService: React.FC = () => {
  const { t } = useTranslation();
  return (
    <div className="max-w-4xl mx-auto px-6 py-10 text-gray-200">
      {/* Header */}
      <div className="mb-8 pb-4 border-b border-gray-800">
        <Link to="/" className="text-sm text-indigo-400 hover:text-indigo-300">
          &larr; {t('legal.backHome')}
        </Link>
        <h1 className="text-3xl font-bold mt-2 text-white">
          {t('legal.termsTitle')}
        </h1>
        <p className="text-xs text-gray-400 mt-1">
          {t('legal.lastUpdated')}
        </p>
      </div>

      {/* Content */}
      <div className="space-y-6 text-sm leading-relaxed">
        <section className="bg-gray-800/60 p-5 rounded-lg border border-gray-700">
          <h2 className="text-lg font-semibold text-white mb-2">{t('legal.terms.acceptanceTitle')}</h2>
          <p>
            {t('legal.terms.acceptanceBody')}
          </p>
        </section>

        <section className="bg-gray-800/60 p-5 rounded-lg border border-gray-700">
          <h2 className="text-lg font-semibold text-white mb-2">{t('legal.terms.accountsTitle')}</h2>
          <p>
            {t('legal.terms.accountsBody')}
          </p>
        </section>

        <section className="bg-gray-800/60 p-5 rounded-lg border border-gray-700">
          <h2 className="text-lg font-semibold text-white mb-2">{t('legal.terms.conductTitle')}</h2>
          <p>
            {t('legal.terms.conductBody')}
          </p>
        </section>

        <section className="bg-gray-800/60 p-5 rounded-lg border border-gray-700">
          <h2 className="text-lg font-semibold text-white mb-2">{t('legal.terms.availabilityTitle')}</h2>
          <p>
            {t('legal.terms.availabilityBody')}
          </p>
        </section>
      </div>
    </div>
  );
};

export default TermsOfService;
