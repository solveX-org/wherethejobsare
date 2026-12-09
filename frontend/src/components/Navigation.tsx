'use client';

import { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import ThemeToggle from './ThemeToggle';
import GlobalSearch from './GlobalSearch';

export default function Navigation() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-50 w-full border-b border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-background-dark/80 backdrop-blur-md">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6">
        {/* Main Navigation Bar */}
        <div className="h-16 flex items-center justify-between gap-4">
          {/* Logo */}
          <div className="flex items-center gap-2 flex-shrink-0">
            <Link href="/" className="flex items-center gap-2 hover:opacity-80 transition-opacity">
              <Image src="/logo.png" alt="WhereTheJobsAre" width={220} height={32} className="h-8 w-auto" priority />
            </Link>
          </div>

          {/* Desktop Search - Hidden on small mobile, shown on tablet+ */}
          <div className="hidden sm:flex flex-1 justify-center max-w-md">
            <GlobalSearch />
          </div>

          {/* Right Side: Burger + Theme Toggle */}
          <div className="flex items-center gap-3">
            {/* Desktop Navigation Links */}
            <nav className="hidden md:flex items-center gap-6">
              <a className="text-sm font-medium hover:text-primary transition-colors" href="/cities">
                Cities
              </a>
              <a className="text-sm font-medium hover:text-primary transition-colors" href="/compare">
                Compare
              </a>
              <a className="text-sm font-medium hover:text-primary transition-colors" href="/methodology">
                Methodology
              </a>
            </nav>

            {/* Mobile Burger Menu Button */}
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="md:hidden p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              aria-label="Toggle menu"
            >
              <span className="material-symbols-outlined text-slate-700 dark:text-slate-300">
                {mobileMenuOpen ? 'close' : 'menu'}
              </span>
            </button>

            <ThemeToggle />
          </div>
        </div>

        {/* Mobile Search Bar - Shown below main nav on small screens */}
        <div className="sm:hidden pb-3">
          <GlobalSearch />
        </div>
      </div>

      {/* Mobile Menu Dropdown */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-background-dark">
          <nav className="max-w-[1280px] mx-auto px-4 py-4 flex flex-col gap-2">
            <a
              href="/cities"
              onClick={() => setMobileMenuOpen(false)}
              className="px-4 py-3 rounded-lg text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <span className="flex items-center gap-3">
                <span className="material-symbols-outlined text-lg">location_city</span>
                Cities
              </span>
            </a>
            <a
              href="/compare"
              onClick={() => setMobileMenuOpen(false)}
              className="px-4 py-3 rounded-lg text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <span className="flex items-center gap-3">
                <span className="material-symbols-outlined text-lg">compare_arrows</span>
                Compare
              </span>
            </a>
            <a
              href="/methodology"
              onClick={() => setMobileMenuOpen(false)}
              className="px-4 py-3 rounded-lg text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <span className="flex items-center gap-3">
                <span className="material-symbols-outlined text-lg">menu_book</span>
                Methodology
              </span>
            </a>
          </nav>
        </div>
      )}
    </header>
  );
}
