import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async redirects() {
    return [
      { source: "/projects", destination: "/dashboard", permanent: true },
      {
        source: "/projects/:path*",
        destination: "/dashboard/:path*",
        permanent: true,
      },
    ];
  },
  experimental: {
    serverActions: {
      // Safety margin for large payloads; generation now returns small JSON (R2 URLs)
      bodySizeLimit: '12mb',
    },
  },
};

export default nextConfig;
