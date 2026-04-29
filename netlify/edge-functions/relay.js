const LINK_BASE = (Netlify.env.get("SOURCE_DOM") || "").replace(/\/$/, "");

const STRI00_HEADERS = new Set([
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
  if (!LINK_BASE) {
    return new Response("Misconfigured: SOURCE_DOM is not set", { status: 500 });
  }

  try {
    const url = new URL(request.url);
    const taUrl = LINK_BASE + url.pathname + url.search;

    const headers = new Headers();
    let clIp = null;

    for (const [key, value] of request.headers) {
      const k = key.toLowerCase();
      if (STRI00_HEADERS.has(k)) continue;
      if (k.startsWith("x-nf-")) continue;
      if (k.startsWith("x-netlify-")) continue;
      if (k === "x-real-ip") {
        clIp = value;
        continue;
      }
      if (k === "x-forwarded-for") {
        if (!clIp) clIp = value;
        continue;
      }
      headers.set(k, value);
    }

    if (clIp) headers.set("x-forwarded-for", clIp);

    const method = request.method;
    const hasBody = method !== "GET" && method !== "HEAD";

    const fetchOptions = {
      method,
      headers,
      redirect: "manual",
    };

    if (hasBody) {
      fetchOptions.body = request.body;
    }

    const upstream = await fetch(taUrl, fetchOptions);

    const responseHeaders = new Headers();
    for (const [key, value] of upstream.headers) {
      if (key.toLowerCase() === "transfer-encoding") continue;
      responseHeaders.set(key, value);
    }

    return new Response(upstream.body, {
      status: upstream.status,
      headers: responseHeaders,
    });
  } catch (error) {
    return new Response("Bad Gateway: Relay Failed", { status: 502 });
  }
}