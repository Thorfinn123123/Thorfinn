/* ===== PDFLocal — app.js ===== */

// PDF.js worker setup
pdfjsLib.GlobalWorkerOptions.workerSrc =
    'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/2.16.105/pdf.worker.min.js';

const { PDFDocument, degrees } = PDFLib;

/* ---------- State ---------- */
const state = {
    merge: { files: [] },             // { file, pageCount }[]
    split: { file: null, pdfJs: null, pdfLib: null, selected: new Set(), totalPages: 0 },
    compress: { file: null, pdfJs: null, quality: 'medium' },
    edit: { file: null, pdfJs: null, pdfLib: null, pages: [], totalPages: 0 }
    // pages: { rotation: 0, deleted: false }[]
};

/* ---------- Utilities ---------- */
function formatBytes(bytes) {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
}

function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { document.body.removeChild(a); URL.revokeObjectURL(url); }, 100);
}

function showResult(panelId, message, type) {
    const el = document.getElementById('result-' + panelId);
    el.className = 'result ' + type;
    el.textContent = message;
}

function clearResult(panelId) {
    const el = document.getElementById('result-' + panelId);
    el.className = 'result';
    el.style.display = 'none';
    el.textContent = '';
}

function showProgress(panelId, pct) {
    const bar = document.getElementById('progress-' + panelId);
    bar.hidden = false;
    bar.querySelector('.progress-fill').style.width = pct + '%';
}

function hideProgress(panelId) {
    const bar = document.getElementById('progress-' + panelId);
    bar.hidden = true;
    bar.querySelector('.progress-fill').style.width = '0%';
}

function setButtonLoading(btn, loading) {
    btn.disabled = loading;
    if (loading) {
        btn.dataset.originalText = btn.innerHTML;
        btn.innerHTML = '<span class="spinner" style="width:14px;height:14px;border-width:2px;display:inline-block;vertical-align:middle"></span> Processing...';
    } else if (btn.dataset.originalText) {
        btn.innerHTML = btn.dataset.originalText;
    }
}

async function renderThumbnail(pdfJs, pageNum, canvas) {
    const page = await pdfJs.getPage(pageNum);
    const viewport = page.getViewport({ scale: 0.3 });
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    const ctx = canvas.getContext('2d');
    await page.render({ canvasContext: ctx, viewport: viewport }).promise;
}

function parsePageRange(rangeStr, maxPage) {
    const pages = new Set();
    const parts = rangeStr.split(',');
    for (let part of parts) {
        part = part.trim();
        if (!part) continue;
        if (part.includes('-')) {
            const [a, b] = part.split('-').map(s => parseInt(s.trim()));
            if (isNaN(a) || isNaN(b)) continue;
            const start = Math.max(1, Math.min(a, b));
            const end = Math.min(maxPage, Math.max(a, b));
            for (let i = start; i <= end; i++) pages.add(i);
        } else {
            const n = parseInt(part);
            if (!isNaN(n) && n >= 1 && n <= maxPage) pages.add(n);
        }
    }
    return pages;
}

/* ---------- Dropzone Setup ---------- */
function setupDropzone(dropzoneEl, onFiles) {
    const input = dropzoneEl.querySelector('input[type="file"]');

    dropzoneEl.addEventListener('click', (e) => {
        if (e.target === input) return;
        input.click();
    });

    input.addEventListener('change', () => {
        const files = [...input.files].filter(f => f.type === 'application/pdf' || f.name.endsWith('.pdf'));
        if (files.length) onFiles(files);
        input.value = '';
    });

    ['dragenter', 'dragover'].forEach(evt => {
        dropzoneEl.addEventListener(evt, (e) => {
            e.preventDefault();
            e.stopPropagation();
            dropzoneEl.classList.add('dragover');
        });
    });

    ['dragleave', 'drop'].forEach(evt => {
        dropzoneEl.addEventListener(evt, (e) => {
            e.preventDefault();
            e.stopPropagation();
            dropzoneEl.classList.remove('dragover');
        });
    });

    dropzoneEl.addEventListener('drop', (e) => {
        const files = [...e.dataTransfer.files].filter(f => f.type === 'application/pdf' || f.name.endsWith('.pdf'));
        if (files.length) onFiles(files);
    });
}

