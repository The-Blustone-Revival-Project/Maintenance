import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";

const repositoryRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const functionRoot = path.join(repositoryRoot, "function");
const funcExecutable = process.platform === "win32" ? "func.cmd" : "func";

const result = spawnSync(funcExecutable, ["start", ...process.argv.slice(2)], {
  cwd: functionRoot,
  env: {
    ...process.env,
    FUNCTIONS_WORKER_RUNTIME: "node",
  },
  stdio: "inherit",
});

if (result.error) {
  console.error(
    `Unable to run Azure Functions Core Tools. Install the v4 "func" command and ensure it is on PATH. ${result.error.message}`,
  );
  process.exitCode = 1;
} else {
  process.exitCode = result.status ?? 1;
}