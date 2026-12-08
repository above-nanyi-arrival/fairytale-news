// 第三區｜查核實驗室：王國社群動態牆 → 貼文留言 → 新聞資訊 → 五道查核題 → 查核結果
// 流程與畫面照 Figma 互動版；按讚、留言接上 Firebase，全場共用。
import { applyMode, watchZone3Stats, toggleLike3, getZone3Local, watchComments3, addComment3, recordQuiz3 } from './store.js';

applyMode();
const app = document.getElementById('app');
const label = document.getElementById('viewLabel');
const LABELS = { feed: '王國社群', comments: '貼文留言', article: '新聞資訊', quiz: '查核題目', result: '查核結果' };

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const heart = '<svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true"><path d="M20.8 8.5c0 4.2-8.8 9.7-8.8 9.7S3.2 12.7 3.2 8.5a4.5 4.5 0 0 1 8.8-1.4 4.5 4.5 0 0 1 8.8 1.4Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>';
const bubble = '<svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true"><path d="M20 11a8 8 0 1 1-4-6.9 8 8 0 0 1 4 6.9Z M6 16l-2 4 5-1" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';

let data, posts, byId;
let stats = {};              // { postId: { likes, comments } }（觀眾互動，不含預設留言）
let view = 'feed', current = null, feedY = 0, articleBack = 'feed';
let quiz = null;             // { step, score, attempts, feedback, picked: [], answers: [] }
let stopComments = () => {};
let liveComments = [];

/* ---------- 共用小元件 ---------- */
const identity = p => `<div class="byline"><span class="avatar" aria-hidden="true">${esc(p.account[0])}</span><div><strong>${esc(p.account)}</strong><span class="pstamp">童話改編・待查核</span></div></div>`;
const photo = p => `<figure class="photo ${p.image.includes('-pair') ? 'photo--pair' : ''}"><img src="${p.image}" alt="${esc(p.story)}新聞情境圖${p.image.includes('-pair') ? '，左半廣角、右半關鍵特寫' : ''}" loading="lazy"><figcaption>童話新聞情境圖</figcaption></figure>`;
const commentCount = p => p.comments.length + (stats[p.id]?.comments || 0);
const likeCount = p => stats[p.id]?.likes || 0;
function likeBtn(p) {
  const liked = !!getZone3Local().liked[p.id];
  return `<button type="button" class="b like" data-action="like" data-id="${p.id}" aria-pressed="${liked}">${heart}<span>${liked ? '已讚' : '按讚'} ${likeCount(p)}</span></button>`;
}

/* ---------- 動態牆 ---------- */
function postCard(p) {
  return `<article class="post" data-id="${p.id}">${identity(p)}<h2>${esc(p.headline)}</h2><p>${esc(p.summary)}</p>${photo(p)}
    <div class="actions">${likeBtn(p)}
      <button type="button" class="b" data-action="comments" data-id="${p.id}">${bubble}<span class="ccount">${commentCount(p)} 則留言</span></button>
      <button type="button" class="b b--red right" data-action="article" data-id="${p.id}">查核這則新聞</button>
    </div></article>`;
}

