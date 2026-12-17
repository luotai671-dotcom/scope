import { defineConfig } from 'astro/config';
import { goRedirectsVitePlugin } from './src/integrations/go-redirects.mjs';
import { rehypeSponsoredGoLinks } from './src/integrations/rehype-sponsored-go-links.mjs';

export default defineConfig({
  site: 'https://jichangscope.homes',
  output: 'static',
  trailingSlash: 'ignore',
  markdown: {
    rehypePlugins: [rehypeSponsoredGoLinks],
  },
  vite: {
    plugins: [goRedirectsVitePlugin(process.cwd())],
  },
});
