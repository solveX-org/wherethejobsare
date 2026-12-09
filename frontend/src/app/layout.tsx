import type { Metadata } from 'next';
import Script from 'next/script';
import { Manrope } from 'next/font/google';
import Link from 'next/link';
import Image from 'next/image';
import { GA_MEASUREMENT_ID } from '@/lib/gtag';
import Analytics from '@/components/Analytics';
import Navigation from '@/components/Navigation';
import './globals.css';

const manrope = Manrope({ subsets: ['latin'], variable: '--font-manrope', display: 'swap' });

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
    <html lang="en" suppressHydrationWarning className={manrope.variable}>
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
      <body className="bg-background-light dark:bg-background-dark text-ink dark:text-white transition-colors duration-300">
        <Analytics />
        <Navigation />
        <main>{children}</main>

        {/* Footer */}
        <footer className="bg-ink text-white mt-24">
          <div className="max-w-[1280px] mx-auto px-6 pt-16 pb-10">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-10 mb-14">
              <div className="col-span-2">
                <Link href="/" className="inline-block hover:opacity-80 transition-opacity mb-5">
                  <Image src="/logo.png" alt="WhereTheJobsAre" width={220} height={32} className="h-8 w-auto" />
                </Link>
                <p className="text-white/60 max-w-[380px] leading-relaxed">
                  UK job market data by city and role: vacancies, salaries and hiring growth, from live job adverts.
                </p>
              </div>
              <div>
                <h4 className="text-sm font-semibold mb-5">Explore</h4>
                <ul className="space-y-3 text-sm text-white/60">
                  <li><a className="hover:text-white transition-colors" href="/cities">All cities</a></li>
                  <li><a className="hover:text-white transition-colors" href="/compare">Compare cities</a></li>
                  <li><a className="hover:text-white transition-colors" href="/city/london">London</a></li>
                  <li><a className="hover:text-white transition-colors" href="/city/manchester">Manchester</a></li>
                </ul>
              </div>
              <div>
                <h4 className="text-sm font-semibold mb-5">About the data</h4>
                <ul className="space-y-3 text-sm text-white/60">
                  <li><a className="hover:text-white transition-colors" href="/methodology">Methodology</a></li>
                  <li><a className="hover:text-white transition-colors" href="https://www.adzuna.co.uk" target="_blank" rel="noopener noreferrer">Adzuna</a></li>
                </ul>
              </div>
            </div>
            <div className="pt-6 border-t border-white/10 flex flex-col sm:flex-row justify-between gap-3 text-xs text-white/40">
              <p>© 2026 WhereTheJobsAre. A solveX product.</p>
              <p>Figures are based on advertised jobs and are indicative, not official statistics.</p>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
