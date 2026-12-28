/** What went wrong, in words to show. `field` is the one it's about, if any. */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly field: string | null = null,
  ) {
    super(message);
  }
}

const UNREACHABLE = "Accountable can't be reached. Check that it's still running in the terminal, then try again.";

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api${path}`, options);
  } catch {
    throw new ApiError(UNREACHABLE, 0);
  }
  if (response.status === 204) return undefined as T;
  // When the backend is down, Vite answers instead, and not with JSON.
  const body = await response.json().catch(() => null);
  if (!response.ok || body === null) {
    throw new ApiError(body?.message ?? UNREACHABLE, response.status, body?.field);
  }
  return body;
}

export const get = <T>(path: string) => request<T>(path);

export const send = <T>(method: 'POST' | 'PATCH', path: string, body: object) =>
  request<T>(path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

export const remove = (path: string) => request<void>(path, { method: 'DELETE' });
