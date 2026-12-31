import type { NextConfig } from 'next';

const config: NextConfig = {
  poweredByHeader: false,
  // Промпты читаются с диска во время работы, а не импортируются.
  outputFileTracingIncludes: { '/**': ['./prompts/**'] },
};
export default config;
