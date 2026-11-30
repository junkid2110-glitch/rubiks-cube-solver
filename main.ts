import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const FACES = 'URFDLB';
const CORNER_FACELET = [
  [8, 9, 20], [6, 18, 38], [0, 36, 47], [2, 45, 11],
  [29, 26, 15], [27, 44, 24], [33, 53, 42], [35, 17, 51],
];
const EDGE_FACELET = [
  [5, 10], [7, 19], [3, 37], [1, 46],
  [32, 16], [28, 25], [30, 43], [34, 52],
  [23, 12], [21, 41], [50, 39], [48, 14],
];
const CORNER_COLOR = ['URF', 'UFL', 'ULB', 'UBR', 'DFR', 'DLF', 'DBL', 'DRB'];
const EDGE_COLOR = ['UR', 'UF', 'UL', 'UB', 'DR', 'DF', 'DL', 'DB', 'FR', 'FL', 'BL', 'BR'];

interface Cubie {
  cp: Int8Array;
  co: Int8Array;
  ep: Int8Array;
  eo: Int8Array;
}

const makeCubie = (
  cp = [0, 1, 2, 3, 4, 5, 6, 7],
  co = [0, 0, 0, 0, 0, 0, 0, 0],
  ep = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
  eo = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
): Cubie => ({
  cp: Int8Array.from(cp),
  co: Int8Array.from(co),
  ep: Int8Array.from(ep),
  eo: Int8Array.from(eo),
});

function mul(a: Cubie, b: Cubie): Cubie {
  const cp = new Int8Array(8);
  const co = new Int8Array(8);
  const ep = new Int8Array(12);
  const eo = new Int8Array(12);
  for (let i = 0; i < 8; i++) {
    const f = b.cp[i];
    cp[i] = a.cp[f];
    let o = a.co[f] + b.co[i];
    if (o >= 3) o -= 3;
    co[i] = o;
  }
  for (let i = 0; i < 12; i++) {
    const f = b.ep[i];
    ep[i] = a.ep[f];
    eo[i] = a.eo[f] ^ b.eo[i];
  }
  return { cp, co, ep, eo };
}

function mulInto(a: Cubie, b: Cubie, out: Cubie) {
  const acp = a.cp, aco = a.co, aep = a.ep, aeo = a.eo;
  const bcp = b.cp, bco = b.co, bep = b.ep, beo = b.eo;
  const ocp = out.cp, oco = out.co, oep = out.ep, oeo = out.eo;
  for (let i = 0; i < 8; i++) {
    const f = bcp[i];
    ocp[i] = acp[f];
    let o = aco[f] + bco[i];
    if (o >= 3) o -= 3;
    oco[i] = o;
  }
  for (let i = 0; i < 12; i++) {
    const f = bep[i];
    oep[i] = aep[f];
    oeo[i] = aeo[f] ^ beo[i];
  }
}

function inv(a: Cubie): Cubie {
  const cp = new Int8Array(8);
  const co = new Int8Array(8);
  const ep = new Int8Array(12);
  const eo = new Int8Array(12);
  for (let i = 0; i < 8; i++) {
    cp[a.cp[i]] = i;
    co[a.cp[i]] = (3 - a.co[i]) % 3;
  }
  for (let i = 0; i < 12; i++) {
    ep[a.ep[i]] = i;
    eo[a.ep[i]] = a.eo[i];
  }
  return { cp, co, ep, eo };
}

const BASIC: Cubie[] = [
  makeCubie([3, 0, 1, 2, 4, 5, 6, 7], [0, 0, 0, 0, 0, 0, 0, 0], [3, 0, 1, 2, 4, 5, 6, 7, 8, 9, 10, 11], [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]),
  makeCubie([4, 1, 2, 0, 7, 5, 6, 3], [2, 0, 0, 1, 1, 0, 0, 2], [8, 1, 2, 3, 11, 5, 6, 7, 4, 9, 10, 0], [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]),
  makeCubie([1, 5, 2, 3, 0, 4, 6, 7], [1, 2, 0, 0, 2, 1, 0, 0], [0, 9, 2, 3, 4, 8, 6, 7, 1, 5, 10, 11], [0, 1, 0, 0, 0, 1, 0, 0, 1, 1, 0, 0]),
  makeCubie([0, 1, 2, 3, 5, 6, 7, 4], [0, 0, 0, 0, 0, 0, 0, 0], [0, 1, 2, 3, 5, 6, 7, 4, 8, 9, 10, 11], [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]),
  makeCubie([0, 2, 6, 3, 4, 1, 5, 7], [0, 1, 2, 0, 0, 2, 1, 0], [0, 1, 10, 3, 4, 5, 9, 7, 8, 2, 6, 11], [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]),
  makeCubie([0, 1, 3, 7, 4, 5, 2, 6], [0, 0, 1, 2, 0, 0, 2, 1], [0, 1, 2, 11, 4, 5, 6, 10, 8, 9, 3, 7], [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 1]),
];

