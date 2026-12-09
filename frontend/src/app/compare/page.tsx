'use client';

import { useState, useEffect } from 'react';
import { cityApi } from '@/lib/api';
import * as gtag from '@/lib/gtag';
import { DEFAULT_CITY_IMAGE, getCityImage, getCityLabel } from '@/lib/cityImages';
import { exportCityComparisonToExcel, exportCityComparisonToPDF } from '@/lib/exportUtils';
import type { City, CompareData } from '@/types';

export default function ComparePage() {
  const [cities, setCities] = useState<City[]>([]);
  const [selectedCities, setSelectedCities] = useState<string[]>(['', '']);
  const [cityData, setCityData] = useState<Map<string, any>>(new Map());
  const [compareData, setCompareData] = useState<CompareData | null>(null);
  const [loading, setLoading] = useState(false);
  const [filterRole, setFilterRole] = useState<string>('');
  const MAX_CITIES = 5;

  useEffect(() => {
    // Track page view
    gtag.event({
      action: 'page_view',
      params: { page_title: 'City Comparison', page_path: '/compare' },
    });
    loadCities();
  }, []);

  const loadCities = async () => {
    try {
      const data = await cityApi.getCities();
      setCities(data);
      if (data.length >= 2) {
        setSelectedCities([data[0].slug, data[1].slug]);
      }
    } catch (error) {
      console.error('Error loading cities:', error);
    }
  };

  const addCity = () => {
    if (selectedCities.length < MAX_CITIES) {
      setSelectedCities([...selectedCities, '']);
    }
  };

  const removeCity = (index: number) => {
    if (selectedCities.length > 2) {
      const newCities = selectedCities.filter((_, i) => i !== index);
      setSelectedCities(newCities);
      // Remove data for removed city
      const citySlug = selectedCities[index];
      if (citySlug) {
        const newData = new Map(cityData);
        newData.delete(citySlug);
        setCityData(newData);
      }
    }
  };

  const updateCity = (index: number, citySlug: string) => {
    const newCities = [...selectedCities];
    newCities[index] = citySlug;
    setSelectedCities(newCities);

    gtag.event({
      action: 'select_comparison_city',
      params: { city: citySlug, position: index },
    });
  };

  const loadCityData = async (citySlug: string) => {
    if (!citySlug) return;

    try {
      const [detail, rolesData] = await Promise.all([
        cityApi.getCityDetail(citySlug),
        cityApi.getCityRoles(citySlug, { limit: 100 }),
      ]);

      setCityData(prev => {
        const newData = new Map(prev);
        newData.set(citySlug, {
          slug: citySlug,
          name: detail.name,
          total_jobs: detail.kpis.total_jobs,
          top_roles: rolesData,
        });
        return newData;
      });
    } catch (error) {
      console.error(`Error loading data for ${citySlug}:`, error);
    }
  };

  useEffect(() => {
    const validCities = selectedCities.filter(c => c);
    if (validCities.length >= 2) {
      setLoading(true);
      Promise.all(validCities.map(city => loadCityData(city)))
        .finally(() => setLoading(false));

      // Track comparison
      gtag.event({
        action: 'compare_cities',
        params: { cities: validCities.join(','), count: validCities.length },
      });
    }
  }, [selectedCities.join(',')]);

  return (
    <div className="min-h-screen bg-background-light dark:bg-background-dark">
      <main className="flex-1 flex flex-col items-center py-12 md:py-16 px-6 max-w-[1280px] mx-auto w-full">
        {/* Page Heading */}
        <div className="flex flex-col gap-3 w-full mb-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="text-ink dark:text-white text-4xl md:text-6xl font-extrabold leading-tight tracking-tight">
                Compare cities
              </h1>
              <p className="text-slate-500 dark:text-slate-400 text-lg font-normal leading-normal mt-2">
                Pick up to five cities and see vacancies, pay and top roles side by side.
              </p>
            </div>
            {cityData.size >= 2 && (
              <button
                onClick={() => {
                  const citiesToExport = Array.from(cityData.values()).map(city => ({
                    name: city.name,
                    slug: city.slug,
                    total_jobs: city.total_jobs,
                    top_roles: city.top_roles,
                  }));
                  exportCityComparisonToExcel(citiesToExport);
                  gtag.event({
                    action: 'export_comparison',
                    params: { cities: selectedCities.join(','), format: 'excel' },
                  });
                }}
                className="flex-shrink-0 flex items-center gap-2 px-4 py-2.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-ink dark:text-white font-semibold text-sm rounded-xl hover:border-primary hover:text-primary transition-colors"
              >
                <span className="material-symbols-outlined text-lg">download</span>
                Export Excel
              </button>
            )}
            {cityData.size >= 2 && (
              <button
                onClick={() => {
                  const citiesToExport = Array.from(cityData.values()).map(city => ({
                    name: city.name,
                    slug: city.slug,
                    total_jobs: city.total_jobs,
                    top_roles: city.top_roles,
                  }));
                  exportCityComparisonToPDF(citiesToExport);
                  gtag.event({
                    action: 'export_comparison',
                    params: { cities: selectedCities.join(','), format: 'pdf' },
                  });
                }}
                className="flex-shrink-0 flex items-center gap-2 px-4 py-2.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-ink dark:text-white font-semibold text-sm rounded-xl hover:border-primary hover:text-primary transition-colors"
              >
                <span className="material-symbols-outlined text-lg">picture_as_pdf</span>
                Export PDF
              </button>
            )}
          </div>
        </div>

        {/* Selection Bar */}
        <div className="w-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-3xl p-6 mb-10">
          <div className="space-y-4">
            {/* City Selectors */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {selectedCities.map((citySlug, index) => (
                <div key={index} className="flex flex-col">
                  <label className="text-slate-900 dark:text-white text-sm font-semibold pb-2 flex items-center justify-between">
                    <span className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full" style={{
                        backgroundColor: index === 0 ? '#137fec' : index === 1 ? '#10b981' : ['#6366f1', '#a855f7', '#f59e0b'][index - 2] || '#94a3b8'
                      }}></span>
                      City {index + 1}
                    </span>
                    {selectedCities.length > 2 && (
                      <button
                        onClick={() => removeCity(index)}
                        className="text-slate-400 hover:text-red-500 transition-colors"
                      >
                        <span className="material-symbols-outlined text-sm">close</span>
                      </button>
                    )}
                  </label>
                  <div className="relative">
                    <select
                      value={citySlug}
                      onChange={(e) => updateCity(index, e.target.value)}
                      className="form-select flex w-full rounded-xl dark:text-white focus:outline-0 focus:ring-2 focus:ring-primary border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 h-12 px-4 text-sm font-normal appearance-none cursor-pointer"
                    >
                      <option value="">Select a city</option>
                      {cities.map((city) => (
                        <option key={city.slug} value={city.slug} disabled={selectedCities.includes(city.slug) && citySlug !== city.slug}>
                          {city.name}
                        </option>
                      ))}
                    </select>
                    <span className="material-symbols-outlined absolute right-3 top-3 text-slate-400 pointer-events-none text-sm">
                      expand_more
                    </span>
                  </div>
                </div>
              ))}

              {/* Add City Button */}
              {selectedCities.length < MAX_CITIES && (
                <div className="flex items-end">
                  <button
                    onClick={addCity}
                    className="w-full h-12 border border-dashed border-slate-300 dark:border-slate-600 rounded-xl hover:border-primary hover:bg-primary/5 transition-all flex items-center justify-center gap-2 text-slate-600 dark:text-slate-400 hover:text-primary font-semibold"
                  >
                    <span className="material-symbols-outlined text-sm">add</span>
                    Add City
                  </button>
                </div>
              )}
            </div>

            {/* Filter by Role */}
            {cityData.size > 0 && (
              <div className="flex flex-col md:flex-row gap-4 pt-4 border-t border-slate-200 dark:border-slate-700">
                <div className="flex-1">
                  <label className="text-slate-900 dark:text-white text-sm font-semibold pb-2 flex items-center gap-2">
                    <span className="material-symbols-outlined text-sm">filter_list</span> Filter by Category
                  </label>
                  <div className="relative">
                    <select
                      value={filterRole}
                      onChange={(e) => setFilterRole(e.target.value)}
                      className="form-select flex w-full rounded-xl dark:text-white focus:outline-0 focus:ring-2 focus:ring-primary border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 h-12 px-4 text-sm font-normal appearance-none cursor-pointer"
                    >
                      <option value="">All Categories</option>
                      {[...new Set(
                        Array.from(cityData.values()).flatMap(city =>
                          city.top_roles.map((r: any) => r.category)
                        )
                      )].sort().map((category) => (
                        <option key={category} value={category}>
                          {category}
                        </option>
                      ))}
                    </select>
                    <span className="material-symbols-outlined absolute right-3 top-3 text-slate-400 pointer-events-none text-sm">
                      expand_more
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {loading && (
          <div className="text-center py-20">
            <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-primary mb-4"></div>
            <div className="text-lg text-slate-600 dark:text-slate-400">Loading comparison...</div>
          </div>
        )}

        {cityData.size > 0 && !loading && (
          <>
            {/* At a glance */}
            {(() => {
              const rows = selectedCities.filter((slug) => slug && cityData.has(slug)).map((slug, i) => {
                const info = cities.find((c) => c.slug === slug);
                return { slug, name: cityData.get(slug).name as string, jobs: cityData.get(slug).total_jobs as number, salary: info?.median_salary ?? 0, color: ['#137fec', '#10b981', '#6366f1', '#a855f7', '#f59e0b'][i % 5] };
              });
              if (rows.length < 2) return null;
              const maxJobs = Math.max(...rows.map((r) => r.jobs), 1);
              const maxSal = Math.max(...rows.map((r) => r.salary), 1);
              const bestJobs = rows.reduce((a, b) => (b.jobs > a.jobs ? b : a)).slug;
              const bestSal = rows.reduce((a, b) => (b.salary > a.salary ? b : a)).slug;
              const metric = (title: string, key: 'jobs' | 'salary', max: number, best: string, fmt: (n: number) => string) => (
                <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-3xl p-7">
                  <h3 className="text-xl font-extrabold mb-5">{title}</h3>
                  <div className="space-y-4">
                    {rows.map((r) => (
                      <div key={r.slug}>
                        <div className="flex justify-between text-sm mb-1.5">
                          <span className="font-semibold">{r.name}{r.slug === best && <span className="ml-2 text-xs font-semibold text-accent">Highest</span>}</span>
                          <span className="text-ink-2 dark:text-slate-400">{r[key] ? fmt(r[key]) : 'N/A'}</span>
                        </div>
                        <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-700 overflow-hidden">
                          <div className="h-full rounded-full" style={{ width: `${(r[key] / max) * 100}%`, backgroundColor: r.color }} />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
              return (
                <div className="grid md:grid-cols-2 gap-6 w-full mb-10">
                  {metric('Active jobs', 'jobs', maxJobs, bestJobs, (n) => n.toLocaleString())}
                  {metric('Median salary', 'salary', maxSal, bestSal, (n) => `£${Math.round(n / 1000)}K`)}
                </div>
              );
            })()}

            {/* Comparison Cards Grid */}
            <div className={`grid grid-cols-1 md:grid-cols-2 gap-6 w-full ${
              cityData.size >= 3 ? 'lg:grid-cols-3' : 'lg:grid-cols-2'
            }`}>
              {selectedCities.filter(slug => slug && cityData.has(slug)).map((citySlug, index) => {
                const city = cityData.get(citySlug);
                const colors = ['#137fec', '#10b981', '#6366f1', '#a855f7', '#f59e0b'];
                const borderColor = colors[index % colors.length];

                return (
                  <div key={citySlug} className="flex flex-col gap-6">
                    {/* City Header */}
                    <div className="flex items-center gap-4 mb-2">
                      <div className="w-16 h-16 rounded-xl overflow-hidden flex-shrink-0">
                        <img
                          src={getCityImage(citySlug)}
                          alt={city.name}
                          onError={(event) => {
                            event.currentTarget.src = DEFAULT_CITY_IMAGE;
                          }}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div>
                        <h3 className="text-2xl font-bold text-slate-900 dark:text-white">
                          {city.name}
                        </h3>
                        <p className="text-slate-500 dark:text-slate-400 text-sm">
                          {getCityLabel(citySlug)}
                        </p>
                      </div>
                    </div>

                    {/* KPI Grid */}
                    <div className="grid grid-cols-2 gap-4">
                      <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700">
                        <p className="text-slate-500 dark:text-slate-400 text-xs font-bold uppercase tracking-wider mb-1">
                          Total Jobs
                        </p>
                        <p className="text-3xl font-extrabold text-slate-900 dark:text-white">
                          {city.total_jobs.toLocaleString()}
                        </p>
                      </div>
                      <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700">
                        <p className="text-slate-500 dark:text-slate-400 text-xs font-bold uppercase tracking-wider mb-1">
                          Top Category
                        </p>
                        <p className="text-lg font-bold text-slate-900 dark:text-white">
                          {city.top_roles[0]?.category || 'N/A'}
                        </p>
                      </div>
                    </div>

                    {/* Top Roles */}
                    <div className="bg-white dark:bg-slate-800 rounded-3xl border border-slate-200 dark:border-slate-700 p-6">
                      <h3 className="font-bold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full" style={{ backgroundColor: borderColor }}></span>
                        Top 5 Roles
                      </h3>
                      <div className="space-y-4">
                        {city.top_roles
                          .filter((role: any) => !filterRole || role.category === filterRole)
                          .slice(0, 5)
                          .map((role: any) => (
                            <div
                              key={role.rank}
                              className="border-l-4 pl-4"
                              style={{ borderColor }}
                            >
                              <div className="flex justify-between items-start mb-1">
                                <a
                                  href={`/role/${role.role.toLowerCase().replace(/ /g, '-')}`}
                                  className="font-bold text-slate-900 dark:text-white hover:text-primary transition-colors"
                                >
                                  {role.role}
                                </a>
                                <div className="flex items-center gap-1 text-xs font-bold text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-900 px-2 py-1 rounded">
                                  <span className="material-symbols-outlined text-xs">star</span>
                                  {role.relevance_score.toFixed(0)}
                                </div>
                              </div>
                              <div className="text-xs text-slate-500 dark:text-slate-400 mb-2">
                                {role.category}
                              </div>
                              <div className="flex gap-4 text-xs text-slate-600 dark:text-slate-400">
                                <span className="flex items-center gap-1">
                                  <span className="material-symbols-outlined text-xs">work</span>
                                  {role.job_count.toLocaleString()}
                                </span>
                                <span className="flex items-center gap-1">
                                  <span className="material-symbols-outlined text-xs">pie_chart</span>
                                  {role.job_share.toFixed(1)}%
                                </span>
                                {role.salary_median && (
                                  <span className="flex items-center gap-1 font-bold text-slate-900 dark:text-white">
                                    <span className="material-symbols-outlined text-xs">payments</span>
                                    £{Math.round(role.salary_median / 1000)}K
                                  </span>
                                )}
                              </div>
                            </div>
                          ))}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </main>
    </div>
  );
}
