import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    serverActions: {
      // Safety margin for large payloads; generation now returns small JSON (R2 URLs)
      bodySizeLimit: '4mb',
    },
  },
};

export default nextConfig;
