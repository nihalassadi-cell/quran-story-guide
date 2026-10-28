import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import tsconfigPaths from "vite-tsconfig-paths";
import { tanstackRouter } from "@tanstack/router-plugin/vite";

export default defineConfig({
  resolve: {
    alias: [
      {
        find: /^@tanstack\/react-start$/,
        replacement: "/Users/heena/Downloads/Noor-2-Android/android-client/tanstack-start-client.ts",
      },
      {
        find: /^@\/lib\/kalima-tts\.functions$/,
        replacement: "/Users/heena/Downloads/Noor-2-Android/android-client/kalima-audio.ts",
      },
      {
        find: /^@\/hooks\/use-auth-user$/,
        replacement: "/Users/heena/Downloads/Noor-2-Android/android-client/use-auth-user.ts",
      },
      {
        find: /^@\/lib\/reading-progress$/,
        replacement: "/Users/heena/Downloads/Noor-2-Android/android-client/reading-progress.ts",
      },
      {
        find: /^@\/lib\/surah-meta$/,
        replacement: "/Users/heena/Downloads/Noor-2-Android/android-client/surah-meta.ts",
      },
      {
        find: /^@\/lib\/narrator$/,
        replacement: "/Users/heena/Downloads/Noor-2-Android/android-client/story-narrator.ts",
      },
      {
        find: /^@\/lib\/story-videos$/,
        replacement: "/Users/heena/Downloads/Noor-2-Android/android-client/story-videos.ts",
      },
      {
        find: /^@\/lib\/quran-api$/,
        replacement: "/Users/heena/Downloads/Noor-2-Android/android-client/quran-api.ts",
      },
      {
        find: /^(?:\.\/)?\.\.\/src\/routes\/quran$/,
        replacement: "/Users/heena/Downloads/Noor-2-Android/android-client/quran.tsx",
      },
      {
        find: /^(?:\.\/)?\.\.\/src\/routes\/auth$/,
        replacement: "/Users/heena/Downloads/Noor-2-Android/android-client/auth.tsx",
      },
      {
        find: /^(?:\.\/)?\.\.\/src\/routes\/mood\.\$id$/,
        replacement: "/Users/heena/Downloads/Noor-2-Android/android-client/mood.$id.tsx",
      },
      {
        find: /^@\//,
        replacement: "/Users/heena/Downloads/Noor-2-Android/src/",
      },
    ],
  },
  plugins: [
    tailwindcss(),
    tanstackRouter({
      target: "react",
      routesDirectory: "../src/routes",
      generatedRouteTree: "./routeTree.gen.ts",
      routeFileIgnorePattern: "^api$",
    }),
    react(),
    tsconfigPaths(),
  ],
  publicDir: "public",
  base: "./",
  build: {
    outDir: "dist-android",
    emptyOutDir: true,
  },
});
