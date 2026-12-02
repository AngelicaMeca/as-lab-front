import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // El BFF (app/api/v2/*) es la unica puerta a la API v2 (doc 12.1).
  // El token nunca llega al navegador, por eso no se expone NEXT_PUBLIC_API_URL.
  env: {},
};

export default nextConfig;
