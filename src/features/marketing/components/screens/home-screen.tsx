"use client";

import Navbar from "@/features/marketing/components/navbar";
import Hero from "@/features/marketing/components/hero";
import About from "@/features/marketing/components/about";
import PlansSummary from "@/features/marketing/components/plans-summary";
import Footer from "@/features/marketing/components/footer";

export default function HomePage() {
  return (
    <main className="flex min-h-screen flex-col bg-background text-foreground">
      <Navbar />

      <Hero />

      <About />

      <PlansSummary />

      <Footer />
    </main>
  );
}
