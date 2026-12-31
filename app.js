import { inApp, showBrowserBanner } from "./browser.js";
import { createRecorder } from "./camera.js";
import { initStudio, STUDIO_TEXT } from "./studio.js";

const $ = (id) => document.getElementById(id);
const project = { video: null, source: "", duration: 0 }; // agle phases isi mein jodenge

// ---------- Bhasha: [Hinglish, Hindi, English] ----------
const LANGS = ["hinglish", "hi", "en"];
const NAMES = ["Hinglish", "हिन्दी", "English"];
const TEXT = {
  tagline: ["Apni dukaan ki reel banayein", "अपनी दुकान की रील बनाइए", "Make a reel for your shop"],
  record: ["🎥 Video record karein", "🎥 वीडियो रिकॉर्ड करें", "🎥 Record a video"],
  pick: ["📁 Video chunein", "📁 वीडियो चुनें", "📁 Choose a video"],
  photos: ["🖼️ Photos se shuru karein", "🖼️ फ़ोटो से शुरू करें", "🖼️ Start with photos"],
  write: ["✍️ Aap likhein, hum banayenge", "✍️ आप लिखें, हम बनाएँगे", "✍️ You write, we make it"],
  myReels: ["Meri reels", "मेरी रील्स", "My reels"],
  noReels: ["Abhi koi reel nahi bani. Aapki reels yahan dikhengi.", "अभी कोई रील नहीं बनी। आपकी रील्स यहाँ दिखेंगी।", "No reels yet. Your reels will show here."],
  flip: ["🔄 Camera badlein", "🔄 कैमरा बदलें", "🔄 Flip camera"],
  gallery: ["📁 Gallery", "📁 गैलरी", "📁 Gallery"],
  retry: ["Phir se try karein", "फिर से कोशिश करें", "Try again"],
  retake: ["Dobara record karein", "दोबारा रिकॉर्ड करें", "Retake"],
  other: ["Doosri video chunein", "दूसरी वीडियो चुनें", "Choose another"],
  next: ["Aage badhein →", "आगे बढ़ें →", "Next →"],
  ready: ["Sab taiyar hai ✅", "सब तैयार है ✅", "All set ✅"],
  soonAI: ["AI captions aur reel banane wala hissa agle updates mein aayega.", "AI कैप्शन और रील बनाने वाला हिस्सा अगले अपडेट में आएगा।", "AI captions and reel making come in the next updates."],
  soon: ["Ye jaldi aa raha hai", "यह जल्द आ रहा है", "Coming soon"],
  starting: ["Camera chalu ho raha hai…\nAllow dabayein.", "कैमरा चालू हो रहा है…\nAllow दबाएँ।", "Starting camera…\nTap Allow."],
  denied: [
    "Camera ya mic ki permission band hai.\n1. Upar address ke paas wala icon dabayein\n2. Camera aur Microphone Allow karein\n3. Phir se try karein\nYa Gallery se video chunein.",
    "कैमरा या माइक की अनुमति बंद है।\n1. ऊपर पते के पास वाला आइकन दबाएँ\n2. Camera और Microphone को Allow करें\n3. फिर से कोशिश करें\nया गैलरी से वीडियो चुनें।",
    "Camera or mic permission is off.\n1. Tap the icon next to the address\n2. Allow Camera and Microphone\n3. Try again\nOr choose a video from Gallery.",
  ],
  noCamera: ["Camera ya mic nahi mila. Gallery se video chunein.", "कैमरा या माइक नहीं मिला। गैलरी से वीडियो चुनें।", "No camera or mic found. Choose from Gallery."],
  busy: ["Camera kisi aur app mein chal raha hai. Use band karke phir try karein.", "कैमरा किसी और ऐप में चल रहा है। उसे बंद करके फिर कोशिश करें।", "Another app is using the camera. Close it and try again."],
  camFail: ["Camera nahi chala. Gallery se video chunein.", "कैमरा नहीं चला। गैलरी से वीडियो चुनें।", "Camera did not work. Choose from Gallery."],
  empty: ["Recording nahi hui. Phir se try karein.", "रिकॉर्डिंग नहीं हुई। फिर से कोशिश करें।", "Nothing was recorded. Try again."],
  notVideo: ["Ye video nahi khuli. Doosri video chunein.", "यह वीडियो नहीं खुली। दूसरी वीडियो चुनें।", "This video did not open. Choose another."],
  long: ["Video 60 sec se lambi hai. Pehle 60 sec hi use honge.", "वीडियो 60 सेकंड से लंबी है। पहले 60 सेकंड ही इस्तेमाल होंगे।", "Video is over 60 sec. Only the first 60 sec will be used."],
  copied: ["Copy ho gaya", "कॉपी हो गया", "Copied"],
};
Object.assign(TEXT, STUDIO_TEXT);

function load(key) { try { return localStorage.getItem(key); } catch { return null; } }
function save(key, value) { try { localStorage.setItem(key, value); } catch {} }
let lang = load("dr_lang");
const t = (key) => TEXT[key][Math.max(LANGS.indexOf(lang), 0)];

