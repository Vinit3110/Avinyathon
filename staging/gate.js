const headers = {"Cache-Control":"private, no-store", "X-Robots-Tag":"noindex, nofollow", "X-Frame-Options":"DENY"};
export async function onRequest({request, env, next}) {
  const url = new URL(request.url);
  if (!env.STAGE_PASSWORD) return new Response("Unavailable", {status:503,headers});
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(env.STAGE_PASSWORD),
    {name:"HMAC", hash:"SHA-256"}, false, ["sign"]);
  const session = async expiry => {
    const signature = await crypto.subtle.sign("HMAC",key,new TextEncoder().encode(url.host + "/" + expiry));
    return expiry + "." + btoa(String.fromCharCode(...new Uint8Array(signature)));
  };
  const cookie = "__Host-stage=";
  if (url.pathname === "/unlock" && request.method === "POST" &&
      request.headers.get("Origin") === url.origin && Number(request.headers.get("Content-Length") || Infinity)<256 &&
      request.headers.get("Content-Type") === "application/x-www-form-urlencoded" &&
      new URLSearchParams(await request.text()).get("password") === env.STAGE_PASSWORD) {
    return new Response(null,{status:303,headers:{...headers, Location:"/admin","Set-Cookie":cookie + await session(Date.now()+28800000) + "; Secure; HttpOnly; Path=/; Max-Age=28800; SameSite=Lax"}});
  }
  const token = request.headers.get("Cookie")?.split(/; */).find(item => item.startsWith(cookie))?.slice(cookie.length);
  const expiry = Number(token?.split(".")[0]);
  if (!Number.isSafeInteger(expiry) || expiry <= Date.now() || token !== await session(expiry)) {
    if (url.pathname.startsWith("/api/")) return Response.json({error:"Unlock staging first"},{status:401,headers});
    return new Response(`<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><title>Avinyathon | Staging</title>
<style>body{background:#10182e;color:#f8fafc;font:16px system-ui;margin:12vh auto;padding:24px;max-width:420px}strong{color:#ffcf64;letter-spacing:.15em}input,button{display:block;font:inherit;width:100%;box-sizing:border-box;border:0;border-radius:8px;padding:14px;margin:12px 0}button{background:#ffcf64;cursor:pointer;font-weight:bold}</style>
<strong>AVINYATHON 2027</strong><h1>Private staging site</h1><p>Use fictional data only. Do not send money.</p>
<form method="post" action="/unlock"><label>Staging password<input type="password" name="password" required autocomplete="current-password"></label><button>Open dashboard</button></form>${request.method==="POST"?"Check the staging password.":""}`,{status:401,headers:{...headers,"Content-Type":"text/html;charset=utf-8","Content-Security-Policy":"default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'"}});
  }
  const original = await next(); const result = new Response(original.body,original);
  for(const [key,value] of Object.entries(headers)) result.headers.set(key,value);
  return result;
}
