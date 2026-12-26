import type { Metadata } from "next";
import "./globals.css";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "@/components/ui/sonner";
import { ThemeProvider } from "@/components/theme-provider";

export const metadata: Metadata = {
  title: "NimbusLab | Cloud Control Plane",
  description: "A multi-tenant IaaS simulator for VM placement, lifecycle, and measured billing.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className="dark h-full antialiased"
    >
      <body className="min-h-full flex flex-col"><ThemeProvider attribute="class" defaultTheme="dark" enableSystem={false}><TooltipProvider>{children}<Toaster richColors position="top-right" /></TooltipProvider></ThemeProvider></body>
    </html>
  );
}
