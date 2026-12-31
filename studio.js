// Style, dukaan ki jaankari, photos, music aur captions: sab "project" mein

// [Hinglish, Hindi, English]
const same = (s) => [s, s, s];
export const STUDIO_TEXT = {
  styleHead: ["Reel ka style", "रील का स्टाइल", "Reel style"],
  catAll: ["Sab", "सभी", "All"], catShop: ["Dukaan", "दुकान", "Shop"], catProducts: ["Products", "प्रोडक्ट", "Products"],
  catOffers: ["Offers", "ऑफ़र", "Offers"], catFood: ["Khaana", "खाना", "Food"],
  brandHead: ["Aapki dukaan", "आपकी दुकान", "Your shop"],
  logoAdd: ["➕ Logo", "➕ लोगो", "➕ Logo"], remove: ["Hatayein", "हटाएँ", "Remove"],
  shopName: ["Dukaan ka naam", "दुकान का नाम", "Shop name"], phone: ["Phone number", "फ़ोन नंबर", "Phone number"],
  address: ["Pata", "पता", "Address"], color: ["Brand ka rang", "ब्रांड का रंग", "Brand colour"],
  photoHead: ["Product photos (6 tak)", "प्रोडक्ट फ़ोटो (6 तक)", "Product photos (up to 6)"],
  photoAdd: ["🖼️ Photo jodein", "🖼️ फ़ोटो जोड़ें", "🖼️ Add photos"],
  pname: ["Naam", "नाम", "Name"], price: ["Daam ₹", "दाम ₹", "Price ₹"],
  maxPhotos: ["Sirf 6 photos tak", "सिर्फ़ 6 फ़ोटो तक", "Only 6 photos allowed"],
  badPhoto: ["Ye photo nahi khuli", "यह फ़ोटो नहीं खुली", "This photo did not open"],
  musicHead: ["Music (sunne ke liye dabayein)", "म्यूज़िक (सुनने के लिए दबाएँ)", "Music (tap to hear)"],
  noMusic: ["Ye music file abhi upload nahi hui", "यह म्यूज़िक फ़ाइल अभी अपलोड नहीं हुई", "This music file is not uploaded yet"],
  auto: same("Auto"), upbeat: same("Upbeat"), calm: same("Calm"), energetic: same("Energetic"),
  none: ["Bina music", "बिना म्यूज़िक", "None"],
  capHead: ["Caption ka style", "कैप्शन का स्टाइल", "Caption style"],
  bold: same("Bold"), highlight: same("Highlight"), clean: same("Clean"),
  word: ["Ek-ek shabd", "एक-एक शब्द", "Single word"],
  capLangHead: ["Caption ki bhasha", "कैप्शन की भाषा", "Caption language"],
  hinglish: same("Hinglish"), hindi: same("हिन्दी"), english: same("English"),
  sample: ["Nayi collection aa gayi", "नया कलेक्शन आ गया", "New collection is here"],
  sampleWord: ["Nayi", "नया", "New"],
  make: ["✨ Meri reel banayein", "✨ मेरी रील बनाएँ", "✨ Make my reel"],
  sumStyle: ["Style", "स्टाइल", "Style"], sumMusic: ["Music", "म्यूज़िक", "Music"],
  sumCaption: ["Caption", "कैप्शन", "Captions"], sumPhotos: ["Photos", "फ़ोटो", "Photos"],
};

// [value, naam, kis category mein dikhe]
const STYLES = [
  ["auto", "Auto", ["shop", "products", "offers", "food"]],
  ["pricepop", "Price Pop", ["products", "offers"]],
  ["shopdeals", "Shop Deals", ["shop", "offers"]],
  ["bigsale", "Big Sale", ["offers"]],
  ["catalogue", "Catalogue", ["shop", "products"]],
  ["food", "Food", ["food"]],
];
const CATS = { all: "catAll", shop: "catShop", products: "catProducts", offers: "catOffers", food: "catFood" };
const MUSIC = { auto: "auto", upbeat: "upbeat", calm: "calm", energetic: "energetic", none: "none" };
const CAPS = { auto: "auto", bold: "bold", highlight: "highlight", clean: "clean", word: "word" };
const CAPLANGS = { auto: "auto", hinglish: "hinglish", hi: "hindi", en: "english" };
const MAX_PHOTOS = 6;

