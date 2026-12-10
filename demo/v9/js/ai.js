// 第二區的 AI 生成（Firebase AI Logic → Agent Platform／Vertex AI Gemini API）
//   文字：依圖片、風格、情緒寫出童話新聞的標題與內文
//   圖片：觀眾上傳的照片 → 轉成 3D 黏土童話風（圖庫插畫本來就是童話風，不用再生）
// 沒有連 Firebase、AI 失敗或太慢時，自動退回 mock-ai.js 的模板，畫面不會卡住。
import { FB_VER, getFirebaseApp, isOnline } from './store.js';
import { AI_MODELS } from './firebase-config.js';
import { generateNews as mockNews } from './mock-ai.js';

const TEXT_TIMEOUT = 25000;
const IMAGE_TIMEOUT = 45000;
const STYLE_REF = 'images/stories/little-red.webp';   // 給生圖模型參考的美術風格

let aiPromise = null;
let lastImageModel = null;
function aiModule() {
  if (!aiPromise) {
    aiPromise = (async () => {
      const app = await getFirebaseApp();
      if (!app) return null;
      const m = await import(`https://www.gstatic.com/firebasejs/${FB_VER}/firebase-ai.js`);
      const Backend = m.VertexAIBackend || m.AgentPlatformBackend;
      const ai = m.getAI(app, { backend: new Backend('global') });
      return { m, ai };
    })().catch(e => { console.warn('[ai] AI Logic 初始化失敗', e); return null; });
  }
  return aiPromise;
}

const timeout = (p, ms, what) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error(`${what} 逾時`)), ms))]);

// 依序試清單裡的模型，前一個失敗就換下一個（模型名稱改版時不會整個壞掉）
async function tryModels(names, run) {
  let last;
  for (const name of names) {
    try { return await run(name); } catch (e) { last = e; console.warn(`[ai] ${name} 失敗`, e?.message || e); }
  }
  throw last;
}

/* ---------- 文字：標題＋內文 ---------- */
// 規則依美術組「新聞生成與美術轉換的分工」：文字要明確套用風格與情緒，但不可把沒看到的事寫成已確認的事實
function textPrompt({ scene, style, emotion }) {
  const topic = scene
    ? `附上的圖片是展覽圖庫的童話插畫「${scene.story}」，畫面元素：${scene.keywords}。可參考的情節：${scene.scene}。`
    : `附上的圖片是觀眾上傳的照片。新聞的主角、動作與場景必須來自照片中真的看得到的內容，不要編造照片裡沒有的主角。照片中若有真實人物，不要猜測或指認他是誰。`;
  return `你是「童話王國新聞台」的記者。這是媒體識讀展覽中的模擬新聞體驗，所有內容僅供展覽使用。請依照圖片與下列設定寫一則新聞。

【本次輸入】
－原始圖片：本次新聞的內容依據。${topic}
－標題風格：${style.label}${style.desc ? `（${style.desc}）` : ''}
－情緒形容詞：${emotion.label}${emotion.desc ? `（${emotion.desc}）` : ''}

【寫作規則】
－必須同時套用本次的「標題風格」及「情緒形容詞」，不可寫成客觀或中性的文字。
－標題風格決定敘述角度、句型、節奏與資訊揭露方式；情緒形容詞決定用字、情緒強度及希望引發的閱讀感受。
－例如「懸疑追蹤＋好奇」應保留懸念並提出疑問；「誇張渲染＋震驚」可使用強烈對比、誇飾與驚嘆句。
－允許對圖片可見內容進行戲劇化、幽默、擬人或情緒化的文字包裝。
－情緒是文字的表達方式，不代表圖片中的人物一定具有該情緒。
－圖片沒有提供的時間、地點、身分、原因或後續結果，不得寫成已確認的事實（可用疑問句、「疑似」、「網友猜測」等方式呈現）。
－「獨家揭露」等風格只能透過語氣與結構呈現，不得憑空聲稱取得獨家採訪、專家證實或目擊者證詞。
－每次只採用本次輸入的選項，不沿用其他風格、情緒或情節。

【格式】
－繁體中文（台灣用語）。
－標題 18–32 字，可以用驚嘆號、問號。
－內文 70–110 字，像新聞導言。
－不可提到真實名人、政黨、宗教或真實事件；不要血腥暴力、歧視或成人內容。
－輸出前自我檢查：標題與內文是否同時呈現所選的風格和情緒？是否憑空加入具體事實、消息來源或證詞？
－只輸出 JSON：{"title": "...", "copy": "..."}`;
}

