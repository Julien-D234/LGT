import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { apiFetch, ApiError } from '../../api/client';

interface MagicLinkData {
  email: string;
  tickets: { id: string; numero: string; sujet: string; statut: string }[];
}

export default function MagicLink(): JSX.Element {
  const { token = '' } = useParams<{ token: string }>();
  const [data, setData] = useState<MagicLinkData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<MagicLinkData>(`/magic/verify?token=${encodeURIComponent(token)}`)
      .then(setData)
      .catch((err: unknown) =>
        setError(err instanceof ApiError ? err.message : 'Lien invalide ou expiré'),
      );
  }, [token]);

  if (error) {
    return (
      <div style={{ maxWidth: 600, margin: '80px auto', textAlign: 'center' }}>
        <h1>LGT — Accès externe</h1>
        <p style={{ color: 'crimson' }}>{error}</p>
      </div>
    );
  }

  if (!data) {
    return <p style={{ textAlign: 'center', marginTop: 80 }}>Vérification du lien…</p>;
  }

  return (
    <div style={{ maxWidth: 600, margin: '40px auto' }}>
      <h1>Vos tickets</h1>
      <p>Connecté en tant que {data.email}</p>
      {data.tickets.length === 0 ? (
        <p>Aucun ticket associé à ce lien.</p>
      ) : (
        <ul>
          {data.tickets.map((t) => (
            <li key={t.id}>
              <strong>{t.numero}</strong> — {t.sujet} <em>({t.statut})</em>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
