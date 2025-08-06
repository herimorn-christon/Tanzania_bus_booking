import './globals.css';
import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import { AuthProvider } from '@/lib/auth';
import Header from '@/components/layout/Header';
import Footer from '@/components/layout/Footer';
import { Toaster } from '@/components/ui/sonner';

const inter = Inter({ subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'TanzaniaBus - Safe & Reliable Bus Travel Across Tanzania',
  description: 'Book bus tickets online across Tanzania. Safe, comfortable, and reliable travel with real-time booking and mobile money payments.',
  keywords: 'Tanzania bus booking, bus tickets Tanzania, Dar es Salaam to Arusha, bus travel Tanzania',
  openGraph: {
    title: 'TanzaniaBus - Safe & Reliable Bus Travel',
    description: 'Book bus tickets online across Tanzania with real-time availability and mobile money payments.',
    type: 'website',
    locale: 'en_US',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className={inter.className}>
        <AuthProvider>
          <div className="min-h-screen flex flex-col">
            <Header />
            <main className="flex-1">
              {children}
            </main>
            <Footer />
          </div>
          <Toaster />
        </AuthProvider>
      </body>
    </html>
  );
}
