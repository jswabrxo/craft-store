export const sampleClosedDropArt = '/images/moon-pool-lilac-lifestyle.webp';

export function closedDropArt(value?: string) {
  const path = value?.trim();
  if (path === 'off') return undefined;
  return path && /^(https:\/\/|\/(?![\/\\]))[^\s\\]+$/u.test(path) ? path : sampleClosedDropArt;
}