export function initStudio({ project, t, log, toast, onMake }) {
  const $ = (id) => document.getElementById(id);
  const el = (tag, props) => Object.assign(document.createElement(tag), props);
  const mark = (box, value) =>
    box.querySelectorAll("[data-v]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.v === value));

  function chips(box, map, field, after) {
    for (const [value, key] of Object.entries(map)) {
      const b = el("button", { type: "button", className: "chip" });
      b.dataset.v = value;
      b.dataset.t = key;
      b.onclick = () => {
        project[field] = value;
        mark(box, value);
        after?.(value);
      };
      box.append(b);
    }
    mark(box, project[field]);
  }

  // ---------- Dukaan ki jaankari (phone mein yaad rehti hai) ----------
  const brand = { logo: "", shop: "", phone: "", address: "", color: "#ffb300" };
  try { Object.assign(brand, JSON.parse(localStorage.getItem("dr_brand"))); } catch {}
  const saveBrand = () => {
    try { localStorage.setItem("dr_brand", JSON.stringify(brand)); } catch { log("brand save nahi hua"); }
  };
  Object.assign(project, {
    category: "all", style: "auto", music: "auto", captionStyle: "auto", captionLang: "auto",
    brand, photos: [],
  });

  for (const key of ["shop", "phone", "address", "color"]) {
    $(key).value = brand[key];
    $(key).oninput = () => {
      brand[key] = $(key).value;
      saveBrand();
      if (key === "color") $("s-studio").style.setProperty("--brand", brand.color);
    };
  }
  $("s-studio").style.setProperty("--brand", brand.color);

  async function shrink(file, max, background) {
    const bmp = await createImageBitmap(file);
    const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const c = el("canvas", { width: Math.round(bmp.width * k), height: Math.round(bmp.height * k) });
    const x = c.getContext("2d");
    if (background) { x.fillStyle = background; x.fillRect(0, 0, c.width, c.height); }
    x.drawImage(bmp, 0, 0, c.width, c.height);
    bmp.close();
    return c;
  }

  function showLogo() {
    $("logoImg").hidden = $("logoDel").hidden = !brand.logo;
    if (brand.logo) $("logoImg").src = brand.logo;
  }
  $("logoPick").onclick = () => $("logoFile").click();
  $("logoDel").onclick = () => { brand.logo = ""; saveBrand(); showLogo(); };
  $("logoFile").onchange = async () => {
    const file = $("logoFile").files[0];
    $("logoFile").value = "";
    if (!file) return;
    try {
      brand.logo = (await shrink(file, 400)).toDataURL("image/png");
      saveBrand();
      showLogo();
    } catch (e) { log("logo error " + e.message); toast(t("badPhoto")); }
  };
  showLogo();

  // ---------- Product photos ----------
  function addRow(photo) {
    const row = el("div", { className: "photo" });
    const input = (field, key) => {
      const i = el("input", { className: "field", maxLength: field === "price" ? 16 : 30, placeholder: t(key) });
      i.dataset.ph = key;
      i.oninput = () => (photo[field] = i.value);
      return i;
    };
    const del = el("button", { type: "button", textContent: "✕", ariaLabel: "Remove" });
    del.onclick = () => {
      project.photos.splice(project.photos.indexOf(photo), 1);
      URL.revokeObjectURL(photo.url);
      row.remove();
      $("photoAdd").hidden = false;
    };
    row.append(el("img", { src: photo.url, alt: "" }), input("name", "pname"), input("price", "price"), del);
    $("photos").append(row);
  }
  $("photoAdd").onclick = () => $("photoFile").click();
  $("photoFile").onchange = async () => {
    const files = [...$("photoFile").files];
    $("photoFile").value = "";
    for (const file of files) {
      if (project.photos.length >= MAX_PHOTOS) { toast(t("maxPhotos")); break; }
      try {
        const c = await shrink(file, 1280, "#fff");
        const blob = await new Promise((done) => c.toBlob(done, "image/jpeg", 0.85));
        if (project.photos.length >= MAX_PHOTOS) break;
        const photo = { blob, url: URL.createObjectURL(blob), name: "", price: "" };
        project.photos.push(photo);
        addRow(photo);
        log("photo " + c.width + "x" + c.height + " " + blob.size + " bytes");
      } catch (e) { log("photo error " + e.message); toast(t("badPhoto")); }
    }
    $("photoAdd").hidden = project.photos.length >= MAX_PHOTOS;
  };

  // ---------- Music sunna ----------
  let audio = null, playing = "";
  const showPlaying = () =>
    $("music").querySelectorAll("[data-v]").forEach((b) => b.classList.toggle("playing", b.dataset.v === playing));
  function stop() {
    audio?.pause();
    audio = null;
    playing = "";
    showPlaying();
  }
  function preview(value) {
    const again = value === playing; // dobara dabaya to band
    stop();
    if (again || value === "auto" || value === "none") return;
    const a = new Audio("music/" + value + ".mp3");
    const fail = () => {
      if (audio !== a) return;
      stop();
      toast(t("noMusic"));
    };
    audio = a;
    playing = value;
    showPlaying();
    a.onerror = fail;
    a.onended = stop;
    a.play().catch(fail);
  }
  document.addEventListener("visibilitychange", () => document.hidden && stop());

  // ---------- Style cards aur chips ----------
  for (const [value, name] of STYLES) {
    const card = el("button", { type: "button", className: "card" });
    card.dataset.v = value;
    card.append(el("span", { className: "thumb th-" + value }), name);
    card.onclick = () => { project.style = value; mark($("styles"), value); };
    $("styles").append(card);
  }
  mark($("styles"), project.style);

  chips($("cats"), CATS, "category", (cat) => {
    for (const [value, , cats] of STYLES) {
      const hide = cat !== "all" && !cats.includes(cat);
      $("styles").querySelector('[data-v="' + value + '"]').hidden = hide;
      if (hide && project.style === value) {
        project.style = "auto";
        mark($("styles"), "auto");
      }
    }
  });
  chips($("music"), MUSIC, "music", preview);
  chips($("capStyles"), CAPS, "captionStyle", (v) => ($("sample").className = "cap-" + v));
  chips($("capLangs"), CAPLANGS, "captionLang");

  function summary() {
    return [
      t("sumStyle") + ": " + STYLES.find((s) => s[0] === project.style)[1],
      t("sumMusic") + ": " + t(MUSIC[project.music]),
      t("sumCaption") + ": " + t(CAPS[project.captionStyle]) + " · " + t(CAPLANGS[project.captionLang]),
      t("sumPhotos") + ": " + project.photos.length,
      brand.shop,
    ].filter(Boolean).join("\n");
  }
  $("make").onclick = () => {
    stop();
    log("project " + summary().replaceAll("\n", " | "));
    onMake();
  };

  return { stop, summary };
}
