'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { cityApi } from '@/lib/api';
import * as gtag from '@/lib/gtag';
import { DEFAULT_CITY_IMAGE, getCityImage, getCityLabel } from '@/lib/cityImages';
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

    gtag.event({
      action: 'city_selected',
      params: { city_name: city },
    });
  };

  const handleCityCardClick = (e: React.MouseEvent, citySlug: string) => {
    e.preventDefault();

    gtag.event({
      action: 'view_city_insights',
      params: { city_name: citySlug, source: 'city_grid' },
    });

    router.push(`/city/${citySlug}`);
  };

  // Calculate stats from real data
  const totalJobs = cities.reduce((sum, city) => sum + city.total_jobs, 0);
  const avgSalary = cities.length > 0
    ? cities.reduce((sum, city) => sum + (city.median_salary || 0), 0) / cities.filter(c => c.median_salary).length
    : 0;

  return (
    <div className="min-h-screen bg-background-light dark:bg-background-dark">
      {/* Hero Section */}
      <section className="relative overflow-hidden pt-16 pb-24 md:pt-24 md:pb-32">
        {/* Background Map Graphic */}
        <div className="absolute inset-0 z-0 opacity-5 dark:opacity-10 pointer-events-none flex justify-center items-center overflow-hidden">
          <svg className="w-full h-full max-w-[1200px]" fill="none" viewBox="0 0 500 800" xmlns="http://www.w3.org/2000/svg">
            <path d="M150 700L160 680L180 670L190 640L210 630L220 590L240 580L250 550L270 540L280 500L300 490L310 450L330 440L340 400L360 390L370 350L390 340L400 300L420 290L430 250" stroke="currentColor" strokeDasharray="8 8" strokeWidth="2" />
            <circle cx="200" cy="650" fill="currentColor" r="4" />
            <circle cx="280" cy="520" fill="currentColor" r="4" />
            <circle cx="360" cy="380" fill="currentColor" r="4" />
            <path d="M100 750C150 720 200 780 250 750C300 720 350 780 400 750" stroke="currentColor" strokeOpacity="0.2" />
          </svg>
        </div>

        <div className="max-w-[1280px] mx-auto px-6 relative z-10 text-center">
          <div className="max-w-[800px] mx-auto flex flex-col items-center">
            <h1 className="text-4xl md:text-6xl font-black tracking-tight leading-[1.1] mb-6 text-slate-900 dark:text-white">
              Find the Best <span className="text-primary">UK Cities</span> for Your Career
            </h1>
            <p className="text-lg md:text-xl text-slate-600 dark:text-slate-400 mb-10 max-w-[640px]">
              Data-driven insights showing which roles are most in-demand across major UK cities. Real job posting data, updated daily.
            </p>

            {/* City Selector */}
            <div className="w-full max-w-[600px] bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 p-2 rounded-xl shadow-xl flex flex-col md:flex-row gap-2">
              <div className="flex-1 flex items-center px-4 gap-3 border-b md:border-b-0 md:border-r border-slate-100 dark:border-slate-700">
                <span className="material-symbols-outlined text-slate-400 text-xl">location_on</span>
                <select
                  value={selectedCity}
                  onChange={handleCityChange}
                  className="w-full bg-transparent border-none focus:ring-0 text-slate-900 dark:text-white appearance-none py-3 font-medium cursor-pointer"
                  disabled={loading}
                >
                  {loading ? (
                    <option>Loading cities...</option>
                  ) : (
                    <>
                      <option value="">Select a City</option>
                      {cities.map((city) => (
                        <option key={city.slug} value={city.slug}>
                          {city.name}
                        </option>
                      ))}
                    </>
                  )}
                </select>
              </div>
              <button
                onClick={handleViewCity}
                disabled={!selectedCity || loading}
                className="bg-primary hover:bg-primary/90 text-white px-8 py-3 rounded-lg font-bold transition-all shadow-lg shadow-primary/20 whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed"
              >
                View City Jobs
              </button>
            </div>

            {/* Stats */}
            <div className="mt-8 flex flex-wrap justify-center gap-6 text-sm text-slate-500 dark:text-slate-400">
              <span className="flex items-center gap-1.5">
                <span className="material-symbols-outlined text-[18px]">location_city</span>
                {cities.length} Cities
              </span>
              <span className="flex items-center gap-1.5">
                <span className="material-symbols-outlined text-[18px]">work</span>
                {totalJobs.toLocaleString()}+ Jobs
              </span>
              <span className="flex items-center gap-1.5">
                <span className="material-symbols-outlined text-[18px]">update</span>
                Updated Daily
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Stats Bar */}
      {!loading && cities.length > 0 && (
        <section className="max-w-[1280px] mx-auto px-6 mb-20">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="flex flex-col gap-2 rounded-xl p-8 border border-slate-200 dark:border-slate-700 bg-white/50 dark:bg-slate-800/50 backdrop-blur-sm">
              <p className="text-slate-500 dark:text-slate-400 text-sm font-medium uppercase tracking-wider">UK Cities</p>
              <div className="flex items-baseline gap-2">
                <p className="text-4xl font-bold tracking-tight text-slate-900 dark:text-white">{cities.length}</p>
                <span className="text-primary text-sm font-bold">Live</span>
              </div>
              <p className="text-xs text-slate-400 mt-1">Major employment hubs covered</p>
            </div>

            <div className="flex flex-col gap-2 rounded-xl p-8 border border-slate-200 dark:border-slate-700 bg-white/50 dark:bg-slate-800/50 backdrop-blur-sm">
              <p className="text-slate-500 dark:text-slate-400 text-sm font-medium uppercase tracking-wider">Active Jobs</p>
              <div className="flex items-baseline gap-2">
                <p className="text-4xl font-bold tracking-tight text-slate-900 dark:text-white">{(totalJobs / 1000).toFixed(1)}K</p>
                <span className="text-emerald-500 text-sm font-bold flex items-center">
                  <span className="material-symbols-outlined text-[16px]">trending_up</span>
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-1">Across all categories</p>
            </div>

            <div className="flex flex-col gap-2 rounded-xl p-8 border border-slate-200 dark:border-slate-700 bg-white/50 dark:bg-slate-800/50 backdrop-blur-sm">
              <p className="text-slate-500 dark:text-slate-400 text-sm font-medium uppercase tracking-wider">Avg. Salary</p>
              <div className="flex items-baseline gap-2">
                <p className="text-4xl font-bold tracking-tight text-slate-900 dark:text-white">
                  £{avgSalary > 0 ? Math.round(avgSalary / 1000) : 0}K
                </p>
              </div>
              <p className="text-xs text-slate-400 mt-1">Median across all cities</p>
            </div>
          </div>
        </section>
      )}

      {/* Features Section */}
      <section className="max-w-[1280px] mx-auto px-6 py-20 bg-slate-50 dark:bg-slate-900/20 rounded-[2rem] mb-20">
        <div className="mb-16">
          <h2 className="text-3xl md:text-4xl font-black mb-4 text-slate-900 dark:text-white">
            Why WhereTheJobsAre?
          </h2>
          <p className="text-slate-600 dark:text-slate-400 max-w-[600px] text-lg">
            Real-time job market intelligence to help you make smarter career decisions across the UK.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          <div className="group p-8 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-primary/50 transition-all duration-300">
            <div className="w-12 h-12 bg-primary/10 rounded-lg flex items-center justify-center text-primary mb-6 group-hover:scale-110 transition-transform">
              <span className="material-symbols-outlined text-[32px]">map</span>
            </div>
            <h3 className="text-xl font-bold mb-3 text-slate-900 dark:text-white">City-First Insights</h3>
            <p className="text-slate-500 dark:text-slate-400 leading-relaxed">
              Granular data for each city showing which roles dominate local job markets and where opportunities are growing.
            </p>
          </div>

          <div className="group p-8 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-primary/50 transition-all duration-300">
            <div className="w-12 h-12 bg-primary/10 rounded-lg flex items-center justify-center text-primary mb-6 group-hover:scale-110 transition-transform">
              <span className="material-symbols-outlined text-[32px]">target</span>
            </div>
            <h3 className="text-xl font-bold mb-3 text-slate-900 dark:text-white">Relevance Scoring</h3>
            <p className="text-slate-500 dark:text-slate-400 leading-relaxed">
              Our algorithm ranks roles by demand, growth trends, and salary to show you where your skills are most valued.
            </p>
          </div>

          <div className="group p-8 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-primary/50 transition-all duration-300">
            <div className="w-12 h-12 bg-primary/10 rounded-lg flex items-center justify-center text-primary mb-6 group-hover:scale-110 transition-transform">
              <span className="material-symbols-outlined text-[32px]">query_stats</span>
            </div>
            <h3 className="text-xl font-bold mb-3 text-slate-900 dark:text-white">Track Trends</h3>
            <p className="text-slate-500 dark:text-slate-400 leading-relaxed">
              Real-time salary and vacancy trends updated daily. Spot emerging hiring booms before they hit the mainstream.
            </p>
          </div>
        </div>
      </section>

      {/* Cities Preview - Top 3 */}
      {!loading && cities.length > 0 && (
        <section className="max-w-[1280px] mx-auto px-6 py-16">
          <div className="mb-12">
            <h2 className="text-3xl md:text-4xl font-black mb-4 text-slate-900 dark:text-white">
              Popular Cities
            </h2>
            <p className="text-slate-600 dark:text-slate-400 text-lg">
              Explore job market insights across major UK employment hubs
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
            {cities.slice(0, 3).map((city) => (
              <a
                key={city.slug}
                href={`/city/${city.slug}`}
                onClick={(e) => handleCityCardClick(e, city.slug)}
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
                </div>
              </a>
            ))}
          </div>

          {/* View All Cities Button */}
          <div className="text-center">
            <a
              href="/cities"
              className="inline-flex items-center gap-2 bg-white dark:bg-slate-800 text-slate-900 dark:text-white px-8 py-4 rounded-xl font-bold border-2 border-slate-200 dark:border-slate-700 hover:border-primary hover:text-primary transition-all shadow-sm hover:shadow-md"
            >
              View All {cities.length} Cities
              <span className="material-symbols-outlined">arrow_forward</span>
            </a>
          </div>
        </section>
      )}

      {/* CTA Section */}
      <section className="max-w-[1280px] mx-auto px-6 py-24">
        <div className="relative rounded-3xl overflow-hidden bg-primary p-12 md:p-20 text-center">
          <div className="absolute inset-0 opacity-10" style={{ backgroundImage: 'radial-gradient(circle at 2px 2px, white 1px, transparent 0)', backgroundSize: '24px 24px' }} />

          <div className="relative z-10 flex flex-col items-center max-w-[700px] mx-auto">
            <h2 className="text-3xl md:text-5xl font-black text-white mb-6 leading-tight">
              Ready to find your ideal city?
            </h2>
            <p className="text-white/90 text-lg md:text-xl mb-10">
              Compare cities, explore roles, and discover where your skills are in highest demand across the UK.
            </p>

            <div className="flex flex-col sm:flex-row gap-4 w-full justify-center">
              <button
                onClick={() => {
                  gtag.event({ action: 'cta_explore_cities', params: {} });
                  router.push('/cities');
                }}
                className="bg-white text-primary px-10 py-4 rounded-xl font-bold text-lg hover:bg-slate-50 transition-all shadow-xl"
              >
                Explore Cities
              </button>
              <a
                href="/compare"
                className="bg-white/10 border-2 border-white/30 text-white px-10 py-4 rounded-xl font-bold text-lg hover:bg-white/20 transition-all backdrop-blur-sm"
              >
                Compare Cities
              </a>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
