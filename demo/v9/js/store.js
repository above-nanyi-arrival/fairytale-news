// 資料存取層：所有頁面都只透過這個檔案讀寫資料。
// 有填 firebase-config.js → 寫進 Firestore；沒填 → 本機模式（localStorage＋假的全場比例；
// 報告同步改用 BroadcastChannel，只在同一個瀏覽器的分頁之間有效，方便開發測試）。
import { FIREBASE_CONFIG, APP_CHECK_SITE_KEY } from './firebase-config.js';

export const FB_VER = '13.4.0';
export const CHOICES = {
  skip:  { label: '不轉傳', en: 'SKIP' },
  share: { label: '轉傳', en: 'SHARE' }
};

/* ---------- localStorage（包 try/catch，無痕模式也不會壞） ---------- */
// 每個資料庫、每個 demo 版本各自記錄：v1–v5 都在同一個網址底下，瀏覽器記錄是共用的，
// 不分開的話，玩過舊版（本機模式）的手機到新版會被當成「已參與／已判斷」而不被計算。
const NS = `${FIREBASE_CONFIG.projectId || 'local'}:${location.pathname.replace(/[^/]*$/, '')}`;
const KEY_VISITOR = `fk_visitor:${NS}`;
const KEY_LIVE = `fk_live:${NS}`;
const LS = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* ignore */ } }
};

// 測試用：任何頁面網址加 ?reset，就清掉這支手機上的觀眾資料（查核員編號、判斷紀錄、生成次數、作品、第三區按讚…）
// 清完自動重新整理成一位全新的觀眾。資料庫裡已經寫進去的數據不會被刪。
if (new URLSearchParams(location.search).has('reset')) {
  try {
    Object.keys(localStorage).filter(k => k.startsWith('fk_')).forEach(k => localStorage.removeItem(k));
    sessionStorage.clear();
    sessionStorage.setItem('fk_just_reset', '1');
  } catch { /* ignore */ }
  location.replace(location.pathname + location.hash);
  throw new Error('reset');   // 停止這次載入，等重新整理
}
// 重置完的那一次載入：跳一個小提示，確認真的清掉了
try {
  if (sessionStorage.getItem('fk_just_reset')) {
    sessionStorage.removeItem('fk_just_reset');
    const t = document.createElement('div');
    t.textContent = '✓ 已重新開始，你現在是一位新的查核員';
    t.setAttribute('role', 'status');
    t.style.cssText = 'position:fixed;left:50%;top:16px;transform:translateX(-50%);z-index:99;background:#1b1b1b;color:#fff;font:700 14px/1.4 sans-serif;padding:10px 16px;box-shadow:3px 3px 0 #e6b20c;transition:opacity .4s';
    document.body.appendChild(t);
    setTimeout(() => { t.style.opacity = '0'; setTimeout(() => t.remove(), 500); }, 2600);
  }
} catch { /* ignore */ }

/* ---------- Firebase（只有設定好才載入） ---------- */
let fbPromise = null;
function firebase() {
  if (!FIREBASE_CONFIG.apiKey) return Promise.resolve(null);
  if (!fbPromise) {
    fbPromise = (async () => {
      const base = `https://www.gstatic.com/firebasejs/${FB_VER}`;
      const [{ initializeApp }, { getAuth, signInAnonymously }, fsm] = await Promise.all([
        import(`${base}/firebase-app.js`),
        import(`${base}/firebase-auth.js`),
        import(`${base}/firebase-firestore.js`)
      ]);
      // 寫入或讀取失敗時（例如資料庫還沒建立、規則擋下），只在 console 警告，畫面照常運作
      const warn = e => console.warn('[store] Firebase 讀寫失敗', e);
      const fs = { ...fsm,
        setDoc: (...a) => fsm.setDoc(...a).catch(warn),
        getDoc: (...a) => fsm.getDoc(...a).catch(e => { warn(e); return { exists: () => false, data: () => ({}) }; }) };
      const app = initializeApp(FIREBASE_CONFIG);
      if (APP_CHECK_SITE_KEY) {   // App Check：證明請求來自我們的網站，AI Logic 必須要有
        try {
          const { initializeAppCheck, ReCaptchaEnterpriseProvider } = await import(`${base}/firebase-app-check.js`);
          initializeAppCheck(app, { provider: new ReCaptchaEnterpriseProvider(APP_CHECK_SITE_KEY), isTokenAutoRefreshEnabled: true });
        } catch (e) { console.warn('[store] App Check 初始化失敗', e); }
      }
      const auth = getAuth(app);
      await signInAnonymously(auth);   // 匿名登入，讓安全規則可以擋掉外部亂寫
      return { app, db: fs.getFirestore(app), fs, uid: auth.currentUser.uid };
    })().catch(err => { console.warn('[store] Firebase 連線失敗，改用本機模式', err); return null; });
  }
  return fbPromise;
}
export const isOnline = () => !!FIREBASE_CONFIG.apiKey;
export async function getFirebaseApp() { const fb = await firebase(); return fb?.app ?? null; }
export async function getAuthUid() { const fb = await firebase(); return fb?.uid ?? null; }

