import assert from "node:assert/strict";
import test from "node:test";
import {
  createRateLimiter,
  resolveClientIdentifier,
} from "../src/rateLimit.js";

const createRequest = (headers = {}) => ({ headers: new Headers(headers) });

const createHandler = (limiter) => limiter.wrap(async () => ({ status: 200 }));

test("uses the Azure client IP before the forwarded-for chain", () => {
  const request = createRequest({
    "x-azure-clientip": "203.0.113.10",
    "x-forwarded-for": "198.51.100.20, 192.0.2.30",
  });

  assert.equal(resolveClientIdentifier(request), "203.0.113.10");
});

test("returns 429 with Retry-After after the per-client limit", async () => {
  process.env.API_RATE_LIMIT = "2";
  delete process.env.RATE_LIMIT_WINDOW_SECONDS;
  let currentTime = 1_000;
  const handler = createHandler(createRateLimiter({ now: () => currentTime }));
  const request = createRequest({ "x-forwarded-for": "203.0.113.10" });

  assert.equal((await handler(request)).status, 200);
  assert.equal((await handler(request)).status, 200);

  const response = await handler(request);
  assert.equal(response.status, 429);
  assert.equal(response.headers["Cache-Control"], "no-store");
  assert.equal(response.headers["Retry-After"], "60");
  assert.deepEqual(response.jsonBody, {
    error: "Too many requests. Try again later.",
  });

  currentTime += 60_000;
  assert.equal((await handler(request)).status, 200);

  delete process.env.API_RATE_LIMIT;
});

test("shares a counter across routes while keeping clients independent", async () => {
  const limiter = createRateLimiter();
  process.env.API_RATE_LIMIT = "2";
  const firstRoute = createHandler(limiter);
  const secondRoute = createHandler(limiter);
  const firstClient = createRequest({ "x-forwarded-for": "203.0.113.10" });
  const secondClient = createRequest({ "x-forwarded-for": "203.0.113.11" });

  assert.equal((await firstRoute(firstClient)).status, 200);
  assert.equal((await secondRoute(firstClient)).status, 200);
  assert.equal((await firstRoute(firstClient)).status, 429);
  assert.equal((await firstRoute(secondClient)).status, 200);

  delete process.env.API_RATE_LIMIT;
});

test("supports environment overrides and ignores invalid values", async () => {
  process.env.API_RATE_LIMIT = "1";
  process.env.RATE_LIMIT_WINDOW_SECONDS = "10";
  const overridden = createHandler(createRateLimiter());
  const request = createRequest();

  assert.equal((await overridden(request)).status, 200);
  assert.equal((await overridden(request)).status, 429);

  process.env.API_RATE_LIMIT = "1invalid";
  const fallback = createHandler(createRateLimiter());
  for (let requestNumber = 0; requestNumber < 30; requestNumber += 1) {
    assert.equal((await fallback(request)).status, 200);
  }
  assert.equal((await fallback(request)).status, 429);

  delete process.env.API_RATE_LIMIT;
  delete process.env.RATE_LIMIT_WINDOW_SECONDS;
});