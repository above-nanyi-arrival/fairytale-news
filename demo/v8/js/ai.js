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
function textPrompt({ scene, style, emotion }) {
  const topic = scene
    ? `附上的插畫是童話「${scene.story}」，畫面元素：${scene.keywords}。可參考的情節：${scene.scene}。新聞要描述插畫裡看得到的角色與場景。`
    : `附上的是觀眾上傳的照片。請先仔細看照片裡「真的出現」的主角（人、動物或物品）、動作和場景，新聞必須以這些內容為主角：例如照片是一隻坐在牆邊的貓，就寫成童話王國裡一隻貓的事件。不要編造照片裡沒有的主角。照片中若有真實人物，一律寫成童話角色，不要猜測他是誰。`;
  return `你是「童話王國新聞台」的記者，這是一個媒體識讀互動展覽。請依照下列設定，寫一則「刻意聳動」的童話新聞，讓觀眾體會標題與情緒如何影響判斷。

素材：${topic}
標題風格：${style.label}${style.desc ? `（${style.desc}）` : ''}
情緒形容詞：${emotion.label}${emotion.desc ? `（${emotion.desc}）` : ''}

規則：
- 使用繁體中文（台灣用語）。
- 標題 18–32 字，要明顯帶出「${style.label}」的寫法和「${emotion.label}」的情緒，可以用驚嘆號、問號。
- 內文 70–110 字，像新聞導言，內容必須是童話世界裡的虛構事件。
- 只能出現童話角色與童話地點，不可提到真實人物、真實地名、政黨、宗教或真實事件。
- 不要血腥暴力、歧視或成人內容。
- 只輸出 JSON：{"title": "...", "copy": "..."}`;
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

const IMAGE_PROMPT = `Redraw the FIRST image as a fairy-tale illustration in the exact art style of the SECOND image:
soft 3D clay / vinyl toy look, chibi proportions with big heads, smooth matte surfaces, gentle studio lighting,
muted warm colors, a plain light cream background. Keep the composition, poses and number of subjects from the
first image, and turn people into cute storybook characters. Do not add any text, letters, logos or watermarks.`;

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
