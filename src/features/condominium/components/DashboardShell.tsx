"use client";

import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Menu } from "lucide-react";

/** Client interaction wraps server-rendered heading and content slots. */
export function DashboardShell({ sidebar, heading, children }: {
  sidebar: ReactNode;
  heading: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-screen">
      <div className="hidden md:block">{sidebar}</div>
      <main className="flex-1">
        <header className="flex items-center p-4 border-b md:hidden sticky top-0 bg-background z-10">
          <Sheet>
            <SheetTrigger asChild>
              <Button variant="outline" size="icon">
                <Menu className="h-5 w-5" />
                <span className="sr-only">Abrir menu</span>
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="flex flex-col p-0 w-64">
              <div className="sr-only">
                <SheetTitle>Menu de Navegação</SheetTitle>
                <SheetDescription>Ferramentas do condomínio</SheetDescription>
              </div>
              {sidebar}
            </SheetContent>
          </Sheet>
          {heading}
        </header>
        <section className="p-4 md:p-6 space-y-6">{children}</section>
      </main>
    </div>
  );
}
