'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { cityApi } from '@/lib/api';
import * as gtag from '@/lib/gtag';
import type { City } from '@/types';

export default function Home() {
  const router = useRouter();
  const [cities, setCities] = useState<City[]>([]);
  const [selectedCity, setSelectedCity] = useState<string>('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadCities();
  }, []);

  const loadCities = async () => {
    try {
      const data = await cityApi.getCities();
      setCities(data);
      if (data.length > 0) {
        setSelectedCity(data[0].slug);
      }
    } catch (error) {
      console.error('Error loading cities:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleViewCity = () => {
    if (selectedCity) {
      // Track CTA click
      gtag.event({
        action: 'view_city_insights',
        params: { city_name: selectedCity },
      });

      router.push(`/city/${selectedCity.toLowerCase()}`);
    }
  };

  const handleCityChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const city = e.target.value;
    setSelectedCity(city);

    // Track city selection
    gtag.event({
      action: 'city_selected',
      params: { city_name: city },
    });
  };

  const handleCityCardClick = (e: React.MouseEvent, citySlug: string) => {
    e.preventDefault();

    // Track city card click
    gtag.event({
      action: 'view_city_insights',
      params: { city_name: citySlug, source: 'city_grid' },
    });

    router.push(`/city/${citySlug}`);
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-primary-50 to-white">
      {/* Hero Section */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-20 pb-16">
        <div className="text-center">
          <h1 className="text-5xl font-bold text-gray-900 mb-6">
            Find the Best Cities for Your Career
          </h1>
          <p className="text-xl text-gray-600 mb-12 max-w-3xl mx-auto">
          Discover which UK cities are hiring most for specific roles, 
          based on real job posting volumes, salary ranges, and hiring trends.
          </p>

          {/* City Selector */}
          <div className="max-w-md mx-auto bg-white p-6 rounded-lg shadow-lg">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Select a City
            </label>
            <select
              value={selectedCity}
              onChange={handleCityChange}
              className="w-full px-4 py-3 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500 mb-4"
              disabled={loading}
            >
              {loading ? (
                <option>Loading cities...</option>
              ) : (
                cities.map((city) => (
                  <option key={city.slug} value={city.slug}>
                    {city.name}
                  </option>
                ))
              )}
            </select>
            <button
              onClick={handleViewCity}
              disabled={!selectedCity || loading}
              className="w-full bg-primary-600 text-white py-3 px-6 rounded-md font-semibold hover:bg-primary-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              View City Jobs
            </button>
          </div>
        </div>
      </div>

      {/* Value Props */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="grid md:grid-cols-3 gap-8">
          <div className="bg-white p-8 rounded-lg shadow-md">
            <div className="w-12 h-12 bg-primary-100 rounded-lg flex items-center justify-center mb-4">
              <svg
                className="w-6 h-6 text-primary-600"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"
                />
              </svg>
            </div>
            <h3 className="text-xl font-semibold text-gray-900 mb-2">
              Data-Driven Insights
            </h3>
            <p className="text-gray-600">
              See which roles are most in-demand in each city based on real job
              posting data.
            </p>
          </div>

          <div className="bg-white p-8 rounded-lg shadow-md">
            <div className="w-12 h-12 bg-primary-100 rounded-lg flex items-center justify-center mb-4">
              <svg
                className="w-6 h-6 text-primary-600"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6"
                />
              </svg>
            </div>
            <h3 className="text-xl font-semibold text-gray-900 mb-2">
              Spot Trends Early
            </h3>
            <p className="text-gray-600">
              Track which roles are growing fastest to stay ahead of the job
              market.
            </p>
          </div>

          <div className="bg-white p-8 rounded-lg shadow-md">
            <div className="w-12 h-12 bg-primary-100 rounded-lg flex items-center justify-center mb-4">
              <svg
                className="w-6 h-6 text-primary-600"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z"
                />
              </svg>
            </div>
            <h3 className="text-xl font-semibold text-gray-900 mb-2">
              Compare Cities
            </h3>
            <p className="text-gray-600">
              Side-by-side comparison to help you decide where to focus your job
              search.
            </p>
          </div>
        </div>
      </div>

      {/* Cities Grid */}
      {!loading && cities.length > 0 && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
          <h2 className="text-3xl font-bold text-gray-900 mb-8">
            Explore UK Cities
          </h2>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {cities.map((city) => (
              <a
                key={city.slug}
                href={`/city/${city.slug}`}
                onClick={(e) => handleCityCardClick(e, city.slug)}
                className="bg-white p-6 rounded-lg shadow-md hover:shadow-lg transition-shadow"
              >
                <h3 className="text-xl font-semibold text-gray-900 mb-2">
                  {city.name}
                </h3>
                {city.region && (
                  <p className="text-sm text-gray-500 mb-3">{city.region}</p>
                )}
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600">Total Jobs:</span>
                    <span className="font-semibold">{city.total_jobs.toLocaleString()}</span>
                  </div>
                  {city.top_category && (
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-600">Top Category:</span>
                      <span className="font-semibold">{city.top_category}</span>
                    </div>
                  )}
                  {city.median_salary && (
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-600">Median Salary:</span>
                      <span className="font-semibold">
                        £{Math.round(city.median_salary).toLocaleString()}
                      </span>
                    </div>
                  )}
                </div>
              </a>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
