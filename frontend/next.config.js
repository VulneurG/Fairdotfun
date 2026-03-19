/** @type {import('next').NextConfig} */
const nextConfig = {
  // Needed because several Solana/Anchor packages are ESM-only
  transpilePackages: ["@solana/wallet-adapter-react-ui"],
  webpack: (config) => {
    // Resolve Node.js built-ins used by @solana/web3.js in the browser
    config.resolve.fallback = {
      ...config.resolve.fallback,
      fs: false,
      net: false,
      tls: false,
      crypto: false,
    };
    return config;
  },
};

module.exports = nextConfig;
