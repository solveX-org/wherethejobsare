'use client';

import { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import { cityApi } from '@/lib/api';
import * as gtag from '@/lib/gtag';
import { formatCompact } from '@/lib/format';
import { getCityLabel } from '@/lib/cityImages';
import { exportCityRolesToExcel, exportCityRolesToPDF } from '@/lib/exportUtils';
import type { CityDetail, TopRole } from '@/types';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
} from 'recharts';

const COLORS = ['#137fec', '#0ea5e9', '#6366f1', '#a855f7', '#f59e0b', '#10b981', '#f43f5e'];

const DATE_RANGES = [
  { value: 3, label: '3M' },
  { value: 6, label: '6M' },
  { value: 12, label: '1Y' },
  { value: 24, label: '2Y' },
];

const INITIAL_ROLES_COUNT = 5;
const ROLES_INCREMENT = 5;

const fillMonthlySeries = (monthMap: Record<string, number>) => {
  const entries = Object.entries(monthMap).sort(([a], [b]) => a.localeCompare(b));
  if (entries.length === 0) {
    return [];
  }

  const [startKey] = entries[0];
  const [endKey] = entries[entries.length - 1];
  const [startYear, startMonth] = startKey.split('-').map(Number);
  const [endYear, endMonth] = endKey.split('-').map(Number);
  const startDate = new Date(Date.UTC(startYear, startMonth - 1, 1));
  const endDate = new Date(Date.UTC(endYear, endMonth - 1, 1));

  const valueMap = new Map(entries);
  const series = [];

  let cursor = new Date(startDate);
  while (cursor <= endDate) {
    const key = `${cursor.getUTCFullYear()}-${String(cursor.getUTCMonth() + 1).padStart(2, '0')}`;
    series.push({ date: key, value: valueMap.get(key) ?? 0 });
    cursor.setUTCMonth(cursor.getUTCMonth() + 1);
  }

  return series;
};

const fillWeeklySeries = (points: { date: string; value: number }[]) => {
  if (!points || points.length === 0) {
    return [];
  }

  const sorted = [...points].sort((a, b) => a.date.localeCompare(b.date));
  const startDate = new Date(sorted[0].date);
  const endDate = new Date(sorted[sorted.length - 1].date);
  const valueMap = new Map(sorted.map((point) => [point.date, point.value]));
  const series = [];

  let cursor = new Date(startDate);
  while (cursor <= endDate) {
    const key = cursor.toISOString().slice(0, 10);
    series.push({ date: key, value: valueMap.get(key) ?? 0 });
    cursor.setDate(cursor.getDate() + 7);
  }

  return series;
};

