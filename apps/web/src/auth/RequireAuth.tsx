import { useEffect } from 'react';
import { useAuth0 } from '@auth0/auth0-react';

export default function RequireAuth({ children }: { children: JSX.Element }): JSX.Element {
  const { isAuthenticated, isLoading, loginWithRedirect } = useAuth0();

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      void loginWithRedirect();
    }
  }, [isLoading, isAuthenticated, loginWithRedirect]);

  if (isLoading) {
    return <p style={{ textAlign: 'center', marginTop: 80 }}>Chargement…</p>;
  }

  if (!isAuthenticated) {
    return <p style={{ textAlign: 'center', marginTop: 80 }}>Redirection vers la connexion…</p>;
  }

  return children;
}