// Prevent default drag on body
document.body.addEventListener('dragover', e => e.preventDefault());
document.body.addEventListener('drop', e => e.preventDefault());

/* ---------- Tab Switching ---------- */
function initTabs() {
    const tabs = document.querySelectorAll('.tab');
    tabs.forEach(tab => {
        tab.addEventListener('click', () => {
            tabs.forEach(t => { t.classList.remove('active'); t.setAttribute('aria-selected', 'false'); });
            tab.classList.add('active');
            tab.setAttribute('aria-selected', 'true');
            const panels = document.querySelectorAll('.panel');
            panels.forEach(p => p.classList.remove('active'));
            document.getElementById('panel-' + tab.dataset.tab).classList.add('active');
        });
    });
}

/* ==================== MERGE ==================== */
function initMerge() {
    const dropzone = document.getElementById('dropzone-merge');
    const fileList = document.getElementById('files-merge');
    const actions = document.getElementById('actions-merge');

    setupDropzone(dropzone, async (files) => {
        for (const file of files) {
            try {
                const arrayBuf = await file.arrayBuffer();
                const pdf = await PDFDocument.load(arrayBuf);
                state.merge.files.push({ file, pageCount: pdf.getPageCount(), arrayBuf });
            } catch (err) {
                showResult('merge', 'Error reading ' + file.name + ': ' + err.message, 'error');
            }
        }
        renderMergeList();
    });

    document.getElementById('btn-merge-add').addEventListener('click', () => {
        dropzone.querySelector('input[type="file"]').click();
    });

    document.getElementById('btn-merge').addEventListener('click', doMerge);
}

function renderMergeList() {
    const fileList = document.getElementById('files-merge');
    const actions = document.getElementById('actions-merge');
    const dropzone = document.getElementById('dropzone-merge');
    const files = state.merge.files;

    if (files.length === 0) {
        dropzone.classList.remove('has-file');
        actions.hidden = true;
        fileList.innerHTML = '';
        return;
    }

    dropzone.classList.add('has-file');
    actions.hidden = false;
    clearResult('merge');

    fileList.innerHTML = files.map((f, i) => `
        <div class="file-item" data-index="${i}">
            <svg class="file-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
            <div class="file-info">
                <div class="file-name">${f.file.name}</div>
                <div class="file-meta">${f.pageCount} page${f.pageCount !== 1 ? 's' : ''} &middot; ${formatBytes(f.file.size)}</div>
            </div>
            <div class="file-actions">
                <button class="icon-btn" onclick="moveMergeFile(${i}, -1)" title="Move up" ${i === 0 ? 'disabled' : ''}>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="18 15 12 9 6 15"/></svg>
                </button>
                <button class="icon-btn" onclick="moveMergeFile(${i}, 1)" title="Move down" ${i === files.length - 1 ? 'disabled' : ''}>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="6 9 12 15 18 9"/></svg>
                </button>
                <button class="icon-btn danger" onclick="removeMergeFile(${i})" title="Remove">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                </button>
            </div>
        </div>
    `).join('');
}

function moveMergeFile(index, dir) {
    const arr = state.merge.files;
    const newIndex = index + dir;
    if (newIndex < 0 || newIndex >= arr.length) return;
    [arr[index], arr[newIndex]] = [arr[newIndex], arr[index]];
    renderMergeList();
}

function removeMergeFile(index) {
    state.merge.files.splice(index, 1);
    renderMergeList();
}

