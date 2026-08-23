import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  // Allows loading the dev server's JS chunks when opened from another
  // device on the LAN (e.g. a phone) instead of localhost — without this,
  // Next.js silently blocks those requests and the page renders but never
  // hydrates, so nothing responds to taps.
  allowedDevOrigins: ["192.168.3.191"],
};

export default nextConfig;
