import type { ReactNode } from "react";
import {
  Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle,
} from "@/components/ui/card";

function Root({ children, className = "w-full max-w-lg" }: { children: ReactNode; className?: string }) {
  return <Card className={className}>{children}</Card>;
}

function Header({ title, description }: { title: string; description: string }) {
  return (
    <CardHeader className="text-center">
      <CardTitle className="text-2xl font-bold">{title}</CardTitle>
      <CardDescription>{description}</CardDescription>
    </CardHeader>
  );
}

function Body({ children }: { children: ReactNode }) {
  return <CardContent>{children}</CardContent>;
}

function Footer({ children }: { children: ReactNode }) {
  return <CardFooter className="flex flex-col gap-4">{children}</CardFooter>;
}

export const AuthCard = { Root, Header, Body, Footer };
