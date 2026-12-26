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
const v = getVisitor();
const z3 = getZone3Local();
const z4 = load();

/* ---------- 各區小元件 ---------- */
function stampsHTML(done) {
  const items = [['一', '童話新聞牆', done.z1], ['二', '標題工廠', done.z2], ['三', '查核實驗室', done.z3]];
  return `<div class="stamps">${items.map(([n, name, ok], i) => `
    <div class="stamp-slot ${ok ? 'is-on' : ''}" style="--d:${i * 0.18}s">
      <span class="stamp-ink">${ok ? `第${n}區<br><b>完成</b>` : `第${n}區`}</span><small>${name}</small>
    </div>`).join('')}</div>`;
}

function zone1HTML() {
  const choices = v.zone1.choices || {};
  const decided = NEWS.filter(n => choices[n.id]);
  if (!decided.length) return emptyHTML('童話新聞牆', '還沒判斷過任何新聞', 'zone1.html');
  const shared = decided.filter(n => choices[n.id] === 'share');
  const rate = shared.length / decided.length;
  const type = TYPES.find(t => rate <= t.max);
  return `
    <section class="sec">
      <h2 class="sec__title"><span>第一區</span>你的轉傳體質</h2>
      <div class="type">
        <div class="type__icon" aria-hidden="true">${type.icon}</div>
        <div><p class="type__label">鑑定結果</p><h3 class="type__name">${type.name}</h3><p class="type__text">${type.text}</p></div>
      </div>
      <div class="meter">
        <div class="meter__row"><span>你的轉傳率</span><b>${Math.round(rate * 100)}%</b></div>
        <div class="meter__bar"><i style="--w:${rate * 100}%"></i></div>
        <div class="meter__row meter__row--crowd"><span>全場平均</span><b id="crowdRate">—</b></div>
        <div class="meter__bar meter__bar--crowd"><i id="crowdBar" style="--w:0%"></i></div>
      </div>
      <p class="note">你判斷了 ${decided.length} 則，轉傳 ${shared.length} 則。其實這 12 則童話新聞，每一則都藏著聳動或誤導的寫法。</p>
      <ol class="picks">${NEWS.map(n => {
        const c = choices[n.id];
        return `<li class="${c ? 'is-' + c : 'is-none'}"><a href="zone1.html#${n.id}">
          <span class="picks__mark">${c === 'share' ? '轉' : c === 'skip' ? '不' : '—'}</span>
          <span class="picks__story">${esc(n.story)}</span>
          <span class="picks__crowd" data-id="${n.id}"></span></a></li>`;
      }).join('')}</ol>
      <p class="legend"><span class="lg lg--share">轉</span>你轉傳了　<span class="lg lg--skip">不</span>你沒轉傳　右側是全場轉傳率</p>
    </section>`;
}

function zone2HTML() {
  const w = v.zone2?.work;
  if (!w) return emptyHTML('標題工廠', '還沒發布自己的頭條', 'zone2.html');
  const img = w.image && w.image.startsWith('data:') ? `<img src="${w.image}" alt="" class="is-photo">`
    : w.sceneId ? `<img src="images/stories/${esc(w.sceneId)}.webp" alt="">` : '';
  return `
    <section class="sec">
      <h2 class="sec__title"><span>第二區</span>你寫的頭條</h2>
      <article class="front">
        <div class="front__flag">號外</div>
        ${img ? `<div class="front__img">${img}</div>` : ''}
        <h3 class="front__title">${esc(w.title)}</h3>
        <p class="front__copy">${esc(w.copy || '')}</p>
        <p class="front__ai">AI 模擬新聞｜非真實報導</p>
      </article>
      <div class="recipe">
        <p class="recipe__label">你用的聳動配方</p>
        <p class="recipe__mix"><b>${esc(w.style)}</b><span>＋</span><b>${esc(w.emotion)}</b></p>
        <p class="note">同一張圖，換個風格和情緒，就能寫出完全不同感覺的新聞。下次看到很激動的標題，想想它用了什麼配方。</p>
      </div>
    </section>`;
}

