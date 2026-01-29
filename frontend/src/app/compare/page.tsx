'use client';

import { useState, useEffect } from 'react';
import { cityApi } from '@/lib/api';
import type { City, CompareData } from '@/types';

export default function ComparePage() {
  const [cities, setCities] = useState<City[]>([]);
  const [cityA, setCityA] = useState<string>('');
  const [cityB, setCityB] = useState<string>('');
  const [compareData, setCompareData] = useState<CompareData | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    loadCities();
  }, []);

  const loadCities = async () => {
    try {
      const data = await cityApi.getCities();
      setCities(data);
      if (data.length >= 2) {
        setCityA(data[0].slug);
        setCityB(data[1].slug);
      }
    } catch (error) {
      console.error('Error loading cities:', error);
    }
  };

  const handleCompare = async () => {
    if (!cityA || !cityB) return;

    setLoading(true);
    try {
      const data = await cityApi.compareCities(cityA, cityB);
      setCompareData(data);
    } catch (error) {
      console.error('Error comparing cities:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (cityA && cityB) {
      handleCompare();
    }
  }, [cityA, cityB]);

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <h1 className="text-4xl font-bold text-gray-900 mb-8">
          Compare Cities
        </h1>

        {/* City Selectors */}
        <div className="bg-white rounded-lg shadow p-6 mb-8">
          <div className="grid md:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                City A
              </label>
              <select
                value={cityA}
                onChange={(e) => setCityA(e.target.value)}
                className="w-full px-4 py-3 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
              >
                <option value="">Select a city</option>
                {cities.map((city) => (
                  <option key={city.slug} value={city.slug}>
                    {city.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                City B
              </label>
              <select
                value={cityB}
                onChange={(e) => setCityB(e.target.value)}
                className="w-full px-4 py-3 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
              >
                <option value="">Select a city</option>
                {cities.map((city) => (
                  <option key={city.slug} value={city.slug}>
                    {city.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {loading && (
          <div className="text-center py-12">
            <div className="text-xl text-gray-600">Loading comparison...</div>
          </div>
        )}

        {compareData && !loading && (
          <>
            {/* Insight */}
            <div className="bg-primary-50 border border-primary-200 rounded-lg p-6 mb-8">
              <div className="flex items-start">
                <svg
                  className="w-6 h-6 text-primary-600 mt-1 mr-3 flex-shrink-0"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                  />
                </svg>
                <div>
                  <h3 className="text-lg font-semibold text-primary-900 mb-1">
                    Key Insight
                  </h3>
                  <p className="text-primary-800">{compareData.insight}</p>
                </div>
              </div>
            </div>

            {/* Comparison */}
            <div className="grid md:grid-cols-2 gap-8">
              {/* City A */}
              <div className="bg-white rounded-lg shadow">
                <div className="px-6 py-4 border-b border-gray-200 bg-primary-50">
                  <h2 className="text-2xl font-bold text-gray-900">
                    {compareData.city_a.name}
                  </h2>
                  <p className="text-sm text-gray-600">
                    {compareData.city_a.total_jobs.toLocaleString()} total jobs
                  </p>
                </div>
                <div className="p-6">
                  <h3 className="font-semibold text-gray-900 mb-4">
                    Top 5 Roles
                  </h3>
                  <div className="space-y-4">
                    {compareData.city_a.top_roles.map((role) => (
                      <div
                        key={role.rank}
                        className="border-l-4 border-primary-500 pl-4"
                      >
                        <div className="flex justify-between items-start mb-1">
                          <div className="font-medium text-gray-900">
                            {role.role}
                          </div>
                          <div className="text-sm font-bold text-primary-600">
                            {role.relevance_score.toFixed(1)}
                          </div>
                        </div>
                        <div className="text-sm text-gray-600">
                          {role.category}
                        </div>
                        <div className="flex gap-4 mt-2 text-xs text-gray-500">
                          <span>{role.job_count.toLocaleString()} jobs</span>
                          <span>{role.job_share.toFixed(1)}% share</span>
                          {role.salary_median && (
                            <span>
                              £{Math.round(role.salary_median).toLocaleString()}
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* City B */}
              <div className="bg-white rounded-lg shadow">
                <div className="px-6 py-4 border-b border-gray-200 bg-primary-50">
                  <h2 className="text-2xl font-bold text-gray-900">
                    {compareData.city_b.name}
                  </h2>
                  <p className="text-sm text-gray-600">
                    {compareData.city_b.total_jobs.toLocaleString()} total jobs
                  </p>
                </div>
                <div className="p-6">
                  <h3 className="font-semibold text-gray-900 mb-4">
                    Top 5 Roles
                  </h3>
                  <div className="space-y-4">
                    {compareData.city_b.top_roles.map((role) => (
                      <div
                        key={role.rank}
                        className="border-l-4 border-primary-500 pl-4"
                      >
                        <div className="flex justify-between items-start mb-1">
                          <div className="font-medium text-gray-900">
                            {role.role}
                          </div>
                          <div className="text-sm font-bold text-primary-600">
                            {role.relevance_score.toFixed(1)}
                          </div>
                        </div>
                        <div className="text-sm text-gray-600">
                          {role.category}
                        </div>
                        <div className="flex gap-4 mt-2 text-xs text-gray-500">
                          <span>{role.job_count.toLocaleString()} jobs</span>
                          <span>{role.job_share.toFixed(1)}% share</span>
                          {role.salary_median && (
                            <span>
                              £{Math.round(role.salary_median).toLocaleString()}
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
