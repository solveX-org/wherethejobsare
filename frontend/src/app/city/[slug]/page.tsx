'use client';

import { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import { cityApi } from '@/lib/api';
import type { CityDetail, TopRole } from '@/types';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';

const COLORS = ['#0ea5e9', '#06b6d4', '#8b5cf6', '#ec4899', '#f59e0b', '#10b981'];

export default function CityPage() {
  const params = useParams();
  const citySlug = params.slug as string;

  const [cityDetail, setCityDetail] = useState<CityDetail | null>(null);
  const [roles, setRoles] = useState<TopRole[]>([]);
  const [loading, setLoading] = useState(true);
  const [timeframe, setTimeframe] = useState<'6m' | '12m'>('6m');

  useEffect(() => {
    if (citySlug) {
      loadCityData();
    }
  }, [citySlug, timeframe]);

  const loadCityData = async () => {
    try {
      const [detail, rolesData] = await Promise.all([
        cityApi.getCityDetail(citySlug, timeframe),
        cityApi.getCityRoles(citySlug, { limit: 20 }),
      ]);
      setCityDetail(detail);
      setRoles(rolesData);
    } catch (error) {
      console.error('Error loading city data:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-xl text-gray-600">Loading...</div>
      </div>
    );
  }

  if (!cityDetail) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-xl text-gray-600">City not found</div>
      </div>
    );
  }

  const categoryData = Object.entries(cityDetail.category_shares).map(([name, value]) => ({
    name,
    value: value * 100,
  }));

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-4xl font-bold text-gray-900 mb-2">
            {cityDetail.name}
          </h1>
          {cityDetail.region && (
            <p className="text-lg text-gray-600">{cityDetail.region}</p>
          )}
          <p className="text-sm text-gray-500 mt-2">
            Last updated: {new Date(cityDetail.last_updated).toLocaleDateString()}
          </p>
        </div>

        {/* KPI Tiles */}
        <div className="grid md:grid-cols-4 gap-6 mb-8">
          <div className="bg-white p-6 rounded-lg shadow">
            <div className="text-sm text-gray-600 mb-1">Total Active Jobs</div>
            <div className="text-3xl font-bold text-primary-600">
              {cityDetail.kpis.total_jobs.toLocaleString()}
            </div>
          </div>
          <div className="bg-white p-6 rounded-lg shadow">
            <div className="text-sm text-gray-600 mb-1">Top Category</div>
            <div className="text-2xl font-bold text-gray-900">
              {cityDetail.kpis.top_category || 'N/A'}
            </div>
            {cityDetail.kpis.top_category_share && (
              <div className="text-sm text-gray-500">
                {(cityDetail.kpis.top_category_share * 100).toFixed(1)}% of jobs
              </div>
            )}
          </div>
          <div className="bg-white p-6 rounded-lg shadow">
            <div className="text-sm text-gray-600 mb-1">Fastest Growing</div>
            <div className="text-xl font-bold text-gray-900">
              {cityDetail.kpis.fastest_growing_role || 'N/A'}
            </div>
            {cityDetail.kpis.fastest_growing_role_growth && (
              <div className="text-sm text-green-600 font-semibold">
                +{cityDetail.kpis.fastest_growing_role_growth.toFixed(1)}%
              </div>
            )}
          </div>
          <div className="bg-white p-6 rounded-lg shadow">
            <div className="text-sm text-gray-600 mb-1">Median Salary</div>
            <div className="text-3xl font-bold text-gray-900">
              {cityDetail.kpis.median_salary
                ? `£${Math.round(cityDetail.kpis.median_salary).toLocaleString()}`
                : 'N/A'}
            </div>
          </div>
        </div>

        {/* Top Roles Table */}
        <div className="bg-white rounded-lg shadow mb-8">
          <div className="px-6 py-4 border-b border-gray-200">
            <h2 className="text-2xl font-bold text-gray-900">Top Roles</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                    Rank
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                    Role
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                    Relevance
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                    Jobs
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                    Share
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                    Trend (6m)
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                    Avg Salary
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {roles.map((role) => (
                  <tr key={role.rank} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                      {role.rank}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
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
                        <span className={role.trend_6m >= 0 ? 'text-green-600' : 'text-red-600'}>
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
        </div>

        {/* Charts */}
        <div className="grid md:grid-cols-2 gap-8">
          {/* Category Distribution */}
          <div className="bg-white rounded-lg shadow p-6">
            <h3 className="text-xl font-bold text-gray-900 mb-4">
              Role Distribution by Category
            </h3>
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie
                  data={categoryData}
                  cx="50%"
                  cy="50%"
                  labelLine={false}
                  label={(entry) => `${entry.name}: ${entry.value.toFixed(0)}%`}
                  outerRadius={80}
                  fill="#8884d8"
                  dataKey="value"
                >
                  {categoryData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>

          {/* Time Series */}
          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-xl font-bold text-gray-900">Job Volume Trend</h3>
              <select
                value={timeframe}
                onChange={(e) => setTimeframe(e.target.value as '6m' | '12m')}
                className="px-3 py-1 border border-gray-300 rounded-md text-sm"
              >
                <option value="6m">6 months</option>
                <option value="12m">12 months</option>
              </select>
            </div>
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={cityDetail.timeseries}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis
                  dataKey="date"
                  tickFormatter={(date) => new Date(date).toLocaleDateString('en-US', { month: 'short' })}
                />
                <YAxis />
                <Tooltip
                  labelFormatter={(date) => new Date(date).toLocaleDateString()}
                />
                <Line
                  type="monotone"
                  dataKey="value"
                  stroke="#0ea5e9"
                  strokeWidth={2}
                  dot={{ r: 3 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
