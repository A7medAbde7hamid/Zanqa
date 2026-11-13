import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import fs from 'node:fs';
import path from 'node:path';

function lectureAssets() {
  let projectRoot = process.cwd();
  let outputDir = 'dist';
  const lectureDir = () => path.join(projectRoot, 'Lec');
  return {
    name: 'zanqa-lecture-assets',
    configResolved(config: { root: string; build: { outDir: string } }) {
      projectRoot = config.root;
      outputDir = config.build.outDir;
    },
    configureServer(server: import('vite').ViteDevServer) {
      server.middlewares.use((req, res, next) => {
        if (!req.url?.startsWith('/Lec/')) return next();
        let requested: string;
        try { requested = decodeURIComponent(req.url.split('?')[0]); } catch { res.statusCode = 400; return res.end('Invalid file path'); }
        const file = path.resolve(projectRoot, `.${requested}`);
        if (!file.startsWith(lectureDir() + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
          res.statusCode = 404;
          return res.end('Lecture file not found');
        }
        const mime: Record<string, string> = { '.pdf': 'application/pdf', '.mp4': 'video/mp4', '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation', '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' };
        res.setHeader('Content-Type', mime[path.extname(file).toLowerCase()] || 'application/octet-stream');
        res.setHeader('Content-Length', String(fs.statSync(file).size));
        fs.createReadStream(file).pipe(res);
      });
    },
    closeBundle() {
      const destination = path.resolve(projectRoot, outputDir, 'Lec');
      fs.cpSync(lectureDir(), destination, {
        recursive: true,
        filter: source => path.extname(source).toLowerCase() !== '.mp4'
      });
    }
  };
}

export default defineConfig({ plugins: [react(), lectureAssets()], base: './' });
