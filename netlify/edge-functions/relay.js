const TARGET = (Netlify.env.get("SOURCE_DOM") || "").replace(/\/$/, "");

const SETUP_HEADERS = new Set([
  "host",
  "connection",
  "keep-alive",
  "proxy-authenticate",
  "proxy-authorization",
  "te",
  "trailer",
  "transfer-encoding",
  "upgrade",
  "forwarded",
  "x-forwarded-host",
  "x-forwarded-proto",
  "x-forwarded-port",
]);

export default async function handler(request) {
  if (!TARGET) {
    return new Response("Misconfigured: SOURCE_DOM is not set", { status: 500 });
  }

  try {
    const url = new URL(request.url);
    const targetUrl = TARGET + url.pathname + url.search;

    const headers = new Headers();
    let cIp = null;

    for (const [key, value] of request.headers) {
      const k = key.toLowerCase();
      if (SETUP_HEADERS.has(k)) continue;
      if (k.startsWith("x-nf-")) continue;
      if (k.startsWith("x-netlify-")) continue;
      if (k === "x-real-ip") {
        cIp = value;
        continue;
      }
      if (k === "x-forwarded-for") {
        if (!cIp) cIp = value;
        continue;
      }
      headers.set(k, value);
    }

    if (cIp) headers.set("x-forwarded-for", cIp);

    const method00 = request.method;
    const hasBody = method00 !== "GET" && method00 !== "HEAD";

    const feOptions = {
      method00,
      headers,
      redirect: "manual",
    };

    if (hasBody) {
      feOptions.body = request.body;
    }

    const upster = await fetch(targetUrl, feOptions);

    const responseHeaders = new Headers();
    for (const [key, value] of upster.headers) {
      if (key.toLowerCase() === "transfer-encoding") continue;
      responseHeaders.set(key, value);
    }

    return new Response(upster.body, {
      status: upster.status,
      headers: responseHeaders,
    });
  } catch (error) {
    return new Response("Bad Gateway: Relay Failed", { status: 502 });
  }
}
