import { defineConfig } from 'astro/config';

export default defineConfig({
  devToolbar: { enabled: false },
  site: process.env.NEXT_PUBLIC_SITE_URL || 'https://www.anuragtummapudi.in',
});
