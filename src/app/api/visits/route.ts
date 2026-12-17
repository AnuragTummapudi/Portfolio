import { appendFile, stat } from "node:fs/promises";
import { NextRequest, NextResponse } from "next/server";

async function visits(increment: boolean) {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (url && token) {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify([increment ? "INCR" : "GET", "portfolio:visits"]),
      cache: "no-store",
      signal: AbortSignal.timeout(3000),
    });
    const data = await res.json();
    if (!res.ok || data.error) throw new Error("Counter unavailable");
    return Number(data.result);
  }
  // A byte per visit gives a persistent, atomic counter on a single writable host.
  if (process.env.VERCEL || url || token) return null;
  const file = process.cwd() + "/.visits";
  await appendFile(file, increment ? "." : "");
  return (await stat(file)).size;
}

export async function POST(request: NextRequest) {
  const site = request.headers.get("sec-fetch-site");
  const agent = request.headers.get("user-agent") || "";
  if (
    (site && site !== "same-origin") ||
    !agent ||
    /bot|crawler|spider|preview|headless|lighthouse/i.test(agent)
  )
    return new Response(null, { status: 204 });
  const increment = !request.cookies.has("portfolio-visit");
  try {
    const count = await visits(increment);
    if (!count || !Number.isSafeInteger(count))
      return new Response(null, { status: 204 });
    const res = NextResponse.json({ count });
    res.cookies.set("portfolio-visit", "1", {
      maxAge: 1800,
      httpOnly: true,
      sameSite: "lax",
      secure: request.nextUrl.protocol === "https:",
      path: "/",
    });
    return res;
  } catch {
    return new Response(null, { status: 503 });
  }
}
