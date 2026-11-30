// 觀眾手機跟隨報告進度。每個觀眾頁面都載入這支：
//   <script type="module" src="js/live.js" data-zone="1"></script>
// 遙控頁開啟同步、切到別區時，跳出 3 秒倒數後自動前往該區。
import { watchLive } from './store.js';

const here = Number(document.querySelector('script[data-zone]')?.dataset.zone ?? 0);   // 入口頁是 0
const COUNTDOWN = 3;
let timer = null;

const style = document.createElement('style');
style.textContent = `
  .live-toast { position: fixed; left: max(16px, env(safe-area-inset-left, 0px)); right: max(16px, env(safe-area-inset-right, 0px));
    bottom: calc(16px + env(safe-area-inset-bottom, 0px)); z-index: 50; max-width: 448px; margin: 0 auto;
    background: var(--ink, #1b1b1b); color: #fff; padding: 12px 16px; display: flex; align-items: center; gap: 12px;
    box-shadow: 4px 4px 0 var(--yellow, #e6b20c); animation: liveIn .25s ease; }
  .live-toast b { font-family: var(--serif, serif); font-size: 1.6rem; color: var(--yellow, #e6b20c); min-width: 1.2em; text-align: center; }
  .live-toast span { flex: 1; font-size: .9rem; line-height: 1.4; }
  .live-toast button { background: transparent; color: #fff; border: 1px solid #fff; padding: 6px 10px; font-size: .8rem; }
  .live-badge { position: fixed; top: env(safe-area-inset-top, 0px); left: 50%; transform: translateX(-50%); z-index: 40;
    background: var(--red, #c8161d); color: #fff; font-size: .65rem; font-weight: 700; letter-spacing: .1em; padding: 2px 8px; }
  .live-badge::before { content: "● "; animation: blink 1.2s infinite; }
  @keyframes liveIn { from { transform: translateY(20px); opacity: 0; } }
  @keyframes blink { 50% { opacity: .2; } }
`;
document.head.appendChild(style);

const badge = Object.assign(document.createElement('div'), { className: 'live-badge', textContent: 'LIVE 報告同步中', hidden: true });
document.body.appendChild(badge);

function go(zone) { location.href = `zone${zone}.html`; }

function countdown(zone) {
  clearInterval(timer);
  document.querySelector('.live-toast')?.remove();
  const toast = document.createElement('div');
  toast.className = 'live-toast';
  toast.setAttribute('role', 'status');
  let n = COUNTDOWN;
  toast.innerHTML = `<b>${n}</b><span>報告進度到第 ${zone} 區，即將帶你過去</span><button type="button">現在就去</button>`;
  toast.querySelector('button').onclick = () => go(zone);
  document.body.appendChild(toast);
  timer = setInterval(() => {
    n -= 1;
    if (n <= 0) { clearInterval(timer); go(zone); }
    else toast.querySelector('b').textContent = n;
  }, 1000);
}

watchLive(live => {
  badge.hidden = !live.enabled;
  if (!live.enabled || live.zone === here) {
    clearInterval(timer);
    document.querySelector('.live-toast')?.remove();
    return;
  }
  countdown(live.zone);
});
