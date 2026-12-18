export interface ClothStats {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  w: number;
  h: number;
  cx: number;
  cy: number;
  topY: number;
  botY: number;
  neckX: number;
  shoulderW: number;
  torsoW: number;
  hemW: number;
  hemX: number;
  avgLum: number;
}

export interface CustomGarmentState {
  src: string;
  base: string;
  orig: string;
  mask: string;
  clothMask: string;
  clothOverlay: string;
  clothArr: Uint8Array | null;
  clothW: number;
  clothH: number;
  clothStats: ClothStats | null;
  w: number;
  h: number;
  x: number;
  y: number;
  s: number;
  r: number;
  f: number;
  tol: number;
  tint: string;
  tintAmt: number;
}

export type CropShapeId =
  | 'rect'
  | 'round'
  | 'oval'
  | 'shield'
  | 'arch'
  | 'dome'
  | 'vneck'
  | 'diamond'
  | 'hex'
  | 'heart'
  | 'star'
  | 'poly';

export type BlendModeId = 'normal' | 'multiply' | 'soft-light' | 'screen' | 'overlay';

export interface StudioLayerItem {
  id: number;
  t: 'img' | 'txt' | 'acc' | 'trim' | 'part';
  x: number;
  y: number;
  s: number;
  r: number;
  o: number;
  f: number;
  fv?: number;
  locked: boolean;
  pinned: boolean;
  clip: string | null;
  cz?: string | null;
  // img
  src?: string;
  orig?: string;
  tol?: number;
  w?: number;
  h?: number;
  shape?: CropShapeId;
  cadj?: number;
  poly?: [number, number][] | null;
  cl?: number;
  cr?: number;
  ct?: number;
  cb?: number;
  blend?: BlendModeId;
  // txt
  v?: string;
  c?: string;
  font?: string;
  // acc
  k?: string;
  // trim
  kind?: string;
  label?: string;
  opt?: string;
  len?: number;
  bend?: number;
  cnt?: number;
  // garment parts (pockets, necklines, plackets, cuffs)
  partId?: string;
  partAccent?: string;
}

export interface PlacedVarsityTrim {
  zone: string;
  label: string;
  kind: string;
  zsel?: number;
}

export function isSkin(r: number, g: number, b: number): boolean {
  if (r <= 95 || g <= 40 || b <= 20) return false;
  const mx = Math.max(r, g, b);
  const mn = Math.min(r, g, b);
  if (mx - mn <= 15 || Math.abs(r - g) <= 15 || r <= g || r <= b) return false;
  const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
  const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;
  return cb >= 77 && cb <= 127 && cr >= 133 && cr <= 173;
}

export function clDiff(
  r1: number,
  g1: number,
  b1: number,
  r2: number,
  g2: number,
  b2: number
) {
  const l1 = (r1 + g1 + b1) / 3;
  const l2 = (r2 + g2 + b2) / 3;
  const dr = r1 - l1 - (r2 - l2);
  const dg = g1 - l1 - (g2 - l2);
  const db = b1 - l1 - (b2 - l2);
  return { ch: Math.sqrt(dr * dr + dg * dg + db * db), lum: Math.abs(l1 - l2) };
}

export function finalizeClothFromArr(
  d: Uint8ClampedArray,
  w: number,
  h: number,
  arr: Uint8Array,
  cgW: number,
  cgH: number
): { mask: string; overlay: string; stats: ClothStats } {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const cx = cv.getContext('2d')!;
  const id = cx.createImageData(w, h);
  const out = id.data;

  const cvO = document.createElement('canvas');
  cvO.width = w;
  cvO.height = h;
  const cxO = cvO.getContext('2d')!;
  const idO = cxO.createImageData(w, h);
  const outO = idO.data;

  let x0 = w;
  let y0 = h;
  let x1 = 0;
  let y1 = 0;
  let cnt = 0;
  let lumSum = 0;

  for (let i = 0; i < w * h; i++) {
    const p = i * 4;
    const on = arr[i] && d[p + 3] > 24;
    if (on) {
      out[p] = 255;
      out[p + 1] = 255;
      out[p + 2] = 255;
      out[p + 3] = 255;
      outO[p] = 224;
      outO[p + 1] = 62;
      outO[p + 2] = 45;
      outO[p + 3] = 175;
      const x = i % w;
      const y = (i - x) / w;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
      cnt++;
      lumSum += (d[p] + d[p + 1] + d[p + 2]) / 3;
    } else {
      out[p] = 0;
      out[p + 1] = 0;
      out[p + 2] = 0;
      out[p + 3] = 255;
      outO[p + 3] = 0;
    }
  }
  cx.putImageData(id, 0, 0);
  cxO.putImageData(idO, 0, 0);
  if (cnt < 20) {
    x0 = 0;
    y0 = 0;
    x1 = w - 1;
    y1 = h - 1;
    lumSum = 200 * Math.max(1, cnt);
  }

  const rowSpan = (yFrac: number) => {
    const ry = Math.round(y0 + (y1 - y0) * yFrac);
    let lx = w;
    let rx = 0;
    let found = 0;
    for (let xx = x0; xx <= x1; xx++) {
      if (arr[ry * w + xx]) {
        found++;
        if (xx < lx) lx = xx;
        if (xx > rx) rx = xx;
      }
    }
    return found
      ? { lx, rx, w: rx - lx + 1, cx: (lx + rx) / 2 }
      : { lx: x0, rx: x1, w: x1 - x0 + 1, cx: (x0 + x1) / 2 };
  };

  const shRow = rowSpan(0.14);
  const midRow = rowSpan(0.45);
  const hemRow = rowSpan(0.88);
  const topRow = rowSpan(0.03);

  const toCgX = (px: number) => (px / w - 0.5) * cgW;
  const toCgY = (py: number) => (py / h - 0.5) * cgH;

  const sx0 = toCgX(x0);
  const sx1 = toCgX(x1);
  const sy0 = toCgY(y0);
  const sy1 = toCgY(y1);

  return {
    mask: cv.toDataURL('image/png'),
    overlay: cvO.toDataURL('image/png'),
    stats: {
      minX: sx0,
      maxX: sx1,
      minY: sy0,
      maxY: sy1,
      w: sx1 - sx0,
      h: sy1 - sy0,
      cx: (sx0 + sx1) / 2,
      cy: (sy0 + sy1) / 2,
      topY: sy0,
      botY: sy1,
      neckX: toCgX(topRow.cx),
      shoulderW: (shRow.w / w) * cgW,
      torsoW: (midRow.w / w) * cgW,
      hemW: (hemRow.w / w) * cgW,
      hemX: toCgX(hemRow.cx),
      avgLum: lumSum / Math.max(1, cnt),
    },
  };
}

function computeEdgeMap(d: Uint8ClampedArray, w: number, h: number): Uint8Array {
  const edge = new Uint8Array(w * h);
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const p = (y * w + x) * 4;
      const lL = (d[p - 4] + d[p - 3] + d[p - 2]) / 3;
      const lR = (d[p + 4] + d[p + 5] + d[p + 6]) / 3;
      const lU = (d[p - w * 4] + d[p - w * 4 + 1] + d[p - w * 4 + 2]) / 3;
      const lD = (d[p + w * 4] + d[p + w * 4 + 1] + d[p + w * 4 + 2]) / 3;
      edge[y * w + x] = Math.min(255, Math.abs(lR - lL) + Math.abs(lD - lU));
    }
  }
  return edge;
}

function detectBorderBgMask(
  d: Uint8ClampedArray,
  w: number,
  h: number,
  edge: Uint8Array
): Uint8Array {
  const N = w * h;
  const bgMask = new Uint8Array(N);

  // Per-row background reference from left/right borders + global border chromaticity
  const rowR = new Float32Array(h);
  const rowG = new Float32Array(h);
  const rowB = new Float32Array(h);
  let borderWarmSum = 0;
  let borderCnt = 0;
  for (let y = 0; y < h; y++) {
    let sr = 0;
    let sg = 0;
    let sb = 0;
    let cnt = 0;
    for (let dx = 0; dx < Math.min(6, w); dx++) {
      const pL = (y * w + dx) * 4;
      if (d[pL + 3] >= 20) {
        sr += d[pL];
        sg += d[pL + 1];
        sb += d[pL + 2];
        cnt++;
      }
      const rx = w - 1 - dx;
      const pR = (y * w + rx) * 4;
      if (rx !== dx && d[pR + 3] >= 20) {
        sr += d[pR];
        sg += d[pR + 1];
        sb += d[pR + 2];
        cnt++;
      }
    }
    if (cnt > 0) {
      rowR[y] = sr / cnt;
      rowG[y] = sg / cnt;
      rowB[y] = sb / cnt;
      borderWarmSum += rowR[y] - rowB[y];
      borderCnt++;
    } else if (y > 0) {
      rowR[y] = rowR[y - 1];
      rowG[y] = rowG[y - 1];
      rowB[y] = rowB[y - 1];
    }
  }
  const avgBorderWarm = borderCnt > 0 ? borderWarmSum / borderCnt : 0;

  const st: number[] = [];
  const pushSeed = (x: number, y: number) => {
    const j = y * w + x;
    if (bgMask[j]) return;
    const p = j * 4;
    if (d[p + 3] < 20) {
      bgMask[j] = 1;
      st.push(j);
      return;
    }
    const df = clDiff(d[p], d[p + 1], d[p + 2], rowR[y], rowG[y], rowB[y]);
    if (df.ch <= 14 && df.lum <= 58 && edge[j] < 38) {
      bgMask[j] = 1;
      st.push(j);
    }
  };

  for (let x = 0; x < w; x++) {
    pushSeed(x, 0);
    pushSeed(x, h - 1);
  }
  for (let y = 0; y < h; y++) {
    pushSeed(0, y);
    pushSeed(w - 1, y);
  }

  while (st.length) {
    const j = st.pop()!;
    const px = j % w;
    const py = (j - px) / w;
    const jp = j * 4;
    const nb = [
      px > 0 ? j - 1 : -1,
      px < w - 1 ? j + 1 : -1,
      py > 0 ? j - w : -1,
      py < h - 1 ? j + w : -1,
    ];
    for (let k = 0; k < 4; k++) {
      const nj = nb[k];
      if (nj < 0 || bgMask[nj]) continue;
      const np = nj * 4;
      if (d[np + 3] < 20) {
        bgMask[nj] = 1;
        st.push(nj);
        continue;
      }
      const ny = (nj - (nj % w)) / w;
      const df = clDiff(d[np], d[np + 1], d[np + 2], rowR[ny], rowG[ny], rowB[ny]);
      const stepMax = Math.max(
        Math.abs(d[np] - d[jp]),
        Math.abs(d[np + 1] - d[jp + 1]),
        Math.abs(d[np + 2] - d[jp + 2])
      );
      const warmDiff = Math.abs(d[np] - d[np + 2] - avgBorderWarm);
      // Follow smooth studio backdrop gradients (small step & low edge & matching backdrop hue)
      // while stopping cleanly at garment/mannequin/wood silhouette edges
      if (df.ch <= 11 && warmDiff <= 13 && df.lum <= 88 && stepMax <= 10 && edge[nj] < 24) {
        bgMask[nj] = 1;
        st.push(nj);
      }
    }
  }
  return bgMask;
}