/* ---------- 查核員證（匿名識別碼） ---------- */
// 手機：自動產生 V-XXXXXX。實體卡：QR 網址帶 ?card=XXXX，識別碼變成 C-XXXX。
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';   // 拿掉容易混淆的 0/O、1/I
function randomCode(n) {
  const a = new Uint32Array(n); crypto.getRandomValues(a);
  return Array.from(a, x => ALPHABET[x % ALPHABET.length]).join('');
}

export function getVisitor() {
  const card = new URLSearchParams(location.search).get('card');
  let v = LS.get(KEY_VISITOR, null);
  if (v && v.zone1 && !('firstShared' in v.zone1)) v = null;   // 舊版資料格式（三選項）直接重建
  if (card) {
    const id = 'C-' + card.toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!v || v.id !== id) v = newVisitor(id);
  }
  if (!v) v = newVisitor('V-' + randomCode(6));
  if (!v.zone2) v.zone2 = { gens: 0, work: null };   // 之前只玩過第一區的舊紀錄，補上第二區欄位
  if (!v.zone1.views) v.zone1.views = {};            // 舊紀錄補上瀏覽紀錄
  if (!v.zone1.passed) v.zone1.passed = {};
  LS.set(KEY_VISITOR, v);
  return v;
}
function newVisitor(id) {
  return { id, mode: 'standard', createdAt: Date.now(), zone1: { choices: {}, views: {}, passed: {}, firstShared: null }, zone2: { gens: 0, work: null } };
}
function saveLocal(v) { LS.set(KEY_VISITOR, v); }

export async function setMode(mode) {
  const v = getVisitor(); v.mode = mode; saveLocal(v);
  applyMode();
  const fb = await firebase();
  if (fb) await fb.fs.setDoc(fb.fs.doc(fb.db, 'visitors', v.id), { mode, createdAt: fb.fs.serverTimestamp() }, { merge: true });
}
export function applyMode() { document.documentElement.dataset.mode = getVisitor().mode; }

/* ---------- 參與人數 ---------- */
// 觀眾第一次在第一區點開新聞或做判斷時，算一位參與者（每支手機只算一次）。
async function ensureJoined(v) {
  if (v.joined) return;
  v.joined = true; saveLocal(v);
  const fb = await firebase();
  if (fb) await fb.fs.setDoc(fb.fs.doc(fb.db, 'stats', 'summary'), { participants: fb.fs.increment(1) }, { merge: true });
}

/* ---------- 第一區：記錄瀏覽 ---------- */
// 觀眾點開一則新聞就算一次瀏覽；同一支手機看同一則只算一次（大螢幕顯示的是「瀏覽人數」）。
export async function recordView(newsId) {
  const v = getVisitor();
  await ensureJoined(v);
  if (v.zone1.views[newsId]) return;
  v.zone1.views[newsId] = Date.now();
  saveLocal(v);
  const fb = await firebase();
  if (fb) await fb.fs.setDoc(fb.fs.doc(fb.db, 'stats', `zone1-${newsId}`), { views: fb.fs.increment(1) }, { merge: true });
}

/* ---------- 第一區：沒興趣直接滑過 ---------- */
// 看了標題（瀏覽過）但沒判斷就往上滑走，記下停留了多久。只記第一次。
export async function recordPass(newsId, ms) {
  const v = getVisitor();
  if (v.zone1.passed[newsId] || v.zone1.choices[newsId]) return;
  v.zone1.passed[newsId] = ms;
  saveLocal(v);
  const fb = await firebase();
  if (fb) await fb.fs.setDoc(fb.fs.doc(fb.db, 'visitors', v.id), { zone1: { passed: { [newsId]: ms } } }, { merge: true });
}

