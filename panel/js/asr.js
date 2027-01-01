/* FLUX v6.12 — yerel konuşma tanıma (Türkçe, İngilizce). Ekrandan bağımsız çekirdek: js/subs.js kullanır, node ile de test edilir.
 * Motor: sherpa-onnx (Apache-2.0) + OpenAI Whisper turbo int8 (MIT) + Silero VAD (MIT). İlk kullanımda GitHub'dan bir kez iner,
 *   SHA-256 ile doğrulanır, kullanıcının uygulama verisi klasörüne açılır. Ses bilgisayardan çıkmaz.
 * Akış: WAV -> 16 kHz mono -> konuşma aralıkları (VAD) -> en çok 28 sn'lik parçalar -> Whisper -> kelime zamanları -> satırlar.
 * assets/asr/turbo-words.bin: çözücü modelin sonuna eklenen küçük ONNX parçası; modelin içindeki hizalama dikkatini çıkışa verir
 *   (kelime zamanı bundan hesaplanır). Protobuf'ta uç uca ekleme birleştirme demektir.
 */
(function (root, make) {
  // CEP'te (--enable-nodejs --mixed-context) sayfada da `module` tanımlıdır: önce pencereye yazılır
  const api = make(); if (typeof window !== "undefined") window.FluxASR = api; else if (typeof module === "object" && module.exports) module.exports = api; else root.FluxASR = api;
})(typeof window !== "undefined" ? window : this, function () {
  "use strict";
  const BASE = "https://github.com/k2-fsa/sherpa-onnx/releases/download";
  const V = "v2.0.4";
  const SRC = {
    darwin: { url: `${BASE}/${V}/sherpa-onnx-${V}-osx-universal2-shared.tar.bz2`, size: 68564774, sha: "b1bc569a86bedb086561a3545eade4516387938b76c5ad28bbff092e61812e2a" },
    win32: { url: `${BASE}/${V}/sherpa-onnx-${V}-win-x64-shared-MT-Release.tar.bz2`, size: 33731595, sha: "111d4a471e049b65137bef589837f4fdcab4d4732cc4e4a7f2412f16063d41bc" },
    model: { url: `${BASE}/asr-models/sherpa-onnx-whisper-turbo.tar.bz2`, size: 563790207, sha: "b11acbbcd660b44a8e0df33724feb5aaa709cf65668f2823d59f656312544f22" },
    vad: { url: `${BASE}/asr-models/silero_vad.onnx`, size: 643854, sha: "9e2449e1087496d8d4caba907f23e0bd3f78d91fa552479bb9c23ac09cbb1fd6" },
    // Kelime hizalama: Montreal Forced Aligner Türkçe ses modeli v3.0.0 (CC BY 4.0)
    align: { url: "https://github.com/MontrealCorpusTools/mfa-models/releases/download/acoustic-turkish_mfa-v3.0.0/turkish_mfa.zip", size: 61522528, sha: "78f5126b89dcbc2cc3c7f029195786d9423af35e0fbc0c5fa9fd522201fdcce0" },
    // İngilizce: aynı takımın ses modeli ve okunuş sözlüğü (CC BY 4.0). Yalnız İngilizce seçilince iner
    alignEn: { url: "https://github.com/MontrealCorpusTools/mfa-models/releases/download/acoustic-english_us_arpa-v3.0.0/english_us_arpa.zip", size: 91928208, sha: "d35ce271ded357d833d2f4b8d1041dc3748b9538567ba13f2c697f4e4126711b" },
    dictEn: { url: "https://github.com/MontrealCorpusTools/mfa-models/releases/download/dictionary-english_us_arpa-v3.0.0/english_us_arpa.dict", size: 7186498, sha: "e8c6c7b036ae2b7c78d2768b8dc6b1f9359175b842956d00b48c53c9c332e6b0" }
  };
  const ALF = ["final.alimdl", "tree", "lda.mat", "meta.json", "phones.txt"];
  const ENC = "turbo-encoder.int8.onnx", DEC = "turbo-decoder.int8.onnx", TOK = "turbo-tokens.txt", WDEC = "turbo-decoder-w.onnx";
  const SR = 16000;
  class AsrErr extends Error { constructor(code, detail) { super(code + (detail ? ": " + detail : "")); this.code = code; this.detail = detail || ""; } }
  // Arka plandaki panelde setTimeout saniyede bire düşer: MessageChannel / setImmediate kısılmaz
  let lastT = 0;
  const yieldNow = () => new Promise((r) => { if (typeof window !== "undefined" && typeof MessageChannel === "function") { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); r(); }; c.port2.postMessage(0); } else if (typeof setImmediate === "function") setImmediate(r); else setTimeout(r, 0); });
  const tick = async () => { const n = Date.now(); if (n - lastT < 40) return; await yieldNow(); lastT = Date.now(); };
  const chk = (c) => { if (c && c.stop) throw new AsrErr("ASR_STOP"); };

  // ---------------- bzip2 (akış) ----------------
  // Windows 10'un tar'ı her sürümde bzip2 açmaz; iki sistemde de aynı yol kullanılır.
  function Bits(read) { this.read = read; this.b = new Uint8Array(0); this.p = 0; this.v = 0; this.n = 0; }
  Bits.prototype.byte = function () {
    if (this.p >= this.b.length) { this.b = this.read(); this.p = 0; if (!this.b || !this.b.length) throw new AsrErr("ASR_BZ", "eof"); }
    return this.b[this.p++];
  };
  Bits.prototype.get = function (k) { // k <= 24
    while (this.n < k) { this.v = ((this.v << 8) | this.byte()) >>> 0; this.n += 8; }
    this.n -= k;
    const r = (this.v >>> this.n) & ((1 << k) - 1);
    this.v &= this.n ? (1 << this.n) - 1 : 0;
    return r;
  };
  const FAST = 10;
  function table(len, n) {
    const cnt = new Int32Array(22), limit = new Int32Array(22), base = new Int32Array(22), perm = new Uint16Array(n), fast = new Uint16Array(1 << FAST);
    let i, l, code = 0, idx = 0;
    for (i = 0; i < n; i++) cnt[len[i]]++;
    for (l = 1; l <= 20; l++) for (i = 0; i < n; i++) if (len[i] === l) perm[idx++] = i;
    idx = 0;
    for (l = 1; l <= 20; l++) {
      base[l] = idx - code;
      for (i = 0; i < cnt[l]; i++) {
        if (l <= FAST) { const s = code << (FAST - l), e = s + (1 << (FAST - l)); if (e > fast.length) throw new AsrErr("ASR_BZ", "huff"); fast.fill((l << 9) | perm[idx], s, e); }
        code++; idx++;
      }
      limit[l] = code - 1; if (!cnt[l]) limit[l] = -1;
      code <<= 1;
    }
    return { limit, base, perm, fast, n };
  }
  // out(Uint8Array, uzunluk) her blokta çağrılır; onBlock() bekletmek için (arayüz donmasın)
  async function bunzip(read, out, onBlock) {
    const B = new Bits(read);
    if (B.get(8) !== 66 || B.get(8) !== 90 || B.get(8) !== 104) throw new AsrErr("ASR_BZ", "magic");
    const max = (B.get(8) - 48) * 100000;
    if (!(max >= 100000 && max <= 900000)) throw new AsrErr("ASR_BZ", "level");
    const tt = new Uint32Array(max), sel = new Uint8Array(32768), buf = new Uint8Array(1 << 20);
    let bn = 0;
    for (;;) {
      const h1 = B.get(24), h2 = B.get(24);
      B.get(16); B.get(16);
      if (h1 === 0x177245 && h2 === 0x385090) break;
      if (h1 !== 0x314159 || h2 !== 0x265359) throw new AsrErr("ASR_BZ", "block");
      if (B.get(1)) throw new AsrErr("ASR_BZ", "rand");
      const orig = B.get(24), used = B.get(16), seq = [];
      let i, j;
      for (i = 0; i < 16; i++) if (used & (0x8000 >> i)) { const m = B.get(16); for (j = 0; j < 16; j++) if (m & (0x8000 >> j)) seq.push(i * 16 + j); }
      const alpha = seq.length + 2, ng = B.get(3), ns = B.get(15), mt = [0, 1, 2, 3, 4, 5];
      if (ng < 2 || ng > 6 || !ns) throw new AsrErr("ASR_BZ", "groups");
      for (i = 0; i < ns; i++) { j = 0; while (B.get(1)) { if (++j >= ng) throw new AsrErr("ASR_BZ", "sel"); } const x = mt[j]; mt.splice(j, 1); mt.unshift(x); sel[i] = x; }
      const T = [];
      for (i = 0; i < ng; i++) {
        const len = new Uint8Array(alpha); let l = B.get(5);
        for (j = 0; j < alpha; j++) { for (;;) { if (l < 1 || l > 20) throw new AsrErr("ASR_BZ", "len"); if (!B.get(1)) break; l += B.get(1) ? -1 : 1; } len[j] = l; }
        T.push(table(len, alpha));
      }
      const mtf = Uint8Array.from(seq), cf = new Int32Array(257), eob = alpha - 1;
      let n = 0, g = 0, left = 0, t = null, run = 0, rb = 1;
      // yerel kopyalar: iç döngü hızlı kalsın
      let v = B.v, nb = B.n, src = B.b, p = B.p;
      for (;;) {
        if (!left) { if (g >= ns) throw new AsrErr("ASR_BZ", "over"); t = T[sel[g++]]; left = 50; }
        left--;
        while (nb < 20) {
          if (p >= src.length) { src = B.read(); p = 0; if (!src || !src.length) { // son baytlar: sıfırla doldur
            src = new Uint8Array(8); } }
          v = ((v << 8) | src[p++]) >>> 0; nb += 8;
        }
        let f = t.fast[(v >>> (nb - FAST)) & ((1 << FAST) - 1)], l = f >> 9, s;
        if (l) { s = f & 511; }
        else { l = FAST + 1; for (;;) { if (l > 20) throw new AsrErr("ASR_BZ", "code"); const c = (v >>> (nb - l)) & ((1 << l) - 1); if (t.limit[l] >= 0 && c <= t.limit[l]) { s = t.perm[c + t.base[l]]; break; } l++; } }
        nb -= l; v &= nb ? (1 << nb) - 1 : 0;
        if (s <= 1) { run += rb << s; rb <<= 1; if (run > max) throw new AsrErr("ASR_BZ", "run"); continue; }
        if (run) { const c = mtf[0]; if (n + run > max) throw new AsrErr("ASR_BZ", "size"); cf[c] += run; tt.fill(c, n, n + run); n += run; run = 0; rb = 1; }
        if (s === eob) break;
        const k = s - 1, c = mtf[k];
        if (k < 16) { for (let q = k; q > 0; q--) mtf[q] = mtf[q - 1]; } else mtf.copyWithin(1, 0, k);
        mtf[0] = c;
        if (n >= max) throw new AsrErr("ASR_BZ", "size");
        cf[c]++; tt[n++] = c;
      }
      B.v = v; B.n = nb; B.b = src; B.p = p;
      if (orig >= n) throw new AsrErr("ASR_BZ", "orig");
      let sum = 0; for (i = 0; i < 256; i++) { const c = cf[i]; cf[i] = sum; sum += c; }
      for (i = 0; i < n; i++) tt[cf[tt[i] & 255]++] |= i << 8;
      let q = tt[orig] >>> 8, prev = -1, same = 0, o = 0;
      for (i = 0; i < n; i++) {
        const e = tt[q], c = e & 255; q = e >>> 8;
        if (same === 4) { if (o + c > buf.length) { out(buf, o); o = 0; } buf.fill(prev, o, o + c); o += c; same = 0; prev = -1; continue; }
        if (c === prev) same++; else { same = 1; prev = c; }
        if (o >= buf.length) { out(buf, o); o = 0; }
        buf[o++] = c;
      }
      if (o) out(buf, o);
      if (onBlock) await onBlock(++bn);
    }
  }

  // ---------------- tar (akış) ----------------
  // want(ad) -> hedef yol | "" ; open(yol, boyut) -> {write(buf), end()}
  // Küçük zip açıcı (depolanmış / deflate): {dosya adı: Buffer}
  function unzip(b, zlib, want) {
    let e = b.length - 22; while (e >= 0 && b.readUInt32LE(e) !== 0x06054b50) e--; if (e < 0) throw new AsrErr("ASR_TAR", "zip");
    const o = {}; let p = b.readUInt32LE(e + 16);
    for (let i = b.readUInt16LE(e + 10); i > 0; i--) {
      const m = b.readUInt16LE(p + 10), z = b.readUInt32LE(p + 20), nl = b.readUInt16LE(p + 28), at = b.readUInt32LE(p + 42), n = b.toString("utf8", p + 46, p + 46 + nl).split("/").pop();
      if (n && want(n)) { const d = at + 30 + b.readUInt16LE(at + 26) + b.readUInt16LE(at + 28), q = b.slice(d, d + z); o[n] = m ? zlib.inflateRawSync(q) : q; }
      p += 46 + nl + b.readUInt16LE(p + 30) + b.readUInt16LE(p + 32);
    }
    return o;
  }
  function untar(want, open) {
    const head = Buffer.alloc(512); let hn = 0, left = 0, pad = 0, cur = null, long = null, longT = "", nextName = "";
    const str = (b, a, n) => { let e = a; while (e < a + n && b[e]) e++; return b.toString("utf8", a, e); };
    return function (u8, len) {
      const b = Buffer.from(u8.buffer, u8.byteOffset, len); let p = 0;
      while (p < len) {
        if (left > 0) {
          const k = Math.min(left, len - p);
          if (cur) cur.write(b.slice(p, p + k)); else if (long) long.push(Buffer.from(b.slice(p, p + k)));
          left -= k; p += k;
          if (!left) {
            if (cur) { cur.end(); cur = null; }
            if (long) { const s = Buffer.concat(long); if (longT === "L") nextName = str(s, 0, s.length); else { const m = /\d+ path=([^\n]*)\n/.exec(s.toString("utf8")); if (m) nextName = m[1]; } long = null; }
          }
          continue;
        }
        if (pad > 0) { const k = Math.min(pad, len - p); pad -= k; p += k; continue; }
        const k = Math.min(512 - hn, len - p); b.copy(head, hn, p, p + k); hn += k; p += k;
        if (hn < 512) continue;
        hn = 0;
        if (!head[0]) continue;
        if (str(head, 257, 5) !== "ustar") throw new AsrErr("ASR_TAR");
        const size = parseInt(str(head, 124, 12).trim() || "0", 8), ty = String.fromCharCode(head[156] || 48);
        const pre = head[262] === 0x20 ? "" : str(head, 345, 155); let nm = nextName || (pre ? pre + "/" : "") + str(head, 0, 100);
        left = size; pad = (512 - (size % 512)) % 512;
        if (ty === "L" || ty === "x") { long = []; longT = ty; continue; }
        if (ty === "g") continue;
        nextName = "";
        if (ty === "0" && size > 0) { const to = want(nm); if (to) cur = open(to, size); }
      }
    };
  }

  // ---------------- Model ağırlıkları: int8 -> uint8 (v6.9.1) ----------------
  // VNNI komutu olmayan işlemcilerde (ör. Ryzen 5000 ve öncesi, eski Intel) onnxruntime'ın U8S8 çarpımı 16 bitte taşar: Whisper cümle
  // ortasında susar, sesin geri kalanı hiç yazılmaz. Aynı ağırlık uint8 + 128 sıfır noktasıyla yazılınca sonuç matematikte aynıdır, taşma olmaz.
  // Protobuf yerinde değişir, boyut aynı kalır: veri türü 3 -> 2, baytlar ^0x80, sıfır noktası int32_data[0] -> raw_data[0x80].
  async function toU8(fs, src, dst, ctl, onB) {
    const fd = fs.openSync(src, "r"), size = fs.fstatSync(fd).size; let fo = null, n = 0;
    try {
      fo = fs.openSync(dst, "w"); const X = [], P = []; // X: [baş, son) ^0x80; P: [yer, bayt]
      const h = Buffer.alloc(512), at = (p, k) => { const m = fs.readSync(fd, h, 0, k || 24, p); return h.slice(0, m); };
      const vi = (b, i) => { let v = 0, m = 1, c; do { if (i >= b.length) throw new AsrErr("ASR_TAR", "onnx"); c = b[i++]; v += (c & 127) * m; m *= 128; } while (c & 128); return [v, i]; };
      const walk = (a, z, on) => { let p = a; while (p < z) { const b = at(p), t = vi(b, 0), f = Math.floor(t[0] / 8), w = t[0] % 8; let q = t[1], v = 0, body = 0, e; if (w === 0) { const x = vi(b, q); v = x[0]; body = p + q; e = p + x[1]; } else if (w === 2) { const x = vi(b, q); body = p + x[1]; e = body + x[0]; } else if (w === 5) { body = p + q; e = body + 4; } else if (w === 1) { body = p + q; e = body + 8; } else throw new AsrErr("ASR_TAR", "onnx"); if (e > z) throw new AsrErr("ASR_TAR", "onnx"); on(f, body, e, v, p); p = e; } };
      walk(0, size, (f, a, z) => { if (f !== 7) return; walk(a, z, (f2, a2, z2) => {
        if (f2 !== 5) return; let ty = 0, tp = 0, raw = null, i32 = null, nm = "";
        walk(a2, z2, (k, b, e, v, p0) => { if (k === 2) { ty = v; tp = b; } else if (k === 9) raw = [b, e]; else if (k === 5) i32 = [p0, b, e]; else if (k === 8) nm = at(b, Math.min(500, e - b)).toString("utf8"); });
        if (ty !== 3) return;
        if (/_quantized$/.test(nm) && raw) { P.push([tp, 2]); X.push(raw); n++; }
        else if (/_zero_point$/.test(nm)) { const o = i32 && i32[2] - i32[1] === 1 ? at(i32[0], 3) : null; if (!o || o[0] !== 0x2a || o[1] !== 1 || o[2] !== 0) throw new AsrErr("ASR_TAR", "zp"); P.push([tp, 2], [i32[0], 0x4a], [i32[0] + 2, 0x80]); n--; }
        else throw new AsrErr("ASR_TAR", "i8");
      }); });
      if (n) throw new AsrErr("ASR_TAR", "zp n"); X.sort((a, b) => a[0] - b[0]);
      const S = 1 << 22, b = Buffer.alloc(S); let xi = 0;
      for (let p = 0; p < size;) {
        chk(ctl); const k = fs.readSync(fd, b, 0, S, p); if (!k) throw new AsrErr("ASR_IO", "read"); while (xi < X.length && X[xi][1] <= p) xi++;
        for (let j = xi; j < X.length && X[j][0] < p + k; j++) { const e = Math.min(k, X[j][1] - p); for (let i = Math.max(0, X[j][0] - p); i < e; i++) b[i] ^= 0x80; }
        P.forEach((q) => { if (q[0] >= p && q[0] < p + k) b[q[0] - p] = q[1]; });
        let o = 0; while (o < k) o += fs.writeSync(fo, b, o, k - o); p += k; if (onB) onB(p / size); await tick();
      }
      return X.length;
    } catch (e) { throw e.code === "ENOSPC" ? new AsrErr("ASR_DISK") : e; } finally { fs.closeSync(fd); if (fo !== null) fs.closeSync(fo); }
  }

  // ---------------- WAV ----------------
  function wavInfo(fs, fd) {
    const size = fs.fstatSync(fd).size, h = Buffer.alloc(24);
    const rd = (pos, n) => { const b = Buffer.alloc(n); fs.readSync(fd, b, 0, n, pos); return b; };
    fs.readSync(fd, h, 0, 12, 0);
    if (!/^(RIFF|RF64|BW64)$/.test(h.toString("latin1", 0, 4)) || h.toString("latin1", 8, 12) !== "WAVE") throw new AsrErr("ASR_WAV", "header");
    let p = 12, I = null;
    while (p + 8 <= size) {
      const c = rd(p, 8), id = c.toString("latin1", 0, 4); let n = c.readUInt32LE(4);
      if (id === "fmt ") {
        const f = rd(p + 8, Math.min(40, n)); let tag = f.readUInt16LE(0);
        if (tag === 0xFFFE && f.length >= 26) tag = f.readUInt16LE(24);
        I = { tag, ch: f.readUInt16LE(2), rate: f.readUInt32LE(4), align: f.readUInt16LE(12), bits: f.readUInt16LE(14) };
      } else if (id === "data") {
        if (!I) throw new AsrErr("ASR_WAV", "fmt");
        if (n === 0xFFFFFFFF || n === 0 || p + 8 + n > size) n = size - p - 8;
        I.pos = p + 8; I.bytes = n - (n % I.align); I.frames = I.bytes / I.align; I.dur = I.frames / I.rate;
        if (!((I.tag === 1 && [16, 24, 32].indexOf(I.bits) >= 0) || (I.tag === 3 && I.bits === 32)) || !I.ch || !I.rate) throw new AsrErr("ASR_WAV", "format " + I.tag + "/" + I.bits);
        return I;
      }
      p += 8 + n + (n % 2);
    }
    throw new AsrErr("ASR_WAV", "data");
  }
  // Tek kanala indir + alçak geçiren süzgeçle 16 kHz'e çevir (parça parça okur; uzun sekans belleği doldurmaz)
  function Resampler(rate) {
    const r = rate / SR, half = r > 1 ? Math.ceil(12 * r) : 12, PH = 128, cut = Math.min(1, 1 / r) * 0.94, K = [], W = half * 2;
    for (let q = 0; q <= PH; q++) {
      const a = new Float32Array(W); let s = 0;
      for (let i = 0; i < W; i++) { const x = i - half + 1 - q / PH, y = Math.PI * x * cut, w = 0.5 + 0.5 * Math.cos(Math.PI * Math.max(-1, Math.min(1, x / half))); a[i] = (Math.abs(x) < 1e-9 ? 1 : Math.sin(y) / y) * w; s += a[i]; }
      for (let i = 0; i < W; i++) a[i] /= s;
      K.push(a);
    }
    let buf = new Float32Array(half - 1), at = -(half - 1), n = 0; // at: buf[0]'ın girişteki sırası (önde sıfır dolgu)
    return function (x, last) {
      const add = last ? half + 1 : 0, nb = new Float32Array(buf.length + x.length + add); nb.set(buf); nb.set(x, buf.length); buf = nb;
      const end = at + buf.length, out = []; let c = n * r, i0 = Math.floor(c);
      while (i0 + half < end) {
        const k = K[Math.round((c - i0) * PH)], o = i0 - half + 1 - at; let s = 0;
        for (let i = 0; i < W; i++) s += k[i] * buf[o + i];
        out.push(s); n++; c = n * r; i0 = Math.floor(c);
      }
      const keep = Math.max(0, i0 - half + 1 - at); if (keep) { buf = buf.slice(Math.min(keep, buf.length)); at += keep; }
      return out;
    };
  }
  const head16 = (samples) => { const h = Buffer.alloc(44), n = samples * 2; h.write("RIFF", 0); h.writeUInt32LE(36 + n, 4); h.write("WAVEfmt ", 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(SR, 24); h.writeUInt32LE(SR * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write("data", 36); h.writeUInt32LE(n, 40); return h; };
  const pcm = (a) => { const b = Buffer.alloc(a.length * 2); for (let i = 0; i < a.length; i++) { const v = Math.round(a[i] * 32767); b.writeInt16LE(v > 32767 ? 32767 : v < -32768 ? -32768 : v, i * 2); } return b; };
  // WAV -> 16 kHz mono parçalar; her parça put() ile verilir. cut: [başlangıç, bitiş] sn
  async function feed(fs, src, ctl, cut, put) {
    const fd = fs.openSync(src, "r");
    try {
      const I = wavInfo(fs, fd);
      if (cut) { const A0 = Math.min(I.bytes, Math.max(0, Math.round(cut[0] * I.rate)) * I.align), B0 = Math.min(I.bytes, Math.round(cut[1] * I.rate) * I.align); I.pos += A0; I.bytes = Math.max(0, B0 - A0); }
      const RS = Resampler(I.rate), STEP = Math.max(1, Math.floor((1 << 20) / I.align)) * I.align, b = Buffer.alloc(STEP), by = I.bits / 8;
      let p = 0;
      while (p < I.bytes) {
        chk(ctl);
        const k = fs.readSync(fd, b, 0, Math.min(STEP, I.bytes - p), I.pos + p); if (!k) break;
        const m = Math.floor(k / I.align), x = new Float32Array(m);
        for (let i = 0; i < m; i++) {
          let s = 0;
          for (let c = 0; c < I.ch; c++) { const q = i * I.align + c * by; s += I.tag === 3 ? b.readFloatLE(q) : by === 2 ? b.readInt16LE(q) / 32768 : by === 3 ? b.readIntLE(q, 3) / 8388608 : b.readInt32LE(q) / 2147483648; }
          x[i] = s / I.ch;
        }
        p += m * I.align; put(RS(x, p >= I.bytes)); await tick();
      }
    } finally { fs.closeSync(fd); }
  }
  async function toWav16(fs, src, dst, ctl, cut) {
    const fo = fs.openSync(dst, "w"); let n = 0, pos = 44, peak = 0;
    try {
      fs.writeSync(fo, head16(0), 0, 44, 0);
      await feed(fs, src, ctl, cut, (a) => { if (!a.length) return; for (let i = 0; i < a.length; i++) { const v = Math.abs(a[i]); if (v > peak) peak = v; } const o = pcm(a); fs.writeSync(fo, o, 0, o.length, pos); pos += o.length; n += a.length; });
      fs.writeSync(fo, head16(n), 0, 44, 0);
      return { dur: n / SR, peak };
    } finally { fs.closeSync(fo); }
  }
  // Sekanstaki ses klipleri kaynak dosyalarından okunup zaman çizgisindeki yerlerine karıştırılır (Premiere'in dışa aktarımı yarım gelebiliyor).
  // P: [{p, s, e, i, g}] (dosya, sekansta başı/sonu, kaynakta başı, kazanç), rg: [başlangıç, bitiş]. dec(dosya): WAV olmayanı çözer -> Float32Array 16 kHz mono
  async function mix(fs, P, rg, dec, isWav, ctl) {
    const L = Math.round((rg[1] - rg[0]) * SR), bad = (d) => new AsrErr("ASR_MIX", d), all = {}; if (!(L > 0) || L > 3 * 3600 * SR) throw bad("len");
    const o = new Float32Array(L);
    for (const c of P) {
      const a = Math.max(c.s, rg[0]), b = Math.min(c.e, rg[1]); if (b - a < 0.005) continue;
      const i0 = c.i + a - c.s, i1 = i0 + b - a, at = Math.round((a - rg[0]) * SR), g = c.g; let n = 0;
      const add = (x) => { for (let i = 0; i < x.length; i++) { const k = at + n + i; if (k < L) o[k] += x[i] * g; } n += x.length; };
      if (i0 < -0.05) throw bad("in");
      if (isWav(c.p)) await feed(fs, c.p, ctl, [Math.max(0, i0), i1], add);
      else { const d = all[c.p] || (all[c.p] = await dec(c.p)); add(d.subarray(Math.round(Math.max(0, i0) * SR), Math.round(i1 * SR))); }
      if (n < (b - a - 0.5) * SR) throw bad("short " + (n / SR).toFixed(1) + "/" + (b - a).toFixed(1)); // kaynak saati uymuyor
    }
    return o;
  }
  // Tarayıcının çözdüğü ses (AudioBuffer mono 16 kHz Float32Array) -> dosya
  function writeWav16(fs, dst, f32) { const fo = fs.openSync(dst, "w"); try { fs.writeSync(fo, head16(f32.length), 0, 44); for (let i = 0; i < f32.length; i += 65536) { const b = pcm(f32.subarray(i, i + 65536)); fs.writeSync(fo, b, 0, b.length); } } finally { fs.closeSync(fo); } return { dur: f32.length / SR }; }

  // ---------------- Parçalar ----------------
  // regs: [[s, e]] konuşma aralıkları; quiet(a, b) -> a..b arasındaki en sessiz an. Whisper penceresi 30 sn.
  function spans(regs, total, quiet, maxLen) {
    const MAX = maxLen || 28, PAD = 0.15, S = [];
    regs.forEach((r) => { const a = Math.max(0, r[0] - PAD), b = Math.min(total, r[1] + PAD), l = S[S.length - 1]; if (!(b > a)) return; if (l && a - l[1] < 1.2 && (a <= l[1] + 0.35 || b - l[0] <= MAX)) l[1] = Math.max(l[1], b); else S.push([a, b]); });
    const out = [];
    S.forEach((s) => { let a = s[0]; while (s[1] - a > MAX) { const lo = a + MAX * 0.55, c = quiet ? quiet(lo, a + MAX) : a + MAX; out.push([a, c]); a = c; } out.push([a, s[1]]); });
    return out;
  }
  function quietAt(fs, fd, a, b) {
    const w = Math.round(SR * 0.16), h = Math.round(SR * 0.04), p = Math.round(a * SR), n = Math.max(0, Math.round((b - a) * SR)), d = Buffer.alloc(n * 2), k = Math.floor(fs.readSync(fd, d, 0, n * 2, 44 + p * 2) / 2);
    let best = Infinity, at = b;
    for (let i = 0; i + w <= k; i += h) { let e = 0; for (let j = i; j < i + w; j += 4) { const v = d.readInt16LE(j * 2); e += v * v; } if (e < best) { best = e; at = (p + i + w / 2) / SR; } }
    return at;
  }

  // ---------------- Kelimeler ----------------
  // Whisper'ın sessizlikte uydurduğu bilinen Türkçe kalıplar (parça yalnız bundan oluşuyorsa atılır)
  const JUNK = /^((müzik[\s.,…!]*)+|altyazı\s*:?\s*m\.?\s*k\.?|(videoyu )?izlediğiniz için teşekkür(ler| ederim| ederiz)|alt ?yazı(lar)?( tarafından)?.{0,24}(amara\.org).*|abone olmayı unutmayın)[.!… ]*$/i;
  const JUNK_EN = /^(([[(♪♫\s]*(music|applause|silence|blank_audio)[\])♪♫\s.,…!]*)+|(thank you|thanks)( so much| very much)? for (watching|listening).*|(sub)?titles? by .{0,40}|.{0,30}amara\.org.*|(please |don't forget to )?(like and )?subscribe( to (my|our|the) channel)?)[.!… ]*$/i;
  // j: sherpa-onnx JSON; off: parçanın başlangıcı; len: parça uzunluğu
  function wordsOf(j, off, len, speech, lang) {
    const T = (j && j.tokens) || [], S = (j && j.timestamps) || [], D = (j && j.durations) || [], W = [];
    const text = String((j && j.text) || "").trim();
    if (!text || ((lang === "en" ? JUNK_EN.test(text) : JUNK.test(text.toLocaleLowerCase("tr"))) && (speech === undefined || speech < 3 || /m\.?\s*k|amara/i.test(text)))) return [];
    const plain = text.split(/\s+/);
    if (S.length !== T.length || !T.length) { // zaman yoksa: uzunluğa oranla
      const tot = plain.reduce((a, w) => a + w.length + 1, 0); let c = 0;
      return plain.map((w) => { const s = off + len * c / tot; c += w.length + 1; return { w, s, e: off + len * c / tot }; });
    }
    T.forEach((t, i) => {
      const s = off + S[i], e = s + (D[i] || 0);
      if (/^\s/.test(t) || !W.length) W.push({ w: t.trim(), s, e }); else { const l = W[W.length - 1]; l.w += t; if (!/^[.,!?…;:)"”’']+$/.test(t)) l.e = e; }
    });
    const o = W.filter((w) => w.w);
    // Çok baytlı harf iki parçaya bölündüyse düz metin doğrudur
    if (o.length === plain.length) o.forEach((w, i) => { w.w = plain[i]; });
    // Olağan dışı uzun kelime = yanına sessizlik / müzik yapışmış: parçanın ilk kelimesi önden, diğerleri sondan kısalır
    o.forEach((w, i) => { const m = 0.45 + 0.1 * w.w.length; if (w.e - w.s > m) { if (i) w.e = w.s + m; else w.s = w.e - m; } });
    for (let i = 0; i < o.length; i++) { const lim = i + 1 < o.length ? o[i + 1].s : off + len; if (!(o[i].e > o[i].s)) o[i].e = Math.max(o[i].s + 0.05, Math.min(lim, o[i].s + 0.2)); }
    return o;
  }
  // Emniyet: konuşma olduğu halde yazısı çıkmamış yer var mı? Dönüş: yazısız konuşma süresi (sn). Konuşma ~12 harf / sn; 3'ün altı = atlanmış
  function holes(W, a, b, regs) {
    let t = 0; const R = [];
    regs.forEach((r) => { const x = Math.max(a, r[0]), y = Math.min(b, r[1]), l = R[R.length - 1]; if (y - x < 0.1) return; if (l && (x - l[1] < 0.25 || l[1] - l[0] < 0.5)) l[1] = y; else R.push([x, y]); });
    R.forEach((r) => { const d = r[1] - r[0], q = d > 6 ? Math.ceil(d / 4) : 1; for (let i = 0; i < q; i++) { const x = r[0] + d * i / q, y = r[0] + d * (i + 1) / q; let n = 0; if (y - x < 0.7) continue; W.forEach((w) => { if (w.s >= x - 0.3 && w.s < y + 0.1) n += w.w.length; }); if (n < 3 * (y - x)) t += y - x; } });
    return t;
  }
  // Parçayı iki yarıya böl: ortaya en yakın geniş boşluk; tek solukluk uzun konuşmada en sessiz an
  function halve(s, regs, quiet) {
    const R = regs.filter((r) => r[1] > s[0] + 0.05 && r[0] < s[1] - 0.05), len = s[1] - s[0]; let best = -9, at = 0;
    for (let i = 0; i + 1 < R.length; i++) { const g = R[i + 1][0] - R[i][1], m = (R[i + 1][0] + R[i][1]) / 2, v = Math.min(1.2, g) - 2 * Math.abs((m - s[0]) / len - 0.5); if (g > 0.15 && m - s[0] > 0.6 && s[1] - m > 0.6 && v > best) { best = v; at = m; } }
    if (!at && len > 5) at = quiet(s[0] + len * 0.35, s[0] + len * 0.65);
    return at ? [[s[0], at], [at, s[1]]] : null;
  }
  // Kelimenin sonu sessizliğe taşmışsa konuşma aralığının sonuna çek
  function clampWords(W, regs) {
    W.forEach((w) => {
      const r = regs.find((x) => w.s >= x[0] - 0.1 && w.s < x[1]); if (r && w.e > r[1] + 0.1) w.e = Math.max(w.s + 0.1, r[1] + 0.1);
      if (!r) { const q = regs.find((x) => x[0] > w.s && x[0] < w.e - 0.1); if (q) w.s = q[0]; }
    });
    return W;
  }
  // Aynı kısa kalıbın art arda dönüp durması (Whisper döngüsü): en çok 3 kez kalır
  function unloop(W) {
    const key = (w) => w.w.toLocaleLowerCase("tr").replace(/[^\p{L}\p{N}]/gu, "");
    for (let n = 1; n <= 6; n++) for (let i = 0; i + n * 4 <= W.length; i++) {
      let r = 1; while (i + n * (r + 1) <= W.length && W.slice(i, i + n).every((w, k) => key(w) && key(w) === key(W[i + n * r + k]))) r++;
      if (r > 3) W.splice(i + n, n * (r - 1));
    }
    return W;
  }

  // ---------------- Türkçe okunuş (hizalama için) ----------------
  const N1 = ["", "bir", "iki", "üç", "dört", "beş", "altı", "yedi", "sekiz", "dokuz"], N10 = ["", "on", "yirmi", "otuz", "kırk", "elli", "altmış", "yetmiş", "seksen", "doksan"], NB = ["", "bin", "milyon", "milyar", "trilyon"];
  function numTr(d) {
    d = String(d).replace(/^0+(?=\d)/, ""); if (d === "0") return "sıfır"; if (d.length > 15) return d.split("").map((c) => N1[+c] || "sıfır").join(" ");
    const o = []; for (let i = Math.ceil(d.length / 3) - 1; i >= 0; i--) {
      const g = +d.slice(Math.max(0, d.length - 3 * (i + 1)), d.length - 3 * i), y = Math.floor(g / 100); if (!g) continue;
      if (y) o.push((y > 1 ? N1[y] + " " : "") + "yüz"); if (Math.floor(g / 10) % 10) o.push(N10[Math.floor(g / 10) % 10]); if (g % 10 && !(i === 1 && g === 1)) o.push(N1[g % 10]); if (i) o.push(NB[i]);
    }
    return o.join(" ");
  }
  const UNIT = { cm: "santimetre", mm: "milimetre", km: "kilometre", m: "metre", m2: "metrekare", "m²": "metrekare", kg: "kilogram", gr: "gram", g: "gram", lt: "litre", ml: "mililitre", tl: "türk lirası", dk: "dakika", sn: "saniye", vb: "ve benzeri", vs: "vesaire", dr: "doktor", "₺": "lira", "$": "dolar", "€": "euro", "&": "ve", "+": "artı" };
  const LET = { b: "be", c: "ce", ç: "çe", d: "de", f: "fe", g: "ge", ğ: "ge", h: "he", j: "je", k: "ka", l: "le", m: "me", n: "ne", p: "pe", r: "re", s: "se", ş: "şe", t: "te", v: "ve", y: "ye", z: "ze", w: "ve", x: "iks", q: "kü", ü: "ü", ö: "ö" };
  // Yazılı kelime -> olası okunuşlar (harfle). "60'a" -> "altmış a", "%50" -> "yüzde elli", "KDV" -> "ka de ve"
  function sayTr(w) {
    let t = String(w || "").replace(/^[^\p{L}\p{N}%₺$€&+]+|[^\p{L}\p{N}%₺$€&²]+$/gu, ""); const out = [];
    const low = t.toLocaleLowerCase("tr");
    if (/\d/.test(t)) {
      const say = (dec) => low.replace(/(\d)[.](?=\d{3}(?!\d))/g, "$1").replace(/(\d+):(\d\d)/g, "$1 $2").replace(/%\s*/g, " yüzde ").replace(/(\d+)[.,](\d+)/g, (m, a, b) => numTr(a) + (dec && b === "5" ? " buçuk " : " " + dec + "virgül ".slice(dec ? 7 : 0) + (dec ? "nokta " : "") + (b[0] === "0" ? "sıfır " : "") + numTr(b)))
        .replace(/\d+/g, (d) => " " + numTr(d) + " ").replace(/[a-zçğıöşü₺$€&²]+/g, (x) => UNIT[x] && !/^(m|g|vs)$/.test(x) ? UNIT[x] : x);
      out.push(say("")); if (/\d[.,]\d/.test(t)) out.push(say(" "));
    } else if (UNIT[low]) { out.push(UNIT[low]); if (low === "tl") out.push("te le", "lira"); if (low === "cm") out.push("santim"); if (low === "kg") out.push("kilo"); }
    else {
      const p = t.split(/['’]/), a = p[0];
      if (a.length > 1 && a.length < 6 && a === a.toLocaleUpperCase("tr") && !/[AEIİOÖUÜ]/.test(a)) out.push(a.toLocaleLowerCase("tr").split("").map((c) => LET[c] || c).join(" ") + " " + p.slice(1).join("").toLocaleLowerCase("tr"));
      else out.push(low);
    }
    return out.map((x) => x.replace(/\s+/g, " ").trim()).filter(Boolean);
  }
  // Harften sese: MFA Türkçe ses kümesi. 41 bin kelimelik MFA sözlüğüyle ölçüldü (tests/subs/g2p.js)
  const VOW = /[aeıioöuüâîû]/, FRV = /[eiöüî]/, PV = { a: "a", e: "e", ı: "ɯ", i: "i", o: "o", ö: "ø", u: "u", ü: "y", â: "a", î: "i", û: "u" };
  const PC = { b: "b", c: "dʒ", ç: "tʃ", d: "d̪", f: "f", h: "h", j: "ʒ", m: "m", p: "p", r: "ɾ", s: "s̪", ş: "ʃ", t: "t̪", v: "v", y: "j", z: "z̪" };
  function g2p(text) {
    const w = String(text).toLocaleLowerCase("tr").replace(/x/g, "ks").replace(/w/g, "v").replace(/q/g, "k").replace(/[éèê]/g, "e").replace(/ä/g, "e").replace(/[^a-zçğıöşüâîû]/g, ""), o = [];
    const front = (i) => {
      if (w[i + 1] && VOW.test(w[i + 1])) return FRV.test(w[i + 1]) || /[âû]/.test(w[i + 1]);
      for (let j = i - 1; j >= 0; j--) if (VOW.test(w[j])) return FRV.test(w[j]);
      for (let j = i + 1; j < w.length; j++) if (VOW.test(w[j])) return FRV.test(w[j]);
      return false;
    };
    for (let i = 0; i < w.length; i++) {
      const c = w[i], pr = w[i - 1] || "", nx = w[i + 1] || "", l = o[o.length - 1]; let p = "";
      if (PV[c]) { p = PV[c]; if (l === p && pr === "ğ") { o[o.length - 1] = p + "ː"; continue; } }
      else if (c === "ğ") {
        if (!l) continue;
        if (/[ei]/.test(pr)) p = "j"; else { if (!(nx && VOW.test(nx)) && /^[aeiouyøɯ]$/.test(l)) o[o.length - 1] = l + "ː"; continue; }
      } else if (c === "k") p = front(i) ? "c" : "k"; else if (c === "g") p = front(i) ? "ɟ" : "ɡ"; else if (c === "l") p = front(i) ? "ʎ" : "ɫ";
      else if (c === "n") p = /[kg]/.test(nx) ? (front(i + 1) ? "ɲ" : "ŋ") : "n̪"; else p = PC[c] || "";
      if (!p) continue;
      if (l === p && pr === c && !VOW.test(c)) { o[o.length - 1] = p + "ː"; continue; }
      o.push(p);
    }
    return o;
  }
  // ---------------- İngilizce okunuş ----------------
  const E1 = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(" "), E10 = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"], EB = ["", "thousand", "million", "billion", "trillion"];
  const ORD = { one: "first", two: "second", three: "third", five: "fifth", eight: "eighth", nine: "ninth", twelve: "twelfth" };
  const two = (n) => (n < 20 ? E1[n] : E10[Math.floor(n / 10)] + (n % 10 ? " " + E1[n % 10] : ""));
  function numEn(d) {
    d = String(d).replace(/^0+(?=\d)/, ""); if (d.length > 15) return d.split("").map((c) => E1[+c]).join(" "); if (d === "0") return "zero"; const o = [];
    for (let i = Math.ceil(d.length / 3) - 1; i >= 0; i--) { const g = +d.slice(Math.max(0, d.length - 3 * (i + 1)), d.length - 3 * i), y = Math.floor(g / 100); if (!g) continue; if (y) o.push(E1[y] + " hundred"); if (g % 100) o.push(two(g % 100)); if (i) o.push(EB[i]); }
    return o.join(" ");
  }
  const yearEn = (n) => { const a = Math.floor(n / 100), b = n % 100; return two(a) + " " + (b ? (b < 10 ? "oh " : "") + two(b) : "hundred"); };
  const ordEn = (t) => t.replace(/[a-z]+$/, (w) => ORD[w] || (/y$/.test(w) ? w.slice(0, -1) + "ieth" : w + "th"));
  const UEN = { "%": "percent", "&": "and", "+": "plus", "@": "at", "=": "equals", "#": "number", km: "kilometers", kg: "kilograms", cm: "centimeters", mm: "millimeters", vs: "versus", mr: "mister", mrs: "missus", dr: "doctor", etc: "et cetera", "²": "squared" }, CUR = { "$": "dollars", "€": "euros", "£": "pounds", "₺": "lira" };
  /** Yazılı kelime -> olası okunuşlar. "$5" -> "five dollars", "2026" -> "twenty twenty six", "two thousand twenty six" */
  function sayEn(w) {
    const t = String(w || "").replace(/[‘’ʼ]/g, "'").toLowerCase().replace(/^[^\p{L}\p{N}%$€£₺&+@#=]+|[^\p{L}\p{N}%$€£₺&+=²]+$/gu, ""); if (!t) return [];
    const words = (x) => x.replace(/[%&+@=#²]/g, (c) => " " + UEN[c] + " ").replace(/[^\p{L}' ]+/gu, " ").split(/\s+/).map((y) => (UEN[y] && y !== "mm" ? UEN[y] : y).replace(/^'+|'+$/g, "")).filter(Boolean).join(" ");
    if (!/\d/.test(t)) return [words(t)].filter(Boolean);
    const say = (k) => words(t.replace(/(\d),(?=\d{3}(?!\d))/g, "$1").replace(/([$€£₺])\s*(\d+(?:\.\d+)?)((?:k|m|bn?)?)(?![a-z])/g, (m, c, n, z) => n + ({ k: " thousand", m: " million", b: " billion", bn: " billion" }[z] || "") + " " + CUR[c])
      .replace(/(\d+)(st|nd|rd|th)(?![a-z])/g, (m, n) => " " + ordEn(numEn(n)) + " ").replace(/(\d+)\.(\d+)/g, (m, a, b) => " " + numEn(a) + " point " + b.split("").map((c) => E1[+c]).join(" ") + " ")
      .replace(/\d+/g, (d) => " " + (k && d.length === 4 && d[0] !== "0" && d.slice(1) !== "000" ? yearEn(+d) : numEn(d)) + " "));
    return [say(1), say(0)].filter((x, i, a) => x && a.indexOf(x) === i);
  }
  const LEN = { a: "EY1", b: "B IY1", c: "S IY1", d: "D IY1", e: "IY1", f: "EH1 F", g: "JH IY1", h: "EY1 CH", i: "AY1", j: "JH EY1", k: "K EY1", l: "EH1 L", m: "EH1 M", n: "EH1 N", o: "OW1", p: "P IY1", q: "K Y UW1", r: "AA1 R", s: "EH1 S", t: "T IY1", u: "Y UW1", v: "V IY1", w: "D AH1 B AH0 L Y UW0", x: "EH1 K S", y: "W AY1", z: "Z IY1" };
  // Sözlükte olmayan kelime (ad, marka): harften sese kaba kurallar. Hizalama için yaklaşık okunuş yeter
  const REN = [["tion", "SH AH0 N"], ["sion", "ZH AH0 N"], ["ough", "OW1"], ["augh", "AO1"], ["eigh", "EY1"], ["igh", "AY1"], ["tch", "CH"], ["sch", "SH"], ["dge", "JH"], ["ch", "CH"], ["sh", "SH"], ["th", "TH"], ["ph", "F"], ["wh", "W"], ["ck", "K"], ["ng", "NG"], ["qu", "K W"], ["gh", "G"], ["ee", "IY1"], ["ea", "IY1"], ["oo", "UW1"], ["ou", "AW1"], ["ow", "OW1"], ["oa", "OW1"], ["oi", "OY1"], ["oy", "OY1"], ["ai", "EY1"], ["ay", "EY1"], ["au", "AO1"], ["aw", "AO1"], ["ew", "UW1"], ["ie", "IY1"], ["ei", "EY1"], ["er", "ER0"], ["ir", "ER1"], ["ur", "ER1"], ["ar", "AA1 R"], ["or", "AO1 R"]];
  const SEN = { a: "AE1", b: "B", c: "K", d: "D", e: "EH1", f: "F", g: "G", h: "HH", i: "IH1", j: "JH", k: "K", l: "L", m: "M", n: "N", o: "AA1", p: "P", q: "K", r: "R", s: "S", t: "T", u: "AH1", v: "V", w: "W", x: "K S", y: "Y", z: "Z" }, LONG = { a: "EY1", e: "IY1", i: "AY1", o: "OW1", u: "UW1" };
  function g2pEn(w) {
    w = String(w).toLowerCase().replace(/ş/g, "sh").replace(/ç/g, "ch").replace(/ı/g, "i").normalize("NFD").replace(/[^a-z]/g, ""); const o = []; let i = 0;
    while (i < w.length) {
      const c = w[i], m = REN.find((x) => w.startsWith(x[0], i)); if (m) { o.push(m[1]); i += m[0].length; continue; }
      if (c === w[i + 1] && !/[aeiou]/.test(c)) { i++; continue; }
      if (c === "e" && i === w.length - 1 && i > 1) { i++; continue; } // sondaki e okunmaz
      if (LONG[c] && /^[bcdfgklmnprstvz]e$/.test(w.slice(i + 1))) o.push(LONG[c]); else if (c === "c" && /[eiy]/.test(w[i + 1] || "")) o.push("S"); else if (c === "y" && i) o.push("IY0"); else if (LONG[c] && i === w.length - 1) o.push(c === "a" ? "AH0" : c === "i" ? "IY0" : c === "o" ? "OW0" : LONG[c]); else o.push(SEN[c]);
      i++;
    }
    return o.join(" ");
  }
  /** Kelime -> ses dizileri. D: sözlük (Map: kelime -> "ses|ses") */
  function phEn(w, D) {
    const get = (x) => { const v = D && D.get(x); return v ? v.split("|") : null; }, one = (x) => {
      const d = get(x); if (d) return d.slice(0, 5); const m = /^(.+)'s$/.exec(x); if (m) return one(m[1]).map((q) => q + (/(S|Z|SH|CH|JH)$/.test(q) ? " AH0 Z" : /(P|T|K|F|TH)$/.test(q) ? " S" : " Z"));
      if (x.length === 1 && LEN[x]) return [LEN[x]]; const y = x.replace(/'/g, ""); if (y !== x && get(y)) return get(y).slice(0, 3);
      if (!/[aeiouy]/.test(y) && y.length < 6) return [spell(y)]; let b = 0; for (let i = 3; i <= y.length - 3; i++) if (get(y.slice(0, i)) && get(y.slice(i)) && (!b || Math.abs(i - y.length / 2) < Math.abs(b - y.length / 2))) b = i; // "keyframe" = key + frame
      return [b ? get(y.slice(0, b))[0] + " " + get(y.slice(b))[0] : g2pEn(y)];
    }, spell = (x) => x.split("").map((c) => LEN[c] || "").filter(Boolean).join(" "), out = [], raw = String(w || "").replace(/[^\p{L}]/gu, "");
    sayEn(w).forEach((t) => { const p = t.split(" ").map(one); if (p.length === 1) out.push.apply(out, p[0]); else { out.push(p.map((x) => x[0]).join(" ")); } });
    if (raw.length > 1 && raw.length < 6 && !/\d/.test(w) && /^[A-Z]+$/.test(raw)) out.push(spell(raw.toLowerCase())); // AI, CEO: harf harf de okunabilir
    return out.map((x) => x.trim()).filter((x, i, a) => x && a.indexOf(x) === i);
  }
  /** Sözlük dosyası: "kelime<TAB>olasılıklar…<TAB>sesler" */
  function dictEn(txt) { const D = new Map(); txt.split("\n").forEach((l) => { const a = l.indexOf("\t"); if (a < 1) return; const w = l.slice(0, a), p = l.slice(l.lastIndexOf("\t") + 1).trim(), v = D.get(w); D.set(w, v ? v + "|" + p : p); }); return D; }
  const abc = (n) => { let s = ""; do { s = String.fromCharCode(97 + n % 26) + s; n = Math.floor(n / 26); } while (n); return "k" + s; };
  // Parçanın kelimeleri -> hizalayıcı girdisi. at[i]: i. söylenen kelimenin W'deki sırası
  function alignIn(W, D) { // D: İngilizce sözlük; yoksa Türkçe
    const lex = [], ids = {}, text = [], at = [];
    W.forEach((w, i) => {
      const P = (D ? phEn(w.w, D) : sayTr(w.w).map((x) => g2p(x).join(" "))).filter((x, k, a) => x && a.indexOf(x) === k); if (!P.length) return;
      const k = P.join("|"); if (!ids[k]) { ids[k] = abc(Object.keys(ids).length); P.forEach((x) => lex.push(ids[k] + "\t" + x)); }
      text.push(ids[k]); at.push(i);
    });
    return { lex: lex.join("\n") + "\n", text: text.join(" "), ids: text, at };
  }
  function gridWords(t) {
    const a = t.indexOf('"words"'); if (a < 0) return [];
    const q = t.slice(a).split(/item \[/)[0], re = /xmin = ([\d.]+)\s+xmax = ([\d.]+)\s+text = "([^"]*)"/g, o = []; let m;
    while ((m = re.exec(q))) if (m[3]) o.push([+m[1], +m[2], m[3]]);
    return o;
  }
  // Hizalanan zamanları yaz. Sonuç metinle örtüşmüyorsa ya da akla yatkın değilse false (Whisper zamanları kalır)
  function alignOut(W, I, G, off) {
    if (!G.length || G.length !== I.ids.length || G.some((g, i) => g[2] !== I.ids[i])) return false;
    const d = G.map((g, i) => Math.abs(off + g[0] - W[I.at[i]].s)).sort((a, b) => a - b); if (d[d.length >> 1] > 1.2) return false;
    const S = {}; G.forEach((g, i) => { S[I.at[i]] = g; });
    W.forEach((w, i) => { if (S[i]) { w.s = off + S[i][0]; w.e = off + S[i][1]; w.al = 1; } });
    W.forEach((w, i) => { if (!S[i]) { const a = i ? W[i - 1].e : w.s, b = i + 1 < W.length ? W[i + 1].s : a + 0.3; w.s = a; w.e = Math.max(a + 0.02, b); } });
    return true;
  }

  // ---------------- Satırlar ----------------
  // Satır sonunda asılı kalmaması gereken kelimeler ("çok | güzel" yerine "| çok güzel")
  const HANG = /^(bir|ve|çok|daha|en|her|bu|şu|o|ya|veya|ama|hiç|tek|ne|için)$/;
  const HANG_EN = /^(a|an|the|and|or|but|to|of|in|on|at|for|with|from|by|as|than|if|is|are|was|were|be|my|your|our|their|his|her|its|this|that|these|those|very|so|more|most|no|not|i|i'm|we|you|they|he|she|it|it's|can|will|just|every|each)$/;
  const HARD = /[.!?…]["”’)]*$/, SOFT = /[,;:]["”’)]*$/;
  const breath = (g) => (g < 0.1 ? 0 : 0.35 + Math.min(1, (g - 0.1) / 0.3) * 1.1);
  function lines(W, o) {
    const MAX = (o && o.max) || 24, GAP = (o && o.gap) || 0.45, DUR = (o && o.dur) || 5, en = !!o && o.lang === "en", hang = (w) => (en ? HANG_EN.test(w.toLowerCase().replace(/’/g, "'")) : HANG.test(w.toLocaleLowerCase("tr"))), out = [];
    let i = 0;
    while (i < W.length) {
      let j = i; while (j + 1 < W.length && !HARD.test(W[j].w) && W[j + 1].s - W[j].e < GAP) j++;
      const P = W.slice(i, j + 1), n = P.length, best = new Array(n + 1).fill(Infinity), from = new Array(n + 1).fill(0); best[0] = 0;
      for (let b = 1; b <= n; b++) {
        let len = -1, brk = 0; // brk: satırın içinde kalan nefes payı
        for (let a = b - 1; a >= 0; a--) {
          len += P[a].w.length + 1; if (a + 1 < b) brk += breath(P[a + 1].s - P[a].e) + (SOFT.test(P[a].w) ? 0.45 : 0);
          const one = b - a === 1; if (!one && (len > MAX || P[b - 1].e - P[a].s > DUR)) break;
          const slack = Math.max(0, MAX - len) / MAX, end = P[b - 1].w;
          const c = best[a] + 0.16 + slack * slack * (b === n ? 0.4 : 0.8) - (b < n && SOFT.test(end) ? 0.3 : 0) + (one && end.length < 5 && n > 1 ? 0.5 : 0)
            + brk + Math.max(0, 0.75 - (P[b - 1].e - P[a].s)) * 1.6 + (b < n && hang(end) ? 0.4 : 0);
          if (c < best[b]) { best[b] = c; from[b] = a; }
        }
      }
      const cut = []; for (let b = n; b > 0; b = from[b]) cut.unshift([from[b], b]);
      cut.forEach((c) => { const ws = P.slice(c[0], c[1]); out.push({ s: ws[0].s, e: ws[ws.length - 1].e, t: ws.map((w) => w.w).join(" "), ws }); });
      i = j + 1;
    }
    return out;
  }
  // Düzeltilmiş satırın kelimeleri: metin değişmediyse özgün zamanlar, değiştiyse harf sayısına oranla
  function wordsFrom(L) {
    const t = String(L.t || "").trim(); if (!t) return [];
    if (L.ws && L.ws.length && L.ws.map((w) => w.w).join(" ") === t) return L.ws;
    const p = t.split(/\s+/);
    if (L.ws && L.ws.length === p.length) return p.map((w, i) => ({ w, s: L.ws[i].s, e: L.ws[i].e }));
    const tot = p.reduce((a, w) => a + w.length + 1, 0) || 1; let c = 0;
    return p.map((w) => { const s = L.s + (L.e - L.s) * c / tot; c += w.length + 1; return { w, s, e: L.s + (L.e - L.s) * c / tot }; });
  }
  // Ekrandaki süreler: söz bitmeden yazı kaybolmaz. Kısa arada sonraki satıra kadar kalır, uzun arada sözün ardından yarım saniye durur
  function times(L, o) {
    const lead = 0.1, tail = 0.55, join = 0.9, min = 0.8, end = (o && o.end) || Infinity, R = L.filter((x) => String(x.t || "").trim()).map((x) => ({ s: Math.max(0, x.s - lead), e: x.e, t: x.t })).sort((a, b) => a.s - b.s);
    R.forEach((r, i) => { if (i) r.s = Math.max(r.s, Math.min(R[i - 1].e0, r.s + lead)); r.e0 = r.e; });
    R.forEach((r, i) => { const nx = R[i + 1] ? R[i + 1].s : end; r.e = nx - r.e < join ? nx : Math.min(nx, Math.max(r.e + tail, r.s + min)); if (r.e > end) r.e = end; });
    return R.filter((r) => r.e - r.s > 0.04).map((r) => ({ s: r.s, e: r.e, t: r.t }));
  }
  function styleText(t, o) {
    let s = String(t || "").replace(/\s+/g, " ").trim();
    if (o && o.punct === false) s = s.replace(/[.,;:…]+(?=\s|$)/g, "");
    if (o && o.upper) s = o.lang === "en" ? s.toUpperCase() : s.toLocaleUpperCase("tr");
    return s;
  }
  function srt(R) {
    const f = (x) => { const ms = Math.max(0, Math.round(x * 1000)), p = (n, k) => ("000" + n).slice(-k); return p(Math.floor(ms / 3600000), 2) + ":" + p(Math.floor(ms / 60000) % 60, 2) + ":" + p(Math.floor(ms / 1000) % 60, 2) + "," + p(ms % 1000, 3); };
    return R.map((r, i) => (i + 1) + "\n" + f(r.s) + " --> " + f(r.e) + "\n" + r.t + "\n").join("\n");
  }

  // ---------------- Motor ----------------
  function Engine(o) {
    const N = o.node, fs = N.fs, path = N.path, plat = o.plat || N.os.platform(), src = Object.assign({}, SRC, o.src || {});
    const dir = o.dir || path.join(plat === "win32" ? N.env.APPDATA || path.join(N.os.homedir(), "AppData", "Roaming") : path.join(N.os.homedir(), "Library", "Application Support"), "FLUX", "asr");
    const EXE = plat === "win32" ? ".exe" : "", f = (n) => path.join(dir, n), ex = (n) => { try { return fs.statSync(f(n)).size; } catch (e) { return 0; } };
    const mk = () => { fs.mkdirSync(dir, { recursive: true }); };
    const LG = { tr: [["align", "tr-align"]], en: [["alignEn", "en-align"], ["dictEn", "en-align"]] }, me = { lang: "tr" }, lgOf = () => (me.lang === "en" ? "en" : "tr"); // me.lang: konuşulan dil, arayüz değiştirir
    const mark = (k) => k + "-" + src[k === "eng" ? plat : k].sha.slice(0, 12) + ".ok";
    const ok = () => ({ sup: !!src[plat], eng: !!src[plat] && !!ex(mark("eng")) && !!ex("sherpa-onnx-offline" + EXE), model: !!ex(mark("model")) && ex(WDEC) > 1e6 && ex(ENC) > 1e6 && !!ex(TOK), align: !!ex("sherpa-onnx-fa" + EXE) && LG[lgOf()].every((x) => ex(mark(x[0]))) && ALF.every((n) => ex(lgOf() + "-align/" + n)), vad: !!ex(mark("vad")) && !!ex("silero_vad.onnx") });
    const need = () => { const s = ok(); return (engOK(s) ? 0 : (src[plat] || { size: 0 }).size) + LG[lgOf()].reduce((a, x) => a + (ex(mark(x[0])) ? 0 : src[x[0]].size), 0) + (s.model ? 0 : src.model.size) + (s.vad ? 0 : src.vad.size); };
    const ready = () => { const s = ok(); return s.sup && s.eng && s.model && s.vad && s.align; };
    const engOK = (s) => s.eng && !!ex("sherpa-onnx-fa" + EXE); // 5.12 ve öncesi kurulumda hizalayıcı yok

    function sha(file) { return new Promise((res, rej) => { const h = N.crypto.createHash("sha256"), r = fs.createReadStream(file, { highWaterMark: 1 << 20 }); r.on("data", (d) => h.update(d)); r.on("end", () => res(h.digest("hex"))); r.on("error", rej); }); }
    function get(url, part, ctl, onB, hops) {
      return new Promise((res, rej) => {
        const have = (() => { try { return fs.statSync(part).size; } catch (e) { return 0; } })(), h = { "User-Agent": "FLUX-panel" }; if (have) h.Range = "bytes=" + have + "-";
        const mod = /^http:/.test(url) ? N.http : N.https; let done = false, ws = null;
        const fail = (e) => { if (done) return; done = true; clearInterval(iv); try { if (req) { if (req.destroy) req.destroy(); else req.abort(); } } catch (x) { } const end = () => rej(e); if (ws) ws.end(end); else end(); };
        let req = null; const iv = setInterval(() => { if (ctl && ctl.stop) fail(new AsrErr("ASR_STOP")); }, 200);
        try { req = mod.get(url, { headers: h }, (r) => {
          if ([301, 302, 303, 307, 308].indexOf(r.statusCode) >= 0 && r.headers.location) { r.resume(); if (done) return; done = true; clearInterval(iv); if ((hops || 0) > 6) { rej(new AsrErr("ASR_NET", "redirect")); return; } get(new N.URL(r.headers.location, url).toString(), part, ctl, onB, (hops || 0) + 1).then(res, rej); return; }
          if (r.statusCode === 416) { r.resume(); if (!done) { done = true; clearInterval(iv); res(); } return; }
          if (r.statusCode !== 200 && r.statusCode !== 206) { r.resume(); fail(new AsrErr("ASR_NET", "HTTP " + r.statusCode)); return; }
          let n = r.statusCode === 206 ? have : 0; ws = fs.createWriteStream(part, { flags: n ? "a" : "w" });
          ws.on("error", (e) => fail(new AsrErr(e.code === "ENOSPC" ? "ASR_DISK" : "ASR_IO", e.message)));
          r.on("data", (d) => { n += d.length; onB(n); if (!ws.write(d)) { r.pause(); ws.once("drain", () => r.resume()); } });
          r.on("end", () => { if (done) return; if (r.complete === false) { fail(new AsrErr("ASR_NET", "eksik")); return; } done = true; clearInterval(iv); ws.end(() => res()); });
          r.on("aborted", () => fail(new AsrErr("ASR_NET", "aborted"))); r.on("error", (e) => fail(new AsrErr("ASR_NET", e.message)));
        }); } catch (e) { fail(new AsrErr("ASR_NET", e.message)); return; }
        req.setTimeout(30000, () => fail(new AsrErr("ASR_NET", "timeout"))); req.on("error", (e) => fail(new AsrErr("ASR_NET", e.code || e.message)));
      });
    }
    // Yedek: sistemin curl'ü (kurumsal vekil sunucu / eski sertifika listesi)
    function curl(url, part, ctl, onB) {
      return new Promise((res, rej) => {
        let c, err = ""; const iv = setInterval(() => { if (ctl && ctl.stop && c) c.kill(); try { onB(fs.statSync(part).size); } catch (e) { } }, 300);
        try { c = N.cp.spawn(plat === "win32" ? "curl.exe" : "curl", ["-fsSL", "--retry", "3", "-C", "-", "-o", part, url], { windowsHide: true }); } catch (e) { clearInterval(iv); rej(new AsrErr("ASR_NET", e.message)); return; }
        c.stderr.on("data", (d) => { err += d; }); c.on("error", (e) => { clearInterval(iv); rej(new AsrErr("ASR_NET", e.message)); });
        c.on("close", (code) => { clearInterval(iv); if (ctl && ctl.stop) rej(new AsrErr("ASR_STOP")); else if (code) rej(new AsrErr("ASR_NET", "curl " + code + " " + err.trim().slice(0, 120))); else res(); });
      });
    }
    async function fetch1(S, name, ctl, onB) {
      const part = f(name + ".part"); let last = null;
      for (let i = 0; i < 6; i++) {
        chk(ctl);
        try {
          const have = (() => { try { return fs.statSync(part).size; } catch (e) { return 0; } })();
          if (have > S.size) fs.unlinkSync(part);
          if (have !== S.size) await (i < 3 ? get : curl)(S.url, part, ctl, onB);
          if (await sha(part) === S.sha) return part;
          last = new AsrErr("ASR_SUM"); fs.unlinkSync(part);
        } catch (e) { if (e.code === "ASR_STOP" || e.code === "ASR_DISK") throw e; last = e.code && /^ASR/.test(e.code) ? e : new AsrErr("ASR_NET", e.message); await new Promise((r) => setTimeout(r, o.wait === undefined ? 1500 * (i + 1) : o.wait)); }
      }
      throw last;
    }
    async function unpack(file, want, ctl, onB) {
      const fd = fs.openSync(file, "r"), size = fs.fstatSync(fd).size; let p = 0, open = null; const made = [];
      const tar = untar(want, (to) => {
        const tmp = to + ".tmp", w = fs.openSync(tmp, "w"); open = w;
        return { write: (b) => { let q = 0; while (q < b.length) q += fs.writeSync(w, b, q, b.length - q); }, end: () => { fs.closeSync(w); open = null; if (fs.existsSync(to)) fs.unlinkSync(to); fs.renameSync(tmp, to); made.push(to); } };
      });
      try {
        await bunzip(() => { const b = Buffer.alloc(1 << 20), k = fs.readSync(fd, b, 0, b.length, p); p += k; return b.slice(0, k); }, tar, async () => { chk(ctl); onB(p / size); await tick(); });
      } catch (e) { throw e.code === "ENOSPC" ? new AsrErr("ASR_DISK") : e; } finally { fs.closeSync(fd); if (open !== null) { try { fs.closeSync(open); } catch (x) { } } }
      return made;
    }
    // on({ph: "down"|"open", what, f: 0..1, n, of})
    async function install(on, ctl) {
      if (!src[plat]) throw new AsrErr("ASR_PLAT", plat);
      try { mk(); } catch (e) { throw new AsrErr("ASR_IO", e.message); }
      const s = ok(), total = need(), lg = lgOf(); let base = 0;
      const down = async (S, name, what) => { const p = await fetch1(S, name, ctl, (n) => on({ ph: "down", what, n: base + n, of: total, f: (base + n) / total })); base += S.size; return p; };
      if (!s.vad) { const p = await down(src.vad, "vad", "vad"); if (ex("silero_vad.onnx")) fs.unlinkSync(f("silero_vad.onnx")); fs.renameSync(p, f("silero_vad.onnx")); fs.writeFileSync(f(mark("vad")), "1"); }
      for (const [k, d] of LG[lg]) {
        if (ex(mark(k))) continue; const p = await down(src[k], k, "align"); try { fs.mkdirSync(f(d)); } catch (e) { }
        try {
          if (k === "dictEn") fs.writeFileSync(f(d + "/en.dict"), fs.readFileSync(p));
          else { const got = unzip(fs.readFileSync(p), N.zlib, (n) => ALF.indexOf(n) >= 0); if (ALF.some((n) => !got[n])) throw new AsrErr("ASR_TAR", "align"); ALF.forEach((n) => fs.writeFileSync(f(d + "/" + n), got[n])); }
        } catch (e) { if (e.code === "ASR_TAR") throw e; throw new AsrErr(e.code === "ENOSPC" ? "ASR_DISK" : "ASR_IO", e.message); }
        fs.writeFileSync(f(mark(k)), "1"); fs.unlinkSync(p);
      }
      if (!engOK(s)) {
        const p = await down(src[plat], "engine", "engine");
        const got = await unpack(p, (n) => { const m = /\/(?:bin|lib)\/([^/]+)$/.exec(n); if (!m) return ""; const b = m[1], bin = /\/bin\//.test(n); return (bin && (b === "sherpa-onnx-offline" + EXE || b === "sherpa-onnx-vad" + EXE || b === "sherpa-onnx-fa" + EXE)) || /^(lib)?onnxruntime[^/]*\.(dll|dylib|so[.\d]*)$/.test(b) ? f(b) : ""; }, ctl, (q) => on({ ph: "open", what: "engine", f: q }));
        if (got.length < 4) throw new AsrErr("ASR_TAR", "engine");
        if (plat !== "win32") got.forEach((g) => fs.chmodSync(g, 0o755));
        fs.writeFileSync(f(mark("eng")), "1"); fs.unlinkSync(p);
      }
      if (!s.model) {
        const p = await down(src.model, "model", "model");
        const got = await unpack(p, (n) => { const b = n.split("/").pop(); return b === ENC || b === TOK ? f(b) : b === DEC ? f(WDEC) : ""; }, ctl, (q) => on({ ph: "open", what: "model", f: q }));
        if (got.length !== 3) throw new AsrErr("ASR_TAR", "model");
        fs.appendFileSync(f(WDEC), o.words); fs.writeFileSync(f(mark("model")), "1"); fs.unlinkSync(p); try { fs.unlinkSync(f(u8())); } catch (e) { }
      }
    }
    // Göreli adlarla ve kendi klasöründe çalıştırılır: kullanıcı adında Türkçe harf olsa da Windows'ta yol bozulmaz
    function run(exe, args, ctl) {
      return new Promise((res, rej) => {
        let out = [], err = [], c; const env = Object.assign({}, N.env); if (plat === "linux") env.LD_LIBRARY_PATH = dir;
        try { c = N.cp.spawn(f(exe + EXE), args, { cwd: dir, env, windowsHide: true }); } catch (e) { rej(new AsrErr("ASR_RUN", e.message)); return; }
        const iv = setInterval(() => { if (ctl && ctl.stop) c.kill(); }, 150);
        c.stdout.on("data", (d) => out.push(d)); c.stderr.on("data", (d) => err.push(d));
        c.on("error", (e) => { clearInterval(iv); rej(new AsrErr("ASR_RUN", e.message)); });
        c.on("close", (code, sig) => { clearInterval(iv); const o1 = Buffer.concat(out).toString("utf8"), e1 = Buffer.concat(err).toString("utf8"); if (ctl && ctl.stop) rej(new AsrErr("ASR_STOP")); else if (code) rej(new AsrErr("ASR_RUN", (sig || code) + " " + e1.trim().split("\n").slice(-2).join(" ").slice(0, 200))); else res(o1 + "\n" + e1); });
      });
    }
    // Kurulu modeli bir kez taşmayan biçime çevirir (eski kurulumlar da; yeniden indirme yok). Apple işlemcide gerekmez
    const u8 = () => "u8-" + src.model.sha.slice(0, 12) + ".ok", apple = () => { try { return /apple/i.test(N.os.cpus()[0].model); } catch (e) { return false; } };
    async function safe(ctl, on) {
      if (ex(u8()) || apple()) return;
      const L = [ENC, WDEC], tot = L.reduce((a, n) => a + ex(n), 0); let base = 0;
      for (const n of L) { const t = f(n + ".tmp"); try { await toU8(fs, f(n), t, ctl, (q) => { if (on) on((base + q * ex(n)) / tot); }); base += ex(n); fs.unlinkSync(f(n)); fs.renameSync(t, f(n)); } catch (e) { try { if (ex(n)) fs.unlinkSync(t); else if (ex(n + ".tmp")) fs.renameSync(t, f(n)); } catch (x) { } throw e; } }
      fs.writeFileSync(f(u8()), "1");
    }
    const threads = () => { const n = N.os.cpus().length || 4; return Math.max(2, Math.min(8, n <= 4 ? n : Math.round(n * 0.6))); };
    const tmpList = () => { try { return fs.readdirSync(dir).filter((n) => /^(in|c\d+|vad-out)\.wav$|^al\d*\.(txt|lex|grid)$/.test(n)); } catch (e) { return []; } };
    const clean = () => tmpList().forEach((n) => { try { fs.unlinkSync(f(n)); } catch (e) { } });
    // İkinci motor: metin belli, her kelimenin sesteki yeri aranır. Olmazsa false
    async function align(W, wav, off, ctl, D) {
      if (!W.length) return true;
      const I = alignIn(W, D); if (!I.ids.length) return false;
      fs.writeFileSync(f("al.lex"), I.lex, "utf8"); fs.writeFileSync(f("al.txt"), I.text, "utf8");
      for (const beam of [["10", "40"], ["100", "400"]]) {
        try {
          try { fs.unlinkSync(f("al.grid")); } catch (e) { }
          await run("sherpa-onnx-fa", ["--model-dir=" + (D ? "en" : "tr") + "-align", "--lexicon=al.lex", "--wav=" + wav, "--text-file=al.txt", "--out=al.grid", "--beam=" + beam[0], "--retry-beam=" + beam[1]], ctl);
          if (alignOut(W, I, gridWords(fs.readFileSync(f("al.grid"), "utf8")), off)) return true;
        } catch (e) { if (e.code === "ASR_STOP") throw e; }
      }
      return false;
    }
    // wav: kaynak WAV yolu | {pcm: Float32Array 16 kHz}. Dönüş {words, regs, dur}
    async function transcribe(wav, on, ctl, cut) {
      if (!ready()) throw new AsrErr("ASR_NEED");
      const lg = lgOf(); let D = null; if (lg === "en") { try { D = dictEn(fs.readFileSync(f("en-align/en.dict"), "utf8")); } catch (e) { throw new AsrErr("ASR_IO", e.message); } }
      clean();
      try {
        on({ ph: "prep", f: 0 }); await safe(ctl, (q) => on({ ph: "prep", f: q }));
        const I = typeof wav === "string" ? await toWav16(fs, wav, f("in.wav"), ctl, cut) : writeWav16(fs, f("in.wav"), cut ? wav.pcm.subarray(Math.round(cut[0] * SR), Math.round(cut[1] * SR)) : wav.pcm);
        if (!(I.dur > 0.2)) throw new AsrErr("ASR_EMPTY");
        const vo = await run("sherpa-onnx-vad", ["--silero-vad-model=silero_vad.onnx", "--silero-vad-min-silence-duration=0.3", "in.wav", "vad-out.wav"], ctl);
        const regs = []; vo.split("\n").forEach((l) => { const m = /^\s*([\d.]+) -- ([\d.]+)\s*$/.exec(l); if (m) regs.push([+m[1], +m[2]]); });
        if (!regs.length) throw new AsrErr("ASR_NOSPEECH");
        const fd = fs.openSync(f("in.wav"), "r"); let W = [], sec = 0, nc = 0, left = 0, again = 0;
        try {
          const quiet = (a, b) => quietAt(fs, fd, a, b), S = spans(regs, I.dur, quiet); sec = S.reduce((a, s) => a + s[1] - s[0], 0);
          const slice = (s) => { const a = Math.round(s[0] * SR), n = Math.max(1, Math.round(s[1] * SR) - a), d = Buffer.alloc(n * 2), k = fs.readSync(fd, d, 0, n * 2, 44 + a * 2), nm = "c" + nc++ + ".wav", fo = fs.openSync(f(nm), "w"); fs.writeSync(fo, head16(k >> 1), 0, 44); fs.writeSync(fo, d, 0, k); fs.closeSync(fo); return nm; };
          const chars = (P) => P.reduce((a, p) => a + p.ws.reduce((q, w) => q + w.w.length, 0), 0);
          // Parçaları yazıya döker; içinde atlanmış konuşma kalan parça ikiye bölünüp yeniden dinlenir. Dönüş: her parça için [{s, nm, ws}]
          const read = async (Q, deep) => {
            chk(ctl); const g = Q.map(slice);
            const r = await run("sherpa-onnx-offline", ["--whisper-encoder=" + ENC, "--whisper-decoder=" + WDEC, "--tokens=" + TOK, "--whisper-language=" + lg, "--whisper-task=transcribe", "--whisper-enable-token-timestamps=true", "--num-threads=" + threads()].concat(g), ctl);
            const J = r.split("\n").filter((l) => /^\s*\{.*"text"/.test(l)).map((l) => { try { return JSON.parse(l); } catch (e) { return null; } });
            if (J.length !== g.length || J.some((x) => !x)) throw new AsrErr("ASR_RUN", "json " + J.length + "/" + g.length);
            const out = J.map((j, k) => { const s = Q[k], sp = regs.reduce((a, x) => a + Math.max(0, Math.min(x[1], s[1]) - Math.max(x[0], s[0])), 0); return [{ s, nm: g[k], ws: unloop(wordsOf(j, s[0], s[1] - s[0], sp, lg)) }]; });
            if (deep >= 3 || again > 24) return out;
            const H = []; out.forEach((P, k) => { if (holes(P[0].ws, Q[k][0], Q[k][1], regs) < 0.7) return; const h = halve(Q[k], regs, quiet); if (h) H.push([k, h]); }); if (!H.length) return out;
            again += H.length; const R = await read(H.reduce((a, x) => a.concat(x[1]), []), deep + 1);
            H.forEach((x, i) => { const P = R[2 * i].concat(R[2 * i + 1]); if (chars(P) > chars(out[x[0]]) * 1.08) out[x[0]] = P; }); return out;
          };
          let doneS = 0; const t0 = Date.now(), G = 4;
          for (let i = 0; i < S.length; i += G) {
            const gs = S.slice(i, i + G).reduce((a, s) => a + s[1] - s[0], 0); on({ ph: "asr", f: doneS / sec, next: (doneS + gs) / sec, eta: doneS ? (Date.now() - t0) / doneS * (sec - doneS) / 1000 : 0, sec, words: W });
            for (const P of await read(S.slice(i, i + G), 0)) for (const p of P) { chk(ctl); left += holes(p.ws, p.s[0], p.s[1], regs); if (!(await align(p.ws, p.nm, p.s[0], ctl, D))) clampWords(p.ws, regs); W = W.concat(p.ws); }
            doneS += gs;
          }
        } finally { fs.closeSync(fd); }
        on({ ph: "asr", f: 1, next: 1, eta: 0, sec, words: W });
        W = unloop(W);
        if (!W.length) throw new AsrErr("ASR_NOSPEECH");
        return { words: W, lang: lg, regs, dur: I.dur, left, again, al: W.filter((w) => w.al).length / W.length };
      } finally { clean(); }
    }
    return Object.assign(me, { dir, ok, need, ready, install, transcribe, run, clean });
  }

  // ---------------- Premiere'in kendi "yalnız ses" dışa aktarma ön ayarı ----------------
  // systempresets/<üretici>_<biçim>: klasör adı dışa aktarıcının dört harfli kodu ("WAVE" = 57415645)
  function wavPreset(N, plat, appPath) {
    const fs = N.fs, path = N.path, ls = (d) => { try { return fs.readdirSync(d); } catch (e) { return []; } }, dirs = [], add = (d) => { [path.join(d, "MediaIO", "systempresets"), path.join(d, "Contents", "MediaIO", "systempresets")].forEach((x) => { if (dirs.indexOf(x) < 0 && fs.existsSync(x)) dirs.push(x); }); };
    if (appPath) { const a = String(appPath).replace(/[\\/]+$/, ""); add(a); if (/\.(exe|app)$/i.test(a) || ls(a).length === 0) add(path.dirname(a)); ls(a).filter((n) => /\.app$/i.test(n)).forEach((n) => add(path.join(a, n))); }
    const base = plat === "darwin" ? ["/Applications"] : [N.env.ProgramFiles, N.env.ProgramW6432].filter(Boolean).map((x) => path.join(x, "Adobe"));
    ["Adobe Premiere Pro", "Adobe Media Encoder"].forEach((pre) => base.forEach((b) => ls(b).filter((n) => n.indexOf(pre) === 0).sort().reverse().forEach((n) => { const d = path.join(b, n); add(d); ls(d).filter((x) => /\.app$/i.test(x)).forEach((x) => add(path.join(d, x))); })));
    const read = (p) => { try { let b = fs.readFileSync(p); if (b[0] === 0x1f && b[1] === 0x8b) b = N.zlib.gunzipSync(b); return b[0] === 0xff && b[1] === 0xfe ? b.toString("utf16le") : b.toString("utf8"); } catch (e) { return ""; } };
    for (const [code, ext] of [["57415645", "wav"], ["41494646", "aif"], ["4D503320", "mp3"], ["41414320", "aac"]]) for (const d of dirs) for (const n of ls(d).filter((x) => x.toUpperCase().slice(-9) === "_" + code)) {
      const E = ls(path.join(d, n)).filter((x) => /\.epr$/i.test(x)).map((x) => ({ p: path.join(d, n, x), x })), rank = (x) => (/48/.test(x) ? 0 : /44/.test(x) ? 1 : 2) + (/16/.test(x) ? 0 : 0.5);
      E.sort((a, b) => rank(a.x) - rank(b.x) || (a.x < b.x ? -1 : 1));
      const g = E.find((e) => { const s = read(e.p); return s && !/<DoVideo>\s*true/i.test(s); });
      if (g) return { path: g.p, ext };
    }
    return null;
  }
  return { Engine, AsrErr, SRC, toU8, holes, halve, bunzip, untar, toWav16, wavInfo, spans, wordsOf, clampWords, unloop, sayTr, numTr, g2p, sayEn, numEn, g2pEn, phEn, dictEn, alignIn, alignOut, gridWords, unzip, mix, lines, wordsFrom, times, styleText, srt, wavPreset, SR };
});