/* ---------- 貼文留言 ---------- */
function commentItem(author, text, mine, isNew) {
  return `<li class="${isNew ? 'is-new' : ''}"><span class="avatar ${mine ? 'avatar--me' : ''}" aria-hidden="true">${esc(mine ? '你' : author[0])}</span><div><strong>${esc(mine ? '你' : author)}${mine ? '<small>剛才送出</small>' : ''}</strong><p>${esc(text)}</p></div></li>`;
}
function commentsList(p, newIds = new Set()) {
  return p.comments.map(c => commentItem(c.author, c.text, false)).join('') +
    liveComments.map(c => commentItem(c.author, c.text, c.mine, newIds.has(c.id))).join('');
}
function commentsView(p) {
  return `<div class="thread"><article class="post" data-id="${p.id}">
      <div class="section-top"><h1>貼文留言</h1><button type="button" class="b" data-action="feed">返回動態牆</button></div>
      ${identity(p)}<h2>${esc(p.headline)}</h2><p>${esc(p.summary)}</p>${photo(p)}
      <div class="actions">${likeBtn(p)}<button type="button" class="b b--red right" data-action="article" data-id="${p.id}">查核這則新聞</button></div>
      <h3 id="commentCount">${p.comments.length + liveComments.length} 則留言</h3>
      <ol class="comments" id="comments">${commentsList(p)}</ol>
    </article>
    <form id="composer" class="composer" aria-label="新增留言">
      <label for="message">新增留言</label>
      <div><textarea id="message" name="message" maxlength="240" rows="2" placeholder="寫下你的留言…" required></textarea><button type="submit" class="b b--red" disabled>送出</button></div>
      <span class="count" id="charCount">0／240</span>
      <span class="sr" aria-live="polite" id="sent"></span>
    </form></div>`;
}

/* ---------- 新聞資訊 ---------- */
function articleView(p) {
  return `<div class="reading">${identity(p)}<h1>${esc(p.headline)}</h1>${photo(p)}<p>${esc(p.summary)}</p>
    <div class="mission"><strong>查核任務</strong><p>五道題，一步步查出這則貼文哪裡可信、哪裡還要再查。答錯會有提示，可以再選一次。</p></div>
    <button type="button" class="b b--red b--block" data-action="start">開始查核</button>
    <button type="button" class="b b--block" data-action="articleBack">${articleBack === 'comments' ? '返回貼文留言' : '返回動態牆'}</button></div>`;
}

/* ---------- 查核題目 ---------- */
function quizView(p) {
  const q = p.questions[quiz.step];
  const done = quiz.feedback !== null;
  const retry = quiz.feedback === 'retry', correct = quiz.feedback === 'correct';
  const title = correct ? '答對了！' : retry ? '咦，這條線索還沒對上！' : '把這條線索收進筆記吧！';
  const text = correct ? q.feedback : retry ? q.hint : `偵探筆記｜這題先記下來。正確答案是「${q.options[q.key]}」。${q.feedback}`;
  const meter = p.questions.map((_, i) => `<span class="${i === quiz.step ? 'active' : i < quiz.step ? 'past' : ''}">${i + 1}</span>`).join('');
  const last = quiz.step === p.questions.length - 1;
  const cls = i => {
    if (quiz.feedback === 'retry' && quiz.picked.includes(i)) return 'is-wrong';
    if ((correct || quiz.feedback === 'failed') && i === q.key) return 'is-right';
    if (quiz.feedback === 'failed' && quiz.picked.includes(i)) return 'is-wrong';
    return '';
  };
  return `<div class="reading">
    <div class="eyebrow">第 ${quiz.step + 1} 題／共 ${p.questions.length} 題</div>
    <div class="meter" aria-label="作答進度">${meter}</div>
    <h1>${esc(q.title)}</h1>
    <p class="qlabel">${esc(p.story)}</p>
    <p class="focus">查核重點｜${esc(q.focus)}</p>
    <p class="question">${esc(q.prompt)}</p>
    ${q.photo ? `<figure class="photo photo--quiz ${p.image.includes('-pair') ? 'photo--pair' : ''}"><img src="${p.image}" alt="${esc(p.story)}貼文流傳的圖片"><figcaption>貼文流傳的圖片${p.image.includes('-pair') ? '（左：廣角・右：特寫）' : ''}</figcaption></figure>` : ''}
    ${q.clues.length ? `<aside class="box box--clue"><strong>比對資料｜文字摘錄</strong>${q.clues.map(s => `<p>${esc(s)}</p>`).join('')}</aside>` : ''}
    <div class="choices">${q.options.map((s, i) => `<button type="button" class="b choice ${cls(i)}" data-action="answer" data-option="${i}" ${done ? 'disabled' : ''}>${esc(s)}</button>`).join('')}</div>
    ${done ? `<aside class="box feedback" role="status">${retry ? '<strong class="hint-label">新聞台的小提示</strong>' : ''}<h2>${title}</h2><p>${esc(text)}</p>
      ${retry ? '<button type="button" class="b" data-action="retry">跟著提示再試一次</button>'
              : `<button type="button" class="b b--red" data-action="next">${last ? '查看查核結果' : '下一題'}</button>`}</aside>` : ''}
  </div>`;
}

