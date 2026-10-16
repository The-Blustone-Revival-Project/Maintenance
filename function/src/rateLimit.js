const DEFAULT_WINDOW_SECONDS = 60;
const MAX_TRACKED_CLIENTS = 10_000;

const readPositiveInteger = (value, fallback) => {
  const parsed = Number(String(value || "").trim());
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : fallback;
};

const getHeader = (request, name) => {
  if (!request?.headers) return null;
  if (typeof request.headers.get === "function") return request.headers.get(name);
  return request.headers[name] || request.headers[name.toLowerCase()] || null;
};

export const resolveClientIdentifier = (request) => {
  const azureClientIp = getHeader(request, "x-azure-clientip");
  if (azureClientIp?.trim()) return azureClientIp.trim().slice(0, 128);

  const forwardedFor = getHeader(request, "x-forwarded-for");
  const firstForwardedAddress = forwardedFor?.split(",", 1)[0].trim();
  if (firstForwardedAddress) return firstForwardedAddress.slice(0, 128);

  return "unknown-client";
};

export const createRateLimiter = ({ now = Date.now } = {}) => {
  const counters = new Map();
  let requestsSinceCleanup = 0;

  const cleanup = (currentTime) => {
    for (const [key, counter] of counters) {
      if (counter.resetAt <= currentTime) counters.delete(key);
    }

    while (counters.size > MAX_TRACKED_CLIENTS) {
      counters.delete(counters.keys().next().value);
    }
  };

  const wrap = (handler) => async (request, context) => {
    const limit = readPositiveInteger(process.env.API_RATE_LIMIT, 30);
    const windowSeconds = readPositiveInteger(
      process.env.RATE_LIMIT_WINDOW_SECONDS,
      DEFAULT_WINDOW_SECONDS,
    );
    const windowMilliseconds = windowSeconds * 1000;
    const currentTime = now();
    const clientIdentifier = resolveClientIdentifier(request);
    const key = clientIdentifier;
    let counter = counters.get(key);

    if (!counter || counter.resetAt <= currentTime) {
      counter = { count: 0, resetAt: currentTime + windowMilliseconds };
      counters.set(key, counter);
    }

    requestsSinceCleanup += 1;
    if (requestsSinceCleanup >= 100) {
      cleanup(currentTime);
      requestsSinceCleanup = 0;
    }

    if (counter.count >= limit) {
      const retryAfter = Math.max(1, Math.ceil((counter.resetAt - currentTime) / 1000));
      return {
        status: 429,
        jsonBody: { error: "Too many requests. Try again later." },
        headers: {
          "Cache-Control": "no-store",
          "Retry-After": String(retryAfter),
        },
      };
    }

    counter.count += 1;
    return handler(request, context);
  };

  return { wrap };
};

const rateLimiter = createRateLimiter();

export const withRateLimit = rateLimiter.wrap;