import { initSearch } from './search.js';
import { initBookmarkModal } from './modal.js';

// ── Bookmarks CRUD & Rendering ──


async function delBookmark(bm, el) {
    if (!bm?.id) return;
    if (!confirm('确认删除' + bm.name)) return;
    try {
        await apiFetch('/bookmarks', { method: 'POST', body: { type: 'delete', id: bm.id } });
        el.remove();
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

        const id = card.dataset.id;
        const name = card.dataset.name;
        const url = card.href;
        const bm = { id, name, url };
        // console.log('被点击的元素', Id);
        const edit = document.createElement('div');
        edit.textContent = '编辑';
        edit.addEventListener('click', () => modal.openEditModal(bm));

        const del = document.createElement('div');
        del.textContent = '删除';
        del.addEventListener('click', () => delBookmark(bm, card));

        const xy = { y: e.clientY, x: e.clientX };
        window.showMenu(xy, [edit, del]);

    });

    // 获取当前排序后的 data-id 数组函数
    const updateIdsArray = async () => {
        const cards = app.querySelectorAll('.card');
        const o = Array.from(cards)
            .map(card => card.getAttribute('data-id'))
            .filter(id => id);

        if (JSON.stringify(o) === JSON.stringify(bookmarksID)) return;
        try {
            await apiFetch('/bookmarks', { method: 'POST', body: { type: 'rearrange', o } });
            showToast('已更新');
            bookmarksID = o;
        } catch {
            showToast('排序保存失败');
            render();
        }
        // console.log('当前数组：', o);
    }
    new Sortable(app, {
        animation: 150, // 动画效果（毫秒）
        ghostClass: 'sortable-ghost', // 拖拽时的占位样式类名
        chosenClass: 'sortable-chosen',

        // --- 移动端长按配置 ---
        delay: 300, // 长按 300 毫秒
        delayOnTouchOnly: true, // 仅在触摸屏（手机/平板
        touchStartThreshold: 5,

        onEnd: function (evt) {
            updateIdsArray();
        },
    });

};

appAddEventListener();

let toastTimer;
function showToast(msg) {
    const t = document.getElementById('toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
}

async function apiFetch(path, opts = {}, loader = true) {
    console.log(opts.method || 'GET', path);
    if (loader) window.addLoader(document.body);
    try {
        const fetchOpts = {
            headers: { 'Content-Type': 'application/json' },
            ...opts,
        };
        if (fetchOpts.body !== undefined) {
            fetchOpts.body = JSON.stringify(fetchOpts.body);
        }
        const r = await fetch(path, fetchOpts);
        if (!r.ok) throw new Error(await r.text());
        return r.json();
    } finally {
        if (loader) window.removeLoader(document.body);
    }
};



async function render(data) {
    if (!data) {
        try {
            const res = await apiFetch('/bookmarkshtml');
            data = res.html;
        } catch {
            data = '加载错误'
        }
    };
    const app = document.getElementById('bookmarks-grid');
    app.innerHTML = data;
    updateID()
};

let bookmarksID = [];
function updateID() {
    const app = document.getElementById('bookmarks-grid');
    const cards = app.querySelectorAll('.card');
    bookmarksID = Array.from(cards)
        .map(card => card.getAttribute('data-id'))
        .filter(id => id);
}
updateID();
// ── Bootstrap ──
initSearch({ showToast });
const modal = initBookmarkModal({
    apiFetch,
    showToast,
    render,
});

