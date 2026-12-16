import { auth } from '../config/firebase';

const DEFAULT_BASE_URL =
  import.meta.env?.VITE_API_BASE_URL || 'http://localhost:5001/api/v1';

export class ApiError extends Error {
  constructor(message, status, data = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

export function createApiClient({
  baseUrl = DEFAULT_BASE_URL,
  getAuthToken,
  fetchImpl = globalThis.fetch,
} = {}) {
  const normalizedBaseUrl = baseUrl.replace(/\/+$/, '');

  return async function request(endpoint, options = {}) {
    const normalizedPath = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
    const headers = new Headers(options.headers || {});

    if (options.body && !(options.body instanceof FormData) && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }

    const token = getAuthToken ? await getAuthToken() : null;
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }

    const response = await fetchImpl(`${normalizedBaseUrl}${normalizedPath}`, {
      ...options,
      headers,
    });

    const contentType = response.headers?.get?.('content-type') || '';
    const isJson = contentType.includes('application/json');
    const data = isJson ? await response.json().catch(() => null) : null;

    if (!response.ok) {
      const message =
        data?.message || `Request failed with status ${response.status}`;
      throw new ApiError(message, response.status, data);
    }

    return data;
  };
}

export const apiRequest = createApiClient({
  baseUrl: DEFAULT_BASE_URL,
  getAuthToken: async () => {
    const currentUser = auth.currentUser;
    if (!currentUser) return null;
    return currentUser.getIdToken();
  },
});
