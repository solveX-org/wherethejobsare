'use client';

import { useState, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { cityApi } from '@/lib/api';
import * as gtag from '@/lib/gtag';
import { DEFAULT_CITY_IMAGE, getCityImage, getCityLabel } from '@/lib/cityImages';
import type { City } from '@/types';

export default function CitiesPage() {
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
      <main className="max-w-[1200px] mx-auto px-6 py-8">
        {/* Page Heading */}
        <div className="flex flex-wrap justify-between items-end gap-3 mb-8">
          <div className="flex flex-col gap-2">
            <h1 className="text-4xl font-black tracking-tight text-slate-900 dark:text-white">
              All Cities Directory
            </h1>
            <p className="text-slate-500 dark:text-slate-400 text-base max-w-xl">
              Explore job market insights and opportunities across all supported UK cities. Live data updated daily.
            </p>
          </div>
          <div className="flex gap-2">
            <div className="flex items-center gap-2 bg-slate-100 dark:bg-slate-800 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700">
              <span className="material-symbols-outlined text-primary text-sm">analytics</span>
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {cities.length} Cities | {totalJobs.toLocaleString()}+ Jobs
              </span>
            </div>
          </div>
        </div>

        {/* Search and Filter Bar */}
        <div className="mb-10 bg-white dark:bg-slate-800 p-4 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 flex flex-col md:flex-row gap-4">
          <div className="flex-1">
            <div className="flex w-full h-12 items-stretch rounded-lg overflow-hidden">
              <div className="flex items-center justify-center pl-4 bg-slate-50 dark:bg-slate-900 text-slate-400">
                <span className="material-symbols-outlined">search</span>
              </div>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => handleSearchChange(e.target.value)}
                className="flex-1 px-4 text-slate-900 dark:text-white bg-slate-50 dark:bg-slate-900 border-none focus:outline-none focus:ring-2 focus:ring-primary/50 rounded-r-lg placeholder:text-slate-400"
                placeholder="Search for a city (e.g., Bristol, London, Manchester)..."
              />
            </div>
          </div>

          <div className="flex gap-2">
            <select
              value={sortBy}
              onChange={(e) => handleSortChange(e.target.value as any)}
              className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-white rounded-lg h-12 px-4 focus:ring-2 focus:ring-primary/50 cursor-pointer"
            >
              <option value="jobs">Sort by: Most Jobs</option>
              <option value="alphabetical">Alphabetical (A-Z)</option>
              <option value="salary">Highest Salary</option>
            </select>

            <button
              onClick={() => setShowEmptyCities((prev) => !prev)}
              className={`px-4 h-12 rounded-lg border text-sm font-semibold transition-colors ${
                showEmptyCities
                  ? 'border-primary text-primary bg-primary/10'
                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-900'
              }`}
            >
              {showEmptyCities ? 'Hide Empty Cities' : 'Show Empty Cities'}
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
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
                {paginatedCities.map((city) => (
                  <a
                    key={city.slug}
                    href={`/city/${city.slug}`}
                    onClick={(e) => handleCityClick(e, city.slug)}
                    className="group flex flex-col bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 hover:border-primary/50 hover:shadow-lg transition-all overflow-hidden"
                  >
                    {/* City Image */}
                    <div className="relative w-full aspect-[16/9] overflow-hidden">
                      <img
                        src={getCityImage(city.slug)}
                        alt={city.name}
                        onError={(event) => {
                          event.currentTarget.src = DEFAULT_CITY_IMAGE;
                        }}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent"></div>
                      <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between">
                        <div>
                          <h3 className="text-xl font-bold text-white mb-0.5">{city.name}</h3>
                          <p className="text-xs text-white/80 uppercase tracking-wider font-semibold">
                            {getCityLabel(city.slug)}
                          </p>
                        </div>
                        <span className="material-symbols-outlined text-white/80 group-hover:text-white group-hover:translate-x-1 transition-all">
                          arrow_forward
                        </span>
                      </div>
                    </div>

                    {/* City Stats */}
                    <div className="p-5 space-y-3">
                      <div className="flex justify-between items-center text-sm">
                        <span className="text-slate-600 dark:text-slate-400">Active Jobs</span>
                        <span className="font-bold text-slate-900 dark:text-white">
                          {city.total_jobs.toLocaleString()}
                        </span>
                      </div>

                      {city.top_category && (
                        <div className="flex justify-between items-center text-sm">
                          <span className="text-slate-600 dark:text-slate-400">Top Category</span>
                          <span className="font-semibold text-primary text-xs">
                            {city.top_category}
                          </span>
                        </div>
                      )}

                      {city.median_salary && (
                        <div className="flex justify-between items-center text-sm">
                          <span className="text-slate-600 dark:text-slate-400">Median Salary</span>
                          <span className="font-bold text-slate-900 dark:text-white">
                            £{Math.round(city.median_salary / 1000)}K
                          </span>
                        </div>
                      )}

                      {city.region && (
                        <div className="pt-2 border-t border-slate-100 dark:border-slate-700">
                          <span className="text-xs text-slate-500 dark:text-slate-400">
                            {city.region}
                          </span>
                        </div>
                      )}
                    </div>
                  </a>
                ))}
              </div>
            ) : (
              /* Table View */
              <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">
                {/* Desktop Table */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full">
                    <thead className="bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-700">
                      <tr>
                        <th className="px-6 py-4 text-left text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                          Rank
                        </th>
                        <th className="px-6 py-4 text-left text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                          City & Region
                        </th>
                        <th className="px-6 py-4 text-right text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                          Total Jobs
                        </th>
                        <th className="px-6 py-4 text-left text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                          Top Role
                        </th>
                        <th className="px-6 py-4 text-right text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                          Avg Salary
                        </th>
                        <th className="px-6 py-4 text-center text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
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
                            <div className="flex items-center justify-center w-8 h-8 rounded-full bg-primary/10 text-primary font-bold text-sm">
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
                            <span className="font-bold text-slate-900 dark:text-white">
                              {city.median_salary
                                ? `£${Math.round(city.median_salary / 1000)}K`
                                : 'N/A'}
                            </span>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-center">
                            <a
                              href={`/city/${city.slug}`}
                              onClick={(e) => handleCityClick(e, city.slug)}
                              className="inline-flex items-center gap-1 px-4 py-2 bg-primary hover:bg-primary/90 text-white text-sm font-semibold rounded-lg transition-all"
                            >
                              View Dashboard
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
                        <div className="flex items-center justify-center w-8 h-8 rounded-full bg-primary/10 text-primary font-bold text-sm flex-shrink-0">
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
                                  Avg: <strong className="text-slate-900 dark:text-white">
                                    £{Math.round(city.median_salary / 1000)}K
                                  </strong>
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                        <span className="material-symbols-outlined text-slate-400 flex-shrink-0">
                          arrow_forward
                        </span>
                      </div>
                    </a>
                  ))}
                </div>
              </div>
            )}

            {/* Pagination Controls */}
            {!loading && filteredCities.length > 0 && totalPages > 1 && (
              <div className="mt-8 flex flex-col sm:flex-row items-center justify-between gap-4 bg-white dark:bg-slate-800 p-4 rounded-xl border border-slate-200 dark:border-slate-700">
                {/* Results Counter */}
                <div className="text-sm text-slate-600 dark:text-slate-400">
                  Showing {startIndex + 1}-{Math.min(endIndex, filteredCities.length)} of {filteredCities.length} cities
                </div>

                {/* Page Numbers */}
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handlePageChange(currentPage - 1)}
                    disabled={currentPage === 1}
                    className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-900 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                    aria-label="Previous page"
                  >
                    <span className="material-symbols-outlined text-lg">chevron_left</span>
                  </button>

                  {/* Page number buttons */}
                  {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => {
                    // Show first page, last page, current page, and pages around current
                    const showPage =
                      page === 1 ||
                      page === totalPages ||
                      (page >= currentPage - 1 && page <= currentPage + 1);

                    const showEllipsisBefore = page === currentPage - 2 && currentPage > 3;
                    const showEllipsisAfter = page === currentPage + 2 && currentPage < totalPages - 2;

                    if (!showPage && !showEllipsisBefore && !showEllipsisAfter) {
                      return null;
                    }

                    if (showEllipsisBefore || showEllipsisAfter) {
                      return (
                        <span
                          key={`ellipsis-${page}`}
                          className="px-2 text-slate-400 dark:text-slate-600"
                        >
                          ...
                        </span>
                      );
                    }

                    return (
                      <button
                        key={page}
                        onClick={() => handlePageChange(page)}
                        className={`min-w-[40px] px-3 py-2 rounded-lg transition-all ${
                          page === currentPage
                            ? 'bg-primary text-white font-semibold'
                            : 'border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-900 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {page}
                      </button>
                    );
                  })}

                  <button
                    onClick={() => handlePageChange(currentPage + 1)}
                    disabled={currentPage === totalPages}
                    className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-900 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                    aria-label="Next page"
                  >
                    <span className="material-symbols-outlined text-lg">chevron_right</span>
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