function morphDilate(src: Uint8Array, w: number, h: number, r: number): Uint8Array {
  const N = w * h;
  const tmp = new Uint8Array(N);
  const dst = new Uint8Array(N);
  for (let y = 0; y < h; y++) {
    let run = -r - 1;
    const row = y * w;
    for (let x = 0; x < w + r; x++) {
      if (x < w && src[row + x]) run = x;
      const outX = x - r;
      if (outX >= 0 && run >= outX - r) tmp[row + outX] = 1;
    }
    run = w + r + 1;
    for (let x = w - 1; x >= -r; x--) {
      if (x >= 0 && src[row + x]) run = x;
      const outX = x + r;
      if (outX < w && run <= outX + r) tmp[row + outX] = 1;
    }
  }
  for (let x = 0; x < w; x++) {
    let run = -r - 1;
    for (let y = 0; y < h + r; y++) {
      if (y < h && tmp[y * w + x]) run = y;
      const outY = y - r;
      if (outY >= 0 && run >= outY - r) dst[outY * w + x] = 1;
    }
    run = h + r + 1;
    for (let y = h - 1; y >= -r; y--) {
      if (y >= 0 && tmp[y * w + x]) run = y;
      const outY = y + r;
      if (outY < h && run <= outY + r) dst[outY * w + x] = 1;
    }
  }
  return dst;
}

function morphErode(src: Uint8Array, w: number, h: number, r: number): Uint8Array {
  const inv = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) inv[i] = src[i] ? 0 : 1;
  const dilInv = morphDilate(inv, w, h, r);
  const dst = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) dst[i] = dilInv[i] ? 0 : 1;
  return dst;
}

function fillMaskHoles(mask: Uint8Array, w: number, h: number): Uint8Array {
  const N = w * h;
  const ext = new Uint8Array(N);
  const st: number[] = [];
  const push = (j: number) => {
    if (!mask[j] && !ext[j]) {
      ext[j] = 1;
      st.push(j);
    }
  };
  for (let x = 0; x < w; x++) {
    push(x);
    push((h - 1) * w + x);
  }
  for (let y = 0; y < h; y++) {
    push(y * w);
    push(y * w + (w - 1));
  }
  while (st.length) {
    const j = st.pop()!;
    const px = j % w;
    const py = (j - px) / w;
    if (px > 0) push(j - 1);
    if (px < w - 1) push(j + 1);
    if (py > 0) push(j - w);
    if (py < h - 1) push(j + w);
  }
  const out = new Uint8Array(N);
  for (let i = 0; i < N; i++) out[i] = ext[i] ? 0 : 1;
  return out;
}