/* ---------- 查核結果 ---------- */
function resultView(p) {
  const total = p.questions.length;
  const award = data.awards.find(a => quiz.score >= a.min);
  const recap = p.questions.map((q, i) => {
    const a = quiz.answers[i];
    const mark = a.correct ? (a.tries === 1 ? '<span class="ok">一次答對</span>' : '<span class="ok">提示後答對</span>') : '<span class="ng">看了答案</span>';
    return `<li><b>${i + 1}</b><span>${esc(q.title)}</span>${mark}</li>`;
  }).join('');
  return `<div class="reading">
    <h1>查核結果</h1>
    <div class="verdict-pair">
      <aside class="box box--before"><strong>原本的爆料</strong><p>${esc(p.headline)}</p></aside>
      <aside class="box box--after"><strong>查核後的說法</strong><p>${esc(p.conclusion)}</p><p>${esc(p.evidence)}</p></aside>
    </div>
    <aside class="award is-fresh">
      <div class="award-hero"><div><strong class="award-label">本輪獲得頭銜</strong><h2>${esc(award.rank)}</h2><p class="award-name">角色｜${esc(award.name)}</p></div>
        <img class="award-art" src="${award.image}" alt="${esc(award.name)}"></div>
      <div class="award-score"><strong>查核任務達成率</strong><p><b>${Math.round(quiz.score / total * 100)}%</b><span>${quiz.score}／${total} 題答對</span></p></div>
    </aside>
    <aside class="box"><strong>這一輪的查核筆記</strong><ol class="recap-list">${recap}</ol></aside>
    <a class="b b--red b--block" href="zone4.html">前往第四區｜王國回顧</a>
    <button type="button" class="b b--block" data-action="feed">返回動態牆，再查一則</button>
  </div>`;
}

/* ---------- 切換畫面 ---------- */
function render() {
  label.textContent = LABELS[view];
  const p = current && byId[current];
  if (view !== 'comments') { stopComments(); stopComments = () => {}; }
  if (view === 'feed') app.innerHTML = `<div class="feed view"><p class="sub">滑動看貼文，點開留言看看大家怎麼說。</p>${posts.map(postCard).join('')}</div>`;
  if (view === 'comments') app.innerHTML = commentsView(p);
  if (view === 'article') app.innerHTML = articleView(p);
  if (view === 'quiz') app.innerHTML = quizView(p);
  if (view === 'result') app.innerHTML = resultView(p);
}
function move(target, { keepScroll = false } = {}) {
  if (view === 'feed' && target !== 'feed') feedY = scrollY;
  const y = scrollY;
  view = target;
  render();
  if (target === 'comments') listenComments();
  scrollTo(0, target === 'feed' ? feedY : keepScroll ? y : 0);
}

function listenComments() {
  const id = current;
  let first = true;
  let known = new Set();
  liveComments = [];
  stopComments();
  stopComments = watchComments3(id, list => {
    if (view !== 'comments' || current !== id) return;
    const fresh = new Set(first ? [] : list.filter(c => !known.has(c.id)).map(c => c.id));
    known = new Set(list.map(c => c.id));
    first = false;
    liveComments = list;
    const ol = document.getElementById('comments');
    if (!ol) return;
    ol.innerHTML = commentsList(byId[id], fresh);
    document.getElementById('commentCount').textContent = `${byId[id].comments.length + list.length} 則留言`;
  });
}

