import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import fs from 'fs';
import 'dotenv/config';

function vercelApiDevPlugin() {
  return {
    name: 'vercel-api-dev-middleware',
    configureServer(server) {
      server.middlewares.use('/api', async (req, res, next) => {
        try {
          const urlObj = new URL(req.originalUrl, 'http://localhost:5173');
          let pathname = urlObj.pathname;
          if (pathname === '/api/health') {
            pathname = '/api/stats';
            urlObj.searchParams.set('health', '1');
          } else if (pathname === '/api/audit-logs') {
            pathname = '/api/stats';
            urlObj.searchParams.set('auditLogs', '1');
          }

          const rel = pathname.replace(/^\/api\/?/, '').replace(/\/+$/, '');
          let filePath = path.resolve(process.cwd(), 'api', rel ? `${rel}.js` : 'index.js');
          const query = Object.fromEntries(urlObj.searchParams.entries());

          if (!fs.existsSync(filePath) && rel.startsWith('colleges/') && rel.split('/').length === 2) {
            const idPart = rel.split('/')[1];
            filePath = path.resolve(process.cwd(), 'api/colleges/[id].js');
            query.id = idPart;
          } else if (!fs.existsSync(filePath)) {
            const indexCandidate = path.resolve(process.cwd(), 'api', rel, 'index.js');
            if (fs.existsSync(indexCandidate)) {
              filePath = indexCandidate;
            }
          }

          if (!fs.existsSync(filePath)) {
            return next();
          }

          // Parse JSON body for POST/PUT/PATCH
          let body = {};
          if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
            const chunks = [];
            for await (const chunk of req) chunks.push(chunk);
            const raw = Buffer.concat(chunks).toString('utf8');
            if (raw) {
              try {
                body = JSON.parse(raw);
              } catch {
                body = {};
              }
            }
          }

          req.query = query;
          req.body = body;

          // Shim Vercel res helpers (status, json, send)
          res.status = (code) => {
            res.statusCode = code;
            return res;
          };
          res.json = (payload) => {
            if (!res.headersSent) {
              res.setHeader('Content-Type', 'application/json');
            }
            res.end(JSON.stringify(payload));
            return res;
          };
          res.send = (payload) => {
            res.end(typeof payload === 'string' ? payload : JSON.stringify(payload));
            return res;
          };

          const mod = await server.ssrLoadModule(filePath);
          await mod.default(req, res);
        } catch (err) {
          console.error('Local API Dev Middleware Error:', err);
          if (!res.writableEnded) {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ error: err.message }));
          }
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), vercelApiDevPlugin()],
  server: {
    port: 5173,
    host: true,
    allowedHosts: true,
    watch: {
      ignored: ['**/db/**'],
    },
  },
  build: {
    chunkSizeWarningLimit: 1600,
  },
});
