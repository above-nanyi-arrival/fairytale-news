// 第二區上傳照片的裁切器：固定 2:1（跟大螢幕新聞牆的大卡一樣），可以拖曳、雙指縮放、拉桿縮放。
// openCropper(file) → Promise<dataURL | null>（按取消回傳 null）
const RATIO = 2;            // 寬：高 = 2：1
const OUT_W = 1200;         // 輸出尺寸 1200×600
const MAX_ZOOM = 5;         // 最多放大到「剛好填滿」的 5 倍

export function openCropper(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('讀不到這張圖片')); };
    img.onload = () => build(img, url, resolve);
    img.src = url;
  });
}

function build(img, url, resolve) {
  const wrap = document.createElement('div');
  wrap.className = 'crop';
  wrap.setAttribute('role', 'dialog');
  wrap.setAttribute('aria-modal', 'true');
  wrap.setAttribute('aria-label', '裁切照片');
  wrap.innerHTML = `
    <div class="crop__panel">
      <h2 class="crop__title">框出你要做成新聞的畫面</h2>
      <p class="crop__hint">拖曳移動・兩指縮放（或拉下面的拉桿），一小角也能變成頭條！</p>
      <div class="crop__frame" id="cropFrame">
        <img class="crop__img" src="${url}" alt="" draggable="false">
        <div class="crop__grid" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
      </div>
      <label class="crop__zoom"><span>縮小</span><input type="range" id="cropZoom" min="1" max="${MAX_ZOOM}" step="0.01" value="1" aria-label="縮放"><span>放大</span></label>
      <div class="crop__actions">
        <button type="button" class="btn btn--ghost" id="cropCancel">取消</button>
        <button type="button" class="btn" id="cropOk">用這個畫面</button>
      </div>
    </div>`;
  document.body.appendChild(wrap);
  document.body.style.overflow = 'hidden';

  const frame = wrap.querySelector('#cropFrame');
  const pic = wrap.querySelector('.crop__img');
  const zoom = wrap.querySelector('#cropZoom');
  const iw = img.naturalWidth, ih = img.naturalHeight;
  let W, H, base, z = 1, tx = 0, ty = 0;   // base：剛好填滿框的縮放；z：使用者放大倍數；tx/ty：圖片左上角相對框的位置

  const s = () => base * z;
  function clamp() {
    tx = Math.min(0, Math.max(W - iw * s(), tx));
    ty = Math.min(0, Math.max(H - ih * s(), ty));
  }
  function paint() {
    clamp();
    pic.style.width = `${iw * s()}px`;
    pic.style.height = `${ih * s()}px`;
    pic.style.transform = `translate(${tx}px, ${ty}px)`;
    zoom.value = z;
  }
  function measure(first) {
    const old = W;
    W = frame.clientWidth; H = W / RATIO;
    frame.style.height = `${H}px`;
    base = Math.max(W / iw, H / ih);
    if (first) { tx = (W - iw * base) / 2; ty = (H - ih * base) / 2; }
    else if (old) { tx *= W / old; ty *= W / old; }
    paint();
  }
  // 以框內某一點為中心縮放
  function zoomTo(nz, cx = W / 2, cy = H / 2) {
    nz = Math.min(MAX_ZOOM, Math.max(1, nz));
    const k = nz / z;
    tx = cx - (cx - tx) * k;
    ty = cy - (cy - ty) * k;
    z = nz;
    paint();
  }

  // 拖曳＋雙指縮放（pointer events，手機和滑鼠都可以）
  const pts = new Map();
  let pinch = null;
  frame.addEventListener('pointerdown', e => {
    frame.setPointerCapture(e.pointerId);
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.size === 2) {
      const [a, b] = [...pts.values()];
      pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), z };
    }
  });
  frame.addEventListener('pointermove', e => {
    const p = pts.get(e.pointerId);
    if (!p) return;
    const nx = e.clientX, ny = e.clientY;
    if (pts.size === 1) { tx += nx - p.x; ty += ny - p.y; paint(); }
    pts.set(e.pointerId, { x: nx, y: ny });
    if (pts.size === 2 && pinch) {
      const [a, b] = [...pts.values()];
      const r = frame.getBoundingClientRect();
      zoomTo(pinch.z * Math.hypot(a.x - b.x, a.y - b.y) / pinch.d, (a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top);
    }
  });
  const up = e => { pts.delete(e.pointerId); if (pts.size < 2) pinch = null; };
  frame.addEventListener('pointerup', up);
  frame.addEventListener('pointercancel', up);
  frame.addEventListener('wheel', e => {
    e.preventDefault();
    const r = frame.getBoundingClientRect();
    zoomTo(z * (e.deltaY < 0 ? 1.08 : 1 / 1.08), e.clientX - r.left, e.clientY - r.top);
  }, { passive: false });
  zoom.oninput = () => zoomTo(Number(zoom.value));
  const onResize = () => measure(false);
  window.addEventListener('resize', onResize);

  function close(result) {
    window.removeEventListener('resize', onResize);
    document.body.style.overflow = '';
    wrap.remove();
    URL.revokeObjectURL(url);
    resolve(result);
  }
  wrap.querySelector('#cropCancel').onclick = () => close(null);
  wrap.querySelector('#cropOk').onclick = () => {
    const sw = W / s(), sh = H / s(), sx = -tx / s(), sy = -ty / s();
    const outW = Math.round(Math.min(OUT_W, sw * 2)), outH = Math.round(outW / RATIO);   // 原圖很小時不硬放大太多
    const c = Object.assign(document.createElement('canvas'), { width: outW, height: outH });
    const g = c.getContext('2d');
    g.imageSmoothingQuality = 'high';
    g.drawImage(img, sx, sy, sw, sh, 0, 0, outW, outH);
    close(c.toDataURL('image/jpeg', 0.85));
  };

  requestAnimationFrame(() => measure(true));
}
