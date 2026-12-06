import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    setupFiles: ["./src/tests/setup.ts"],
    // Os arquivos de teste compartilham o mesmo banco
    fileParallelism: false,
  },
});
