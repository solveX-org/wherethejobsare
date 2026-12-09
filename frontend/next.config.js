/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  env: {
    NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000',
  },
  // Dev only: proxy /api-proxy/* to the real API so the browser avoids CORS (set NEXT_PUBLIC_API_URL=/api-proxy and DEV_API_TARGET)
  async rewrites() {
    return process.env.DEV_API_TARGET
      ? [{ source: '/api-proxy/:path*', destination: `${process.env.DEV_API_TARGET}/:path*` }]
      : [];
  },
  images: {
    domains: ['lh3.googleusercontent.com', 'images.unsplash.com', 'source.unsplash.com'],
  },
}

module.exports = nextConfig
