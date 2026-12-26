import SmoothScroll from '@/components/guild/site/SmoothScroll';
import ScrollEffects from '@/components/guild/site/ScrollEffects';
import SectionD from '@/components/guild/sections/SectionD';
import SectionServices from '@/components/guild/sections/SectionServices';
import SectionWork from '@/components/guild/sections/SectionWork';
import SectionAbout from '@/components/guild/sections/SectionAbout';
import SectionProcess from '@/components/guild/sections/SectionProcess';
import SectionTestimonials from '@/components/guild/sections/SectionTestimonials';
import SectionCta from '@/components/guild/sections/SectionCta';

export default function HomePage() {
  return (
    <>
      <ScrollEffects />
      <SmoothScroll />
      <div id="hero">
        <SectionD />
      </div>
      <SectionServices />
      <SectionWork />
      <SectionAbout />
      <SectionProcess />
      <SectionTestimonials />
      <SectionCta />
    </>
  );
}
