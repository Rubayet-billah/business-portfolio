/**
 * Build-time site constants. Editorial content (nav, socials, contact details,
 * headline stats) lives in the `siteSettings` fixture and is fetched through
 * `@/lib/content/site-settings`, so it can move to the CMS later without a
 * code change.
 */
export const siteConfig = {
  name: process.env.NEXT_PUBLIC_SITE_NAME ?? 'Guild Brix',
  url: process.env.NEXT_PUBLIC_SITE_URL ?? 'https://guildbrix.com',
  defaultTitle: 'Guild Brix — We build brands that move people.',
  description:
    'We blend creativity with technical expertise to craft brands and experiences that captivate audiences and communicate your message.',
  locale: 'en_US',
  ogImage: '/opengraph-image',
  twitterHandle: '@guildbrix',
} as const;

export type SiteConfig = typeof siteConfig;
