// Reel banana: title card + captions wali video + music + end card
import { findPauses } from "./cuts.js";
import { unfragment } from "./fixmp4.js";
const $ = (id) => document.getElementById(id);
const make = (tag, props) => Object.assign(document.createElement(tag), props);
const W = 720, H = 1280, INTRO = 2.5, OUTRO = 3;
const font = (px) => `700 ${px}px Poppins, 'Noto Sans Devanagari', sans-serif`;

const btn = make("button", { className: "big primary", type: "button", textContent: "🎬 Reel banayein" });
const note = make("p", { className: "note" });
const out = make("div");
const cutBox = make("input", { type: "checkbox", checked: true });
const cutLabel = make("label", { className: "note" });
cutLabel.append(cutBox, " Lambe pause kaatein");
$("s-next").append(cutLabel, btn, note, out);
$("make").addEventListener("click", () => { window.drPlan = null; out.textContent = note.textContent = ""; });

const picked = (id) => $(id).querySelector('[aria-pressed="true"]')?.dataset.v || "auto";
const loadImage = (src) => new Promise((done) => {
  if (!src) return done(null);
  const i = new Image();
  i.onload = () => done(i);
  i.onerror = () => done(null);
  i.src = src;
});
const inkOn = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  return (n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11 > 140 ? "#14104a" : "#fff";
};

// Lambi line ko tod kar beech mein likhta hai; agli khali jagah ka y lautata hai
function write(x, text, y, px, color, box, stroke) {
  x.font = font(px);
  const lines = [""];
  for (const word of String(text || "").split(/\s+/).filter(Boolean)) {
    const last = lines.length - 1;
    const next = (lines[last] + " " + word).trim();
    if (x.measureText(next).width > 620 && lines[last]) lines.push(word);
    else lines[last] = next;
  }
  for (const line of lines.filter(Boolean)) {
    const w = Math.min(660, x.measureText(line).width);
    if (box) { x.fillStyle = box; x.beginPath(); x.roundRect(W / 2 - w / 2 - 20, y - px, w + 40, px * 1.4, 16); x.fill(); }
    if (stroke) { x.lineWidth = px / 6; x.lineJoin = "round"; x.strokeStyle = "#000"; x.strokeText(line, W / 2, y, 660); }
    x.fillStyle = color;
    x.fillText(line, W / 2, y, 660);
    y += px * 1.55;
  }
  return y;
}

function caption(x, plan, t, style, brand) {
  const s = plan.segments.find((s) => t >= s.start && t < s.end);
  if (!s?.caption) return;
  if (style === "word") {
    const words = s.caption.split(/\s+/);
    const i = Math.min(words.length - 1, Math.floor(((t - s.start) / (s.end - s.start)) * words.length));
    write(x, words[i], 960, 90, "#fff", null, true);
  } else if (style === "bold") write(x, s.caption, 940, 60, "#fff", null, true);
  else if (style === "clean") write(x, s.caption, 960, 44, "#fff", "rgba(0,0,0,.6)");
  else write(x, s.caption, 950, 50, inkOn(brand), brand);
}

