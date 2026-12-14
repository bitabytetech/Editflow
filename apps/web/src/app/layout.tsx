import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';
import { QueryProvider } from '@/components/providers/QueryProvider';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'BitaByte Studio — Video Editor by BitaByte Technologies',
  description:
    'BitaByte Studio by BitaByte Technologies: privacy-first browser multi-track video editor with Canvas2D compositing, Web Audio mixing, keyframe animation, and zero-upload client-side MP4/WebM export.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} dark`}>
      <body className="min-h-screen bg-[#09090b] text-zinc-100 antialiased selection:bg-indigo-500/30 selection:text-indigo-200">
        <QueryProvider>{children}</QueryProvider>
      </body>
    </html>
  );
}