/* ---------- 第一區：記錄判斷 ---------- */
// 每則新聞只記第一次的選擇。meta 是滑動行為：
//   dwellMs     看到卡片到做決定花了多久
//   aborts      拖到一半又放回去的次數（猶豫）
//   reversals   拖動中途改變方向的次數（猶豫）
//   method      'swipe' 或 'button'
export async function recordChoice(newsId, choice, meta = {}) {
  const v = getVisitor();
  if (v.zone1.choices[newsId]) return { already: true, choice: v.zone1.choices[newsId].choice };
  await ensureJoined(v);
  const entry = { choice, at: Date.now(), ...meta };
  v.zone1.choices[newsId] = entry;
  if (choice === 'share' && !v.zone1.firstShared) v.zone1.firstShared = newsId;
  saveLocal(v);

  const fb = await firebase();
  if (fb) {
    const { fs, db } = fb;
    await Promise.all([
      fs.setDoc(fs.doc(db, 'visitors', v.id), {
        zone1: { choices: { [newsId]: { ...entry, at: fs.serverTimestamp() } }, firstShared: v.zone1.firstShared }
      }, { merge: true }),
      fs.setDoc(fs.doc(db, 'stats', `zone1-${newsId}`), { [choice]: fs.increment(1) }, { merge: true })
    ]);
  }
  return { already: false, choice };
}

/* ---------- 第二區：生成次數與發布 ---------- */
// 每位觀眾最多生成 maxGenerations 次（控制 AI 費用）。回傳剩餘次數；用完回傳 -1。
export function useGeneration(max) {
  const v = getVisitor();
  if (v.zone2.gens >= max) return -1;
  v.zone2.gens += 1; saveLocal(v);
  return max - v.zone2.gens;
}
export function generationsLeft(max) { return Math.max(0, max - getVisitor().zone2.gens); }

// work = { story, imageType: 'gallery'|'upload', image（本機預覽用的縮圖 dataURL）, style, emotion, title, copy }
// 把 data URL 圖片縮小、轉成 webp（不支援就 jpeg），控制在 Firestore 一筆資料 1MB 以內
function shrinkImage(dataUrl, max = 640, quality = 0.72) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement('canvas');
      c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      let out = c.toDataURL('image/webp', quality);
      if (!out.startsWith('data:image/webp')) out = c.toDataURL('image/jpeg', quality);
      for (let q = quality; out.length > 700000 && q > 0.3; q -= 0.15) out = c.toDataURL('image/jpeg', q);
      out.length > 900000 ? reject(new Error('圖片太大')) : resolve(out);
    };
    img.onerror = reject;
    img.src = dataUrl;
  });
}

export async function publishWork(work) {
  const v = getVisitor();
  const record = { ...work, publishedAt: Date.now() };
  v.zone2.work = record;
  try { saveLocal(v); } catch { /* 圖片太大存不進 localStorage 時，至少不要讓流程壞掉 */ }
  if (!LS.get(KEY_VISITOR, null)?.zone2?.work) {   // 存不下就拿掉圖片再存一次
    v.zone2.work = { ...record, image: null }; saveLocal(v);
  }

  const fb = await firebase();
  if (fb) {
    const { fs, db } = fb;
    const { image, ...rest } = record;
    // 觀眾上傳（或 AI 轉成童話風）的照片：縮成約 640px 的小圖直接存進作品資料，大螢幕新聞牆才看得到
    let small = null;
    if (typeof image === 'string' && image.startsWith('data:')) small = await shrinkImage(image).catch(() => null);
    const doc = { ...rest, image: small, visitorId: v.id, likes: 0, status: 'pending', publishedAt: fs.serverTimestamp() };
    await Promise.all([
      fs.setDoc(fs.doc(db, 'works', v.id), doc),             // 一人一則作品，給動態牆與按讚用
      fs.setDoc(fs.doc(db, 'visitors', v.id), { zone2: { gens: v.zone2.gens, title: rest.title, publishedAt: fs.serverTimestamp() } }, { merge: true })
    ]);
  }
  return record;
}

