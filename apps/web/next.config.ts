import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Standalone output so the app can also run in a Docker container on a VPS
  // (see docs/DEPLOYMENT.md §8). Vercel ignores this and deploys natively.
  output: "standalone",
};

export default nextConfig;