function harmonicInpaint(
  d: Uint8ClampedArray,
  w: number,
  h: number,
  validRegion: Uint8Array,
  fillMask: Uint8Array,
  fallbackR: number,
  fallbackG: number,
  fallbackB: number
): Uint8ClampedArray {
  const N = w * h;
  const rBuf = new Float32Array(N);
  const gBuf = new Float32Array(N);
  const bBuf = new Float32Array(N);
  const known = new Uint8Array(N);
  const fillIdx: number[] = [];

  for (let i = 0; i < N; i++) {
    const p = i * 4;
    rBuf[i] = d[p];
    gBuf[i] = d[p + 1];
    bBuf[i] = d[p + 2];
    if (fillMask[i]) {
      fillIdx.push(i);
    } else if (validRegion[i] && d[p + 3] >= 20) {
      known[i] = 1;
    }
  }

  // 1. Onion-peel BFS initialization from clean cloth boundary inward
  let frontier: number[] = [];
  const inFrontier = new Uint8Array(N);
  const nOffsets = [-1, 1, -w, w, -w - 1, -w + 1, w - 1, w + 1];
  const nWeights = [1, 1, 1, 1, 0.5, 0.5, 0.5, 0.5];

  for (let idx = 0; idx < fillIdx.length; idx++) {
    const j = fillIdx[idx];
    const x = j % w;
    const y = (j - x) / w;
    if (x === 0 || x === w - 1 || y === 0 || y === h - 1) continue;
    for (let k = 0; k < 4; k++) {
      if (known[j + nOffsets[k]]) {
        frontier.push(j);
        inFrontier[j] = 1;
        break;
      }
    }
  }

  while (frontier.length > 0) {
    const nextFrontier: number[] = [];
    for (let fi = 0; fi < frontier.length; fi++) {
      const j = frontier[fi];
      const x = j % w;
      const y = (j - x) / w;
      let sr = 0;
      let sg = 0;
      let sb = 0;
      let sw = 0;
      for (let k = 0; k < 8; k++) {
        if ((x === 0 && (k === 0 || k === 4 || k === 6)) || (x === w - 1 && (k === 1 || k === 5 || k === 7))) continue;
        if ((y === 0 && (k === 2 || k === 4 || k === 5)) || (y === h - 1 && (k === 3 || k === 6 || k === 7))) continue;
        const nj = j + nOffsets[k];
        if (known[nj]) {
          const wt = nWeights[k];
          sr += rBuf[nj] * wt;
          sg += gBuf[nj] * wt;
          sb += bBuf[nj] * wt;
          sw += wt;
        }
      }
      if (sw > 0) {
        rBuf[j] = sr / sw;
        gBuf[j] = sg / sw;
        bBuf[j] = sb / sw;
      } else {
        rBuf[j] = fallbackR;
        gBuf[j] = fallbackG;
        bBuf[j] = fallbackB;
      }
      known[j] = 1;
      for (let k = 0; k < 4; k++) {
        if ((x === 0 && k === 0) || (x === w - 1 && k === 1) || (y === 0 && k === 2) || (y === h - 1 && k === 3)) continue;
        const nj = j + nOffsets[k];
        if (fillMask[nj] && !known[nj] && !inFrontier[nj]) {
          inFrontier[nj] = 1;
          nextFrontier.push(nj);
        }
      }
    }
    frontier = nextFrontier;
  }

  // Fallback for any disconnected island inside fillMask
  for (let idx = 0; idx < fillIdx.length; idx++) {
    const j = fillIdx[idx];
    if (!known[j]) {
      rBuf[j] = fallbackR;
      gBuf[j] = fallbackG;
      bBuf[j] = fallbackB;
      known[j] = 1;
    }
  }

  // 2. 28 Gauss-Seidel harmonic diffusion passes (eliminates all seams & directional streaks)
  for (let pass = 0; pass < 28; pass++) {
    const forward = pass % 2 === 0;
    const start = forward ? 0 : fillIdx.length - 1;
    const end = forward ? fillIdx.length : -1;
    const step = forward ? 1 : -1;
    for (let idx = start; idx !== end; idx += step) {
      const j = fillIdx[idx];
      const x = j % w;
      const y = (j - x) / w;
      let sr = 0;
      let sg = 0;
      let sb = 0;
      let sw = 0;
      for (let k = 0; k < 8; k++) {
        if ((x === 0 && (k === 0 || k === 4 || k === 6)) || (x === w - 1 && (k === 1 || k === 5 || k === 7))) continue;
        if ((y === 0 && (k === 2 || k === 4 || k === 5)) || (y === h - 1 && (k === 3 || k === 6 || k === 7))) continue;
        const nj = j + nOffsets[k];
        if (validRegion[nj] || fillMask[nj]) {
          const wt = nWeights[k] * (fillMask[nj] ? 1 : 1.35);
          sr += rBuf[nj] * wt;
          sg += gBuf[nj] * wt;
          sb += bBuf[nj] * wt;
          sw += wt;
        }
      }
      if (sw > 0) {
        rBuf[j] = sr / sw;
        gBuf[j] = sg / sw;
        bBuf[j] = sb / sw;
      }
    }
  }

  // 3. Write back with subtle natural woven cotton micro-texture
  const out = new Uint8ClampedArray(d);
  for (let idx = 0; idx < fillIdx.length; idx++) {
    const j = fillIdx[idx];
    const x = j % w;
    const y = (j - x) / w;
    const p = j * 4;
    const weave =
      Math.sin(x * 1.45) * 0.9 +
      Math.cos(y * 1.35) * 0.9 +
      ((((Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1) + 1) % 1 - 0.5) * 2.2;
    out[p] = Math.max(0, Math.min(255, Math.round(rBuf[j] + weave)));
    out[p + 1] = Math.max(0, Math.min(255, Math.round(gBuf[j] + weave)));
    out[p + 2] = Math.max(0, Math.min(255, Math.round(bBuf[j] + weave)));
  }
  return out;
}

export function detectCloth(
  src: string,
  cgW: number,
  cgH: number
): Promise<{
  mask: string;
  overlay: string;
  stats: ClothStats;
  arr: Uint8Array;
  w: number;
  h: number;
}> {
  return new Promise((res) => {
    const im = new Image();
    im.onload = () => {
      const w = im.width;
      const h = im.height;
      const cv = document.createElement('canvas');
      cv.width = w;
      cv.height = h;
      const cx = cv.getContext('2d')!;
      cx.drawImage(im, 0, 0);
      const d = cx.getImageData(0, 0, w, h).data;
      const N = w * h;
      const edge = computeEdgeMap(d, w, h);
      const bgMask = detectBorderBgMask(d, w, h, edge);

      type Bucket = { n: number; r: number; g: number; b: number };
      let cnt: Record<string, Bucket> = {};
      let best: Bucket | null = null;
      let bc = 0;
      let samples: number[] = [];

      const scanBox = (allowSkin: boolean) => {
        cnt = {};
        best = null;
        bc = 0;
        samples = [];
        for (let y = Math.round(h * 0.22); y < Math.round(h * 0.68); y += 3) {
          for (let x = Math.round(w * 0.33); x < Math.round(w * 0.67); x += 3) {
            const j = y * w + x;
            const p = j * 4;
            if (bgMask[j] || d[p + 3] < 128) continue;
            if (!allowSkin && isSkin(d[p], d[p + 1], d[p + 2])) continue;
            const q = `${d[p] >> 4},${d[p + 1] >> 4},${d[p + 2] >> 4}`;
            const e = (cnt[q] = cnt[q] || { n: 0, r: 0, g: 0, b: 0 });
            e.n++;
            e.r += d[p];
            e.g += d[p + 1];
            e.b += d[p + 2];
            samples.push(j);
            if (e.n > bc) {
              bc = e.n;
              best = e;
            }
          }
        }
      };

      scanBox(false);
      if (!best) scanBox(true);

      const arr = new Uint8Array(N);
      if (best) {
        const bBest = best as Bucket;
        const R0 = bBest.r / bBest.n;
        const G0 = bBest.g / bBest.n;
        const B0 = bBest.b / bBest.n;
        const st: number[] = [];
        samples.forEach((j) => {
          const p = j * 4;
          const df = clDiff(d[p], d[p + 1], d[p + 2], R0, G0, B0);
          if (df.ch <= 20 && df.lum <= 50 && !arr[j]) {
            arr[j] = 1;
            st.push(j);
          }
        });
        const grow = () => {
          while (st.length) {
            const j = st.pop()!;
            const px = j % w;
            const py = (j - px) / w;
            const nb = [
              px > 0 ? j - 1 : -1,
              px < w - 1 ? j + 1 : -1,
              py > 0 ? j - w : -1,
              py < h - 1 ? j + w : -1,
            ];
            for (let k = 0; k < 4; k++) {
              const nj = nb[k];
              if (nj < 0 || arr[nj] || bgMask[nj]) continue;
              const np = nj * 4;
              if (d[np + 3] < 24) continue;
              const df2 = clDiff(d[np], d[np + 1], d[np + 2], R0, G0, B0);
              if (
                ((df2.ch <= 22 && df2.lum <= 96) || (df2.ch <= 11 && df2.lum <= 115)) &&
                (edge[nj] < 85 || df2.ch <= 12)
              ) {
                arr[nj] = 1;
                st.push(nj);
              }
            }
          }
        };
        grow();

        // Capture disconnected lower sleeve cuffs / hem panels separated by contrasting bands
        let x0 = w;
        let x1 = 0;
        let y0 = h;
        let y1 = 0;
        for (let i = 0; i < N; i++) {
          if (arr[i]) {
            const px = i % w;
            const py = (i - px) / w;
            if (px < x0) x0 = px;
            if (px > x1) x1 = px;
            if (py < y0) y0 = py;
            if (py > y1) y1 = py;
          }
        }
        const padX = Math.round((x1 - x0) * 0.12) + 20;
        for (let y = Math.max(0, y0); y <= Math.min(h - 1, y1); y++) {
          for (let x = Math.max(0, x0 - padX); x <= Math.min(w - 1, x1 + padX); x++) {
            const j = y * w + x;
            if (arr[j] || bgMask[j]) continue;
            const p = j * 4;
            if (d[p + 3] < 24) continue;
            const df = clDiff(d[p], d[p + 1], d[p + 2], R0, G0, B0);
            if (df.ch <= 13 && df.lum <= 42) {
              arr[j] = 1;
              st.push(j);
            }
          }
        }
        grow();

        for (let y = 1; y < h - 1; y++) {
          for (let x = 1; x < w - 1; x++) {
            const j0 = y * w + x;
            if (!arr[j0] && arr[j0 - 1] + arr[j0 + 1] + arr[j0 - w] + arr[j0 + w] >= 3) {
              arr[j0] = 1;
            }
          }
        }
      }

      const resObj = finalizeClothFromArr(d, w, h, arr, cgW, cgH);
      res({ ...resObj, arr, w, h });
    };
    im.src = src;
  });
}

export function buildMask(src: string): Promise<string> {
  return new Promise((res) => {
    const im = new Image();
    im.onload = () => {
      const w = im.width;
      const h = im.height;
      const cv = document.createElement('canvas');
      cv.width = w;
      cv.height = h;
      const cx = cv.getContext('2d')!;
      cx.drawImage(im, 0, 0);
      const d = cx.getImageData(0, 0, w, h);
      const a = d.data;
      for (let i = 0; i < w * h; i++) {
        const p = i * 4;
        const on = a[p + 3] > 24 ? 255 : 0;
        a[p] = on;
        a[p + 1] = on;
        a[p + 2] = on;
        a[p + 3] = 255;
      }
      cx.putImageData(d, 0, 0);
      res(cv.toDataURL('image/png'));
    };
    im.src = src;
  });
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  if (clean.length === 3) {
    return [
      parseInt(clean[0] + clean[0], 16) || 0,
      parseInt(clean[1] + clean[1], 16) || 0,
      parseInt(clean[2] + clean[2], 16) || 0,
    ];
  }
  const n = parseInt(clean, 16);
  if (Number.isNaN(n)) return [224, 62, 45];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function tintImg(
  src: string,
  color: string,
  amt: number,
  clothArr?: Uint8Array | null,
  clothW?: number,
  clothH?: number
): Promise<string> {
  return new Promise((res) => {
    if (!amt || amt <= 0) {
      res(src);
      return;
    }
    const im = new Image();
    im.onload = () => {
      const w = im.width;
      const h = im.height;
      const cv = document.createElement('canvas');
      cv.width = w;
      cv.height = h;
      const cx = cv.getContext('2d')!;
      cx.drawImage(im, 0, 0);

      if (clothArr && clothW === w && clothH === h) {
        const id = cx.getImageData(0, 0, w, h);
        const a = id.data;
        const [tr, tg, tb] = hexToRgb(color);

        let clothLumSum = 0;
        let clothCnt = 0;
        for (let i = 0; i < w * h; i++) {
          if (clothArr[i] && a[i * 4 + 3] > 24) {
            const p = i * 4;
            clothLumSum += (0.299 * a[p] + 0.587 * a[p + 1] + 0.114 * a[p + 2]) / 255;
            clothCnt++;
          }
        }
        const avgLum = Math.max(0.25, clothCnt ? clothLumSum / clothCnt : 0.78);

        for (let y = 0; y < h; y++) {
          for (let x = 0; x < w; x++) {
            const i = y * w + x;
            const p = i * 4;
            if (a[p + 3] < 20) continue;

            // Soft 1px feather at cloth boundary
            let maskWeight = clothArr[i] ? 1 : 0;
            if (!maskWeight && x > 0 && x < w - 1 && y > 0 && y < h - 1) {
              const nb = clothArr[i - 1] + clothArr[i + 1] + clothArr[i - w] + clothArr[i + w];
              if (nb >= 2) maskWeight = 0.5;
            }
            if (maskWeight <= 0) continue;

            const or = a[p];
            const og = a[p + 1];
            const ob = a[p + 2];
            const lum = (0.299 * or + 0.587 * og + 0.114 * ob) / 255;
            const relShade = Math.min(1.22, Math.max(0.18, lum / avgLum));

            // Realistic fabric dye: blend multiply + normalized luminance dye
            const mulR = (or * tr) / 255;
            const mulG = (og * tg) / 255;
            const mulB = (ob * tb) / 255;
            const dyeR = Math.min(255, tr * relShade);
            const dyeG = Math.min(255, tg * relShade);
            const dyeB = Math.min(255, tb * relShade);

            const targetR = mulR * 0.42 + dyeR * 0.58;
            const targetG = mulG * 0.42 + dyeG * 0.58;
            const targetB = mulB * 0.42 + dyeB * 0.58;

            const blend = amt * maskWeight;
            a[p] = Math.round(or * (1 - blend) + targetR * blend);
            a[p + 1] = Math.round(og * (1 - blend) + targetG * blend);
            a[p + 2] = Math.round(ob * (1 - blend) + targetB * blend);
          }
        }
        cx.putImageData(id, 0, 0);
        res(cv.toDataURL('image/png'));
        return;
      }

      cx.globalCompositeOperation = 'multiply';
      cx.globalAlpha = amt;
      cx.fillStyle = color;
      cx.fillRect(0, 0, w, h);
      cx.globalCompositeOperation = 'destination-in';
      cx.globalAlpha = 1;
      cx.drawImage(im, 0, 0);
      res(cv.toDataURL('image/png'));
    };
    im.src = src;
  });
}

export function plainOutfitBuffer(
  d: Uint8ClampedArray,
  w: number,
  h: number
): { out: Uint8ClampedArray; garmentBody: Uint8Array; designMask: Uint8Array } {
  const N = w * h;
  const edge = computeEdgeMap(d, w, h);
  const bgMask = detectBorderBgMask(d, w, h, edge);

  // Find foreground bounding box (!bgMask) so cloth sampling centers on the garment regardless of photo aspect ratio
  let fgX0 = w;
  let fgX1 = 0;
  let fgY0 = h;
  let fgY1 = 0;
  for (let i = 0; i < N; i++) {
    if (!bgMask[i] && d[i * 4 + 3] >= 128) {
      const x = i % w;
      const y = (i - x) / w;
      if (x < fgX0) fgX0 = x;
      if (x > fgX1) fgX1 = x;
      if (y < fgY0) fgY0 = y;
      if (y > fgY1) fgY1 = y;
    }
  }
  if (fgX0 >= fgX1 || fgY0 >= fgY1) {
    fgX0 = 0;
    fgX1 = w - 1;
    fgY0 = 0;
    fgY1 = h - 1;
  }
  const fgW = fgX1 - fgX0 + 1;
  const fgH = fgY1 - fgY0 + 1;

  type Bucket = { n: number; r: number; g: number; b: number };
  let cnt: Record<string, Bucket> = {};
  let best: Bucket | null = null;
  let bc = 0;
  let samples: number[] = [];

  const scanBox = (allowSkin: boolean) => {
    cnt = {};
    best = null;
    bc = 0;
    samples = [];
    const yStart = Math.round(fgY0 + fgH * 0.22);
    const yEnd = Math.round(fgY0 + fgH * 0.68);
    const xStart = Math.round(fgX0 + fgW * 0.28);
    const xEnd = Math.round(fgX0 + fgW * 0.72);
    for (let y = yStart; y < yEnd; y += 2) {
      for (let x = xStart; x < xEnd; x += 2) {
        const j = y * w + x;
        const p = j * 4;
        if (bgMask[j] || d[p + 3] < 128) continue;
        if (!allowSkin && isSkin(d[p], d[p + 1], d[p + 2])) continue;
        const q = `${d[p] >> 4},${d[p + 1] >> 4},${d[p + 2] >> 4}`;
        const e = (cnt[q] = cnt[q] || { n: 0, r: 0, g: 0, b: 0 });
        e.n++;
        e.r += d[p];
        e.g += d[p + 1];
        e.b += d[p + 2];
        samples.push(j);
        if (e.n > bc) {
          bc = e.n;
          best = e;
        }
      }
    }
  };
  scanBox(false);
  if (!best) scanBox(true);

  const baseCloth = new Uint8Array(N);
  let R0 = 225;
  let G0 = 218;
  let B0 = 205;
  if (best) {
    const bBest = best as Bucket;
    R0 = bBest.r / bBest.n;
    G0 = bBest.g / bBest.n;
    B0 = bBest.b / bBest.n;
    const warm0 = R0 - B0;
    const checkWarmth = Math.abs(warm0) >= 8;

    const st: number[] = [];
    samples.forEach((j) => {
      const p = j * 4;
      const df = clDiff(d[p], d[p + 1], d[p + 2], R0, G0, B0);
      if (df.ch <= 11 && df.lum <= 36 && !baseCloth[j]) {
        if (!checkWarmth || Math.abs(d[p] - d[p + 2] - warm0) <= 14) {
          baseCloth[j] = 1;
          st.push(j);
        }
      }
    });

    const growBase = () => {
      while (st.length) {
        const j = st.pop()!;
        const px = j % w;
        const py = (j - px) / w;
        const jp = j * 4;
        const nb = [
          px > 0 ? j - 1 : -1,
          px < w - 1 ? j + 1 : -1,
          py > 0 ? j - w : -1,
          py < h - 1 ? j + w : -1,
        ];
        for (let k = 0; k < 4; k++) {
          const nj = nb[k];
          if (nj < 0 || baseCloth[nj] || bgMask[nj]) continue;
          const np = nj * 4;
          if (d[np + 3] < 24) continue;
          const df2 = clDiff(d[np], d[np + 1], d[np + 2], R0, G0, B0);
          if (checkWarmth && Math.abs(d[np] - d[np + 2] - warm0) > 24) continue;
          const stepMax = Math.max(
            Math.abs(d[np] - d[jp]),
            Math.abs(d[np + 1] - d[jp + 1]),
            Math.abs(d[np + 2] - d[jp + 2])
          );
          if (
            ((df2.ch <= 13.5 && df2.lum <= 110) || (df2.ch <= 9.5 && df2.lum <= 135)) &&
            stepMax <= 28 &&
            edge[nj] < 60
          ) {
            baseCloth[nj] = 1;
            st.push(nj);
          }
        }
      }
    };
    growBase();

    // Capture disconnected sleeves & lower sleeve cuffs inside garment foreground bounds
    let bx0 = w;
    let bx1 = 0;
    let by0 = h;
    let by1 = 0;
    for (let i = 0; i < N; i++) {
      if (baseCloth[i]) {
        const px = i % w;
        const py = (i - px) / w;
        if (px < bx0) bx0 = px;
        if (px > bx1) bx1 = px;
        if (py < by0) by0 = py;
        if (py > by1) by1 = py;
      }
    }
    const pad = Math.round((bx1 - bx0) * 0.28) + 24;
    for (let y = Math.max(fgY0, by0 + 6); y <= Math.min(fgY1, by1 - 2); y++) {
      for (let x = Math.max(fgX0, bx0 - pad); x <= Math.min(fgX1, bx1 + pad); x++) {
        const j = y * w + x;
        if (baseCloth[j] || bgMask[j]) continue;
        const p = j * 4;
        if (d[p + 3] < 24) continue;
        const df = clDiff(d[p], d[p + 1], d[p + 2], R0, G0, B0);
        if (
          df.ch <= 12 &&
          df.lum <= 88 &&
          edge[j] < 44 &&
          (!checkWarmth || Math.abs(d[p] - d[p + 2] - warm0) <= 20)
        ) {
          baseCloth[j] = 1;
          st.push(j);
        }
      }
    }
    growBase();
  }

  // Exact garment bounds strictly from clean baseCloth (wooden finial & stand lie strictly outside!)
  let gMinY = h;
  let gMaxY = 0;
  let gMinX = w;
  let gMaxX = 0;
  for (let i = 0; i < N; i++) {
    if (baseCloth[i]) {
      const x = i % w;
      const y = (i - x) / w;
      if (y < gMinY) gMinY = y;
      if (y > gMaxY) gMaxY = y;
      if (x < gMinX) gMinX = x;
      if (x > gMaxX) gMaxX = x;
    }
  }
  if (gMinY >= gMaxY) {
    return {
      out: new Uint8ClampedArray(d),
      garmentBody: baseCloth,
      designMask: new Uint8Array(N),
    };
  }

  // Estimate neck color right above center neckline dip
  const midX = Math.round((gMinX + gMaxX) / 2);
  let neckDipY = gMinY;
  for (let y = gMinY; y < Math.min(h, gMinY + Math.round((gMaxY - gMinY) * 0.3)); y++) {
    let rowCloth = 0;
    for (let x = Math.max(0, midX - 8); x <= Math.min(w - 1, midX + 8); x++) {
      if (baseCloth[y * w + x]) rowCloth++;
    }
    if (rowCloth >= 6) {
      neckDipY = y;
      break;
    }
  }
  let nkRSum = 0;
  let nkGSum = 0;
  let nkBSum = 0;
  let nkCnt = 0;
  for (let y = Math.max(0, neckDipY - 22); y < Math.max(0, neckDipY - 6); y++) {
    for (let x = Math.max(0, midX - 18); x <= Math.min(w - 1, midX + 18); x++) {
      const j = y * w + x;
      const p = j * 4;
      if (bgMask[j] || baseCloth[j] || d[p + 3] < 24) continue;
      nkRSum += d[p];
      nkGSum += d[p + 1];
      nkBSum += d[p + 2];
      nkCnt++;
    }
  }
  const nkR = nkCnt > 6 ? nkRSum / nkCnt : 170;
  const nkG = nkCnt > 6 ? nkGSum / nkCnt : 170;
  const nkB = nkCnt > 6 ? nkBSum / nkCnt : 170;

  // Small closing radius (7..11px) + hole-fill clipped strictly inside [gMinY .. gMaxY] & !bgMask
  const closeR = Math.max(7, Math.min(11, Math.round(Math.min(w, h) * 0.016)));
  const closed = fillMaskHoles(
    morphErode(morphDilate(baseCloth, w, h, closeR), w, h, closeR),
    w,
    h
  );

  const garmentBody = new Uint8Array(N);
  for (let y = gMinY; y <= gMaxY; y++) {
    for (let x = Math.max(0, gMinX - 4); x <= Math.min(w - 1, gMaxX + 4); x++) {
      const i = y * w + x;
      if ((closed[i] || baseCloth[i]) && !bgMask[i] && d[i * 4 + 3] >= 20) {
        garmentBody[i] = 1;
      }
    }
  }

  // Guard mannequin neck cutout pixels against accidental closing inclusion
  const neckCutoffY = Math.min(h - 1, Math.round(gMinY + (gMaxY - gMinY) * 0.24));
  for (let y = gMinY; y <= neckCutoffY; y++) {
    for (let x = Math.max(0, midX - 40); x <= Math.min(w - 1, midX + 40); x++) {
      const j = y * w + x;
      if (garmentBody[j] && !baseCloth[j]) {
        const p = j * 4;
        const dfNeck = clDiff(d[p], d[p + 1], d[p + 2], nkR, nkG, nkB);
        const dfCloth = clDiff(d[p], d[p + 1], d[p + 2], R0, G0, B0);
        if (dfNeck.ch <= 10 && dfNeck.lum <= 28 && dfCloth.ch <= 14) {
          garmentBody[j] = 0;
        }
      }
    }
  }

  // Attach contrasting collar piping & detect ONLY true trims, prints, plackets, cuff bands & dark buttons
  const nearBase = morphDilate(baseCloth, w, h, 8);
  const trimSeed = new Uint8Array(N);
  for (let y = Math.max(0, gMinY - 2); y <= Math.min(h - 1, gMaxY); y++) {
    for (let x = Math.max(0, gMinX - 6); x <= Math.min(w - 1, gMaxX + 6); x++) {
      const j = y * w + x;
      const p = j * 4;
      if (bgMask[j] || d[p + 3] < 24) continue;

      if (garmentBody[j]) {
        const df = clDiff(d[p], d[p + 1], d[p + 2], R0, G0, B0);
        if (df.ch > 18 || (df.lum > 82 && edge[j] > 28) || (!baseCloth[j] && df.ch > 13.5)) {
          trimSeed[j] = 1;
        }
      } else if (nearBase[j] && y <= gMinY + (gMaxY - gMinY) * 0.44) {
        const dfCloth = clDiff(d[p], d[p + 1], d[p + 2], R0, G0, B0);
        const dfNeck = clDiff(d[p], d[p + 1], d[p + 2], nkR, nkG, nkB);
        const eNeck = Math.hypot(d[p] - nkR, d[p + 1] - nkG, d[p + 2] - nkB);
        if (dfCloth.ch > 18 && (dfNeck.ch > 15 || eNeck > 34)) {
          garmentBody[j] = 1;
          trimSeed[j] = 1;
        }
      }
    }
  }

  // Also include interior trim gaps (e.g. buttons inside a placket or horizontal stitch stripes between sleeve cuff bands)
  // while keeping mannequin neck cutout strictly untouched
  const trimBridgeR = Math.max(6, Math.min(10, Math.round(Math.min(w, h) * 0.02)));
  const trimClosed = morphErode(morphDilate(trimSeed, w, h, trimBridgeR), w, h, trimBridgeR);
  const trimVerticalBand = morphDilate(trimSeed, w, h, 12);
  const isDesign = new Uint8Array(N);
  for (let i = 0; i < N; i++) {
    const y = (i - (i % w)) / w;
    if (garmentBody[i]) {
      if (trimSeed[i] || (y > neckCutoffY && (trimClosed[i] || (trimVerticalBand[i] && edge[i] > 26)))) {
        isDesign[i] = 1;
      }
    }
  }

  // De-speckle 1px isolated noise
  const cleanDesign = new Uint8Array(isDesign);
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const j = y * w + x;
      if (!cleanDesign[j]) continue;
      const nbSum =
        cleanDesign[j - 1] +
        cleanDesign[j + 1] +
        cleanDesign[j - w] +
        cleanDesign[j + w] +
        cleanDesign[j - w - 1] +
        cleanDesign[j - w + 1] +
        cleanDesign[j + w - 1] +
        cleanDesign[j + w + 1];
      if (nbSum < 2) cleanDesign[j] = 0;
    }
  }

  // Dilate 2px strictly inside garmentBody so anti-aliased terracotta/trim borders vanish seamlessly
  const isDesignDil = new Uint8Array(cleanDesign);
  for (let pass = 0; pass < 2; pass++) {
    const snap = new Uint8Array(isDesignDil);
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const j = y * w + x;
        if (!garmentBody[j] || isDesignDil[j]) continue;
        if (snap[j - 1] || snap[j + 1] || snap[j - w] || snap[j + w]) {
          isDesignDil[j] = 1;
        }
      }
    }
  }

  const validClean = new Uint8Array(N);
  for (let i = 0; i < N; i++) {
    if (garmentBody[i] && !isDesignDil[i]) validClean[i] = 1;
  }
  const out = harmonicInpaint(d, w, h, validClean, isDesignDil, R0, G0, B0);
  return { out, garmentBody, designMask: isDesignDil };
}

