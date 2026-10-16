import { relative } from 'node:path';

import { reactRouter } from '@react-router/dev/vite';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig, type Plugin } from 'vite';
import devtoolsJson from 'vite-plugin-devtools-json';
import svgr from 'vite-plugin-svgr';
import tsconfigPaths from 'vite-tsconfig-paths';

/** Record module membership, including docs code merged into a shared chunk. */
function docsBundleModuleMap(): Plugin {
  let projectRoot = '';
  return {
    name: 'docs-bundle-module-map',
    apply: 'build',
    configResolved(config) {
      projectRoot = config.root;
    },
    generateBundle(_options, bundle) {
      const modules: Record<string, string[]> = {};
      for (const chunk of Object.values(bundle)) {
        if (chunk.type !== 'chunk') continue;
        modules[chunk.fileName] = [
          ...new Set(
            Object.keys(chunk.modules)
              .map((id) => relative(projectRoot, id.split('?')[0]).replaceAll('\\', '/'))
              .filter((id) => id.startsWith('app/')),
          ),
        ].sort();
      }
      this.emitFile({
        type: 'asset',
        fileName: '.vite/docs-module-map.json',
        source: JSON.stringify(modules),
      });
    },
  };
}

export default defineConfig({
  // Retain the dependency graph for the documentation bundle regression check.
  build: { manifest: true },
  // Highlight workers load language grammars as separate ES modules.
  worker: { format: 'es' },
  plugins: [
    docsBundleModuleMap(),
    tailwindcss(),
    reactRouter(),
    tsconfigPaths(),
    svgr({
      svgrOptions: {
        // svgr options
      },
    }),
    devtoolsJson(),
  ],
});
