'use client';

import { useState, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { cityApi } from '@/lib/api';
import * as gtag from '@/lib/gtag';
import { DEFAULT_CITY_IMAGE, getCityImage, getCityLabel } from '@/lib/cityImages';
import type { City } from '@/types';

export default function CitiesPageClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [cities, setCities] = useState<City[]>([]);
  const [filteredCities, setFilteredCities] = useState<City[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string | null>(null);
  const [sortBy, setSortBy] = useState<'jobs' | 'alphabetical' | 'salary'>('jobs');
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');
  const [loading, setLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const [showEmptyCities, setShowEmptyCities] = useState(false);
  const itemsPerPage = 12;

  useEffect(() => {
    // Track page view
    gtag.event({
      action: 'page_view',
      params: { page_title: 'Cities Directory', page_path: '/cities' },
    });
    loadCities();
  }, []);

  useEffect(() => {
    filterAndSortCities();
  }, [cities, searchQuery, sortBy, showEmptyCities, categoryFilter]);

  useEffect(() => {
    const category = searchParams.get('category');
    if (category) {
      setCategoryFilter(category);
      setCurrentPage(1);
    }
  }, [searchParams]);

  const loadCities = async () => {
    try {
      const data = await cityApi.getCities();
      setCities(data);
      setFilteredCities(data);
    } catch (error) {
      console.error('Error loading cities:', error);
    } finally {
      setLoading(false);
    }
  };

  const filterAndSortCities = () => {
    let result = [...cities];

    // Filter by search query
    if (searchQuery) {
      result = result.filter((city) =>
        city.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        city.region?.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }

    // Filter by category
    if (categoryFilter) {
      result = result.filter((city) => city.top_category === categoryFilter);
    }

    // Hide empty cities by default
    if (!showEmptyCities) {
      result = result.filter((city) => city.total_jobs > 0);
    }

    // Sort
    switch (sortBy) {
      case 'jobs':
        result.sort((a, b) => b.total_jobs - a.total_jobs);
        break;
      case 'alphabetical':
        result.sort((a, b) => a.name.localeCompare(b.name));
        break;
      case 'salary':
        result.sort((a, b) => (b.median_salary || 0) - (a.median_salary || 0));
        break;
    }

    setFilteredCities(result);
  };

  const handleCityClick = (e: React.MouseEvent, citySlug: string) => {
    e.preventDefault();
    gtag.event({
      action: 'view_city_insights',
      params: { city_name: citySlug, source: 'cities_directory' },
    });
    router.push(`/city/${citySlug}`);
  };

  const handleViewModeChange = (mode: 'grid' | 'table') => {
    setViewMode(mode);
    gtag.event({
      action: 'change_view_mode',
      params: { view_mode: mode, page: 'cities_directory' },
    });
  };

  const handleSearchChange = (query: string) => {
    setSearchQuery(query);
    setCategoryFilter(null);
    setCurrentPage(1); // Reset to first page on search
    if (query) {
      gtag.event({
        action: 'search_cities',
        params: { search_query: query },
      });
    }
  };

  const handleSortChange = (sort: 'jobs' | 'alphabetical' | 'salary') => {
    setSortBy(sort);
    setCurrentPage(1); // Reset to first page on sort change
    gtag.event({
      action: 'sort_cities',
      params: { sort_by: sort },
    });
  };

  const handleCategoryClear = () => {
    setCategoryFilter(null);
    setCurrentPage(1);
  };

  const totalJobs = cities.reduce((sum, city) => sum + city.total_jobs, 0);

  // Pagination logic
  const totalPages = Math.ceil(filteredCities.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const paginatedCities = filteredCities.slice(startIndex, endIndex);

  const handlePageChange = (page: number) => {
    setCurrentPage(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    gtag.event({
      action: 'change_page',
      params: { page, total_pages: totalPages },
    });
  };

  return (
    <div className="min-h-screen bg-background-light dark:bg-background-dark">
      <main className="max-w-[1280px] mx-auto px-6 py-12 md:py-16">
        {/* Page Heading */}
        <div className="flex flex-wrap justify-between items-end gap-3 mb-8">
          <div className="flex flex-col gap-3">
            <h1 className="text-4xl md:text-6xl font-extrabold tracking-tight text-ink dark:text-white">
              Every city we track.
            </h1>
            <p className="text-ink-2 dark:text-slate-400 text-lg max-w-xl">
              Compare vacancies, pay and top categories across UK cities. Data from Adzuna, updated daily.
            </p>
          </div>
          <div className="flex gap-2">
            <p className="text-sm text-ink-2 dark:text-slate-400">
              <strong className="text-ink dark:text-white">{cities.length}</strong> cities ·{' '}
              <strong className="text-ink dark:text-white">{totalJobs.toLocaleString()}</strong> jobs
            </p>
          </div>
        </div>

        {/* Search and Filter Bar */}
        <div className="mb-10 bg-white dark:bg-slate-800 p-3 rounded-2xl border border-slate-200 dark:border-slate-700 flex flex-col md:flex-row gap-4">
          <div className="flex-1">
            <div className="flex w-full h-12 items-stretch rounded-xl overflow-hidden">
              <div className="flex items-center justify-center pl-4 bg-slate-50 dark:bg-slate-900 text-slate-400">
                <span className="material-symbols-outlined">search</span>
              </div>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => handleSearchChange(e.target.value)}
                className="flex-1 px-4 text-slate-900 dark:text-white bg-slate-50 dark:bg-slate-900 border-none focus:outline-none focus:ring-2 focus:ring-primary/50 rounded-r-lg placeholder:text-slate-400"
                placeholder="Search for a city"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <select
              value={sortBy}
              onChange={(e) => handleSortChange(e.target.value as any)}
              className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-white rounded-xl h-12 px-4 focus:ring-2 focus:ring-primary/50 cursor-pointer w-full sm:w-auto"
            >
              <option value="jobs">Sort by: Most Jobs</option>
              <option value="alphabetical">Alphabetical (A-Z)</option>
              <option value="salary">Highest Salary</option>
            </select>

            <button
              onClick={() => setShowEmptyCities((prev) => !prev)}
              className={`px-4 h-12 rounded-xl border text-sm font-semibold transition-colors whitespace-nowrap flex-1 sm:flex-none ${
                showEmptyCities
                  ? 'border-primary text-primary bg-primary/10'
                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-900'
              }`}
            >
              {showEmptyCities ? 'Hide empty' : 'Show empty'}
            </button>

            {/* View Mode Toggle */}
            <div className="flex items-center gap-1 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg p-1">
              <button
                onClick={() => handleViewModeChange('grid')}
                className={`px-3 h-10 rounded-md transition-all ${
                  viewMode === 'grid'
                    ? 'bg-primary text-white'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
                aria-label="Grid view"
              >
                <span className="material-symbols-outlined text-xl">grid_view</span>
              </button>
              <button
                onClick={() => handleViewModeChange('table')}
                className={`px-3 h-10 rounded-md transition-all ${
                  viewMode === 'table'
                    ? 'bg-primary text-white'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
                aria-label="Table view"
              >
                <span className="material-symbols-outlined text-xl">table_rows</span>
              </button>
            </div>
          </div>
        </div>

        {/* Cities Display */}
        {categoryFilter && (
          <div className="mb-6 flex items-center gap-3">
            <div className="text-sm text-slate-500 dark:text-slate-400">Category filter:</div>
            <button
              onClick={handleCategoryClear}
              className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-sm font-semibold text-primary"
            >
              {categoryFilter}
              <span className="material-symbols-outlined text-base">close</span>
            </button>
          </div>
        )}

        {loading ? (
          <div className="flex items-center justify-center py-20">
            <div className="text-center">
              <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-primary mb-4"></div>
              <div className="text-lg text-slate-600 dark:text-slate-400">Loading cities...</div>
            </div>
          </div>
        ) : (
          <>
            {filteredCities.length === 0 ? (
              <div className="text-center py-20">
                <span className="material-symbols-outlined text-6xl text-slate-300 dark:text-slate-700 mb-4">
                  search_off
                </span>
                <h3 className="text-xl font-bold text-slate-900 dark:text-white mb-2">
                  No cities found
                </h3>
                <p className="text-slate-500 dark:text-slate-400">
                  Try adjusting your search or filters
                </p>
              </div>
            ) : viewMode === 'grid' ? (
              /* Grid View */
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
                {paginatedCities.map((city) => (
                  <a
                    key={city.slug}
                    href={`/city/${city.slug}`}
                    onClick={(e) => handleCityClick(e, city.slug)}
                    className="group relative block aspect-[4/5] overflow-hidden rounded-3xl bg-slate-200"
                  >
                    <img
                      src={getCityImage(city.slug)}
                      alt={city.name}
                      onError={(event) => { event.currentTarget.src = DEFAULT_CITY_IMAGE; }}
                      className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/10 to-transparent" />
                    <div className="absolute inset-x-0 bottom-0 p-7 text-white">
                      <p className="text-xs font-semibold uppercase tracking-wider text-white/70 mb-1">{getCityLabel(city.slug)}</p>
                      <h3 className="text-3xl font-extrabold mb-4">{city.name}</h3>
                      <div className="flex gap-6 text-sm">
                        <div><p className="text-white/60 text-xs">Jobs</p><p className="font-bold">{city.total_jobs.toLocaleString()}</p></div>
                        {city.median_salary && <div><p className="text-white/60 text-xs">Median</p><p className="font-bold">£{Math.round(city.median_salary / 1000)}K</p></div>}
                        {city.top_category && <div className="min-w-0"><p className="text-white/60 text-xs">Top category</p><p className="font-bold truncate">{city.top_category.replace(' Jobs', '')}</p></div>}
                      </div>
                    </div>
                  </a>
                ))}
              </div>
            ) : (
              /* Table View */
              <div className="bg-white dark:bg-slate-800 rounded-3xl border border-slate-200 dark:border-slate-700 overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-700">
                    <thead>
                      <tr>
                        <th className="px-6 py-4 text-left text-xs font-semibold text-slate-400 uppercase tracking-wider">
                          #
                        </th>
                        <th className="px-6 py-4 text-left text-xs font-semibold text-slate-400 uppercase tracking-wider">
                          City & Region
                        </th>
                        <th className="px-6 py-4 text-right text-xs font-semibold text-slate-400 uppercase tracking-wider">
                          Total Jobs
                        </th>
                        <th className="px-6 py-4 text-left text-xs font-semibold text-slate-400 uppercase tracking-wider">
                          Top Role
                        </th>
                        <th className="px-6 py-4 text-right text-xs font-semibold text-slate-400 uppercase tracking-wider">
                          Avg Salary
                        </th>
                        <th className="px-6 py-4 text-center text-xs font-semibold text-slate-400 uppercase tracking-wider">
                          Action
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                      {paginatedCities.map((city, index) => (
                        <tr
                          key={city.slug}
                          className="hover:bg-slate-50 dark:hover:bg-slate-900/50 transition-colors cursor-pointer"
                          onClick={(e) => {
                            e.preventDefault();
                            handleCityClick(e as any, city.slug);
                          }}
                        >
                          <td className="px-6 py-4 whitespace-nowrap">
                            <div className="flex items-center justify-center w-8 h-8 rounded-full text-accent font-bold text-sm">
                              {startIndex + index + 1}
                            </div>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            <div className="flex items-center gap-3">
                              <img
                                src={getCityImage(city.slug)}
                                alt={city.name}
                                onError={(event) => {
                                  event.currentTarget.src = DEFAULT_CITY_IMAGE;
                                }}
                                className="w-12 h-12 rounded-lg object-cover"
                              />
                              <div>
                                <div className="font-bold text-slate-900 dark:text-white">
                                  {city.name}
                                </div>
                                <div className="text-xs text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                                  {getCityLabel(city.slug)} • {city.region || 'UK'}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-right">
                            <span className="font-bold text-slate-900 dark:text-white">
                              {city.total_jobs.toLocaleString()}
                            </span>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-primary/10 text-primary">
                              {city.top_category || 'N/A'}
                            </span>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-right">
                            {city.median_salary ? (
                              <span className="font-bold text-slate-900 dark:text-white">
                                £{Math.round(city.median_salary / 1000)}K
                              </span>
                            ) : (
                              <span className="text-slate-400">N/A</span>
                            )}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-center">
                            <a
                              href={`/city/${city.slug}`}
                              onClick={(e) => handleCityClick(e, city.slug)}
                              className="inline-flex items-center gap-1 px-4 py-2 border border-slate-200 dark:border-slate-700 hover:border-primary hover:text-primary text-sm font-semibold rounded-xl transition-colors"
                            >
                              View report
                              <span className="material-symbols-outlined text-base">arrow_forward</span>
                            </a>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Card View */}
                <div className="md:hidden divide-y divide-slate-200 dark:divide-slate-700">
                  {paginatedCities.map((city, index) => (
                    <a
                      key={city.slug}
                      href={`/city/${city.slug}`}
                      onClick={(e) => handleCityClick(e, city.slug)}
                      className="block p-4 hover:bg-slate-50 dark:hover:bg-slate-900/50 transition-colors"
                    >
                      <div className="flex items-start gap-3">
                        <div className="flex items-center justify-center w-8 h-8 rounded-full text-accent font-bold text-sm flex-shrink-0">
                          {startIndex + index + 1}
                        </div>
                        <img
                          src={getCityImage(city.slug)}
                          alt={city.name}
                          onError={(event) => {
                            event.currentTarget.src = DEFAULT_CITY_IMAGE;
                          }}
                          className="w-16 h-16 rounded-lg object-cover flex-shrink-0"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="font-bold text-slate-900 dark:text-white mb-1">
                            {city.name}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400 mb-2">
                            {getCityLabel(city.slug)} • {city.region || 'UK'}
                          </div>
                          <div className="flex flex-wrap gap-2 text-xs">
                            <span className="text-slate-600 dark:text-slate-400">
                              <strong className="text-slate-900 dark:text-white">
                                {city.total_jobs.toLocaleString()}
                              </strong>{' '}
                              jobs
                            </span>
                            <span className="text-slate-600 dark:text-slate-400">•</span>
                            <span className="text-slate-600 dark:text-slate-400">
                              Top: <strong className="text-primary">{city.top_category || 'N/A'}</strong>
                            </span>
                            {city.median_salary && (
                              <>
                                <span className="text-slate-600 dark:text-slate-400">•</span>
                                <span className="text-slate-600 dark:text-slate-400">
                                  £{Math.round(city.median_salary / 1000)}K
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                    </a>
                  ))}
                </div>
              </div>
            )}

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex justify-center gap-2 mt-8">
                {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
                  <button
                    key={page}
                    onClick={() => handlePageChange(page)}
                    className={`px-4 py-2 rounded-full text-sm font-semibold transition-all ${
                      currentPage === page
                        ? 'bg-primary text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    {page}
                  </button>
                ))}
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
