import { app } from "@azure/functions";
import { getBaseInfo } from "../getBaseInfo.js";
import { withRateLimit } from "../rateLimit.js";

app.http("GetBaseInfo", {
  methods: ["GET", "POST"],
  authLevel: "anonymous",
  route: "launcher/GetBaseInfo",
  handler: withRateLimit(getBaseInfo),
});