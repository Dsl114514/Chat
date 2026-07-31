import { defineWorkersConfig } from '@cloudflare/vitest-pool-workers/config';

export default defineWorkersConfig({
  test: {
    poolOptions: {
      workers: {
        wranglerConfigPath: './wrangler.jsonc',
        miniflare: {
          bindings: {
            // 测试环境绑定
          }
        }
      }
    }
  }
});