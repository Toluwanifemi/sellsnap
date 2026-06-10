import type { Metadata } from 'next';

import '@/tokens/design-tokens.css';
import './globals.css';

export const metadata: Metadata = {
  title: 'SellSnap — Sell anything with just a link',
  description:
    'Create product links and share them on WhatsApp or Instagram. Your customers click, pay, and you get notified instantly. No website needed.',
  openGraph: {
    title: 'SellSnap — Sell anything with just a link',
    description:
      'Create product links and share them on WhatsApp or Instagram. Your customers click, pay, and you get notified instantly.',
    type: 'website',
    locale: 'en_NG',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
