import { Suspense } from 'react';
import CitiesPageClient from './CitiesPageClient';

export default function CitiesPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-background-light dark:bg-background-dark">
          <div className="text-center">
            <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-primary mb-4"></div>
            <div className="text-lg text-slate-600 dark:text-slate-400">Loading cities...</div>
          </div>
        </div>
      }
    >
      <CitiesPageClient />
    </Suspense>
  );
}