const MOVES: Cubie[] = [];
for (let f = 0; f < 6; f++) {
  let c = BASIC[f];
  for (let p = 0; p < 3; p++) {
    MOVES.push(c);
    c = mul(c, BASIC[f]);
  }
}

const P2_MOVES = [0, 1, 2, 4, 7, 9, 10, 11, 13, 16];
const P2_FACE = P2_MOVES.map((m) => (m / 3) | 0);
const IS_G1 = new Uint8Array(18);
for (const m of P2_MOVES) IS_G1[m] = 1;
const NON_G1_MOVES = [3, 5, 6, 8, 12, 14, 15, 17];

const S_U4 = makeCubie([3, 0, 1, 2, 7, 4, 5, 6], [0, 0, 0, 0, 0, 0, 0, 0], [3, 0, 1, 2, 7, 4, 5, 6, 11, 8, 9, 10], [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1]);
const S_F2 = makeCubie([5, 4, 7, 6, 1, 0, 3, 2], [0, 0, 0, 0, 0, 0, 0, 0], [6, 5, 4, 7, 2, 1, 0, 3, 9, 8, 11, 10], [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
const S_LR2 = makeCubie([1, 0, 3, 2, 5, 4, 7, 6], [0, 0, 0, 0, 0, 0, 0, 0], [2, 1, 0, 3, 6, 5, 4, 7, 9, 8, 11, 10], [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);

const S_URF3 = (() => {
  const fmap: Record<string, string> = { U: 'R', R: 'F', F: 'U', D: 'L', L: 'B', B: 'D' };
  const cp = new Int8Array(8);
  const co = new Int8Array(8);
  for (let i = 0; i < 8; i++) {
    const cols = CORNER_COLOR[i].split('').map((ch) => fmap[ch]);
    let ori = 0;
    while (cols[ori] !== 'U' && cols[ori] !== 'D') ori++;
    const c1 = cols[(ori + 1) % 3];
    const c2 = cols[(ori + 2) % 3];
    cp[i] = CORNER_COLOR.findIndex((cc) => cc[0] === cols[ori] && cc[1] === c1 && cc[2] === c2);
    co[i] = ori;
  }
  const ep = new Int8Array(12);
  const eo = new Int8Array(12);
  for (let i = 0; i < 12; i++) {
    const a = fmap[EDGE_COLOR[i][0]];
    const b = fmap[EDGE_COLOR[i][1]];
    let j = EDGE_COLOR.findIndex((ec) => ec[0] === a && ec[1] === b);
    let o = 0;
    if (j < 0) {
      j = EDGE_COLOR.findIndex((ec) => ec[0] === b && ec[1] === a);
      o = 1;
    }
    ep[i] = j;
    eo[i] = o;
  }
  return { cp, co, ep, eo };
})();
const S_URF3_INV = inv(S_URF3);

const SYM: Cubie[] = new Array(16);
const SYM_INV: Cubie[] = new Array(16);
const symInv = new Uint8Array(16);
const symMult = new Uint8Array(256);
{
  let c = makeCubie();
  for (let u4 = 0; u4 < 4; u4++) {
    for (let f2 = 0; f2 < 2; f2++) {
      for (let lr2 = 0; lr2 < 2; lr2++) {
        SYM[(u4 << 2) | (f2 << 1) | lr2] = c;
        c = mul(c, S_LR2);
      }
      c = mul(c, S_F2);
    }
    c = mul(c, S_U4);
  }
  for (let i = 0; i < 16; i++) {
    SYM_INV[i] = inv(SYM[i]);
    for (let j = 0; j < 16; j++) {
      const p = mul(SYM[i], SYM[j]);
      const pm = (i ^ j) & 1;
      for (let k = 0; k < 16; k++) {
        if (pm !== (k & 1)) continue;
        let ok = true;
        for (let t = 0; t < 8; t++) if (p.cp[t] !== SYM[k].cp[t]) { ok = false; break; }
        if (ok) for (let t = 0; t < 12; t++) if (p.ep[t] !== SYM[k].ep[t]) { ok = false; break; }
        if (ok) {
          symMult[i * 16 + j] = k;
          if (k === 0) symInv[i] = j;
          break;
        }
      }
    }
  }
}

function conjCubie(c: Cubie, s: number): Cubie {
  const res = mul(mul(SYM_INV[s], c), SYM[s]);
  if (s & 1) for (let i = 0; i < 8; i++) if (res.co[i]) res.co[i] = 3 - res.co[i];
  return res;
}

const moveConj = new Uint8Array(18 * 16);
for (let m = 0; m < 18; m++) {
  for (let s = 0; s < 16; s++) {
    const cm = conjCubie(MOVES[m], s);
    for (let k = 0; k < 18; k++) {
      let ok = true;
      for (let i = 0; i < 8; i++) if (cm.cp[i] !== MOVES[k].cp[i] || cm.co[i] !== MOVES[k].co[i]) { ok = false; break; }
      if (ok) for (let i = 0; i < 12; i++) if (cm.ep[i] !== MOVES[k].ep[i] || cm.eo[i] !== MOVES[k].eo[i]) { ok = false; break; }
      if (ok) { moveConj[s * 18 + m] = k; break; }
    }
  }
}

const unconjMove = [new Uint8Array(18), new Uint8Array(18), new Uint8Array(18)];
for (let m = 0; m < 18; m++) {
  unconjMove[0][m] = m;
  const m1 = mul(mul(S_URF3, MOVES[m]), S_URF3_INV);
  const m2 = mul(mul(S_URF3_INV, MOVES[m]), S_URF3);
  for (let k = 0; k < 18; k++) {
    let ok1 = true, ok2 = true;
    for (let i = 0; i < 8; i++) {
      if (m1.cp[i] !== MOVES[k].cp[i] || m1.co[i] !== MOVES[k].co[i]) ok1 = false;
      if (m2.cp[i] !== MOVES[k].cp[i] || m2.co[i] !== MOVES[k].co[i]) ok2 = false;
    }
    if (ok1) unconjMove[1][m] = k;
    if (ok2) unconjMove[2][m] = k;
  }
}

function fromFacelets(s: string): Cubie {
  const c = makeCubie();
  for (let i = 0; i < 8; i++) {
    let ori = 0;
    while (s[CORNER_FACELET[i][ori]] !== 'U' && s[CORNER_FACELET[i][ori]] !== 'D') ori++;
    const col1 = s[CORNER_FACELET[i][(ori + 1) % 3]];
    const col2 = s[CORNER_FACELET[i][(ori + 2) % 3]];
    c.cp[i] = CORNER_COLOR.findIndex((cc) => cc[0] === s[CORNER_FACELET[i][ori]] && cc[1] === col1 && cc[2] === col2);
    c.co[i] = ori;
  }
  for (let i = 0; i < 12; i++) {
    const a = s[EDGE_FACELET[i][0]];
    const b = s[EDGE_FACELET[i][1]];
    let j = EDGE_COLOR.findIndex((ec) => ec[0] === a && ec[1] === b);
    let o = 0;
    if (j < 0) {
      j = EDGE_COLOR.findIndex((ec) => ec[0] === b && ec[1] === a);
      o = 1;
    }
    c.ep[i] = j;
    c.eo[i] = o;
  }
  return c;
}

function isSolved(c: Cubie): boolean {
  for (let i = 0; i < 8; i++) if (c.cp[i] !== i || c.co[i] !== 0) return false;
  for (let i = 0; i < 12; i++) if (c.ep[i] !== i || c.eo[i] !== 0) return false;
  return true;
}

const Cnk = Array.from({ length: 13 }, () => new Int32Array(13));
for (let n = 0; n <= 12; n++) {
  Cnk[n][0] = 1;
  for (let k = 1; k <= n; k++) Cnk[n][k] = Cnk[n - 1][k - 1] + Cnk[n - 1][k];
}

function getTwist(c: Cubie): number {
  let r = 0;
  for (let i = 0; i < 7; i++) r = r * 3 + c.co[i];
  return r;
}
function setTwist(c: Cubie, tw: number) {
  let s = 0;
  for (let i = 6; i >= 0; i--) {
    const v = tw % 3;
    c.co[i] = v;
    s += v;
    tw = (tw / 3) | 0;
  }
  c.co[7] = (3 - (s % 3)) % 3;
}
function getFlip(c: Cubie): number {
  let r = 0;
  for (let i = 0; i < 11; i++) r = (r << 1) | c.eo[i];
  return r;
}
function setFlip(c: Cubie, fl: number) {
  let s = 0;
  for (let i = 10; i >= 0; i--) {
    const v = fl & 1;
    c.eo[i] = v;
    s ^= v;
    fl >>= 1;
  }
  c.eo[11] = s;
}
function getSlice(c: Cubie): number {
  let s = 0, x = 0;
  for (let j = 11; j >= 0; j--) if (c.ep[j] >= 8) s += Cnk[11 - j][++x];
  return s;
}
function setSlice(c: Cubie, idx: number) {
  let x = 4, s = 8, o = 0;
  for (let j = 0; j < 12; j++) {
    if (x > 0 && idx >= Cnk[11 - j][x]) {
      idx -= Cnk[11 - j][x--];
      c.ep[j] = s++;
    } else c.ep[j] = o++;
  }
}

function permToIdx(arr: Int8Array, offset: number, len: number): number {
  let idx = 0;
  for (let i = 0; i < len - 1; i++) {
    let cnt = 0;
    const v = arr[offset + i];
    for (let j = i + 1; j < len; j++) if (arr[offset + j] < v) cnt++;
    idx = (idx + cnt) * (len - 1 - i);
  }
  return idx;
}
function idxToPerm(arr: Int8Array, offset: number, len: number, idx: number, baseVal: number) {
  const avail = [0, 1, 2, 3, 4, 5, 6, 7];
  const digits = new Int32Array(len);
  for (let i = len - 1; i >= 0; i--) {
    const radix = len - i;
    digits[i] = idx % radix;
    idx = (idx / radix) | 0;
  }
  for (let i = 0; i < len; i++) {
    const d = digits[i];
    arr[offset + i] = baseVal + avail[d];
    avail.splice(d, 1);
  }
}

// Move tables
const twistMove = new Uint16Array(2187 * 18);
const twistConj = new Uint16Array(2187 * 16);
const flipMove = new Uint16Array(2048 * 18);
const sliceMove = new Uint16Array(495 * 18);
const cpMove = new Uint16Array(40320 * 10);
const cpMove18 = new Uint16Array(40320 * 18);
const udepMove = new Uint16Array(40320 * 10);
const spMove = new Uint8Array(24 * 10);

{
  const c = makeCubie();
  for (let i = 0; i < 2187; i++) {
    setTwist(c, i);
    for (let m = 0; m < 18; m++) twistMove[i * 18 + m] = getTwist(mul(c, MOVES[m]));
    for (let s = 0; s < 16; s++) twistConj[i * 16 + s] = getTwist(conjCubie(c, s));
  }
  for (let i = 0; i < 2048; i++) {
    setFlip(c, i);
    for (let m = 0; m < 18; m++) flipMove[i * 18 + m] = getFlip(mul(c, MOVES[m]));
  }
  for (let i = 0; i < 495; i++) {
    setSlice(c, i);
    for (let m = 0; m < 18; m++) sliceMove[i * 18 + m] = getSlice(mul(c, MOVES[m]));
  }
  const c2 = makeCubie();
  for (let i = 0; i < 40320; i++) {
    idxToPerm(c2.cp, 0, 8, i, 0);
    idxToPerm(c2.ep, 0, 8, i, 0);
    for (let k = 0; k < 10; k++) {
      const res = mul(c2, MOVES[P2_MOVES[k]]);
      cpMove[i * 10 + k] = permToIdx(res.cp, 0, 8);
      udepMove[i * 10 + k] = permToIdx(res.ep, 0, 8);
    }
    for (let m = 0; m < 18; m++) {
      const res = mul(c2, MOVES[m]);
      cpMove18[i * 18 + m] = permToIdx(res.cp, 0, 8);
    }
  }
  for (let i = 0; i < 24; i++) {
    idxToPerm(c2.ep, 8, 4, i, 8);
    for (let k = 0; k < 10; k++) {
      const res = mul(c2, MOVES[P2_MOVES[k]]);
      spMove[i * 10 + k] = permToIdx(res.ep, 8, 4);
    }
  }
}

// FlipSlice 16-sym reduction
const raw2sym = new Int32Array(495 * 2048).fill(-1);
const sym2raw = new Int32Array(64430);
const selfSym = new Uint16Array(64430);
let numCls = 0;
{
  const c = makeCubie();
  const slConj = new Uint16Array(495 * 16);
  const slFlipXor = new Uint16Array(495 * 16);
  for (let sl = 0; sl < 495; sl++) {
    setSlice(c, sl);
    for (let s = 0; s < 16; s++) {
      const cc = conjCubie(c, s);
      slConj[sl * 16 + s] = getSlice(cc);
      let mask = 0;
      for (let i = 0; i < 11; i++) {
        mask = (mask << 1) | (SYM_INV[s].eo[c.ep[SYM[s].ep[i]]] ^ SYM[s].eo[i]);
      }
      slFlipXor[sl * 16 + s] = mask;
    }
  }
  const flPerm = new Uint16Array(2048 * 16);
  for (let fl = 0; fl < 2048; fl++) {
    setFlip(c, fl);
    for (let s = 0; s < 16; s++) {
      let r = 0;
      for (let i = 0; i < 11; i++) r = (r << 1) | c.eo[SYM[s].ep[i]];
      flPerm[fl * 16 + s] = r;
    }
  }
  for (let sl = 0; sl < 495; sl++) {
    for (let fl = 0; fl < 2048; fl++) {
      const raw = (sl << 11) | fl;
      if (raw2sym[raw] !== -1) continue;
      const cls = numCls++;
      sym2raw[cls] = raw;
      let mask = 0;
      for (let s = 0; s < 16; s++) {
        const nraw = (slConj[sl * 16 + s] << 11) | (flPerm[fl * 16 + s] ^ slFlipXor[sl * 16 + s]);
        if (nraw === raw) mask |= 1 << s;
        if (raw2sym[nraw] === -1) raw2sym[nraw] = (cls << 4) | symInv[s];
      }
      selfSym[cls] = mask;
    }
  }
}

const flipSliceMove = new Int32Array(numCls * 18);
for (let cls = 0; cls < numCls; cls++) {
  const raw = sym2raw[cls];
  const slBase = (raw >>> 11) * 18;
  const flBase = (raw & 2047) * 18;
  const outBase = cls * 18;
  for (let m = 0; m < 18; m++) {
    flipSliceMove[outBase + m] = raw2sym[(sliceMove[slBase + m] << 11) | flipMove[flBase + m]];
  }
}

// Fast 0.55s exact-up-to-9 Phase-1 pruning table (4-bit, 70.5 MB)
const TOTAL = numCls * 2187;
const prun = new Uint8Array((TOTAL + 1) >>> 1).fill(0x99);
{
  const nfsA = new Int32Array(18);
  const dsA = new Int32Array(18);
  let curQ = new Int32Array(1);
  curQ[0] = 0;
  prun[0] = 0x90;
  const nxtQ = new Int32Array(12000000);
  for (let d = 0; d <= 6; d++) {
    const nd = d + 1;
    let tail = 0;
    const len = curQ.length;
    for (let qi = 0; qi < len; qi++) {
      const idx = curQ[qi];
      const fs = (idx / 2187) | 0;
      const tw = idx - fs * 2187;
      const fsMBase = fs * 18;
      const twMBase = tw * 18;
      for (let m = 0; m < 18; m++) {
        const fsm = flipSliceMove[fsMBase + m];
        const nfs = fsm >>> 4;
        const ntw = twistConj[twistMove[twMBase + m] * 16 + (fsm & 15)];
        const nidx = nfs * 2187 + ntw;
        const b = nidx >>> 1;
        if (((nidx & 1) ? (prun[b] >>> 4) : (prun[b] & 0x0f)) === 9) {
          if (nidx & 1) prun[b] = (prun[b] & 0x0f) | (nd << 4);
          else prun[b] = (prun[b] & 0xf0) | nd;
          if (d < 6) nxtQ[tail++] = nidx;
          let ss = selfSym[nfs] >>> 1;
          if (ss) {
            for (let s = 1; ss; s++, ss >>>= 1) {
              if (ss & 1) {
                const sidx = nfs * 2187 + twistConj[ntw * 16 + s];
                const sb = sidx >>> 1;
                if (((sidx & 1) ? (prun[sb] >>> 4) : (prun[sb] & 0x0f)) === 9) {
                  if (sidx & 1) prun[sb] = (prun[sb] & 0x0f) | (nd << 4);
                  else prun[sb] = (prun[sb] & 0xf0) | nd;
                  if (d < 6) nxtQ[tail++] = sidx;
                }
              }
            }
          }
        }
      }
    }
    if (d < 6) curQ = nxtQ.slice(0, tail);
  }
  for (let fs = 0; fs < numCls; fs++) {
    const fsBase = fs * 2187;
    const fsMBase = fs * 18;
    for (let m = 0; m < 18; m++) {
      const fsm = flipSliceMove[fsMBase + m];
      nfsA[m] = (fsm >>> 4) * 2187;
      dsA[m] = fsm & 15;
    }
    for (let tw = 0; tw < 2187; tw++) {
      const idx = fsBase + tw;
      if (((idx & 1) ? (prun[idx >>> 1] >>> 4) : (prun[idx >>> 1] & 0x0f)) !== 7) continue;
      const twMBase = tw * 18;
      for (let m = 0; m < 18; m++) {
        const nfsBase = nfsA[m];
        const ntw = twistConj[twistMove[twMBase + m] * 16 + dsA[m]];
        const nidx = nfsBase + ntw;
        const b = nidx >>> 1;
        if (((nidx & 1) ? (prun[b] >>> 4) : (prun[b] & 0x0f)) === 9) {
          if (nidx & 1) prun[b] = (prun[b] & 0x0f) | 0x80;
          else prun[b] = (prun[b] & 0xf0) | 8;
          const nfs = flipSliceMove[fsMBase + m] >>> 4;
          let ss = selfSym[nfs] >>> 1;
          if (ss) {
            for (let s = 1; ss; s++, ss >>>= 1) {
              if (ss & 1) {
                const sidx = nfsBase + twistConj[ntw * 16 + s];
                const sb = sidx >>> 1;
                if (((sidx & 1) ? (prun[sb] >>> 4) : (prun[sb] & 0x0f)) === 9) {
                  if (sidx & 1) prun[sb] = (prun[sb] & 0x0f) | 0x80;
                  else prun[sb] = (prun[sb] & 0xf0) | 8;
                }
              }
            }
          }
        }
      }
    }
  }
}

// Phase 2 pruning tables
function buildPrun(nA: number, nB: number, nMoves: number, moveA: Uint16Array, moveB: Uint8Array): Uint8Array {
  const N = nA * nB;
  const dist = new Uint8Array(N).fill(255);
  const q = new Int32Array(N);
  let head = 0, tail = 0;
  dist[0] = 0;
  q[tail++] = 0;
  while (head < tail) {
    const cur = q[head++];
    const d = dist[cur] + 1;
    const a = (cur / nB) | 0;
    const b = cur - a * nB;
    const aB = a * nMoves, bB = b * nMoves;
    for (let m = 0; m < nMoves; m++) {
      const nxt = moveA[aB + m] * nB + moveB[bB + m];
      if (dist[nxt] === 255) {
        dist[nxt] = d;
        q[tail++] = nxt;
      }
    }
  }
  return dist;
}
const prunCP = buildPrun(40320, 24, 10, cpMove, spMove);
const prunEP = buildPrun(40320, 24, 10, udepMove, spMove);
const prunCPMin = new Uint8Array(40320);
for (let i = 0; i < 40320; i++) {
  let mn = 255;
  const b = i * 24;
  for (let j = 0; j < 24; j++) if (prunCP[b + j] < mn) mn = prunCP[b + j];
  prunCPMin[i] = mn;
}

function simplify(moves: number[]): number[] {
  const st: number[] = [];
  for (const m of moves) {
    if (st.length > 0 && ((st[st.length - 1] / 3) | 0) === ((m / 3) | 0)) {
      const f = (m / 3) | 0;
      const p = ((st[st.length - 1] % 3) + 1 + (m % 3) + 1) % 4;
      st.pop();
      if (p > 0) st.push(f * 3 + (p - 1));
    } else st.push(m);
  }
  return st;
}
function invertMoves(moves: number[]): number[] {
  const out = new Array(moves.length);
  for (let i = 0; i < moves.length; i++) {
    const m = moves[moves.length - 1 - i];
    out[i] = ((m / 3) | 0) * 3 + (2 - (m % 3));
  }
  return out;
}

const p2Moves = new Int32Array(20);
function dfs2(cp: number, udep: number, sp: number, rem: number, lastFace: number, depth: number): boolean {
  if (rem === 0) return cp === 0 && udep === 0 && sp === 0;
  const rem1 = rem - 1;
  const cpB = cp * 10, epB = udep * 10, spB = sp * 10;
  for (let k = 0; k < 10; k++) {
    const f = P2_FACE[k];
    if (f === lastFace || f === lastFace - 3) continue;
    const nsp = spMove[spB + k];
    const ncp = cpMove[cpB + k];
    if (prunCP[ncp * 24 + nsp] > rem1) continue;
    const nep = udepMove[epB + k];
    if (prunEP[nep * 24 + nsp] > rem1) continue;
    p2Moves[depth] = P2_MOVES[k];
    if (dfs2(ncp, nep, nsp, rem1, f, depth + 1)) return true;
  }
  return false;
}

interface CubeState {
  id: string;
  orig: Cubie;
  views: { c: Cubie; axis: number; isInv: boolean }[];
  bestSol: number[];
  bestLen: number;
}

const p1Moves = new Int32Array(20);
const tailStack = new Int32Array(8);
const cubiePool: Cubie[] = Array.from({ length: 10 }, () => makeCubie());
const tmpC1 = makeCubie();
const tmpC2 = makeCubie();

let curState: CubeState;
let curViewCube: Cubie;
let curViewCp = 0;
let curAxis = 0;
let curInv = false;
let curTailLen = 0;
let stopAtLen = 0;
let globalNodes = 0;
let budgetLimit = 0;

function recordSol(d1: number, d2: number) {
  let seq: number[] = [];
  for (let i = 0; i < d1; i++) seq.push(p1Moves[i]);
  for (let i = 0; i < d2; i++) seq.push(p2Moves[i]);
  for (let i = 0; i < curTailLen; i++) seq.push(tailStack[i]);
  seq = simplify(seq);
  if (seq.length < curState.bestLen) {
    let mapped = seq.map((m) => unconjMove[curAxis][m]);
    if (curInv) mapped = invertMoves(mapped);
    curState.bestLen = mapped.length;
    curState.bestSol = mapped;
  }
}

function dfs1Exact(fs: number, s: number, tw: number, rem: number, lastFace: number, depth: number): boolean {
  if (++globalNodes > budgetLimit) return true;
  if (rem === 0) {
    const maxD2 = curState.bestLen - 1 - depth - curTailLen;
    if (maxD2 < 0) return false;
    let cp = curViewCp;
    for (let i = 0; i < depth; i++) cp = cpMove18[cp * 18 + p1Moves[i]];
    if (prunCPMin[cp] > maxD2) return false;
    let src = curViewCube, dst = tmpC1;
    for (let i = 0; i < depth; i++) {
      mulInto(src, MOVES[p1Moves[i]], dst);
      src = dst;
      dst = dst === tmpC1 ? tmpC2 : tmpC1;
    }
    const sp = permToIdx(src.ep, 8, 4);
    const hcp = prunCP[cp * 24 + sp];
    if (hcp > maxD2) return false;
    const udep = permToIdx(src.ep, 0, 8);
    const hep = prunEP[udep * 24 + sp];
    const lb2 = hcp > hep ? hcp : hep;
    if (lb2 > maxD2) return false;
    for (let d2 = lb2; d2 <= maxD2; d2++) {
      if (dfs2(cp, udep, sp, d2, lastFace, 0)) {
        recordSol(depth, d2);
        return curState.bestLen <= stopAtLen;
      }
    }
    return false;
  }
  const rem1 = rem - 1;
  const fsB = fs * 18, twB = tw * 18, sB = s * 16, mcB = s * 18;
  for (let f = 0; f < 6; f++) {
    if (f === lastFace || f === lastFace - 3) continue;
    const f3 = f * 3;
    for (let p = 0; p < 3; p++) {
      const m = f3 + p;
      if (rem1 === 0 && IS_G1[m]) continue;
      const ntw = twistMove[twB + m];
      if (rem1 === 0 && ntw !== 0) continue;
      const fsm = flipSliceMove[fsB + moveConj[mcB + m]];
      const nfs = fsm >>> 4;
      if (rem1 === 0) {
        if (nfs !== 0) continue;
        p1Moves[depth] = m;
        if (dfs1Exact(0, 0, 0, 0, f, depth + 1)) return true;
        continue;
      }
      const ns = symMult[sB + (fsm & 15)];
      if (rem1 < 9) {
        const idx = nfs * 2187 + twistConj[ntw * 16 + ns];
        if (((idx & 1) ? (prun[idx >>> 1] >>> 4) : (prun[idx >>> 1] & 0x0f)) > rem1) continue;
      }
      p1Moves[depth] = m;
      if (dfs1Exact(nfs, ns, ntw, rem1, f, depth + 1)) return true;
    }
  }
  return false;
}

function searchTails(c: Cubie, tailDepth: number, targetT: number, lastFace: number, d1: number): boolean {
  if (globalNodes > budgetLimit || curState.bestLen <= stopAtLen) return true;
  if (tailDepth === targetT) {
    if (d1 + targetT >= curState.bestLen) return false;
    const r = raw2sym[(getSlice(c) << 11) | getFlip(c)];
    const fs = r >>> 4, s = r & 15, tw = getTwist(c);
    const idx = fs * 2187 + twistConj[tw * 16 + s];
    const lb = (idx & 1) ? (prun[idx >>> 1] >>> 4) : (prun[idx >>> 1] & 0x0f);
    if (lb > d1) return false;
    curViewCube = c;
    curViewCp = permToIdx(c.cp, 0, 8);
    curTailLen = targetT;
    return dfs1Exact(fs, s, tw, d1, -1, 0);
  }
  const outC = cubiePool[tailDepth];
  if (tailDepth === targetT - 1) {
    for (let i = 0; i < 8; i++) {
      const m = NON_G1_MOVES[i];
      const f = (m / 3) | 0;
      if (f === lastFace || f === lastFace - 3) continue;
      tailStack[0] = m;
      mulInto(MOVES[m], c, outC);
      if (searchTails(outC, tailDepth + 1, targetT, f, d1)) return true;
    }
  } else {
    const pos = targetT - 1 - tailDepth;
    for (let f = 0; f < 6; f++) {
      if (f === lastFace || f === lastFace - 3) continue;
      const f3 = f * 3;
      for (let p = 0; p < 3; p++) {
        const m = f3 + p;
        tailStack[pos] = m;
        mulInto(MOVES[m], c, outC);
        if (searchTails(outC, tailDepth + 1, targetT, f, d1)) return true;
      }
    }
  }
  return false;
}

function runPass(st: CubeState, p1t: number, tList: number[], stopLen: number, maxNodes: number) {
  if (st.bestLen <= stopLen || p1t >= st.bestLen) return;
  curState = st;
  stopAtLen = stopLen;
  budgetLimit = globalNodes + maxNodes;
  for (const t of tList) {
    const d1 = p1t - t;
    if (d1 < 0) continue;
    for (let vi = 0; vi < 6; vi++) {
      if (st.bestLen <= stopLen || globalNodes > budgetLimit) return;
      const v = st.views[vi];
      curAxis = v.axis;
      curInv = v.isInv;
      searchTails(v.c, 0, t, -1, d1);
    }
  }
}

const moveName = (m: number) => FACES[(m / 3) | 0] + ['', '2', "'"][m % 3];

const I = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const O = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const ids = readdirSync(I).sort();

const states: CubeState[] = ids.map((id) => {
  const orig = fromFacelets(readFileSync(join(I, id, 'cube.txt'), 'utf8').trim());
  const views: { c: Cubie; axis: number; isInv: boolean }[] = [];
  let cFwd = orig;
  let cInv = inv(orig);
  for (let ax = 0; ax < 3; ax++) {
    views.push({ c: cFwd, axis: ax, isInv: false });
    views.push({ c: cInv, axis: ax, isInv: true });
    cFwd = mul(mul(S_URF3_INV, cFwd), S_URF3);
    cInv = mul(mul(S_URF3_INV, cInv), S_URF3);
  }
  return { id, orig, views, bestSol: [], bestLen: isSolved(orig) ? 0 : 30 };
});

// Stage 1: Fast exact-P1 G1-Sandwich p1t = 0..12 (t = 0..3, plus t = 4 at p1t = 12) on ALL 10 cubes (~2.5s total)
for (const st of states) {
  for (let p1t = 0; p1t <= 12; p1t++) {
    const tList: number[] = [];
    const maxT = Math.min(p1t === 12 ? 4 : 3, p1t);
    for (let t = 0; t <= maxT; t++) tList.push(t);
    runPass(st, p1t, tList, 0, 50_000_000);
  }
}

// Stage 2: Deep search with global deterministic node budget (~85M nodes <= ~20s local, <= ~36s server)
const GLOBAL_CAP = 85_000_000;

// Priority A: cubes still >= 18 -> run p1t = 13 (t = 2, 3, 4, 1, 0), stop at <= 16 so we don't re-run p1t=13
{
  const hard = states.filter((s) => s.bestLen >= 18);
  for (let i = 0; i < hard.length && globalNodes < GLOBAL_CAP; i++) {
    const share = Math.min(25_000_000, Math.floor((GLOBAL_CAP - globalNodes) / (hard.length - i)));
    runPass(hard[i], 13, [2, 3, 4, 1, 0], 16, share);
  }
}

// Priority B: cubes at 17 (that didn't already run p1t = 13) -> run p1t = 13 hunting for 16
{
  const med = states.filter((s) => s.bestLen === 17);
  for (let i = 0; i < med.length && globalNodes < GLOBAL_CAP; i++) {
    const share = Math.min(12_000_000, Math.floor((GLOBAL_CAP - globalNodes) / (med.length - i)));
    runPass(med[i], 13, [2, 3, 4, 1, 0], 16, share);
  }
}

// Priority C: cubes STILL >= 18 -> run p1t = 14 (t = 2, 3, 4, 1, 0) stopping as soon as <= 17
{
  const hard = states.filter((s) => s.bestLen >= 18);
  for (let i = 0; i < hard.length && globalNodes < GLOBAL_CAP; i++) {
    const share = Math.min(35_000_000, Math.floor((GLOBAL_CAP - globalNodes) / (hard.length - i)));
    runPass(hard[i], 14, [2, 3, 4, 1, 0], 17, share);
  }
}

// Priority D: remaining budget -> cubes at 17 run p1t = 14 (t = 2, 3, 4) hunting for 16
{
  const med = states.filter((s) => s.bestLen === 17);
  for (let i = 0; i < med.length && globalNodes < GLOBAL_CAP; i++) {
    const share = Math.min(15_000_000, Math.floor((GLOBAL_CAP - globalNodes) / (med.length - i)));
    runPass(med[i], 14, [2, 3, 4], 16, share);
  }
}

for (const st of states) {
  mkdirSync(join(O, st.id), { recursive: true });
  writeFileSync(join(O, st.id, 'solution.txt'), st.bestSol.map(moveName).join(' ') + '\n');
}