export function plainOutfitImg(
  src: string,
  cgW: number,
  cgH: number
): Promise<{
  base: string;
  mask: string;
  overlay: string;
  stats: ClothStats;
  arr: Uint8Array;
  w: number;
  h: number;
}> {
  return new Promise((res) => {
    const im = new Image();
    im.onload = () => {
      const w = im.width;
      const h = im.height;
      const cv = document.createElement('canvas');
      cv.width = w;
      cv.height = h;
      const cx = cv.getContext('2d')!;
      cx.drawImage(im, 0, 0);
      const id = cx.getImageData(0, 0, w, h);
      const { out, garmentBody } = plainOutfitBuffer(id.data, w, h);
      id.data.set(out);
      cx.putImageData(id, 0, 0);
      const plainUrl = cv.toDataURL('image/png');
      const cf = finalizeClothFromArr(out, w, h, garmentBody, cgW, cgH);
      res({
        base: plainUrl,
        mask: cf.mask,
        overlay: cf.overlay,
        stats: cf.stats,
        arr: garmentBody,
        w,
        h,
      });
    };
    im.src = src;
  });
}

export function eraseSpotToPlain(
  src: string,
  ix: number,
  iy: number,
  radius: number,
  prevClothArr: Uint8Array | null,
  clothW: number,
  clothH: number,
  cgW: number,
  cgH: number
): Promise<{
  base: string;
  mask: string;
  overlay: string;
  stats: ClothStats;
  arr: Uint8Array;
  w: number;
  h: number;
}> {
  return new Promise((res) => {
    const im = new Image();
    im.onload = () => {
      const w = im.width;
      const h = im.height;
      const cv = document.createElement('canvas');
      cv.width = w;
      cv.height = h;
      const cx = cv.getContext('2d')!;
      cx.drawImage(im, 0, 0);
      const id = cx.getImageData(0, 0, w, h);
      const d = id.data;
      const N = w * h;
      const arr =
        prevClothArr && clothW === w && clothH === h
          ? new Uint8Array(prevClothArr)
          : new Uint8Array(N);

      const innerR = Math.max(8, radius);
      const outerR = innerR + 14;
      let refR = 0;
      let refG = 0;
      let refB = 0;
      let refCnt = 0;
      const validRing = new Uint8Array(N);
      const spotMask = new Uint8Array(N);

      for (let y = Math.max(0, iy - outerR); y <= Math.min(h - 1, iy + outerR); y++) {
        for (let x = Math.max(0, ix - outerR); x <= Math.min(w - 1, ix + outerR); x++) {
          const dist = Math.hypot(x - ix, y - iy);
          const j = y * w + x;
          const p = j * 4;
          if (d[p + 3] < 24) continue;
          if (dist <= innerR) {
            spotMask[j] = 1;
            arr[j] = 1;
          } else if (dist <= outerR && (arr[j] || !prevClothArr)) {
            validRing[j] = 1;
            refR += d[p];
            refG += d[p + 1];
            refB += d[p + 2];
            refCnt++;
          }
        }
      }

      if (refCnt === 0) {
        // Fallback if no prevClothArr ring matched: allow any non-transparent outer ring pixels
        for (let y = Math.max(0, iy - outerR); y <= Math.min(h - 1, iy + outerR); y++) {
          for (let x = Math.max(0, ix - outerR); x <= Math.min(w - 1, ix + outerR); x++) {
            const dist = Math.hypot(x - ix, y - iy);
            const j = y * w + x;
            const p = j * 4;
            if (dist > innerR && dist <= outerR && d[p + 3] >= 24) {
              validRing[j] = 1;
              refR += d[p];
              refG += d[p + 1];
              refB += d[p + 2];
              refCnt++;
            }
          }
        }
      }

      const p0 = (Math.max(0, Math.min(h - 1, iy)) * w + Math.max(0, Math.min(w - 1, ix))) * 4;
      const fR = refCnt > 0 ? refR / refCnt : d[p0];
      const fG = refCnt > 0 ? refG / refCnt : d[p0 + 1];
      const fB = refCnt > 0 ? refB / refCnt : d[p0 + 2];

      const inpainted = harmonicInpaint(d, w, h, validRing, spotMask, fR, fG, fB);
      const out = new Uint8ClampedArray(d);
      for (let y = Math.max(0, iy - innerR); y <= Math.min(h - 1, iy + innerR); y++) {
        for (let x = Math.max(0, ix - innerR); x <= Math.min(w - 1, ix + innerR); x++) {
          const j = y * w + x;
          if (!spotMask[j]) continue;
          const dist = Math.hypot(x - ix, y - iy);
          const feather = dist > innerR * 0.78 ? (innerR - dist) / (innerR * 0.22) : 1;
          const p = j * 4;
          out[p] = Math.round(d[p] * (1 - feather) + inpainted[p] * feather);
          out[p + 1] = Math.round(d[p + 1] * (1 - feather) + inpainted[p + 1] * feather);
          out[p + 2] = Math.round(d[p + 2] * (1 - feather) + inpainted[p + 2] * feather);
        }
      }

      id.data.set(out);
      cx.putImageData(id, 0, 0);
      const nextUrl = cv.toDataURL('image/png');
      const cf = finalizeClothFromArr(out, w, h, arr, cgW, cgH);
      res({
        base: nextUrl,
        mask: cf.mask,
        overlay: cf.overlay,
        stats: cf.stats,
        arr,
        w,
        h,
      });
    };
    im.src = src;
  });
}

