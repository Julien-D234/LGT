import type { ReactNode } from 'react';
import type { Permission } from '@ticketing/shared';
import { useAuth } from './AuthContext';
import { useI18n } from '../i18n/I18nContext';

export default function RequirePermission({
  permissions,
  children,
}: {
  permissions: Permission[];
  children: ReactNode;
}): JSX.Element {
  const { hasPermission, loading } = useAuth();
  const { t } = useI18n();

  if (loading) {
    return <p className="center muted">{t('common.loading')}</p>;
  }

  if (!hasPermission(...permissions)) {
    return <p className="center error-text">{t('errors.forbidden')}</p>;
  }

  return <>{children}</>;
}
