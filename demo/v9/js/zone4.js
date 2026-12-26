// 第四區｜王國回顧：把觀眾在前三區的紀錄整理成一份「查核員特刊」
// 內容：集章 → 轉傳體質（第一區）→ 你的頭條（第二區）→ 查核成績（第三區）→ 查核五步驟＋排序小遊戲 → 查核籤
import { getVisitor, applyMode, watchZone1Stats, getZone3Local } from './store.js';

applyMode();
const app = document.getElementById('app');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const LS_KEY = 'fk_zone4';
const load = () => { try { return JSON.parse(localStorage.getItem(LS_KEY) || '{}'); } catch { return {}; } };
const save = d => { try { localStorage.setItem(LS_KEY, JSON.stringify(d)); } catch { /* ignore */ } };

/* ---------- 查核五步驟 ---------- */
const STEPS = [
  { ch: '看', title: '看清新聞內容', text: '閱讀完整新聞，留意標題與內文是否一致。' },
  { ch: '查', title: '查找消息來源', text: '確認發布者、原始出處及相關證據。' },
  { ch: '比', title: '比對不同資訊', text: '交叉比對其他可靠來源，確認資訊是否一致、有無缺漏。' },
  { ch: '判', title: '判斷資訊可信度', text: '綜合查核結果，判斷資訊是否可信。' },
  { ch: '慎', title: '謹慎決定是否分享', text: '未經證實的資訊不隨意轉傳，避免錯誤訊息繼續擴散。' },
];

/* ---------- 轉傳體質（依第一區轉傳比例） ---------- */
const TYPES = [
  { max: 0,    name: '冷靜查核派',   icon: '冷', text: '一則都沒轉傳！你的手指比標題還冷靜，童話王國需要你。' },
  { max: 0.25, name: '謹慎觀察家',   icon: '慎', text: '大部分新聞你都先放著，只有少數忍不住按下轉傳。' },
  { max: 0.5,  name: '半信半疑路人', icon: '疑', text: '一半轉、一半不轉。下次轉傳前，試試先問「消息從哪來？」' },
  { max: 0.75, name: '熱心轉傳達人', icon: '熱', text: '你很樂意分享，只是有些新聞其實藏著問題，轉之前多看一眼吧。' },
  { max: 1,    name: '手速轉傳王',   icon: '速', text: '幾乎每則都轉！標題越聳動，你按得越快——這正是聳動新聞想要的。' },
];

/* ---------- 查核籤 ---------- */
const FORTUNES = [
  ['大吉', '今天看到「震驚」兩個字，你會先深呼吸三秒。'],
  ['大吉', '你的直覺很準，但證據更準。'],
  ['中吉', '轉傳前記得問一句：消息是從哪裡來的？'],
  ['中吉', '同一件事，找第二個來源比一比。'],
  ['小吉', '截圖不等於證據，找找原始出處吧。'],
  ['小吉', '舊照片常換上新標題出現，記得看日期。'],
  ['吉', '標題越激動，越值得把內文慢慢讀完。'],
  ['吉', '「網友說」「據說」不是消息來源喔。'],
  ['末吉', '家族群組又在傳了？先查完再回「謝謝分享」。'],
  ['半吉', '不確定的時候，先不分享也是一種選擇。'],
];

let NEWS = [], Z3 = null;
// 第一區的紀錄是 { choice: 'share'|'skip', at, ... }（舊資料可能直接是字串）
const choiceOf = c => (typeof c === 'string' ? c : c?.choice) || null;
const v = getVisitor();
const z3 = getZone3Local();
const z4 = load();

/* ---------- 各區小元件（排成報紙版面） ---------- */
const flag = (zh, en) => `<div class="flag"><span>${zh}</span><i>${en}</i></div>`;

