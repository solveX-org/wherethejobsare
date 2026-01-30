import axios from 'axios';
import type { City, CityDetail, TopRole, CompareData } from '@/types';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';
const API_V1 = `${API_URL}/v1`;

const api = axios.create({
  baseURL: API_V1,
  headers: {
    'Content-Type': 'application/json',
  },
});

export const cityApi = {
  async getCities(): Promise<City[]> {
    const response = await api.get('/cities');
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
};

export default api;
