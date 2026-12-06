export function packagingCaptions(value?: string): Record<string, string> {
  try {
    const decoded: unknown = JSON.parse(value ?? '{}');
    if (!decoded || typeof decoded !== 'object' || Array.isArray(decoded)) return {};
    return Object.fromEntries(Object.entries(decoded).filter((entry): entry is [string, string] =>
      typeof entry[1] === 'string'));
  } catch {
    return {};
  }
}
