/** Preserve the public URL contract: scalar strings and repeated query values. */
export function parseRouteSearch(search: Record<string, unknown>) {
  return Object.fromEntries(
    Object.entries(search).filter(
      (entry): entry is [string, string | string[]] =>
        typeof entry[1] === "string" ||
        (Array.isArray(entry[1]) &&
          entry[1].every((value) => typeof value === "string"))
    )
  );
}
export function parseUrlSearch(value: string) {
  const params = new URLSearchParams(value);
  const result: Record<string, string | string[]> = {};
  for (const key of new Set(params.keys())) {
    const values = params.getAll(key);
    result[key] = values.length === 1 ? values[0] : values;
  }
  return result;
}
export function stringifyUrlSearch(search: Record<string, unknown>) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(search))
    for (const item of Array.isArray(value) ? value : [value])
      if (item !== undefined && item !== null) params.append(key, String(item));
  return params.size ? `?${params}` : "";
}
