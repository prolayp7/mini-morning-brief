import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Mini Morning Brief",
  description: "A factual daily brief for a personal stock watchlist.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
