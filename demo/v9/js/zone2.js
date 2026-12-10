// 第二區｜標題工廠（照流程圖 A03 的六個步驟）
// STEP 1 開始 → 2 選圖 → 3 風格與情緒 → 4 等待生成 → 5 預覽、修改或發布 → 6 發布成功
import { getVisitor, applyMode, useGeneration, generationsLeft, publishWork, logGeneration } from './store.js';
import { generateNews, moderateImage, moderateText } from './ai.js';
import { openCropper } from './cropper.js';
import { checkText, BLOCK_MESSAGE } from './moderation.js';

// 小提示框（審查沒過時用）
function warn(el, msg) {
  el.innerHTML = msg ? `<p class="mod-warn" role="alert">${esc(msg)}</p>` : '';
}

const app = document.getElementById('app');
const stepper = document.getElementById('stepper');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

let OPT;           // data/zone2-options.json
const state = {    // 這一輪製作中的資料
  scene: null, image: null, imageType: null,
  style: null, emotion: null,
  result: null, attempt: 0
};

async function init() {
  applyMode();
  const v = getVisitor();
  document.getElementById('vid').textContent = v.id;
  OPT = await (await fetch('data/zone2-options.json')).json();
  v.zone2.work ? renderDone(v.zone2.work) : renderIntro();
}

function setStep(n) {   // n = 0（開始頁，不顯示進度）～ 5
  stepper.hidden = n === 0;
  [...stepper.children].forEach((li, i) => {
    li.classList.toggle('on', i + 1 === n);
    li.classList.toggle('done', i + 1 < n);
  });
  window.scrollTo(0, 0);
}

/* 圖片區塊
   圖庫：3D 插畫完整放在報紙線框裡
   上傳的照片：方框照片，假資料先用濾鏡示意「轉成童話風格」 */
const imgOf = id => `images/stories/${id}.webp`;
function artHTML({ scene, image, imageType }, { converted = false, ai = false } = {}) {
  if (imageType === 'upload' && image) {
    return `<div class="art art--photo ${converted && !ai ? 'is-converted' : ''}">
      <img src="${image}" alt="觀眾上傳的照片">
      ${converted ? `<span class="art__badge">${ai ? 'AI 童話風格轉換' : 'AI 童話風格轉換（示意）'}</span>` : ''}</div>`;
  }
  return `<div class="art art--pop"><img src="${imgOf(scene?.id)}" alt="${esc(scene?.story)}插畫" draggable="false"></div>`;
}

/* ---------- STEP 1：開始製作新聞 ---------- */
function renderIntro() {
  setStep(0);
  app.innerHTML = `
    <section class="view intro">
      <span class="tag">第二區</span>
      <h2 class="intro__title">標題工廠</h2>
      <p class="intro__lead">同一張圖片，換個風格和情緒，就是另一則新聞。</p>
      <p>這一次，換你當新聞台的記者。選一張圖、決定標題要多聳動，看看 AI 會幫你寫出什麼樣的新聞。</p>
      <ul class="intro__rules">
        <li>每位查核員最多生成 ${OPT.maxGenerations} 次</li>
        <li>所有作品都會標示「AI 模擬新聞｜非真實報導」</li>
        <li>發布後會出現在王國新聞牆，其他人可以按讚</li>
      </ul>
      <button class="btn" id="start">開始製作新聞 →</button>
    </section>`;
  document.getElementById('start').onclick = renderPick;
}

