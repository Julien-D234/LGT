import { useAuth0 } from '@auth0/auth0-react';

export default function Dashboard(): JSX.Element {
  const { user, logout, isAuthenticated } = useAuth0();

  if (!isAuthenticated) {
    return <p>Non connecté.</p>;
  }

  return (
    <div style={{ maxWidth: 800, margin: '40px auto' }}>
      <h1>Dashboard</h1>
      <p>Bienvenue, {user?.name ?? user?.email}</p>
      <button onClick={() => logout({ logoutParams: { returnTo: window.location.origin } })}>
        Se déconnecter
      </button>
    </div>
  );
}