export function rmbg(src: string, tol: number): Promise<string> {
  return new Promise((res) => {
    const im = new Image();
    im.onload = () => {
      const w = im.width;
      const h = im.height;
      const cv = document.createElement('canvas');
      cv.width = w;
      cv.height = h;
      const cx = cv.getContext('2d')!;
      cx.drawImage(im, 0, 0);
      const d = cx.getImageData(0, 0, w, h);
      const a = d.data;
      const N = w * h;

      type Bucket = { n: number; r: number; g: number; b: number };
      const cnt: Record<string, Bucket> = {};
      let best: Bucket | null = null;
      let bc = 0;

      const bp = (x: number, y: number) => {
        const p = (y * w + x) * 4;
        if (a[p + 3] < 10) return;
        const q = `${a[p] >> 4},${a[p + 1] >> 4},${a[p + 2] >> 4}`;
        const e = (cnt[q] = cnt[q] || { n: 0, r: 0, g: 0, b: 0 });
        e.n++;
        e.r += a[p];
        e.g += a[p + 1];
        e.b += a[p + 2];
        if (e.n > bc) {
          bc = e.n;
          best = e;
        }
      };

      for (let x = 0; x < w; x++) {
        bp(x, 0);
        bp(x, h - 1);
      }
      for (let y = 0; y < h; y++) {
        bp(0, y);
        bp(w - 1, y);
      }
      if (!best) {
        res(src);
        return;
      }
      const bBest = best as Bucket;
      const R = bBest.r / bBest.n;
      const G = bBest.g / bBest.n;
      const B = bBest.b / bBest.n;
      const dist = (p: number) =>
        Math.sqrt((a[p] - R) ** 2 + (a[p + 1] - G) ** 2 + (a[p + 2] - B) ** 2);

      const rm = new Uint8Array(N);
      const st: number[] = [];
      const tp = (x: number, y: number) => {
        const j = y * w + x;
        if (rm[j]) return;
        const p = j * 4;
        if (a[p + 3] < 10 || dist(p) <= tol) {
          rm[j] = 1;
          st.push(j);
        }
      };

      for (let x = 0; x < w; x++) {
        tp(x, 0);
        tp(x, h - 1);
      }
      for (let y = 0; y < h; y++) {
        tp(0, y);
        tp(w - 1, y);
      }
      while (st.length) {
        const j = st.pop()!;
        const px = j % w;
        const py = (j - px) / w;
        if (px > 0) tp(px - 1, py);
        if (px < w - 1) tp(px + 1, py);
        if (py > 0) tp(px, py - 1);
        if (py < h - 1) tp(px, py + 1);
      }
      for (let i = 0; i < N; i++) {
        const p = i * 4;
        if (rm[i]) {
          a[p + 3] = 0;
        } else {
          const x0 = i % w;
          const y0 = (i - x0) / w;
          const nb =
            (x0 > 0 && rm[i - 1]) ||
            (x0 < w - 1 && rm[i + 1]) ||
            (y0 > 0 && rm[i - w]) ||
            (y0 < h - 1 && rm[i + w]);
          if (nb) {
            const f = (dist(p) - tol) / (tol * 0.6);
            a[p + 3] = Math.round(255 * Math.max(0.15, Math.min(1, f)));
          }
        }
      }
      cx.putImageData(d, 0, 0);
      res(cv.toDataURL('image/png'));
    };
    im.src = src;
  });
}

export function tightTrim(src: string): Promise<{ src: string; w: number; h: number }> {
  return new Promise((res) => {
    const im = new Image();
    im.onload = () => {
      const w = im.width;
      const h = im.height;
      const cv = document.createElement('canvas');
      cv.width = w;
      cv.height = h;
      const cx = cv.getContext('2d')!;
      cx.drawImage(im, 0, 0);
      const d = cx.getImageData(0, 0, w, h).data;
      let x0 = w;
      let y0 = h;
      let x1 = 0;
      let y1 = 0;
      let found = false;
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          if (d[(y * w + x) * 4 + 3] > 24) {
            found = true;
            if (x < x0) x0 = x;
            if (x > x1) x1 = x;
            if (y < y0) y0 = y;
            if (y > y1) y1 = y;
          }
        }
      }
      if (!found || (x0 === 0 && y0 === 0 && x1 === w - 1 && y1 === h - 1)) {
        res({ src, w, h });
        return;
      }
      const nw = x1 - x0 + 1;
      const nh = y1 - y0 + 1;
      const c2 = document.createElement('canvas');
      c2.width = nw;
      c2.height = nh;
      c2.getContext('2d')!.drawImage(cv, x0, y0, nw, nh, 0, 0, nw, nh);
      res({ src: c2.toDataURL('image/png'), w: nw, h: nh });
    };
    im.src = src;
  });
}

export const CSHAPES: { id: CropShapeId; name: string; adj?: number; ic: string }[] = [
  { id: 'rect', name: 'Rect', ic: '<rect x="3" y="5" width="18" height="14" fill="none" stroke="currentColor" stroke-width="2"/>' },
  { id: 'round', name: 'Round', adj: 18, ic: '<rect x="3" y="5" width="18" height="14" rx="5" fill="none" stroke="currentColor" stroke-width="2"/>' },
  { id: 'oval', name: 'Oval', ic: '<ellipse cx="12" cy="12" rx="9" ry="7" fill="none" stroke="currentColor" stroke-width="2"/>' },
  { id: 'shield', name: 'Gala', adj: 24, ic: '<path d="M4 4H20V14L12 21L4 14Z" fill="none" stroke="currentColor" stroke-width="2"/>' },
  { id: 'arch', name: 'U-Neck', adj: 36, ic: '<path d="M4 4H20V13Q12 25 4 13Z" fill="none" stroke="currentColor" stroke-width="2"/>' },
  { id: 'dome', name: 'Arch', adj: 35, ic: '<path d="M4 20V11Q12 1 20 11V20Z" fill="none" stroke="currentColor" stroke-width="2"/>' },
  { id: 'vneck', name: 'V-Cut', ic: '<polygon points="3,5 21,5 12,20" fill="none" stroke="currentColor" stroke-width="2"/>' },
  { id: 'diamond', name: 'Diamond', ic: '<polygon points="12,3 21,12 12,21 3,12" fill="none" stroke="currentColor" stroke-width="2"/>' },
  { id: 'hex', name: 'Hex', ic: '<polygon points="7,4 17,4 21,12 17,20 7,20 3,12" fill="none" stroke="currentColor" stroke-width="2"/>' },
  { id: 'heart', name: 'Heart', ic: '<path d="M12 20C5 15 3 11 3 8A4.5 4.5 0 0112 6.5 4.5 4.5 0 0121 8C21 11 19 15 12 20Z" fill="none" stroke="currentColor" stroke-width="2"/>' },
  { id: 'star', name: 'Star', ic: '<polygon points="12,3 14.8,9 21,9.5 16.2,14 17.6,20.5 12,17 6.4,20.5 7.8,14 3,9.5 9.2,9" fill="none" stroke="currentColor" stroke-width="1.8"/>' },
  { id: 'poly', name: 'Custom', ic: '<path d="M4 7L12 3L20 9L17 20L6 18Z" fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="3 2"/><circle cx="4" cy="7" r="1.5" fill="currentColor"/><circle cx="12" cy="3" r="1.5" fill="currentColor"/><circle cx="20" cy="9" r="1.5" fill="currentColor"/>' },
];

export function shapePathD(
  o: Pick<StudioLayerItem, 'shape' | 'cadj' | 'poly'>,
  x: number,
  y: number,
  w: number,
  h: number
): string {
  const sh = o.shape || 'rect';
  const x0 = x;
  const y0 = y;
  const x1 = x + w;
  const y1 = y + h;
  const cx = x + w / 2;
  const cy = y + h / 2;
  const adj = (o.cadj == null ? 22 : o.cadj) / 100;

  if (sh === 'round') {
    const r = Math.min(w, h) * Math.min(0.5, adj);
    return `M${x0 + r} ${y0} H${x1 - r} A${r} ${r} 0 0 1 ${x1} ${y0 + r} V${y1 - r} A${r} ${r} 0 0 1 ${x1 - r} ${y1} H${x0 + r} A${r} ${r} 0 0 1 ${x0} ${y1 - r} V${y0 + r} A${r} ${r} 0 0 1 ${x0 + r} ${y0} Z`;
  }
  if (sh === 'oval') {
    const rx = w / 2;
    const ry = h / 2;
    return `M${cx - rx} ${cy} A${rx} ${ry} 0 1 0 ${cx + rx} ${cy} A${rx} ${ry} 0 1 0 ${cx - rx} ${cy} Z`;
  }
  if (sh === 'shield') {
    const p = Math.max(0.04, Math.min(0.85, adj));
    const ys = y1 - h * p;
    return `M${x0} ${y0} L${x1} ${y0} L${x1} ${ys} L${cx} ${y1} L${x0} ${ys} Z`;
  }
  if (sh === 'arch') {
    const p2 = Math.max(0.06, Math.min(0.8, o.cadj == null ? 0.36 : adj));
    const ys2 = y1 - h * p2;
    return `M${x0} ${y0} L${x1} ${y0} L${x1} ${ys2} Q${cx} ${2 * y1 - ys2} ${x0} ${ys2} Z`;
  }
  if (sh === 'dome') {
    const p3 = Math.max(0.06, Math.min(0.8, o.cadj == null ? 0.35 : adj));
    const yd = y0 + h * p3;
    return `M${x0} ${y1} L${x0} ${yd} Q${cx} ${2 * y0 - yd} ${x1} ${yd} L${x1} ${y1} Z`;
  }
  if (sh === 'vneck') return `M${x0} ${y0} L${x1} ${y0} L${cx} ${y1} Z`;
  if (sh === 'diamond') return `M${cx} ${y0} L${x1} ${cy} L${cx} ${y1} L${x0} ${cy} Z`;
  if (sh === 'hex') {
    const dx = w * 0.22;
    return `M${x0 + dx} ${y0} L${x1 - dx} ${y0} L${x1} ${cy} L${x1 - dx} ${y1} L${x0 + dx} ${y1} L${x0} ${cy} Z`;
  }
  if (sh === 'heart') {
    const hx = (nx: number) => (x0 + nx * w).toFixed(1);
    const hy = (ny: number) => (y0 + ny * h).toFixed(1);
    return `M${hx(0.5)} ${hy(0.96)} C${hx(0.15)} ${hy(0.72)} ${hx(0.01)} ${hy(0.48)} ${hx(0.01)} ${hy(0.28)} C${hx(0.01)} ${hy(0.09)} ${hx(0.18)} ${hy(0.01)} ${hx(0.34)} ${hy(0.03)} C${hx(0.44)} ${hy(0.05)} ${hx(0.5)} ${hy(0.14)} ${hx(0.5)} ${hy(0.22)} C${hx(0.5)} ${hy(0.14)} ${hx(0.56)} ${hy(0.05)} ${hx(0.66)} ${hy(0.03)} C${hx(0.82)} ${hy(0.01)} ${hx(0.99)} ${hy(0.09)} ${hx(0.99)} ${hy(0.28)} C${hx(0.99)} ${hy(0.48)} ${hx(0.85)} ${hy(0.72)} ${hx(0.5)} ${hy(0.96)} Z`;
  }
  if (sh === 'star') {
    const pts: string[] = [];
    for (let i = 0; i < 10; i++) {
      const ang = (i * Math.PI) / 5 - Math.PI / 2;
      const rr = i % 2 === 0 ? 0.5 : 0.21;
      pts.push(`${(cx + Math.cos(ang) * w * rr).toFixed(1)},${(cy + Math.sin(ang) * h * rr).toFixed(1)}`);
    }
    return `M${pts.join(' L')} Z`;
  }
  if (sh === 'poly' && o.poly && o.poly.length >= 3) {
    return `M${o.poly.map((p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' L')} Z`;
  }
  return `M${x0} ${y0} H${x1} V${y1} H${x0} Z`;
}

