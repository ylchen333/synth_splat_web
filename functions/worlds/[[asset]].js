const ASSETS = new Map([
  ["aerotheworld.spz", "rotheworld-audio/world.spz"],
  ["fall-in-love.spz", "fall-in-love-music-video/world.spz"],
  ["hardx.spz", "hardx-official-audio/world.spz"],
  ["ketamina.spz", "yaego-ku-ka-ketamina/world.spz"],
]);

function assetName(params) {
  const parts = Array.isArray(params.asset) ? params.asset : [params.asset];
  return parts.filter(Boolean).join("/");
}

function responseHeaders(object) {
  const headers = new Headers();
  object.writeHttpMetadata(headers);
  headers.set("Content-Type", "application/octet-stream");
  headers.set("Cache-Control", "public, max-age=31536000, immutable");
  headers.set("Accept-Ranges", "bytes");
  headers.set("ETag", object.httpEtag);
  return headers;
}

export async function onRequest({ request, env, params }) {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return new Response("Method not allowed", {
      status: 405,
      headers: { Allow: "GET, HEAD" },
    });
  }

  const name = assetName(params);
  const target = ASSETS.get(name);
  if (!target) return new Response("Splat asset not found", { status: 404 });

  const key = `worlds/${target}`;
  if (request.method === "HEAD") {
    const object = await env.SPLATS.head(key);
    if (!object) return new Response("Splat asset not found", { status: 404 });
    const headers = responseHeaders(object);
    headers.set("Content-Length", String(object.size));
    return new Response(null, { headers });
  }

  const hasRange = request.headers.has("Range");
  const object = await env.SPLATS.get(key, { range: request.headers });
  if (!object) return new Response("Splat asset not found", { status: 404 });

  const headers = responseHeaders(object);
  if (hasRange && object.range) {
    const { offset, length } = object.range;
    headers.set("Content-Range", `bytes ${offset}-${offset + length - 1}/${object.size}`);
    headers.set("Content-Length", String(length));
  }

  return new Response(object.body, {
    status: hasRange ? 206 : 200,
    headers,
  });
}