/* ---------- 第二區：每次生成的紀錄 ---------- */
// 每按一次「生成」就記一筆（不管有沒有發布），方便事後看 AI 寫了什麼、用了幾次。不存圖片。
export async function logGeneration(rec) {
  const fb = await firebase();
  if (!fb) return;
  const { fs, db } = fb;
  try {
    await fs.addDoc(fs.collection(db, 'generations'), { ...rec, visitorId: getVisitor().id, at: fs.serverTimestamp() });
  } catch (e) { console.warn('[store] 生成紀錄寫入失敗', e); }
}

/* ---------- 第二區：大螢幕的頭條牆 ---------- */
// 持續收到最新發布的作品（新的在前）。cb(works, total)。回傳取消監聽的函式。
// 目前還沒有審核頁，所以先顯示全部作品；審核做好後改成只顯示 status === 'approved'。
// includeHidden：遙控器的「新聞牆管理」要看到被隱藏的作品，大螢幕不用
export function watchWorks(limit, cb, { includeHidden = false } = {}) {
  let stop = () => {};
  firebase().then(fb => {
    if (fb) {
      const { fs, db } = fb;
      stop = fs.onSnapshot(fs.collection(db, 'works'), snap => {
        const all = snap.docs.map(d => ({ id: d.id, ...d.data() }))
          .filter(w => includeHidden || !w.hidden)
          .map(w => ({ ...w, t: w.publishedAt?.toMillis?.() ?? 0 }))
          .sort((a, b) => b.t - a.t);
        cb(all.slice(0, limit), all.length);
      }, err => console.warn('[store] 無法讀取作品', err));
    } else {
      const mine = getVisitor().zone2.work;
      const samples = [
        { sceneId: 'little-red', title: '突發！森林深處驚見神秘身影，目擊者直呼：完全不敢相信！', copy: '昨晚有居民在森林小徑旁目擊一道紅色身影快速穿過樹林，手上似乎提著一只竹籃。目擊者表示當時天色昏暗，無法確認對方身分，相關單位已介入了解。', style: '突發快訊', emotion: '震驚' },
        { sceneId: 'cinderella', title: '獨家揭露！午夜舞會驚現神秘女子，背後藏著什麼秘密？', style: '獨家揭露', emotion: '好奇' },
        { sceneId: 'duckling', title: '驚人發現！池塘驚現身分成謎的大鳥，網友笑翻：太有梗了', style: '驚人發現', emotion: '歡樂' }
      ];
      const list = mine ? [{ ...mine, visitorId: getVisitor().id }, ...samples] : samples;
      cb(list.slice(0, limit), list.length);
    }
  });
  return () => stop();
}

// 工作人員隱藏／恢復某則作品（遙控器頁使用）
export async function setWorkHidden(id, hidden) {
  const fb = await firebase();
  if (!fb) return false;
  await fb.fs.setDoc(fb.fs.doc(fb.db, 'works', id), { hidden }, { merge: true });
  return true;
}

/* ---------- 第一區：全場數據 ---------- */
// 每則新聞：views（瀏覽人數）、share（轉傳）、skip（不轉傳）。大螢幕排行榜的熱度＝瀏覽＋轉傳×2。
function mockStats(newsId) {
  let seed = [...newsId].reduce((s, c) => s * 31 + c.charCodeAt(0), 7);
  const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
  const s = { share: 2 + Math.round(rnd() * 8), skip: 2 + Math.round(rnd() * 8) };
  s.views = s.share + s.skip + Math.round(rnd() * 6);
  const v = getVisitor();
  const mine = v.zone1.choices[newsId];
  if (mine) s[mine.choice] += 1;
  if (v.zone1.views[newsId]) s.views += 1;
  const extra = demoExtra[newsId];   // 本機模式的模擬人流
  if (extra) { s.views += extra.views; s.share += extra.share; s.skip += extra.skip; }
  return s;
}
const norm = d => ({ views: d?.views || 0, share: d?.share || 0, skip: d?.skip || 0 });

