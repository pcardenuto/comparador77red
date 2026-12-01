import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import fs from 'node:fs';
import path from 'node:path';

export default defineConfig({
  base: './',
  plugins: [
    react(),
    {
      name: 'local-assets-dev-bridge',
      configureServer(server) {
        server.middlewares.use('/__local_pdf', (_req, res) => {
          const pdfPath = path.resolve(import.meta.dirname, 'local-assets/cpr-corebook.pdf');
          if (!fs.existsSync(pdfPath)) {
            res.statusCode = 404;
            res.end('Local PDF not found');
            return;
          }
          const stat = fs.statSync(pdfPath);
          res.setHeader('Content-Type', 'application/pdf');
          res.setHeader('Content-Length', String(stat.size));
          fs.createReadStream(pdfPath).pipe(res);
        });

        server.middlewares.use('/__local_seed', (_req, res) => {
          const seedPath = path.resolve(import.meta.dirname, 'local-assets/seed-pages.json');
          if (!fs.existsSync(seedPath)) {
            res.statusCode = 404;
            res.end('{}');
            return;
          }
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          fs.createReadStream(seedPath).pipe(res);
        });
      },
    },
  ],
});
