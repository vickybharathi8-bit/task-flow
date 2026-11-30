const ALLOWED_METHODS = ["GET", "POST", "PATCH", "DELETE", "OPTIONS"];
const MAX_BODY_SIZE = 1024 * 1024; // 1 MB

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff"
    }
  });
}

function applySecurityHeaders(response) {
  const headers = new Headers(response.headers);

  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("X-Frame-Options", "DENY");
  headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (!ALLOWED_METHODS.includes(request.method)) {
      return jsonResponse({ error: "Method not allowed" }, 405);
    }

    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: {
          "Access-Control-Allow-Methods": ALLOWED_METHODS.join(", "),
          "Access-Control-Allow-Headers": "Content-Type",
          "Access-Control-Max-Age": "86400",
          "Cache-Control": "no-store"
        }
      });
    }

    const contentLength = Number(request.headers.get("Content-Length") || 0);

    if (contentLength > MAX_BODY_SIZE) {
      return jsonResponse({ error: "Request body too large" }, 413);
    }

    const isApiRequest =
      url.pathname === "/api" ||
      url.pathname.startsWith("/api/");

    try {
      const upstream = isApiRequest
        ? await env.API.fetch(request)
        : await env.FRONTEND.fetch(request);

      return applySecurityHeaders(upstream);
    } catch (error) {
      console.error("Task Flow gateway error:", error);

      return jsonResponse({
        error: "Upstream service unavailable"
      }, 502);
    }
  }
};
