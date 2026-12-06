# 童話王國新聞台｜Fairy Tale Kingdom News

> 你所相信的，真的是事實嗎？

媒體識讀互動體驗展的提案網站。觀眾以「見習查核員」的身分走進童話王國，先被聳動新聞騙一次，再親手造假、學會查證，最後在個人小報上看見自己的判斷。

**提案網站：** https://above-nanyi-arrival.github.io/fairytale-news/

**互動 Demo：** https://above-nanyi-arrival.github.io/fairytale-news/demo/v9/index.html

---

## 互動 Demo

快閃展觀眾端網站的開發版本，依序放在 `demo/v1`、`demo/v2`、`demo/v3`⋯⋯，每次給組員看的版本就多一個資料夾。v5 起接上 Firebase：大家的手機數據即時互通，排行榜、參與人數與新聞牆都是真實數據（v1–v4 為本機模式）。

### 最新版｜v9（2026.12.07）

| 頁面 | 網址 | 建議裝置 |
| --- | --- | --- |
| 入口・查核員證 | [index.html](https://above-nanyi-arrival.github.io/fairytale-news/demo/v9/) | 手機 |
| 第一區｜童話新聞牆 | [zone1.html](https://above-nanyi-arrival.github.io/fairytale-news/demo/v9/zone1.html) | 手機 |
| 第二區｜標題工廠 | [zone2.html](https://above-nanyi-arrival.github.io/fairytale-news/demo/v9/zone2.html) | 手機 |
| 第三區｜查核實驗室 | [zone3.html](https://above-nanyi-arrival.github.io/fairytale-news/demo/v9/zone3.html) | 手機 |
| 舞台大螢幕｜動態排行榜 | [screen.html](https://above-nanyi-arrival.github.io/fairytale-news/demo/v9/screen.html) | 電腦・投影 |
| 報告遙控器 | [control.html](https://above-nanyi-arrival.github.io/fairytale-news/demo/v9/control.html) | 手機 |

- **第一區**：報紙頭版風格的故事牆。上下滑換下一則（沒興趣），左滑不轉傳、右滑轉傳，判斷後顯示全場轉傳比例，可點進完整報導。12 則新聞已換上企劃完稿（內文、原典、新聞哪裡有問題、真實查核案例）。
- **第二區**：選圖 → 風格與情緒 → 生成 → 預覽修改 → 發布。圖庫換上 3D 插畫，風格與第一區統一。接上 Firebase AI Logic：依照片內容生成標題與文案，上傳照片會轉成童話風插畫；AI 失敗時退回模板。
- **第三區**：王國社群動態牆（12 則貼文、按讚、留言全場共用）→ 新聞資訊 → 五道查核題（答錯給提示可再選一次）→ 查核結果與偵探頭銜。
- **大螢幕**：照美術設計的 1280×720 動態排行榜，熱度＝瀏覽＋轉傳×2，名次即時重新排序。
- **報告同步**：遙控器切區時，大螢幕與觀眾手機會跟著跳轉（接上 Firebase 後才會跨裝置同步）。

### 舊版本

| 版本 | 內容 | 網址 |
| --- | --- | --- |
| v8（12.06） | 第一區換上企劃完稿 | [開啟](https://above-nanyi-arrival.github.io/fairytale-news/demo/v8/) |
| v7（12.06） | 接上 AI 生成、文字依照片內容產生、生成紀錄 | [開啟](https://above-nanyi-arrival.github.io/fairytale-news/demo/v7/) |
| v6（12.05） | 換到新 Firebase 專案 | [開啟](https://above-nanyi-arrival.github.io/fairytale-news/demo/v6/) |
| v5（11.30） | 接上 Firebase（舊專案）、大螢幕新聞牆 | [開啟](https://above-nanyi-arrival.github.io/fairytale-news/demo/v5/) |
| v4（11.30） | 第二區換上 3D 插畫 | [開啟](https://above-nanyi-arrival.github.io/fairytale-news/demo/v4/) |
| v3（11.30） | 第一區報紙風故事牆＋直接滑卡判斷、大螢幕排行榜 | [開啟](https://above-nanyi-arrival.github.io/fairytale-news/demo/v3/) |
| v2（11.19） | 第一區左右滑卡片版＋第二區 UI 初版 | [開啟](https://above-nanyi-arrival.github.io/fairytale-news/demo/v2/) |
| v1（11.19） | 第一區左右滑卡片初版 | [開啟](https://above-nanyi-arrival.github.io/fairytale-news/demo/v1/) |

各版本的技術說明見資料夾內的 `README.md`。

---

## 專案簡介

| 項目 | 內容 |
| --- | --- |
| 展覽名稱 | 童話王國新聞台 |
| 提案對象 | 教育部國民及學前教育署 |
| 核心受眾 | 國高中生（校外教學） |
| 展期 | 2027.1.7 – 2.6（一個月） |
| 展區規模 | 30 × 20 m・9 關・完整 55 分鐘／快速版 36 分鐘 |
| 總經費 | NT$ 1,257,520（含 10% 預備金，不含場地費） |

**體驗主軸：** 被騙 → 造假 → 理解與查證 → 回顧 → 帶走

### 九個關卡

| 關卡 | 小標題 |
| --- | --- |
| 0｜報到 | 領查核員證 |
| 1｜童話新聞牆 | 翻開標題背後 |
| 2｜標題工廠 | 親手做一則新聞 |
| 3｜截圖偵探 | 裁出你要的真相 |
| 4｜同溫層房間 | 打破同溫層的那句話 |
| 5｜深偽劇場 | 猜猜誰才是真的 |
| 6｜查核實驗室 | 三步驟查證 |
| 7｜王國回顧 | 重播你的旅程 |
| 8｜出口 | 帶走小報 |

---

## 網站內容

- **號外**：三張童話新聞翻牌，選擇相信、不確定或轉傳後翻面看真相，最後帶出第三人效應
- **01 為什麼**：假訊息調查數據與第三人效應，滑入時數字滾動
- **02 理念**：五個體驗階段與三項特色
- **03 展區**：可點選的展場平面圖，顯示每一關的目的、體驗、設備與時間
- **04 查核員證**：出口收據示意與資料保護原則
- **05 對象與政策**：延伸受眾與《數位時代媒體素養教育白皮書》對應
- **06 時程與預算**：執行時程與經費分配
- **07 成效評估**：評估架構與指標
- **經費明細（budget.html）**：31 項經費依六大類別列出，含占比與總計

### 報告小功能

- 導覽列會依目前位置自動標示所在區塊
- 按導覽列的「簡報筆」或鍵盤 **L**，游標會變成雷射筆，方便報告時指重點

---

## 技術

- 純 HTML、CSS、JavaScript，共兩頁：`index.html`（提案）與 `budget.html`（經費明細），不需要安裝或建置
- 插圖以 base64 內嵌在檔案中
- 字體使用 Google Fonts（Noto Serif TC、Noto Sans TC、IBM Plex Mono）
- 部署於 GitHub Pages

### 在本機開啟

直接用瀏覽器打開 `index.html` 即可。

### 更新網站

1. 修改 `index.html`
2. commit 並 push 到 `main` 分支
3. 約 1–2 分鐘後，GitHub Pages 會自動更新

---


## 參考資料

- 洪貞玲、謝吉隆、沈智新（2026）。*2025 假訊息大調查成果報告*。臺大韌性社會研究中心。
- 教育部（2023）。*數位時代媒體素養教育白皮書*。
- 教育部國民及學前教育署。115 學年度中小學媒體素養教育基地學校推動計畫。
