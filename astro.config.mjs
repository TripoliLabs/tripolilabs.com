import { defineConfig } from 'astro/config';

// SITE and BASE are set by the deploy workflow when the site is served from a
// sub-path (a GitHub Pages preview). On tripolilabs.com the defaults are right.
export default defineConfig({
  site: process.env.SITE || 'https://tripolilabs.com',
  base: process.env.BASE || '/',
  i18n: { locales: ['en', 'ar'], defaultLocale: 'en' },
});