export const VARSITY_PRESETS: Record<
  string,
  Record<'body' | 'sleeve' | 'rib' | 's1' | 's2' | 'snap' | 'pocket' | 'text' | 'outline', string>
> = {
  'Classic green': {
    body: '#1f4d32',
    sleeve: '#f1efe6',
    rib: '#f1efe6',
    s1: '#f0a81a',
    s2: '#111111',
    snap: '#e9e9e9',
    pocket: '#f1efe6',
    text: '#f0a81a',
    outline: '#b87a00',
  },
  'Navy cream': {
    body: '#16254a',
    sleeve: '#efe6d2',
    rib: '#16254a',
    s1: '#efe6d2',
    s2: '#c8372d',
    snap: '#efe6d2',
    pocket: '#efe6d2',
    text: '#efe6d2',
    outline: '#c8372d',
  },
  'Black red': {
    body: '#151515',
    sleeve: '#151515',
    rib: '#151515',
    s1: '#d62828',
    s2: '#ffffff',
    snap: '#cccccc',
    pocket: '#d62828',
    text: '#ffffff',
    outline: '#d62828',
  },
  'Maroon gold': {
    body: '#6b1424',
    sleeve: '#e8dcc0',
    rib: '#6b1424',
    s1: '#e3b23c',
    s2: '#e8dcc0',
    snap: '#e3b23c',
    pocket: '#e8dcc0',
    text: '#e3b23c',
    outline: '#8a6410',
  },
};

export const ACC_STICKERS: Record<string, string> = {
  star: '<path d="M0-28L8-9 28-8 12 5 17 25 0 14-17 25-12 5-28-8-8-9Z"/>',
  heart: '<path d="M0 24C-34-2-22-30 0-12 22-30 34-2 0 24Z"/>',
  bolt: '<path d="M6-28L-16 4H-2L-8 28 16-6H2Z"/>',
  crown: '<path d="M-26 18V-10L-13 2 0-18 13 2 26-10V18Z"/>',
  shield: '<path d="M-22-24H22V4C22 16 8 24 0 28-8 24-22 16-22 4Z"/>',
  badge: '<circle r="24"/><circle r="17" fill="none" stroke="#fff" stroke-width="2"/>',
  flame: '<path d="M0-28C8-12 22-6 20 10 18 22 8 26 0 26-8 26-20 22-20 8-20-2-12-6-10-16-4-12-2-20 0-28Z"/>',
  moon: '<path d="M10-26A26 26 0 1 0 10 26 20 20 0 0 1 10-26Z"/>',
  smile: '<circle r="24"/><circle cx="-8" cy="-6" r="3" fill="#000" stroke="none"/><circle cx="8" cy="-6" r="3" fill="#000" stroke="none"/><path d="M-12 6Q0 18 12 6" fill="none" stroke="#000" stroke-width="3"/>',
  bow: '<path d="M0 0L-26-16V16ZM0 0L26-16V16Z"/><circle r="5"/>',
  buckle: '<rect x="-22" y="-16" width="44" height="32" rx="4" fill="none" stroke-width="6"/><rect x="-3" y="-16" width="6" height="32"/>',
  zip: '<rect x="-3" y="-28" width="6" height="40"/><rect x="-10" y="12" width="20" height="18" rx="5"/>',
  button: '<circle r="14"/><circle cx="-4" r="2" fill="#000" stroke="none"/><circle cx="4" r="2" fill="#000" stroke="none"/>',
  patch: '<rect x="-30" y="-16" width="60" height="32" rx="6"/><rect x="-25" y="-11" width="50" height="22" rx="3" fill="none" stroke="#fff" stroke-width="1.5" stroke-dasharray="3 2"/>',
  arrow: '<path d="M-26-6H6V-18L28 0 6 18V6H-26Z"/>',
  stripe: '<rect x="-30" y="-4" width="60" height="8"/>',
  flower: '<circle cy="-14" r="9"/><circle cx="14" cy="-4" r="9"/><circle cx="9" cy="12" r="9"/><circle cx="-9" cy="12" r="9"/><circle cx="-14" cy="-4" r="9"/><circle r="6" fill="#fff" stroke="none"/>',
  leaf: '<path d="M-24 22C-24-10 0-26 26-24 24 2 8 24-24 22Z"/>',
};

export const ZN: Record<string, [string, string[]]> = {
  neck: ['Neck Accessories', ['Neck Lace', 'Mirror Work', 'Pearl Work', 'Stone Work', 'Embroidery', 'Beads Work', 'Sequin Work', 'Zari Work', 'Gota Patti']],
  sleeve: ['Sleeve Accessories', ['Sleeve Lace', 'Embroidery', 'Sleeve Latkan', 'Pearl Border', 'Mirror Work', 'Stone Work', 'Frill', 'Ruffle', 'Bell Sleeve Border']],
  front: ['Front Design Accessories', ['Designer Buttons', 'Sequins / Sitare', 'Gota Patti', 'Zari Work', 'Fabric Flowers', 'Fabric Bow', 'Embroidery Patch', 'Mirror Work', 'Stone Work', 'Pearl Work', 'Applique Work', 'Piping']],
  back: ['Back Design Accessories', ['Back Lace', 'Back Dori', 'Back Latkan', 'Back Embroidery', 'Back Buttons', 'Back Bow', 'Back Mirror Work', 'Back Cutwork']],
  waist: ['Waist Accessories', ['Waist Belt', 'Decorative Dori', 'Waist Latkan', 'Pearl Belt', 'Embroidery Belt', 'Gota Patti']],
  bottom: ['Bottom Accessories', ['Lace Border', 'Embroidery Border', 'Gota Patti Border', 'Tassels / Latkan', 'Frill', 'Ruffle', 'Pom-Pom', 'Cutwork', 'Scallop Border', 'Piping']],
  dupatta: ['Dupatta Accessories', ['Dupatta Lace', 'Gota Patti Border', 'Embroidery Border', 'Four Side Border', 'Pom-Pom', 'Tassels / Latkan', 'Mirror Work', 'Sequin Work', 'Scallop Border', 'Frill Border']],
  other: ['Other Accessories', ['Designer Buttons', 'Decorative Zips', 'Hooks', 'Fabric Patches', 'Fabric Flowers', 'Beads', 'Pearls', 'Stones', 'Sequins', 'Decorative Chains', 'Applique', 'Hand Embroidery', 'Machine Embroidery']],
};

export const WORK_CARDS: [string, string[]][] = [
  ['Neck Lace', ['Thin Lace', 'Wide Lace', 'Embroidered Lace']],
  ['Mirror Work', ['Round Mirror', 'Square Mirror', 'Diamond Mirror']],
  ['Pearl Work', ['Small Pearls', 'Big Pearls', 'Pearl Border']],
  ['Stone Work', ['White Stones', 'Color Stones', 'Diamond Stones']],
  ['Gota Patti', ['Gold Gota', 'Silver Gota', 'Color Gota']],
  ['Latkan', ['Pom Pom Latkan', 'Beaded Latkan', 'Silk Latkan']],
  ['Designer Buttons', ['Golden Buttons', 'Pearl Buttons', 'Fabric Buttons']],
  ['Zari Work', ['Gold Zari', 'Silver Zari', 'Color Zari']],
  ['Fabric Flowers', ['Small Flowers', 'Large Flowers', '3D Flowers']],
  ['Embroidery', ['Hand Embroidery', 'Machine Embroidery', 'Floral Embroidery']],
  ['Ruffle', ['Single Ruffle', 'Double Ruffle', 'Layered Ruffle']],
  ['Pom-Pom', ['Small Pom-Pom', 'Large Pom-Pom', 'Colorful Pom-Pom']],
];

export const TRIM_ZONES: Record<string, { x: number; y: number; r: number; len: number; bend: number; cnt: number }> = {
  neck: { x: 300, y: 138, r: 0, len: 115, bend: 58, cnt: 11 },
  sleeve: { x: 175, y: 255, r: 18, len: 84, bend: 0, cnt: 7 },
  front: { x: 300, y: 255, r: 90, len: 150, bend: 0, cnt: 9 },
  back: { x: 300, y: 150, r: 0, len: 115, bend: 45, cnt: 11 },
  waist: { x: 300, y: 270, r: 0, len: 145, bend: 10, cnt: 11 },
  bottom: { x: 300, y: 405, r: 0, len: 190, bend: 6, cnt: 13 },
  dupatta: { x: 240, y: 245, r: -38, len: 210, bend: 0, cnt: 15 },
  other: { x: 300, y: 250, r: 0, len: 120, bend: 0, cnt: 9 },
};

const RAINBOW = ['#E03E2D', '#f2b705', '#2ec4b6', '#e85d9e', '#6c63ff', '#38b000'];

export function kindOf(s: string): string {
  const l = s.toLowerCase();
  if (/pearl/.test(l)) return 'pearl';
  if (/mirror/.test(l)) return 'mirror';
  if (/stone|diamond/.test(l)) return 'stone';
  if (/latkan|tassel/.test(l)) return 'latkan';
  if (/button/.test(l)) return 'button';
  if (/flower/.test(l)) return 'flower';
  if (/pom/.test(l)) return 'pom';
  if (/ruffle|frill|bell/.test(l)) return 'ruffle';
  if (/bow/.test(l)) return 'bow';
  if (/bead/.test(l)) return 'pearl';
  if (/lace|border|piping|belt|dori|chain|scallop|cutwork|zip|hook/.test(l)) return 'line';
  if (/embroider|patch|applique/.test(l)) return 'emb';
  if (/gota|zari/.test(l)) return 'strip';
  return 'seq';
}

