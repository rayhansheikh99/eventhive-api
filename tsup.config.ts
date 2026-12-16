import { defineConfig } from 'tsup';

export default defineConfig({
    entry: ['src/app.ts', 'src/server.ts'],
    format: ['cjs'],
    target: 'node22',
    outDir: 'dist',
    clean: true,
    bundle: true,
    splitting: false,
    sourcemap: true,
});
