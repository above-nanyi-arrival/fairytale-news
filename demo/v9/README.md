# 童話王國新聞台｜互動網站

媒體識讀快閃展的觀眾端網站。純 HTML／CSS／JavaScript（ES Modules），資料存在 Firebase Firestore。

## 目前進度

| 頁面 | 狀態 |
| --- | --- |
| `index.html` 入口：查核員證、選模式 | ✅ 第一版 |
| `zone1.html` 第一區：童話新聞牆 | ✅ 第三版：上下滑故事牆＋左右滑判斷，3D 插畫已放入，內文待企劃補 |
| `control.html` 報告遙控器 | ✅ |
| `screen.html` 舞台大螢幕 | ✅ 第一區動態排行榜（照美術 Figma），其他區為流程說明 |
| `zone2.html` 第二區：標題工廠 | ✅ 已接 AI（`js/ai.js`）：Gemini 寫標題與內文、上傳照片轉童話風；AI 失敗時退回模板 |
| `zone3.html`、`zone4.html` | ⏳ 佔位頁（已接上報告同步） |

## 資料夾

```
index.html            入口
zone1.html            第一區
css/base.css          共用設計規範（顏色、字體、按鈕、標籤）← 美術定稿後改這裡
css/zone1.css         第一區樣式
js/firebase-config.js Firebase 設定（留空 = 本機模式）
js/store.js           資料存取層，四區共用
js/zone1.js           第一區畫面與流程
js/swipe.js           左右滑卡（方向鎖定、阻尼、猶豫偵測）
js/zone2.js           第二區畫面與流程
js/mock-ai.js         假的 AI 生成 ← 接真的 AI 時只換這支
data/zone2-options.json  圖庫、標題風格、情緒與假資料模板
js/live.js            觀眾頁跟隨報告進度（每個觀眾頁都要載入）
control.html          報告遙控器
screen.html           舞台大螢幕（16:9 投影）
data/zone1-news.json  12 則童話新聞內容 ← 企劃補內容改這裡
images/stories/       12 張 3D 插畫（webp，由美術原檔壓縮）
firestore.rules       資料庫安全規則
firebase.json         Firebase Hosting 設定
```

## 在自己電腦上跑

ES Modules 和讀 JSON 都不能直接雙擊打開，要用本機伺服器：

```bash
npx serve .
# 或
python3 -m http.server 8000
```

手機要測的話，讓手機和電腦連同一個 Wi‑Fi，打開 `http://電腦的IP:8000`。

## 兩種模式

- **本機模式**（`firebase-config.js` 的 apiKey 留空）：觀眾紀錄存在瀏覽器，全場比例是假資料。適合開發和給組員看畫面。
- **連線模式**：填好 Firebase 設定後自動切換，紀錄和全場比例都寫進 Firestore。

## 接上 Firebase

1. 到 Firebase 主控台建立專案，新增一個「網頁應用程式」，把 `firebaseConfig` 貼進 `js/firebase-config.js`。
2. Authentication → 登入方式 → 開啟「匿名」。
3. 建立 Firestore 資料庫（地區選 `asia-east1` 台灣）。
4. 部署規則與網站：
   ```bash
   npm i -g firebase-tools
   firebase login
   firebase use --add        # 選剛建立的專案
   firebase deploy
   ```

## 報告同步怎麼用

1. 筆電開 `screen.html` 投到大螢幕；你的手機開 `control.html` 當遙控器。
2. 觀眾掃大螢幕下方的 QR 進入網站。
3. 報告開始時，在遙控器打開「觀眾手機跟著報告跳區」。
4. 按第一區～第四區，大螢幕立刻切換；觀眾手機跳出 3 秒倒數後自動前往該區，紀錄不會不見。
5. 用筆電報告也行：在大螢幕頁按鍵盤 `1`–`4` 或左右鍵切區。
6. 報告結束、正式展期前，記得把同步關掉。

本機模式下只有同一個瀏覽器的分頁會同步（方便自己測）；接上 Firebase 後所有手機才會同步。
接上 Firebase 後，打開 `control.html` 會顯示這台裝置的 UID，貼進 `firestore.rules` 的 `isPresenter()` 再部署，只有這台能遙控。

## 大螢幕排行榜

- 1280×720 畫布，自動等比縮放到投影機解析度。
- 熱度＝瀏覽＋轉傳×2，名次變動時卡片會滑到新位置，往上爬的卡片會閃黃色。
- 本機模式沒有真的觀眾，會自動模擬人流讓排行榜動起來；接上 Firebase 後只顯示真實數據。