function stampsHTML(done) {
  const items = [['一', '童話新聞牆', done.z1], ['二', '標題工廠', done.z2], ['三', '查核實驗室', done.z3]];
  return `<div class="stamps">${items.map(([n, name, ok], i) => `
    <div class="stamp-slot ${ok ? 'is-on' : ''}" style="--d:${i * 0.18 + 0.3}s">
      <span class="stamp-ink">${ok ? `第${n}區<br><b>查訖</b>` : `第${n}區<br>未到`}</span><small>${name}</small>
    </div>`).join('')}</div>`;
}

function leadHTML(done, count) {
  const shared = Object.values(v.zone1.choices || {}).filter(c => choiceOf(c) === 'share').length;
  const decided = Object.keys(v.zone1.choices || {}).length;
  const best = (z3.results || []).reduce((m, r) => Math.max(m, r.score), -1);
  const facts = [];
  if (done.z1) facts.push(`在童話新聞牆判斷了 ${decided} 則新聞，其中轉傳 ${shared} 則`);
  if (done.z2) facts.push(`親手寫下一則「${esc(v.zone2.work.style)}」風格的頭條`);
  if (done.z3) facts.push(`在查核實驗室最高答對 ${best} 題`);
  const head = count === 3 ? '三區任務全數完成<br>王國再添一名查核員' : count ? `完成 ${count} 區任務<br>查核之路仍在繼續` : '新查核員報到<br>任務即將展開';
  return `
    <article class="lead">
      <p class="kicker">本報訊｜頭條</p>
      <h2 class="lead__head">${head}</h2>
      <p class="lead__dek">查核員 <b>${esc(v.id)}</b> 今日走訪童話王國新聞台，以下是本報整理的完整紀錄。</p>
      <p class="byline">王國新聞台 ／ 綜合報導 <span>01 · 頭版</span></p>
      <div class="lead__body">
        <p class="dropcap">${facts.length ? `本報記者綜合報導——查核員 ${esc(v.id)} 今天${facts.join('；')}。` : `本報記者綜合報導——查核員 ${esc(v.id)} 今天剛領到查核員證，三個展區的任務都還在等著他。`}專家提醒，新聞看起來越聳動，越值得停下來多想一步。</p>
      </div>
      <div class="seals"><p class="seals__label">本期印記 <span>${count} / 3 區</span></p>${stampsHTML(done)}</div>
    </article>`;
}

function zone1HTML() {
  const choices = v.zone1.choices || {};
  const decided = NEWS.filter(n => choices[n.id]);
  if (!decided.length) return emptyHTML('社會版', 'SOCIETY', '童話新聞牆', '還沒判斷過任何新聞', 'zone1.html');
  const shared = decided.filter(n => choiceOf(choices[n.id]) === 'share');
  const rate = shared.length / decided.length;
  const type = TYPES.find(t => rate <= t.max);
  return `
    <section class="sec">
      ${flag('社會版', 'SOCIETY')}
      <h2 class="headline">轉傳體質大公開<br>鑑定結果：<em>${type.name}</em></h2>
      <div class="cols">
        <div class="type">
          <div class="type__icon" aria-hidden="true">${type.icon}</div>
          <p class="type__text">${type.text}</p>
        </div>
        <div class="meter">
          <div class="meter__row"><span>你的轉傳率</span><b>${Math.round(rate * 100)}%</b></div>
          <div class="meter__bar"><i style="--w:${rate * 100}%"></i></div>
          <div class="meter__row meter__row--crowd"><span>全場平均</span><b id="crowdRate">—</b></div>
          <div class="meter__bar meter__bar--crowd"><i id="crowdBar" style="--w:0%"></i></div>
          <p class="meter__note">判斷 ${decided.length} 則・轉傳 ${shared.length} 則</p>
        </div>
      </div>
      <p class="body">記者調查發現，這 12 則童話新聞每一則都藏著聳動或誤導的寫法。以下是查核員的判斷紀錄，右側數字為全場轉傳率：</p>
      <div class="table-label"><span>新聞判斷紀錄</span><span>全場轉傳率</span></div>
      <ol class="picks">${NEWS.map(n => {
        const c = choiceOf(choices[n.id]);
        return `<li class="${c ? 'is-' + c : 'is-none'}"><a href="zone1.html#${n.id}">
          <span class="picks__mark">${c === 'share' ? '轉' : c === 'skip' ? '不' : '—'}</span>
          <span class="picks__story">${esc(n.story)}</span>
          <span class="picks__crowd" data-id="${n.id}"></span></a></li>`;
      }).join('')}</ol>
      <p class="legend"><span class="lg lg--share">轉</span>轉傳　<span class="lg lg--skip">不</span>沒轉傳　<span class="lg">—</span>未判斷</p>
    </section>`;
}