async function doMerge() {
    const files = state.merge.files;
    if (files.length < 2) {
        showResult('merge', 'Please add at least 2 PDF files to merge.', 'error');
        return;
    }

    const btn = document.getElementById('btn-merge');
    setButtonLoading(btn, true);
    clearResult('merge');

    try {
        const merged = await PDFDocument.create();
        for (let i = 0; i < files.length; i++) {
            showProgress('merge', ((i + 1) / files.length) * 100);
            const src = await PDFDocument.load(files[i].arrayBuf);
            const pages = await merged.copyPages(src, src.getPageIndices());
            pages.forEach(p => merged.addPage(p));
        }

        const pdfBytes = await merged.save();
        const blob = new Blob([pdfBytes], { type: 'application/pdf' });
        downloadBlob(blob, 'merged.pdf');

        const totalPages = files.reduce((sum, f) => sum + f.pageCount, 0);
        showResult('merge', 'Done! Merged ' + files.length + ' files (' + totalPages + ' pages) into merged.pdf (' + formatBytes(pdfBytes.length) + ')', 'success');
    } catch (err) {
        showResult('merge', 'Error merging: ' + err.message, 'error');
    } finally {
        setButtonLoading(btn, false);
        hideProgress('merge');
    }
}

// Expose to onclick handlers
window.moveMergeFile = moveMergeFile;
window.removeMergeFile = removeMergeFile;

/* ==================== SPLIT ==================== */
function initSplit() {
    const dropzone = document.getElementById('dropzone-split');

    setupDropzone(dropzone, async (files) => {
        const file = files[0];
        clearResult('split');

        try {
            const arrayBuf = await file.arrayBuffer();

            // Load with PDF.js for thumbnails
            const pdfJs = await pdfjsLib.getDocument({ data: arrayBuf.slice(0) }).promise;
            // Load with pdf-lib for extraction
            const pdfLib = await PDFDocument.load(arrayBuf);

            state.split = {
                file, pdfJs, pdfLib,
                selected: new Set(),
                totalPages: pdfJs.numPages
            };

            dropzone.classList.add('has-file');
            document.getElementById('controls-split').hidden = false;
            document.getElementById('actions-split').hidden = false;

            await renderSplitThumbnails();
        } catch (err) {
            showResult('split', 'Error reading PDF: ' + err.message, 'error');
        }
    });

    document.getElementById('btn-split-apply-range').addEventListener('click', () => {
        const rangeStr = document.getElementById('split-range').value;
        if (!rangeStr.trim()) return;
        const pages = parsePageRange(rangeStr, state.split.totalPages);
        state.split.selected = pages;
        updateSplitSelection();
    });

    document.getElementById('btn-split-toggle').addEventListener('click', () => {
        const allSelected = state.split.selected.size === state.split.totalPages;
        if (allSelected) {
            state.split.selected.clear();
        } else {
            for (let i = 1; i <= state.split.totalPages; i++) state.split.selected.add(i);
        }
        updateSplitSelection();
    });

    document.getElementById('btn-split').addEventListener('click', doSplit);
}

async function renderSplitThumbnails() {
    const grid = document.getElementById('pages-split');
    grid.innerHTML = '<div class="loading"><span class="spinner"></span>Loading pages...</div>';

    const { pdfJs, totalPages } = state.split;
    grid.innerHTML = '';

    for (let i = 1; i <= totalPages; i++) {
        const thumb = document.createElement('div');
        thumb.className = 'page-thumb selectable';
        thumb.dataset.page = i;

        const canvas = document.createElement('canvas');
        const label = document.createElement('span');
        label.className = 'page-num';
        label.textContent = i;

        thumb.appendChild(canvas);
        thumb.appendChild(label);
        grid.appendChild(thumb);

        thumb.addEventListener('click', () => {
            if (state.split.selected.has(i)) {
                state.split.selected.delete(i);
            } else {
                state.split.selected.add(i);
            }
            updateSplitSelection();
        });

        try {
            await renderThumbnail(pdfJs, i, canvas);
        } catch (e) {
            canvas.style.background = '#eee';
        }
    }
}

