// Captions theek karein: reel banane se pehle text badlo (AI dobara nahi chalta)
const make = (tag, props) => Object.assign(document.createElement(tag), props);
const list = document.querySelector("#s-next div.note"); // ai.js wali captions list
const open = make("button", { className: "big", type: "button", textContent: "✏️ Captions theek karein" });
const panel = make("div", { hidden: true });
list.after(open, panel);

const close = () => { panel.hidden = true; panel.textContent = ""; list.hidden = false; };
document.getElementById("make").addEventListener("click", close);

open.onclick = () => {
  const plan = window.drPlan;
  close();
  if (!plan) return alert("Pehle captions taiyar hone dein.");
  plan.headline ||= { top: "", sub: "" };
  list.hidden = true;
  panel.hidden = false;

  const fields = [];
  const add = (label, obj, key) => {
    const input = make("input", { className: "field", value: obj[key] || "", maxLength: 80 });
    const wrap = make("label");
    wrap.style.cssText = "display:block;text-align:left;margin:10px 0;font-size:14px";
    wrap.append(label, input);
    panel.append(wrap);
    fields.push({ input, obj, key });
  };
  add("Shuru ki badi line", plan.headline, "top");
  add("Shuru ki chhoti line", plan.headline, "sub");
  plan.segments.forEach((s) => add(s.start.toFixed(1) + " se " + s.end.toFixed(1) + " sec", s, "caption"));
  plan.highlights.forEach((h) => add("⭐ Upar wala popup, " + h.at.toFixed(1) + " sec", h, "text"));

  const save = make("button", { className: "big primary", type: "button", textContent: "✅ Save karein" });
  save.onclick = () => {
    for (const f of fields) f.obj[f.key] = f.input.value.trim();
    try {
      const saved = JSON.parse(localStorage.getItem("dr_plan"));
      localStorage.setItem("dr_plan", JSON.stringify({ key: saved.key, plan }));
    } catch {}
    list.textContent = [
      [plan.headline.top, plan.headline.sub].filter(Boolean).join("\n"),
      plan.segments.map((s) => s.start.toFixed(1) + "–" + s.end.toFixed(1) + "  " + s.caption).join("\n"),
      plan.highlights.filter((h) => h.text).map((h) => "⭐ " + h.text).join("\n"),
      [plan.post_caption, (plan.hashtags || []).join(" ")].filter(Boolean).join("\n"),
    ].filter(Boolean).join("\n\n");
    close();
    open.textContent = "✏️ Save ho gaya. Ab Reel banayein";
  };
  panel.append(save);
};
