import { defineConfig } from "vite";

export default defineConfig({
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          // Keep shared helpers outside the lazy engine. Ship WebGL shaders with the engine so an open board never needs a late shader fetch after a release.
          groups: [
            { name: "runtime", test: /preload-helper|rolldown:runtime/ },
            {
              name: "wgsl",
              test: /ShadersWGSL/,
              includeDependenciesRecursively: false,
            },
            {
              name: "engine",
              includeDependenciesRecursively: false,
              test: /[\\/]@babylonjs[\\/]/,
            },
          ],
        },
      },
    },
  },
});