function updateSplitSelection() {
    const thumbs = document.querySelectorAll('#pages-split .page-thumb');
    thumbs.forEach(t => {
        const page = parseInt(t.dataset.page);
        t.classList.toggle('selected', state.split.selected.has(page));
    });

    const toggleBtn = document.getElementById('btn-split-toggle');
    toggleBtn.textContent = state.split.selected.size === state.split.totalPages ? 'Deselect All' : 'Select All';
}

async function doSplit() {
    const { selected, totalPages } = state.split;
    if (selected.size === 0) {
        showResult('split', 'Please select at least one page to extract.', 'error');
        return;
    }

    const btn = document.getElementById('btn-split');
    setButtonLoading(btn, true);
    clearResult('split');

    try {
        const srcBuf = await state.split.file.arrayBuffer();
        const srcPdf = await PDFDocument.load(srcBuf);
        const newPdf = await PDFDocument.create();

        const sortedPages = [...selected].sort((a, b) => a - b);

        for (let i = 0; i < sortedPages.length; i++) {
            showProgress('split', ((i + 1) / sortedPages.length) * 100);
            const [page] = await newPdf.copyPages(srcPdf, [sortedPages[i] - 1]);
            newPdf.addPage(page);
        }

        const pdfBytes = await newPdf.save();
        const blob = new Blob([pdfBytes], { type: 'application/pdf' });
        const name = state.split.file.name.replace('.pdf', '') + '_pages.pdf';
        downloadBlob(blob, name);

        showResult('split', 'Done! Extracted ' + sortedPages.length + ' of ' + totalPages + ' pages (' + formatBytes(pdfBytes.length) + ')', 'success');
    } catch (err) {
        showResult('split', 'Error splitting: ' + err.message, 'error');
    } finally {
        setButtonLoading(btn, false);
        hideProgress('split');
    }
}

/* ==================== COMPRESS ==================== */
function initCompress() {
    const dropzone = document.getElementById('dropzone-compress');

    setupDropzone(dropzone, async (files) => {
        const file = files[0];
        clearResult('compress');

        try {
            const arrayBuf = await file.arrayBuffer();
            const pdfJs = await pdfjsLib.getDocument({ data: arrayBuf.slice(0) }).promise;

            state.compress = { file, pdfJs, quality: 'medium' };

            dropzone.classList.add('has-file');
            document.getElementById('options-compress').hidden = false;
            document.getElementById('actions-compress').hidden = false;

            const info = document.getElementById('compress-file-info');
            info.innerHTML = '<strong>' + file.name + '</strong> &mdash; ' + formatBytes(file.size) + ' &middot; ' + pdfJs.numPages + ' page' + (pdfJs.numPages !== 1 ? 's' : '');
        } catch (err) {
            showResult('compress', 'Error reading PDF: ' + err.message, 'error');
        }
    });

    // Quality buttons
    document.querySelectorAll('.quality-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.quality-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            state.compress.quality = btn.dataset.quality;
        });
    });

    document.getElementById('btn-compress').addEventListener('click', doCompress);
}

