// 第一區｜童話新聞牆
// 路由：#list        故事牆：上下滑換下一則（沒興趣）、左滑不轉傳、右滑轉傳（STEP 2–3）
//       #<newsId>    判斷後點「看完整報導」→ 報導、原典、延伸新聞與全場比例（STEP 4）
import { getVisitor, applyMode, recordChoice, recordView, recordPass, getStats, CHOICES } from './store.js';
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
  document.body.classList.toggle('immersive', !news);   // 故事牆滿版，隱藏報頭
  if (news) { recordView(news.id); renderNews(news); window.scrollTo(0, 0); }
  else renderFeed();
}

// 記住上次看到第幾則，從新聞返回時回到同一則（存不了也沒關係）
const SS = {
  get() { try { return sessionStorage.getItem('fk_feed_at'); } catch { return null; } },
  set(v) { try { sessionStorage.setItem('fk_feed_at', v); } catch { /* ignore */ } }
};

/* ---------- STEP 2–3：故事牆（報紙頭版）＋直接左右滑判斷 ---------- */
const VIEW_AFTER = 1200;   // 一則停留超過 1.2 秒才算「瀏覽」（排行榜的瀏覽人數）

function storyCardHTML(n, choice) {
  return `
    <div class="story__card ${choice ? 'is-decided' : ''}" tabindex="${choice ? -1 : 0}"
         aria-label="${esc(n.headline)}。${choice ? `你已選擇${CHOICES[choice].label}` : '左滑不轉傳，右滑轉傳，沒興趣就往上滑'}">
      <div class="story__top">
        <span class="story__no"><small>TOP</small>${pad(n.no)}</span>
        <span class="tag">${esc(n.desk)}</span>
      </div>
      <div class="story__art">
        <div class="story__pop">
          <img src="${n.image}" alt="" draggable="false" loading="${n.no <= 2 ? 'eager' : 'lazy'}">
          <span class="stamp">${esc(n.desk.split('／')[0])}<br>獨家直擊</span>
          <span class="card__stamp card__stamp--skip" style="opacity:${choice === 'skip' ? 1 : 0}" aria-hidden="true">不轉傳</span>
        <span class="card__stamp card__stamp--share" style="opacity:${choice === 'share' ? 1 : 0}" aria-hidden="true">轉傳</span>
        </div>
      </div>
      <h2 class="story__head">${headlineHTML(n)}</h2>
      <span class="lead">${esc(n.lead)}</span>
    </div>`;
}

function footUndecidedHTML(n) {
  return `
    <span class="story__name">${esc(n.story)}<small>${esc(n.en)}</small></span>
    <div class="story__btns">
      <button type="button" class="mini-btn mini-btn--skip" data-dir="left">← 不轉傳</button>
      <button type="button" class="mini-btn mini-btn--share" data-dir="right">轉傳 →</button>
    </div>`;
}

async function fillResult(n, choice, foot) {
  foot.innerHTML = `<div class="result"><span class="note">讀取全場結果…</span></div>`;
  const s = await getStats(n.id);
  const total = s.share + s.skip || 1, p = Math.round(s.share / total * 100);
  foot.innerHTML = `
    <div class="result">
      <div class="result__bar"><i style="width:${p}%"></i></div>
      <div class="result__row">
        <span>全場 <b>${p}%</b> 轉傳・你選了「${CHOICES[choice].label}」</span>
        <a class="result__more" href="#${n.id}">看完整報導 →</a>
      </div>
    </div>`;
}

