// Instagram / Facebook jaise app ke andar wale browser ko pakadta hai
const ua = navigator.userAgent || "";
export const inApp = /Instagram|FBAN|FBAV|FB_IAB|Snapchat|Line\/|; wv\)/i.test(ua);
const isIOS = /iPhone|iPad|iPod/i.test(ua);
const isAndroid = /Android/i.test(ua);

export function showBrowserBanner() {
  if (!inApp || document.getElementById("inapp-banner")) return;
  const name = isIOS ? "Safari" : "Chrome";
  const url = location.href.split("#")[0];

  const box = document.createElement("div");
  box.id = "inapp-banner";
  box.style.cssText =
    "background:#ffb300;color:#14104a;padding:14px;font:15px/1.5 sans-serif;text-align:center";

  const add = (tag, text) => {
    const el = document.createElement(tag);
    el.textContent = text;
    el.style.cssText = "display:block;margin:6px auto;max-width:340px";
    box.appendChild(el);
    return el;
  };
  const button = (el) => {
    el.style.cssText +=
      ";background:#14104a;color:#fff;border:0;border-radius:10px;padding:12px;" +
      "font:600 15px sans-serif;text-decoration:none";
  };

  add("strong", "Camera aur Save ke liye is site ko " + name + " mein kholein");

  if (isAndroid || isIOS) {
    const open = add("a", name + " mein kholein");
    open.href = isAndroid
      ? "intent://" + url.replace(/^https?:\/\//, "") +
        "#Intent;scheme=https;package=com.android.chrome;end"
      : url.replace(/^https:/, "x-safari-https:");
    button(open);
  }

  const copy = add("button", "Link copy karein");
  button(copy);
  copy.style.width = "100%";
  const link = add("div", url);
  link.style.cssText += ";user-select:all;word-break:break-all;font-size:13px";
  copy.onclick = async () => {
    try {
      await navigator.clipboard.writeText(url);
      copy.textContent = "Copy ho gaya, ab " + name + " mein paste karein";
    } catch {
      copy.textContent = "Neeche wale link ko daba kar copy karein";
    }
  };
  add("div", "Button kaam na kare to upar ⋮ ya ⋯ dabakar “Open in browser” chunein.");
  document.body.prepend(box);
}