export function Q(a: number, b: number, c: number, t: number) {
  const u = 1 - t;
  return u * u * a + 2 * u * t * b + t * t * c;
}

export function lacePath(
  x0: number,
  y0: number,
  cx: number,
  cy: number,
  x1: number,
  y1: number,
  c: string,
  opt: string
): string {
  const s = (opt || '').toLowerCase();
  if (/wide/.test(s)) {
    return `<path d="M${x0} ${y0} Q${cx} ${cy} ${x1} ${y1}" fill="none" stroke="${c}" stroke-width="6" stroke-linecap="round" opacity=".9"/><path d="M${x0} ${y0} Q${cx} ${cy} ${x1} ${y1}" fill="none" stroke="#fff" stroke-width="1.4" stroke-dasharray="2 4"/>`;
  }
  if (/embroidered/.test(s)) {
    return `<path d="M${x0} ${y0} Q${cx} ${cy} ${x1} ${y1}" fill="none" stroke="${c}" stroke-width="4" stroke-linecap="round"/><path d="M${x0} ${y0 - 3.5} Q${cx} ${cy - 3.5} ${x1} ${y1 - 3.5}" fill="none" stroke="${c}" stroke-width="1.5" stroke-dasharray="3 3"/><path d="M${x0} ${y0 + 3.5} Q${cx} ${cy + 3.5} ${x1} ${y1 + 3.5}" fill="none" stroke="#fff" stroke-width="1.2" stroke-dasharray="1.5 3"/>`;
  }
  return `<path d="M${x0} ${y0} Q${cx} ${cy} ${x1} ${y1}" fill="none" stroke="${c}" stroke-width="2.2" stroke-linecap="round"/><path d="M${x0} ${y0 + 2.5} Q${cx} ${cy + 2.5} ${x1} ${y1 + 2.5}" fill="none" stroke="${c}" stroke-width="1" stroke-dasharray="2 3"/>`;
}

export function mot(k: string, x: number, y: number, c: string, opt: string, idx: number): string {
  const s = (opt || '').toLowerCase();
  let g = '';
  if (k === 'pearl') {
    if (/big/.test(s)) g = '<circle r="6" fill="#f7f2e8" stroke="#999" stroke-width=".9"/><circle cx="-1.8" cy="-1.8" r="1.6" fill="#fff"/>';
    else if (/border/.test(s)) g = `<line x1="-6" x2="6" stroke="${c}" stroke-width="1.2"/><circle r="4.2" fill="#f7f2e8" stroke="#aaa" stroke-width=".7"/><circle cx="-5.5" r="2.2" fill="#f7f2e8" stroke="#aaa" stroke-width=".6"/><circle cx="5.5" r="2.2" fill="#f7f2e8" stroke="#aaa" stroke-width=".6"/>`;
    else g = '<circle r="3.4" fill="#f7f2e8" stroke="#aaa" stroke-width=".7"/><circle cx="-1" cy="-1" r="1" fill="#fff"/>';
  } else if (k === 'mirror') {
    if (/square/.test(s)) g = `<rect x="-4.5" y="-4.5" width="9" height="9" rx="1" fill="#cfe9f7" stroke="${c}" stroke-width="1.2"/><path d="M-2.5-2.5L2.5 2.5" stroke="#fff" stroke-width="1.3"/>`;
    else if (/diamond/.test(s)) g = `<path d="M0-6L5 0 0 6-5 0Z" fill="#d8effb" stroke="${c}" stroke-width="1.2"/><path d="M-1.5-2L1.5 1" stroke="#fff" stroke-width="1.2"/>`;
    else g = `<circle r="4.8" fill="#cfe9f7" stroke="${c}" stroke-width="1.2"/><circle cx="-1.2" cy="-1.2" r="1.5" fill="#fff"/>`;
  } else if (k === 'stone') {
    if (/white/.test(s)) g = '<path d="M0-5.5L5 0 0 5.5-5 0Z" fill="#ffffff" stroke="#b9c6d2" stroke-width=".9"/><circle r="1.4" fill="#e6f4ff"/>';
    else if (/diamond/.test(s)) g = '<polygon points="-3,-5 3,-5 5,0 3,5 -3,5 -5,0" fill="#e5f6ff" stroke="#5aa9d6" stroke-width=".9"/><path d="M0-4V4M-4 0H4" stroke="#fff" stroke-width="1"/>';
    else g = `<path d="M0-5.5L5 0 0 5.5-5 0Z" fill="${c}" stroke="#17191C" stroke-width=".7"/><circle cx="-1" cy="-1" r="1.3" fill="#fff" opacity=".85"/>`;
  } else if (k === 'latkan') {
    if (/bead/.test(s)) g = `<path d="M0 0V12" stroke="${c}" stroke-width="1.2"/><circle cy="3.5" r="2.2" fill="#f7f2e8" stroke="#999" stroke-width=".5"/><circle cy="7.5" r="2.6" fill="${c}"/><path d="M0 9.5L-2.5 14H2.5Z" fill="#f7f2e8"/>`;
    else if (/silk/.test(s)) g = `<circle cy="2" r="2.5" fill="#e3b23c"/><path d="M0 3L-4.5 14M0 3L-1.5 14.5M0 3L1.5 14.5M0 3L4.5 14" stroke="${c}" stroke-width="1.6" stroke-linecap="round"/>`;
    else g = `<path d="M0 0V7" stroke="${c}" stroke-width="1.5"/><circle cy="10.5" r="4" fill="${c}" stroke="#0003" stroke-width=".6"/>`;
  } else if (k === 'button') {
    if (/gold/.test(s)) g = '<circle r="5.5" fill="#e4b43c" stroke="#8a6410" stroke-width="1"/><circle r="3" fill="none" stroke="#fff7" stroke-width=".8"/>';
    else if (/pearl/.test(s)) g = '<circle r="5.5" fill="#f7f2e8" stroke="#c8a951" stroke-width="1.1"/><circle cx="-1.5" cy="-1.5" r="1.5" fill="#fff"/>';
    else g = `<circle r="5.2" fill="${c}" stroke="#0005"/><circle cx="-1.5" r=".9" fill="#17191C"/><circle cx="1.5" r=".9" fill="#17191C"/>`;
  } else if (k === 'flower') {
    if (/3d/.test(s)) g = `<g fill="${c}"><circle cy="-4.5" r="3.2"/><circle cx="4.2" cy="-1.2" r="3.2"/><circle cx="2.6" cy="4" r="3.2"/><circle cx="-2.6" cy="4" r="3.2"/><circle cx="-4.2" cy="-1.2" r="3.2"/></g><g fill="#fff" opacity=".45"><circle cy="-2.2" r="2"/><circle cx="2.2" cy="1.2" r="2"/><circle cx="-2.2" cy="1.2" r="2"/></g><circle r="2" fill="#ffd54a"/>`;
    else if (/large/.test(s)) g = `<g transform="scale(1.35)" fill="${c}"><circle cy="-4" r="3"/><circle cx="4" cy="-1" r="3"/><circle cx="2.5" cy="3.5" r="3"/><circle cx="-2.5" cy="3.5" r="3"/><circle cx="-4" cy="-1" r="3"/></g><circle r="2.4" fill="#ffd54a"/>`;
    else g = `<g transform="scale(.88)" fill="${c}"><circle cy="-4" r="3"/><circle cx="4" cy="-1" r="3"/><circle cx="2.5" cy="3.5" r="3"/><circle cx="-2.5" cy="3.5" r="3"/><circle cx="-4" cy="-1" r="3"/></g><circle r="1.6" fill="#ffd54a"/>`;
  } else if (k === 'pom') {
    const pc = /colorful/.test(s) ? RAINBOW[(idx || 0) % RAINBOW.length] : c;
    const pr = /large/.test(s) ? 6.6 : /small/.test(s) ? 3.6 : 5.2;
    g = `<circle r="${pr}" fill="${pc}" stroke="#0003" stroke-width=".6"/><circle cx="${-pr * 0.28}" cy="${-pr * 0.28}" r="${pr * 0.25}" fill="#fff" opacity=".4"/>`;
  } else if (k === 'ruffle') {
    if (/layered/.test(s)) g = `<path d="M-7 -3Q-3.5-8 0-3T7-3" fill="none" stroke="${c}" stroke-width="1.6"/><path d="M-7 0.5Q-3.5-4.5 0 .5T7 .5" fill="none" stroke="${c}" stroke-width="1.8"/><path d="M-7 4Q-3.5-1 0 4T7 4" fill="none" stroke="${c}" stroke-width="2"/>`;
    else if (/double/.test(s)) g = `<path d="M-7 -2Q-3.5-7 0-2T7-2" fill="none" stroke="${c}" stroke-width="1.8"/><path d="M-7 2.5Q-3.5-2.5 0 2.5T7 2.5" fill="none" stroke="${c}" stroke-width="2"/>`;
    else g = `<path d="M-7 0Q-3.5-6 0 0T7 0" fill="none" stroke="${c}" stroke-width="2.2"/>`;
  } else if (k === 'bow') {
    g = `<path d="M0 0L-6-4V4ZM0 0L6-4V4Z" fill="${c}"/>`;
  } else if (k === 'emb') {
    if (/floral/.test(s)) g = `<path d="M0 5V-3" stroke="${c}" stroke-width="1.3"/><circle cy="-4.5" r="2.2" fill="${c}"/><circle cx="-2.5" cy="-2" r="1.8" fill="${c}"/><circle cx="2.5" cy="-2" r="1.8" fill="${c}"/><path d="M0 2L-3.5 0M0 2L3.5 0" stroke="${c}" stroke-width="1.2"/>`;
    else if (/machine/.test(s)) g = `<path d="M-5 2L0-4L5 2M-3.5 4L0 0L3.5 4" fill="none" stroke="${c}" stroke-width="1.6" stroke-linecap="round"/>`;
    else g = `<path d="M0-5.5L1.5-1.5 5.5 0 1.5 1.5 0 5.5-1.5 1.5-5.5 0-1.5-1.5Z" fill="${c}"/>`;
  } else if (k === 'strip') {
    const sc = /gold/.test(s) ? '#e6b83a' : /silver/.test(s) ? '#d6dfe7' : c;
    if (/zari/.test(s)) g = `<path d="M-6 0Q-3-4 0 0T6 0" fill="none" stroke="${sc}" stroke-width="2.4"/><circle r="1.6" fill="#fff"/>`;
    else g = `<polygon points="-6,-2 6,-2 4,2.2 -4,2.2" fill="${sc}" stroke="#0003" stroke-width=".5"/><line x1="-4" y1="-.5" x2="4" y2="-.5" stroke="#fff" stroke-width=".8" opacity=".7"/>`;
  } else {
    g = `<circle r="2.8" fill="${c}" stroke="#0004" stroke-width=".6"/>`;
  }
  return `<g transform="translate(${x} ${y})">${g}</g>`;
}

export function trimSvg(o: StudioLayerItem): string {
  const L = o.len || 120;
  const B = o.bend || 0;
  const cnt = Math.max(3, o.cnt || 9);
  const y0 = -B / 3;
  const x0 = -L / 2;
  const x1 = L / 2;
  const opt = o.opt || o.label || '';
  if (o.kind === 'line') {
    return lacePath(x0, y0, 0, B, x1, y0, o.c || '#e3b23c', opt);
  }
  let h = '';
  for (let i = 0; i < cnt; i++) {
    const t = i / (cnt - 1);
    const px = Q(x0, 0, x1, t);
    const py = Q(y0, B, y0, t);
    h += mot(o.kind || 'seq', px, py, o.c || '#e3b23c', opt, i);
  }
  return h;
}

