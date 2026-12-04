// 左右滑卡：方向鎖定＋阻尼＋猶豫偵測。
// attachSwipe(card, { onDecide(dir, meta), flyOut })，dir = 'left' | 'right'。
//   flyOut: true（預設）卡片飛出畫面；false 卡片彈回原位、印章留著（故事牆用）。
// 回傳 { fling(dir) }，讓按鈕或鍵盤也能觸發同樣的動畫。

const LOCK_DIST = 10;      // 手指移動超過 10px 才判斷方向
const LOCK_RATIO = 1.5;    // 水平位移要大於垂直的 1.5 倍才算左右滑，否則交給瀏覽器捲動
const DAMP = 0.65;         // 阻尼：卡片只跟著手指走 65%
const COMMIT = 0.3;        // 拖超過卡片寬度 30% 才算數
const FLICK_V = 0.6;       // 或甩的速度超過 0.6 px/ms
const ABORT_DIST = 40;     // 拖超過 40px 又放回去，算一次猶豫

export function attachSwipe(card, { onDecide, onMove = () => {}, flyOut = true }) {
  let active = false, lock = null, sx = 0, sy = 0, dx = 0;
  let lastX = 0, lastT = 0, vx = 0, side = 0, done = false;
  const meta = { aborts: 0, reversals: 0 };
  const width = () => card.offsetWidth || 320;

  card.style.touchAction = 'pan-y';   // 上下捲動交給瀏覽器，左右交給我們

  function render(x, animate = false) {
    card.style.transition = animate ? 'transform .45s cubic-bezier(.2,1.5,.4,1)' : 'none';
    card.style.transform = x ? `translateX(${x}px) rotate(${x / 18}deg)` : '';
    onMove(Math.max(-1, Math.min(1, x / (width() * COMMIT))));   // -1（左）到 1（右），給印章淡入用
  }

  function fling(dir, method = 'swipe') {
    if (done) return;
    done = true;
    const sign = dir === 'right' ? 1 : -1;
    if (!flyOut) {   // 甩到一側再彈回來，印章保持全亮
      card.style.transition = 'transform .18s ease-out';
      card.style.transform = `translateX(${sign * width() * 0.35}px) rotate(${sign * 6}deg)`;
      onMove(sign);
      setTimeout(() => { render(0, true); onMove(sign); onDecide(dir, { ...meta, method }); }, 180);
      return;
    }
    onMove(sign);
    card.style.transition = 'transform .35s ease-in, opacity .35s ease-in';
    card.style.transform = `translateX(${sign * width() * 1.4}px) rotate(${sign * 28}deg)`;
    card.style.opacity = '0';
    setTimeout(() => onDecide(dir, { ...meta, method }), 320);
  }

  card.addEventListener('pointerdown', e => {
    if (done || e.button > 0) return;
    active = true; lock = null; dx = 0; side = 0;
    sx = lastX = e.clientX; sy = e.clientY; lastT = e.timeStamp; vx = 0;
  });

  card.addEventListener('pointermove', e => {
    if (!active) return;
    const mx = e.clientX - sx, my = e.clientY - sy;
    if (!lock) {
      if (Math.hypot(mx, my) < LOCK_DIST) return;
      lock = Math.abs(mx) > Math.abs(my) * LOCK_RATIO ? 'x' : 'y';
      if (lock === 'x') card.setPointerCapture(e.pointerId);
    }
    if (lock !== 'x') return;

    dx = mx * DAMP;
    const dt = e.timeStamp - lastT;
    if (dt > 0) vx = (e.clientX - lastX) / dt;
    lastX = e.clientX; lastT = e.timeStamp;

    // 拖到一邊、又拖到另一邊 → 記一次改變方向
    const nowSide = Math.abs(dx) > 30 ? Math.sign(dx) : 0;
    if (nowSide && side && nowSide !== side) meta.reversals += 1;
    if (nowSide) side = nowSide;

    render(dx);
  });

  function release() {
    if (!active) return;
    active = false;
    if (lock !== 'x') return;
    const far = Math.abs(dx) > width() * COMMIT;
    const flick = Math.abs(vx) > FLICK_V && Math.abs(dx) > ABORT_DIST && Math.sign(vx) === Math.sign(dx);
    if (far || flick) return fling(dx > 0 ? 'right' : 'left');
    if (Math.abs(dx) > ABORT_DIST) meta.aborts += 1;
    render(0, true);   // 彈回原位
  }
  card.addEventListener('pointerup', release);
  card.addEventListener('pointercancel', release);

  card.addEventListener('keydown', e => {
    if (e.key === 'ArrowLeft') fling('left', 'keyboard');
    if (e.key === 'ArrowRight') fling('right', 'keyboard');
  });

  return { fling };
}
