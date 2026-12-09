'use client';

import { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import { cityApi } from '@/lib/api';
import * as gtag from '@/lib/gtag';
import { DEFAULT_CITY_IMAGE, getCityImage } from '@/lib/cityImages';
import { exportRoleCitiesToExcel, exportRoleCitiesToPDF } from '@/lib/exportUtils';
import type { RoleDetail } from '@/types';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from 'recharts';

const COLORS = ['#137fec', '#0ea5e9', '#6366f1', '#a855f7', '#f59e0b', '#10b981', '#f43f5e'];

export default function RolePage() {
  const params = useParams();
  const roleSlug = params.slug as string;

  const [roleDetail, setRoleDetail] = useState<RoleDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sortBy, setSortBy] = useState<'relevance' | 'volume' | 'salary'>('relevance');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  useEffect(() => {
    // Track page view
    gtag.event({
      action: 'page_view',
      params: { page_title: `Role Detail - ${roleSlug}`, page_path: `/role/${roleSlug}` },
    });
    if (roleSlug) {
      loadRoleData();
    }
  }, [roleSlug]);

  const loadRoleData = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await cityApi.getRoleDetail(roleSlug);
      console.log('Role detail data:', data);
      console.log('Cities count:', data?.cities?.length);
      setRoleDetail(data);

      gtag.event({
        action: 'view_role_page',
        params: { role_name: roleSlug },
      });
    } catch (err: any) {
      console.error('Error loading role data:', err);
      const errorMsg = err?.response?.data?.detail || err?.message || 'Unknown error';
      setError(errorMsg);
    } finally {
      setLoading(false);
    }
  };

  const handleSortChange = (sort: 'relevance' | 'volume' | 'salary') => {
    if (sortBy === sort) {
      // Toggle sort order if clicking same column
      setSortOrder(sortOrder === 'desc' ? 'asc' : 'desc');
    } else {
      // Default to desc when changing column
      setSortBy(sort);
      setSortOrder('desc');
    }
    gtag.event({
      action: 'sort_cities',
      params: { role_name: roleSlug, sort_by: sort, order: sortOrder },
    });
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background-light dark:bg-background-dark">
        <div className="text-center">
          <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-primary mb-4"></div>
          <div className="text-lg text-slate-600 dark:text-slate-400">Loading role data...</div>
        </div>
      </div>
    );
  }

  if (!roleDetail) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background-light dark:bg-background-dark px-4">
        <div className="text-center max-w-2xl">
          <span className="material-symbols-outlined text-6xl text-slate-300 dark:text-slate-700 mb-4">work</span>
          <div className="text-2xl font-bold text-slate-900 dark:text-white mb-2">Role not found</div>
          <div className="text-slate-600 dark:text-slate-400 mb-4">
            {error || "The role you're looking for doesn't exist."}
          </div>
          {error && (
            <div className="bg-slate-100 dark:bg-slate-800 p-4 rounded-lg text-left text-sm text-slate-600 dark:text-slate-400 mb-4 overflow-auto">
              <pre className="whitespace-pre-wrap">{error}</pre>
            </div>
          )}
          <a href="/cities" className="mt-4 inline-flex items-center text-primary hover:underline font-semibold">
            <span className="material-symbols-outlined text-sm mr-1">arrow_back</span>
            Back to cities
          </a>
        </div>
      </div>
    );
  }

  // Sort cities
  // The API can return several rows per city (one per matching job title); merge them into one row per city
  const mergedCities = Object.values(
    roleDetail.cities.reduce<Record<string, (typeof roleDetail.cities)[number]>>((acc, c) => {
      const prev = acc[c.city_slug];
      if (!prev) acc[c.city_slug] = { ...c };
      else {
        const base = c.job_count > prev.job_count ? c : prev;
        acc[c.city_slug] = {
          ...base,
          job_count: prev.job_count + c.job_count,
          job_share: prev.job_share + c.job_share,
          relevance_score: Math.max(prev.relevance_score, c.relevance_score),
        };
      }
      return acc;
    }, {})
  );

  const sortedCities = mergedCities.sort((a, b) => {
    let comparison = 0;
    switch (sortBy) {
      case 'relevance':
        comparison = b.relevance_score - a.relevance_score;
        break;
      case 'volume':
        comparison = b.job_count - a.job_count;
        break;
      case 'salary':
        comparison = (b.salary_median || 0) - (a.salary_median || 0);
        break;
      default:
        return 0;
    }
    return sortOrder === 'asc' ? -comparison : comparison;
  });

  // Prepare chart data - ensure we have data
  const chartData = sortedCities.slice(0, 10).map((city) => ({
    name: city.city_name,
    jobs: city.job_count,
  }));

  // Get top city
  const topCity = sortedCities[0];

  // Calculate market context
  const totalJobs = roleDetail.total_jobs;
  const topCityShare = topCity ? (topCity.job_count / totalJobs * 100).toFixed(1) : 0;
  const citiesWithJobs = sortedCities.length;

  // Get cities with highest growth
  const growthCities = [...sortedCities]
    .filter(c => c.trend_6m !== null && c.trend_6m !== undefined)
    .sort((a, b) => (b.trend_6m || 0) - (a.trend_6m || 0))
    .slice(0, 3);

  return (
    <div className="min-h-screen bg-background-light dark:bg-background-dark">
      <main className="max-w-[1280px] mx-auto w-full px-6 py-10">
        {/* Page Heading */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8">
          <div className="space-y-1">
            <nav className="text-sm text-slate-500 dark:text-slate-400 mb-2">
              <a href="/cities" className="hover:text-primary">Cities</a>
              <span className="mx-2">/</span>
              <span>{roleDetail.category}</span>
            </nav>
            <h1 className="text-3xl md:text-5xl font-extrabold tracking-tight text-ink dark:text-white">
              {roleDetail.role}
            </h1>
          </div>
          <div className="flex flex-wrap gap-3">
            <button
              onClick={() => {
                exportRoleCitiesToExcel(roleDetail.role, roleDetail.category, mergedCities, {
                  total_jobs: roleDetail.total_jobs,
                  avg_salary: roleDetail.avg_salary,
                  overall_trend_6m: roleDetail.overall_trend_6m,
                });
                gtag.event({
                  action: 'export_role_data',
                  params: { role_name: roleSlug, format: 'excel' },
                });
              }}
              className="flex items-center gap-2 px-4 py-2.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-ink dark:text-white font-semibold text-sm rounded-xl hover:border-primary hover:text-primary transition-colors"
            >
              <span className="material-symbols-outlined text-lg">download</span>
              Export Excel
            </button>
            <button
              onClick={() => {
                exportRoleCitiesToPDF(roleDetail.role, roleDetail.category, mergedCities, {
                  total_jobs: roleDetail.total_jobs,
                  avg_salary: roleDetail.avg_salary,
                  overall_trend_6m: roleDetail.overall_trend_6m,
                });
                gtag.event({
                  action: 'export_role_data',
                  params: { role_name: roleSlug, format: 'pdf' },
                });
              }}
              className="flex items-center gap-2 px-4 py-2.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-ink dark:text-white font-semibold text-sm rounded-xl hover:border-primary hover:text-primary transition-colors"
            >
              <span className="material-symbols-outlined text-lg">picture_as_pdf</span>
              Export PDF
            </button>
            <a
              href="/cities"
              className="flex items-center gap-2 px-4 py-2.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-ink dark:text-white font-semibold text-sm rounded-xl hover:border-primary hover:text-primary transition-colors"
            >
              <span className="material-symbols-outlined text-lg">arrow_back</span>
              All Cities
            </a>
          </div>
        </div>

        {/* KPI Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-8">
          {/* Total Jobs */}
          <div className="bg-white dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 p-6 rounded-2xl hover:border-primary/50 transition-colors group">
            <div className="flex justify-between items-start mb-4">
              <p className="text-slate-500 dark:text-slate-400 text-xs font-semibold uppercase tracking-wider">
                Total Jobs
              </p>
            </div>
            <div className="flex items-baseline gap-2">
              <h3 className="text-3xl font-bold text-slate-900 dark:text-white">
                {roleDetail.total_jobs.toLocaleString()}
              </h3>
            </div>
          </div>

          {/* Average Salary */}
          <div className="bg-white dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 p-6 rounded-2xl hover:border-primary/50 transition-colors group">
            <div className="flex justify-between items-start mb-4">
              <p className="text-slate-500 dark:text-slate-400 text-xs font-semibold uppercase tracking-wider">
                Average Salary
              </p>
            </div>
            <div className="flex items-baseline gap-2">
              <h3 className="text-3xl font-bold text-slate-900 dark:text-white">
                {roleDetail.avg_salary
                  ? `£${Math.round(roleDetail.avg_salary / 1000)}K`
                  : 'N/A'}
              </h3>
            </div>
          </div>

          {/* Overall Trend */}
          <div className="bg-white dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 p-6 rounded-2xl hover:border-primary/50 transition-colors group">
            <div className="flex justify-between items-start mb-4">
              <p className="text-slate-500 dark:text-slate-400 text-xs font-semibold uppercase tracking-wider">
                Overall Trend (6m)
              </p>
            </div>
            <div className="flex items-baseline gap-2">
              {roleDetail.overall_trend_6m !== null && roleDetail.overall_trend_6m !== undefined ? (
                <h3 className={`text-3xl font-bold ${
                  roleDetail.overall_trend_6m > 0 ? 'text-emerald-500' : roleDetail.overall_trend_6m < 0 ? 'text-red-500' : 'text-slate-400'
                }`}>
                  {roleDetail.overall_trend_6m > 0 ? '+' : ''}
                  {Math.abs(roleDetail.overall_trend_6m * 100) > 999
                    ? `${(roleDetail.overall_trend_6m * 100 / 1000).toFixed(1)}k%`
                    : `${(roleDetail.overall_trend_6m * 100).toFixed(1)}%`}
                </h3>
              ) : (
                <h3 className="text-3xl font-bold text-slate-400">N/A</h3>
              )}
            </div>
          </div>
        </div>

        {/* Market Insights */}
        {topCity && (
          <div className="bg-primary/5 border border-primary/20 rounded-xl p-5 mb-8 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-start gap-4">
              <div className="bg-primary text-white p-2 rounded-lg shrink-0">
                <span className="material-symbols-outlined">auto_awesome</span>
              </div>
              <div>
                <h4 className="text-slate-900 dark:text-white font-bold">Market Context</h4>
                <p className="text-slate-600 dark:text-slate-400 text-sm leading-relaxed mt-1">
                  <span className="text-primary font-bold">{topCity.city_name}</span> leads the market with{' '}
                  <span className="text-primary font-bold">{topCity.job_count} openings</span> ({topCityShare}% of total).
                  This role is active in <span className="text-primary font-bold">{citiesWithJobs} cities</span>{' '}
                  {roleDetail.avg_salary && (
                    <>with an average salary of <span className="text-primary font-bold">£{Math.round(roleDetail.avg_salary / 1000)}K</span></>
                  )}.
                  {growthCities.length > 0 && growthCities[0].trend_6m && growthCities[0].trend_6m > 0 && (
                    <> Fastest growth in <span className="text-primary font-bold">{growthCities[0].city_name}</span> at{' '}
                    <span className="text-primary font-bold">
                      {Math.abs(growthCities[0].trend_6m * 100) > 999
                        ? `+${(growthCities[0].trend_6m * 100 / 1000).toFixed(1)}k%`
                        : `+${(growthCities[0].trend_6m * 100).toFixed(1)}%`}
                    </span>.</>
                  )}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Top Cities Highlight */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
          {sortedCities.slice(0, 3).map((city, index) => (
            <a
              key={city.city_slug}
              href={`/city/${city.city_slug}`}
              className="bg-white dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 p-5 rounded-xl hover:border-primary/50 transition-all group"
            >
              <div className="flex items-center gap-3 mb-3">
                <div className="w-12 h-12 rounded-lg overflow-hidden flex-shrink-0">
                  <img
                    src={getCityImage(city.city_slug)}
                    alt={city.city_name}
                    onError={(event) => {
                      event.currentTarget.src = DEFAULT_CITY_IMAGE;
                    }}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-black text-primary">#{index + 1}</span>
                    <h4 className="font-bold text-slate-900 dark:text-white truncate">{city.city_name}</h4>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {city.job_count} jobs • {(city.job_share * 100).toFixed(1)}% of city
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="bg-slate-50 dark:bg-slate-900/50 rounded-lg p-2">
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 uppercase font-bold tracking-wider">Relevance</p>
                  <p className="text-lg font-black text-primary">{Math.round(city.relevance_score)}</p>
                </div>
                {city.salary_median && (
                  <div className="bg-slate-50 dark:bg-slate-900/50 rounded-lg p-2">
                    <p className="text-[10px] text-slate-500 dark:text-slate-400 uppercase font-bold tracking-wider">Salary</p>
                    <p className="text-lg font-black text-slate-900 dark:text-white">£{Math.round(city.salary_median / 1000)}K</p>
                  </div>
                )}
              </div>
            </a>
          ))}
        </div>

        {/* Job Distribution Chart */}
        {chartData.length > 0 ? (
          <div className="bg-white dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 rounded-3xl p-7 mb-8">
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-xl font-extrabold text-ink dark:text-white">Job Distribution by City</h3>
              <span className="text-xs font-medium text-slate-400">
                Top {Math.min(10, chartData.length)} Cities
              </span>
            </div>
            <div className="h-80 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={chartData}
                  layout="vertical"
                  margin={{ top: 5, right: 16, left: 0, bottom: 5 }}
                >
                  <CartesianGrid vertical={false} stroke="#94a3b8" opacity={0.15} />
                  <XAxis
                    type="number"
                    tick={{ fill: '#94a3b8', fontSize: 11 }} axisLine={false} tickLine={false}
                  />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={84}
                    tick={{ fill: '#94a3b8', fontSize: 11 }} axisLine={false} tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#1d1d1f',
                      border: 'none',
                      borderRadius: '12px',
                      color: '#fff',
                      fontSize: '12px'
                    }}
                    formatter={(value: number) => [`${value} jobs`, 'Count']}
                  />
                  <Bar dataKey="jobs" fill="#137fec" radius={[0, 8, 8, 0]}>
                    {chartData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        ) : (
          <div className="bg-white dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 rounded-3xl p-7 mb-8">
            <div className="text-center py-12">
              <span className="material-symbols-outlined text-6xl text-slate-300 dark:text-slate-700 mb-4">bar_chart</span>
              <p className="text-slate-500 dark:text-slate-400">No distribution data available</p>
            </div>
          </div>
        )}

        {/* Cities Table */}
        <div className="bg-white dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 rounded-3xl overflow-hidden">
          <div className="px-6 py-5 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 ">
            <h3 className="font-bold text-slate-900 dark:text-white">
              {roleDetail.role} Opportunities by City
            </h3>
            <div className="flex items-center gap-4">
              <label className="flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
                Sort by:
                <select
                  value={sortBy}
                  onChange={(e) => handleSortChange(e.target.value as 'relevance' | 'volume' | 'salary')}
                  className="bg-transparent border-none text-primary font-bold focus:ring-0 py-0 pl-1 pr-8 cursor-pointer"
                >
                  <option value="relevance">Relevance</option>
                  <option value="volume">Volume</option>
                  <option value="salary">Salary</option>
                </select>
              </label>
            </div>
          </div>

          {/* Desktop Table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="text-slate-400 text-[11px] font-semibold uppercase tracking-wider">
                  <th className="px-6 py-4 w-16">Rank</th>
                  <th className="px-6 py-4">City</th>
                  <th
                    className="px-6 py-4 cursor-pointer hover:text-primary transition-colors"
                    onClick={() => handleSortChange('volume')}
                  >
                    <div className="flex items-center gap-1">
                      Job Count
                      {sortBy === 'volume' && (
                        <span className="material-symbols-outlined text-xs">
                          {sortOrder === 'desc' ? 'arrow_downward' : 'arrow_upward'}
                        </span>
                      )}
                    </div>
                  </th>
                  <th className="px-6 py-4">% of City</th>
                  <th
                    className="px-6 py-4 cursor-pointer hover:text-primary transition-colors"
                    onClick={() => handleSortChange('relevance')}
                  >
                    <div className="flex items-center gap-1">
                      Relevance
                      {sortBy === 'relevance' && (
                        <span className="material-symbols-outlined text-xs">
                          {sortOrder === 'desc' ? 'arrow_downward' : 'arrow_upward'}
                        </span>
                      )}
                    </div>
                  </th>
                  <th
                    className="px-6 py-4 cursor-pointer hover:text-primary transition-colors"
                    onClick={() => handleSortChange('salary')}
                  >
                    <div className="flex items-center gap-1">
                      Median Salary
                      {sortBy === 'salary' && (
                        <span className="material-symbols-outlined text-xs">
                          {sortOrder === 'desc' ? 'arrow_downward' : 'arrow_upward'}
                        </span>
                      )}
                    </div>
                  </th>
                  <th className="px-6 py-4 text-right">Trend (6m)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {sortedCities.map((city, index) => (
                  <tr
                    key={city.city_slug}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/80 transition-colors"
                  >
                    <td className="px-6 py-4 font-bold text-primary">
                      {String(index + 1).padStart(2, '0')}
                    </td>
                    <td className="px-6 py-4">
                      <a
                        href={`/city/${city.city_slug}`}
                        className="flex items-center gap-3 hover:text-primary transition-colors"
                      >
                        <div className="w-10 h-10 rounded-lg overflow-hidden flex-shrink-0">
                          <img
                            src={getCityImage(city.city_slug)}
                            alt={city.city_name}
                            onError={(event) => {
                              event.currentTarget.src = DEFAULT_CITY_IMAGE;
                            }}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <span className="font-bold text-slate-900 dark:text-white">{city.city_name}</span>
                      </a>
                    </td>
                    <td className="px-6 py-4 text-sm font-bold">
                      {city.job_count.toLocaleString()}
                    </td>
                    <td className="px-6 py-4 text-sm font-medium">
                      {(city.job_share * 100).toFixed(1)}%
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="flex-1 bg-slate-200 dark:bg-slate-700 h-1.5 rounded-full overflow-hidden max-w-[100px]">
                          <div
                            className="bg-primary h-full"
                            style={{ width: `${city.relevance_score}%` }}
                          ></div>
                        </div>
                        <span className="text-sm font-bold text-slate-900 dark:text-white">
                          {Math.round(city.relevance_score)}
                        </span>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-sm font-bold text-slate-900 dark:text-white">
                      {city.salary_median
                        ? `£${Math.round(city.salary_median / 1000)}K`
                        : 'N/A'}
                    </td>
                    <td className="px-6 py-4 text-right">
                      {city.trend_6m !== null && city.trend_6m !== undefined ? (
                        <span className={`font-bold text-xs flex items-center justify-end gap-1 ${
                          city.trend_6m > 0 ? 'text-emerald-500' : city.trend_6m < 0 ? 'text-red-500' : 'text-slate-400'
                        }`}>
                          <span className="material-symbols-outlined text-sm">
                            {city.trend_6m > 0 ? 'trending_up' : city.trend_6m < 0 ? 'trending_down' : 'trending_flat'}
                          </span>
                          {city.trend_6m > 0 ? '+' : ''}
                          {Math.abs(city.trend_6m * 100) > 999
                            ? `${(city.trend_6m * 100 / 1000).toFixed(1)}k%`
                            : `${(city.trend_6m * 100).toFixed(1)}%`}
                        </span>
                      ) : (
                        <span className="text-slate-400 text-xs">N/A</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile Card View */}
          <div className="md:hidden divide-y divide-slate-200 dark:divide-slate-700">
            {sortedCities.map((city, index) => (
              <a
                key={city.city_slug}
                href={`/city/${city.city_slug}`}
                className="block p-4 hover:bg-slate-50 dark:hover:bg-slate-800/80 transition-colors"
              >
                <div className="flex items-start gap-3 mb-3">
                  <div className="flex items-center justify-center w-8 h-8 rounded-full bg-accent/10 text-accent font-bold text-sm flex-shrink-0">
                    {index + 1}
                  </div>
                  <div className="w-10 h-10 rounded-lg overflow-hidden flex-shrink-0">
                    <img
                      src={getCityImage(city.city_slug)}
                      alt={city.city_name}
                      onError={(event) => {
                        event.currentTarget.src = DEFAULT_CITY_IMAGE;
                      }}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="font-bold text-slate-900 dark:text-white mb-1">{city.city_name}</div>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div>
                    <span className="text-slate-500 dark:text-slate-400">Jobs: </span>
                    <strong className="text-slate-900 dark:text-white">{city.job_count.toLocaleString()}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500 dark:text-slate-400">Share: </span>
                    <strong className="text-slate-900 dark:text-white">{(city.job_share * 100).toFixed(1)}%</strong>
                  </div>
                  <div>
                    <span className="text-slate-500 dark:text-slate-400">Salary: </span>
                    <strong className="text-slate-900 dark:text-white">
                      {city.salary_median ? `£${Math.round(city.salary_median / 1000)}K` : 'N/A'}
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-500 dark:text-slate-400">Trend: </span>
                    {city.trend_6m !== null && city.trend_6m !== undefined ? (
                      <strong className={
                        city.trend_6m > 0 ? 'text-emerald-500' : city.trend_6m < 0 ? 'text-red-500' : 'text-slate-400'
                      }>
                        {city.trend_6m > 0 ? '+' : ''}
                        {Math.abs(city.trend_6m * 100) > 999
                          ? `${(city.trend_6m * 100 / 1000).toFixed(1)}k%`
                          : `${(city.trend_6m * 100).toFixed(1)}%`}
                      </strong>
                    ) : (
                      <span className="text-slate-400">N/A</span>
                    )}
                  </div>
                </div>
              </a>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}