function zone3HTML() {
  const results = z3.results || [];
  if (!results.length || !Z3) return emptyHTML('查核實驗室', '還沒完成任何一輪查核', 'zone3.html');
  const awardOf = score => Z3.awards.find(a => score >= a.min);
  const best = results.reduce((a, b) => (b.score > a.score ? b : a));
  const award = awardOf(best.score);
  const post = id => Z3.posts.find(p => p.id === id);
  return `
    <section class="sec">
      <h2 class="sec__title"><span>第三區</span>你的查核頭銜</h2>
      <div class="award">
        <img src="${award.image}" alt="${esc(award.name)}">
        <div><p class="award__label">最高頭銜</p><h3>${esc(award.rank)}</h3><p class="award__name">角色｜${esc(award.name)}</p></div>
      </div>
      <ol class="rounds">${results.slice().reverse().map(r => {
        const p = post(r.postId);
        return `<li><span class="rounds__story">${esc(p?.story ?? r.postId)}</span><span class="rounds__bar"><i style="--w:${r.score / r.total * 100}%"></i></span><b>${r.score}／${r.total}</b></li>`;
      }).join('')}</ol>
    </section>`;
}

function emptyHTML(zone, msg, href) {
  return `<section class="sec sec--empty"><p><b>${zone}</b>　${msg}</p><a href="${href}">去玩一下 →</a></section>`;
}

function stepsHTML() {
  return `
    <section class="sec sec--steps">
      <h2 class="sec__title"><span>帶回家</span>新聞查核五步驟</h2>
      <p class="steps__motto">${STEPS.map(s => `<b>${s.ch}</b>`).join('<i>・</i>')}</p>
      <ol class="steps5">${STEPS.map((s, i) => `
        <li style="--d:${i * 0.07}s"><span class="steps5__ch">${s.ch}</span><div><h3>${s.title}</h3><p>${s.text}</p></div></li>`).join('')}
      </ol>
      <div class="game" id="game">
        <p class="game__title">口訣挑戰｜照順序點：看 → 查 → 比 → 判 → 慎</p>
        <div class="game__tiles" id="tiles"></div>
        <p class="game__msg" id="gameMsg">${z4.best ? `你的最佳紀錄：${z4.best.toFixed(1)} 秒` : '按下開始，看你多快記住口訣！'}</p>
        <button type="button" class="btn" id="gameStart">${z4.best ? '再挑戰一次' : '開始挑戰'}</button>
      </div>
    </section>`;
}

function fortuneHTML() {
  return `
    <section class="sec sec--fortune">
      <h2 class="sec__title"><span>小彩蛋</span>今日查核籤</h2>
      <div class="fortune" id="fortune">
        <div class="fortune__tube" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>
        <div class="fortune__paper" id="fortunePaper" hidden></div>
      </div>
      <button type="button" class="btn btn--ghost" id="draw">搖一支籤</button>
    </section>`;
}

/* ---------- 畫面 ---------- */
function render() {
  const done = { z1: Object.keys(v.zone1.choices || {}).length > 0, z2: !!v.zone2?.work, z3: (z3.results || []).length > 0 };
  const count = Object.values(done).filter(Boolean).length;
  const today = new Date();
  app.innerHTML = `
    <section class="hero">
      <p class="hero__date">${today.getFullYear()} 年 ${today.getMonth() + 1} 月 ${today.getDate()} 日・查核員特刊</p>
      <h2 class="hero__title">查核員 <span>${esc(v.id)}</span><br>的王國回顧</h2>
      <p class="hero__sub">${count === 3 ? '三個展區全部完成！恭喜你成為正式的王國查核員。' : `你完成了 ${count}／3 個展區，還沒玩的可以點下面的連結補上。`}</p>
      ${stampsHTML(done)}
    </section>
    ${zone1HTML()}
    ${zone2HTML()}
    ${zone3HTML()}
    ${stepsHTML()}
    ${fortuneHTML()}
    <section class="outro">
      <p>新聞看起來越聳動，越值得停下來想一想。<br>謝謝你來童話王國當一天查核員！</p>
      <p class="note">想留下這份特刊，可以截圖帶回家。</p>
      <a class="btn btn--ghost" href="index.html">回到入口</a>
    </section>`;
  bindGame();
  bindFortune();
  watchCrowd();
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
        const rank = sec < 3 ? '閃電查核員' : sec < 6 ? '口訣熟練' : '再練一下就更快了！';
        msg.innerHTML = `<b>${sec.toFixed(1)} 秒完成！</b>　${rank}${isBest ? '<br>新紀錄！' : `<br>最佳紀錄 ${z4.best.toFixed(1)} 秒`}`;
        start.hidden = false; start.textContent = '再挑戰一次';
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
