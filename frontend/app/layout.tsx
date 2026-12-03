import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Studyday — your study planner",
  description: "A calm space to organize subjects, deadlines, and study tasks.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
