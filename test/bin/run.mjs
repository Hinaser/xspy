// Runs the mocha test pages in headless Chromium and saves coverage from the instrumented dev bundle.
//
//   pnpm test:ci [dev|dev-es5|prod|prod-es5|all]... [--headed]
//
// With no page named, only `dev` runs.
import {existsSync} from "node:fs";
import {mkdir, writeFile} from "node:fs/promises";
import path from "node:path";
import {parseArgs} from "node:util";
import {chromium} from "playwright";
import {baseUrl, startServer, stopServer, testPages} from "./server.mjs";

const root = path.resolve(import.meta.dirname, "../..");
const coveragePath = path.join(root, "test", "coverage", "coverage.json");

const {values, positionals} = parseArgs({
  allowPositionals: true,
  options: {headed: {type: "boolean", default: false}},
});

const names = positionals.length === 0 ? ["dev"]
  : positionals.includes("all") ? Object.keys(testPages)
    : positionals;

const unknown = names.filter((name) => !(name in testPages));
if(unknown.length > 0){
  console.error(`Unknown test page: ${unknown.join(", ")}. Choose from: ${Object.keys(testPages).join(", ")}, all`);
  process.exit(2);
}

const missing = names.filter((name) => !existsSync(path.join(root, testPages[name].bundle)));
if(missing.length > 0){
  for(const name of missing){
    console.error(`${testPages[name].bundle} is missing. Run \`${testPages[name].build}\` first.`);
  }
  process.exit(2);
}

/** Reads the mocha HTML reporter's results once the run has finished. */
function readReport(){
  const stat = (selector) => document.querySelector(`#mocha-stats ${selector} em`)?.textContent ?? "?";
  const failures = [...document.querySelectorAll("#mocha-report li.test.fail")].map((test) => {
    const titles = [];
    for(let el = test.parentElement?.closest("li.suite"); el; el = el.parentElement?.closest("li.suite")){
      titles.unshift(el.querySelector(":scope > h1")?.textContent ?? "");
    }
    titles.push(test.querySelector(":scope > h2")?.firstChild?.textContent?.trim() ?? "");
    const error = test.querySelector(".error")?.textContent?.trim() ?? "";
    return {title: titles.join(" > "), error};
  });
  return {passes: stat(".passes"), failures, duration: stat(".duration")};
}

// A page whose scripts or styles fail to load can still report a passing (but smaller) mocha run.
// API requests are left out: the specs abort some of them and expect error statuses from others.
const pageResourceTypes = new Set(["document", "script", "stylesheet"]);

async function runPage(browser, name){
  const page = await browser.newPage();
  const problems = [];
  page.on("pageerror", (error) => problems.push(`Uncaught error in page: ${error.message}`));
  page.on("requestfailed", (request) => {
    if(pageResourceTypes.has(request.resourceType())){
      problems.push(`Failed to load ${request.url()}: ${request.failure()?.errorText ?? ""}`);
    }
  });
  page.on("response", (response) => {
    if(response.status() >= 400 && pageResourceTypes.has(response.request().resourceType())){
      problems.push(`Failed to load ${response.url()}: HTTP ${response.status()}`);
    }
  });

  const url = baseUrl + testPages[name].path;
  console.log(`[${name}] ${url}`);
  await page.goto(url);
  await page.waitForFunction(() => typeof window.__test_result__ !== "undefined", undefined, {timeout: 120_000});

  const passed = await page.evaluate(() => window.__test_result__);
  const report = await page.evaluate(readReport);
  for(const failure of report.failures){
    console.error(`[${name}] FAIL ${failure.title}\n    ${failure.error.replace(/\n/g, "\n    ")}`);
  }
  for(const problem of problems){
    console.error(`[${name}] ERROR ${problem}`);
  }
  console.log(`[${name}] passes: ${report.passes}, failures: ${report.failures.length}, page errors: ${problems.length}, `
    + `duration: ${report.duration}s`);

  const coverage = await page.evaluate(() => window.__coverage__);
  if(coverage){
    await mkdir(path.dirname(coveragePath), {recursive: true});
    await writeFile(coveragePath, JSON.stringify(coverage));
    console.log(`[${name}] Coverage written to ${path.relative(root, coveragePath)}`);
  }

  await page.close();
  return passed === true && problems.length === 0;
}

const server = await startServer();
let browser;
let exitCode = 1;
try{
  browser = await chromium.launch({headless: !values.headed});
  const results = [];
  for(const name of names){
    results.push(await runPage(browser, name));
  }
  exitCode = results.every(Boolean) ? 0 : 1;
}
catch(e){
  console.error(e);
}
finally{
  await browser?.close();
  await stopServer(server);
}

console.log(exitCode === 0 ? "Test passed!" : "Test failed");
process.exitCode = exitCode;
