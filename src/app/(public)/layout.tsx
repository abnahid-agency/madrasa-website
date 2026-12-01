import { TopBar } from "@/components/layout/top-bar";
import { SiteHeader } from "@/components/layout/site-header";
import { Navbar } from "@/components/layout/navbar";
import { SiteFooter } from "@/components/layout/site-footer";

/**
 * Public website layout — owns ALL public chrome. Nothing inside this group
 * leaks into the admin area, because the admin lives in its own `admin/`
 * tree with its own layout.
 */
export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    // One centered white frame for the entire portal: header chrome,
    // page content and footer all live inside it, and the body's
    // decorative tapestry shows in the gutters around it on wide
    // screens (never on top of content).
    <div className="site-frame flex flex-col">
      <TopBar />
      <SiteHeader />
      <Navbar />
      {children}
      <SiteFooter />
    </div>
  );
}
