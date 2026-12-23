// Lettering for signs: ink masks drawn into one atlas (red channel black ink, green channel red ink).
// Upper third: the notice for the roofed board. Below it: 2 x 16 labels of 512 x 64.
import * as THREE from 'three';
import { rng } from '../../core/rng.js';

const W = 1024, H = 1536, MINCHO = '"Yu Mincho","Hiragino Mincho ProN","Noto Serif JP","MS Mincho",serif', LATIN = '"Segoe UI","Helvetica Neue",Arial,sans-serif';
export const PLACES = { 'Cedar Lane': '杉の道', 'Leaf Fork': '木の葉辻', 'Maple Lane': 'もみじ道', 'Old Bridge': '古木橋', 'Hill Lane': '坂上道', 'Shrine': '狐森神社', 'Ford': '浅瀬渡し', 'Bamboo Grove': '青竹林', 'Ridge Road': '尾根道', 'High Ridge': '雲見峰', 'Lookout': '遠見台' };
const DIGITS = '〇一二三四五六七八九', kanji = n => (n < 10 ? DIGITS[n] : (n >= 20 ? DIGITS[Math.floor(n / 10)] : '') + '十' + (n % 10 ? DIGITS[n % 10] : ''));

/** Collects labels while props are placed, texture() draws them. */
export class SignText {
  constructor() { this.rows = new Map(); }
  row(text) { if (text == null) return -1; if (!this.rows.has(text) && this.rows.size < 32) this.rows.set(text, this.rows.size); return this.rows.get(text) ?? -1; }
  texture() {
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.textBaseline = 'middle'; g.lineCap = g.lineJoin = 'round';
    this.notice(g); for (const [text, i] of this.rows) this.label(g, text, (i & 1) * 512, H - 64 - (i >> 1) * 64);
    const src = g.getImageData(0, 0, W, H).data, d = new Uint8Array(W * H * 2); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const a = (y * W + x) * 4, b = ((H - 1 - y) * W + x) * 2; d[b] = src[a]; d[b + 1] = src[a + 1]; }
    const t = new THREE.DataTexture(d, W, H, THREE.RGFormat); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 8; t.unpackAlignment = 1; t.needsUpdate = true; return t;
  }
  label(g, text, x, y) {
    g.save(); g.beginPath(); g.rect(x, y, 512, 64); g.clip(); g.fillStyle = '#f00'; const jp = PLACES[text];
    const column = typeof text === 'number' ? `${kanji(text)}里` : text[0] === '|' ? text.slice(1) : null; // written top to bottom, the plate is turned by 90 degrees
    if (column) { g.textAlign = 'center'; g.font = `700 52px ${MINCHO}`; const step = typeof text === 'number' ? 92 : 62; [...column].forEach((q, i) => { g.save(); g.translate(x + 506 - step * (i + 0.6), y + 32); g.rotate(Math.PI / 2); g.fillText(q, 0, 2); g.restore(); }); }
    else if (jp) { g.textAlign = 'left'; g.font = `700 45px ${MINCHO}`; g.fillText(jp, x + 22, y + 34); const w = g.measureText(jp).width; g.font = `600 27px ${LATIN}`; g.fillText(text, x + 22 + w + 26, y + 37, 512 - w - 70); }
    else { g.textAlign = 'center'; g.font = `600 38px ${LATIN}`; g.fillText(String(text), x + 256, y + 35, 480); }
    g.restore();
  }
  /** Hand-inked map of the forest with a title column, as wide as the board. */
  notice(g) {
    const r = rng(12); g.save(); g.fillStyle = '#c00'; g.strokeStyle = '#c00'; g.textAlign = 'center';
    g.font = `700 74px ${MINCHO}`; [...'木漏れ日の森'].forEach((q, i) => g.fillText(q, 930, 58 + i * 78)); g.font = `600 25px ${LATIN}`; g.save(); g.translate(862, 250); g.rotate(Math.PI / 2); g.fillText('KOMOREBI NO MORI', 0, 0); g.restore();
    g.font = `600 27px ${MINCHO}`; ['火の用心', '静かに走ること', '灯籠を十二さがせ', '獣道に入らぬこと'].forEach((s, k) => [...s].forEach((q, i) => g.fillText(q, 806 - k * 46, 46 + i * 31)));
    const path = (P, w) => { g.lineWidth = w; g.beginPath(); g.moveTo(...P[0]); for (let i = 1; i < P.length - 1; i++) g.quadraticCurveTo(...P[i], (P[i][0] + P[i + 1][0]) / 2, (P[i][1] + P[i + 1][1]) / 2); g.lineTo(...P[P.length - 1]); g.stroke(); };
    path([[330, 480], [320, 400], [345, 330], [318, 262]], 9); path([[318, 262], [262, 222], [176, 262], [120, 214], [52, 196], [84, 104], [150, 60], [290, 52], [430, 60], [545, 90], [560, 170], [470, 200], [400, 230], [318, 262]], 7); path([[318, 262], [400, 250], [480, 300], [560, 290], [590, 360], [500, 420], [420, 440], [330, 470]], 7); path([[90, 190], [60, 280], [110, 360], [210, 380], [270, 440], [330, 470]], 7);
    g.lineWidth = 3; for (let i = 0; i < 90; i++) { const x = r.range(30, 610), y = r.range(30, 480), s = r.range(7, 12); g.beginPath(); g.moveTo(x, y - s); g.lineTo(x - s * 0.6, y + s * 0.5); g.lineTo(x + s * 0.6, y + s * 0.5); g.closePath(); g.moveTo(x, y + s * 0.5); g.lineTo(x, y + s); g.stroke(); }
    g.fillStyle = '#0f0'; g.beginPath(); g.arc(326, 300, 11, 0, 7); g.fill(); g.strokeStyle = '#0c0'; g.lineWidth = 6; for (const [x, y] of [[498, 236]]) { g.beginPath(); g.moveTo(x - 20, y - 16); g.lineTo(x + 20, y - 16); g.moveTo(x - 15, y - 6); g.lineTo(x + 15, y - 6); g.moveTo(x - 11, y - 16); g.lineTo(x - 13, y + 18); g.moveTo(x + 11, y - 16); g.lineTo(x + 13, y + 18); g.stroke(); }
    g.strokeRect(700, 372, 84, 84); g.font = `700 34px ${MINCHO}`; [...'狐森之印'].forEach((q, i) => g.fillText(q, 762 - (i >> 1) * 40, 394 + (i & 1) * 40)); g.restore();
  }
}