function renderFeed() {
  const v = getVisitor(), choices = v.zone1.choices;
  const firstVisit = !Object.keys(v.zone1.views).length && !Object.keys(choices).length;
  app.innerHTML = `
    <section class="feed" id="feed" aria-label="童話新聞頭版。上下滑動換下一則，左滑不轉傳，右滑轉傳">
      <header class="feed-bar">
        <div class="feed-bar__top"><span>FAIRY TALE NEWS</span><span>已判斷 <b id="doneCount">${Object.keys(choices).length}</b> / ${NEWS.length}</span></div>
        <div class="feed-bar__title"><span class="feed-bar__name">童話王國</span><span class="feed-bar__station">新聞台</span></div>
        <div class="ticker"><span>討論度排名 TOP 12 ／ 森林速報 ／ 真相正在移動 ／ 你會轉傳哪一則？ ／ 討論度排名 TOP 12 ／ 森林速報</span></div>
      </header>
      ${NEWS.map(n => {
        const c = choices[n.id]?.choice;
        return `
        <article class="story" id="s-${n.id}" data-id="${n.id}">
          <div class="story__inner">
            ${storyCardHTML(n, c)}
            <div class="story__foot" id="f-${n.id}">${c ? '' : footUndecidedHTML(n)}</div>
          </div>
        </article>`;
      }).join('')}
      <article class="story story--end" id="s-end">
        <div class="story__endbox">
          <span class="tag tag--navy">本日頭版完</span>
          <h2 class="story__head">今天的童話，<br>就到這裡。</h2>
          <p>你判斷了 <b id="doneCount2">${Object.keys(choices).length}</b> 則新聞。接下來，換你當記者。</p>
          <a class="btn" href="zone2.html">前往第二區｜標題工廠 →</a>
          <a class="btn btn--ghost" href="#list" id="toTop">回到第一則</a>
        </div>
      </article>
      <nav class="story-dots" aria-hidden="true">${NEWS.map(n => `<span data-id="${n.id}"></span>`).join('')}<span data-id="end"></span></nav>
      ${firstVisit ? `<div class="gesture-hint" id="gestureHint" aria-hidden="true">
          <span>← 左滑<b>不轉傳</b></span><span>右滑<b>轉傳</b> →</span><span class="gesture-hint__up">↑ 沒興趣就往上滑</span></div>` : ''}
    </section>`;

  const feed = document.getElementById('feed');
  const hideHint = () => {
    const h = document.getElementById('gestureHint');
    if (!h) return;
    h.classList.add('is-out');
    setTimeout(() => h.remove(), 400);
  };
  setTimeout(hideHint, 2800);   // 說明只停約 3 秒，不要一直蓋住第一張圖

  // 已判斷的則數顯示全場結果
  NEWS.forEach(n => { const c = choices[n.id]?.choice; if (c) fillResult(n, c, document.getElementById(`f-${n.id}`)); });

  // 每一則：左右滑判斷
  const shownAt = {};
  NEWS.forEach(n => {
    if (choices[n.id]) return;
    const article = document.getElementById(`s-${n.id}`);
    const card = article.querySelector('.story__card');
    const stampSkip = card.querySelector('.card__stamp--skip'), stampShare = card.querySelector('.card__stamp--share');
    if (firstVisit && n.no === 1) card.classList.add('card--nudge');
    const swipe = attachSwipe(card, {
      flyOut: false,
      onMove: p => { stampShare.style.opacity = Math.max(0, p); stampSkip.style.opacity = Math.max(0, -p); card.classList.remove('card--nudge'); },
      onDecide: async (dir, meta) => {
        hideHint();
        const choice = DIR_TO_CHOICE[dir];
        card.classList.add('is-decided'); card.tabIndex = -1;
        await recordChoice(n.id, choice, { ...meta, dwellMs: Math.round(performance.now() - (shownAt[n.id] ?? performance.now())) });
        const done = Object.keys(getVisitor().zone1.choices).length;
        document.getElementById('doneCount').textContent = done;
        document.getElementById('doneCount2').textContent = done;
        fillResult(n, choice, document.getElementById(`f-${n.id}`));
        // 判斷完讓蓋章停一下，直接進完整報導（返回時會回到這一則）
        setTimeout(() => { if (location.hash === '' || location.hash === '#list') location.hash = n.id; }, 650);
      }
    });
    article.querySelectorAll('.mini-btn').forEach(b => b.addEventListener('click', () => swipe.fling(b.dataset.dir, 'button')));
  });

  // 看到哪一則：圓點、瀏覽紀錄、沒興趣滑過的紀錄
  const dots = [...feed.querySelectorAll('.story-dots span')];
  const viewTimers = {};
  const io = new IntersectionObserver(entries => entries.forEach(e => {
    const id = e.target.id.slice(2);
    if (e.isIntersecting) {
      dots.forEach(d => d.classList.toggle('on', d.dataset.id === id));
      if (id === 'end') return;
      SS.set(id);
      shownAt[id] = performance.now();
      viewTimers[id] = setTimeout(() => recordView(id), VIEW_AFTER);
      if (id !== NEWS[0].id) hideHint();
    } else if (id !== 'end' && shownAt[id] != null) {
      clearTimeout(viewTimers[id]);
      const ms = Math.round(performance.now() - shownAt[id]);
      if (ms >= VIEW_AFTER && !getVisitor().zone1.choices[id]) recordPass(id, ms);   // 看了沒判斷就滑走
      shownAt[id] = null;
    }
  }), { root: feed, threshold: 0.6 });
  feed.querySelectorAll('.story').forEach(el => io.observe(el));

  document.getElementById('toTop').onclick = e => { e.preventDefault(); feed.scrollTo({ top: 0, behavior: 'smooth' }); };
  const last = SS.get();
  if (last) document.getElementById(`s-${last}`)?.scrollIntoView({ block: 'start' });
}