async function render() {
  const plan = window.drPlan;
  if (!plan) return (note.textContent = "Pehle captions taiyar hone dein.");
  btn.disabled = true;
  out.textContent = "";
  note.textContent = "Reel ban rahi hai. Screen on rakhein, doosri app na kholein.";

  const canvas = make("canvas", { width: W, height: H });
  canvas.style.cssText = "width:60%;display:block;margin:12px auto;border-radius:12px";
  out.append(canvas);
  const x = canvas.getContext("2d");
  x.textAlign = "center";

  const ac = new AudioContext();
  let lock, rec, frame, hidden = false;
  const onHide = () => { if (document.hidden) hidden = true; };
  document.addEventListener("visibilitychange", onHide);
  try {
    await ac.resume();
    const video = make("video", { src: $("preview").src, playsInline: true, preload: "auto" });
    await new Promise((ok, bad) => { video.onloadeddata = ok; video.onerror = () => bad(new Error("video nahi khuli")); });
    const sink = ac.createMediaStreamDestination();
    ac.createMediaElementSource(video).connect(sink);

    // Music: na mile to bina music ke reel banegi
    let mood = picked("music");
    if (mood === "auto") mood = ["upbeat", "calm", "energetic"].includes(plan.music_mood) ? plan.music_mood : "upbeat";
    let music, gain = ac.createGain(), musicNote = "";
    if (mood !== "none") {
      try {
        const res = await fetch("music/" + mood + ".mp3");
        music = ac.createBufferSource();
        music.buffer = await ac.decodeAudioData(await res.arrayBuffer());
        music.loop = true;
        music.connect(gain).connect(sink);
      } catch { music = null; musicNote = " Music file nahi mili, isliye bina music."; }
    }

    const brand = $("color").value;
    const ink = inkOn(brand);
    let logoSrc = "";
    try { logoSrc = JSON.parse(localStorage.getItem("dr_brand")).logo; } catch {}
    const logo = await loadImage(logoSrc);
    const photo = await loadImage(document.querySelector("#photos img")?.src);
    await Promise.all([document.fonts.load(font(50), "Aa"), document.fonts.load(font(50), "अ")]).catch(() => {});
    lock = await navigator.wakeLock?.request("screen").catch(() => null);

    const fit = (img, cy, max) => {
      const k = max / Math.max(img.width, img.height);
      x.drawImage(img, (W - img.width * k) / 2, cy - (img.height * k) / 2, img.width * k, img.height * k);
    };
    const card = () => { x.fillStyle = brand; x.fillRect(0, 0, W, H); };

    const type = ["video/mp4;codecs=avc1.42E01E,mp4a.40.2", "video/mp4", "video/webm"].find((t) => MediaRecorder.isTypeSupported(t));
    const stream = canvas.captureStream(30);
    stream.addTrack(sink.stream.getAudioTracks()[0]);
    rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 4000000 });
    const parts = [];
    rec.ondataavailable = (e) => parts.push(e.data);

    const cuts = cutBox.checked ? await fetch(video.src).then((r) => r.blob()).then(findPauses).catch(() => []) : [];
    let skipFrom = null, skipped = 0;
    // Pause ke dauran recording roki jaati hai aur video tez chalti hai
    const skip = (on) => {
      if (on === (skipFrom !== null)) return;
      if (on) { skipFrom = video.currentTime; rec.pause(); video.playbackRate = 4; }
      else { skipped += video.currentTime - skipFrom; skipFrom = null; video.playbackRate = 1; rec.resume(); }
    };
    let phase = "intro", since = performance.now(), end = 60;
    gain.gain.value = 0.4;
    await new Promise((done, bad) => {
      const draw = () => {
        if (hidden) return bad(new Error("app badalne se reel ruk gayi"));
        const sec = (performance.now() - since) / 1000;
        if (phase === "intro") {
          card();
          if (photo) fit(photo, 850, 460);
          const rise = Math.max(0, 1 - sec * 2) * 80;
          const y = write(x, plan.headline?.top || $("shop").value, 360 + rise, 76, ink);
          write(x, plan.headline?.sub, y, 44, ink);
          if (sec >= INTRO) {
            phase = "video";
            since = performance.now();
            gain.gain.value = 0.12;
            video.play().catch(bad);
          }
        } else if (phase === "video") {
          skip(cuts.some(([a, b]) => video.currentTime >= a && video.currentTime < b));
          const k = Math.max(W / video.videoWidth, H / video.videoHeight);
          const vw = video.videoWidth * k, vh = video.videoHeight * k;
          x.drawImage(video, (W - vw) / 2, (H - vh) / 2, vw, vh);
          const t = video.currentTime;
          const hit = plan.highlights.find((h) => t >= h.at && t < h.at + 2);
          if (hit) write(x, hit.text, 180, 52, ink, brand);
          caption(x, plan, t, picked("capStyles"), brand);
          if (video.ended || t >= end || sec > 75) {
            skip(false);
            video.pause();
            phase = "outro";
            since = performance.now();
            gain.gain.value = 0.4;
          }
        } else {
          card();
          if (logo) fit(logo, 360, 280);
          let y = write(x, $("shop").value, 640, 70, ink);
          y = write(x, $("address").value, y + 20, 40, ink);
          write(x, $("phone").value, y + 30, 56, ink);
          if (sec >= OUTRO) return done();
        }
        frame = requestAnimationFrame(draw);
      };
      rec.start(1000);
      music?.start();
      draw();
    });

    await new Promise((done) => { rec.onstop = done; rec.stop(); });
    const ext = type.includes("mp4") ? "mp4" : "webm";
    let reel = new Blob(parts, { type: type.split(";")[0] });
    if (ext === "mp4") {
      try { reel = await unfragment(reel); }
      catch { musicNote += " (MP4 jud nahi payi, share mein video kat sakti hai)"; }
    }
    const file = new File([reel], "sociofy-reel." + ext, { type: reel.type });
    const url = URL.createObjectURL(file);
    const player = make("video", { src: url, controls: true, playsInline: true });
    player.style.cssText = "width:100%;max-height:60vh;border-radius:12px";
    const save = make("a", { className: "big primary", href: url, download: file.name, textContent: "⬇️ Save karein" });
    save.style.cssText = "display:block;text-align:center;text-decoration:none";
    out.textContent = "";
    out.append(player, save);
    if (navigator.canShare?.({ files: [file] })) {
      const share = make("button", { className: "big", type: "button", textContent: "📤 Share karein" });
      share.onclick = () => navigator.share({ files: [file] }).catch(() => {});
      out.append(share);
    }
    note.textContent = "Reel taiyar ✅ (" + ext + "). " + skipped.toFixed(1) + " sec ke pause kaate." + musicNote;
  } catch (e) {
    note.textContent = "Reel nahi bani: " + e.message;
    out.textContent = "";
  }
  cancelAnimationFrame(frame);
  if (rec?.state === "recording") rec.stop();
  document.removeEventListener("visibilitychange", onHide);
  lock?.release();
  ac.close();
  btn.disabled = false;
}
btn.onclick = render;
