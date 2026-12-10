// 第二區的內容把關：防止怪怪的圖片和文字上新聞牆
//   第一層：關鍵字黑名單（不用連網，觀眾自己打的字一律先過這關）
//   第二層：AI 審查（ai.js 的 moderateImage／moderateText），連不上 AI 時只靠第一層
//   第三層：遙控器頁的「新聞牆管理」，工作人員可以手動隱藏作品
// 名單可以自己增減：一行一個詞，比對時會忽略空白、標點、大小寫。

const BLOCK = `
幹你娘 幹您娘 幹林娘 幹拎娘 操你媽 操你 肏 草泥馬 靠北 靠杯 靠腰 機掰 雞掰 機巴 雞巴 屌 懶叫 卵叫 他媽的 你媽的 媽的
王八蛋 賤人 賤貨 婊子 破麻 北七 白癡 白痴 智障 腦殘 低能 廢物 垃圾人 去死 死全家 滾蛋
做愛 性交 打炮 約炮 口交 肛交 自慰 打手槍 色情 A片 AV女優 裸照 裸體 露點 陰莖 陰道 奶子 巨乳 胸部好大 強姦 強暴 性侵 雞姦
自殺 自殘 割腕 跳樓 上吊 吸毒 大麻 安非他命 K他命 海洛因
支那 黑鬼 台巴子 死gay 娘炮 人妖
fuck fck fuk shit bitch dick pussy porn sex nude nigger nigga faggot retard kys
`.trim().split(/\s+/);

// 正規化：去掉空白、標點、零寬字元，英文轉小寫，全形英數轉半形
const norm = s => String(s ?? '')
  .normalize('NFKC')
  .toLowerCase()
  .replace(/[\s​-‍﻿]/g, '')
  .replace(/[!-/:-@[-`{-~、，。！？；：「」『』（）《》〈〉…—～·•＊＿]/g, '');

const WORDS = BLOCK.map(norm).filter(Boolean);

/** 檢查文字是否含黑名單詞。回傳 { ok, word } */
export function checkText(...texts) {
  const t = norm(texts.join(' '));
  const word = WORDS.find(w => t.includes(w));
  return word ? { ok: false, word } : { ok: true };
}

export const BLOCK_MESSAGE = '這段文字可能有不適合在展場出現的用詞，換個說法試試看吧！';
