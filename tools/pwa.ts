import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import type { Plugin } from 'vite';

export interface PwaOptions {
  id: string;
  title: string;
  backgroundColor: string;
}

const ICONS = [
  { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
  { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
  { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
];

export function makeManifest({ title, backgroundColor }: PwaOptions) {
  return {
    name: title,
    short_name: title,
    // Relative, so the game works at any address it is put at.
    start_url: './',
    scope: './',
    display: 'fullscreen',
    display_override: ['fullscreen', 'standalone'],
    orientation: 'landscape',
    background_color: backgroundColor,
    theme_color: backgroundColor,
    icons: ICONS,
  };
}

/** Fills in the list of files that tools/service-worker.js keeps for offline play. */
export function makeServiceWorker(source: string, id: string, version: string, files: string[]): string {
  return source
    .replace("'__GAME__'", () => JSON.stringify(id))
    .replace("'__VERSION__'", () => JSON.stringify(version))
    .replace("['__FILES__']", () => JSON.stringify(files, null, 2));
}

/**
 * Puts the game's name and colours into index.html, and adds what an iPad needs
 * to install the game and run it offline.
 */
export function pwa(options: PwaOptions): Plugin {
  const escape = (value: string) => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
  let publicDir = 'public';
  return {
    name: 'game-pwa',
    configResolved(config) {
      publicDir = config.publicDir;
    },
    transformIndexHtml(html) {
      const meta = (name: string, content: string) => ({
        tag: 'meta',
        attrs: { name, content },
        injectTo: 'head' as const,
      });
      const link = (rel: string, href: string) => ({ tag: 'link', attrs: { rel, href }, injectTo: 'head' as const });
      return {
        html: html.replaceAll('%GAME_TITLE%', () => escape(options.title)),
        tags: [
          meta('theme-color', options.backgroundColor),
          meta('mobile-web-app-capable', 'yes'),
          meta('apple-mobile-web-app-capable', 'yes'),
          meta('apple-mobile-web-app-status-bar-style', 'black-translucent'),
          meta('apple-mobile-web-app-title', options.title),
          link('manifest', './manifest.webmanifest'),
          link('icon', './icons/icon-192.png'),
          link('apple-touch-icon', './icons/apple-touch-icon.png'),
          // Before any script or stylesheet has loaded, the page is already the right colour.
          { tag: 'style', children: `html{background:${options.backgroundColor}}`, injectTo: 'head' },
        ],
      };
    },
    generateBundle: {
      order: 'post',
      handler(_options, bundle) {
        const manifest = JSON.stringify(makeManifest(options), null, 2);
        const hash = createHash('sha256').update(manifest);
        const files = ['manifest.webmanifest'];
        for (const [name, item] of Object.entries(bundle)) {
          files.push(name);
          hash.update(name).update(item.type === 'chunk' ? item.code : item.source);
        }
        for (const entry of readdirSync(publicDir, { recursive: true, withFileTypes: true })) {
          if (!entry.isFile() || entry.name.startsWith('.')) continue;
          const path = `${entry.parentPath}/${entry.name}`;
          files.push(path.slice(publicDir.length + 1));
          hash.update(readFileSync(path));
        }
        const source = readFileSync(new URL('./service-worker.js', import.meta.url), 'utf8');
        hash.update(source);
        this.emitFile({ type: 'asset', fileName: 'manifest.webmanifest', source: manifest });
        this.emitFile({
          type: 'asset',
          fileName: 'sw.js',
          source: makeServiceWorker(source, options.id, hash.digest('hex').slice(0, 12), [...new Set(files)].sort()),
        });
      },
    },
  };
}
