import axios from 'axios';
import type { City, CityDetail, TopRole, CompareData, RoleDetail } from '@/types';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';
const API_V1 = `${API_URL}/v1`;

const api = axios.create({
  baseURL: API_V1,
  headers: {
    'Content-Type': 'application/json',
  },
});

export const cityApi = {
  async getCities(limit: number = 5000): Promise<City[]> {
    const response = await api.get('/cities', {
      params: { limit },
    });
    return response.data.cities;
  },

  async getCityDetail(citySlug: string, timeframe: '6m' | '12m' = '6m'): Promise<CityDetail> {
    const response = await api.get(`/cities/${citySlug}`, {
      params: { timeframe },
    });
    return response.data;
  },

  async getCityRoles(
    citySlug: string,
    options?: {
      category?: string;
      limit?: number;
      sort?: 'relevance' | 'count' | 'salary';
    }
  ): Promise<TopRole[]> {
    const response = await api.get(`/roles/cities/${citySlug}/roles`, {
      params: options,
    });
    return response.data.roles;
  },

  async compareCities(
    cityA: string,
    cityB: string,
    filter?: string
  ): Promise<CompareData> {
    const response = await api.get('/compare', {
      params: { cityA, cityB, filter },
    });
    return response.data;
  },

  async getCityHistogram(citySlug: string, months: number = 6): Promise<any> {
    const response = await api.get(`/cities/${citySlug}/histogram`, {
      params: { months },
    });
    return response.data;
  },

  async getCityCategories(citySlug: string): Promise<any> {
    const response = await api.get(`/cities/${citySlug}/categories`);
    return response.data;
  },

  async getCityGeodata(citySlug: string): Promise<any> {
    const response = await api.get(`/cities/${citySlug}/geodata`);
    return response.data;
  },

  async getCitySalaryDistribution(citySlug: string): Promise<any> {
    const response = await api.get(`/cities/${citySlug}/salary-distribution`);
    return response.data;
  },

  async getRoleDetail(roleSlug: string): Promise<RoleDetail> {
    const response = await api.get(`/roles/${roleSlug}`);
    return response.data;
  },

  async globalSearch(query: string, limit: number = 10): Promise<any> {
    const response = await api.get('/search', {
      params: { q: query, limit },
    });
    return response.data;
  },

  async getRoles(category?: string, limit: number = 500): Promise<any> {
    const response = await api.get('/roles', {
      params: { category, limit },
    });
    return response.data;
  },

  async getRoleMetrics(category?: string, limit: number = 500): Promise<any> {
    const response = await api.get('/roles/metrics', {
      params: { category, limit },
    });
    return response.data;
  },
};

export default api;
