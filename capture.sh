#!/usr/bin/env bash
set -euo pipefail

CAPTURE_URL="${CAPTURE_URL:?Set CAPTURE_URL to the exact preview URL}"
CAPTURE_DIR="${CAPTURE_DIR:?Set CAPTURE_DIR to the evidence output directory}"
PROJECT_DIR="$(cd "$(dirname "$0")" && pwd)"

/usr/bin/time -p mkdir -p "$CAPTURE_DIR"
/usr/bin/time -p node --input-type=commonjs - "$CAPTURE_URL" "$CAPTURE_DIR" <<'NODE'
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createRequire } = require('node:module');

const [url, outputDir] = process.argv.slice(2);
const runtime = path.join(os.homedir(), '.local/share/omgithub-playwright');
let chromium;
try {
  chromium = createRequire(path.join(runtime, 'package.json'))('playwright').chromium;
} catch (error) {
  console.error(`Browser automation setup unavailable: ${error.message}`);
  process.exit(75);
}

(async () => {
  let browser;
  let defect = null;
  try {
    try {
      browser = await chromium.launch({
        headless: true,
        executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
        args: ['--no-sandbox', '--disable-dev-shm-usage'],
        timeout: 30000,
      });
    } catch (error) {
      error.exitCode = 75;
      throw error;
    }

    for (const [name, width, height] of [
      ['desktop', 1440, 900],
      ['mobile', 390, 844],
    ]) {
      const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
      const pageErrors = [];
      page.on('pageerror', error => pageErrors.push(error.message));
      let response;
      try {
        response = await page.goto(url, { waitUntil: 'load', timeout: 45000 });
      } catch (error) {
        error.exitCode = 75;
        throw error;
      }
      if (!response || !response.ok()) {
        const status = response?.status();
        const temporary = !status || status === 408 || status === 429 || status >= 500;
        const error = new Error(`Preview navigation failed${status ? ` (HTTP ${status})` : ''}: ${url}`);
        error.exitCode = temporary ? 75 : 1;
        throw error;
      }

      try {
        await page.locator('body').waitFor({ state: 'visible', timeout: 15000 });
        await page.waitForFunction(() => document.readyState === 'complete' && document.body.innerText.trim().length > 0, null, { timeout: 15000 });
        await page.waitForFunction(() => document.querySelectorAll('#slots .slot').length === 6 && document.querySelector('#lever'), null, { timeout: 15000 });
        await page.evaluate(() => document.fonts.ready);
        await page.waitForTimeout(500);
      } catch (error) {
        console.error(`Rendered game validation failed (${name}): ${error.message}`);
        throw Object.assign(new Error(`App did not render the six-slot RNG machine in ${name} view.`), { exitCode: 1 });
      }
      if (pageErrors.length) {
        throw Object.assign(new Error(`Browser rendering error (${name}): ${pageErrors.join('; ')}`), { exitCode: 1 });
      }
      await page.screenshot({ path: path.join(outputDir, `final-${name}.png`), fullPage: true, timeout: 30000 });
      console.log(`Captured ${name} view from ${url}`);
      await page.close();
    }
  } catch (error) {
    console.error(error);
    process.exitCode = error.exitCode || 1;
  } finally {
    if (browser) {
      try { await browser.close(); }
      catch (error) {
        console.error(`Could not close capture browser cleanly: ${error.message}`);
        process.exitCode ||= 75;
      }
    }
  }
})();
NODE
