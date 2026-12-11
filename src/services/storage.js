import fs from 'node:fs/promises';
import fsSync from 'node:fs';
import path from 'node:path';
import * as cheerio from 'cheerio';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..', '..');

const DATA_DIR = path.resolve(rootDir, 'data');
const PUBLIC_DIR = path.resolve(rootDir, 'public');
const BOOKMARKS_FILE = path.join(DATA_DIR, 'bookmarks.json');
const ICO_DIR = path.join(DATA_DIR, 'ico');

/**
 * 确保数据目录及初始化文件就绪
 */
export async function initStorage() {
  if (!fsSync.existsSync(DATA_DIR)) {
    await fs.mkdir(DATA_DIR, { recursive: true });
  }
  if (!fsSync.existsSync(ICO_DIR)) {
    await fs.mkdir(ICO_DIR, { recursive: true });
  }

  if (!fsSync.existsSync(BOOKMARKS_FILE)) {
    const testJsonPath = path.join(PUBLIC_DIR, 'test.json');
    let initialData = '[]';
    if (fsSync.existsSync(testJsonPath)) {
      try {
        initialData = await fs.readFile(testJsonPath, 'utf-8');
      } catch (e) {
        console.warn('Failed to read test.json, fallback to empty array', e);
      }
    }
    await fs.writeFile(BOOKMARKS_FILE, initialData, 'utf-8');
  }
}

/**
 * 获取所有书签数据
 * @returns {Promise<Array>}
 */
export async function getBookmarks() {
  try {
    const data = await fs.readFile(BOOKMARKS_FILE, 'utf-8');
    return data ? JSON.parse(data) : [];
  } catch (err) {
    if (err.code === 'ENOENT') {
      return [];
    }
    throw err;
  }
}

/**
 * 原子保存书签数据
 * @param {Array} bookmarks
 */
export async function saveBookmarks(bookmarks) {
  const tmpFile = path.join(DATA_DIR, `.bookmarks.json.${Date.now()}`);
  await fs.writeFile(tmpFile, JSON.stringify(bookmarks, null, 2), 'utf-8');
  await fs.rename(tmpFile, BOOKMARKS_FILE);
}

/**
 * 删除指定前缀（如书签 ID）关联的所有图标文件
 * @param {string} prefix
 */
export async function deleteIconsByPrefix(prefix) {
  try {
    const files = await fs.readdir(ICO_DIR);
    const matched = files.filter(f => f.startsWith(prefix));
    await Promise.all(
      matched.map(f => fs.unlink(path.join(ICO_DIR, f)).catch(() => { }))
    );
  } catch (err) {
    console.error('Error deleting icons by prefix:', err);
  }
}

export async function getIndexHtml() {
  const htmlPath = path.join(PUBLIC_DIR, 'index.html');
  const htmlContent = await fs.readFile(htmlPath, 'utf-8');

  const $ = cheerio.load(htmlContent);


  const $grid = $('#bookmarks-grid');
  if ($grid.length === 0) {
    console.error('错误：在 HTML 中未找到 id="bookmarks-grid" 的元素！');
    return '';
  }
  $grid.empty();

  const text = await getBMHtml();


  $grid.append(text);

  return $.html();
}

export async function getBMHtml(data) {
  let bookmarks;
  if (data) {
    bookmarks = [...data]
  } else {
    bookmarks = await getBookmarks();
  }

  let text = '';
  bookmarks.forEach((bm) => {
    const esc = (s) => {
      if (!s) return '';
      return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }
    const cardHtml = `
            <a href="${bm.url}" target="_blank" class="card" data-id="${bm.id}" data-name="${bm.name}" draggable="true">
              <div class="card-body">
                <img src="${esc(bm.icon) || 'favicon.ico'}" draggable="false">
                <div class="card-name">${esc(bm.name)}</div>
              </div>
            </a>
        `;
    text += cardHtml;
  });
  const addCardHtml = `
        <div class="card add">
          <div class="line"></div>
          <div class="line line2"></div>
        </div>
    `;
  text += addCardHtml;
  return text;
}

export { ICO_DIR, BOOKMARKS_FILE };
