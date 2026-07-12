import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'RealtyCRM — Capture Every Lead. Close More Property Sales.',
  description: 'Real Estate Lead Conversion & Revenue Management Platform by E-Tech Solutions',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="font-manrope antialiased bg-gray-50 text-gray-900">
        {children}
      </body>
    </html>
  );
}