/* ---------- STEP 2：選擇圖片 ---------- */
function renderPick() {
  setStep(1);
  const isFamily = getVisitor().mode === 'family';
  app.innerHTML = `
    <section class="view">
      <h2 class="step-title">選一張新聞圖片</h2>
      <p class="note">從展覽圖庫挑選，或上傳自己的照片。</p>

      <h3 class="block-title">展覽圖庫</h3>
      <div class="gallery" role="radiogroup" aria-label="展覽圖庫">
        ${OPT.gallery.map((g, i) => `
          <button type="button" class="gallery__item" role="radio" data-id="${g.id}"
                  aria-checked="${state.imageType === 'gallery' && state.scene?.id === g.id}" aria-label="${esc(g.story)}：${esc(g.keywords)}">
            <span class="gallery__pop"><img src="${imgOf(g.id)}" alt="" loading="lazy" draggable="false"></span>
            <b>${esc(g.story)}</b>
          </button>`).join('')}
      </div>

      <h3 class="block-title">上傳自己的照片</h3>
      ${isFamily ? `<p class="note upload-off">親子模式只使用展覽圖庫，不開放上傳照片。</p>` : `
      <div class="upload">
        <label class="consent"><input type="checkbox" id="consent" ${state.imageType === 'upload' ? 'checked' : ''}>
          我同意照片用於 AI 生成與展場新聞牆，展期結束後刪除。</label>
        <label class="upload__btn ${state.imageType === 'upload' ? '' : 'is-disabled'}" id="uploadBtn">
          <input type="file" id="file" accept="image/*" ${state.imageType === 'upload' ? '' : 'disabled'}>
          ${state.imageType === 'upload' ? '換一張照片' : '從相簿選擇照片'}
        </label>
        <div id="uploadPreview">${state.imageType === 'upload' ? artHTML(state) : ''}</div>
      </div>`}

      <div class="actions actions--row">
        <button class="btn btn--ghost" id="back">← 上一步</button>
        <button class="btn" id="next" ${state.imageType ? '' : 'disabled'}>下一步 →</button>
      </div>
    </section>`;

  const next = document.getElementById('next');
  app.querySelectorAll('.gallery__item').forEach(b => b.onclick = () => {
    Object.assign(state, { scene: OPT.gallery.find(g => g.id === b.dataset.id), image: null, imageType: 'gallery' });
    app.querySelectorAll('.gallery__item').forEach(x => x.setAttribute('aria-checked', x === b));
    const up = document.getElementById('uploadPreview'); if (up) up.innerHTML = '';
    next.disabled = false;
  });

  const consent = document.getElementById('consent');
  if (consent) {
    const file = document.getElementById('file'), btn = document.getElementById('uploadBtn');
    consent.onchange = () => { file.disabled = !consent.checked; btn.classList.toggle('is-disabled', !consent.checked); };
    file.onchange = async () => {
      const f = file.files[0]; file.value = ''; if (!f) return;
      const preview = document.getElementById('uploadPreview');
      let image;
      try { image = await openCropper(f); } catch { warn(preview, '讀不到這張圖片，換一張試試看。'); return; }
      if (!image) return;                       // 按了取消
      preview.innerHTML = `<div class="art art--photo is-checking"><img src="${image}" alt=""><span class="art__badge">總編輯檢查照片中…</span></div>`;
      next.disabled = true;
      const mod = await moderateImage(image);
      if (!mod.ok) {
        warn(preview, `${mod.reason || '這張照片不適合在展場出現'}，換一張照片吧！`);
        if (state.imageType === 'upload') Object.assign(state, { image: null, imageType: null });
        return;
      }
      Object.assign(state, { scene: null, image, imageType: 'upload' });
      app.querySelectorAll('.gallery__item').forEach(x => x.setAttribute('aria-checked', 'false'));
      preview.innerHTML = artHTML(state);
      btn.lastChild.textContent = ' 換一張照片';
      next.disabled = false;
    };
  }
  document.getElementById('back').onclick = renderIntro;
  next.onclick = renderStyle;
}

// 把照片縮到 720px 寬以內，省流量也省 AI 費用
function shrink(file, max = 720) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const c = Object.assign(document.createElement('canvas'), { width: Math.round(img.width * k), height: Math.round(img.height * k) });
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(img.src);
      resolve(c.toDataURL('image/jpeg', 0.82));
    };
    img.onerror = reject;
    img.src = URL.createObjectURL(file);
  });
}

/* ---------- STEP 3：設定風格與情緒 ---------- */
function chipsHTML(kind, items, current) {
  const isCustom = current?.custom;
  return `
    <div class="chips" role="radiogroup" aria-label="${kind === 'style' ? '標題風格' : '情緒'}">
      ${items.map(it => `<button type="button" class="chip-opt" role="radio" data-kind="${kind}" data-id="${it.id}"
          aria-checked="${current?.id === it.id}"><b>${esc(it.label)}</b><small>${esc(it.desc)}</small></button>`).join('')}
      <button type="button" class="chip-opt chip-opt--custom" role="radio" data-kind="${kind}" data-id="custom"
          aria-checked="${!!isCustom}"><b>其他／自訂</b><small>自己輸入</small></button>
    </div>
    <input class="custom-input" id="${kind}Custom" maxlength="12" placeholder="${kind === 'style' ? '例如：內幕爆料' : '例如：感動'}"
           value="${isCustom ? esc(current.label) : ''}" ${isCustom ? '' : 'hidden'}>`;
}

