import type { Metadata, Viewport } from 'next';
import { Caveat, DM_Sans, Geist_Mono, Instrument_Serif, Inter, Outfit, Unbounded } from 'next/font/google';
import { colors } from '@agency/config/colors';
import { AppProviders } from '@/providers';
import { buildMetadata } from '@/lib/seo/metadata';
import '@/styles/globals.css';

const outfit = Outfit({ subsets: ['latin'], variable: '--font-outfit', display: 'swap' });
const geistMono = Geist_Mono({ subsets: ['latin'], variable: '--font-geist-mono', display: 'swap' });
const dmSans = DM_Sans({ subsets: ['latin'], weight: ['400', '500', '600'], variable: '--font-body', display: 'swap' });
const instrumentSerif = Instrument_Serif({
  subsets: ['latin'],
  weight: '400',
  style: ['normal', 'italic'],
  variable: '--font-serif',
  display: 'swap',
});
const unbounded = Unbounded({ subsets: ['latin'], weight: '900', variable: '--font-display', display: 'swap' });
const caveat = Caveat({ subsets: ['latin'], weight: '400', variable: '--font-hand', display: 'swap' });
const inter = Inter({ subsets: ['latin'], weight: '600', variable: '--font-logo', display: 'swap' });

export const metadata: Metadata = buildMetadata();

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: colors.light.background },
    { media: '(prefers-color-scheme: dark)', color: colors.dark.background },
  ],
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${outfit.variable} ${geistMono.variable} ${dmSans.variable} ${instrumentSerif.variable} ${unbounded.variable} ${caveat.variable} ${inter.variable}`}
    >
      <body className="min-h-dvh bg-background text-foreground antialiased">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground"
        >
          Skip to content
        </a>
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
