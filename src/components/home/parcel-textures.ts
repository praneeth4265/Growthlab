import { CanvasTexture, SRGBColorSpace } from 'three';

/** Everything printed on a carton: board, tape and labels, drawn once per parcel. */

const PX = 400; // texture pixels per scene unit
const KRAFT = '#bd8c58';
const TAPE = '#d3ad7c';
const INK = '#1c1714';
const RED = '#b5161b';

export interface ParcelPrint {
  to: string;
  city: string;
  payment: 'COD' | 'Prepaid';
  returned: boolean;
  price: string;
  returnCost: string;
  brand: string;
}

/** Small seeded generator, so a parcel looks the same every time it is drawn. */
function rng(seed: number) {
  let s = seed * 7919 + 17;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

function board(w: number, h: number, seed: number) {
  const c = document.createElement('canvas');
  c.width = Math.round(w * PX);
  c.height = Math.round(h * PX);
  const g = c.getContext('2d')!;
  const r = rng(seed);
  g.fillStyle = KRAFT;
  g.fillRect(0, 0, c.width, c.height);
  // Corrugation showing through, then loose fibres.
  for (let x = 0; x < c.width; x += 7) {
    g.fillStyle = `rgba(80,45,15,${0.02 + r() * 0.03})`;
    g.fillRect(x, 0, 3, c.height);
  }
  for (let i = 0; i < 900; i++) {
    g.strokeStyle = r() > 0.5 ? `rgba(255,232,200,${r() * 0.16})` : `rgba(70,38,12,${r() * 0.16})`;
    g.lineWidth = 0.6 + r();
    const x = r() * c.width;
    const y = r() * c.height;
    const a = r() * Math.PI;
    const l = 3 + r() * 12;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
    g.stroke();
  }
  return { c, g, r };
}

function tape(g: CanvasRenderingContext2D, W: number, H: number) {
  const t = 58;
  g.fillStyle = TAPE;
  g.fillRect(W / 2 - t / 2, 0, t, H);
  g.fillStyle = 'rgba(255,255,255,0.22)';
  g.fillRect(W / 2 - t / 2 + 6, 0, 7, H);
  g.fillStyle = 'rgba(70,38,12,0.3)';
  g.fillRect(W / 2 - 1, 0, 1.5, H);
}

function barcode(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: () => number) {
  g.fillStyle = INK;
  let cx = x;
  while (cx < x + w) {
    const bar = 1.5 + Math.floor(r() * 3) * 1.6;
    g.fillRect(cx, y, Math.min(bar, x + w - cx), h);
    cx += bar + 1.8 + Math.floor(r() * 3) * 1.4;
  }
}

function finish(c: HTMLCanvasElement) {
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** The address side: what the brand sees when the order ships. */
export function frontTexture(w: number, h: number, p: ParcelPrint, font: string, seed: number) {
  const { c, g, r } = board(w, h, seed);
  const [W, H] = [c.width, c.height];
  tape(g, W, H);
  const lw = W * 0.72;
  const lh = Math.min(H * 0.66, lw * 0.82);
  g.save();
  g.translate(W / 2 + (r() - 0.5) * 14, H / 2 + (r() - 0.5) * 12);
  g.rotate((r() - 0.5) * 0.07);
  g.translate(-lw / 2, -lh / 2);
  g.shadowColor = 'rgba(40,20,5,0.35)';
  g.shadowBlur = 5;
  g.shadowOffsetY = 2;
  g.fillStyle = '#fbfaf8';
  g.fillRect(0, 0, lw, lh);
  g.shadowColor = 'transparent';
  const pad = lw * 0.07;
  g.fillStyle = INK;
  g.textBaseline = 'top';
  g.font = `600 ${lw * 0.082}px ${font}`;
  g.fillText(p.brand, pad, pad * 0.9);
  g.fillRect(pad, lh * 0.235, lw - pad * 2, 2);
  g.font = `700 ${lw * 0.15}px ${font}`;
  g.fillText(p.to, pad, lh * 0.28);
  g.font = `500 ${lw * 0.09}px ${font}`;
  g.fillText(p.city, pad, lh * 0.49);
  barcode(g, pad, lh * 0.7, lw * 0.5, lh * 0.2, r);
  if (p.payment === 'COD') g.fillRect(lw * 0.63, lh * 0.7, lw * 0.3, lh * 0.2);
  g.fillStyle = p.payment === 'COD' ? '#fbfaf8' : INK;
  g.font = `700 ${lw * (p.payment === 'COD' ? 0.115 : 0.082)}px ${font}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(p.payment, lw * 0.78, lh * 0.805);
  g.restore();
  return finish(c);
}

/** The other side: what actually happened to it. */
export function backTexture(w: number, h: number, p: ParcelPrint, font: string, seed: number) {
  const { c, g } = board(w, h, seed + 50);
  const [W, H] = [c.width, c.height];
  tape(g, W, H);
  const lw = W * 0.8;
  const lh = Math.min(H * 0.6, lw * 0.7);
  g.save();
  g.translate(W / 2, H / 2);
  g.rotate(p.returned ? -0.05 : 0.02);
  g.translate(-lw / 2, -lh / 2);
  g.fillStyle = p.returned ? RED : '#fbfaf8';
  g.shadowColor = 'rgba(40,20,5,0.35)';
  g.shadowBlur = 5;
  g.shadowOffsetY = 2;
  g.fillRect(0, 0, lw, lh);
  g.shadowColor = 'transparent';
  g.fillStyle = p.returned ? '#fff' : INK;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `750 ${lw * 0.165}px ${font}`;
  g.fillText(p.returned ? 'Came back' : 'Delivered', lw / 2, lh * 0.36);
  g.font = `550 ${lw * 0.105}px ${font}`;
  g.fillText(p.returned ? `Cost ${p.returnCost}` : `Paid ${p.price}`, lw / 2, lh * 0.7);
  g.restore();
  return finish(c);
}

/** Plain board for the four remaining sides, with the "this way up" arrows. */
export function sideTexture(kind: 'side' | 'lid') {
  const { c, g } = board(1, 1, kind === 'lid' ? 91 : 73);
  if (kind === 'lid') tape(g, PX, PX);
  else {
    g.fillStyle = 'rgba(50,25,8,0.72)';
    for (const x of [PX * 0.36, PX * 0.64]) {
      g.beginPath();
      g.moveTo(x, PX * 0.55);
      g.lineTo(x - 26, PX * 0.67);
      g.lineTo(x + 26, PX * 0.67);
      g.fill();
      g.fillRect(x - 8, PX * 0.67, 16, 52);
    }
    g.fillRect(PX * 0.26, PX * 0.85, PX * 0.48, 7);
  }
  return finish(c);
}

/** A carton in the campaign chute: whose campaign it is, and what is going on. */
export function campaignTexture(w: number, h: number, p: { brand: string; title: string; number: number }, font: string) {
  const { c, g, r } = board(w, h, p.number + 200);
  const [W, H] = [c.width, c.height];
  tape(g, W, H);
  const [lw, lh] = [W * 0.86, H * 0.72];
  g.save();
  g.translate(W / 2 + (r() - 0.5) * 10, H / 2);
  g.rotate((r() - 0.5) * 0.045);
  g.translate(-lw / 2, -lh / 2);
  g.shadowColor = 'rgba(40,20,5,0.35)';
  g.shadowBlur = 5;
  g.shadowOffsetY = 2;
  g.fillStyle = '#fbfaf8';
  g.fillRect(0, 0, lw, lh);
  g.shadowColor = 'transparent';
  const pad = lw * 0.06;
  g.fillStyle = INK;
  g.textBaseline = 'top';
  g.font = `550 ${lw * 0.066}px ${font}`;
  g.fillText(p.brand, pad, pad * 0.9);
  g.fillRect(pad, lh * 0.21, lw - pad * 2, 2);
  g.font = `700 ${lw * 0.128}px ${font}`;
  // Two lines at most: break at the space nearest the middle when the title is wide.
  const lines = g.measureText(p.title).width > lw - pad * 2 ? halve(p.title) : [p.title];
  lines.forEach((line, i) => g.fillText(line, pad, lh * 0.265 + i * lw * 0.13));
  barcode(g, pad, lh * 0.77, lw * 0.42, lh * 0.15, r);
  g.textAlign = 'right';
  g.fillStyle = RED;
  g.font = `750 ${lw * 0.15}px ${font}`;
  g.fillText(String(p.number), lw - pad, lh * 0.745);
  g.restore();
  return finish(c);
}

function halve(text: string): string[] {
  const mid = text.length / 2;
  const spaces = [...text.matchAll(/ /g)].map(m => m.index);
  const at = spaces.sort((a, b) => Math.abs(a - mid) - Math.abs(b - mid))[0];
  return at === undefined ? [text] : [text.slice(0, at), text.slice(at + 1)];
}
