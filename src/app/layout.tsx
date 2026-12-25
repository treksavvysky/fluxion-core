import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';
import Sidebar from '@/components/Sidebar';
import styles from '@/components/layout.module.css';
import CommandPalette from '@/components/CommandPalette';
import { isOperator } from '@/lib/session';

const inter = Inter({ subsets: ['latin'], variable: '--font-sans' });

// Every view reads live tracker state from Postgres; never serve a
// build-time prerender. Also keeps `next build` from needing DB access.
export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Fluxion Core',
  description: 'High-performance project management dashboard',
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const signedIn = await isOperator();
  return (
    <html lang="en" className={inter.variable}>
      <body>
        <div className={styles.appContainer}>
          {signedIn && <Sidebar />}
          <main className={styles.mainContent}>
            {children}
          </main>
          {signedIn && <CommandPalette />}
        </div>
      </body>
    </html>
  );
}