// Lit signs of the town. Upper half: 16 wide boards of 256 x 128. Lower half: 13 tall ones of 128 x 256 and three fronts of vending machines.
// All names are made up. [text, small text, ground, ink, trim]
const GOTHIC = '"Hiragino Kaku Gothic StdN","Hiragino Sans","Yu Gothic","Noto Sans JP","Noto Sans CJK JP","Meiryo",sans-serif';
const WIDE_SIGNS = [['ラーメン', '雷神軒', '#c8140c', '#fff3c4', '#ffd23a'], ['居酒屋', 'かみなり', '#1a0f0a', '#ffb84a', '#d8301a'], ['喫茶', 'KISSA HAZE', '#3b2113', '#ffe2a8', '#e0a040'], ['雷神', 'RAIJIN GARAGE', '#0d0d12', '#ff4a26', '#ffffff'], ['寿司', '波の音', '#f4ecd8', '#12265e', '#c81e14'], ['たばこ', 'OPEN', '#e8e4da', '#c01818', '#1d4fae'], ['カラオケ', 'SING 24H', '#5a1296', '#ffe94a', '#ff4fb0'], ['くすり', 'PHARMACY', '#f6faf4', '#0d7a3c', '#0d7a3c'],
  ['中古車', 'KAZE MOTORS', '#ffd400', '#111111', '#d01010'], ['焼鳥', '炭火', '#1c1210', '#ff6a2a', '#ff6a2a'], ['書店', 'BOOKS', '#0e4a8c', '#ffffff', '#ffffff'], ['銭湯', '富士の湯', '#0f6fa8', '#ffffff', '#9fe0ff'], ['電器', 'DENKI HALL', '#f2f2f2', '#e0451a', '#1a57c0'], ['酒', '地酒 蔵元', '#f3ead2', '#1a1a1a', '#b01c14'], ['うどん', 'てつや', '#123a26', '#fff6d8', '#e8c060'], ['ゲーム', 'GAME CENTER', '#10103a', '#4af0ff', '#ff3aa8']];
