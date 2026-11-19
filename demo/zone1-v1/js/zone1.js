// 第一區｜童話新聞牆（左右滑版）
// 路由：#list        新聞選單（STEP 2）
//       #<newsId>    左右滑判斷 → 下滑看報導、延伸新聞與全場比例（STEP 3–4）
import { getVisitor, applyMode, recordChoice, getStats, CHOICES } from './store.js';
import { attachSwipe } from './swipe.js';

const app = document.getElementById('app');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = n => String(n).padStart(2, '0');
const DIR_TO_CHOICE = { left: 'skip', right: 'share' };

let NEWS = [];

async function init() {
  applyMode();
  document.getElementById('vid').textContent = getVisitor().id;
  NEWS = (await (await fetch('data/zone1-news.json')).json()).news;
  window.addEventListener('hashchange', route);
  route();
}

function route() {
  const id = location.hash.slice(1);
  const news = NEWS.find(n => n.id === id);
  news ? renderNews(news) : renderList();
  window.scrollTo(0, 0);
}

/* ---------- STEP 2：新聞選單 ---------- */
function renderList() {
  const choices = getVisitor().zone1.choices;
  const done = Object.keys(choices).length;
  app.innerHTML = `
    <section class="view">
      <div class="list-intro">
        <h2>今天的童話，你會轉傳哪一則？</h2>
        <span class="progress"><b>${done}</b> / ${NEWS.length}</span>
      </div>
      <p class="note">挑一則新聞，左滑不轉傳、右滑轉傳。順序和篇數不限。</p>
      <ul class="news-list">
        ${NEWS.map(n => {
          const c = choices[n.id]?.choice;
          return `<li class="news-item"><a href="#${n.id}">
            <div class="news-item__no"><small>TOP</small><span>${pad(n.no)}</span></div>
            <div>
              <span class="tag">${esc(n.desk)}</span>
              <div class="news-item__head">${esc(n.headline)}</div>
              <div class="news-item__meta">${esc(n.story)}${c ? ` <span class="chip chip--${c}">${CHOICES[c].label}</span>` : ''}</div>
            </div></a></li>`;
        }).join('')}
      </ul>
      <div class="actions">
        <a class="btn btn--ghost" href="zone2.html">前往第二區｜標題工廠 →</a>
      </div>
    </section>`;
}

/* ---------- STEP 3：左右滑判斷 ---------- */
function headlineHTML(n) {
  const h = esc(n.headline), e = esc(n.emphasis);
  return e && h.includes(e) ? h.replace(e, `<em>${e}</em>`) : h;
}

function cardHTML(n) {
  return `
    <div class="illus" role="img" aria-label="${esc(n.story)}插畫">
      <span class="illus__label">${esc(n.story)}</span>
      <span class="illus__hint">插畫待美術提供</span>
    </div>
    <span class="tag">${esc(n.desk)}</span>
    <h2 class="headline">${headlineHTML(n)}</h2>
    <span class="lead">${esc(n.lead)}</span>
    <p class="note card__fiction">童話改編｜情境為虛構</p>`;
}

function renderNews(n) {
  const mine = getVisitor().zone1.choices[n.id];
  if (mine) { renderAfter(n, mine.choice, false); return; }

  const firstTime = !Object.keys(getVisitor().zone1.choices).length;
  app.innerHTML = `
    <section class="view swipe-view">
      <a class="back" href="#list">← 新聞選單</a>
      <div class="swipe-stage">
        <article class="card ${firstTime ? 'card--nudge' : ''}" id="card" tabindex="0"
                 aria-label="新聞卡片。左滑不轉傳，右滑轉傳，也可以用下方按鈕或左右方向鍵。">
          ${cardHTML(n)}
          <span class="card__stamp card__stamp--skip" aria-hidden="true">不轉傳</span>
          <span class="card__stamp card__stamp--share" aria-hidden="true">轉傳</span>
        </article>
      </div>
      <p class="swipe-q">你會轉傳這則新聞嗎？</p>
      <div class="swipe-btns">
        <button type="button" class="swipe-btn swipe-btn--skip" data-dir="left">← 不轉傳</button>
        <button type="button" class="swipe-btn swipe-btn--share" data-dir="right">轉傳 →</button>
      </div>
    </section>`;

  const card = document.getElementById('card');
  const stampSkip = card.querySelector('.card__stamp--skip');
  const stampShare = card.querySelector('.card__stamp--share');
  const shownAt = performance.now();

  const swipe = attachSwipe(card, {
    onMove: p => {   // p：-1（全左）到 1（全右）
      stampShare.style.opacity = Math.max(0, p);
      stampSkip.style.opacity = Math.max(0, -p);
      card.classList.remove('card--nudge');
    },
    onDecide: async (dir, meta) => {
      const choice = DIR_TO_CHOICE[dir];
      await recordChoice(n.id, choice, { ...meta, dwellMs: Math.round(performance.now() - shownAt) });
      renderAfter(n, choice, true);
    }
  });
  app.querySelectorAll('.swipe-btn').forEach(b => b.addEventListener('click', () => swipe.fling(b.dataset.dir, 'button')));
}

