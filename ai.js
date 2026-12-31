// Phase 3: video ki awaaz -> API -> captions (EDIT PLAN)
import "./consent.js";
const API = "https://dukaanreel-api.jitushil2008.workers.dev";
const $ = (id) => document.getElementById(id);
const make = (tag, props) => Object.assign(document.createElement(tag), props);
const ERRORS = {
  your_limit: "Aaj ki aapki AI limit poori ho gayi. Kal try karein.",
  day_full: "Aaj sabki AI limit poori ho gayi. Kal try karein.",
  busy: "AI abhi busy hai. Thodi der baad try karein.",
  forbidden: "API ne website ko roka. ALLOWED_ORIGIN check karein.",
  setup_incomplete: "API mein GEMINI_API_KEY ya SALT nahi mila.",
  too_big: "Video ki awaaz bahut badi hai. Chhoti video lein.",
  no_audio: "Is video ki awaaz nahi padh paaye. Doosri video try karein.",
};

const status = make("p", { className: "note" });
const retry = make("button", { className: "big primary", type: "button", textContent: "Phir se try karein", hidden: true });
const result = make("div", { className: "note" });
result.style.cssText = "white-space:pre-line;text-align:left";
$("s-next").append(status, retry, result);
document.querySelector('[data-t="soonAI"]').hidden = true;

function deviceId() {
  let id = "";
  try { id = localStorage.getItem("dr_device") || ""; } catch {}
  if (!id) {
    id = crypto.randomUUID();
    try { localStorage.setItem("dr_device", id); } catch {}
  }
  return id;
}

// 16 kHz mono WAV (zyada se zyada 60 sec), base64 mein
async function audioOf(video) {
  const ctx = new AudioContext();
  let buf;
  try { buf = await ctx.decodeAudioData(await video.arrayBuffer()); }
  catch { throw new Error("no_audio"); }
  finally { ctx.close(); }
  const seconds = Math.min(buf.duration, 60);
  const off = new OfflineAudioContext(1, Math.ceil(seconds * 16000), 16000);
  const src = off.createBufferSource();
  src.buffer = buf;
  src.connect(off.destination);
  src.start();
  const pcm = (await off.startRendering()).getChannelData(0);
  const view = new DataView(new ArrayBuffer(44 + pcm.length * 2));
  const text = (at, s) => [...s].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
  text(0, "RIFF"); view.setUint32(4, 36 + pcm.length * 2, true); text(8, "WAVEfmt ");
  view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
  view.setUint32(24, 16000, true); view.setUint32(28, 32000, true);
  view.setUint16(32, 2, true); view.setUint16(34, 16, true);
  text(36, "data"); view.setUint32(40, pcm.length * 2, true);
  pcm.forEach((v, i) => view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, v)) * 32767, true));
  const url = await new Promise((done) => {
    const r = new FileReader();
    r.onload = () => done(r.result);
    r.readAsDataURL(new Blob([view]));
  });
  return { data: url.split(",")[1], seconds };
}

// Studio screen par jo chuna gaya hai
function choices() {
  const picked = (id) => $(id).querySelector('[aria-pressed="true"]')?.dataset.v || "auto";
  return {
    shop: $("shop").value, // phone aur pata AI ko nahi bhejte
    style: picked("styles"), captionLang: picked("capLangs"), music: picked("music"),
    products: [...document.querySelectorAll("#photos .photo")].map((row) => {
      const [name, price] = row.querySelectorAll("input");
      return { name: name.value, price: price.value };
    }),
  };
}

function prompt(c, seconds) {
  const lang = { auto: "the language spoken (Roman script for Hindi)", hinglish: "Hinglish in Roman script", hi: "Hindi in Devanagari", en: "English" }[c.captionLang];
  return `You edit a short vertical ad reel for a shopkeeper. The audio is ${seconds.toFixed(1)} seconds long.
Shop details and choices: ${JSON.stringify(c)}
Write captions in ${lang}. Use only prices, offers and facts that are spoken or typed above. Never invent any.
If there is no speech, return an empty segments list. Times are in seconds. Captions are short (max 6 words each).
Return only JSON:
{"title":"","segments":[{"start":0,"end":2,"caption":"","keep":true}],"headline":{"top":"","sub":""},"highlights":[{"at":0,"text":"","photo":0}],"music_mood":"upbeat","post_caption":"","hashtags":[]}`;
}

async function ask(video, c) {
  const { data, seconds } = await audioOf(video);
  const res = await fetch(API, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Device": deviceId() },
    body: JSON.stringify({
      contents: [{ parts: [{ inline_data: { mime_type: "audio/wav", data } }, { text: prompt(c, seconds) }] }],
      generationConfig: { responseMimeType: "application/json" },
    }),
    signal: AbortSignal.timeout(90000),
  });
  const json = await res.json();
  if (!res.ok) throw Object.assign(new Error(json.error), { detail: json.detail });
  const raw = json.candidates?.[0]?.content?.parts?.filter((p) => !p.thought).map((p) => p.text || "").join("") || "";
  const plan = JSON.parse(raw.replace(/```json|```/g, "").trim());
  const clamp = (n) => Math.max(0, Math.min(seconds, Number(n) || 0));
  plan.segments = (plan.segments || [])
    .map((s) => ({ ...s, start: clamp(s.start), end: clamp(s.end) }))
    .filter((s) => s.end > s.start);
  plan.highlights = (plan.highlights || []).map((h) => ({ ...h, at: clamp(h.at) }));
  plan.outro = { shop: c.shop, address: $("address").value, phone: $("phone").value };
  return plan;
}

function show(plan) {
  window.drPlan = plan; // agle phases yahin se lenge
  const lines = plan.segments.map((s) => `${s.start.toFixed(1)}–${s.end.toFixed(1)}  ${s.caption}`);
  result.textContent = [
    [plan.headline?.top, plan.headline?.sub].filter(Boolean).join("\n"),
    lines.join("\n") || "Video mein koi baat sunai nahi di.",
    plan.highlights.map((h) => "⭐ " + h.text).join("\n"),
    [plan.post_caption, (plan.hashtags || []).join(" ")].filter(Boolean).join("\n"),
  ].filter(Boolean).join("\n\n");
}

let running = false;
async function run() {
  if (running) return;
  running = true;
  retry.hidden = true;
  result.textContent = "";
  try {
    const video = await (await fetch($("preview").src)).blob();
    const c = choices();
    const key = video.size + JSON.stringify(c);
    let saved;
    try { saved = JSON.parse(localStorage.getItem("dr_plan")); } catch {}
    status.textContent = "AI sun raha hai… (awaaz Google AI ko bheji ja rahi hai)";
    const plan = saved?.key === key ? saved.plan : await ask(video, c);
    try { localStorage.setItem("dr_plan", JSON.stringify({ key, plan })); } catch {}
    show(plan);
    status.textContent = "Captions taiyar ✅";
  } catch (e) {
    status.textContent = ERRORS[e.message] || "AI nahi chala: " + e.message + (e.detail ? "\n" + e.detail : "");
    retry.hidden = false;
  }
  running = false;
}
$("make").addEventListener("click", run);
retry.onclick = run;
