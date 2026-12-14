import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  serverExternalPackages: ['mongoose', 'bcryptjs', 'jsonwebtoken', 'nodemailer'],
  transpilePackages: [
    '@editflow/shared-types',
    '@editflow/timeline-engine',
    '@editflow/editor-core',
    '@editflow/video-engine',
    '@editflow/audio-engine',
    '@editflow/rendering-engine',
    '@editflow/ui',
  ],
};

export default nextConfig;
