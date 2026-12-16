import i18n from "../i18n";

export function fetchWithLanguage(
  input: RequestInfo | URL,
  init?: RequestInit,
): Promise<Response> {
  const headers = new Headers(input instanceof Request ? input.headers : undefined);
  new Headers(init?.headers).forEach((value, key) => headers.set(key, value));
  headers.set("Accept-Language", i18n.resolvedLanguage ?? i18n.language ?? "en");

  return globalThis.fetch(input, { ...init, headers });
}
