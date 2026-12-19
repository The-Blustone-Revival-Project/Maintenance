// SPDX-License-Identifier: GPL-3.0-only
import { app } from "@azure/functions";
import { getBaseInfo } from "../getBaseInfo.js";

app.http("GetBaseInfo", {
  methods: ["GET", "POST"],
  authLevel: "anonymous",
  route: "launcher/GetBaseInfo",
  handler: getBaseInfo,
});
