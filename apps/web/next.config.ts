import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

// Load monorepo root .env when running workspace commands from apps/web.
const rootEnvPath = resolve(process.cwd(), '../../.env');
if (!process.env['MONGODB_URI'] && existsSync(rootEnvPath)) {
  try {
    process.loadEnvFile?.(rootEnvPath);
  } catch {
    // Ignore if loadEnvFile is unavailable or unreadable
  }
}

const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts');

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  devIndicators: false,
};

export default withNextIntl(nextConfig);
