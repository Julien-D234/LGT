import { describe, expect, it } from 'vitest';
import { translate } from '../src/i18n/I18nContext';
import { buildQueryString } from '../src/api/endpoints';

describe('translate', () => {
  it('résout une clé imbriquée en français', () => {
    expect(translate('fr', 'nav.dashboard')).toBe('Dashboard');
    expect(translate('fr', 'status.en_cours')).toBe('En cours');
  });

  it('résout une clé imbriquée en anglais', () => {
    expect(translate('en', 'tickets.title')).toBe('Tickets');
    expect(translate('en', 'priority.critique')).toBe('Critical');
  });

  it('retombe sur l’anglais puis sur la clé si manquante', () => {
    expect(translate('fr', 'cle.inexistante')).toBe('cle.inexistante');
  });
});

describe('buildQueryString', () => {
  it('construit une query string en ignorant les vides', () => {
    expect(buildQueryString({ q: 'abc', statut: '', page: 2 })).toBe('?q=abc&page=2');
    expect(buildQueryString({})).toBe('');
  });
});
