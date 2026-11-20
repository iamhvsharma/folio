import type { Metadata, Viewport } from "next";
import { Geist, Newsreader } from "next/font/google";
import { Toaster } from "sonner";
import { InlineScript } from "@/components/inline-script";
import { ServiceWorkerRegister } from "@/components/sw-register";
import { TimeZoneSync } from "@/components/theme";
import "./globals.css";

const geist = Geist({ variable: "--font-geist", subsets: ["latin"] });
const newsreader = Newsreader({
  variable: "--font-newsreader",
  subsets: ["latin"],
  style: ["normal", "italic"],
  axes: ["opsz"],
});

export const metadata: Metadata = {
  title: { default: "Folio — read more, every day", template: "%s · Folio" },
  description: "A calm reading tracker: daily goals, streaks, focus sessions and a finish-date for every book.",
  applicationName: "Folio",
  appleWebApp: { capable: true, title: "Folio", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#FAF8F5" },
    { media: "(prefers-color-scheme: dark)", color: "#141210" },
  ],
};

// Applies the saved theme (light / dark / system) before first paint.
const themeScript = `try{var t=localStorage.getItem("folio-theme")||"system";var d=t==="dark"||(t==="system"&&matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.classList.toggle("dark",d);var a=localStorage.getItem("folio-accent");if(a)document.documentElement.dataset.accent=a}catch(e){}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geist.variable} ${newsreader.variable}`} suppressHydrationWarning>
      <head>
        <InlineScript html={themeScript} />
      </head>
      <body className="min-h-dvh">
        {children}
        <TimeZoneSync />
        <ServiceWorkerRegister />
        <Toaster
          position="bottom-center"
          toastOptions={{
            classNames: {
              toast: "!bg-popover !text-popover-foreground !border-border !shadow-pop !rounded-xl !font-sans",
              description: "!text-muted-foreground",
              actionButton: "!bg-primary !text-primary-foreground !rounded-md !font-medium",
            },
          }}
        />
      </body>
    </html>
  );
}
