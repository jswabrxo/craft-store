import { storefrontHref } from '@/lib/storefront-link';

export function LinkedCopy({ text }: { text?: string | null }) {
  if (!text) return null;
  const parts = [];
  let offset = 0;
  for (const match of text.matchAll(/\[([^\[\]\r\n]+)\]\(([^()\s]+)\)/gu)) {
    const href = storefrontHref(match[2]);
    if (!href) continue;
    parts.push(text.slice(offset, match.index));
    parts.push(<a className="storefront-text-link" key={match.index} href={href}>{match[1]}</a>);
    offset = match.index + match[0].length;
  }
  parts.push(text.slice(offset));
  return <>{parts}</>;
}