// 本機模式沒有真的觀眾，大螢幕用模擬人流讓排行榜動起來（接上 Firebase 後不會用到）
const demoExtra = {};
let demoParticipants = 6;
function simulateTraffic(newsIds) {
  const id = newsIds[Math.floor(Math.random() * newsIds.length)];
  const e = demoExtra[id] ??= { views: 0, share: 0, skip: 0 };
  e.views += 1;
  if (Math.random() < 0.7) e[Math.random() < 0.55 ? 'share' : 'skip'] += 1;
  if (Math.random() < 0.3) demoParticipants += 1;
}

export async function getStats(newsId) {
  const fb = await firebase();
  if (fb) {
    const snap = await fb.fs.getDoc(fb.fs.doc(fb.db, 'stats', `zone1-${newsId}`));
    return norm(snap.exists() ? snap.data() : null);
  }
  return mockStats(newsId);
}

// 大螢幕用：持續收到 12 則新聞的數據與參與人數。cb(statsById, { participants })。回傳取消監聽的函式。
export function watchZone1Stats(newsIds, cb) {
  let stop = () => {};
  firebase().then(fb => {
    if (fb) {
      stop = fb.fs.onSnapshot(fb.fs.collection(fb.db, 'stats'), snap => {
        const out = Object.fromEntries(newsIds.map(id => [id, norm(null)]));
        let participants = 0;
        snap.forEach(d => {
          if (d.id === 'summary') { participants = d.data().participants || 0; return; }
          const id = d.id.replace(/^zone1-/, ''); if (id in out) out[id] = norm(d.data());
        });
        cb(out, { participants });
      });
    } else {
      const emit = () => cb(Object.fromEntries(newsIds.map(id => [id, mockStats(id)])), { participants: demoParticipants });
      emit();
      const t = setInterval(() => { simulateTraffic(newsIds); emit(); }, 2500);
      stop = () => clearInterval(t);
    }
  });
  return () => stop();
}

/* ---------- 報告同步（遙控器） ---------- */
// control/live = { enabled: 是否開啟同步, zone: 1–4 }
// 只在報告時打開 enabled；正式展期關掉，觀眾就不會被遠端跳轉。
const localChannel = 'BroadcastChannel' in window ? new BroadcastChannel('fk-live') : null;
const LIVE_DEFAULT = { enabled: false, zone: 1 };
const localListeners = new Set();

export function watchLive(cb) {
  let stop = () => {};
  firebase().then(fb => {
    if (fb) {
      stop = fb.fs.onSnapshot(fb.fs.doc(fb.db, 'control', 'live'),
        snap => cb({ ...LIVE_DEFAULT, ...(snap.exists() ? snap.data() : {}) }),
        err => console.warn('[store] 無法讀取同步狀態', err));
    } else {
      cb(LS.get(KEY_LIVE, LIVE_DEFAULT));
      const onMsg = e => { if (e.data?.type === 'live') cb(e.data.live); };
      localChannel?.addEventListener('message', onMsg);
      localListeners.add(cb);   // BroadcastChannel 不會傳回給自己這一頁，所以本頁另外通知
      stop = () => { localChannel?.removeEventListener('message', onMsg); localListeners.delete(cb); };
    }
  });
  return () => stop();
}

export async function setLive(patch) {
  const fb = await firebase();
  if (fb) {
    await fb.fs.setDoc(fb.fs.doc(fb.db, 'control', 'live'), { ...patch, updatedAt: fb.fs.serverTimestamp() }, { merge: true });
  } else {
    const live = { ...LS.get(KEY_LIVE, LIVE_DEFAULT), ...patch };
    LS.set(KEY_LIVE, live);
    localChannel?.postMessage({ type: 'live', live });
    localListeners.forEach(cb => cb(live));
  }
}

/* ---------- 第三區：社群貼文的按讚與留言（全場共用） ---------- */
// 按讚數、留言數放在 stats/zone3-{postId}；留言內容放在 zone3/{postId}/comments。
// 自己按過哪些讚記在手機上（一支手機每則最多一個讚）。
const KEY_Z3 = `fk_zone3:${NS}`;
export function getZone3Local() {
  const z = LS.get(KEY_Z3, null) || {};
  z.liked ??= {}; z.comments ??= {}; z.results ??= [];
  return z;
}
function saveZone3Local(z) { LS.set(KEY_Z3, z); }
const z3Local = new Set();   // 本機模式：資料變了就通知畫面（Firebase 模式由 onSnapshot 負責）
const z3Notify = () => z3Local.forEach(f => f());

