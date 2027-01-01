import type { NextConfig } from 'next'
const config: NextConfig = {
  devIndicators: false,
  allowedDevOrigins: process.env.CODEX_PREVIEW_HOST ? [process.env.CODEX_PREVIEW_HOST] : [],
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        ],
      },
    ]
  },
}
export default config
