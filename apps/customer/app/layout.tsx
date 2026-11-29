import type { Metadata } from "next";
import "@fontsource-variable/inter";
import "@fontsource-variable/manrope";
import "@once-ui-system/core/css/tokens.css";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Ravfia | Business payments", template: "%s | Ravfia" },
  description: "Explore Ravfia’s business payments workspace and follow a test request from checkout to activity.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body><a className="skip" href="#main">Skip to content</a>{children}</body></html>;
}
