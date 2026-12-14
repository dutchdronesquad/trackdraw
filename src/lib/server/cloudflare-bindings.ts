import "@tanstack/react-start/server-only";
export async function getWorkerBindings() {
  const { env } = await import("cloudflare:workers");
  return env;
}
