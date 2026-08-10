/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  eslint: {
    // Evita que advertencias de lint tumben el build en Vercel
    ignoreDuringBuilds: true,
  },
  typescript: {
    // Evita que errores de tipos tumben el build en Vercel (los seguimos viendo en el editor local)
    ignoreBuildErrors: true,
  },
  webpack: (config) => {
    config.resolve.fallback = { ...config.resolve.fallback, fs: false, path: false };
    return config;
  },
};

module.exports = nextConfig;
