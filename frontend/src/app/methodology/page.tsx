import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Methodology | WhereTheJobsAre',
  description: 'How WhereTheJobsAre sources job data and calculates salaries, growth trends and relevance scores.',
};

const sections = [
  {
    title: 'Data source',
    body: 'Job listings come from the Adzuna Jobs API for UK cities. Listings are ingested on a schedule, de-duplicated, and job titles are normalised into role categories so that similar titles are counted together.',
  },
  {
    title: 'Active jobs',
    body: 'The number of listings currently indexed for a city or role. It is a count of advertised vacancies, not of hires, and one role may be advertised on several boards.',
  },
  {
    title: 'Median salary',
    body: 'The middle value of advertised salaries for listings that state one. Listings without a salary are excluded, so the figure reflects advertised pay, not necessarily what is finally paid.',
  },
  {
    title: '6-month growth trend',
    body: 'The six-month window is split in two. Growth is (listings in the recent half − listings in the earlier half) ÷ listings in the earlier half. If a role had no listings in the earlier half but has some now, growth is shown as +100%. Small samples can produce large swings, so a role is only named a city’s “fastest growing” if it had at least 10 listings in the earlier half.',
  },
  {
    title: 'Relevance score (0–100)',
    body: 'Ranks roles within a city using four normalised factors: volume of listings (40%), share of the city’s jobs (30%), 6-month growth (20%) and median salary (10%).',
  },
  {
    title: 'Average advertised salary trend',
    body: 'The monthly line on city pages is the average advertised salary for the city as reported by Adzuna’s history service. It is a separate source from the job counts above and covers listings that state a salary.',
  },
  {
    title: 'Limitations',
    body: 'Job counts come from a capped sample of adverts per city and week, not from every vacancy in the market, so growth compares sampled counts rather than total market size. The most recent week is left out of the hiring trend chart when the data does not fully cover it. Advertised listings are a sample of the market. Coverage varies by city and role, salaries are often estimated or omitted, and figures are indicative rather than official statistics.',
  },
];

export default function MethodologyPage() {
  return (
    <main className="max-w-3xl mx-auto px-4 sm:px-6 py-12">
      <h1 className="text-4xl font-bold tracking-tight mb-3">Methodology</h1>
      <p className="text-slate-500 dark:text-slate-400 mb-10">
        How the numbers on WhereTheJobsAre are sourced and calculated.
      </p>
      <div className="space-y-6">
        {sections.map((s) => (
          <section key={s.title} className="rounded-xl border border-slate-200 dark:border-slate-800 p-6">
            <h2 className="text-xl font-bold mb-2">{s.title}</h2>
            <p className="text-slate-600 dark:text-slate-300 leading-relaxed">{s.body}</p>
          </section>
        ))}
      </div>
    </main>
  );
}
