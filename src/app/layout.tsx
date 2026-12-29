import type { Metadata } from "next";
import { Amiri, Vazirmatn } from "next/font/google";
import "./globals.css";

const amiri = Amiri({
  subsets: ["arabic", "latin"],
  weight: ["400", "700"],
  variable: "--font-amiri",
  display: "swap",
});

const vazirmatn = Vazirmatn({
  subsets: ["arabic", "latin"],
  weight: ["300", "400", "500", "600", "700"],
  variable: "--font-vazirmatn",
  display: "swap",
});

export const metadata: Metadata = {
  title: "تاج و خاکستر — موزه‌ی دیجیتال هخامنشیان",
  description:
    "تجربه‌ی سه‌بعدی و تعاملی از شکوه تا خاکستر شاهنشاهی هخامنشی؛ پاسارگاد، منشور کورش، تخت جمشید و نقش رستم با ذرات شن زنده و شیدرهای WebGL.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="fa"
      dir="rtl"
      className={`${amiri.variable} ${vazirmatn.variable}`}
    >
      <body className="font-sans antialiased bg-[#0e0a07] text-[#f1e6d2] overflow-hidden">
        {children}
      </body>
    </html>
  );
}
