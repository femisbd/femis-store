import { Footer, MiniFooter } from "./Footer";
import { AnnouncementBar, Header } from "./Header";

// footer="mini": one short line instead of the full footer (thank-you page).
export function Shell({ children, footer = "full" }: { children: React.ReactNode; footer?: "full" | "mini" }) {
  return (
    <>
      <AnnouncementBar />
      <Header />
      <main>{children}</main>
      {footer === "full" ? <Footer /> : <MiniFooter />}
    </>
  );
}
