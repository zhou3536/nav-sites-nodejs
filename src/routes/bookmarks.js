import express from 'express';
import { getBookmarks, saveBookmarks, deleteIconsByPrefix, getBMHtml } from '../services/storage.js';
import { getIcon, saveIcon } from '../services/favicon.js';

const router = express.Router();

// GET /bookmarks
router.get('/bookmarkshtml', async (req, res) => {
  try {
    const html = await getBMHtml();
    res.status(200).json({ html });
  } catch (error) {
    console.error('渲染书签失败：', error);
    res.status(500).send('Internal Server Error');
  }
});

router.get('/bookmarks', async (req, res) => {
  try {
    const bookmarks = await getBookmarks();
    res.setHeader('Cache-Control', 'no-store');
    res.json(bookmarks);
  } catch (err) {
    console.error('Error fetching bookmarks:', err);
    res.status(500).json({ error: 'internal server error' });
  }
});

// 统一操作接口：添加/编辑、删除、重新排序
router.post('/bookmarks', async (req, res) => {
  try {
    const data = req.body || {};
    const { type } = data;
    const bookmarks = await getBookmarks();

    if (type === 'delete') {
      const { id } = data;
      if (!id) {
        return res.status(400).json({ error: 'id required' });
      }

      await deleteIconsByPrefix(id);
      const filtered = bookmarks.filter(b => b.id !== id);
      await saveBookmarks(filtered);

      return res.json({ ok: true });

    } else if (type === 'edit') {
      const { id, name, url, icon } = data;
      if (!name || !url) {
        return res.status(400).json({ error: 'name and url required' });
      }

      let i;
      if (id) {
        i = bookmarks.findIndex(b => b.id === id);
        if (i === -1) return res.status(404).json({ error: 'not found' });
        bookmarks[i].name = name.trim();
      } else {
        i = bookmarks.length;
        bookmarks.push({
          id: Date.now().toString(),
          name: name.trim(),
        });
      }

      const trimmedUrl = url.trim();
      if (icon) {
        bookmarks[i].url = trimmedUrl;
        if (id) await deleteIconsByPrefix(id);
        bookmarks[i].icon = await saveIcon(icon, bookmarks[i].id);
      } else if (bookmarks[i].url !== trimmedUrl) {
        bookmarks[i].url = trimmedUrl;
        if (id) await deleteIconsByPrefix(id);
        bookmarks[i].icon = await getIcon(bookmarks[i]);
      }

      await saveBookmarks(bookmarks);
      const html = await getBMHtml(bookmarks);
      return res.json({ html });
      // return res.json(bookmarks);

    } else if (type === 'rearrange') {
      const { o } = data;
      if (!Array.isArray(o) || bookmarks.length !== o.length) {
        return res.status(400).json({ error: 'data error' });
      }

      const orderIds = o.map(item => typeof item === 'object' ? item.id : item);

      // 2. 按照 orderIds 的索引位置对 bookmarks 进行排序
      const mewMap = bookmarks.sort((a, b) => {
        const indexA = orderIds.indexOf(a.id);
        const indexB = orderIds.indexOf(b.id);
        if (indexA === -1) return 1;
        if (indexB === -1) return -1;
        return indexA - indexB;
      });

      await saveBookmarks(mewMap);
      return res.json({ ok: true });

    } else {
      return res.status(400).json({ error: 'invalid type' });
    }
  } catch (err) {
    console.error('Error processing bookmark:', err);
    res.status(500).json({ error: 'internal server error' });
  }
});

export default router;