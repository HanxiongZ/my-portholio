
  import { defineConfig, loadEnv, type Plugin } from 'vite';
  import react from '@vitejs/plugin-react-swc';
  import path from 'path';
  import fs from 'fs';

  // The site root is the 3D desk (public/current-desk, served at "/" through a
  // rewrite in vercel.json). This React app only renders the project pages and
  // lives under /portfolio/. Everything in public/ is copied to the build root.
  const outRoot = path.resolve(__dirname, 'build');
  function sitePublic(): Plugin {
    return {
      name: 'site-public',
      apply: 'build',
      buildStart() {
        fs.rmSync(outRoot, { recursive: true, force: true });
      },
      closeBundle() {
        fs.cpSync(path.resolve(__dirname, 'public'), outRoot, { recursive: true });
      },
    };
  }
  // Dev: serve public/ at the root too, and the desk at "/", like production.
  function devDesk(): Plugin {
    return {
      name: 'dev-desk',
      apply: 'serve',
      configureServer(server) {
        server.middlewares.use((req, res, next) => {
          const url = new URL(req.url || '/', 'http://localhost');
          if (url.pathname.startsWith('/portfolio') || url.pathname.startsWith('/@') || url.pathname.startsWith('/src/') || url.pathname.startsWith('/node_modules/')) return next();
          const rel = url.pathname === '/' ? 'current-desk/index.html' : decodeURIComponent(url.pathname).replace(/^\/+/, '');
          let file = path.resolve(__dirname, 'public', rel);
          if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
          if (!file.startsWith(path.resolve(__dirname, 'public')) || !fs.existsSync(file)) return next();
          const types: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.mp4': 'video/mp4', '.glb': 'model/gltf-binary', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.pdf': 'application/pdf', '.woff2': 'font/woff2' };
          res.setHeader('Content-Type', types[path.extname(file)] || 'application/octet-stream');
          fs.createReadStream(file).pipe(res);
        });
      },
    };
  }

  export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    base: '/portfolio/',
    publicDir: false,
    plugins: [react(), sitePublic(), devDesk()],
    resolve: {
      extensions: ['.js', '.jsx', '.ts', '.tsx', '.json'],
      alias: {
        'figma:asset/9b5361a5bb51f315ff390d2a3a392efc986f156f.png': path.resolve(__dirname, './src/assets/9b5361a5bb51f315ff390d2a3a392efc986f156f.png'),
        'figma:asset/667dd29c6938bb7bf6fc70283db47ce7fe648940.png': path.resolve(__dirname, './src/assets/667dd29c6938bb7bf6fc70283db47ce7fe648940.png'),
        'figma:asset/50fe6443ca11a0c1a8a16fd06fffcd8f48e20844.png': path.resolve(__dirname, './src/assets/50fe6443ca11a0c1a8a16fd06fffcd8f48e20844.png'),
        'figma:asset/4ead9f2c0d38f2409fbfa5938ab918c3abfd6ecf.png': path.resolve(__dirname, './src/assets/4ead9f2c0d38f2409fbfa5938ab918c3abfd6ecf.png'),
        'figma:asset/Driver1.png': path.resolve(__dirname, './src/assets/Driver1.png'),
        'figma:asset/Mechanic1.png': path.resolve(__dirname, './src/assets/Mechanic1.png'),
        'figma:asset/Mechanic2.png': path.resolve(__dirname, './src/assets/Mechanic2.png'),
        'figma:asset/imgForestryMachine.jpg': path.resolve(__dirname, './src/assets/imgForestryMachine.jpg'),
        'figma:asset/coact_researchboard.jpeg': path.resolve(__dirname, './src/assets/coact_researchboard.jpeg'),
        'figma:asset/co_actlogo.svg': path.resolve(__dirname, './src/assets/co_actlogo.svg'),
        'figma:asset/iPhone15pro.png': path.resolve(__dirname, './src/assets/iPhone15pro.png'),
        'figma:asset/iPadpro11.png': path.resolve(__dirname, './src/assets/iPadpro11.png'),
        'figma:asset/coact_officeview.jpg': path.resolve(__dirname, './src/assets/coact_officeview.jpg'),
        'figma:asset/coact_collabview.jpg': path.resolve(__dirname, './src/assets/coact_collabview.jpg'),
        'figma:asset/coact_mockup.png': path.resolve(__dirname, './src/assets/coact_mockup.png'),
        'figma:asset/coact_operatorhome.png': path.resolve(__dirname, './src/assets/coact_operatorhome.png'),
        'figma:asset/coact_home.png': path.resolve(__dirname, './src/assets/coact_home.png'),
        'figma:asset/coact_dashboard.png': path.resolve(__dirname, './src/assets/coact_dashboard.png'),
        'figma:asset/coact_smartai.png': path.resolve(__dirname, './src/assets/coact_smartai.png'),
        'figma:asset/149fafe8475e730ee9ea4e600054b26cbf00bbb3.png': path.resolve(__dirname, './src/assets/149fafe8475e730ee9ea4e600054b26cbf00bbb3.png'),
        '@': path.resolve(__dirname, './src'),
      },
    },
    build: {
      target: 'esnext',
      outDir: 'build/portfolio',
    },
    server: {
      port: 3000,
      open: '/',
      proxy: {
        '/api/openai': {
          target: 'https://api.openai.com/v1',
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/api\/openai/, ''),
          configure: (proxy) => {
            proxy.on('proxyReq', (proxyReq) => {
              proxyReq.setHeader(
                'Authorization',
                `Bearer ${env.VITE_OPENAI_API_KEY}`
              );
            });
          },
        },
      },
    },
  };
  });