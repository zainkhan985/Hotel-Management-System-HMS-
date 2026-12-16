/** @type {import('next').NextConfig} */
const rawBackendUrl = (process.env.BACKEND_URL || 'http://localhost:5000').trim().replace(/\/+$/, '');
const backendUrl = /^https?:\/\//i.test(rawBackendUrl) ? rawBackendUrl : `https://${rawBackendUrl}`;

const nextConfig = {
  async rewrites() {
    return [
      {
        source: '/api/:path*',
        destination: `${backendUrl}/api/:path*`
      }
    ];
  }
};

export default nextConfig;
