import type { Language } from '@ticketing/shared';
import { useI18n } from '../i18n/I18nContext';

const LANGS: Language[] = ['fr', 'en'];

export default function LanguageSwitcher(): JSX.Element {
  const { lang, setLang, t } = useI18n();
  return (
    <select
      className="input input-sm lang-switcher"
      value={lang}
      aria-label={t('nav.appName')}
      onChange={(e) => setLang(e.target.value as Language)}
    >
      {LANGS.map((l) => (
        <option key={l} value={l}>
          {t(`lang.${l}`)}
        </option>
      ))}
    </select>
  );
}
