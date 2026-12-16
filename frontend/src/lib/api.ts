export interface HealthResponse {
  status: string;
  service: string;
  version: string;
  milestone: string;
  environment: string;
  database: {
    configured: boolean;
    engine?: string;
    plannedEngine: string;
  };
  uptimeSeconds: number;
  timestamp: string;
}

export class ApiClientError extends Error {
  public readonly statusCode: number;
  public readonly code: string;

  constructor(statusCode: number, code: string, message: string) {
    super(message);
    this.name = 'ApiClientError';
    this.statusCode = statusCode;
    this.code = code;
  }
}

export async function apiRequest<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const headers = new Headers(init.headers);
  if (!headers.has('Accept')) {
    headers.set('Accept', 'application/json');
  }

  const response = await fetch(path, {
    ...init,
    headers,
  });

  if (!response.ok) {
    let code = 'HTTP_ERROR';
    let message = `Request failed with status ${response.status}`;

    try {
      const payload = (await response.json()) as {
        error?: { code?: string; message?: string };
      };
      if (payload.error?.code) code = payload.error.code;
      if (payload.error?.message) message = payload.error.message;
    } catch {
      // Fallback to HTTP status message when error body is not JSON.
    }

    throw new ApiClientError(response.status, code, message);
  }

  return (await response.json()) as T;
}

export function fetchHealthStatus(signal?: AbortSignal): Promise<HealthResponse> {
  return apiRequest<HealthResponse>('/api/health', { method: 'GET', signal });
}
