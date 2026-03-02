import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  webpack: (config, { isServer }) => {
    if (!isServer) {
      config.resolve.fallback = {
        ...config.resolve.fallback,
        fs: false,
      };
    }

    // Allow tfhe/cofhejs WASM files to be loaded via new URL('...wasm', import.meta.url)
    config.experiments = {
      ...config.experiments,
      asyncWebAssembly: true,
    };

    // Serve .wasm files as static assets instead of using Next.js middleware WASM loader
    config.module.rules.push({
      test: /\.wasm$/,
      type: "asset/resource",
    });

    return config;
  },
};

export default nextConfig;
