// 假的 AI 生成。之後接真的 AI 時，只要把 generateNews 換成呼叫 Cloud Function，
// 回傳同樣格式 { title, copy, image } 就好，畫面完全不用改。

const pick = (arr, i) => arr[i % arr.length];

/**
 * @param {object} p
 * @param {object} p.scene     圖庫項目（story、hook、scene）
 * @param {object} p.style     風格項目，或自訂 { label, custom: true }
 * @param {object} p.emotion   情緒項目，或自訂 { label, custom: true }
 * @param {string} p.image     觀眾選的圖（dataURL 或 null）
 * @param {number} p.attempt   第幾次生成，用來產生不同版本
 */
export async function generateNews({ scene, style, emotion, image, attempt = 0 }) {
  await new Promise(r => setTimeout(r, 2600 + Math.random() * 1200));   // 模擬 AI 等待時間

  const prefix = style.custom ? `【${style.label}】` : pick(style.prefixes, attempt);
  const tail = emotion.custom ? `，${emotion.label}！` : pick(emotion.tails, attempt);
  const hook = scene?.hook ?? '王國驚傳離奇事件';
  const title = `${prefix}${hook}${tail}`;

  const opener = scene?.scene ?? '根據觀眾提供的照片，王國某處近日發生一起離奇事件';
  const line = emotion.custom ? `不少民眾對此感到${emotion.label}。` : emotion.line;
  const copy = `${opener}。${line}究竟是意外巧合，還是另有隱情？事件真相仍待進一步了解。`;

  // 圖片：真的 AI 會回傳轉成童話風格的新圖；假資料先沿用原圖，畫面上用濾鏡示意
  return { title, copy, image };
}
