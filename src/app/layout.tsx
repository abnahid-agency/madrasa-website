import { inter, solaimanLipi } from "@/fonts/Fonts";
import type { Metadata, Viewport } from "next";
import { SITE, createPageMetadata } from "@/lib/seo";
import { LanguageProvider } from "@/components/language-provider";
import "./globals.css";

export const metadata: Metadata = createPageMetadata({
  title: SITE.title,
  description: SITE.description,
  path: "/",
});

export const viewport: Viewport = {
  themeColor: "#0D4B98",
  width: "device-width",
  initialScale: 1,
};

/**
 * Root layout — intentionally bare.
 *
 * It only provides <html>/<body>, fonts and the (non-visual) language
 * provider. Every visual shell lives in its own route group:
 *
 * - (public)/layout.tsx  → public website chrome (TopBar, SiteHeader,
 *   Navbar, SiteFooter, centered site-frame + tapestry gutters)
 * - admin/layout.tsx     → separate admin application shell (sidebar +
 *   topbar), with its own server-side auth gate
 *
 * The public website chrome must NEVER be rendered here — otherwise it
 * wraps admin pages too.
 */
export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="bn">
      <body className={`${inter.variable} ${solaimanLipi.variable} antialiased`}>
        <LanguageProvider>{children}</LanguageProvider>
      </body>
    </html>
  );
}
