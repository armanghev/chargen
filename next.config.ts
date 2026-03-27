import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    serverActions: {
      // Safety margin for large payloads; generation now returns small JSON (R2 URLs)
      bodySizeLimit: '12mb',
    },
  },
};

export default nextConfig;
