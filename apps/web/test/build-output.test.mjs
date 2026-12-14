// Checks the production build output (run after `next build`; turbo runs build first).
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const next = join(import.meta.dirname, '..', '.next');

/** Next.js metadata files compiled to handlers (architecture.md §4: app/sitemap.ts, app/robots.ts); they only call
 *  public, cacheable API paths, so they are pages in all but name. */
const METADATA_ROUTES = new Set(['/sitemap.xml/route', '/robots.txt/route']);
/** Route keys that are API/route handlers rather than pages. */
export function handlerRoutes(manifest) {
  return Object.keys(manifest).filter((k) => !METADATA_ROUTES.has(k) && (/\/route$/.test(k) || k.startsWith('/api/')));
}

describe('handlerRoutes', () => {
  it('accepts page-only manifests', () => {
    expect(handlerRoutes({ '/page': '/', '/shop/[slug]/page': '/shop/[slug]' })).toEqual([]);
  });
  it('flags route handlers and api routes', () => {
    expect(handlerRoutes({ '/page': '/', '/api/cart/route': '/api/cart', '/feed.xml/route': '/feed.xml' })).toEqual(['/api/cart/route', '/feed.xml/route']);
    expect(handlerRoutes({ '/sitemap.xml/route': '/sitemap.xml', '/robots.txt/route': '/robots.txt', '/sitemap.xml/api/route': '/x' })).toEqual(['/sitemap.xml/api/route']);
  });
});

describe.skipIf(!existsSync(next))('next build output', () => {
  it('contains no route handlers (frontend only, architecture.md §1.1)', () => {
    const manifest = JSON.parse(readFileSync(join(next, 'app-path-routes-manifest.json'), 'utf8'));
    expect(handlerRoutes(manifest)).toEqual([]);
    expect(manifest['/page']).toBe('/');
  });
  it('prerenders the home page inside the layout shell, with shared-package output', () => {
    const html = readFileSync(join(next, 'server', 'app', 'index.html'), 'utf8');
    expect(html).toContain('lang="en-IN"');
    expect(html).toContain('ARTQ');
    // The announcement comes from the API, or from @artq/shared's defaults when the build cannot reach it.
    expect(html).toContain('Shipping all over India');
    for (const landmark of ['<header', 'id="main"', '<footer', 'Skip to content', 'ALL RIGHTS RESERVED']) expect(html).toContain(landmark);
  });
  it('links the ArtQ favicon (ico + png) and the Apple touch icon on the home page', () => {
    const html = readFileSync(join(next, 'server', 'app', 'index.html'), 'utf8');
    expect(html).toMatch(/<link rel="icon" href="\/favicon\.ico/);
    expect(html).toMatch(/<link rel="icon" href="\/icon\.png"/);
    expect(html).toMatch(/<link rel="apple-touch-icon" href="\/apple-icon\.png"/);
  });
  it('emits the design-token utilities and variables', () => {
    const dir = join(next, 'static', 'chunks');
    const css = readdirSync(dir).filter((f) => f.endsWith('.css')).map((f) => readFileSync(join(dir, f), 'utf8')).join('\n');
    expect(css).toMatch(/\.text-ink-900\{color:var\(--color-ink-900\)\}/);
    expect(css).toContain('--color-ink-900:#111827');
    expect(css).toMatch(/\.font-display\{font-family:var\(--font-display\)\}/);
  });
});
