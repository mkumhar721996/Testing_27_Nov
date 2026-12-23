import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  experimental: {
    // The middleware matcher covers /api/*; Next buffers request bodies up to this size
    // (default 10 MB) and truncates beyond it, which would corrupt a legal 10 MB upload.
    middlewareClientMaxBodySize: "11mb",
  },
};

export default nextConfig;
