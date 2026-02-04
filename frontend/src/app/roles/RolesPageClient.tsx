'use client';

import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { cityApi } from '@/lib/api';
import * as gtag from '@/lib/gtag';

interface RoleItem {
  role: string;
  category: string;
  total_jobs: number;
}

interface CategoryItem {
  category: string;
  total_jobs: number;
}

const slugifyRole = (name: string) => name.toLowerCase().replace(/\s+/g, '-');

export default function RolesPageClient() {
  const searchParams = useSearchParams();
  const categoryParam = searchParams.get('category') || '';

  const [roles, setRoles] = useState<RoleItem[]>([]);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState(categoryParam);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    gtag.event({
      action: 'page_view',
      params: { page_title: 'Roles Directory', page_path: '/roles' },
    });
  }, []);

  useEffect(() => {
    setCategoryFilter(categoryParam);
  }, [categoryParam]);

  useEffect(() => {
    const loadRoles = async () => {
      setLoading(true);
      try {
        const data = await cityApi.getRoleMetrics(undefined, 1000);
        setRoles(data.roles || []);
        setCategories(data.categories || []);
      } catch (error) {
        console.error('Error loading roles:', error);
      } finally {
        setLoading(false);
      }
    };
    loadRoles();
  }, []);

  const categoryOptions = useMemo(
    () => categories.map((item) => item.category),
    [categories]
  );

  const filteredRoles = useMemo(() => {
    let result = [...roles];
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      result = result.filter(
        (role) =>
          role.role.toLowerCase().includes(query) ||
          role.category.toLowerCase().includes(query)
      );
    }
    if (categoryFilter) {
      result = result.filter((role) => role.category === categoryFilter);
    }
    return result;
  }, [roles, searchQuery, categoryFilter]);

  return (
    <div className="min-h-screen bg-background-light dark:bg-background-dark">
      <main className="max-w-[1200px] mx-auto px-6 py-8">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
          <div>
            <h1 className="text-4xl font-black tracking-tight text-slate-900 dark:text-white">
              Roles Directory
            </h1>
            <p className="text-slate-500 dark:text-slate-400">
              Explore role categories and jump into detailed role insights.
            </p>
          </div>
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {filteredRoles.length} Roles
          </div>
        </div>

        <div className="mb-8 bg-white dark:bg-slate-800 p-4 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 flex flex-col md:flex-row gap-4">
          <div className="flex-1">
            <div className="flex w-full h-12 items-stretch rounded-lg overflow-hidden">
              <div className="flex items-center justify-center pl-4 bg-slate-50 dark:bg-slate-900 text-slate-400">
                <span className="material-symbols-outlined">search</span>
              </div>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="flex-1 px-4 text-slate-900 dark:text-white bg-slate-50 dark:bg-slate-900 border-none focus:outline-none focus:ring-2 focus:ring-primary/50 rounded-r-lg placeholder:text-slate-400"
                placeholder="Search roles or categories..."
              />
            </div>
          </div>

          <div className="flex gap-2">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-white rounded-lg h-12 px-4 focus:ring-2 focus:ring-primary/50 cursor-pointer"
            >
              <option value="">All Categories</option>
              {categoryOptions.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-20">
            <div className="text-center">
              <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-primary mb-4"></div>
              <div className="text-lg text-slate-600 dark:text-slate-400">Loading roles...</div>
            </div>
          </div>
        ) : filteredRoles.length === 0 ? (
          <div className="text-center py-20 text-slate-500 dark:text-slate-400">
            No roles found.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredRoles.map((role) => (
              <a
                key={role.role}
                href={`/role/${slugifyRole(role.role)}`}
                className="group rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-5 hover:border-primary/40 hover:shadow-md transition-all"
              >
                <div className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {role.category}
                </div>
                <div className="mt-2 text-lg font-bold text-slate-900 dark:text-white group-hover:text-primary">
                  {role.role}
                </div>
                <div className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                  {role.total_jobs.toLocaleString()} jobs
                </div>
              </a>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
