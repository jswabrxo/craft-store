import type { Metadata } from 'next';
import './globals.css';
import './featured.css';
import './theme-scenes.css';
import { RackSessionProvider } from '@/components/rack-session';
export const metadata: Metadata = { title: "ANO BA 'TO?", description: 'A small preorder collection of beaded bracelets and keychains with silver-tone charms. Browse the current drop.' };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body><div className="cloud-sky" aria-hidden="true"><i /><i /><i /></div><RackSessionProvider>{children}</RackSessionProvider></body></html>;
}

export const viewport = { viewportFit: 'cover' as const };
