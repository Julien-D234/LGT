import { useAuth0 } from '@auth0/auth0-react';

const API_URL = (import.meta.env.VITE_API_URL as string) ?? '/api';

export class ApiError extends Error {
  status: number;
  code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export async function apiFetch<T>(path: string, init?: RequestInit, token?: string): Promise<T> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (init?.headers) {
    Object.assign(headers, init.headers);
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_URL}${path}`, { ...init, headers });

  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as {
      error?: { code?: string; message?: string };
    } | null;
    throw new ApiError(res.status, body?.error?.code ?? 'ERROR', body?.error?.message ?? `HTTP ${res.status}`);
  }

  return (await res.json()) as T;
}

export function useApi(): <T>(path: string, init?: RequestInit) => Promise<T> {
  const { getAccessTokenSilently } = useAuth0();

  return async <T>(path: string, init?: RequestInit): Promise<T> => {
    const token = await getAccessTokenSilently();
    return apiFetch<T>(path, init, token);
  };
}