## 左右滑的參數

`js/swipe.js` 最上面幾個數字可以調手感：

| 參數 | 預設 | 意思 |
| --- | --- | --- |
| `LOCK_DIST` | 10 | 手指移動多少 px 後才判斷方向 |
| `LOCK_RATIO` | 1.5 | 水平位移要大於垂直幾倍才算左右滑（越大越不容易誤判） |
| `DAMP` | 0.65 | 阻尼，卡片跟著手指走的比例 |
| `COMMIT` | 0.3 | 拖超過卡片寬度幾成才算決定 |
| `FLICK_V` | 0.6 | 甩的速度超過多少 px/ms 也算決定 |

## 第二區接上 AI 時

`js/mock-ai.js` 的 `generateNews()` 目前用模板組出標題和文案，圖片沿用原圖再加濾鏡示意。
接真的 AI 時，改成呼叫 Cloud Function，回傳同樣格式 `{ title, copy, image }` 即可，畫面不用改。
同時記得拿掉 `css/zone2.css` 裡 `.is-converted img` 的濾鏡。

每位觀眾最多生成 3 次（`data/zone2-options.json` 的 `maxGenerations`），親子模式不開放上傳照片。

## 資料結構

```
visitors/{visitorId}
  mode: "standard" | "family" | "elder"
  zone1.choices.{newsId}: {
    choice: "share" | "skip",
    dwellMs,      看到卡片到決定花了幾毫秒
    aborts,       拖到一半又放回去的次數
    reversals,    拖動中途改變方向的次數
    method,       "swipe" | "button" | "keyboard"
    at
  }
  zone1.views.{newsId}: 第一次點開的時間
  joined: true                       ← 已算進參與人數
  zone1.firstShared: newsId          ← 第四區回顧「第一則轉傳的新聞」用
  zone2: { gens: 已生成次數, title, publishedAt }
  （zone3、zone4 之後加在同一份文件）

works/{visitorId}                    ← 一人一則作品，給新聞牆與按讚用
  story, sceneId, imageType, style, emotion, title, copy,
  likes, status: "pending"（工作人員審核後改 "approved"）, publishedAt

stats/zone1-{newsId}
  views: 瀏覽人數（每支手機每則只算一次）
  share / skip: 次數                 ← 全場比例
  排行榜熱度 = views + share × 2

stats/summary
  participants: 參與人數

control/live
  enabled: 是否開啟報告同步
  zone: 1–4                          ← 目前報告到第幾區
```

- 手機觀眾的代號是 `V-XXXXXX`，自動產生、存在手機瀏覽器。
- 實體卡 QR 的網址帶 `?card=XXXX`，代號會變成 `C-XXXX`，四區共用同一套紀錄。
- 每則新聞只記第一次的選擇。

## 新聞內容怎麼改

打開 `data/zone1-news.json`，每則新聞的欄位：

| 欄位 | 用途 |
| --- | --- |
| `headline` / `emphasis` | 標題；`emphasis` 是標題裡要變紅、放大的字 |
| `lead` | 副標（爆料句） |
| `body` / `highlights` | 內文段落；`highlights` 是內文要加紅底的字 |
| `quote` | 深藍色引言框 |
| `verdict` | 揭曉標籤，例如「部分屬實」 |
| `original` | 原典怎麼說 |
| `analysis` | 01、02 分析卡 |
| `takeaway` | 揭曉頁的結論句 |
| `realCase` | 對應的真實查核案例與報告連結 |
| `extended` | 延伸閱讀：聳動但屬實的新聞 |

目前只有小紅帽是完整的，其他 11 則標 `（待企劃提供）`。


## AI（v7 起）

- 走 Firebase AI Logic → Agent Platform（Vertex AI）Gemini API，費用從專案綁定的帳單帳戶扣（含 Google Cloud 試用額度）。
- AI Logic 強制 App Check：`js/firebase-config.js` 的 `APP_CHECK_SITE_KEY` 是 Fraud Defense（reCAPTCHA Enterprise）網站金鑰，網域需包含部署的網址。
- 模型清單在 `AI_MODELS`，前一個失敗會自動試下一個。
- 文字：圖片、風格、情緒 → JSON `{ title, copy }`；圖片：只有上傳的照片才會轉童話風（圖庫本來就是插畫），會附上一張美術插畫當風格參考。
- 每人最多生成 3 次（前端限制）。正式展前建議改成伺服器端限制。
