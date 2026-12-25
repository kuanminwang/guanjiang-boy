import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

/** 字型套件附了 woff 給很舊的瀏覽器；現在的都支援 woff2，不必打包兩份 */
const woff2Only: Plugin = {
  name: 'woff2-only',
  enforce: 'pre',
  transform(code, id) {
    if (id.includes('@fontsource') && id.split('?')[0].endsWith('.css')) return { code: code.replace(/,\s*url\([^)]*\.woff\)\s*format\(['"]woff['"]\)/g, ''), map: null };
  },
};

export default defineConfig({
  // 用相對路徑，放在 github.io/專案名稱/ 底下也找得到檔案
  base: './',
  plugins: [woff2Only],
  // 資料檔保持成可以改寫的物件，換語言時才能就地換成譯文
  json: { stringify: true },
  test: { include: ['tests/**/*.test.ts'] },
});
