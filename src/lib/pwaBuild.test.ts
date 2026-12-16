import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildServiceWorkerSource, shouldPrecacheAsset } from './pwaBuild';

describe('PWA 构建预缓存规则', () => {
  it('预缓存核心脚本、样式、HTML、现代 woff2 字体与图标，跳过旧字体与 sourcemap', () => {
    expect(shouldPrecacheAsset('index.html')).toBe(true);
    expect(shouldPrecacheAsset('assets/index-abc123.js')).toBe(true);
    expect(shouldPrecacheAsset('assets/katex-xyz.css')).toBe(true);
    expect(shouldPrecacheAsset('assets/KaTeX_Main-Regular.woff2')).toBe(true);
    expect(shouldPrecacheAsset('icons/icon-192.png')).toBe(true);
    expect(shouldPrecacheAsset('manifest.webmanifest')).toBe(true);

    expect(shouldPrecacheAsset('sw.js')).toBe(false);
    expect(shouldPrecacheAsset('assets/index-abc123.js.map')).toBe(false);
    expect(shouldPrecacheAsset('assets/KaTeX_Main-Regular.ttf')).toBe(false);
    expect(shouldPrecacheAsset('assets/KaTeX_Main-Regular.woff')).toBe(false);
  });

  it('生成的 Service Worker 包含去重排序路径、作用域解析与 SKIP_WAITING 逻辑', () => {
    const sw = buildServiceWorkerSource('re-solve-v0.3.2-1234abcd', [
      './assets/b.js',
      './index.html',
      './assets/b.js',
      './assets/a.css',
    ]);
    expect(sw).toContain('const CACHE_NAME = "re-solve-v0.3.2-1234abcd";');
    expect(sw).toContain('self.registration.scope');
    expect(sw).toContain("event.data.type === 'SKIP_WAITING'");
    expect(sw.indexOf('./assets/a.css')).toBeLessThan(sw.indexOf('./assets/b.js'));
    expect(sw.match(/\.\/assets\/b\.js/g)).toHaveLength(1);
  });

  it('public/manifest.webmanifest 结构完整且包含 192 与 512 PNG 图标', () => {
    const raw = readFileSync(resolve(process.cwd(), 'public/manifest.webmanifest'), 'utf-8');
    const manifest = JSON.parse(raw) as {
      name: string;
      short_name: string;
      start_url: string;
      scope: string;
      display: string;
      icons: { src: string; sizes: string; type: string; purpose?: string }[];
    };

    expect(manifest.name).toContain('再解');
    expect(manifest.short_name).toBe('再解');
    expect(manifest.start_url).toBe('./');
    expect(manifest.scope).toBe('./');
    expect(manifest.display).toBe('standalone');
    expect(manifest.icons.some((i) => i.sizes === '192x192' && i.type === 'image/png')).toBe(true);
    expect(manifest.icons.some((i) => i.sizes === '512x512' && i.type === 'image/png')).toBe(true);
    expect(manifest.icons.some((i) => i.purpose === 'maskable')).toBe(true);
  });
});