function zone2HTML() {
  const w = v.zone2?.work;
  if (!w) return emptyHTML('號外', 'EXTRA', '標題工廠', '還沒發布自己的頭條', 'zone2.html');
  const img = w.image && w.image.startsWith('data:') ? `<img src="${w.image}" alt="" class="is-photo">`
    : w.sceneId ? `<img src="images/stories/${esc(w.sceneId)}.webp" alt="">` : '';
  return `
    <section class="sec">
      ${flag('號外', 'EXTRA')}
      <article class="front">
        <span class="front__flag">讀者投稿</span>
        <p class="kicker">模擬新聞・非真實報導</p>
        <h2 class="front__title">${esc(w.title)}</h2>
        ${img ? `<figure class="front__img">${img}<figcaption>▲ 查核員 ${esc(v.id)} 提供・AI 模擬新聞，非真實報導</figcaption></figure>` : ''}
        <p class="byline">查核員 ${esc(v.id)} ／ 標題工廠</p>
        <p class="body dropcap">${esc(w.copy || '')}</p>
      </article>
      <aside class="recipe">
        <p class="recipe__label">編輯台小教室｜這則頭條的聳動配方</p>
        <p class="recipe__mix"><b>${esc(w.style)}</b><span>＋</span><b>${esc(w.emotion)}</b></p>
        <p class="recipe__note">同一張圖，換個風格和情緒，就能寫出完全不同感覺的新聞。下次看到很激動的標題，想想它用了什麼配方。</p>
      </aside>
    </section>`;
}

function zone3HTML() {
  const results = z3.results || [];
  if (!results.length || !Z3) return emptyHTML('人物版', 'PEOPLE', '查核實驗室', '還沒完成任何一輪查核', 'zone3.html');
  const awardOf = score => Z3.awards.find(a => score >= a.min);
  const best = results.reduce((a, b) => (b.score > a.score ? b : a));
  const award = awardOf(best.score);
  const post = id => Z3.posts.find(p => p.id === id);
  return `
    <section class="sec">
      ${flag('人物版', 'PEOPLE')}
      <h2 class="headline">查核實驗室傳捷報<br>榮獲「<em>${esc(award.rank)}</em>」</h2>
      <div class="cols cols--people">
        <figure class="award"><img src="${award.image}" alt="${esc(award.name)}"><figcaption>▲ 頒獎人：${esc(award.name)}</figcaption></figure>
        <div>
          <p class="body">本報記者連線查核實驗室，查核員共完成 ${results.length} 輪查核，最佳成績答對 ${best.score} 題（滿分 ${best.total} 題）。</p>
          </div>
      </div>
      <div class="table-label"><span>歷次查核紀錄</span><span>得分</span></div>
      <ol class="rounds">${results.slice().reverse().map(r => {
            const p = post(r.postId);
            return `<li><span class="rounds__story">${esc(p?.story ?? r.postId)}</span><span class="rounds__bar"><i style="--w:${r.score / r.total * 100}%"></i></span><b>${r.score}/${r.total}</b></li>`;
          }).join('')}</ol>
    </section>`;
}

function emptyHTML(zh, en, zone, msg, href) {
  return `<section class="sec sec--empty">${flag(zh, en)}<p class="body">【本版開天窗】查核員${msg}。<a href="${href}">前往${zone} →</a></p></section>`;
}