const TALL_SIGNS = [['ラーメン', '#d01a10', '#fff6d0'], ['スナック', '#2a0838', '#ff62c0'], ['雷神', '#0c0c10', '#ff5a2a'], ['居酒屋', '#fff0c8', '#b81810'], ['カラオケ', '#0a1c5c', '#5af0ff'], ['ホテル', '#0a2a30', '#6affd0'], ['麻雀', '#0f4a28', '#ffe27a'], ['質屋', '#f7f3e6', '#12327a'], ['バー', '#14060c', '#ff3a6a'], ['寿司', '#143a7c', '#ffffff'], ['占い', '#3a0d6a', '#ffd8ff'], ['整体', '#f4f8f4', '#107a50'], ['カフェ', '#442614', '#ffdf9a']];
export function signAtlas() {
  const c = document.createElement('canvas'); c.width = c.height = 1024; const g = c.getContext('2d'), r = rng(77); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  const fit = (text, size, max, w = 900) => { g.font = `${w} ${size}px ${GOTHIC}`; const m = g.measureText(text).width; if (m > max) g.font = `${w} ${size * max / m}px ${GOTHIC}`; };
  WIDE_SIGNS.forEach(([a, b, ground, ink, trim], i) => {
    const x = (i % 4) * 256, y = (i >> 2) * 128; g.fillStyle = ground; g.fillRect(x, y, 256, 128); g.strokeStyle = trim; g.lineWidth = 5; g.strokeRect(x + 8, y + 8, 240, 112);
    g.fillStyle = ink; fit(a, 74, 216); g.fillText(a, x + 128, y + 54); g.fillStyle = trim; fit(b, 22, 200, 700); g.fillText(b, x + 128, y + 104);
  });
  TALL_SIGNS.forEach(([a, ground, ink], i) => {
    const x = (i % 8) * 128, y = 512 + (i >> 3) * 256, q = [...a], step = 224 / q.length, size = Math.min(92, step * 1.02); g.fillStyle = ground; g.fillRect(x, y, 128, 256); g.strokeStyle = ink; g.lineWidth = 4; g.strokeRect(x + 7, y + 7, 114, 242); g.fillStyle = ink; g.font = `900 ${size}px ${GOTHIC}`;
    q.forEach((s, j) => { const cy = y + 16 + (j + 0.5) * step; g.save(); g.translate(x + 64, cy); if (s === 'ー') g.rotate(Math.PI / 2); g.fillText(s, 0, 3); g.restore(); });
  });
  for (let i = 0; i < 3; i++) { // rows of cans behind glass, price buttons, the slot below
    const x = (5 + i) * 128, y = 768; g.fillStyle = ['#b8100c', '#e8ecee', '#0c2f9c'][i]; g.fillRect(x, y, 128, 256); g.fillStyle = '#eef6ff'; g.fillRect(x + 9, y + 24, 110, 138);
    for (let row = 0; row < 3; row++) for (let n = 0; n < 7; n++) { const px = x + 13 + n * 15, py = y + 29 + row * 45; g.fillStyle = `hsl(${Math.floor(r() * 12) * 30} ${r() < 0.2 ? 5 : 80}% ${35 + r() * 25}%)`; g.fillRect(px, py, 11, 29); g.fillStyle = '#fff'; g.fillRect(px + 2, py + 10, 7, 7); g.fillStyle = '#20c060'; g.fillRect(px + 2, py + 33, 7, 4); }
    g.fillStyle = i === 1 ? '#c01818' : '#fff'; g.font = `900 17px ${GOTHIC}`; g.fillText('つめた〜い', x + 64, y + 13); g.fillStyle = '#16181c'; g.fillRect(x + 78, y + 172, 38, 34); g.fillRect(x + 12, y + 216, 104, 26);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 8; return t;
}
