import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";

export default defineConfig({
  root: path.resolve(__dirname),
  cacheDir: path.resolve(__dirname, "../node_modules/.vite-platform-admin"),
  server: {
    port: 8001,
    proxy: {
      "/api": "http://localhost:8000",
    },
    fs: {
      allow: [".", path.resolve(__dirname, "../client"), path.resolve(__dirname, "..")],
    },
  },
  build: {
    outDir: path.resolve(__dirname, "../dist/platform-admin"),
    emptyOutDir: true,
  },
  plugins: [react()],
  resolve: {
    alias: [
      // Shared client UI imports these paths; keep platform-admin's own @/lib/* otherwise.
      {
        find: "@/lib/ui-layers",
        replacement: path.resolve(__dirname, "../client/lib/ui-layers"),
      },
      {
        find: "@/components/ui",
        replacement: path.resolve(__dirname, "../client/components/ui"),
      },
      {
        find: "@/hooks/use-toast",
        replacement: path.resolve(__dirname, "../client/hooks/use-toast"),
      },
      {
        find: "@/hooks/use-mobile",
        replacement: path.resolve(__dirname, "../client/hooks/use-mobile"),
      },
      { find: "@", replacement: path.resolve(__dirname) },
      { find: "@shared", replacement: path.resolve(__dirname, "../shared") },
      {
        find: "@ui",
        replacement: path.resolve(__dirname, "../client/components/ui"),
      },
    ],
  },
  css: {
    postcss: path.resolve(__dirname, ".."),
  },
});
