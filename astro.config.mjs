import { defineConfig } from 'astro/config';
import cloudflare from '@astrojs/cloudflare';
import preact from '@astrojs/preact';

/**
 * 修補 Astro 5 SSR runtime 兩個已知問題：
 * 1. addAttribute 對含 `&` 的 http(s) 字串呼叫 toAttributeString(value, false) 導致雙引號未轉義。
 * 2. defineScriptVars 只替換小寫 `</script>`，對大寫 `</SCRIPT>` 未轉義。
 */
function astroRuntimeSecurityPatch() {
  return {
    name: 'yac-astro-runtime-security-patch',
    transform(code, id) {
      if (!id.includes('astro') || !id.endsWith('runtime/server/render/util.js')) return null;
      const patched = code
        .replace('toAttributeString(value, false)', 'toAttributeString(value, true)')
        .replace('.replace(\n      /<\\/script>/g,\n      "\\\\x3C/script>"\n    )', '.replace(/</g, "\\\\u003c")');
      return patched !== code ? { code: patched, map: null } : null;
    },
  };
}

export default defineConfig({
  output: 'server',
  adapter: cloudflare({
    platformProxy: { enabled: true, persist: { path: './.wrangler/state/v3' } },
  }),
  integrations: [preact({ compat: false })],
  vite: {
    plugins: [astroRuntimeSecurityPatch()],
    // 開發伺服器預設會提供專案根目錄檔案；擋掉機密與設定檔
    server: { fs: { deny: ['.env', '.env.*', '.dev.vars', '*.{crt,pem}', 'wrangler.toml', '.git/**', '.wrangler/**', 'migrations/**'] } },
  },
  server: { port: 4321 },
  security: { checkOrigin: true },
});
