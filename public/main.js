import { initSearch } from './search.js';
import { initBookmarkModal } from './modal.js';

// ── Bookmarks CRUD & Rendering ──


async function delBookmark(id) {
    if (!id) return;
    const bm = bookmarks.find((b) => b.id === id);
    if (!bm) return;
    if (!confirm('确认删除' + bm.name)) return;
    try {
        await apiFetch('/bookmarks', { method: 'POST', body: { type: 'delete', id } });
        bookmarks = bookmarks.filter((b) => b.id !== id);
        saveCache();
        render();
        showToast('已删除');
    } catch {
        showToast('删除失败');
    }
}


function appAddEventListener() {
    const app = document.getElementById('bookmarks-grid');
    app.addEventListener('click', (e) => {

        const card = e.target.closest('.card');
        if (card && card.classList.contains('add')) {
            e.preventDefault();
            modal.openAddModal();
            console.log('被点击的元素 add')
        };

        // const Id = targetItem.dataset.id;
        // console.log('被点击的元素', card?.dataset.id || 'un');

    });
    app.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        const card = e.target.closest('.card');
        if (!card || !app.contains(card) || !card.dataset.id) return;

        // const Id = targetItem.dataset.id;
        // console.log('被点击的元素', Id);
        const bm = bookmarks.find(i => i.id === card.dataset.id);
        const edit = document.createElement('div');
        edit.textContent = '编辑';
        edit.addEventListener('click', () => modal.openEditModal(bm));

        const del = document.createElement('div');
        del.textContent = '删除';
        del.addEventListener('click', () => delBookmark(bm.id));

        const xy = { y: e.clientY, x: e.clientX };
        window.showMenu(xy, [edit, del]);

    });

    app.addEventListener('dragstart', (e) => {
        const card = e.target.closest('.card');
        if (!card || !app.contains(card) || !card.dataset.id) return;

        dragSrcId = card.dataset.id;
        setTimeout(() => card.classList.add('dragging'), 0);
        e.dataTransfer.effectAllowed = 'move';
    });

    app.addEventListener('dragend', (e) => {
        const card = e.target.closest('.card');
        if (card) {
            card.classList.remove('dragging');
        }
        // 顺便清理可能残留的 drag-over 样式
        app.querySelectorAll('.card.drag-over').forEach((c) => c.classList.remove('drag-over'));
    });

    app.addEventListener('dragover', (e) => {
        const card = e.target.closest('.card');
        if (!card || !app.contains(card)) return;

        e.preventDefault(); // 必须阻止默认行为才能触发 drop
        e.dataTransfer.dropEffect = 'move';

        // 如果当前卡片已经有 drag-over 类，就不重复操作 DOM 了
        if (!card.classList.contains('drag-over')) {
            app.querySelectorAll('.card.drag-over').forEach((c) => c.classList.remove('drag-over'));
            card.classList.add('drag-over');
        }
    });

    app.addEventListener('dragleave', (e) => {
        const card = e.target.closest('.card');
        if (!card || !app.contains(card)) return;

        // 关键细节：只有当鼠标真正离开整个 card（而不是进入 card 内部的子元素）时，才移除样式
        if (!card.contains(e.relatedTarget)) {
            card.classList.remove('drag-over');
        }
    });

    app.addEventListener('drop', async (e) => {
        const card = e.target.closest('.card');
        if (!card || !app.contains(card)) return;

        e.preventDefault();
        card.classList.remove('drag-over');

        const targetId = card.dataset.id;
        if (!dragSrcId || dragSrcId === targetId) return;

        const srcIdx = bookmarks.findIndex((b) => b.id === dragSrcId);
        const dstIdx = bookmarks.findIndex((b) => b.id === targetId);
        if (srcIdx === -1 || dstIdx === -1) return;

        const reordered = [...bookmarks];
        const [moved] = reordered.splice(srcIdx, 1);
        reordered.splice(dstIdx, 0, moved);

        const bookmarksBackup = [...bookmarks];
        bookmarks = reordered;
        render();
        try {
            const o = bookmarks.map((item) => ({ id: item.id }));
            await apiFetch('/bookmarks', { method: 'POST', body: { type: 'rearrange', o } });
            saveCache();
        } catch {
            showToast('排序保存失败');
            bookmarks = [...bookmarksBackup];
            render();
        }
    });

};

appAddEventListener();
// ── Bootstrap ──
initSearch({ showToast });
const modal = initBookmarkModal({
    apiFetch,
    showToast,
    onSaved(updatedBookmarks) {
        bookmarks = updatedBookmarks;
        saveCache();
        render();
    },
});

