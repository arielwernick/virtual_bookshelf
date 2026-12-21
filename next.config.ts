import type { NextConfig } from "next";
import { CSP_REPORT_ONLY_HEADER, buildContentSecurityPolicy } from "./lib/security/csp";

// Security headers applied to all routes except /embed/* (which needs to be iframed cross-origin).
const baseSecurityHeaders = [
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), interest-cohort=()' },
  { key: 'X-DNS-Prefetch-Control', value: 'on' },
  // Report-only: browsers log what the policy would block and block nothing.
  { key: CSP_REPORT_ONLY_HEADER, value: buildContentSecurityPolicy() },
];

const nextConfig: NextConfig = {
  // These routes read the guide Markdown at runtime, so it must ship with them.
  outputFileTracingIncludes: {
    '/sitemap.xml': ['./content/guides/**'],
    '/llms.txt': ['./content/guides/**'],
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**',
      },
    ],
  },
  async redirects() {
    return [
      {
        // The 3D BookTok page was rolled back. Temporary (307), not permanent,
        // so the URL can point at BookTok Studio once that ships.
        source: '/booktok-bookshelf',
        destination: '/',
        permanent: false,
      },
    ];
  },
  async headers() {
    return [
      {
        // Negative lookahead: applies to every path except those starting with embed/
        source: '/((?!embed/).*)',
        headers: baseSecurityHeaders,
      },
      {
        // OG images stay fetchable by social crawlers (robots.ts allows /api/og/),
        // but search engines shouldn't index them as pages (#426).
        source: '/api/og/:path*',
        headers: [{ key: 'X-Robots-Tag', value: 'noindex' }],
      },
      {
        source: '/embed/:path*',
        headers: [
          { key: 'Content-Security-Policy', value: 'frame-ancestors *' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), interest-cohort=()' },
        ],
      },
    ];
  },
};

export default nextConfig;
