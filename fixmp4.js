// Tukdon wali (fragmented) MP4 ko poori MP4 banata hai, taaki WhatsApp puri video le
const u32 = (...n) => { const a = new Uint8Array(n.length * 4), v = new DataView(a.buffer); n.forEach((x, i) => v.setUint32(i * 4, x >>> 0)); return a; };
const join = (list) => { const a = new Uint8Array(list.reduce((s, x) => s + x.length, 0)); let p = 0; for (const x of list) { a.set(x, p); p += x.length; } return a; };
const box = (type, ...body) => { const b = join(body); return join([u32(b.length + 8), new TextEncoder().encode(type), b]); };
const view = (a) => new DataView(a.buffer, a.byteOffset, a.byteLength);
function boxes(a) {
  const out = [];
  for (let p = 0; p + 8 <= a.length;) {
    const size = view(a).getUint32(p) || a.length - p;
    if (size < 8) throw new Error("MP4 padh nahi paaye");
    out.push({ type: String.fromCharCode(...a.subarray(p + 4, p + 8)), at: p, all: a.subarray(p, p + size), body: a.subarray(p + 8, p + size) });
    p += size;
  }
  return out;
}
const find = (a, type) => boxes(a).find((b) => b.type === type);
const runs = (list) => list.reduce((r, x) => { const l = r[r.length - 1]; if (l && l[1] === x) l[0]++; else r.push([1, x]); return r; }, []);

export async function unfragment(blob) {
  const file = new Uint8Array(await blob.arrayBuffer());
  const top = boxes(file);
  if (!top.some((b) => b.type === "moof")) return blob;
  const moov = top.find((b) => b.type === "moov").body;
  const tracks = {}, chunks = [];
  for (const t of boxes(find(moov, "mvex").body).filter((b) => b.type === "trex")) {
    const v = view(t.body);
    tracks[v.getUint32(4)] = { duration: v.getUint32(12), size: v.getUint32(16), flags: v.getUint32(20), samples: [], time: 0 };
  }
  for (const moof of top.filter((b) => b.type === "moof")) {
    let end = moof.at;
    for (const traf of boxes(moof.body).filter((b) => b.type === "traf")) {
      const h = view(find(traf.body, "tfhd").body), f = h.getUint32(0) & 0xffffff, id = h.getUint32(4), tr = tracks[id];
      let p = 8, base = f & 0x20000 ? moof.at : end;
      const def = { ...tr };
      if (f & 1) { base = h.getUint32(p) * 2 ** 32 + h.getUint32(p + 4); p += 8; }
      if (f & 2) p += 4;
      for (const [bit, key] of [[8, "duration"], [16, "size"], [32, "flags"]]) if (f & bit) { def[key] = h.getUint32(p); p += 4; }
      const tfdt = find(traf.body, "tfdt");
      if (tfdt) {
        const v = view(tfdt.body), at = tfdt.body[0] ? v.getUint32(4) * 2 ** 32 + v.getUint32(8) : v.getUint32(4);
        const last = tr.samples[tr.samples.length - 1];
        if (last && at > tr.time) { last.duration += at - tr.time; tr.time = at; }
      }
      let pos = base;
      for (const trun of boxes(traf.body).filter((b) => b.type === "trun")) {
        const v = view(trun.body), g = v.getUint32(0) & 0xffffff, count = v.getUint32(4);
        let q = 8, first;
        const read = () => { q += 4; return v.getUint32(q - 4); };
        if (g & 1) pos = base + (read() | 0);
        if (g & 4) first = read();
        const chunk = { id, samples: [] };
        for (let i = 0; i < count; i++) {
          const duration = g & 0x100 ? read() : def.duration;
          const size = g & 0x200 ? read() : def.size;
          const flags = g & 0x400 ? read() : i === 0 && first !== undefined ? first : def.flags;
          const shift = g & 0x800 ? read() | 0 : 0;
          const s = { data: file.subarray(pos, pos + size), duration, shift, sync: !(flags & 0x10000) };
          pos += size;
          tr.time += duration;
          tr.samples.push(s);
          chunk.samples.push(s);
        }
        chunks.push(chunk);
      }
      end = pos;
    }
  }

  const mvhd = find(moov, "mvhd").all;
  const scaleOf = (a) => view(a).getUint32(a[8] ? 28 : 20);
  const movieScale = scaleOf(mvhd);
  const setTime = (a, v0, v1, value) => { const c = a.slice(); view(c).setUint32(c[8] ? v1 + 4 : v0, Math.round(value)); return c; };

  const build = (offsets) => {
    let longest = 0;
    const traks = boxes(moov).filter((b) => b.type === "trak").map((trak) => {
      const tkhd = find(trak.body, "tkhd").all;
      const id = view(tkhd).getUint32(tkhd[8] ? 28 : 20);
      const mdia = find(trak.body, "mdia").body;
      const mdhd = find(mdia, "mdhd").all;
      const s = tracks[id].samples;
      const total = s.reduce((n, x) => n + x.duration, 0);
      const length = (total / scaleOf(mdhd)) * movieScale;
      longest = Math.max(longest, length);
      const minf = find(mdia, "minf").body;
      const table = (type, rows) => box(type, u32(0, rows.length), ...rows.map((r) => u32(...r)));
      const mine = chunks.map((c, i) => ({ n: c.samples.length, at: offsets[i], id: c.id })).filter((c) => c.id === id);
      const stsc = [];
      mine.forEach((c, i) => { if (!i || c.n !== mine[i - 1].n) stsc.push([i + 1, c.n, 1]); });
      const parts = [find(find(minf, "stbl").body, "stsd").all, table("stts", runs(s.map((x) => x.duration))), table("stsc", stsc),
        box("stsz", u32(0, 0, s.length, ...s.map((x) => x.data.length))), table("stco", mine.map((c) => [c.at]))];
      if (s.some((x) => x.shift)) parts.push(box("ctts", u32(0x01000000, runs(s.map((x) => x.shift)).length), ...runs(s.map((x) => x.shift)).map((r) => u32(...r))));
      if (s.some((x) => !x.sync)) parts.push(table("stss", s.flatMap((x, i) => (x.sync ? [[i + 1]] : []))));
      const newMinf = box("minf", ...boxes(minf).map((b) => (b.type === "stbl" ? box("stbl", ...parts) : b.all)));
      const newMdia = box("mdia", ...boxes(mdia).map((b) => (b.type === "mdhd" ? setTime(mdhd, 24, 32, total) : b.type === "minf" ? newMinf : b.all)));
      return box("trak", ...boxes(trak.body).filter((b) => b.type !== "edts").map((b) => (b.type === "tkhd" ? setTime(tkhd, 28, 36, length) : b.type === "mdia" ? newMdia : b.all)));
    });
    return box("moov", setTime(mvhd, 24, 32, longest), ...traks);
  };

  const ftyp = box("ftyp", new TextEncoder().encode("isom"), u32(512), new TextEncoder().encode("isomiso2avc1mp41"));
  let at = ftyp.length + build(chunks.map(() => 0)).length + 8;
  const offsets = chunks.map((c) => { const start = at; for (const s of c.samples) at += s.data.length; return start; });
  const mdat = box("mdat", ...chunks.flatMap((c) => c.samples.map((s) => s.data)));
  return new Blob([ftyp, build(offsets), mdat], { type: "video/mp4" });
}
