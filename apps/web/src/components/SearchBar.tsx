import { useEffect, useState } from 'react';
import { useI18n } from '../i18n/I18nContext';

export default function SearchBar({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}): JSX.Element {
  const { t } = useI18n();
  const [local, setLocal] = useState(value);

  useEffect(() => {
    setLocal(value);
  }, [value]);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (local !== value) onChange(local);
    }, 350);
    return () => clearTimeout(timer);
  }, [local, value, onChange]);

  return (
    <input
      type="search"
      className="input search-bar"
      value={local}
      placeholder={placeholder ?? t('common.search')}
      onChange={(e) => setLocal(e.target.value)}
    />
  );
}