// 持續收到每則貼文的 { likes, comments }（不含預設留言）。cb({ [postId]: {likes, comments} })
export function watchZone3Stats(postIds, cb) {
  let stop = () => {};
  const local = () => {
    const z = getZone3Local(), out = {};
    for (const id of postIds) out[id] = { likes: z.liked[id] ? 1 : 0, comments: (z.comments[id] || []).length };
    return out;
  };
  firebase().then(fb => {
    if (!fb) { const f = () => cb(local()); z3Local.add(f); f(); stop = () => z3Local.delete(f); return; }
    const { fs, db } = fb;
    const out = {};
    const unsubs = postIds.map(id => fs.onSnapshot(fs.doc(db, 'stats', `zone3-${id}`), snap => {
      const d = snap.exists() ? snap.data() : {};
      out[id] = { likes: Math.max(0, d.likes || 0), comments: d.comments || 0 };
      cb({ ...out });
    }, err => { console.warn('[store] 無法讀取第三區統計', err); cb(local()); }));
    stop = () => unsubs.forEach(u => u());
  });
  return () => stop();
}

export async function toggleLike3(postId) {
  const z = getZone3Local();
  const liked = !z.liked[postId];
  if (liked) z.liked[postId] = Date.now(); else delete z.liked[postId];
  saveZone3Local(z);
  const fb = await firebase();
  if (fb) await fb.fs.setDoc(fb.fs.doc(fb.db, 'stats', `zone3-${postId}`), { likes: fb.fs.increment(liked ? 1 : -1) }, { merge: true });
  else z3Notify();
  return liked;
}

// 持續收到某則貼文的觀眾留言（舊的在前）。cb([{ id, text, author, mine, t }])
export function watchComments3(postId, cb) {
  let stop = () => {};
  const vid = getVisitor().id;
  const local = () => (getZone3Local().comments[postId] || []).map((c, i) => ({ id: 'l' + i, ...c, mine: true }));
  firebase().then(fb => {
    if (!fb) { const f = () => cb(local()); z3Local.add(f); f(); stop = () => z3Local.delete(f); return; }
    const { fs, db } = fb;
    const q = fs.query(fs.collection(db, 'zone3', postId, 'comments'), fs.orderBy('at', 'asc'), fs.limit(200));
    stop = fs.onSnapshot(q, snap => {
      cb(snap.docs.map(d => {
        const c = d.data();
        return { id: d.id, text: c.text, author: c.author, mine: c.visitorId === vid, t: c.at?.toMillis?.() ?? Date.now() };
      }));
    }, err => { console.warn('[store] 無法讀取留言', err); cb(local()); });
  });
  return () => stop();
}

export async function addComment3(postId, text) {
  const v = getVisitor();
  const author = '查核員 ' + v.id.slice(-4);
  const z = getZone3Local();
  (z.comments[postId] ??= []).push({ text, author, t: Date.now() });
  saveZone3Local(z);
  const fb = await firebase();
  if (!fb) { z3Notify(); return; }
  const { fs, db } = fb;
  try {
    await fs.addDoc(fs.collection(db, 'zone3', postId, 'comments'), { text, author, visitorId: v.id, at: fs.serverTimestamp() });
    await fs.setDoc(fs.doc(db, 'stats', `zone3-${postId}`), { comments: fs.increment(1) }, { merge: true });
  } catch (e) { console.warn('[store] 留言送出失敗', e); }
}

// 一輪查核的結果：{ postId, score, total, answers: [{ q, first, tries, correct }] }
export async function recordQuiz3(result) {
  const v = getVisitor();
  const z = getZone3Local();
  z.results.push({ ...result, at: Date.now() });
  saveZone3Local(z);
  const fb = await firebase();
  if (!fb) return;
  const { fs, db } = fb;
  try {
    await fs.addDoc(fs.collection(db, 'quizResults'), { ...result, visitorId: v.id, at: fs.serverTimestamp() });
    await fs.setDoc(fs.doc(db, 'visitors', v.id), { zone3: { postId: result.postId, score: result.score, at: fs.serverTimestamp() } }, { merge: true });
  } catch (e) { console.warn('[store] 查核結果寫入失敗', e); }
}
