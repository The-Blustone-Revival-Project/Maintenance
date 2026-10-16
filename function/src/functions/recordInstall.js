import { app } from "@azure/functions";
import { recordInstall } from "../pvTracker.js";
import { withRateLimit } from "../rateLimit.js";

app.http("RecordInstall", {
  methods: ["POST"],
  authLevel: "anonymous",
  route: "pv_tracker/RecordInstall",
  handler: withRateLimit(recordInstall),
});