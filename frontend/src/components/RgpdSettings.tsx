import React, { useState } from 'react';
import axios from 'axios';
import { Button } from './Button';
import { useTranslation } from 'react-i18next';

const API_BASE_URL = import.meta.env.VITE_API_URL ?? '';

export const RgpdSettings: React.FC = () => {
  const { t } = useTranslation();
  const [isExporting, setIsExporting] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // 1. JSON file download (data portability / access)
  const handleExportData = async () => {
    setIsExporting(true);
    setMessage(null);
    setError(null);

    try {
      const response = await axios.get(`${API_BASE_URL}/api/rgpd/export`, {
        responseType: 'blob',
        withCredentials: true,
      });

      const blob = new Blob([response.data], { type: 'application/json' });
      const downloadUrl = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = downloadUrl;
      link.download = `tastesync_data_${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(downloadUrl);

      setMessage(t('privacySettings.exportSuccess'));
    } catch {
      setError(t('privacySettings.exportError'));
    } finally {
      setIsExporting(false);
    }
  };

  // 2. Account deletion (right to erasure)
  const handleDeleteAccount = async () => {
    setIsDeleting(true);
    setMessage(null);
    setError(null);

    try {
      await axios.delete(`${API_BASE_URL}/api/rgpd/account`, {
        withCredentials: true,
      });

      window.location.href = '/login';
    } catch {
      setError(t('privacySettings.deleteError'));
      setIsDeleting(false);
      setShowModal(false);
    }
  };

  return (
    <div className="mt-8 space-y-8 max-w-2xl">
      {message && <p className="text-sm text-emerald-300">{message}</p>}
      {error && <p className="text-sm text-red-300">{error}</p>}

      {/* Data portability and access */}
      <section className="rounded-control border border-border bg-surface p-6">
        <h3 className="font-serif text-xl text-text">{t('privacySettings.portability')}</h3>
        <p className="mt-2 text-sm text-muted">
          {t('privacySettings.portabilityDescription')}
        </p>
        <div className="mt-5">
          <Button type="button" onClick={() => void handleExportData()} disabled={isExporting}>
            {isExporting ? t('privacySettings.generating') : t('privacySettings.exportData')}
          </Button>
        </div>
      </section>

      {/* Account deletion */}
      <section className="rounded-control border border-red-900/40 bg-surface p-6">
        <h3 className="font-serif text-xl text-red-400">{t('privacySettings.dangerZone')}</h3>
        <p className="mt-2 text-sm text-muted">
          {t('privacySettings.deleteDescription')}
        </p>
        <div className="mt-5">
          <Button
            type="button"
            variant="ghost"
            className="border border-red-500/40 text-red-400 hover:bg-red-500/10 hover:text-red-300"
            onClick={() => setShowModal(true)}
          >
            {t('privacySettings.deletePermanently')}
          </Button>
        </div>
      </section>

      {/* Confirmation modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-md rounded-control border border-border bg-surface p-6 shadow-xl">
            <h4 className="font-serif text-xl text-red-400">{t('privacySettings.confirmDelete')}</h4>
            <p className="mt-3 text-sm text-text-soft leading-relaxed">
              {t('privacySettings.confirmDeleteDescription')}
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <Button type="button" variant="ghost" onClick={() => setShowModal(false)} disabled={isDeleting}>
                {t('common.cancel')}
              </Button>
              <Button
                type="button"
                className="bg-red-600 hover:bg-red-500 text-white border-none"
                onClick={() => void handleDeleteAccount()}
                disabled={isDeleting}
              >
                {isDeleting ? t('privacySettings.deleting') : t('privacySettings.deleteEverything')}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};