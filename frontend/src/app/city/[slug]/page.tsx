'use client';

import { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import { cityApi } from '@/lib/api';
import * as gtag from '@/lib/gtag';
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
  Legend,
} from 'recharts';

const COLORS = ['#0ea5e9', '#06b6d4', '#8b5cf6', '#ec4899', '#f59e0b', '#10b981', '#f43f5e', '#84cc16'];

// Date range options
const DATE_RANGES = [
  { value: 3, label: '3M' },
  { value: 6, label: '6M' },
  { value: 12, label: '1Y' },
  { value: 24, label: '2Y' },
];

const INITIAL_ROLES_COUNT = 20;
const ROLES_INCREMENT = 20;

export default function CityPage() {
  const params = useParams();
  const citySlug = params.slug as string;

  const [cityDetail, setCityDetail] = useState<CityDetail | null>(null);
  const [roles, setRoles] = useState<TopRole[]>([]);
  const [histogram, setHistogram] = useState<any>(null);
  const [salaryDistribution, setSalaryDistribution] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [timeframe, setTimeframe] = useState<'6m' | '12m'>('6m');
  const [dateRangeMonths, setDateRangeMonths] = useState(6);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [visibleRolesCount, setVisibleRolesCount] = useState(INITIAL_ROLES_COUNT);

  useEffect(() => {
    if (citySlug) {
      loadCityData();
    }
  }, [citySlug, timeframe, dateRangeMonths]);

  const loadCityData = async () => {
    try {
      setLoading(true);
      const [detail, rolesData, histogramData, salaryData] = await Promise.all([
        cityApi.getCityDetail(citySlug, timeframe),
        cityApi.getCityRoles(citySlug, { limit: 100 }), // Fetch up to 100 roles
        cityApi.getCityHistogram(citySlug, dateRangeMonths).catch(() => null),
        cityApi.getCitySalaryDistribution(citySlug).catch(() => null),
      ]);

      setCityDetail(detail);
      setRoles(rolesData);
      setHistogram(histogramData);
      setSalaryDistribution(salaryData);

      // Track page view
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
    setVisibleRolesCount(INITIAL_ROLES_COUNT); // Reset to initial count when filtering

    // Track category filter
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

    // Track date range change
    gtag.event({
      action: 'change_date_range',
      params: {
        city_name: citySlug,
        months: months
      },
    });
  };

  const handleLoadMore = () => {
    setVisibleRolesCount(prev => prev + ROLES_INCREMENT);

    gtag.event({
      action: 'load_more_roles',
      params: { city_name: citySlug },
    });
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600 mb-4"></div>
          <div className="text-xl text-gray-600">Loading city data...</div>
        </div>
      </div>
    );
  }

  if (!cityDetail) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="text-6xl mb-4">🏙️</div>
          <div className="text-2xl font-bold text-gray-900 mb-2">City not found</div>
          <div className="text-gray-600">The city you're looking for doesn't exist.</div>
          <a href="/" className="mt-4 inline-block text-primary-600 hover:underline">
            ← Back to cities
          </a>
        </div>
      </div>
    );
  }

  // Get top 6 categories for pie chart, combine rest into "Others"
  const categoryEntries = Object.entries(cityDetail.category_shares)
    .map(([name, value]) => ({ name, value: value * 100 }))
    .sort((a, b) => b.value - a.value);

  const topCategories = categoryEntries.slice(0, 6);
  const othersValue = categoryEntries.slice(6).reduce((sum, cat) => sum + cat.value, 0);

  const categoryData = othersValue > 0
    ? [...topCategories, { name: 'Others', value: othersValue }]
    : topCategories;

  // Filter roles by selected category
  const filteredRoles = selectedCategory
    ? roles.filter(role => role.category === selectedCategory)
    : roles;

  // Visible roles (with pagination)
  const visibleRoles = filteredRoles.slice(0, visibleRolesCount);
  const hasMoreRoles = filteredRoles.length > visibleRolesCount;

  // Transform histogram data for chart
  const histogramChartData = histogram?.month
    ? Object.entries(histogram.month).map(([date, count]) => ({
        date,
        value: count as number,
      }))
    : cityDetail.timeseries;

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-8">
        {/* Header */}
        <div className="mb-6 sm:mb-8 animate-fadeIn">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-gray-900 mb-2">
                {cityDetail.name}
              </h1>
              {cityDetail.region && (
                <p className="text-base sm:text-lg text-gray-600">{cityDetail.region}</p>
              )}
              <p className="text-xs sm:text-sm text-gray-500 mt-2">
                Last updated: {new Date(cityDetail.last_updated).toLocaleDateString()}
              </p>
            </div>
            <a
              href="/"
              className="mt-4 sm:mt-0 inline-flex items-center text-primary-600 hover:text-primary-700 transition-colors"
            >
              <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
              </svg>
              Back to cities
            </a>
          </div>
        </div>

        {/* KPI Tiles - Responsive Grid */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-6 mb-6 sm:mb-8">
          <div className="bg-white p-4 sm:p-6 rounded-lg shadow hover:shadow-lg transition-shadow animate-slideUp">
            <div className="text-xs sm:text-sm text-gray-600 mb-1">Total Active Jobs</div>
            <div className="text-2xl sm:text-3xl font-bold text-primary-600">
              {cityDetail.kpis.total_jobs.toLocaleString()}
            </div>
          </div>
          <div className="bg-white p-4 sm:p-6 rounded-lg shadow hover:shadow-lg transition-shadow animate-slideUp animation-delay-100">
            <div className="text-xs sm:text-sm text-gray-600 mb-1">Top Category</div>
            <div className="text-lg sm:text-2xl font-bold text-gray-900 truncate">
              {cityDetail.kpis.top_category || 'N/A'}
            </div>
            {cityDetail.kpis.top_category_share && (
              <div className="text-xs sm:text-sm text-gray-500">
                {(cityDetail.kpis.top_category_share * 100).toFixed(1)}% of jobs
              </div>
            )}
          </div>
          <div className="bg-white p-4 sm:p-6 rounded-lg shadow hover:shadow-lg transition-shadow animate-slideUp animation-delay-200">
            <div className="text-xs sm:text-sm text-gray-600 mb-1">Fastest Growing</div>
            <div className="text-base sm:text-xl font-bold text-gray-900 truncate">
              {cityDetail.kpis.fastest_growing_role || 'N/A'}
            </div>
            {cityDetail.kpis.fastest_growing_role_growth && (
              <div className="text-xs sm:text-sm text-green-600 font-semibold">
                +{cityDetail.kpis.fastest_growing_role_growth.toFixed(1)}%
              </div>
            )}
          </div>
          <div className="bg-white p-4 sm:p-6 rounded-lg shadow hover:shadow-lg transition-shadow animate-slideUp animation-delay-300">
            <div className="text-xs sm:text-sm text-gray-600 mb-1">Median Salary</div>
            <div className="text-2xl sm:text-3xl font-bold text-gray-900">
              {cityDetail.kpis.median_salary
                ? `£${Math.round(cityDetail.kpis.median_salary / 1000)}k`
                : 'N/A'}
            </div>
          </div>
        </div>

        {/* Top Roles Table - NOW FIRST */}
        <div className="bg-white rounded-lg shadow mb-6 sm:mb-8 animate-slideUp animation-delay-200">
          <div className="px-4 sm:px-6 py-4 border-b border-gray-200">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-xl sm:text-2xl font-bold text-gray-900">
                  Top Roles {selectedCategory && `in ${selectedCategory}`}
                </h2>
                <p className="text-sm text-gray-600 mt-1">
                  Showing {visibleRoles.length} of {filteredRoles.length} role{filteredRoles.length !== 1 ? 's' : ''}
                </p>
              </div>
              {selectedCategory && (
                <button
                  onClick={() => setSelectedCategory(null)}
                  className="mt-2 sm:mt-0 text-sm text-primary-600 hover:text-primary-800 font-medium"
                >
                  Clear filter
                </button>
              )}
            </div>
          </div>

          {/* Mobile: Card View */}
          <div className="block lg:hidden divide-y divide-gray-200">
            {visibleRoles.map((role) => (
              <div key={role.rank} className="p-4 hover:bg-gray-50 transition-colors">
                <div className="flex justify-between items-start mb-2">
                  <div className="flex-1">
                    <div className="flex items-center space-x-2">
                      <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-primary-100 text-primary-800 text-xs font-bold">
                        {role.rank}
                      </span>
                      <span className="font-medium text-gray-900">{role.role}</span>
                    </div>
                    <div className="text-sm text-gray-500 mt-1">{role.category}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-lg font-bold text-primary-600">
                      {role.relevance_score.toFixed(1)}
                    </div>
                    <div className="text-xs text-gray-500">Score</div>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2 mt-3 text-sm">
                  <div>
                    <div className="text-gray-600">Jobs</div>
                    <div className="font-semibold">{role.job_count.toLocaleString()}</div>
                  </div>
                  <div>
                    <div className="text-gray-600">Share</div>
                    <div className="font-semibold">{role.job_share.toFixed(1)}%</div>
                  </div>
                  <div>
                    <div className="text-gray-600">Trend (6m)</div>
                    <div className={`font-semibold ${role.trend_6m && role.trend_6m >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                      {role.trend_6m !== null && role.trend_6m !== undefined
                        ? `${role.trend_6m >= 0 ? '+' : ''}${role.trend_6m.toFixed(1)}%`
                        : 'N/A'
                      }
                    </div>
                  </div>
                  <div>
                    <div className="text-gray-600">Avg Salary</div>
                    <div className="font-semibold">
                      {role.salary_median
                        ? `£${Math.round(role.salary_median).toLocaleString()}`
                        : 'N/A'}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Desktop: Table View */}
          <div className="hidden lg:block overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Rank
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Role
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Relevance
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Jobs
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Share
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Trend (6m)
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Avg Salary
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {visibleRoles.map((role) => (
                  <tr key={role.rank} className="hover:bg-gray-50 transition-colors">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-primary-100 text-primary-800 text-sm font-bold">
                        {role.rank}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <div className="text-sm font-medium text-gray-900">{role.role}</div>
                      <div className="text-sm text-gray-500">{role.category}</div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm font-bold text-primary-600">
                        {role.relevance_score.toFixed(1)}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      {role.job_count.toLocaleString()}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                      {role.job_share.toFixed(1)}%
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm">
                      {role.trend_6m !== null && role.trend_6m !== undefined ? (
                        <span className={role.trend_6m >= 0 ? 'text-green-600 font-semibold' : 'text-red-600 font-semibold'}>
                          {role.trend_6m >= 0 ? '+' : ''}{role.trend_6m.toFixed(1)}%
                        </span>
                      ) : (
                        <span className="text-gray-400">N/A</span>
                      )}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      {role.salary_median
                        ? `£${Math.round(role.salary_median).toLocaleString()}`
                        : 'N/A'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Load More Button */}
          {hasMoreRoles && (
            <div className="px-4 sm:px-6 py-4 border-t border-gray-200 text-center">
              <button
                onClick={handleLoadMore}
                className="inline-flex items-center px-6 py-3 border border-primary-600 rounded-md shadow-sm text-sm font-medium text-primary-600 bg-white hover:bg-primary-50 transition-colors"
              >
                <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
                Show {Math.min(ROLES_INCREMENT, filteredRoles.length - visibleRolesCount)} More Roles
              </button>
            </div>
          )}
        </div>

        {/* Charts Section - NOW SECOND */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 sm:gap-8 mb-6 sm:mb-8">
          {/* Category Distribution with Compact Legend */}
          <div className="bg-white rounded-lg shadow p-4 sm:p-6 animate-fadeIn">
            <h3 className="text-lg sm:text-xl font-bold text-gray-900 mb-4">
              Role Distribution
            </h3>
            <div className="flex flex-col items-center">
              {/* Pie Chart - Larger */}
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie
                    data={categoryData}
                    cx="50%"
                    cy="50%"
                    outerRadius={100}
                    fill="#8884d8"
                    dataKey="value"
                    onClick={(data) => data.name !== 'Others' && handleCategoryClick(data.name)}
                    className="cursor-pointer"
                  >
                    {categoryData.map((entry, index) => (
                      <Cell
                        key={`cell-${index}`}
                        fill={COLORS[index % COLORS.length]}
                        opacity={selectedCategory && selectedCategory !== entry.name ? 0.3 : 1}
                        className="transition-opacity hover:opacity-80"
                      />
                    ))}
                  </Pie>
                  <Tooltip formatter={(value: number) => `${value.toFixed(1)}%`} />
                </PieChart>
              </ResponsiveContainer>

              {/* Compact Legend Below Chart */}
              <div className="w-full mt-4 grid grid-cols-2 sm:grid-cols-3 gap-2">
                {categoryData.map((entry, index) => (
                  <button
                    key={entry.name}
                    onClick={() => entry.name !== 'Others' && handleCategoryClick(entry.name)}
                    disabled={entry.name === 'Others'}
                    className={`text-left p-2 rounded hover:bg-gray-50 transition-colors text-sm ${
                      selectedCategory === entry.name ? 'bg-blue-50 border border-blue-200' : ''
                    } ${entry.name === 'Others' ? 'cursor-default opacity-60' : ''}`}
                  >
                    <div className="flex items-center">
                      <div
                        className="w-3 h-3 rounded-full mr-2 flex-shrink-0"
                        style={{ backgroundColor: COLORS[index % COLORS.length] }}
                      />
                      <div className="flex-1 min-w-0">
                        <div className="text-xs font-medium text-gray-900 truncate">
                          {entry.name}
                        </div>
                        <div className="text-xs text-gray-600">
                          {entry.value.toFixed(1)}%
                        </div>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Time Series with Extended Date Range */}
          <div className="bg-white rounded-lg shadow p-4 sm:p-6 animate-fadeIn animation-delay-100">
            <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center mb-4 space-y-2 sm:space-y-0">
              <h3 className="text-lg sm:text-xl font-bold text-gray-900">Job Volume Trend</h3>

              {/* Date Range Selector - Compact */}
              <div className="flex flex-wrap gap-1">
                {DATE_RANGES.map((range) => (
                  <button
                    key={range.value}
                    onClick={() => handleDateRangeChange(range.value)}
                    className={`px-3 py-1 rounded-md text-xs font-medium transition-colors ${
                      dateRangeMonths === range.value
                        ? 'bg-primary-600 text-white'
                        : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                    }`}
                  >
                    {range.label}
                  </button>
                ))}
              </div>
            </div>
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={histogramChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                <XAxis
                  dataKey="date"
                  tickFormatter={(date) => {
                    const d = new Date(date);
                    return d.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
                  }}
                  tick={{ fontSize: 11 }}
                />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip
                  labelFormatter={(date) => new Date(date).toLocaleDateString()}
                  contentStyle={{ fontSize: '12px' }}
                />
                <Line
                  type="monotone"
                  dataKey="value"
                  stroke="#0ea5e9"
                  strokeWidth={2}
                  dot={{ r: 3 }}
                  activeDot={{ r: 5 }}
                  animationDuration={500}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Salary Distribution Chart - Full Width */}
        {salaryDistribution && Object.keys(salaryDistribution).length > 0 && (
          <div className="bg-white rounded-lg shadow p-4 sm:p-6 mb-6 sm:mb-8 animate-fadeIn animation-delay-200">
            <h3 className="text-lg sm:text-xl font-bold text-gray-900 mb-4">
              Salary Distribution
            </h3>
            <ResponsiveContainer width="100%" height={350}>
              <BarChart
                data={Object.entries(salaryDistribution).map(([range, count]) => ({
                  range: range.replace('_', '-'),
                  count: count as number,
                }))}
                margin={{ top: 20, right: 30, left: 20, bottom: 60 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                <XAxis
                  dataKey="range"
                  angle={-45}
                  textAnchor="end"
                  height={100}
                  tick={{ fontSize: 11 }}
                  label={{ value: 'Salary Range (£)', position: 'insideBottom', offset: -50, fontSize: 12 }}
                />
                <YAxis
                  tick={{ fontSize: 11 }}
                  label={{ value: 'Number of Jobs', angle: -90, position: 'insideLeft', fontSize: 12 }}
                />
                <Tooltip
                  contentStyle={{ fontSize: '12px' }}
                  formatter={(value: number) => [`${value.toLocaleString()} jobs`, 'Count']}
                  labelFormatter={(label) => `Salary: ${label}`}
                />
                <Bar
                  dataKey="count"
                  fill="#0ea5e9"
                  radius={[8, 8, 0, 0]}
                  animationDuration={500}
                />
              </BarChart>
            </ResponsiveContainer>
            <p className="text-xs sm:text-sm text-gray-500 mt-2 text-center">
              Distribution of job postings by salary range
            </p>
          </div>
        )}
      </div>

      {/* Custom CSS for animations */}
      <style jsx>{`
        @keyframes fadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }

        @keyframes slideUp {
          from {
            opacity: 0;
            transform: translateY(20px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        .animate-fadeIn {
          animation: fadeIn 0.5s ease-in;
        }

        .animate-slideUp {
          animation: slideUp 0.5s ease-out;
        }

        .animation-delay-100 {
          animation-delay: 0.1s;
        }

        .animation-delay-200 {
          animation-delay: 0.2s;
        }

        .animation-delay-300 {
          animation-delay: 0.3s;
        }
      `}</style>
    </div>
  );
}