function nextUndecided(n) {
  const done = getVisitor().zone1.choices, i = NEWS.indexOf(n);
  for (let k = 1; k < NEWS.length; k++) { const m = NEWS[(i + k) % NEWS.length]; if (!done[m.id]) return m; }
  return null;
}

/* ---------- STEP 3：左右滑判斷 ---------- */
function headlineHTML(n) {
  const h = esc(n.headline), e = esc(n.emphasis);
  return e && h.includes(e) ? h.replace(e, `<em>${e}</em>`) : h;
}

function cardHTML(n) {
  return `
    <div class="illus" style="--bg:${n.bg}"><img src="${n.image}" alt="${esc(n.story)}插畫" draggable="false"></div>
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
      <a class="back" href="#list">← 回到故事牆</a>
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
  const rc = n.realCase || {};
  app.innerHTML = `
    <article class="view">
      <a class="back" href="#list">← 回到故事牆</a>
      <div class="decided ${justDecided ? 'decided--fresh' : ''}">
        <span class="decided__stamp decided__stamp--${choice}">${CHOICES[choice].label}</span>
        <div class="decided__art" style="--bg:${n.bg}"><img src="${n.image}" alt="${esc(n.story)}插畫"></div>
        <span class="tag">${esc(n.desk)}</span>
        <h2 class="headline headline--sm">${headlineHTML(n)}</h2>
        <span class="lead">${esc(n.lead)}</span>
      </div>
      <p class="scroll-cue" aria-hidden="true">往下滑，看完整報導 ↓</p>

      <div class="byline">${esc(n.byline)}</div>
      <div class="ticker ticker--red"><span>WHO DO YOU BELIEVE? 誰說的才是真的？　WHO DO YOU BELIEVE? 誰說的才是真的？</span></div>
      <div class="body">${bodyHTML(n)}</div>
      ${n.quote ? `<blockquote class="pull">${esc(n.quote)}</blockquote>` : ''}

      <section class="original">
        <h3>原典怎麼說？</h3>
        <p>${esc(n.original)}</p>
      </section>
      <h3 class="block-title">新聞哪裡有問題？</h3>
      <div class="analysis">
        ${n.analysis.map((a, i) => `<div class="analysis__card"><b>${pad(i + 1)}</b><h4>${esc(a.title)}</h4><p>${esc(a.text)}</p></div>`).join('')}
      </div>

      <hr class="section-rule">
      <section class="stats">
        <h3 class="block-title">全場觀眾會轉傳嗎？</h3>
        <div id="split"><p class="note">讀取中…</p></div>
      </section>

      <hr class="section-rule">
      <h3 class="block-title">現實中也發生過</h3>
      <div class="case">
        ${rc.rating ? `<span class="tag tag--yellow case__rating">${esc(rc.rating)}</span>` : ''}
        <h4>${esc(rc.title)}</h4>
        ${rc.sub ? `<p class="case__sub">${esc(rc.sub)}</p>` : ''}
        ${(rc.summary || []).map(p => `<p>${esc(p)}</p>`).join('')}
        ${rc.point ? `<p class="case__point"><b>查核重點</b>${esc(rc.point)}</p>` : ''}
        <p class="note">查核來源：${esc(rc.source)}${rc.date ? `，${esc(rc.date)}` : ''}</p>
        ${rc.url ? `<a href="${esc(rc.url)}" target="_blank" rel="noopener">看查核報告 ↗</a>` : ''}
      </div>

      <div class="actions">
        <a class="btn" href="#list" id="nextStory">${nextUndecided(n) ? '看下一則新聞 →' : '回到故事牆'}</a>
        <a class="btn btn--ghost" href="zone2.html">前往第二區｜標題工廠 →</a>
      </div>
    </article>`;
  // 回故事牆時直接停在下一則還沒判斷的新聞；都判斷完就停在頭版最後一頁
  document.getElementById('nextStory').onclick = () => SS.set(nextUndecided(n)?.id ?? 'end');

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
