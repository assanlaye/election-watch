import { ElectionBento } from "@/components/ElectionBento";
import { Faq } from "@/components/Faq";
import { Features } from "@/components/Features";
import { Hero } from "@/components/Hero";
import { HowItWorks } from "@/components/HowItWorks";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { Why } from "@/components/Why";

export default function HomePage() {
  return (
    <>
      <SiteHeader />
      <main>
        <Hero />
        <Why />
        <ElectionBento />
        <Features />
        <HowItWorks />
        <Faq />
      </main>
      <SiteFooter />
    </>
  );
}
