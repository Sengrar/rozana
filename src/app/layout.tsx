import type { Metadata, Viewport } from "next";

import { InstallPromptListener } from "@/components/install-prompt-listener";
import { APP_NAME } from "@/lib/brand";

import "./globals.css";

export const metadata: Metadata = {
  title: { default: APP_NAME, template: `%s · ${APP_NAME}` },
  description:
    "Standing orders, packing lists, delivery and credit ledger for daily-supply wholesalers.",
  applicationName: APP_NAME,
  // iPhone: open full screen when started from the home screen.
  appleWebApp: { capable: true, title: APP_NAME, statusBarStyle: "default" },
};

export const viewport: Viewport = {
  themeColor: "#f6f2e8",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body className="min-h-dvh antialiased">
        {children}
        <InstallPromptListener />
      </body>
    </html>
  );
}