export default function CityPage() {
  const params = useParams();
  const citySlug = params.slug as string;

  const [cityDetail, setCityDetail] = useState<CityDetail | null>(null);
  const [roles, setRoles] = useState<TopRole[]>([]);
  const [histogram, setHistogram] = useState<any>(null);
  const [salaryDistribution, setSalaryDistribution] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [timeframe, setTimeframe] = useState<'6m' | '12m'>('6m');
  const [activeSlice, setActiveSlice] = useState<number | null>(null);
  const [dateRangeMonths, setDateRangeMonths] = useState(6);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [visibleRolesCount, setVisibleRolesCount] = useState(INITIAL_ROLES_COUNT);
  const [sortBy, setSortBy] = useState<'relevance' | 'salary' | 'volume'>('relevance');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() => {
    // Track page view
    gtag.event({
      action: 'page_view',
      params: { page_title: `City Dashboard - ${citySlug}`, page_path: `/city/${citySlug}` },
    });
    if (citySlug) {
      loadCityData();
    }
  }, [citySlug, timeframe, dateRangeMonths]);

  const loadCityData = async () => {
    try {
      setLoading(true);
      const [detail, rolesData, histogramData, salaryData] = await Promise.all([
        cityApi.getCityDetail(citySlug, timeframe),
        cityApi.getCityRoles(citySlug, { limit: 100 }),
        cityApi.getCityHistogram(citySlug, dateRangeMonths).catch(() => null),
        cityApi.getCitySalaryDistribution(citySlug).catch(() => null),
      ]);

      setCityDetail(detail);
      setRoles(rolesData);
      setHistogram(histogramData);
      setSalaryDistribution(salaryData);

      gtag.event({
        action: 'view_city_page',
        params: { city_name: citySlug },
      });
    } catch (error) {
      console.error('Error loading city data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleCategoryClick = (categoryName: string) => {
    setSelectedCategory(selectedCategory === categoryName ? null : categoryName);
    setCurrentPage(1); // Reset to first page

    gtag.event({
      action: 'filter_by_category',
      params: {
        city_name: citySlug,
        category: categoryName,
        action: selectedCategory === categoryName ? 'clear' : 'filter'
      },
    });
  };

  const handleDateRangeChange = (months: number) => {
    setDateRangeMonths(months);

    gtag.event({
      action: 'change_date_range',
      params: {
        city_name: citySlug,
        months: months
      },
    });
  };

  const handleNextPage = () => {
    if (hasNextPage) {
      setCurrentPage(prev => prev + 1);
      gtag.event({
        action: 'next_page_roles',
        params: { city_name: citySlug, page: currentPage + 1 },
      });
    }
  };

  const handlePrevPage = () => {
    if (hasPrevPage) {
      setCurrentPage(prev => prev - 1);
      gtag.event({
        action: 'prev_page_roles',
        params: { city_name: citySlug, page: currentPage - 1 },
      });
    }
  };

  const handleSortChange = (sort: 'relevance' | 'salary' | 'volume') => {
    if (sortBy === sort) {
      // Toggle sort order if clicking same column
      setSortOrder(sortOrder === 'desc' ? 'asc' : 'desc');
    } else {
      // Default to desc when changing column
      setSortBy(sort);
      setSortOrder('desc');
    }
    setCurrentPage(1); // Reset to first page
    gtag.event({
      action: 'sort_roles',
      params: { city_name: citySlug, sort_by: sort },
    });
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background-light dark:bg-background-dark">
        <div className="text-center">
          <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-primary mb-4"></div>
          <div className="text-lg text-slate-600 dark:text-slate-400">Loading city data...</div>
        </div>
      </div>
    );
  }

  if (!cityDetail) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background-light dark:bg-background-dark">
        <div className="text-center">
          <span className="material-symbols-outlined text-6xl text-slate-300 dark:text-slate-700 mb-4">location_city</span>
          <div className="text-2xl font-bold text-slate-900 dark:text-white mb-2">City not found</div>
          <div className="text-slate-600 dark:text-slate-400">The city you're looking for doesn't exist.</div>
          <a href="/" className="mt-4 inline-flex items-center text-primary hover:underline font-semibold">
            <span className="material-symbols-outlined text-sm mr-1">arrow_back</span>
            Back to cities
          </a>
        </div>
      </div>
    );
  }

  // Get top 6 categories for pie chart, combine rest into "Others"
  const categoryEntries = cityDetail.category_shares
    ? Object.entries(cityDetail.category_shares)
        .map(([name, value]) => ({ name, value: value * 100 }))
        .sort((a, b) => b.value - a.value)
    : [];

  const topCategories = categoryEntries.slice(0, 6);
  const othersValue = categoryEntries.slice(6).reduce((sum, cat) => sum + cat.value, 0);

  const categoryData = othersValue > 0
    ? [...topCategories, { name: 'Others', value: othersValue }]
    : topCategories;

  // Filter and sort roles
  let filteredRoles = selectedCategory
    ? roles.filter(role => role.category === selectedCategory)
    : roles;

  // Sort roles based on sortBy and sortOrder
  filteredRoles = [...filteredRoles].sort((a, b) => {
    let comparison = 0;
    switch (sortBy) {
      case 'relevance':
        comparison = (b.relevance_score || 0) - (a.relevance_score || 0);
        break;
      case 'salary':
        comparison = (b.salary_median || 0) - (a.salary_median || 0);
        break;
      case 'volume':
        comparison = b.job_count - a.job_count;
        break;
      default:
        return 0;
    }
    return sortOrder === 'asc' ? -comparison : comparison;
  });

  // Pagination logic
  const startIndex = (currentPage - 1) * INITIAL_ROLES_COUNT;
  const endIndex = startIndex + INITIAL_ROLES_COUNT;
  const visibleRoles = filteredRoles.slice(startIndex, endIndex);
  const totalPages = Math.ceil(filteredRoles.length / INITIAL_ROLES_COUNT);
  const hasPrevPage = currentPage > 1;
  const hasNextPage = currentPage < totalPages;

  // Transform histogram data for chart
  const histogramChartData = histogram?.month
    ? fillMonthlySeries(histogram.month)
    : fillWeeklySeries((cityDetail.timeseries || [])
        // Drop a trailing week that the data does not fully cover; it reads as a false drop
        .filter((point) => !cityDetail.data_period_end || new Date(point.date).getTime() + 7 * 864e5 <= new Date(cityDetail.data_period_end).getTime() + 864e5)
        .map((point) => ({
          date: point.date,
          value: point.value,
        })));

  const salaryTrend = Object.entries((histogram?.salary_month ?? {}) as Record<string, number>)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, salary]) => ({ month, salary }));

  // Use backend's pre-computed fastest growing role for consistency
  const fastestGrowingRole = cityDetail.kpis?.fastest_growing_role;
  const fastestGrowingRoleGrowth = cityDetail.kpis?.fastest_growing_role_growth;

  return (
    <div className="min-h-screen bg-background-light dark:bg-background-dark">
      <main className="max-w-[1280px] mx-auto w-full px-6 py-10">
        {/* Page Heading */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8">
          <div className="space-y-1">
            <nav className="text-sm text-slate-500 dark:text-slate-400 mb-2">
              <a href="/cities" className="hover:text-primary">Cities</a>
              <span className="mx-2">/</span>
              <span>{cityDetail.name}</span>
            </nav>
            <h1 className="text-3xl md:text-5xl font-extrabold tracking-tight text-ink dark:text-white">
              {cityDetail.name} job market
            </h1>
            <p className="text-slate-500 dark:text-slate-400 flex items-center gap-2">
              <span className="material-symbols-outlined text-sm">schedule</span>
              Last updated: {new Date(cityDetail.last_updated).toLocaleDateString('en-GB', {
                year: 'numeric',
                month: 'short',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit'
              })}
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <button
              onClick={() => {
                exportCityRolesToExcel(cityDetail.name, roles, {
                  total_jobs: cityDetail.kpis?.total_jobs || 0,
                  top_category: cityDetail.kpis?.top_category || 'N/A',
                  fastest_growing_role: cityDetail.kpis?.fastest_growing_role || 'N/A',
                  median_salary: cityDetail.kpis?.median_salary,
                });
                gtag.event({
                  action: 'export_city_data',
                  params: { city_name: citySlug, format: 'excel' },
                });
              }}
              className="flex items-center gap-2 px-4 py-2.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-ink dark:text-white font-semibold text-sm rounded-xl hover:border-primary hover:text-primary transition-colors"
            >
              <span className="material-symbols-outlined text-lg">download</span>
              Export Excel
            </button>
            <button
              onClick={() => {
                exportCityRolesToPDF(cityDetail.name, roles, {
                  total_jobs: cityDetail.kpis?.total_jobs || 0,
                  top_category: cityDetail.kpis?.top_category || 'N/A',
                  fastest_growing_role: cityDetail.kpis?.fastest_growing_role || 'N/A',
                  median_salary: cityDetail.kpis?.median_salary,
                });
                gtag.event({
                  action: 'export_city_data',
                  params: { city_name: citySlug, format: 'pdf' },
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

        {cityDetail.kpis?.total_jobs === 0 && (
          <div className="mb-8 rounded-xl border border-amber-200 bg-amber-50 px-5 py-4 text-amber-900">
            <div className="flex items-start gap-3">
              <span className="material-symbols-outlined text-amber-600">info</span>
              <div>
                <div className="font-semibold">No data yet for this city</div>
                <div className="text-sm text-amber-800/90">
                  We haven’t pulled any jobs for this city yet. Try refreshing after the next ingestion run.
                </div>
              </div>
            </div>
          </div>
        )}

        {/* KPI Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          {/* Total Active Jobs */}
          <div className="bg-white dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 p-6 rounded-2xl hover:border-primary/50 transition-colors group">
            <div className="flex justify-between items-start mb-4">
              <p className="text-slate-500 dark:text-slate-400 text-xs font-semibold uppercase tracking-wider">
                Total Active Jobs
              </p>
            </div>
            <div className="flex items-baseline gap-2">
              <h3 className="text-3xl font-bold text-slate-900 dark:text-white">
                {cityDetail.kpis?.total_jobs?.toLocaleString() || '0'}
              </h3>
            </div>
          </div>

          {/* Top Category */}
          <div className="bg-white dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 p-6 rounded-2xl hover:border-primary/50 transition-colors group">
            <div className="flex justify-between items-start mb-4">
              <p className="text-slate-500 dark:text-slate-400 text-xs font-semibold uppercase tracking-wider">
                Top Category
              </p>
            </div>
            <div className="flex items-baseline gap-2">
              <h3 className="text-2xl font-bold text-slate-900 dark:text-white">
                {cityDetail.kpis?.top_category || 'N/A'}
              </h3>
            </div>
          </div>

          {/* Fastest Growing */}
          <div className="bg-white dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 p-6 rounded-2xl hover:border-primary/50 transition-colors group">
            <div className="flex justify-between items-start mb-4">
              <p className="text-slate-500 dark:text-slate-400 text-xs font-semibold uppercase tracking-wider">
                Fastest Growing
              </p>
            </div>
            <div className="flex flex-col">
              <h3 className="text-xl font-bold text-slate-900 dark:text-white truncate">
                {fastestGrowingRole || 'N/A'}
              </h3>
              {fastestGrowingRoleGrowth !== null && fastestGrowingRoleGrowth !== undefined && (
                <span className={`text-sm font-bold flex items-center mt-1 ${
                  fastestGrowingRoleGrowth > 0 ? 'text-emerald-500' : fastestGrowingRoleGrowth < 0 ? 'text-red-500' : 'text-slate-400'
                }`}>
                  <span className="material-symbols-outlined text-sm">
                    {fastestGrowingRoleGrowth > 0 ? 'trending_up' : fastestGrowingRoleGrowth < 0 ? 'trending_down' : 'trending_flat'}
                  </span>
                  {fastestGrowingRoleGrowth > 0 ? '+' : ''}
                  {Math.abs(fastestGrowingRoleGrowth * 100) > 999
                    ? `${(fastestGrowingRoleGrowth * 100 / 1000).toFixed(1)}k% (6m)`
                    : `${(fastestGrowingRoleGrowth * 100).toFixed(1)}% (6m)`}
                </span>
              )}
            </div>
          </div>

          {/* Median Salary */}
          <div className="bg-white dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 p-6 rounded-2xl hover:border-primary/50 transition-colors group">
            <div className="flex justify-between items-start mb-4">
              <p className="text-slate-500 dark:text-slate-400 text-xs font-semibold uppercase tracking-wider">
                Median Salary
              </p>
            </div>
            <div className="flex items-baseline gap-2">
              <h3 className="text-3xl font-bold text-slate-900 dark:text-white">
                {cityDetail.kpis?.median_salary
                  ? `£${Math.round(cityDetail.kpis.median_salary / 1000)}K`
                  : 'N/A'}
              </h3>
            </div>
          </div>
        </div>

        {/* Market Insight Summary */}
        {cityDetail.insight && (
          <div className="mb-8">
            <div className="bg-primary/5 border border-primary/20 rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-start gap-4">
                <div className="bg-accent text-white p-2 rounded-lg shrink-0">
                  <span className="material-symbols-outlined">auto_awesome</span>
                </div>
                <div>
                  <h4 className="text-slate-900 dark:text-white font-bold">Market Insight Summary</h4>
                  <p
                    className="text-slate-600 dark:text-slate-400 text-sm leading-relaxed mt-1"
                    dangerouslySetInnerHTML={{ __html: cityDetail.insight }}
                  />
                  <a href="/methodology" className="text-xs text-primary hover:underline mt-2 inline-block">How is this calculated?</a>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Charts Section */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
          {/* Role Distribution */}
          <div className="bg-white dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 rounded-3xl p-7">
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-xl font-extrabold text-ink dark:text-white">Role Distribution</h3>
              <span className="text-xs font-medium text-slate-400">
                By Category
              </span>
            </div>
            <div className="flex flex-col sm:flex-row items-center gap-8">
              <div className="w-48 h-48 shrink-0 relative">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={categoryData}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={80}
                      dataKey="value"
                      paddingAngle={2}
                      onMouseEnter={(_, i) => setActiveSlice(i)}
                      onMouseLeave={() => setActiveSlice(null)}
                      onClick={(_, i) => setActiveSlice((cur) => (cur === i ? null : i))}
                    >
                      {categoryData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} opacity={activeSlice === null || activeSlice === index ? 1 : 0.35} />
                      ))}
                    </Pie>
                  </PieChart>
                </ResponsiveContainer>
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                  {activeSlice !== null && categoryData[activeSlice] ? (
                    <>
                      <span className="text-2xl font-black text-slate-900 dark:text-white">
                        {categoryData[activeSlice].value.toFixed(0)}%
                      </span>
                      <span className="text-[10px] text-slate-400 font-bold uppercase text-center px-6 leading-tight">
                        {categoryData[activeSlice].name}
                      </span>
                    </>
                  ) : (
                    <>
                      <span className="text-2xl font-black text-slate-900 dark:text-white">
                        {formatCompact(cityDetail.kpis?.total_jobs ?? 0)}
                      </span>
                      <span className="text-[10px] text-slate-400 font-bold uppercase">Total Jobs</span>
                    </>
                  )}
                </div>
              </div>
              <div className="w-full space-y-3">
                {categoryData.map((cat, index) => (
                  <div key={cat.name} className={`flex items-center justify-between text-sm transition-opacity ${activeSlice === null || activeSlice === index ? 'opacity-100' : 'opacity-40'}`} onMouseEnter={() => setActiveSlice(index)} onMouseLeave={() => setActiveSlice(null)}>
                    <div className="flex items-center gap-2">
                      <div
                        className="w-3 h-3 rounded-full"
                        style={{ backgroundColor: COLORS[index % COLORS.length] }}
                      ></div>
                      <span className="text-slate-600 dark:text-slate-400 font-medium">{cat.name}</span>
                    </div>
                    <span className="font-bold text-slate-900 dark:text-white">{cat.value.toFixed(0)}%</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Hiring Trend */}
          <div className="bg-white dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 rounded-3xl p-7">
            <div className="flex flex-wrap gap-3 justify-between items-center mb-6">
              <div>
                <h3 className="text-xl font-extrabold text-ink dark:text-white">Listings Collected</h3>
                <p className="text-xs text-slate-400 mt-1">Adverts in our sample per month, not total market size.</p>
              </div>
              <div className="flex items-center gap-2">
                {DATE_RANGES.map(range => (
                  <button
                    key={range.value}
                    onClick={() => handleDateRangeChange(range.value)}
                    className={`text-xs font-semibold px-3 py-1.5 rounded-full transition-colors ${
                      dateRangeMonths === range.value
                        ? 'bg-primary text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    {range.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="h-48 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={histogramChartData}>
                  <defs>
                    <linearGradient id="colorValue" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#137fec" stopOpacity={0.2}/>
                      <stop offset="95%" stopColor="#137fec" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid vertical={false} stroke="#94a3b8" opacity={0.15} />
                  <XAxis
                    dataKey="date"
                    tick={{ fill: '#94a3b8', fontSize: 11 }} axisLine={false} tickLine={false}
                    tickFormatter={(value) => {
                      const date = new Date(value);
                      return date.toLocaleDateString('en-GB', { month: 'short', year: '2-digit' });
                    }}
                  />
                  <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#1d1d1f',
                      border: 'none',
                      borderRadius: '12px',
                      color: '#fff',
                      fontSize: '12px'
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="value"
                    stroke="#137fec"
                    strokeWidth={2.5}
                    dot={false}
                    fill="url(#colorValue)"
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* Average salary trend (Adzuna monthly average advertised salary) */}
        {salaryTrend.length > 1 && (
          <div className="bg-white dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 rounded-3xl p-7 mb-8">
            <div className="mb-6">
              <h3 className="text-xl font-extrabold text-ink dark:text-white">Average Advertised Salary</h3>
              <p className="text-xs text-slate-400 mt-1">Monthly average across {cityDetail.name} adverts, from Adzuna.</p>
            </div>
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={salaryTrend}>
                  <CartesianGrid vertical={false} stroke="#94a3b8" opacity={0.15} />
                  <XAxis
                    dataKey="month"
                    tick={{ fill: '#94a3b8', fontSize: 11 }} axisLine={false} tickLine={false}
                    tickFormatter={(v) => new Date(`${v}-01`).toLocaleDateString('en-GB', { month: 'short', year: '2-digit' })}
                  />
                  <YAxis
                    domain={['dataMin - 1000', 'dataMax + 1000']}
                    tick={{ fill: '#94a3b8', fontSize: 11 }} axisLine={false} tickLine={false}
                    tickFormatter={(v) => `£${Math.round(v / 1000)}K`}
                    width={48}
                  />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#1d1d1f', border: 'none', borderRadius: '12px', color: '#fff', fontSize: '12px' }}
                    formatter={(value: number) => [`£${value.toLocaleString()}`, 'Average salary']}
                    labelFormatter={(v) => new Date(`${v}-01`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}
                  />
                  <Line type="monotone" dataKey="salary" stroke="#FE7131" strokeWidth={2.5} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {/* Salary Distribution Chart */}
        {salaryDistribution && Object.keys(salaryDistribution).length > 0 && (
          <div className="bg-white dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 rounded-3xl p-7 mb-8">
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-xl font-extrabold text-ink dark:text-white">Salary Distribution</h3>
              <span className="text-xs font-medium text-slate-400">
                By Range
              </span>
            </div>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={Object.entries(salaryDistribution).map(([range, count]) => ({
                    range,
                    count: count as number
                  }))}
                  margin={{ top: 5, right: 30, left: 20, bottom: 60 }}
                >
                  <CartesianGrid vertical={false} stroke="#94a3b8" opacity={0.15} />
                  <XAxis
                    dataKey="range"
                    tick={{ fill: '#94a3b8', fontSize: 11 }} axisLine={false} tickLine={false}
                    angle={-45}
                    textAnchor="end"
                    height={60}
                  />
                  <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} axisLine={false} tickLine={false} />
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
                  <Bar dataKey="count" fill="#137fec" radius={[6, 6, 0, 0]} maxBarSize={48} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {/* Top Roles Table */}
        <div className="bg-white dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 rounded-3xl overflow-hidden">
          <div className="px-6 py-5 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 ">
            <h3 className="text-xl font-extrabold text-ink dark:text-white">
              Top Roles in {cityDetail.name}
            </h3>
            <div className="flex items-center gap-4">
              {selectedCategory && (
                <button
                  onClick={() => handleCategoryClick(selectedCategory)}
                  className="flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                >
                  <span className="material-symbols-outlined text-sm">close</span>
                  Clear filter: {selectedCategory}
                </button>
              )}
              <label className="flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
                Sort by:
                <select
                  value={sortBy}
                  onChange={(e) => handleSortChange(e.target.value as 'relevance' | 'salary' | 'volume')}
                  className="bg-transparent border-none text-primary font-bold focus:ring-0 py-0 pl-1 pr-8 cursor-pointer"
                >
                  <option value="relevance">Relevance Score</option>
                  <option value="salary">Salary</option>
                  <option value="volume">Volume</option>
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
                  <th className="px-6 py-4">Role Title</th>
                  <th
                    className="px-6 py-4 cursor-pointer hover:text-primary transition-colors"
                    onClick={() => handleSortChange('relevance')}
                  >
                    <div className="flex items-center gap-1">
                      Relevance Score
                      {sortBy === 'relevance' && (
                        <span className="material-symbols-outlined text-xs">
                          {sortOrder === 'desc' ? 'arrow_downward' : 'arrow_upward'}
                        </span>
                      )}
                    </div>
                  </th>
                  <th
                    className="px-6 py-4 cursor-pointer hover:text-primary transition-colors"
                    onClick={() => handleSortChange('volume')}
                  >
                    <div className="flex items-center gap-1">
                      % of City
                      {sortBy === 'volume' && (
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
                      Avg Salary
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
                {visibleRoles.map((role, index) => (
                  <tr
                    key={role.role}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/80 transition-colors"
                  >
                    <td className="px-6 py-4 font-bold text-accent">
                      {String(startIndex + index + 1).padStart(2, '0')}
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex flex-col">
                        <a
                          href={`/role/${role.role.toLowerCase().replace(/ /g, '-')}`}
                          className="font-bold text-slate-900 dark:text-white hover:text-primary transition-colors"
                        >
                          {role.role}
                        </a>
                        <button
                          onClick={() => handleCategoryClick(role.category)}
                          className="text-xs text-slate-500 hover:text-primary transition-colors text-left"
                        >
                          {role.category}
                        </button>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="flex-1 bg-slate-200 dark:bg-slate-700 h-1.5 rounded-full overflow-hidden max-w-[100px]">
                          <div
                            className="bg-primary h-full"
                            style={{ width: `${role.relevance_score || 0}%` }}
                          ></div>
                        </div>
                        <span className="text-sm font-bold text-slate-900 dark:text-white">
                          {role.relevance_score ? Math.round(role.relevance_score) : 'N/A'}
                        </span>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-sm font-medium">
                      {(role.job_share * 100).toFixed(1)}%
                    </td>
                    <td className="px-6 py-4 text-sm font-bold text-slate-900 dark:text-white">
                      {role.salary_median
                        ? `£${Math.round(role.salary_median / 1000)}K`
                        : 'N/A'}
                    </td>
                    <td className="px-6 py-4 text-right">
                      {role.trend_6m !== null && role.trend_6m !== undefined ? (
                        <span className={`font-bold text-xs flex items-center justify-end gap-1 ${
                          role.trend_6m > 0 ? 'text-emerald-500' : role.trend_6m < 0 ? 'text-red-500' : 'text-slate-400'
                        }`}>
                          <span className="material-symbols-outlined text-sm">
                            {role.trend_6m > 0 ? 'trending_up' : role.trend_6m < 0 ? 'trending_down' : 'trending_flat'}
                          </span>
                          {role.trend_6m > 0 ? '+' : ''}
                          {Math.abs(role.trend_6m * 100) > 999
                            ? `${(role.trend_6m * 100 / 1000).toFixed(1)}k%`
                            : `${(role.trend_6m * 100).toFixed(1)}%`}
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
            {visibleRoles.map((role, index) => (
              <div key={role.role} className="p-4">
                <div className="flex items-start gap-3 mb-3">
                  <div className="flex items-center justify-center w-8 h-8 rounded-full bg-accent/10 text-accent font-bold text-sm flex-shrink-0">
                    {startIndex + index + 1}
                  </div>
                  <div className="flex-1 min-w-0">
                    <a
                      href={`/role/${role.role.toLowerCase().replace(/ /g, '-')}`}
                      className="font-bold text-slate-900 dark:text-white mb-1 hover:text-primary transition-colors inline-block"
                    >
                      {role.role}
                    </a>
                    <button
                      onClick={() => handleCategoryClick(role.category)}
                      className="text-xs text-slate-500 hover:text-primary transition-colors block"
                    >
                      {role.category}
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div>
                    <span className="text-slate-500 dark:text-slate-400">Relevance: </span>
                    <strong className="text-primary">
                      {role.relevance_score ? Math.round(role.relevance_score) : 'N/A'}
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-500 dark:text-slate-400">Share: </span>
                    <strong className="text-slate-900 dark:text-white">{(role.job_share * 100).toFixed(1)}%</strong>
                  </div>
                  <div>
                    <span className="text-slate-500 dark:text-slate-400">Salary: </span>
                    <strong className="text-slate-900 dark:text-white">
                      {role.salary_median ? `£${Math.round(role.salary_median / 1000)}K` : 'N/A'}
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-500 dark:text-slate-400">Trend: </span>
                    {role.trend_6m !== null && role.trend_6m !== undefined ? (
                      <strong className={
                        role.trend_6m > 0 ? 'text-emerald-500' : role.trend_6m < 0 ? 'text-red-500' : 'text-slate-400'
                      }>
                        {role.trend_6m > 0 ? '+' : ''}
                        {Math.abs(role.trend_6m * 100) > 999
                          ? `${(role.trend_6m * 100 / 1000).toFixed(1)}k%`
                          : `${(role.trend_6m * 100).toFixed(1)}%`}
                      </strong>
                    ) : (
                      <span className="text-slate-400">N/A</span>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Pagination */}
          <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <p className="text-xs text-slate-500 dark:text-slate-400 font-medium tracking-tight">
              Showing {startIndex + 1}-{Math.min(endIndex, filteredRoles.length)} of {filteredRoles.length} results
              {selectedCategory && ` in ${selectedCategory}`}
            </p>
            <div className="flex gap-2">
              <button
                onClick={handlePrevPage}
                disabled={!hasPrevPage}
                className={`p-1.5 border border-slate-200 dark:border-slate-700 rounded transition-colors ${
                  hasPrevPage
                    ? 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer'
                    : 'text-slate-300 dark:text-slate-600 cursor-not-allowed'
                }`}
              >
                <span className="material-symbols-outlined text-sm">chevron_left</span>
              </button>
              <button
                onClick={handleNextPage}
                disabled={!hasNextPage}
                className={`p-1.5 border border-slate-200 dark:border-slate-700 rounded transition-colors ${
                  hasNextPage
                    ? 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer'
                    : 'text-slate-300 dark:text-slate-600 cursor-not-allowed'
                }`}
              >
                <span className="material-symbols-outlined text-sm">chevron_right</span>
              </button>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
