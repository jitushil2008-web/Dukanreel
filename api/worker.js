export default {
  async fetch(request, env) {
    const cors = {
      "Access-Control-Allow-Origin": env.ALLOWED_ORIGIN,
      "Access-Control-Allow-Headers": "Content-Type, X-Device",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Max-Age": "86400",
    };
    const reply = (data, status) =>
      new Response(JSON.stringify(data), {
        status,
        headers: { ...cors, "Content-Type": "application/json" },
      });

    // Sirf hamari website ko andar aane do
    if (request.headers.get("Origin") !== env.ALLOWED_ORIGIN)
      return reply({ error: "forbidden" }, 403);
    if (request.method === "OPTIONS")
      return new Response(null, { status: 204, headers: cors });
    if (request.method !== "POST") return reply({ error: "post_only" }, 405);
    if (!env.GEMINI_API_KEY || !env.SALT)
      return reply({ error: "setup_incomplete" }, 500);
    const size = Number(request.headers.get("Content-Length") || 0);
    if (!size || size > 8000000) return reply({ error: "too_big" }, 413);
    const body = await request.arrayBuffer();

    // Phone ID aur IP seedhe save nahi karte, unka hash karte hain
    const hash = async (text) => {
      const data = new TextEncoder().encode(env.SALT + text);
      const digest = await crypto.subtle.digest("SHA-256", data);
      return [...new Uint8Array(digest)].slice(0, 16)
        .map((b) => b.toString(16).padStart(2, "0")).join("");
    };
    // Din Pacific time se: Gemini ki limit bhi tabhi reset hoti hai
    const day = new Date().toLocaleDateString("en-CA", {
      timeZone: "America/Los_Angeles",
    });
    const device = request.headers.get("X-Device") || "none";
    const ip = request.headers.get("CF-Connecting-IP") || "none";
    const checks = [
      ["d:" + (await hash(day + device)), env.PER_DEVICE, "your_limit"],
      ["i:" + (await hash(day + ip)), env.PER_IP, "your_limit"],
      ["all", env.DAILY_CAP, "day_full"],
    ];
    for (const [who, max, error] of checks) {
      const row = await env.DB.prepare(
        "INSERT INTO usage (day, who, n) VALUES (?1, ?2, 1) " +
        "ON CONFLICT(day, who) DO UPDATE SET n = n + 1 RETURNING n"
      ).bind(day, who).first();
      // Naye din ke pehle istemal par purani ginti mita do
      if (who === "all" && row.n === 1)
        await env.DB.prepare("DELETE FROM usage WHERE day < ?1").bind(day).run();
      if (row.n > Number(max)) return reply({ error }, 429);
    }

    let r;
    for (const model of env.MODELS.split(",")) {
      try {
        r = await fetch(
          "https://generativelanguage.googleapis.com/v1beta/models/" +
            model.trim() + ":generateContent",
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "x-goog-api-key": env.GEMINI_API_KEY,
            },
            body,
          });
      } catch {
        r = undefined;
        continue;
      }
      // Ye errors aayein to agla model try karo
      if (![404, 429, 500, 503].includes(r.status)) break;
    }

    if (!r || !r.ok) {
      // AI nahi chala, to is koshish ki ginti wapas
      await env.DB.prepare(
        "UPDATE usage SET n = n - 1 WHERE day = ?1 AND who IN (?2, ?3, ?4)"
      ).bind(day, ...checks.map((c) => c[0])).run();
      if (!r) return reply({ error: "network" }, 502);
      if (r.status === 429) return reply({ error: "busy" }, 429);
      const detail = (await r.text()).slice(0, 300);
      return reply({ error: "ai_" + r.status, detail }, r.status);
    }
    return new Response(r.body, {
      headers: { ...cors, "Content-Type": "application/json" },
    });
  },
};
