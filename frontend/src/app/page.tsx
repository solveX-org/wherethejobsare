'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { cityApi } from '@/lib/api';
import * as gtag from '@/lib/gtag';
import { formatCompact } from '@/lib/format';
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

  // Derived from the cities list
  const totalJobs = cities.reduce((sum, c) => sum + c.total_jobs, 0);
  const salaries = cities.map((c) => c.median_salary).filter((v): v is number => !!v).sort((x, y) => x - y);
  const mid = Math.floor(salaries.length / 2);
  // Median of city medians (not a true national median)
  const medianSalary = salaries.length === 0 ? 0 : salaries.length % 2 ? salaries[mid] : (salaries[mid - 1] + salaries[mid]) / 2;
  const topPaid = [...cities].filter((c) => c.median_salary).sort((x, y) => y.median_salary! - x.median_salary!).slice(0, 5);
  const categoryJobs = new Map<string, number>();
  cities.forEach((c) => c.top_category && categoryJobs.set(c.top_category, (categoryJobs.get(c.top_category) ?? 0) + c.total_jobs));
  const topCategories = [...categoryJobs.entries()].sort((x, y) => y[1] - x[1]).slice(0, 5);
  const updatedAt = cities.length
    ? new Date(Math.max(...cities.map((c) => new Date(c.last_updated).getTime())))
    : null;

  const topByJobs = [...cities].sort((x, y) => y.total_jobs - x.total_jobs);
  const fmtDate = (d: Date) => d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

  return (
    <div className="bg-background-light dark:bg-background-dark text-ink dark:text-white">
      {/* Hero: search first */}
      <section className="max-w-[960px] mx-auto px-6 pt-20 pb-20 md:pt-28 md:pb-24 text-center">
        <p className="text-sm font-semibold text-accent mb-5">UK job market intelligence</p>
        <h1 className="text-5xl md:text-7xl font-extrabold leading-[1.03] mb-6">
          Find the best UK city for your career.
        </h1>
        <p className="text-lg md:text-xl text-ink-2 dark:text-slate-400 max-w-[620px] mx-auto mb-12 leading-relaxed">
          Vacancies, salaries and hiring growth for {cities.length || 30} cities, from live job adverts refreshed daily.
        </p>

        <div className="max-w-[720px] mx-auto bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 p-2.5 rounded-3xl flex flex-col sm:flex-row gap-2 shadow-[0_8px_40px_rgba(0,0,0,0.06)]">
          <div className="flex-1 flex items-center px-5 gap-3">
            <span className="material-symbols-outlined text-slate-400 text-2xl">location_on</span>
            <select
              value={selectedCity}
              onChange={handleCityChange}
              className="w-full bg-transparent border-none focus:ring-0 focus:outline-none text-ink dark:text-white appearance-none py-4 text-lg font-semibold cursor-pointer"
              disabled={loading}
            >
              {loading ? (
                <option>Loading cities...</option>
              ) : (
                <>
                  <option value="">Select a city</option>
                  {cities.map((city) => (
                    <option key={city.slug} value={city.slug}>{city.name}</option>
                  ))}
                </>
              )}
            </select>
          </div>
          <button
            onClick={handleViewCity}
            disabled={!selectedCity || loading}
            className="bg-primary hover:bg-primary-600 text-white px-9 py-4 rounded-2xl text-lg font-semibold transition-colors whitespace-nowrap disabled:opacity-40 disabled:cursor-not-allowed"
          >
            View city report
          </button>
        </div>

        {!loading && topByJobs.length > 0 && (
          <div className="mt-6 flex flex-wrap justify-center items-center gap-2 text-sm">
            <span className="text-ink-2 dark:text-slate-400 mr-1">Popular:</span>
            {topByJobs.slice(0, 5).map((c) => (
              <a key={c.slug} href={`/city/${c.slug}`} className="px-4 py-1.5 rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-semibold hover:border-primary hover:text-primary transition-colors">
                {c.name}
              </a>
            ))}
          </div>
        )}
        {updatedAt && (
          <p className="mt-8 text-sm text-ink-2 dark:text-slate-400">
            Updated {fmtDate(updatedAt)} · Data from Adzuna ·{' '}
            <a href="/methodology" className="underline hover:text-primary">How we calculate</a>
          </p>
        )}
      </section>

      {/* Headline numbers */}
      {!loading && cities.length > 0 && (
        <section className="max-w-[1280px] mx-auto px-6 pb-24">
          <dl className="grid grid-cols-2 lg:grid-cols-4 border-y border-slate-200 dark:border-slate-800 lg:divide-x divide-slate-200 dark:divide-slate-800">
            {[
              ['Cities tracked', String(cities.length), 'Major UK employment hubs'],
              ['Active jobs', formatCompact(totalJobs), 'Advertised vacancies'],
              ['Median salary', `£${Math.round(medianSalary / 1000)}K`, 'Median of city medians'],
              ['Highest paying', topPaid[0]?.name ?? 'N/A', topPaid[0] ? `£${Math.round(topPaid[0].median_salary! / 1000)}K median` : ''],
            ].map(([label, value, sub]) => (
              <div key={label} className="py-8 px-4 md:px-8 lg:first:pl-0">
                <dt className="text-xs font-semibold uppercase tracking-wider text-ink-2 dark:text-slate-400">{label}</dt>
                <dd className="mt-2 text-3xl md:text-5xl font-extrabold tracking-tight">{value}</dd>
                <p className="mt-1 text-xs text-ink-2 dark:text-slate-500">{sub}</p>
              </div>
            ))}
          </dl>
        </section>
      )}

      {/* Top cities */}
      {!loading && cities.length > 0 && (
        <section className="max-w-[1280px] mx-auto px-6 pb-24">
          <div className="flex items-end justify-between mb-10">
            <h2 className="text-3xl md:text-5xl font-extrabold">Start with the big markets</h2>
            <a href="/cities" className="hidden sm:inline text-sm font-semibold text-primary hover:underline">All {cities.length} cities →</a>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {topByJobs.slice(0, 3).map((city) => (
              <a
                key={city.slug}
                href={`/city/${city.slug}`}
                onClick={(e) => handleCityCardClick(e, city.slug)}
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
        </section>
      )}

      {/* Leaderboards */}
      {!loading && cities.length > 0 && (
        <section className="max-w-[1280px] mx-auto px-6 pb-24">
          <div className="grid md:grid-cols-2 gap-6">
            <div className="rounded-3xl bg-white dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 p-8">
              <h3 className="text-2xl font-extrabold mb-1">Best paid cities</h3>
              <p className="text-sm text-ink-2 dark:text-slate-400 mb-6">Median advertised salary</p>
              <ol className="divide-y divide-slate-100 dark:divide-slate-700">
                {topPaid.map((c, i) => (
                  <li key={c.slug}>
                    <a href={`/city/${c.slug}`} className="flex items-center justify-between py-3.5 hover:text-primary transition-colors">
                      <span className="flex items-center gap-4"><span className="w-5 text-sm font-bold text-accent">{i + 1}</span><span className="font-semibold">{c.name}</span></span>
                      <span className="font-bold">£{Math.round(c.median_salary! / 1000)}K</span>
                    </a>
                  </li>
                ))}
              </ol>
            </div>
            <div className="rounded-3xl bg-white dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 p-8">
              <h3 className="text-2xl font-extrabold mb-1">Most in-demand categories</h3>
              <p className="text-sm text-ink-2 dark:text-slate-400 mb-6">Jobs in cities where the category ranks first</p>
              <ol className="divide-y divide-slate-100 dark:divide-slate-700">
                {topCategories.map(([name, jobs], i) => (
                  <li key={name} className="flex items-center justify-between py-3.5">
                    <span className="flex items-center gap-4"><span className="w-5 text-sm font-bold text-accent">{i + 1}</span><span className="font-semibold">{name.replace(' Jobs', '')}</span></span>
                    <span className="font-bold">{formatCompact(jobs)}</span>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </section>
      )}

      {/* How it works */}
      <section className="max-w-[1280px] mx-auto px-6 pb-24">
        <h2 className="text-3xl md:text-5xl font-extrabold mb-12 max-w-[700px]">Real adverts, plain numbers.</h2>
        <div className="grid md:grid-cols-3 gap-10">
          {[
            ['01', 'Collect', 'We pull live UK job adverts from Adzuna every day and group similar job titles into roles.'],
            ['02', 'Measure', 'For each city and role we compute vacancies, median advertised salary and six-month hiring growth.'],
            ['03', 'Rank', 'A relevance score blends volume, share, growth and pay so you can see where a role is strongest.'],
          ].map(([n, t, d]) => (
            <div key={n} className="border-t-2 border-ink dark:border-white pt-5">
              <p className="text-sm font-bold text-accent mb-3">{n}</p>
              <h3 className="text-2xl font-extrabold mb-2">{t}</h3>
              <p className="text-ink-2 dark:text-slate-400 leading-relaxed">{d}</p>
            </div>
          ))}
        </div>
        <a href="/methodology" className="inline-block mt-10 text-sm font-semibold text-primary hover:underline">Read the full methodology →</a>
      </section>

      {/* CTA */}
      <section className="max-w-[1280px] mx-auto px-6 pb-24">
        <div className="rounded-3xl bg-ink dark:bg-slate-800 text-white p-10 md:p-16 flex flex-col md:flex-row md:items-center justify-between gap-8">
          <div className="max-w-[560px]">
            <h2 className="text-3xl md:text-5xl font-extrabold leading-tight mb-3">Weighing up two cities?</h2>
            <p className="text-white/70 text-lg">Put up to five side by side: jobs, pay and growth.</p>
          </div>
          <div className="flex flex-col sm:flex-row gap-3">
            <a href="/compare" className="bg-white text-ink px-8 py-4 rounded-xl font-semibold text-center hover:opacity-90 transition-opacity">Compare cities</a>
            <a href="/cities" className="border border-white/30 px-8 py-4 rounded-xl font-semibold text-center hover:bg-white/10 transition-colors">Browse all</a>
          </div>
        </div>
      </section>
    </div>
  );
}