export function zonePoints(z: string): [number, number][][] {
  const a: [number, number][] = [];
  const b: [number, number][] = [];
  if (z === 'neck') {
    for (let i = 0; i <= 10; i++) {
      const t = i / 10;
      a.push([Q(236, 300, 364, t), Q(104, 175, 104, t) + 9]);
    }
    return [a];
  }
  if (z === 'sleeve') {
    for (let i = 0; i < 6; i++) {
      const x = 68 + i * 13.6;
      const y = 401 + i * 6;
      a.push([x, y]);
      b.push([600 - x, y]);
    }
    return [a, b];
  }
  if (z === 'front') {
    for (let i = 0; i < 6; i++) {
      a.push([272, 160 + i * 45]);
      b.push([328, 160 + i * 45]);
    }
    return [a, b];
  }
  if (z === 'waist' || z === 'bottom') {
    for (let i = 0; i <= 10; i++) a.push([196 + i * 20.8, z === 'waist' ? 388 : 448]);
    return [a];
  }
  if (z === 'dupatta') {
    for (let i = 0; i <= 10; i++) {
      const t = i / 10;
      a.push([190 + t * 210, 120 + t * 275]);
    }
    return [a];
  }
  if (z === 'back') {
    for (let i = 0; i <= 8; i++) {
      const t = i / 8;
      a.push([230 + t * 140, 145]);
    }
    return [a];
  }
  return [];
}

export interface GarmentPartOption {
  id: string;
  label: string;
  category: 'pocket' | 'neck' | 'cuff';
  defaultW: number;
  defaultH: number;
}

export const GARMENT_PARTS: GarmentPartOption[] = [
  { id: 'pocket-patch-pair', label: 'Patch Pockets (Pair)', category: 'pocket', defaultW: 130, defaultH: 60 },
  { id: 'pocket-angled-pair', label: 'Angled Welt Pockets', category: 'pocket', defaultW: 140, defaultH: 48 },
  { id: 'pocket-flap-pair', label: 'Flap Pockets (Pair)', category: 'pocket', defaultW: 132, defaultH: 64 },
  { id: 'pocket-chest-single', label: 'Single Chest Pocket', category: 'pocket', defaultW: 44, defaultH: 50 },
  { id: 'neck-v-piping', label: 'V-Neck Piping', category: 'neck', defaultW: 84, defaultH: 68 },
  { id: 'neck-round-placket', label: 'Round Button Placket', category: 'neck', defaultW: 84, defaultH: 112 },
  { id: 'neck-mandarin', label: 'Mandarin Stand Collar', category: 'neck', defaultW: 82, defaultH: 58 },
  { id: 'neck-sweetheart', label: 'Sweetheart Border', category: 'neck', defaultW: 92, defaultH: 54 },
  { id: 'neck-keyhole', label: 'Keyhole Neckline', category: 'neck', defaultW: 84, defaultH: 66 },
  { id: 'neck-square', label: 'Square Frame Neck', category: 'neck', defaultW: 86, defaultH: 54 },
  { id: 'cuff-sleeve-pair', label: 'Sleeve Cuff Bands (Pair)', category: 'cuff', defaultW: 210, defaultH: 26 },
  { id: 'cuff-button-line', label: 'Center Button Line', category: 'cuff', defaultW: 26, defaultH: 140 },
  { id: 'cuff-hem-band', label: 'Contrast Hem Border', category: 'cuff', defaultW: 170, defaultH: 24 },
];

export function partSvg(partId: string, color: string, accent = '#e3b23c'): string {
  switch (partId) {
    case 'pocket-patch-pair':
      return `
        <g>
          <path d="M-64 -20 H-28 V14 Q-46 28 -64 14 Z" fill="${color}" fill-opacity="0.22" stroke="${color}" stroke-width="2.4"/>
          <path d="M-64 -20 H-28" stroke="${accent}" stroke-width="4.5" stroke-linecap="round"/>
          <path d="M-60 -12 V10 Q-46 22 -32 10 V-12" fill="none" stroke="${color}" stroke-width="1" stroke-dasharray="3 2.5" opacity="0.7"/>
          <path d="M28 -20 H64 V14 Q46 28 28 14 Z" fill="${color}" fill-opacity="0.22" stroke="${color}" stroke-width="2.4"/>
          <path d="M28 -20 H64" stroke="${accent}" stroke-width="4.5" stroke-linecap="round"/>
          <path d="M32 -12 V10 Q46 22 60 10 V-12" fill="none" stroke="${color}" stroke-width="1" stroke-dasharray="3 2.5" opacity="0.7"/>
        </g>`;
    case 'pocket-angled-pair':
      return `
        <g>
          <path d="M-68 12 L-30 -14 L-24 -6 L-62 20 Z" fill="${color}" stroke="#141820" stroke-opacity="0.25" stroke-width="1.2"/>
          <line x1="-65" y1="22" x2="-22" y2="-4" stroke="${accent}" stroke-width="1.4" stroke-dasharray="3 2"/>
          <path d="M68 12 L30 -14 L24 -6 L62 20 Z" fill="${color}" stroke="#141820" stroke-opacity="0.25" stroke-width="1.2"/>
          <line x1="65" y1="22" x2="22" y2="-4" stroke="${accent}" stroke-width="1.4" stroke-dasharray="3 2"/>
        </g>`;
    case 'pocket-flap-pair':
      return `
        <g>
          <path d="M-64 -16 H-28 V18 Q-46 28 -64 18 Z" fill="${color}" fill-opacity="0.18" stroke="${color}" stroke-width="2"/>
          <path d="M-66 -22 H-26 V-8 L-46 -1 L-66 -8 Z" fill="${color}" stroke="#141820" stroke-opacity="0.3" stroke-width="1.2"/>
          <circle cx="-46" cy="-9" r="3.2" fill="${accent}"/>
          <path d="M28 -16 H64 V18 Q46 28 28 18 Z" fill="${color}" fill-opacity="0.18" stroke="${color}" stroke-width="2"/>
          <path d="M26 -22 H66 V-8 L46 -1 L26 -8 Z" fill="${color}" stroke="#141820" stroke-opacity="0.3" stroke-width="1.2"/>
          <circle cx="46" cy="-9" r="3.2" fill="${accent}"/>
        </g>`;
    case 'pocket-chest-single':
      return `
        <g>
          <path d="M-18 -20 H18 V12 L0 24 L-18 12 Z" fill="${color}" fill-opacity="0.2" stroke="${color}" stroke-width="2.2"/>
          <path d="M-18 -20 H18" stroke="${accent}" stroke-width="4"/>
          <path d="M-14 -12 V9 L0 19 L14 9 V-12" fill="none" stroke="${color}" stroke-width="1" stroke-dasharray="2.5 2"/>
        </g>`;
    case 'neck-v-piping':
      return `
        <g>
          <path d="M-36 -26 L0 30 L36 -26" fill="none" stroke="${color}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
          <path d="M-30 -26 L0 21 L30 -26" fill="none" stroke="${accent}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
        </g>`;
    case 'neck-round-placket':
      return `
        <g>
          <path d="M-34 -42 Q0 -14 34 -42" fill="none" stroke="${color}" stroke-width="5.5" stroke-linecap="round"/>
          <rect x="-7" y="-28" width="14" height="76" rx="2" fill="${color}" fill-opacity="0.16" stroke="${color}" stroke-width="2.6"/>
          <circle cx="0" cy="-16" r="2.6" fill="${accent}"/>
          <circle cx="0" cy="0" r="2.6" fill="${accent}"/>
          <circle cx="0" cy="16" r="2.6" fill="${accent}"/>
          <circle cx="0" cy="32" r="2.6" fill="${accent}"/>
        </g>`;
    case 'neck-mandarin':
      return `
        <g>
          <path d="M-30 -18 Q0 -3 30 -18 L34 -2 Q0 14 -34 -2 Z" fill="${color}" stroke="#141820" stroke-opacity="0.25" stroke-width="1.3"/>
          <path d="M-6 6 V32 M6 6 V32" stroke="${color}" stroke-width="2.4" stroke-linecap="round"/>
          <circle cx="0" cy="14" r="2.5" fill="${accent}"/>
          <circle cx="0" cy="25" r="2.5" fill="${accent}"/>
        </g>`;
    case 'neck-sweetheart':
      return `
        <g>
          <path d="M-38 -20 Q-18 -2 0 18 Q18 -2 38 -20" fill="none" stroke="${color}" stroke-width="5.5" stroke-linecap="round"/>
          <path d="M-34 -16 Q-17 0 0 13 Q17 0 34 -16" fill="none" stroke="${accent}" stroke-width="1.8" stroke-dasharray="3 2"/>
        </g>`;
    case 'neck-keyhole':
      return `
        <g>
          <path d="M-34 -22 Q0 -4 34 -22" fill="none" stroke="${color}" stroke-width="5" stroke-linecap="round"/>
          <path d="M0 -10 C-10 4 -10 22 0 28 C10 22 10 4 0 -10 Z" fill="none" stroke="${color}" stroke-width="3.2"/>
          <circle cx="-4" cy="-9" r="2.4" fill="${accent}"/>
          <circle cx="4" cy="-9" r="2.4" fill="${accent}"/>
        </g>`;
    case 'neck-square':
      return `
        <g>
          <path d="M-34 -22 V16 H34 V-22" fill="none" stroke="${color}" stroke-width="5.5" stroke-linejoin="miter"/>
          <path d="M-28 -22 V10 H28 V-22" fill="none" stroke="${accent}" stroke-width="1.8" stroke-dasharray="3 2.5"/>
        </g>`;
    case 'cuff-sleeve-pair':
      return `
        <g>
          <rect x="-105" y="-10" width="44" height="14" rx="2" fill="${color}" stroke="#141820" stroke-opacity="0.2" stroke-width="1"/>
          <line x1="-103" y1="-3" x2="-63" y2="-3" stroke="${accent}" stroke-width="2" stroke-dasharray="3 2"/>
          <rect x="61" y="-10" width="44" height="14" rx="2" fill="${color}" stroke="#141820" stroke-opacity="0.2" stroke-width="1"/>
          <line x1="63" y1="-3" x2="103" y2="-3" stroke="${accent}" stroke-width="2" stroke-dasharray="3 2"/>
        </g>`;
    case 'cuff-button-line':
      return `
        <g>
          <rect x="-6" y="-64" width="12" height="128" rx="3" fill="${color}" fill-opacity="0.18" stroke="${color}" stroke-width="2"/>
          <circle cx="0" cy="-48" r="3.4" fill="${accent}" stroke="${color}" stroke-width="1"/>
          <circle cx="0" cy="-24" r="3.4" fill="${accent}" stroke="${color}" stroke-width="1"/>
          <circle cx="0" cy="0" r="3.4" fill="${accent}" stroke="${color}" stroke-width="1"/>
          <circle cx="0" cy="24" r="3.4" fill="${accent}" stroke="${color}" stroke-width="1"/>
          <circle cx="0" cy="48" r="3.4" fill="${accent}" stroke="${color}" stroke-width="1"/>
        </g>`;
    case 'cuff-hem-band':
    default:
      return `
        <g>
          <rect x="-82" y="-9" width="164" height="18" rx="2" fill="${color}" stroke="#141820" stroke-opacity="0.2" stroke-width="1"/>
          <line x1="-78" y1="-4" x2="78" y2="-4" stroke="${accent}" stroke-width="1.8" stroke-dasharray="4 3"/>
          <line x1="-78" y1="4" x2="78" y2="4" stroke="${accent}" stroke-width="1.8" stroke-dasharray="4 3"/>
        </g>`;
  }
}
