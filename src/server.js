import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { initStorage, ICO_DIR, getIndexHtml } from './services/storage.js';
import { initAuth } from './auth/auth.js';
import bookmarksRouter from './routes/bookmarks.js';

dotenv.config({ override: true });

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const PORT = parseInt(process.env.PORT || '3000', 10);
const HOST = process.env.HOST;
const PUBLIC_DIR = path.resolve(rootDir, 'public');
const PUBLIC_IMG = path.resolve(rootDir, 'public', 'img');

const app = express();

// 1. 基础中间件
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));

// 认证路由（放行 /login, /logout）
initAuth(app);

// 静态文件服务 
app.get('/', async (req, res) => {
  try {
    const html = await getIndexHtml();
    res.send(html);
  } catch (error) {
    console.error('渲染首页失败：', error);
    res.status(500).send('Internal Server Error');
  }
});

app.use('/ico', express.static(ICO_DIR, {
  maxAge: '30d',
  etag: true,
}));

app.use('/img', express.static(PUBLIC_IMG, {
  maxAge: '30d',
  etag: true,
}));

app.use(express.static(PUBLIC_DIR, {
  maxAge: '10m',
  etag: true,
}));

// 业务 API 路由
app.use(bookmarksRouter);

// 兜底404路由
app.get('*', (req, res) => {
  res.status(404).send('404 Not Found');
});

// 初始化存储并启动服务
async function startServer() {
  try {
    await initStorage();
    app.listen((HOST, PORT), () => {
      console.log(`[Nav-Sites] Server is running on http://${HOST}:${PORT}`);
    });
  } catch (err) {
    console.error('[Nav-Sites] Failed to start server:', err);
    process.exit(1);
  }
}

startServer();
