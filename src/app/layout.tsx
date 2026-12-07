import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Company Workspace",
  description: "Company profiles and workflow documentation workspace"
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