function applyLang() {
  document.documentElement.lang = lang === "hi" ? "hi" : lang === "en" ? "en" : "hi-Latn";
  for (const el of document.querySelectorAll("[data-t]")) el.textContent = t(el.dataset.t);
  for (const el of document.querySelectorAll("[data-ph]")) el.placeholder = t(el.dataset.ph);
  $("langBtn").textContent = "🌐 " + NAMES[Math.max(LANGS.indexOf(lang), 0)];
}

// ---------- Debug log: logo ko 5 baar dabayein ----------
const lines = [];
function log(msg) {
  lines.push(new Date().toLocaleTimeString("en-IN") + " " + msg);
  if (lines.length > 200) lines.shift();
}
addEventListener("error", (e) => log("ERROR " + e.message + " line " + e.lineno));
addEventListener("unhandledrejection", (e) => log("REJECT " + (e.reason?.message || e.reason)));

let taps = 0, tapTimer;
$("logo").onclick = () => {
  clearTimeout(tapTimer);
  tapTimer = setTimeout(() => (taps = 0), 1500);
  if (++taps < 5) return;
  taps = 0;
  $("debugText").textContent = lines.join("\n");
  $("debug").hidden = false;
};
$("debugClose").onclick = () => ($("debug").hidden = true);
$("debugCopy").onclick = async () => {
  try { await navigator.clipboard.writeText($("debugText").textContent); toast(t("copied")); }
  catch { getSelection().selectAllChildren($("debugText")); }
};

let toastTimer;
function toast(msg) {
  $("toast").textContent = msg;
  $("toast").hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ($("toast").hidden = true), 3500);
}

// ---------- Screens (phone ka back button bhi chalta hai) ----------
const recorder = createRecorder({
  t, log,
  onDone: (blob, seconds) => { setVideo(blob, "record", seconds); go("preview"); },
  onFail: (key) => toast(t(key)),
});
const studio = initStudio({
  project, t, log, toast,
  onMake: () => { $("nextInfo").textContent = videoInfo() + "\n" + studio.summary(); go("next"); },
});
let screen = "";

function render(name) {
  if (["preview", "studio", "next"].includes(name) && !project.video) name = "home";
  if (screen === "record") recorder.close();
  if (screen === "studio") studio.stop();
  if (screen === "preview") $("preview").pause();
  screen = name;
  for (const el of document.querySelectorAll(".screen")) el.hidden = el.id !== "s-" + name;
  $("back").hidden = name === "home" || (name === "lang" && !lang);
  $("langBtn").hidden = name !== "home";
  log("screen " + name);
  scrollTo(0, 0);
  if (name === "record") recorder.open();
}
function go(name) {
  history.pushState({ name }, "");
  render(name);
}
addEventListener("popstate", (e) => render(e.state?.name || "home"));
$("back").onclick = () => history.back();

// ---------- Video chunna aur preview ----------
let previewUrl = "";

function videoInfo() {
  const mb = (project.video.size / 1048576).toFixed(1) + " MB";
  const sec = project.duration ? Math.round(project.duration) + " sec · " : "";
  return sec + mb + (project.duration > 60.5 ? "\n" + t("long") : "");
}

function setVideo(blob, source, seconds = 0) {
  if (previewUrl) URL.revokeObjectURL(previewUrl);
  previewUrl = URL.createObjectURL(blob);
  Object.assign(project, { video: blob, source, duration: seconds });
  const v = $("preview");
  v.onloadedmetadata = () => {
    // record ki hui file ki lambai timer se li hai, wahi sahi hai
    if (source === "file" && Number.isFinite(v.duration)) project.duration = v.duration;
    $("info").textContent = videoInfo();
    log("video " + source + " " + v.videoWidth + "x" + v.videoHeight + " " + videoInfo());
  };
  v.onerror = () => {
    log("preview error " + v.error?.code + " " + blob.type);
    project.video = null;
    toast(t("notVideo"));
    history.back();
  };
  v.src = previewUrl;
  $("info").textContent = videoInfo();
  $("retake").textContent = t(source === "record" ? "retake" : "other");
}

$("file").onchange = () => {
  const f = $("file").files[0];
  $("file").value = "";
  if (!f) return;
  if (f.type && !f.type.startsWith("video/")) return toast(t("notVideo"));
  setVideo(f, "file");
  if (screen !== "preview") go("preview");
};

// ---------- Buttons ----------
for (const b of document.querySelectorAll("[data-lang]")) {
  b.onclick = () => {
    const first = !lang;
    lang = b.dataset.lang;
    save("dr_lang", lang);
    applyLang();
    if (first) { history.replaceState({ name: "home" }, ""); render("home"); }
    else history.back();
  };
}
$("langBtn").onclick = () => go("lang");
$("goRecord").onclick = () => go("record");
$("goPick").onclick = $("fromFile").onclick = () => $("file").click();
$("goPhotos").onclick = $("goWrite").onclick = () => toast(t("soon"));
$("retake").onclick = () => (project.source === "record" ? history.back() : $("file").click());
$("next").onclick = () => go("studio");

// ---------- Shuruaat ----------
showBrowserBanner();
applyLang();
log("inApp=" + inApp + " " + navigator.userAgent);
const startScreen = lang ? "home" : "lang";
history.replaceState({ name: startScreen }, "");
render(startScreen);
