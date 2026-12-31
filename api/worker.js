export default {
  async fetch(request, env) {
    const cors = {
      "Access-Control-Allow-Origin": env.ALLOWED_ORIGIN,
      "Access-Control-Allow-Headers": "Content-Type, X-Device",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Expose-Headers": "X-Left",
    };
    const json = { ...cors, "Content-Type": "application/json" };
    const reply = (error, status, detail) =>
      new Response(JSON.stringify({ error, detail }), { status, headers: json });

    if (request.method === "OPTIONS")
      return new Response(null, { status: 204, headers: cors });
    if (request.headers.get("Origin") !== env.ALLOWED_ORIGIN)
      return reply("forbidden", 403);
    if (request.method !== "POST") return reply("post_only", 405);

    const device = request.headers.get("X-Device") || "";
    if (!/^[A-Za-z0-9-]{16,64}$/.test(device)) return reply("no_device", 400);
    const size = Number(request.headers.get("Content-Length") || 0);
    if (!size || size > 8000000) return reply("too_big", 413);

    const taken = [];
    let day;
    const giveBack = () => Promise.all(taken.splice(0).map((who) =>
      env.DB.prepare("UPDATE usage SET n = n - 1 WHERE day = ?1 AND who = ?2")
        .bind(day, who).run()));

    try {
      // Gemini ki daily limit Pacific midnight ke aas-paas reset hoti hai
      day = new Date(Date.now() - 8 * 3600000).toISOString().slice(0, 10);
      const ip = request.headers.get("CF-Connecting-IP") || "0";
      const ipHash = await hash(ip + day + env.IP_SALT);

      const limits = [
        ["d:" + device, Number(env.USER_DAILY || 3), "user_limit"],
        ["ip:" + ipHash, Number(env.IP_DAILY || 30), "ip_limit"],
        ["all", Number(env.TOTAL_DAILY || 100), "total_limit"],
      ];
      let left = 0;
      for (const [who, max, error] of limits) {
        const n = await env.DB.prepare(
          "INSERT INTO usage (day, who, n) VALUES (?1, ?2, 1) " +
          "ON CONFLICT(day, who) DO UPDATE SET n = n + 1 WHERE n < ?3 " +
          "RETURNING n"
        ).bind(day, who, max).first("n");
        if (n === null) {
          await giveBack();
          return reply(error, 429);
        }
        taken.push(who);
        if (who.startsWith("d:")) left = max - n;
        if (who === "all" && n === 1)
          await env.DB.prepare("DELETE FROM usage WHERE day < ?1").bind(day).run();
      }

      // Main model bhar jaye to backup model
      const body = await request.arrayBuffer();
      const models = [
        env.GEMINI_MODEL || "gemini-3.8-flash",
        env.FALLBACK_MODEL || "gemini-3.5-flash-lite",
      ];
      let r;
      for (const model of models) {
        r = await fetch(
          "https://generativelanguage.googleapis.com/v1beta/models/" +
            model + ":generateContent",
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "x-goog-api-key": env.GEMINI_API_KEY,
            },
            body,
          }
        );
        if (![404, 429, 500, 503].includes(r.status)) break;
      }

      if (!r.ok) {
        await giveBack(); // fail hua to user ki ginti wapas
        const detail = (await r.text()).slice(0, 300);
        return reply(r.status === 429 ? "ai_limit" : "ai_error", r.status, detail);
      }
      return new Response(r.body, {
        status: 200,
        headers: { ...json, "X-Left": String(left) },
      });
    } catch (e) {
      try { await giveBack(); } catch {}
      return reply("server_error", 500, String(e.message || e));
    }
  },
};

async function hash(text) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)]
    .map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 32);
}
