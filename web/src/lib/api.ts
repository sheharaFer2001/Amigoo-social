export const API_URL =
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';
export const MEDIA_URL =
  process.env.NEXT_PUBLIC_MEDIA_URL || 'http://localhost:9000/amigo-media';

// Store the short-lived access token in memory (safer than localStorage against XSS)
let inMemoryAccessToken: string | null = null;

export function setAccessToken(token: string | null) {
  inMemoryAccessToken = token;
}

export function getAccessToken() {
  return inMemoryAccessToken;
}

// Helper to call POST /auth/refresh using the browser's HttpOnly cookie
export async function refreshAccessToken(): Promise<string | null> {
  try {
    const res = await fetch(`${API_URL}/auth/refresh`, {
      method: 'POST',
      credentials: 'include', // Sends the HttpOnly refresh_token cookie
    });

    if (!res.ok) {
      setAccessToken(null);
      return null;
    }

    const data = await res.json();
    setAccessToken(data.accessToken);
    return data.accessToken;
  } catch {
    setAccessToken(null);
    return null;
  }
}

// Centralized fetch wrapper for all API calls
export async function apiFetch<T = any>(
  path: string,
  options: RequestInit = {},
  retry = true,
): Promise<T> {
  const headers = new Headers(options.headers || {});

  // Set JSON content type automatically unless sending raw binary/FormData
  if (!headers.has('Content-Type') && !(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }

  // Attach Authorization header if we have an access token
  if (inMemoryAccessToken) {
    headers.set('Authorization', `Bearer ${inMemoryAccessToken}`);
  }

  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers,
    credentials: 'include', // Always include cookies for auth endpoints
  });

  // If access token expired (401), try refreshing once and retry the request
  if (response.status === 401 && retry && !path.startsWith('/auth/')) {
    const newToken = await refreshAccessToken();
    if (newToken) {
      return apiFetch<T>(path, options, false);
    }
  }

  // Parse JSON response (or throw a readable error message)
  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const message = Array.isArray(data.message)
      ? data.message.join(', ')
      : data.message || 'Something went wrong';
    throw new Error(message);
  }

  return data as T;
}