function stepsHTML() {
  return `
    <section class="sec">
      ${flag('生活版', 'LIFE')}
      <h2 class="headline">剪下來貼冰箱！新聞查核五步驟</h2>
      <div class="clip">
        <p class="kicker">實用剪報 ／ 隨身查核指南</p>
        <p class="clip__motto">${STEPS.map(s => `<b>${s.ch}</b>`).join('')}</p>
        <ol class="steps5">${STEPS.map((s, i) => `
          <li style="--d:${i * 0.07}s"><span class="steps5__ch">${s.ch}</span><div><h3>${s.title}</h3><p>${s.text}</p></div></li>`).join('')}
        </ol>
      </div>
    </section>`;
}

function backPageHTML() {
  return `
    <section class="sec">
      ${flag('益智．運勢', 'PUZZLE & FORTUNE')}
      <div class="back">
        <div class="game" id="game">
          <p class="kicker">益智專欄 01</p>
          <p class="box__title">口訣挑戰</p>
          <p class="box__sub">照順序點：看→查→比→判→慎</p>
          <div class="game__tiles" id="tiles"></div>
          <p class="game__msg" id="gameMsg">${z4.best ? `最佳紀錄 ${z4.best.toFixed(1)} 秒` : '看你多快記住口訣！'}</p>
          <button type="button" class="mini" id="gameStart">${z4.best ? '再挑戰' : '開始'}</button>
        </div>
        <div class="fortune-box">
          <p class="kicker">運勢專欄 02</p>
          <p class="box__title">今日查核籤</p>
          <div class="fortune" id="fortune">
            <div class="fortune__tube" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>
            <div class="fortune__paper" id="fortunePaper" hidden></div>
          </div>
          <button type="button" class="mini" id="draw">搖一支籤</button>
        </div>
      </div>
    </section>`;
}

/* ---------- 畫面 ---------- */
const ISSUE_NO = () => String(Math.abs([...v.id].reduce((h, c) => h * 31 + c.charCodeAt(0), 7)) % 900 + 100);
function render() {
  const done = { z1: Object.keys(v.zone1.choices || {}).length > 0, z2: !!v.zone2?.work, z3: (z3.results || []).length > 0 };
  const count = Object.values(done).filter(Boolean).length;
  const d = new Date();
  const wk = '日一二三四五六'[d.getDay()];
  app.innerHTML = `
    <div class="paper">
      <header class="nameplate">
        <div class="nameplate__top"><span>第 ${ISSUE_NO()} 號</span><span>查核員特刊</span><span>定價：一次查證</span></div>
        <p class="nameplate__english">THE KINGDOM FACT-CHECK DAILY</p>
        <h1 class="nameplate__name">王國查核日報</h1>
        <div class="nameplate__bar">
          <span>${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日 星期${wk}</span>
          <span class="weather">今日天氣：謠言多雲，午後偶陣真相</span>
        </div>
      </header>
      <div class="edition-strip"><span>個人紀錄・特別發行</span><span>查核員 ${esc(v.id)}</span></div>
      ${leadHTML(done, count)}
      ${zone1HTML()}
      ${zone2HTML()}
      ${zone3HTML()}
      ${stepsHTML()}
      ${backPageHTML()}
      <footer class="colophon">
        <p>新聞看起來越聳動，越值得停下來想一想。<br>謝謝你來童話王國當一天查核員！</p>
        <p class="colophon__fine">本報所有新聞皆為「童話王國新聞台」展覽模擬內容・想留下這份特刊，可以截圖帶回家</p>
        <a class="btn btn--ghost" href="index.html">回到入口</a>
      </footer>
    </div>`;
  bindGame();
  bindFortune();
  watchCrowd();
  // 聳動配方：捲到畫面上時才「蓋」上去
  const recipe = app.querySelector('.recipe');
  if (recipe) {
    if (!('IntersectionObserver' in window)) recipe.classList.add('is-in');
    else {
      const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { recipe.classList.add('is-in'); io.disconnect(); } }), { threshold: 0.6 });
      io.observe(recipe);
    }
  }
}

