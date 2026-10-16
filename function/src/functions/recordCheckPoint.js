import { app } from "@azure/functions";
import { recordCheckPoint } from "../pvTracker.js";
import { withRateLimit } from "../rateLimit.js";

app.http("RecordCheckPoint", {
  methods: ["POST"],
  authLevel: "anonymous",
  route: "pv_tracker/record_check_point",
  handler: withRateLimit(recordCheckPoint),
});