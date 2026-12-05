export function storefrontHref(value: string): string | undefined {
  if (!value || /[\s\\()\u0000-\u001f\u007f]/u.test(value)) return;
  if (value.startsWith('#') && value.length > 1) return value;
  if (value.startsWith('/') && !value.startsWith('//')) return value;
  if (!/^https?:\/\//i.test(value)) return;
  try {
    const url = new URL(value);
    if (url.hostname && !url.username && !url.password) return url.href;
  } catch {
    return;
  }
}

export function plainStorefrontText(text:string) {
  return text.replace(/\[([^\[\]\r\n]+)\]\(([^()\s]+)\)/gu, (match,label,url)=>storefrontHref(url)?label:match);
}
