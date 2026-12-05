// Firebase 專案：fairytale-news-ad7da（領 Google Cloud 試用額度的帳號）
// 網頁版的 apiKey 是公開識別碼，不是密碼；資料安全靠 firestore.rules。
// 想切回本機模式（不連資料庫）：把 apiKey 改成空字串 ""。
export const FIREBASE_CONFIG = {
  apiKey: "AIzaSyBRlg3Lbhlue_MFlumxhkIlcIvkzRtNZO8",
  authDomain: "fairytale-news-ad7da.firebaseapp.com",
  projectId: "fairytale-news-ad7da",
  storageBucket: "fairytale-news-ad7da.firebasestorage.app",
  messagingSenderId: "680443045296",
  appId: "1:680443045296:web:f0ab427159775a29816275"
};

// App Check（Fraud Defense／reCAPTCHA Enterprise 網站金鑰，公開的）
// AI Logic 有強制 App Check，沒有它 AI 請求會被拒絕。
export const APP_CHECK_SITE_KEY = "6LdCrj8uAAAAANskXlRwQ0nF8T25BJCQJDd1mMDR";

// AI 模型：前面的失敗（例如模型名稱改了）會自動試下一個
export const AI_MODELS = {
  text: ["gemini-3.8-flash-lite", "gemini-3.8-flash", "gemini-3.1-flash-lite"],
  image: ["gemini-3.1-flash-lite-image", "gemini-3.1-flash-image"]
};
