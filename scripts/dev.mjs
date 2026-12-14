import * as esbuild from 'esbuild';
import { buildOptions } from './build.mjs';

const port = Number(process.env.PORT || 8000);

const ctx = await esbuild.context({
  ...buildOptions,
  sourcemap: true,
  plugins: [
    {
      name: 'rebuild-logger',
      setup(build) {
        build.onEnd((result) => {
          const time = new Date().toLocaleTimeString();
          if (result.errors.length > 0) {
            console.error(`[${time}] Error al compilar (${result.errors.length})`);
          } else {
            console.log(`[${time}] dist/bundle.js actualizado`);
          }
        });
      },
    },
  ],
});

await ctx.watch();
const server = await ctx.serve({
  servedir: '.',
  port,
});

console.log(`Servidor local listo en http://localhost:${server.port}`);
console.log('Observando cambios en src/ (Ctrl+C para detener)...');