// 觀眾互動數字變了：只更新數字，不重畫整頁（才不會打斷正在打字或作答的人）
function refreshCounts() {
  document.querySelectorAll('.like[data-id]').forEach(b => {
    const p = byId[b.dataset.id];
    b.querySelector('span').textContent = `${b.getAttribute('aria-pressed') === 'true' ? '已讚' : '按讚'} ${likeCount(p)}`;
  });
  document.querySelectorAll('.post[data-id] .ccount').forEach(el => {
    el.textContent = `${commentCount(byId[el.closest('.post').dataset.id])} 則留言`;
  });
}

/* ---------- 事件 ---------- */
app.addEventListener('click', async e => {
  const btn = e.target.closest('button[data-action]');
  if (!btn) return;
  const type = btn.dataset.action;
  const id = btn.dataset.id;

  if (type === 'like') {
    const liked = !getZone3Local().liked[id];
    btn.setAttribute('aria-pressed', String(liked));
    stats[id] = { ...stats[id], likes: Math.max(0, likeCount(byId[id]) + (liked ? 1 : -1)) };   // 先樂觀更新
    refreshCounts();
    toggleLike3(id);
  }
  if (type === 'comments') { current = id; move('comments'); }
  if (type === 'article') { current = id; articleBack = view; move('article'); }
  if (type === 'articleBack') move(articleBack);
  if (type === 'feed') move('feed');
  if (type === 'start') { quiz = { step: 0, score: 0, attempts: 0, feedback: null, picked: [], answers: [] }; move('quiz'); }

  if (type === 'answer' && view === 'quiz' && quiz.feedback === null && quiz.attempts < 2) {
    const i = Number(btn.dataset.option);
    const q = byId[current].questions[quiz.step];
    const correct = i === q.key;
    quiz.attempts++;
    quiz.picked.push(i);
    if (correct) quiz.score++;
    quiz.feedback = correct ? 'correct' : quiz.attempts === 1 ? 'retry' : 'failed';
    if (quiz.feedback !== 'retry') quiz.answers[quiz.step] = { q: quiz.step + 1, first: quiz.picked[0], tries: quiz.attempts, correct };
    move('quiz', { keepScroll: true });
    app.querySelector('.feedback')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
  if (type === 'retry' && view === 'quiz' && quiz.feedback === 'retry') {
    quiz.feedback = null;
    move('quiz', { keepScroll: true });
  }
  if (type === 'next' && view === 'quiz' && ['correct', 'failed'].includes(quiz.feedback)) {
    const p = byId[current];
    if (quiz.step === p.questions.length - 1) {
      recordQuiz3({ postId: p.id, score: quiz.score, total: p.questions.length, answers: quiz.answers });
      move('result');
    } else {
      quiz.step++; quiz.attempts = 0; quiz.feedback = null; quiz.picked = [];
      move('quiz');
    }
  }
});

app.addEventListener('input', e => {
  if (e.target.id !== 'message') return;
  e.target.form.querySelector('button').disabled = !e.target.value.trim();
  document.getElementById('charCount').textContent = `${e.target.value.length}／240`;
});
app.addEventListener('submit', async e => {
  if (e.target.id !== 'composer') return;
  e.preventDefault();
  const input = e.target.querySelector('textarea');
  const msg = input.value.trim().slice(0, 240);
  if (!msg) return;
  const btn = e.target.querySelector('button');
  btn.disabled = true;
  input.value = '';
  document.getElementById('charCount').textContent = '0／240';
  await addComment3(current, msg);
  document.getElementById('sent').textContent = '留言已送出';
  document.getElementById('comments')?.lastElementChild?.scrollIntoView({ block: 'nearest' });
});

/* ---------- 開始 ---------- */
(async () => {
  data = await fetch('data/zone3-posts.json').then(r => r.json());
  posts = data.posts;
  byId = Object.fromEntries(posts.map(p => [p.id, p]));
  render();
  watchZone3Stats(posts.map(p => p.id), s => { stats = s; refreshCounts(); });
})();