function renderStyle() {
  setStep(2);
  app.innerHTML = `
    <section class="view">
      <h2 class="step-title">這則新聞要怎麼寫？</h2>
      <div class="chosen">${artHTML(state)}</div>
      <h3 class="block-title">① 標題風格</h3>
      ${chipsHTML('style', OPT.styles, state.style)}
      <h3 class="block-title">② 情緒形容詞</h3>
      ${chipsHTML('emotion', OPT.emotions, state.emotion)}
      <div class="actions actions--row">
        <button class="btn btn--ghost" id="back">← 上一步</button>
        <button class="btn" id="next">生成新聞 →</button>
      </div>
      <div id="styleWarn"></div>
      <p class="note gen-left">剩餘生成次數：${generationsLeft(OPT.maxGenerations)} / ${OPT.maxGenerations}</p>
    </section>`;

  const next = document.getElementById('next');
  const read = kind => {
    const sel = app.querySelector(`.chip-opt[data-kind="${kind}"][aria-checked="true"]`);
    if (!sel) return null;
    if (sel.dataset.id !== 'custom') return OPT[kind === 'style' ? 'styles' : 'emotions'].find(x => x.id === sel.dataset.id);
    const t = document.getElementById(`${kind}Custom`).value.trim();
    return t ? { id: 'custom', label: t, custom: true } : null;
  };
  const sync = () => {
    state.style = read('style'); state.emotion = read('emotion');
    next.disabled = !(state.style && state.emotion) || generationsLeft(OPT.maxGenerations) === 0;
  };
  app.querySelectorAll('.chip-opt').forEach(b => b.onclick = () => {
    app.querySelectorAll(`.chip-opt[data-kind="${b.dataset.kind}"]`).forEach(x => x.setAttribute('aria-checked', x === b));
    const input = document.getElementById(`${b.dataset.kind}Custom`);
    input.hidden = b.dataset.id !== 'custom';
    if (!input.hidden) input.focus();
    sync();
  });
  app.querySelectorAll('.custom-input').forEach(i => i.oninput = sync);
  sync();
  document.getElementById('back').onclick = renderPick;
  next.onclick = () => {
    const c = checkText(state.style?.custom ? state.style.label : '', state.emotion?.custom ? state.emotion.label : '');
    if (!c.ok) { warn(document.getElementById('styleWarn'), BLOCK_MESSAGE); return; }
    runGenerate();
  };
}

/* ---------- STEP 4：等待生成 ---------- */
async function runGenerate() {
  if (useGeneration(OPT.maxGenerations) < 0) { renderPreview(); return; }
  setStep(3);
  const lines = ['記者正在趕稿…', '下標題中…', '把圖片畫成童話風…', '總編輯審稿中…'];
  app.innerHTML = `
    <section class="view generating">
      <div class="press" aria-hidden="true"><span></span><span></span><span></span></div>
      <h2 class="step-title" id="genLine">${lines[0]}</h2>
      <p class="note">AI 正在依照「${esc(state.style.label)}」和「${esc(state.emotion.label)}」寫你的新聞</p>
    </section>`;
  let k = 0;
  const t = setInterval(() => { if (k >= lines.length - 1) return; k++; const el = document.getElementById('genLine'); if (el) el.textContent = lines[k]; }, 3200);
  try {
    state.result = await generateNews({ ...state });
    state.attempt += 1;
    const r = state.result;
    logGeneration({
      sceneId: state.scene?.id ?? null, imageType: state.imageType, style: state.style.label, emotion: state.emotion.label,
      title: r.title, copy: r.copy, aiText: !!r.aiText, aiImage: !!r.aiImage,
      textModel: r.model ?? null, imageModel: r.imageModel ?? null, attempt: state.attempt
    });
  } finally { clearInterval(t); }
  renderPreview();
}

/* ---------- STEP 5：預覽、修改或送出發布 ---------- */
function cardHTML(r, editing = false) {
  return `
    <article class="news-card">
      ${artHTML({ ...state, image: r.image ?? state.image }, { converted: true, ai: !!r.aiImage })}
      <div class="news-card__body">
        <span class="ai-label">AI 模擬新聞｜非真實報導</span>
        ${editing
          ? `<label class="field"><span>標題</span><input id="editTitle" maxlength="40" value="${esc(r.title)}"></label>
             <label class="field"><span>內文</span><textarea id="editCopy" rows="5" maxlength="160">${esc(r.copy)}</textarea></label>`
          : `<h2 class="news-card__title">${esc(r.title)}</h2><p class="news-card__copy">${esc(r.copy)}</p>`}
        <div class="news-card__meta">${esc(state.style?.label ?? r.style)}・${esc(state.emotion?.label ?? r.emotion)}</div>
      </div>
    </article>`;
}