async function doCompress() {
    const { file, pdfJs, quality } = state.compress;
    if (!pdfJs) return;

    const btn = document.getElementById('btn-compress');
    setButtonLoading(btn, true);
    clearResult('compress');

    // Quality settings: { renderScale, jpegQuality }
    const settings = {
        low:    { scale: 2,   jpegQuality: 0.85 },
        medium: { scale: 1.5, jpegQuality: 0.65 },
        high:   { scale: 1,   jpegQuality: 0.45 }
    };
    const { scale, jpegQuality } = settings[quality];

    try {
        const newPdf = await PDFDocument.create();
        const totalPages = pdfJs.numPages;

        for (let i = 1; i <= totalPages; i++) {
            showProgress('compress', (i / totalPages) * 100);

            const page = await pdfJs.getPage(i);
            const origVp = page.getViewport({ scale: 1 });
            const renderVp = page.getViewport({ scale });

            // Render page to canvas
            const canvas = document.createElement('canvas');
            canvas.width = renderVp.width;
            canvas.height = renderVp.height;
            const ctx = canvas.getContext('2d');
            await page.render({ canvasContext: ctx, viewport: renderVp }).promise;

            // Convert to JPEG
            const jpegDataUrl = canvas.toDataURL('image/jpeg', jpegQuality);
            const base64 = jpegDataUrl.split(',')[1];
            const jpegBytes = Uint8Array.from(atob(base64), c => c.charCodeAt(0));

            // Embed in new PDF
            const jpgImage = await newPdf.embedJpg(jpegBytes);
            const newPage = newPdf.addPage([origVp.width, origVp.height]);
            newPage.drawImage(jpgImage, {
                x: 0, y: 0,
                width: origVp.width,
                height: origVp.height
            });

            // Free memory
            canvas.width = 1;
            canvas.height = 1;
        }

        const pdfBytes = await newPdf.save();
        const blob = new Blob([pdfBytes], { type: 'application/pdf' });
        const name = file.name.replace('.pdf', '') + '_compressed.pdf';
        downloadBlob(blob, name);

        const originalSize = file.size;
        const newSize = pdfBytes.length;
        const saved = Math.round((1 - newSize / originalSize) * 100);

        if (saved > 0) {
            showResult('compress',
                'Done! ' + formatBytes(originalSize) + ' → ' + formatBytes(newSize) + ' (' + saved + '% smaller)',
                'success');
        } else {
            showResult('compress',
                'Done! The file is already well-optimized. Output: ' + formatBytes(newSize) + ' (original: ' + formatBytes(originalSize) + ')',
                'success');
        }
    } catch (err) {
        showResult('compress', 'Error compressing: ' + err.message, 'error');
    } finally {
        setButtonLoading(btn, false);
        hideProgress('compress');
    }
}

/* ==================== EDIT ==================== */
function initEdit() {
    const dropzone = document.getElementById('dropzone-edit');

    setupDropzone(dropzone, async (files) => {
        const file = files[0];
        clearResult('edit');

        try {
            const arrayBuf = await file.arrayBuffer();
            const pdfJs = await pdfjsLib.getDocument({ data: arrayBuf.slice(0) }).promise;
            const pdfLib = await PDFDocument.load(arrayBuf);

            const pages = [];
            for (let i = 0; i < pdfJs.numPages; i++) {
                pages.push({ rotation: 0, deleted: false });
            }

            state.edit = { file, pdfJs, pdfLib, pages, totalPages: pdfJs.numPages };

            dropzone.classList.add('has-file');
            document.getElementById('actions-edit').hidden = false;

            await renderEditThumbnails();
        } catch (err) {
            showResult('edit', 'Error reading PDF: ' + err.message, 'error');
        }
    });

    document.getElementById('btn-edit').addEventListener('click', doEdit);
}

async function renderEditThumbnails() {
    const grid = document.getElementById('pages-edit');
    grid.innerHTML = '<div class="loading"><span class="spinner"></span>Loading pages...</div>';

    const { pdfJs, totalPages } = state.edit;
    grid.innerHTML = '';

    for (let i = 1; i <= totalPages; i++) {
        const idx = i - 1;
        const thumb = document.createElement('div');
        thumb.className = 'page-thumb';
        thumb.id = 'edit-page-' + i;

        const canvas = document.createElement('canvas');

        const label = document.createElement('span');
        label.className = 'page-num';
        label.textContent = i;

        const rotLabel = document.createElement('span');
        rotLabel.className = 'rotation-indicator';
        rotLabel.id = 'rot-label-' + i;

        const actionsDiv = document.createElement('div');
        actionsDiv.className = 'page-actions';

        const rotateBtn = document.createElement('button');
        rotateBtn.className = 'page-action-btn';
        rotateBtn.title = 'Rotate 90°';
        rotateBtn.innerHTML = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"/></svg>';
        rotateBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            rotateEditPage(i);
        });

        const deleteBtn = document.createElement('button');
        deleteBtn.className = 'page-action-btn delete';
        deleteBtn.title = 'Remove page';
        deleteBtn.innerHTML = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>';
        deleteBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            toggleDeleteEditPage(i);
        });

        actionsDiv.appendChild(rotateBtn);
        actionsDiv.appendChild(deleteBtn);

        thumb.appendChild(canvas);
        thumb.appendChild(label);
        thumb.appendChild(rotLabel);
        thumb.appendChild(actionsDiv);
        grid.appendChild(thumb);

        try {
            await renderThumbnail(pdfJs, i, canvas);
        } catch (e) {
            canvas.style.background = '#eee';
        }
    }
}

