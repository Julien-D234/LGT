import { useAuth0 } from '@auth0/auth0-react';

export default function Login(): JSX.Element {
  const { loginWithRedirect, isLoading } = useAuth0();

  return (
    <div style={{ maxWidth: 400, margin: '80px auto', textAlign: 'center' }}>
      <h1>LGT — Ticketing</h1>
      <p>Connectez-vous pour accéder à vos tickets.</p>
      <button onClick={() => loginWithRedirect()} disabled={isLoading}>
        {isLoading ? 'Chargement…' : 'Se connecter'}
      </button>
    </div>
  );
}