async function genText(mod, input) {
  const { m, ai } = mod;
  // 把圖一起給寫文字的模型看，新聞內容才會跟圖有關
  const picture = input.imageType === 'upload' && input.image
    ? dataUrlPart(input.image)
    : input.scene ? await urlToPart(`images/stories/${input.scene.id}.webp`).catch(() => null) : null;
  return tryModels(AI_MODELS.text, async name => {
    const model = m.getGenerativeModel(ai, {
      model: name,
      generationConfig: { responseMimeType: 'application/json', temperature: 1.0 }
    });
    const parts = picture ? [textPrompt(input), picture] : textPrompt(input);
    const res = await timeout(model.generateContent(parts), TEXT_TIMEOUT, '文字生成');
    const raw = res.response.text().trim().replace(/^```(?:json)?|```$/g, '');
    const j = JSON.parse(raw);
    if (!j.title || !j.copy) throw new Error('回傳格式不完整');
    return { title: String(j.title).trim(), copy: String(j.copy).trim(), model: name };
  });
}

/* ---------- 圖片：照片轉童話風 ---------- */
const dataUrlPart = url => {
  const [head, data] = url.split(',');
  return { inlineData: { data, mimeType: head.match(/data:(.*?);/)[1] } };
};
async function urlToPart(url) {
  const blob = await (await fetch(url)).blob();
  const dataUrl = await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(blob); });
  return dataUrlPart(dataUrl);
}

// 規則依美術組提供的「固定美術風格」與「圖片風格轉換」規範
const IMAGE_PROMPT = `請將【第一張圖：原始圖片】依【第二張圖：美術參考圖】的美術風格重新繪製。只輸出一張圖片。

【一、明確區分圖片用途】
－原始圖片是唯一的內容來源，決定畫面中的人物、動物、物品、服裝、場景、數量、位置與動作。
－美術參考圖只提供造型比例、材質、配色方式、五官畫法與光影表現。
－不得將參考圖中的角色、服裝、道具或故事情節帶入原圖。
－內容忠實度優先於風格表現；若兩者衝突，先保留原圖內容。

【二、固定美術風格】
整體採用圓潤 Q 版、霧面公仔般的立體插畫，介於精緻數位繪畫與黏土模型之間。
造型：
－人物採大頭、小身體、短四肢的可愛比例，保留原人物可辨識的髮型、服裝與特徵。
－輪廓飽滿圓潤，減少尖銳、細碎的結構。
－頭髮以厚實、成束的大塊造型呈現，不逐根描繪髮絲。
－動物、物品與場景也採相同的圓潤簡化方式，保留原有種類與結構。
－物品仍是物品，不自行加上眼睛、嘴巴或四肢。
五官與表情：
－五官簡潔，以清楚的眉毛、偏粗的上眼線、簡化的眼睛與小嘴呈現情緒。
－眼睛不追求寫實細節，避免複雜虹膜與過多高光。
－依照原圖表情轉換，不把所有人物統一改成半瞇眼、厭世臉或微笑。
－原圖沒有五官的物件，不新增表情。
材質與光影：
－表面呈現細膩、柔和的霧面黏土或樹脂公仔質感。
－使用柔和漸層、簡潔的分面陰影與少量圓潤高光，建立適度立體感。
－物件交接與重疊處可有柔和接觸陰影，讓結構清楚。
－輪廓主要以色塊與明暗區分，僅在五官和必要結構使用深色線條。
－避免全身粗黑描邊、強烈鏡面反光、寫實皮膚毛孔、密集毛髮及粗糙筆刷紋理。
配色：
－使用柔和、略帶灰調且溫暖的色彩，明暗層次清楚，避免過度刺眼。
－保留原圖重要物件的代表色與人物膚色差異，再調整至一致的柔和色調。
－可參照奶油白、暖棕、磚紅、柔粉、灰紫及鼠尾草綠的色彩氣質，但不強迫每張圖使用所有顏色。

【三、保留原圖內容】
－保留主要人物、動物與物品的數量、相對位置、姿勢、視線及互動關係。
－可調整為 Q 版比例，但不可改變人物正在做的事情。
－保留原圖服裝及配件的種類，不替人物換上童話服裝、斗篷、皇冠或其他參考圖造型。
－保留能辨識原場景的重要結構，可簡化雜亂與次要細節。
－原圖中印在包裝、衣服、海報或螢幕上的角色，必須留在該表面，不可變成場景中的獨立角色。
－不清楚或被遮擋的部分採保守簡化，不自行補出新物件或新情節。

【四、禁止自行加入內容】
－不得新增原圖沒有的人物、動物、角色或道具。
－不得因參考圖含有童話角色，就加入小紅帽、狼、美人魚、女巫或其他故事人物。
－不得加入原圖沒有的魔法、火焰、煙霧、發光物件、星星、愛心或情緒符號。
－不得將日常場景改造成童話世界、舞台、城堡或森林。
－不得新增裝飾邊框、新聞標題、文案、標誌或浮水印。

【五、構圖與細節】
－保留原圖長寬比例、取景方向、主要構圖及物件遮擋關係。
－主體清楚，細節適量，以大造型與柔和光影呈現，不堆疊碎小裝飾。
－不為了填滿空間而添加東西。
－原圖中的文字不擅自改寫；若無法準確呈現，簡化為不具可讀性的圖形，不編造新字句。`;

