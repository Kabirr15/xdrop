const config = {
  distDir: process.env.REVIEW === "1" ? ".review" : ".next",
  devIndicators: false,
  poweredByHeader: false,
  experimental: { serverActions: { bodySizeLimit: "4.4mb" } },
};

export default config;
