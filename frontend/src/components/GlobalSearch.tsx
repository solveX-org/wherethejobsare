'use client';

import { useState, useEffect, useRef } from 'react';
import { cityApi } from '@/lib/api';
import * as gtag from '@/lib/gtag';

interface SearchResult {
  cities: {
    type: string;
    slug: string;
    name: string;
    total_jobs: number;
  }[];
  roles: {
    type: string;
    slug: string;
    name: string;
    category: string;
    total_jobs: number;
  }[];
  categories: {
    type: string;
    name: string;
    total_jobs: number;
  }[];
  total_count: number;
}

export default function GlobalSearch() {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);

  // Debounced search
  useEffect(() => {
    if (query.length < 2) {
      setResults(null);
      setIsOpen(false);
      return;
    }

    const timeoutId = setTimeout(async () => {
      setLoading(true);
      try {
        const data = await cityApi.globalSearch(query, 10);
        setResults(data);
        setIsOpen(true);

        // Track search
        gtag.event({
          action: 'search',
          params: { search_term: query },
        });
      } catch (error) {
        console.error('Search error:', error);
        setResults(null);
      } finally {
        setLoading(false);
      }
    }, 300); // 300ms debounce

    return () => clearTimeout(timeoutId);
  }, [query]);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleResultClick = (type: string, slug: string) => {
    setIsOpen(false);
    setQuery('');

    // Track result click
    gtag.event({
      action: 'search_result_click',
      params: { result_type: type, result_slug: slug },
    });

    // Navigate
    if (type === 'city') {
      window.location.href = `/city/${slug}`;
    } else if (type === 'category') {
      window.location.href = `/roles?category=${encodeURIComponent(slug)}`;
    } else {
      window.location.href = `/role/${slug}`;
    }
  };

  return (
    <div ref={searchRef} className="relative w-full max-w-md">
      <div className="relative">
        <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-sm pointer-events-none">
          search
        </span>
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => query.length >= 2 && results && setIsOpen(true)}
          placeholder="Search cities, roles, or categories..."
          className="w-full h-10 pl-10 pr-4 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition-all"
        />
        {loading && (
          <div className="absolute right-3 top-1/2 -translate-y-1/2">
            <div className="animate-spin rounded-full h-4 w-4 border-2 border-slate-300 border-t-primary"></div>
          </div>
        )}
      </div>

      {/* Search Results Dropdown */}
      {isOpen && results && results.total_count > 0 && (
        <div className="absolute top-full mt-2 w-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg shadow-lg max-h-96 overflow-y-auto z-50">
          {/* Cities Section */}
          {results.cities.length > 0 && (
            <div className="p-2">
              <div className="px-3 py-2 text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                Cities
              </div>
              {results.cities.map((city) => (
                <button
                  key={city.slug}
                  onClick={() => handleResultClick('city', city.slug)}
                  className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors text-left"
                >
                  <span className="material-symbols-outlined text-primary text-lg">
                    location_city
                  </span>
                  <div className="flex-1 min-w-0">
                    <div className="font-semibold text-slate-900 dark:text-white text-sm">
                      {city.name}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {city.total_jobs.toLocaleString()} jobs
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}

          {/* Roles Section */}
          {results.roles.length > 0 && (
            <div className="p-2 border-t border-slate-200 dark:border-slate-700">
              <div className="px-3 py-2 text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                Roles
              </div>
              {results.roles.map((role) => (
                <button
                  key={role.slug}
                  onClick={() => handleResultClick('role', role.slug)}
                  className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors text-left"
                >
                  <span className="material-symbols-outlined text-primary text-lg">
                    work
                  </span>
                  <div className="flex-1 min-w-0">
                    <div className="font-semibold text-slate-900 dark:text-white text-sm">
                      {role.name}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {role.category} • {role.total_jobs.toLocaleString()} jobs
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}

          {/* Categories Section */}
          {results.categories.length > 0 && (
            <div className="p-2 border-t border-slate-200 dark:border-slate-700">
              <div className="px-3 py-2 text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                Categories
              </div>
              {results.categories.map((category) => (
                <button
                  key={category.name}
                  onClick={() => handleResultClick('category', category.name)}
                  className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors text-left"
                >
                  <span className="material-symbols-outlined text-primary text-lg">
                    category
                  </span>
                  <div className="flex-1 min-w-0">
                    <div className="font-semibold text-slate-900 dark:text-white text-sm">
                      {category.name}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {category.total_jobs.toLocaleString()} jobs
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* No Results */}
      {isOpen && results && results.total_count === 0 && (
        <div className="absolute top-full mt-2 w-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg shadow-lg p-4 z-50">
          <div className="text-center text-sm text-slate-500 dark:text-slate-400">
            No results found for "{query}"
          </div>
        </div>
      )}
    </div>
  );
}
