import InitColorSchemeScript from "@mui/material/InitColorSchemeScript";
import type { Metadata } from "next";
import { headers } from "next/headers";
import Script from "next/script";
import type { ReactNode } from "react";

import { SkipLink } from "@/components/layout/SkipLink";
import { getPublicEnv } from "@/utils/env";

import "./globals.css";
import { AppProviders } from "./providers";

export const metadata: Metadata = {
  alternates: {
    canonical: "/",
  },
  metadataBase: new URL(getPublicEnv().NEXT_PUBLIC_SITE_URL),
  title: {
    default: "Thư viện UIT",
    template: "%s | Thư viện UIT",
  },
  description:
    "Tra cứu sách theo tên, tác giả hoặc thể loại và xem số cuốn có thể mượn tại Thư viện UIT.",
  openGraph: {
    type: "website",
    siteName: "Thư viện UIT",
    locale: "vi_VN",
  },
  twitter: {
    card: "summary_large_image",
  },
};

interface RootLayoutProps {
  children: ReactNode;
}

export default async function RootLayout({ children }: RootLayoutProps) {
  const nonce = (await headers()).get("x-nonce") ?? undefined;

  return (
    <html lang="vi" data-scroll-behavior="smooth" suppressHydrationWarning>
      <body>
        {nonce ? (
          <Script id="runtime-style-nonce" nonce={nonce} strategy="beforeInteractive">
            {`window.__nonce__=${JSON.stringify(nonce)};`}
          </Script>
        ) : null}
        <SkipLink />
        <InitColorSchemeScript attribute="class" defaultMode="system" nonce={nonce} />
        <AppProviders nonce={nonce}>{children}</AppProviders>
      </body>
    </html>
  );
}
