import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "AI SMM",
  description: "Autonomous multi-business social media marketing platform",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
