// Pehli reel se pehle sehmati: 18+ aur privacy policy
const KEY = "dr_consent";
const make = (tag, props) => Object.assign(document.createElement(tag), props);
// [tick wali line, link, bina tick ke message]
const TEXT = {
  hinglish: ["Meri umar 18+ hai aur main privacy policy se sehmat hoon", "Privacy policy padhein", "Pehle upar wala tick lagayein"],
  hi: ["मेरी उम्र 18+ है और मैं प्राइवेसी पॉलिसी से सहमत हूँ", "प्राइवेसी पॉलिसी पढ़ें", "पहले ऊपर वाला टिक लगाएँ"],
  en: ["I am 18 or older and I agree to the privacy policy", "Read the privacy policy", "Please tick the box above first"],
};
const words = () => TEXT[{ hi: "hi", en: "en" }[document.documentElement.lang] || "hinglish"];

const box = make("input", { type: "checkbox" });
box.style.cssText = "width:24px;height:24px;flex-shrink:0;margin:0;accent-color:#ffb300";
try { box.checked = localStorage.getItem(KEY) === "1"; } catch {}

const label = make("span");
const row = make("label");
row.style.cssText = "display:flex;gap:10px;margin-top:24px;padding:12px;border-radius:12px;background:#0b0830;font-size:14px";
row.append(box, label);

// Naye tab mein khulta hai, taaki chuni hui video aur photos na udein
const link = make("a", { href: "privacy.html", target: "_blank", rel: "noopener" });
link.style.cssText = "display:block;padding:12px;text-align:center;color:#ffb300;font-size:14px";
const homeLink = link.cloneNode();

const button = document.getElementById("make");
button.before(row, link);
document.getElementById("s-home").append(homeLink);

function paint() {
  label.textContent = words()[0];
  link.textContent = homeLink.textContent = words()[1];
}
new MutationObserver(paint).observe(document.documentElement, { attributeFilter: ["lang"] });
paint();

box.onchange = () => {
  row.style.outline = "";
  try {
    if (box.checked) localStorage.setItem(KEY, "1");
    else localStorage.removeItem(KEY);
  } catch {}
};

// Capture phase: tick ke bina button ka koi bhi kaam (AI call bhi) shuru nahi hota
let timer;
document.addEventListener("click", (e) => {
  if (box.checked || !e.target.closest("#make")) return;
  e.stopImmediatePropagation();
  e.preventDefault();
  row.style.outline = "3px solid #ffb300";
  row.scrollIntoView({ block: "center" });
  const toast = document.getElementById("toast");
  toast.textContent = words()[2];
  toast.hidden = false;
  clearTimeout(timer);
  timer = setTimeout(() => (toast.hidden = true), 3500);
}, true);
