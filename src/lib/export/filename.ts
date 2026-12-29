export function sanitizeFilenameStem(
  value: string,
  fallback: string,
  extension?: string
) {
  const extensionSuffix = extension ? `.${extension.toLowerCase()}` : "";
  const withoutExtension =
    extensionSuffix && value.toLowerCase().endsWith(extensionSuffix)
      ? value.slice(0, -extensionSuffix.length)
      : value;
  const sanitized = (withoutExtension.trim() || fallback)
    .replace(/[^a-z0-9-_]+/gi, "_")
    .replace(/^_+|_+$/g, "");

  return sanitized || fallback;
}
