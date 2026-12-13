// Serves a test page and opens it in the system's default browser.
//
//   pnpm test [dev|dev-es5|prod|prod-es5]
//
// The server keeps running until you stop it with Ctrl+C.
import {spawn} from "node:child_process";
import {baseUrl, startServer, testPages} from "./server.mjs";

const name = process.argv[2] ?? "dev";
if(!(name in testPages)){
  console.error(`Unknown test page: ${name}. Choose from: ${Object.keys(testPages).join(", ")}`);
  process.exit(2);
}

await startServer();

const url = baseUrl + testPages[name].path;
console.log(`Serving ${testPages[name].bundle} at ${url}. Press Ctrl+C to stop.`);

const [command, args] = process.platform === "darwin" ? ["open", [url]]
  : process.platform === "win32" ? ["cmd", ["/c", "start", "", url]]
    : ["xdg-open", [url]];
spawn(command, args, {stdio: "ignore", detached: true}).unref();
