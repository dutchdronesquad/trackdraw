/** Explicit HTTP fallback prevents unsupported API methods from rendering an HTML page. */
export function httpMethodFallbacks(...methods: string[]) {
  const allowed = new Set(["OPTIONS", ...methods]);
  if (allowed.has("GET")) allowed.add("HEAD");
  const headers = { Allow: [...allowed].join(", ") };
  return {
    OPTIONS: () =>
      new Response(null, {
        status: 204,
        headers,
      }),
    ANY: () => new Response(null, { status: 405, headers }),
  };
}