function rotateEditPage(pageNum) {
    const idx = pageNum - 1;
    state.edit.pages[idx].rotation = (state.edit.pages[idx].rotation + 90) % 360;
    const rot = state.edit.pages[idx].rotation;

    const thumb = document.getElementById('edit-page-' + pageNum);
    const canvas = thumb.querySelector('canvas');
    canvas.style.transform = 'rotate(' + rot + 'deg)';

    const rotLabel = document.getElementById('rot-label-' + pageNum);
    if (rot > 0) {
        rotLabel.textContent = rot + '°';
        rotLabel.classList.add('visible');
    } else {
        rotLabel.classList.remove('visible');
    }
}

function toggleDeleteEditPage(pageNum) {
    const idx = pageNum - 1;
    state.edit.pages[idx].deleted = !state.edit.pages[idx].deleted;

    const thumb = document.getElementById('edit-page-' + pageNum);
    thumb.classList.toggle('deleted', state.edit.pages[idx].deleted);
}

async function doEdit() {
    const { file, pages, totalPages } = state.edit;
    const hasChanges = pages.some(p => p.rotation !== 0 || p.deleted);

    if (!hasChanges) {
        showResult('edit', 'No changes made. Rotate or remove pages first.', 'error');
        return;
    }

    // Check if all pages are deleted
    if (pages.every(p => p.deleted)) {
        showResult('edit', 'Cannot remove all pages. Keep at least one.', 'error');
        return;
    }

    const btn = document.getElementById('btn-edit');
    setButtonLoading(btn, true);
    clearResult('edit');

    try {
        const arrayBuf = await file.arrayBuffer();
        const srcPdf = await PDFDocument.load(arrayBuf);
        const newPdf = await PDFDocument.create();

        let kept = 0;
        for (let i = 0; i < totalPages; i++) {
            if (pages[i].deleted) continue;
            showProgress('edit', ((i + 1) / totalPages) * 100);

            const [page] = await newPdf.copyPages(srcPdf, [i]);

            if (pages[i].rotation !== 0) {
                const currentRotation = page.getRotation().angle;
                page.setRotation(degrees(currentRotation + pages[i].rotation));
            }

            newPdf.addPage(page);
            kept++;
        }

        const pdfBytes = await newPdf.save();
        const blob = new Blob([pdfBytes], { type: 'application/pdf' });
        const name = file.name.replace('.pdf', '') + '_edited.pdf';
        downloadBlob(blob, name);

        const removed = totalPages - kept;
        const rotated = pages.filter(p => !p.deleted && p.rotation !== 0).length;
        let msg = 'Done! ';
        const parts = [];
        if (removed > 0) parts.push(removed + ' page' + (removed !== 1 ? 's' : '') + ' removed');
        if (rotated > 0) parts.push(rotated + ' page' + (rotated !== 1 ? 's' : '') + ' rotated');
        msg += parts.join(', ') + '. Saved as ' + name + ' (' + formatBytes(pdfBytes.length) + ')';

        showResult('edit', msg, 'success');
    } catch (err) {
        showResult('edit', 'Error editing: ' + err.message, 'error');
    } finally {
        setButtonLoading(btn, false);
        hideProgress('edit');
    }
}

/* ==================== INIT ==================== */
document.addEventListener('DOMContentLoaded', () => {
    initTabs();
    initMerge();
    initSplit();
    initCompress();
    initEdit();
});