/* ---------- STEP 3 後半：下滑看報導、延伸新聞與全場比例 ---------- */
function bodyHTML(n) {
  let i = 0;
  return n.body.map(p => {
    let html = esc(p);
    for (const w of n.highlights || []) {
      const ew = esc(w);
      if (html.includes(ew)) html = html.replace(ew, `<mark class="hl" style="animation-delay:${0.3 + 0.3 * i++}s">${ew}</mark>`);
    }
    return `<p>${html}</p>`;
  }).join('');
}

async function renderAfter(n, choice, justDecided) {
  const rc = n.realCase, ex = n.extended;
  app.innerHTML = `
    <article class="view">
      <a class="back" href="#list">← 新聞選單</a>
      <div class="decided ${justDecided ? 'decided--fresh' : ''}">
        <span class="decided__stamp decided__stamp--${choice}">${CHOICES[choice].label}</span>
        <span class="tag">${esc(n.desk)}</span>
        <h2 class="headline headline--sm">${headlineHTML(n)}</h2>
        <span class="lead">${esc(n.lead)}</span>
      </div>
      <p class="scroll-cue" aria-hidden="true">往下滑，看完整報導 ↓</p>

      <div class="byline">${esc(n.byline)}</div>
      <div class="ticker ticker--red"><span>WHO DO YOU BELIEVE? 誰說的才是真的？　WHO DO YOU BELIEVE? 誰說的才是真的？</span></div>
      <div class="body">${bodyHTML(n)}</div>
      ${n.quote ? `<blockquote class="pull">「${esc(n.quote)}」</blockquote>` : ''}

      <div class="verdict"><span class="tag tag--yellow">${esc(n.verdict)}</span></div>
      <section class="original">
        <h3>原典怎麼說？</h3>
        <p>${esc(n.original)}</p>
      </section>
      <div class="analysis">
        ${n.analysis.map((a, i) => `<div class="analysis__card"><b>${pad(i + 1)}</b><h4>${esc(a.title)}</h4><p>${esc(a.text)}</p></div>`).join('')}
      </div>
      ${n.takeaway ? `<p class="takeaway">${esc(n.takeaway)}</p>` : ''}

      <hr class="section-rule">
      <h3 class="block-title">現實中也發生過</h3>
      <div class="case">
        <h4>${esc(rc.title)}</h4>
        ${rc.summary ? `<p>${esc(rc.summary)}</p>` : ''}
        ${rc.url ? `<a href="${esc(rc.url)}" target="_blank" rel="noopener">查核報告：${esc(rc.source)} ↗</a>` : ''}
      </div>

      <hr class="section-rule">
      <section class="stats">
        <h3 class="block-title">全場觀眾會轉傳嗎？</h3>
        <div id="split"><p class="note">讀取中…</p></div>
      </section>

      <hr class="section-rule">
      <h3 class="block-title">延伸閱讀｜聳動，但屬實</h3>
      <div class="case">
        <h4>${esc(ex.title)}</h4>
        ${ex.summary ? `<p>${esc(ex.summary)}</p>` : ''}
        ${ex.date || ex.source ? `<p class="note">${esc(ex.date)}　${esc(ex.source)}</p>` : ''}
        ${ex.url ? `<a href="${esc(ex.url)}" target="_blank" rel="noopener">閱讀原文 ↗</a>` : ''}
      </div>
      <p class="note">聳動的標題不一定是假的，還是要回到來源確認。</p>

      <div class="actions">
        <a class="btn" href="#list">返回新聞選單</a>
        <a class="btn btn--ghost" href="zone2.html">前往第二區｜標題工廠 →</a>
      </div>
    </article>`;

  const s = await getStats(n.id);
  const total = s.share + s.skip || 1;
  const pShare = Math.round(s.share / total * 100);
  document.getElementById('split').innerHTML = `
    <div class="split">
      <div class="split__part split__part--skip ${choice === 'skip' ? 'is-mine' : ''}" data-w="${100 - pShare}">
        <span>不轉傳 ${100 - pShare}%</span></div>
      <div class="split__part split__part--share ${choice === 'share' ? 'is-mine' : ''}" data-w="${pShare}">
        <span>轉傳 ${pShare}%</span></div>
    </div>
    <p class="note">共 ${total} 位查核員作答，你選了「${CHOICES[choice].label}」</p>`;
  requestAnimationFrame(() => requestAnimationFrame(() =>
    document.querySelectorAll('.split__part').forEach(p => p.style.flexGrow = p.dataset.w)));
}

init().catch(err => {
  console.error(err);
  app.innerHTML = `<p class="note" style="margin-top:24px">新聞資料載入失敗。如果你是直接雙擊打開檔案，請改用本機伺服器開啟（見 README）。</p>`;
});
