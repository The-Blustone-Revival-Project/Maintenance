export function createPublishArguments(commandLineArguments) {
  const [functionAppName, ...options] = commandLineArguments;

  if (!functionAppName || functionAppName.startsWith("-")) {
    throw new Error("Usage: npm run deploy:function -- <function-app-name> [publish options]");
  }

  return ["azure", "functionapp", "publish", functionAppName, "--javascript", ...options];
}