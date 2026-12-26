import { JsonLd, FloatingContact } from '@/components/shared';
import FloatingNav from '@/components/guild/site/FloatingNav';
import SiteFooter from '@/components/guild/sections/SiteFooter';
import { getSiteSettings } from '@/lib/content';
import { organizationSchema, websiteSchema } from '@/lib/seo/structured-data';

export default async function MarketingLayout({ children }: { children: React.ReactNode }) {
  const settings = await getSiteSettings();

  return (
    <div id="top" className="flex min-h-dvh flex-col">
      <JsonLd data={[organizationSchema(settings), websiteSchema()]} />
      <FloatingNav />
      <main id="main" className="flex-1">
        {children}
      </main>
      <SiteFooter />
      <FloatingContact whatsapp={settings.whatsapp} telegram={settings.telegram} />
    </div>
  );
}