/* ---------- 全場轉傳率 ---------- */
function watchCrowd() {
  if (!NEWS.length || !document.getElementById('crowdRate')) return;
  watchZone1Stats(NEWS.map(n => n.id), stats => {
    let s = 0, k = 0;
    for (const n of NEWS) {
      const st = stats[n.id] || {};
      s += st.share || 0; k += st.skip || 0;
      const el = app.querySelector(`.picks__crowd[data-id="${n.id}"]`);
      const tot = (st.share || 0) + (st.skip || 0);
      if (el) el.textContent = tot ? `${Math.round((st.share || 0) / tot * 100)}%` : '';
    }
    const rate = s + k ? s / (s + k) : 0;
    document.getElementById('crowdRate').textContent = s + k ? `${Math.round(rate * 100)}%` : '—';
    document.getElementById('crowdBar').style.setProperty('--w', `${rate * 100}%`);
  });
}

/* ---------- 口訣排序小遊戲 ---------- */
function bindGame() {
  const tiles = document.getElementById('tiles'), msg = document.getElementById('gameMsg'), start = document.getElementById('gameStart');
  let next = 0, t0 = 0, timer = null;
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  start.onclick = () => {
    next = 0;
    let order = shuffle(STEPS.map(s => s.ch));
    while (order.join('') === '看查比判慎') order = shuffle(order);
    tiles.innerHTML = order.map(ch => `<button type="button" class="tile" data-ch="${ch}">${ch}</button>`).join('');
    start.hidden = true;
    t0 = performance.now();
    clearInterval(timer);
    timer = setInterval(() => { msg.textContent = `${((performance.now() - t0) / 1000).toFixed(1)} 秒`; }, 100);
  };
  tiles.onclick = e => {
    const b = e.target.closest('.tile');
    if (!b || b.disabled) return;
    if (b.dataset.ch === STEPS[next].ch) {
      b.disabled = true; b.classList.add('is-ok'); b.dataset.n = next + 1;
      next++;
      if (next === STEPS.length) {
        clearInterval(timer);
        const sec = (performance.now() - t0) / 1000;
        const isBest = !z4.best || sec < z4.best;
        if (isBest) { z4.best = sec; save(z4); }
        const rank = sec < 3 ? '閃電查核員' : sec < 6 ? '口訣熟練' : '再練一下！';
        msg.innerHTML = `<b>${sec.toFixed(1)} 秒</b><br>${rank}${isBest ? '・新紀錄' : `・最佳 ${z4.best.toFixed(1)} 秒`}`;
        start.hidden = false; start.textContent = '再挑戰';
      }
    } else {
      b.classList.remove('is-bad'); void b.offsetWidth; b.classList.add('is-bad');
      navigator.vibrate?.(60);
    }
  };
}

/* ---------- 查核籤 ---------- */
function bindFortune() {
  const btn = document.getElementById('draw'), box = document.getElementById('fortune'), paper = document.getElementById('fortunePaper');
  const show = ([lv, text]) => {
    paper.innerHTML = `<b class="fortune__lv">${lv}</b><p>${text}</p>`;
    paper.hidden = false;
  };
  if (z4.fortune != null) { show(FORTUNES[z4.fortune]); btn.textContent = '再搖一支'; }
  btn.onclick = () => {
    paper.hidden = true;
    box.classList.remove('is-shaking'); void box.offsetWidth; box.classList.add('is-shaking');
    btn.disabled = true;
    setTimeout(() => {
      let i = Math.floor(Math.random() * FORTUNES.length);
      if (i === z4.fortune) i = (i + 1) % FORTUNES.length;
      z4.fortune = i; save(z4);
      box.classList.remove('is-shaking');
      show(FORTUNES[i]);
      btn.disabled = false; btn.textContent = '再搖一支';
    }, 900);
  };
}

/* ---------- 開始 ---------- */
(async () => {
  const [n1, d3] = await Promise.all([
    fetch('data/zone1-news.json').then(r => r.json()).catch(() => ({ news: [] })),
    fetch('data/zone3-posts.json').then(r => r.json()).catch(() => null),
  ]);
  NEWS = n1.news || [];
  Z3 = d3;
  render();
})();
