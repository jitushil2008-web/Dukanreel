// Camera kholna aur 60 sec tak record karna
const MAX = 60;
const TYPES = [
  "video/mp4;codecs=avc1.42E01F,mp4a.40.2",
  "video/mp4",
  "video/webm;codecs=vp8,opus",
  "video/webm",
];

export function createRecorder({ t, log, onDone, onFail }) {
  const $ = (id) => document.getElementById(id);
  const live = $("live"), shutter = $("shutter"), flip = $("flip");
  let stream = null, rec = null, lock = null;
  let facing = "environment", session = 0, tick = 0, active = false;

  function message(key, canRetry = false) {
    $("camText").textContent = key ? t(key) : "";
    $("camRetry").hidden = !canRetry;
    $("camMsg").hidden = !key;
  }

  function showTime(sec) {
    const s = Math.floor(sec);
    $("timer").textContent = Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0") + " / 1:00";
    $("progress").style.width = Math.min(sec / MAX, 1) * 100 + "%";
  }

  function setRecordingUI(on) {
    shutter.classList.toggle("on", on);
    flip.disabled = on;
    $("fromFile").disabled = on;
  }

  function stopStream() {
    stream?.getTracks().forEach((track) => track.stop());
    stream = null;
    live.srcObject = null;
    shutter.disabled = true;
  }

  async function open() {
    active = true;
    const mine = ++session; // beech mein screen badle to purana jawab ignore
    stopStream();
    setRecordingUI(false);
    showTime(0);
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) return message("camFail");
    message("starting");
    try {
      const s = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: facing, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: { echoCancellation: true, noiseSuppression: true },
      });
      if (mine !== session) return s.getTracks().forEach((track) => track.stop());
      stream = s;
      live.srcObject = s;
      live.classList.toggle("mirror", facing === "user");
      await live.play().catch(() => {});
      if (mine !== session) return;
      message(null);
      shutter.disabled = false;
      const set = s.getVideoTracks()[0].getSettings();
      log("camera " + facing + " " + set.width + "x" + set.height);
    } catch (e) {
      if (mine !== session) return;
      log("camera error " + e.name + " " + e.message);
      const key =
        ["NotAllowedError", "SecurityError"].includes(e.name) ? "denied" :
        ["NotFoundError", "OverconstrainedError"].includes(e.name) ? "noCamera" :
        ["NotReadableError", "AbortError"].includes(e.name) ? "busy" : "camFail";
      message(key, true);
    }
  }

  function start() {
    const type = TYPES.find((x) => MediaRecorder.isTypeSupported(x));
    const parts = [];
    let r;
    try {
      r = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 2_500_000 });
      r.start(1000);
    } catch (e) {
      log("record error " + e.name + " " + e.message);
      return onFail("camFail");
    }
    r.started = performance.now();
    r.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); };
    r.onerror = (e) => log("recorder error " + e.error?.name);
    r.onstop = () => {
      if (r.discard) return;
      if (rec === r) finish(); // browser ne khud roka ho
      const blob = new Blob(parts, { type: r.mimeType || type });
      log("recorded " + blob.type + " " + blob.size + " bytes");
      if (!blob.size) return onFail("empty");
      onDone(blob, r.seconds);
    };
    rec = r;
    setRecordingUI(true);
    tick = setInterval(() => {
      const sec = (performance.now() - r.started) / 1000;
      showTime(sec);
      if (sec >= MAX) finish();
    }, 200);
    // record ke beech screen band na ho
    navigator.wakeLock?.request("screen")
      .then((l) => (rec === r ? (lock = l) : l.release()))
      .catch(() => {});
  }

  function finish() {
    clearInterval(tick);
    lock?.release().catch(() => {});
    lock = null;
    const r = rec;
    rec = null;
    if (!r) return;
    r.seconds = Math.min((performance.now() - r.started) / 1000, MAX);
    setRecordingUI(false);
    if (r.state !== "inactive") r.stop();
  }

  function close() {
    active = false;
    session++;
    if (rec) rec.discard = true;
    finish();
    stopStream();
  }

  shutter.onclick = () => {
    if (!rec) return stream && start();
    if (performance.now() - rec.started > 1000) finish(); // galti se double tap
  };
  flip.onclick = () => {
    facing = facing === "user" ? "environment" : "user";
    open();
  };
  $("camRetry").onclick = open;

  document.addEventListener("visibilitychange", () => {
    if (!active) return;
    if (!document.hidden) {
      if (!stream) open();
    } else if (rec) {
      finish(); // app badla to jitna bana utna rakho
    } else {
      session++;
      stopStream();
    }
  });

  return { open, close };
}
