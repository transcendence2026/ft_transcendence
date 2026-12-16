import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

export const PrivacyPolicy: React.FC = () => {
  const { t } = useTranslation();
  return (
    <div className="max-w-4xl mx-auto px-6 py-10 text-gray-200">
      {/* Header */}
      <div className="mb-8 pb-4 border-b border-gray-800">
        <Link to="/" className="text-sm text-indigo-400 hover:text-indigo-300">
          &larr; {t('legal.backHome')}
        </Link>
        <h1 className="text-3xl font-bold mt-2 text-white">
          {t('legal.privacyTitle')}
        </h1>
        <p className="text-xs text-gray-400 mt-1">
          {t('legal.privacySubtitle')}
        </p>
      </div>

      {/* Content */}
      <div className="space-y-6 text-sm leading-relaxed">
        <section className="bg-gray-800/60 p-5 rounded-lg border border-gray-700">
          <h2 className="text-lg font-semibold text-white mb-2">{t('legal.privacy.controllerTitle')}</h2>
          <p>
            {t('legal.privacy.controllerBody')}
          </p>
        </section>

        <section className="bg-gray-800/60 p-5 rounded-lg border border-gray-700">
          <h2 className="text-lg font-semibold text-white mb-2">{t('legal.privacy.collectedTitle')}</h2>
          <ul className="list-disc list-inside space-y-1 text-gray-300">
            <li><strong>{t('legal.privacy.identityLabel')}</strong> {t('legal.privacy.identity')}</li>
            <li><strong>{t('legal.privacy.authenticationLabel')}</strong> {t('legal.privacy.authentication')}</li>
            <li><strong>{t('legal.privacy.oauthLabel')}</strong> {t('legal.privacy.oauth')}</li>
            <li><strong>{t('legal.privacy.networkLabel')}</strong> {t('legal.privacy.network')}</li>
          </ul>
        </section>

        <section className="bg-gray-800/60 p-5 rounded-lg border border-gray-700">
          <h2 className="text-lg font-semibold text-white mb-2">{t('legal.privacy.cookiesTitle')}</h2>
          <p>
            {t('legal.privacy.cookiesIntro')} <strong>{t('legal.privacy.requiredCookies')}</strong>:
          </p>
          <ul className="list-disc list-inside mt-2 space-y-1 text-gray-300">
            <li><code>accessToken</code>: {t('legal.privacy.accessCookie')}</li>
            <li><code>refreshToken</code>: {t('legal.privacy.refreshCookie')}</li>
          </ul>
          <p className="mt-2 text-xs text-gray-400">
            {t('legal.privacy.noTrackingCookies')}
          </p>
        </section>

        <section className="bg-gray-800/60 p-5 rounded-lg border border-gray-700">
          <h2 className="text-lg font-semibold text-white mb-2">{t('legal.privacy.rightsTitle')}</h2>
          <p>
            {t('legal.privacy.rightsBody')}
          </p>
        </section>
      </div>
    </div>
  );
};

export default PrivacyPolicy;