function renderPreview(editing = false) {
  if (!state.result) { renderStyle(); return; }
  setStep(4);
  const left = generationsLeft(OPT.maxGenerations);
  app.innerHTML = `
    <section class="view">
      <h2 class="step-title">${editing ? '修改你的新聞' : '你的新聞完成了'}</h2>
      ${cardHTML(state.result, editing)}
      <div class="preview-tools">
        ${editing
          ? `<button class="btn btn--ghost" id="saveEdit">完成修改</button>`
          : `<button class="btn btn--ghost" id="edit">修改文字</button>
             <button class="btn btn--ghost" id="regen" ${left ? '' : 'disabled'}>重新生成（剩 ${left} 次）</button>
             <button class="btn btn--ghost" id="back">返回調整風格</button>`}
      </div>
      <div id="pubWarn"></div>
      ${editing ? '' : `<button class="btn btn--publish" id="publish">送出發布</button>
      <p class="note">發布後會出現在王國新聞牆，所有人都看得到。</p>`}
    </section>`;

  if (editing) {
    // 有改文字才需要審稿：改完按「完成修改」時審，發布時就不用再等
    document.getElementById('saveEdit').onclick = async e => {
      const btn = e.target, box = document.getElementById('pubWarn');
      const title = document.getElementById('editTitle').value.trim() || state.result.title;
      const copy = document.getElementById('editCopy').value.trim() || state.result.copy;
      if (title === state.result.title && copy === state.result.copy) { renderPreview(); return; }
      if (!checkText(title, copy).ok) { warn(box, BLOCK_MESSAGE); return; }
      btn.disabled = true; btn.textContent = '總編輯審稿中…';
      const mod = await moderateText(`標題：${title}\n內文：${copy}`);
      if (!mod.ok) {
        warn(box, `${mod.reason || '內容不適合在展場出現'}，再調整一下吧！`);
        btn.disabled = false; btn.textContent = '完成修改';
        return;
      }
      Object.assign(state.result, { title, copy, edited: true });
      renderPreview();
    };
    return;
  }
  document.getElementById('edit').onclick = () => renderPreview(true);
  document.getElementById('regen').onclick = runGenerate;
  document.getElementById('back').onclick = renderStyle;
  document.getElementById('publish').onclick = async e => {
    const btn = e.target, box = document.getElementById('pubWarn');
    // AI 寫的文字直接發布；觀眾改過的文字已在「完成修改」時審過。這裡只再過一次黑名單（瞬間完成）
    const { title, copy } = state.result;
    if (!checkText(title, copy).ok) { warn(box, BLOCK_MESSAGE); return; }
    btn.disabled = true; btn.textContent = '發布中…';
    const work = await publishWork({
      story: state.scene?.story ?? '觀眾照片', imageType: state.imageType, image: state.result.image ?? state.image,
      sceneId: state.scene?.id ?? null, style: state.style.label, emotion: state.emotion.label,
      title: state.result.title, copy: state.result.copy,
      aiText: !!state.result.aiText, aiImage: !!state.result.aiImage
    });
    renderDone(work, true);
  };
}

/* ---------- STEP 6：發布成功 ---------- */
function renderDone(work, fresh = false) {
  setStep(5);
  Object.assign(state, {
    scene: OPT.gallery.find(g => g.id === work.sceneId) ?? null,
    image: work.image, imageType: work.imageType, result: work, style: null, emotion: null
  });
  app.innerHTML = `
    <section class="view">
      <div class="done-head">
        <span class="done-stamp ${fresh ? 'is-fresh' : ''}">發布成功</span>
        <p>你的新聞已送到王國新聞牆，工作人員確認後就會出現在大螢幕上。</p>
      </div>
      ${cardHTML(work)}
      <div class="actions">
        <a class="btn" href="zone3.html">前往第三區｜查核實驗室 →</a>
        <a class="btn btn--ghost" href="zone1.html">回到第一區</a>
      </div>
    </section>`;
}

init().catch(err => {
  console.error(err);
  app.innerHTML = `<p class="note" style="margin-top:24px">資料載入失敗。如果你是直接雙擊打開檔案，請改用本機伺服器開啟（見 README）。</p>`;
});
