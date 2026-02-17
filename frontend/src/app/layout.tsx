import type { Metadata } from 'next';
import Script from 'next/script';
import Link from 'next/link';
import Image from 'next/image';
import { GA_MEASUREMENT_ID } from '@/lib/gtag';
import Analytics from '@/components/Analytics';
import Navigation from '@/components/Navigation';
import './globals.css';

export const metadata: Metadata = {
  title: 'WhereTheJobsAre - Find the Best Cities for Your Career',
  description: 'Discover which UK cities have the most demand for your role',
  icons: {
    icon: [
      { url: '/favicon-16x16.png', sizes: '16x16', type: 'image/png' },
      { url: '/favicon-32x32.png', sizes: '32x32', type: 'image/png' },
    ],
    apple: { url: '/apple-touch-icon.png' },
    other: [
      { rel: 'manifest', url: '/site.webmanifest' },
    ],
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* Prevent flash of incorrect theme */}
        <script
          dangerouslySetInnerHTML={{
            __html: `
              try {
                const theme = localStorage.getItem('theme');
                if (theme) {
                  document.documentElement.classList.toggle('dark', theme === 'dark');
                } else {
                  const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
                  document.documentElement.classList.toggle('dark', prefersDark);
                }
              } catch (e) {}
            `,
          }}
        />
      </head>
      {/* Google Analytics */}
      {GA_MEASUREMENT_ID && (
        <>
          <Script
            src={`https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`}
            strategy="afterInteractive"
          />
          <Script id="gtag-init" strategy="afterInteractive">
            {`
              window.dataLayer = window.dataLayer || [];
              function gtag(){dataLayer.push(arguments);}
              window.gtag = gtag;
              gtag('js', new Date());
              gtag('config', '${GA_MEASUREMENT_ID}', {
                page_path: window.location.pathname
              });
            `}
          </Script>
        </>
      )}
      <body className="bg-background-light dark:bg-background-dark text-slate-900 dark:text-white transition-colors duration-300">
        <Analytics />
        <Navigation />
        <main>{children}</main>

        {/* Footer */}
        <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 py-16 mt-20">
          <div className="max-w-[1280px] mx-auto px-6">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-12 mb-12">
              <div className="md:col-span-2">
                <div className="flex items-center gap-2 mb-6">
                  <Link href="/" className="hover:opacity-80 transition-opacity">
                    <Image src="/logo.png" alt="WhereTheJobsAre" width={220} height={32} className="h-8 w-auto" />
                  </Link>
                </div>
                <p className="text-slate-500 dark:text-slate-400 max-w-[400px] mb-6 leading-relaxed">
                  Real-time UK job market insights. Empowering job seekers with data-driven city and role intelligence.
                </p>
              </div>

              <div>
                <h4 className="font-bold mb-6 text-slate-900 dark:text-white">Coverage</h4>
                <ul className="space-y-4 text-sm text-slate-500 dark:text-slate-400">
                  <li><a className="hover:text-primary transition-colors" href="#">London</a></li>
                  <li><a className="hover:text-primary transition-colors" href="#">Manchester</a></li>
                  <li><a className="hover:text-primary transition-colors" href="#">Birmingham</a></li>
                  <li><a className="hover:text-primary transition-colors" href="#">All Cities</a></li>
                </ul>
              </div>

              <div>
                <h4 className="font-bold mb-6 text-slate-900 dark:text-white">Company</h4>
                <ul className="space-y-4 text-sm text-slate-500 dark:text-slate-400">
                  <li><a className="hover:text-primary transition-colors" href="#">About</a></li>
                  <li><a className="hover:text-primary transition-colors" href="#">Methodology</a></li>
                  <li><a className="hover:text-primary transition-colors" href="#">Contact</a></li>
                </ul>
              </div>
            </div>

            <div className="pt-8 border-t border-slate-200 dark:border-slate-800 flex flex-col md:flex-row justify-between items-center gap-6">
              <p className="text-xs text-slate-400">
                © 2026 WhereTheJobsAre. All Rights Reserved. Product of solveX. Data sources: adzuana.com
              </p>
              <div className="flex items-center gap-6 text-xs text-slate-400">
                <span className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-500"></span> Live Status
                </span>
              </div>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
