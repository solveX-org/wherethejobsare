export interface City {
  slug: string;
  name: string;
  region?: string;
  total_jobs: number;
  top_category?: string;
  median_salary?: number;
  last_updated: string;
}

export interface CityKPI {
  total_jobs: number;
  top_category?: string;
  top_category_share?: number;
  fastest_growing_role?: string;
  fastest_growing_role_growth?: number;
  median_salary?: number;
}

export interface TimeSeriesPoint {
  date: string;
  value: number;
  category_breakdown?: Record<string, number>;
}

export interface CityDetail {
  slug: string;
  name: string;
  region?: string;
  kpis: CityKPI;
  category_shares: Record<string, number>;
  timeseries: TimeSeriesPoint[];
  last_updated: string;
  data_period_start?: string;
  data_period_end?: string;
  insight?: string;
}

export interface RelevanceBreakdown {
  volume_score?: number;
  share_score?: number;
  growth_score?: number;
  salary_score?: number;
}

export interface TopRole {
  rank: number;
  role: string;
  category: string;
  relevance_score: number;
  job_count: number;
  job_share: number;
  trend_6m?: number;
  salary_median?: number;
  breakdown: RelevanceBreakdown;
}

export interface CitySummary {
  slug: string;
  name: string;
  total_jobs: number;
  top_roles: TopRole[];
}

export interface CompareData {
  city_a: CitySummary;
  city_b: CitySummary;
  insight: string;
}

export interface RoleCityData {
  city_slug: string;
  city_name: string;
  job_count: number;
  job_share: number;
  relevance_score: number;
  salary_median?: number;
  trend_6m?: number;
}

export interface RoleDetail {
  role: string;
  category: string;
  total_jobs: number;
  avg_salary?: number;
  overall_trend_6m?: number;
  cities: RoleCityData[];
}
