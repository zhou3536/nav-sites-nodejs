const ENGINES = [
    { name: '必应', image: 'bing', url: 'https://www.bing.com/search?q=' },
    { name: '百度', image: 'baidu', url: 'https://www.baidu.com/s?wd=' },
    { name: 'Google', image: 'google', url: 'https://www.google.com/search?q=' },
];

function debounce(fn, delay) {
    let timer;
    return function (...args) {
        clearTimeout(timer);
        timer = setTimeout(() => fn.apply(this, args), delay);
    };
}

export function initSearch({ showToast }) {
    let sh = JSON.parse(localStorage.getItem('sh_data') || '[]');
    let activeEngineIndex = Number(localStorage.getItem('engine')) || 0;
    let currentSugIndex = -1;

    const searchInput = document.getElementById('search-input');
    const searchList = document.getElementById('search-list');
    const searchBtn = document.getElementById('search-btn');
    const enginePill = document.getElementById('engine-pill');
    const cleanBtn = document.getElementById('clean-btn');

    if (!ENGINES[activeEngineIndex]) activeEngineIndex = 0;

    // ── Unified List Rendering ──
    function renderList(className = '', data = []) {
        if (data.length === 0) {
            hideList();
            return;
        }
        searchList.className = 'search-list active' + (className ? ` ${className}` : '');
        searchList.replaceChildren(...data);
        currentSugIndex = -1;
    }

    function hideList() {
        searchList.className = 'search-list';
        searchList.innerHTML = '';
        currentSugIndex = -1;
    }

    // ── Search Engine Selector ──
    enginePill.style.cssText = `--bgc:url('/img/${ENGINES[activeEngineIndex].image}.png')`;

    const enginesEls = ENGINES.map((item, index) => {
        const div = document.createElement('div');
        div.className = 'engine';
        div.textContent = item.name;
        div.style.cssText = `--bgc:url('/img/${item.image}.png')`;
        div.addEventListener('click', () => {
            enginePill.style.cssText = `--bgc:url('/img/${item.image}.png')`;
            activeEngineIndex = index;
            localStorage.setItem('engine', activeEngineIndex);
            hideList();
        });
        return div;
    });

    enginePill.addEventListener('click', () => {
        if (searchList.classList.contains('active') && searchList.classList.contains('engine-pills')) {
            hideList();
            return;
        }
        renderList('engine-pills', enginesEls);
    });

    // ── Search Execution & History ──
    function doSearch() {
        const q = searchInput.value.trim();
        if (!q) {
            showToast('请输入搜索内容');
            return;
        }
        window.open(ENGINES[activeEngineIndex].url + encodeURIComponent(q), '_blank');
        const index = sh.indexOf(q);
        if (index !== -1) sh.splice(index, 1);
        sh.push(q);
        if (sh.length > 10) sh.shift();
        localStorage.setItem('sh_data', JSON.stringify(sh));
        hideList();
    }

    searchBtn.addEventListener('click', doSearch);

    // ── Search Suggestions (Baidu JSONP & History) ──
    function getSuggestions(query) {
        if (!query) {
            hideList();
            cleanBtn.style.display = 'none';
            return;
        }
        cleanBtn.style.display = 'block';
        const script = document.createElement('script');
        script.src = `https://suggestion.baidu.com/su?wd=${encodeURIComponent(query)}&cb=window.baiduCallback`;
        document.body.appendChild(script);
        document.body.removeChild(script);
    }

    window.baiduCallback = function (data) {
        if (!searchInput.value.trim()) return;
        const suggestions = data.s || [];
        if (suggestions.length > 0) {
            renderSuggestions(suggestions);
        } else {
            hideList();
        }
    };

    function renderSuggestions(list, isHistory = false) {
        const data = list.slice(0, 10).map((item) => {
            const div = document.createElement('div');
            div.textContent = item;
            div.dataset.value = item;
            div.addEventListener('click', () => {
                searchInput.value = item;
                cleanBtn.style.display = 'block';
                doSearch();
            });
            if (isHistory) {
                const del = document.createElement('div');
                del.className = 'delsh';
                del.textContent = '×';
                del.addEventListener('click', (e) => {
                    e.stopPropagation();
                    div.remove();
                    const index = sh.indexOf(item);
                    if (index !== -1) sh.splice(index, 1);
                    if (sh.length === 0) hideList();
                    localStorage.setItem('sh_data', JSON.stringify(sh));
                });
                div.appendChild(del);
            }
            return div;
        });
        renderList('suggestions', data);
    }

    function updateActiveStep(items) {
        items.forEach((item, index) => {
            if (index === currentSugIndex) {
                item.classList.add('active');
                searchInput.value = item.dataset.value ?? item.textContent;
                cleanBtn.style.display = searchInput.value ? 'block' : 'none';
            } else {
                item.classList.remove('active');
            }
        });
    }

    searchInput.addEventListener('input', debounce((e) => {
        getSuggestions(e.target.value.trim());
    }, 300));

    searchInput.addEventListener('click', (e) => {
        const q = e.target.value.trim();
        if (q) {
            getSuggestions(q);
        } else {
            renderSuggestions(sh.toReversed(), true);
        }
    });

    cleanBtn.addEventListener('click', () => {
        searchInput.value = '';
        getSuggestions('');
        renderSuggestions(sh.toReversed(), true);
    });

    searchInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            doSearch();
            return;
        }
        if (searchList.classList.contains('active') && searchList.classList.contains('suggestions')) {
            const items = Array.from(searchList.children);
            if (items.length === 0) return;
            if (e.key === 'ArrowDown') {
                e.preventDefault();
                currentSugIndex = (currentSugIndex + 1) % items.length;
                updateActiveStep(items);
            } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                currentSugIndex = (currentSugIndex - 1 + items.length) % items.length;
                updateActiveStep(items);
            }
        }
    });

    document.addEventListener('pointerdown', (e) => {
        if (e.target.closest('.search-box')) return;
        hideList();
    });
}
