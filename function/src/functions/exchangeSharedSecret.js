import { app } from "@azure/functions";
import { exchangeSharedSecret } from "../exchangeSharedSecret.js";
import { withRateLimit } from "../rateLimit.js";

app.http("ExchangeSharedSecret", {
  methods: ["POST"],
  authLevel: "anonymous",
  route: "shared_secret/Exchange",
  handler: withRateLimit(exchangeSharedSecret),
});