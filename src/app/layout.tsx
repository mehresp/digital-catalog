import '@fontsource/vazirmatn/300.css';
import '@fontsource/vazirmatn/400.css';
import '@fontsource/vazirmatn/500.css';
import '@fontsource/vazirmatn/600.css';
import '@fontsource/vazirmatn/700.css';
import '@fontsource/vazirmatn/800.css';
import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'کاتالوگ دیجیتال مبتنی بر QR',
  description: 'سامانه کاتالوگ دیجیتال محصولات با لینک و QR Code ثابت',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fa" dir="rtl">
      <body className="min-h-screen bg-[#060913] text-slate-100 antialiased selection:bg-blue-500/30 selection:text-blue-100">
        {children}
      </body>
    </html>
  );
}
