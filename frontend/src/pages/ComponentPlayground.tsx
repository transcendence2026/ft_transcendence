import { useState, type CSSProperties } from 'react';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { Input } from '../components/Input';
import { Loader } from '../components/Loader';
import { Modal } from '../components/Modal';
import { ImageDropzone } from '../components/ImageDropzone';
import { useTranslation } from 'react-i18next';


const defaultTheme = {
  primary: '#ef6540',
  primaryHover: '#ff7955',
  primarySoft: '#ffb4a1',
  secondary: '#fabc4d',
  background: '#141312',
  backgroundDeep: '#0f0e0d',
  surface: '#1d1b1a',
  surfaceRaised: '#2b2a28',
  border: '#363433',
  text: '#e6e1df',
  textStrong: '#f8f6f2',
  textSoft: '#e0bfb7',
  muted: '#a88a83',
};

type ThemeTokens = typeof defaultTheme;

const themeLabels: Array<keyof ThemeTokens> = [
  'primary',
  'primaryHover',
  'primarySoft',
  'secondary',
  'background',
  'backgroundDeep',
  'surface',
  'surfaceRaised',
  'border',
  'text',
  'textStrong',
  'textSoft',
  'muted',
];

export default function ComponentPlayground() {
  const { t } = useTranslation();
  const [email, setEmail] = useState('tester@example.com');
  const [showModal, setShowModal] = useState(false);
  const [theme, setTheme] = useState<ThemeTokens>(defaultTheme);
  const [selectedImage, setSelectedImage] = useState<File | null>(null);

  const themeStyle = Object.fromEntries(
    Object.entries(theme).map(([token, value]) => [
      `--color-${token.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}`,
      value,
    ]),
  ) as CSSProperties;

  const updateTheme = (token: keyof ThemeTokens, value: string) => {
    setTheme((currentTheme) => ({ ...currentTheme, [token]: value }));
  };

  return (
    <main style={themeStyle} className="min-h-screen bg-background px-6 py-10 font-sans text-text sm:px-10">
      <div className="mx-auto max-w-5xl">
        <header className="mb-10 border-b border-border pb-6">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">{t('playground.eyebrow')}</p>
          <h1 className="mt-2 font-serif text-4xl text-text-strong tracking-[-0.04em]">{t('playground.title')}</h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted">
            {t('playground.description')}
          </p>
        </header>

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(260px,0.7fr)]">
          <div className="grid gap-6 sm:grid-cols-2">
          <Card tag={t('playground.actions')} title={t('playground.buttonVariants')}>
            <div className="flex flex-wrap gap-3">
              <Button type="button">{t('playground.primary')}</Button>
              <Button type="button" variant="secondary">{t('playground.secondary')}</Button>
              <Button type="button" variant="ghost">{t('playground.ghost')}</Button>
              <Button type="button" variant="danger">{t('playground.danger')}</Button>
            </div>
          </Card>
          {/* ------------------------------------- */}
          <Card tag={t('playground.forms')} title={t('playground.imageUpload')}>
            <ImageDropzone
              onFileSelect={(file) => setSelectedImage(file)}
            />

            {selectedImage && (
              <p className="mt-3 text-xs text-muted">
                {t('playground.selectedFile', { name: selectedImage.name })}
              </p>
            )}
          </Card>
          {/* ------------------------------------- */}
          <Card tag={t('playground.forms')} title={t('playground.avatarUpload')}>
            <ImageDropzone
              onFileSelect={(file) => setSelectedImage(file)}
              variant="avatar"
            />

            {selectedImage && (
              <p className="mt-3 text-xs text-muted">
                {t('playground.selectedFile', { name: selectedImage.name })}
              </p>
            )}
          </Card>
          {/* ------------------------------------- */}
          <Card tag={t('playground.forms')} title={t('playground.inputStates')}>
            <div className="space-y-4">
              <Input
                label={t('auth.email')}
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
              <Input label={t('playground.invalidField')} defaultValue="bad value" error={t('playground.invalidValue')} />
            </div>
          </Card>

          <Card tag={t('playground.feedback')} title={t('playground.loadingState')}>
            <Loader label={t('playground.connecting')} />
          </Card>

          <Card tag={t('playground.overlay')} title={t('playground.modalState')}>
            <p className="mb-5">{t('playground.modalDescription')}</p>
            <Button type="button" onClick={() => setShowModal(true)}>{t('playground.openModal')}</Button>
          </Card>
          </div>

          <Card tag={t('playground.liveTheme')} title={t('playground.tunePalette')} className="max-w-none self-start">
            <div className="mb-5 flex items-center justify-between gap-4 border-b border-border pb-4">
              <p className="text-xs leading-relaxed text-muted">{t('playground.themeDescription')}</p>
              <Button type="button" variant="ghost" className="shrink-0 px-2 text-xs" onClick={() => setTheme(defaultTheme)}>
                {t('playground.reset')}
              </Button>
            </div>
            <div className="grid grid-cols-2 gap-x-4 gap-y-3">
              {themeLabels.map((key) => (
                <label key={key} className="flex items-center justify-between gap-2 text-xs text-text-soft">
                  <span>{t(`playground.theme.${key}`)}</span>
                  <span className="flex items-center gap-2">
                    <input
                      type="color"
                      value={theme[key]}
                      onChange={(event) => updateTheme(key, event.target.value)}
                      className="h-8 w-8 cursor-pointer rounded-control border border-border bg-transparent p-0.5"
                      aria-label={t('playground.colorLabel', { label: t(`playground.theme.${key}`) })}
                    />
                    <span className="hidden font-mono text-[10px] text-muted xl:inline">{theme[key]}</span>
                  </span>
                </label>
              ))}
            </div>
          </Card>
        </div>
      </div>

      <Modal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        title={t('playground.componentCheck')}
        footerActions={
          <>
            <Button type="button" variant="ghost" onClick={() => setShowModal(false)}>{t('common.cancel')}</Button>
            <Button type="button" onClick={() => setShowModal(false)}>{t('playground.looksGood')}</Button>
          </>
        }
      >
        {t('playground.modalBody')}
      </Modal>
    </main>
  );
}