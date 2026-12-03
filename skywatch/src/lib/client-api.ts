export class ClientApiError extends Error {
  constructor(
    public code: string,
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

export async function apiFetch<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: {
      ...(init?.body ? { "Content-Type": "application/json" } : {}),
      ...init?.headers,
    },
    cache: "no-store",
  });

  const data = (await response.json().catch(() => ({}))) as {
    error?: { code?: string; message?: string };
  } & T;

  if (!response.ok) {
    throw new ClientApiError(
      data.error?.code || "REQUEST_FAILED",
      data.error?.message || `Request failed (${response.status})`,
      response.status,
    );
  }

  return data;
}
