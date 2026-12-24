import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Middleware buffers request bodies up to 10 MB by default; a receipt of exactly 10 MB must not be cut.
  experimental: { middlewareClientMaxBodySize: "11mb" },
};

export default nextConfig;