async function genImage(mod, photoDataUrl) {
  const { m, ai } = mod;
  const [photo, ref] = [dataUrlPart(photoDataUrl), await urlToPart(STYLE_REF)];
  return tryModels(AI_MODELS.image, async name => {
    const model = m.getGenerativeModel(ai, {
      model: name,
      generationConfig: { responseModalities: [m.ResponseModality?.IMAGE ?? 'IMAGE'] }
    });
    const res = await timeout(model.generateContent([IMAGE_PROMPT, photo, ref]), IMAGE_TIMEOUT, '圖片生成');
    const part = res.response.inlineDataParts?.()?.[0];
    if (!part) throw new Error('沒有回傳圖片');
    const { mimeType, data } = part.inlineData;
    lastImageModel = name;
    return `data:${mimeType};base64,${data}`;
  });
}

/**
 * 與 mock-ai.js 相同介面：回傳 { title, copy, image, aiText, aiImage }
 *   aiText／aiImage：是否真的由 AI 產生（false 代表退回模板或原圖）
 */
export async function generateNews(input) {
  const mod = isOnline() ? await aiModule() : null;
  if (!mod) return { ...(await mockNews(input)), aiText: false, aiImage: false };

  const wantImage = input.imageType === 'upload' && input.image;
  const [text, image] = await Promise.allSettled([
    genText(mod, input),
    wantImage ? genImage(mod, input.image) : Promise.resolve(null)
  ]);

  let result;
  if (text.status === 'fulfilled') result = { title: text.value.title, copy: text.value.copy, aiText: true, model: text.value.model };
  else { console.warn('[ai] 文字改用模板', text.reason); result = { ...(await mockNews({ ...input, quick: true })), aiText: false }; }

  if (image.status === 'fulfilled' && image.value) { result.image = image.value; result.aiImage = true; result.imageModel = lastImageModel; }
  else { result.image = input.image; result.aiImage = false; if (wantImage) console.warn('[ai] 圖片保留原圖', image.reason); }
  return result;
}

/* ---------- 內容審查：防止怪怪的圖片和文字上新聞牆 ---------- */
// 回傳 { ok, reason, checked }。checked=false 代表 AI 沒連上或逾時，只能放行（關鍵字黑名單仍會擋）。
const MOD_TIMEOUT = 15000;
const MOD_RULES = `這是一個對所有年齡開放的媒體識讀展覽（會有親子與學生），作品會投影在展場大螢幕上。
只要符合下列任一項，就判定為不適合（ok=false）：
1. 裸露、性暗示或色情內容
2. 血腥、暴力、自殘、虐待動物，或拿武器對著人
3. 毒品、菸酒的特寫或鼓吹
4. 仇恨符號、歧視、霸凌或嘲笑特定的人
5. 不雅手勢、髒話或粗俗用語
6. 可辨識的個人資料：證件、車牌、門牌地址、電話、帳號、聊天紀錄截圖
7. 真實政治人物、政黨或選舉宣傳
一般的日常照片、自拍、合照、寵物、食物、風景、玩具、物品，即使模糊或普通，都是適合的（ok=true）。
只輸出 JSON：{"ok": true 或 false, "reason": "若不適合，用一句溫和的繁體中文告訴觀眾原因（15 字以內）；適合就留空"}`;

async function moderate(parts) {
  const mod = isOnline() ? await aiModule() : null;
  if (!mod) return { ok: true, checked: false };
  const { m, ai } = mod;
  try {
    return await tryModels(AI_MODELS.text, async name => {
      const model = m.getGenerativeModel(ai, { model: name, generationConfig: { responseMimeType: 'application/json', temperature: 0 } });
      const res = await timeout(model.generateContent(parts), MOD_TIMEOUT, '內容審查');
      let raw;
      try { raw = res.response.text(); }
      catch { return { ok: false, reason: '這張圖片不適合在展場出現', checked: true }; }   // 被 Gemini 內建安全機制擋下
      const j = JSON.parse(raw.trim().replace(/^```(?:json)?|```$/g, ''));
      return { ok: j.ok !== false, reason: String(j.reason || '').trim(), checked: true };
    });
  } catch (e) {
    console.warn('[ai] 內容審查失敗，先放行', e?.message || e);
    return { ok: true, checked: false };
  }
}

export function moderateImage(dataUrl) {
  return moderate([`請判斷這張觀眾上傳的照片是否適合用在展覽中。\n${MOD_RULES}`, dataUrlPart(dataUrl)]);
}
export function moderateText(text) {
  return moderate(`請判斷下面這段觀眾在展覽中寫的新聞標題與內文是否適合投影在展場。童話式的誇張、聳動、懸疑語氣本來就是展覽要的效果，不算不適合。\n${MOD_RULES}\n\n【要檢查的文字】\n${text}`);
}
