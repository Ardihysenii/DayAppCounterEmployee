import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Hyseni Payroll Days",
  description: "Mobile-friendly payroll and day counter for the Hyseni team.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
