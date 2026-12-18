export function initBookmarkModal({ apiFetch, showToast,render}) {
    let editingId = null; // null = add mode, string = edit mode
    let cropperInstance = null;
    let iconObjectUrl = null;

    const modalOverlay = document.getElementById('modal-overlay');
    const modalOverlay2 = document.getElementById('modal-overlay2');
    const modalTitle = document.getElementById('modal-title');
    const modalName = document.getElementById('modal-name');
    const modalUrl = document.getElementById('modal-url');
    const uploadIcon = document.getElementById('uploadIcon');
    const manualIconSection = document.getElementById('manual-icon-section');
    const iconFileInput = document.getElementById('modal-icon-file');
    const iconPickBtn = document.getElementById('modal-icon-pick');
    const cropperWorkspace = document.getElementById('cropper-workspace');
    const cropperImg = document.getElementById('cropper-img');
    const cropperPreview = document.getElementById('cropper-preview');
    const cancelBtn = document.getElementById('modal-cancel');
    const cancelBtn2 = document.getElementById('modal-cancel2');
    const saveBtn = document.getElementById('modal-save');
    const saveBtn2 = document.getElementById('modal-save2');
    const bgisEl = document.getElementById('bgis');
    const ImgUrlInput = document.getElementById('img-url');
    const settingBtn = document.getElementById('setting');

    for (let i = 0; i < 4; i++) {
        const div = document.createElement('div');
        div.textContent = '图片' + i;
        div.addEventListener('click', () => {
            ImgUrlInput.value = `/img/bg-${i}.svg`;
            document.body.style.cssText = `--bodyBgc: url('${ImgUrlInput.value}')`;
        })
        bgisEl.append(div);
    }
    cancelBtn2.addEventListener('click', (e) => {
        modalOverlay2.classList.remove('show');
        const l = localStorage.getItem('imgUrl');
        document.body.style.cssText = `--bodyBgc: url('${l || imgUrl_2414}')`;
    })
    saveBtn2.addEventListener('click', (e) => {
        let imgUrl;
        if (ImgUrlInput.value) {
            imgUrl = ImgUrlInput.value;
        } else {
            imgUrl = imgUrl_2414;
            localStorage.setItem('imgUrl', '');
        }
        const newImg = new Image();
        newImg.onload = function () {
            if (ImgUrlInput.value) localStorage.setItem('imgUrl', imgUrl);
            document.body.style.cssText = ``;
            setTimeout(() => {
                document.body.style.cssText = `--bodyBgc: url('${imgUrl}')`;
            }, 50);
            modalOverlay2.classList.remove('show');
        };
        newImg.onerror = function () {
            showToast('图片加载失败');
        };
        newImg.src = imgUrl;
    })
    settingBtn.addEventListener('click', (e) => {
        const logout = document.createElement('div');
        logout.textContent = '退出';
        logout.addEventListener('click', async () => {
            try {
                const res = await apiFetch('/logout', {
                    method: 'POST',
                });
                if (res.message) location.reload()
            } catch (e) {
                console.log(e);
                showToast('退出失败');
            }
        })
        const setBGI = document.createElement('div');
        setBGI.textContent = '背景';
        setBGI.addEventListener('click', () => {
            ImgUrlInput.value = localStorage.getItem('imgUrl') || '';
            modalOverlay2.classList.add('show');
        });
        const passwordBtn = document.createElement('div');
        passwordBtn.textContent = '密码';
        passwordBtn.addEventListener('click', () => {
            location.href = '/login?q=pwd';
        });

        const rect = settingBtn.getBoundingClientRect();
        showMenu({ x: rect.left, y: rect.bottom }, [setBGI,passwordBtn, logout])
    })

    function destroyCropper() {
        if (cropperInstance) {
            cropperInstance.destroy();
            cropperInstance = null;
        }
        if (iconObjectUrl) {
            URL.revokeObjectURL(iconObjectUrl);
            iconObjectUrl = null;
        }
        cropperImg.removeAttribute('src');
        cropperPreview.innerHTML = '';
        cropperWorkspace.classList.remove('active');
    }

    function resetIconUploader() {
        uploadIcon.checked = false;
        manualIconSection.classList.remove('open');
        iconFileInput.value = '';
        destroyCropper();
    }

    function openModal() {
        resetIconUploader();
        modalOverlay.classList.add('show');
        setTimeout(() => modalName.focus(), 50);
    }

    function closeModal() {
        modalOverlay.classList.remove('show');
        resetIconUploader();
        editingId = null;
    }

    function openAddModal() {
        modalOverlay.dataset.id = '';
        modalTitle.textContent = '添加网站';
        modalName.value = '';
        modalUrl.value = 'https://';
        openModal();
    }

    function openEditModal(bm) {
        if (!bm) return;
        modalOverlay.dataset.id = bm.id
        modalTitle.textContent = '编辑网站';
        modalName.value = bm.name;
        modalUrl.value = bm.url;
        openModal();
    }

    uploadIcon.addEventListener('change', () => {
        manualIconSection.classList.toggle('open', uploadIcon.checked);
    });

    iconPickBtn.addEventListener('click', () => {
        iconFileInput.value = '';
        iconFileInput.click();
    });

    function loadIconFile(file) {
        if (!file) return false;
        if (!file.type || !file.type.startsWith('image/')) {
            showToast('请选择图片文件');
            return false;
        }

        destroyCropper();
        iconObjectUrl = URL.createObjectURL(file);
        cropperWorkspace.classList.add('active');
        cropperImg.onload = () => {
            cropperImg.onload = null;
            cropperInstance = new window.Cropper(cropperImg, {
                aspectRatio: 1,
                viewMode: 1,
                dragMode: 'move',
                autoCropArea: 1,
                minContainerWidth: 120,
                minContainerHeight: 120,
                preview: '#cropper-preview',
                guides: true,
                center: true,
                highlight: true,
                background: true,
                cropBoxMovable: true,
                cropBoxResizable: true,
            });
        };
        cropperImg.src = iconObjectUrl;
        return true;
    }

    iconFileInput.addEventListener('change', (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        if (!loadIconFile(file)) {
            iconFileInput.value = '';
        }
    });

    document.addEventListener('paste', (e) => {
        if (!modalOverlay.classList.contains('show') || !uploadIcon.checked) return;

        const clipboardData = e.clipboardData;
        if (!clipboardData) return;

        let imageFile = null;
        if (clipboardData.items) {
            for (const item of clipboardData.items) {
                if (item.kind === 'file' && item.type.startsWith('image/')) {
                    imageFile = item.getAsFile();
                    break;
                }
            }
        }
        if (!imageFile && clipboardData.files) {
            for (const file of clipboardData.files) {
                if (file.type.startsWith('image/')) {
                    imageFile = file;
                    break;
                }
            }
        }

        if (!imageFile) return;

        e.preventDefault();
        iconFileInput.value = '';
        loadIconFile(imageFile);
    });

    cancelBtn.addEventListener('click', closeModal);

    saveBtn.addEventListener('click', async () => {
        const name = modalName.value.trim();
        let url = modalUrl.value.trim();

        if (!name || !url) {
            showToast('请填写名称和网址');
            return;
        }

        let icon = '';
        if (uploadIcon.checked) {
            if (!cropperInstance) {
                showToast('请选择并裁剪图标图片');
                return;
            }
            const canvas = cropperInstance.getCroppedCanvas({
                width: 128,
                height: 128,
                imageSmoothingEnabled: true,
                imageSmoothingQuality: 'high',
            });
            if (!canvas) {
                showToast('图标裁剪失败');
                return;
            }
            icon = canvas.toDataURL('image/webp', 0.85);
        }

        if (!/^https?:\/\//i.test(url)) url = 'https://' + url;

        saveBtn.disabled = true;
        try {
            const id = modalOverlay.dataset.id || '';
            const body = { type: 'edit', id, name, url, icon };
            const res = await apiFetch('/bookmarks', {
                method: 'POST',
                body,
            });
            render(res.html);
            showToast('已更新');
            closeModal();
        } catch (e) {
            console.log(e);
            showToast('保存失败');
        } finally {
            saveBtn.disabled = false;
        }
    });

    [modalName, modalUrl].forEach((input) => {
        input.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') saveBtn.click();
        });
    });

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') closeModal();
    });

    return { openAddModal, openEditModal, closeModal };
}

