import type { Group } from '@ticketing/shared';
import { useI18n } from '../i18n/I18nContext';

export default function GroupSelector({
  groups,
  value,
  onChange,
  required = false,
}: {
  groups: Group[];
  value: string;
  onChange: (groupId: string) => void;
  required?: boolean;
}): JSX.Element {
  const { t } = useI18n();
  return (
    <select
      className="input"
      value={value}
      required={required}
      onChange={(e) => onChange(e.target.value)}
    >
      <option value="">{t('newTicket.selectGroup')}</option>
      {groups.map((g) => (
        <option key={g.id} value={g.id}>
          {g.nom} ({g.slug})
        </option>
      ))}
    </select>
  );
}
