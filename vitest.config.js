import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      // "cloudflare:sockets" só existe dentro do Workers; nos testes entra um substituto.
      "cloudflare:sockets": fileURLToPath(new URL("./test/stubs/cloudflare-sockets.js", import.meta.url)),
    },
  },
  test: {
    environment: "jsdom",
    include: ["test/**/*.test.js"],
    setupFiles: ["./test/setup.js"],
  },
});
