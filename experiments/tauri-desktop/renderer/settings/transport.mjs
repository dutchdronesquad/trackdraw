export async function settingsFetch(input, init = {}) {
  const url = new URL(
    typeof input === "string" ? input : input.url,
    location.href
  );
  const method =
    init.method ??
    (typeof input === "object" ? input.method : undefined) ??
    "GET";
  if (init.signal?.aborted) throw new DOMException("Aborted", "AbortError");
  let result;
  try {
    result = await window.trackdrawDesktop.settingsRequest({
      path: url.pathname + url.search,
      method,
      ...(init.body ? { body: JSON.parse(init.body) } : {}),
    });
  } catch (reason) {
    if (reason === "unavailable")
      window.dispatchEvent(new Event("desktop:settings-offline"));
    throw reason;
  }
  if (result.status >= 500)
    window.dispatchEvent(new Event("desktop:settings-offline"));
  if (init.signal?.aborted) throw new DOMException("Aborted", "AbortError");
  if (result.status === 401)
    window.dispatchEvent(new Event("desktop:settings-reauth"));
  return new Response(JSON.stringify(result.body), {
    status: result.status,
    headers: { "content-type": "application/json" },
  });
}
export function installSettingsFetch() {
  const original = window.fetch.bind(window);
  window.fetch = (input, init) => {
    const url = new URL(
      typeof input === "string" ? input : input.url,
      location.href
    );
    if (
      url.protocol === location.protocol &&
      url.host === location.host &&
      url.pathname.startsWith("/api/")
    )
      return settingsFetch(input, init);
    return original(input, init);
  };
}
export async function settingsJson(path, init) {
  const response = await settingsFetch(path, init);
  const result = await response.json();
  if (!response.ok)
    throw new Error(
      typeof result.error === "string"
        ? result.error
        : (result.message ?? result.error?.message ?? "unavailable")
    );
  return result;
}
