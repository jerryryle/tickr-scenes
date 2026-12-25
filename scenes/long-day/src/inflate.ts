// Unpacks raw deflate (RFC 1951), which tools/rows/build.ts packs the designs' tables with (rows.ts). A browser's
// own unpacker is asynchronous, and a building needs its design in the frame that draws it.
const LEN_BASE = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258];
const LEN_BITS = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
const DIST_BASE = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577];
const DIST_BITS = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13];
const CODE_ORDER = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];

// A code's table: for the next `bits` bits of the input, the symbol they start with, times 16, plus its length.
interface CodeTable { at: Uint16Array; bits: number }
function codeTable(lengths: ArrayLike<number>): CodeTable {
  const bits = Math.max(1, ...Array.from(lengths)), at = new Uint16Array(1 << bits);
  let code = 0;
  for (let l = 1; l <= bits; l++, code <<= 1) for (let s = 0; s < lengths.length; s++) if (lengths[s] === l) {
    let r = 0; for (let k = 0; k < l; k++) r |= (code >> k & 1) << (l - 1 - k);   // (a code's bits come first one first)
    for (; r < at.length; r += 1 << l) at[r] = s * 16 + l;
    code++;
  }
  return { at, bits };
}

// `size` is how many bytes `src` unpacks to.
export function inflate(src: Uint8Array, size: number): Uint8Array {
  const out = new Uint8Array(size);
  let i = 0, o = 0, hold = 0, held = 0;
  const need = (n: number) => { while (held < n) { hold |= src[i++] << held; held += 8; } };
  const take = (n: number) => { need(n); const v = hold & ((1 << n) - 1); hold >>>= n; held -= n; return v; };
  const symbol = (T: CodeTable) => { need(T.bits); const e = T.at[hold & ((1 << T.bits) - 1)]; hold >>>= e & 15; held -= e & 15; return e >> 4; };
  for (let last = 0; !last;) {
    last = take(1);
    const kind = take(2);
    if (kind === 0) {   // (stored as it is, from the next whole byte)
      i -= held >> 3; hold = held = 0;
      const n = src[i] | src[i + 1] << 8; i += 4;
      out.set(src.subarray(i, i + n), o); i += n; o += n;
      continue;
    }
    let lit: CodeTable, dist: CodeTable;
    if (kind === 1) {
      lit = codeTable(Array.from({ length: 288 }, (_, s) => (s < 144 ? 8 : s < 256 ? 9 : s < 280 ? 7 : 8))); dist = codeTable(new Array(30).fill(5));
    } else {
      const nl = take(5) + 257, nd = take(5) + 1, nc = take(4) + 4, cl = new Array(19).fill(0), l: number[] = [];
      for (let k = 0; k < nc; k++) cl[CODE_ORDER[k]] = take(3);
      const C = codeTable(cl);
      while (l.length < nl + nd) {
        const s = symbol(C), was = l[l.length - 1];
        if (s < 16) l.push(s); else for (let n = s === 16 ? 3 + take(2) : s === 17 ? 3 + take(3) : 11 + take(7); n > 0; n--) l.push(s === 16 ? was : 0);
      }
      lit = codeTable(l.slice(0, nl)); dist = codeTable(l.slice(nl));
    }
    for (let s = symbol(lit); s !== 256; s = symbol(lit)) {
      if (s < 256) out[o++] = s;
      else {
        const n = LEN_BASE[s - 257] + take(LEN_BITS[s - 257]), d = symbol(dist), back = DIST_BASE[d] + take(DIST_BITS[d]);
        for (const end = o + n; o < end; o++) out[o] = out[o - back];
      }
    }
  }
  if (o !== size) throw new Error(`inflate: ${o} bytes, not ${size}`);
  return out;
}
