const { chromium } = require('playwright');

const SCREEN_DIR = 'C:/Users/USER/AppData/Local/Temp/claude/c--Users-USER-Desktop-RealtyCRM/2f4387e1-0c51-4f21-91f6-dbe522bc0162/scratchpad';

async function main() {
  const browser = await chromium.launch();
  const errors = [];

  const page1 = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  page1.on('pageerror', (e) => errors.push('signup pageerror: ' + e.message));
  page1.on('console', (m) => { if (m.type() === 'error') errors.push('console error: ' + m.text()); });

  const testEmail = `test-tenant-${Date.now()}@example.com`;
  await page1.goto('http://localhost:3000/signup', { waitUntil: 'networkidle' });
  await page1.screenshot({ path: `${SCREEN_DIR}/s1-signup-page.png` });
  await page1.fill('input#company-name', 'Test Realty');
  await page1.click('button:has-text("Next")');
  await page1.fill('input#your-name', 'Test Owner');
  await page1.fill('input#email-address', testEmail);
  await page1.fill('input#password', 'TestPass123!');
  await page1.fill('input#confirm-password', 'TestPass123!');
  await page1.click('button:has-text("Next")');
  await page1.screenshot({ path: `${SCREEN_DIR}/s2-review.png` });
  const [response] = await Promise.all([
    page1.waitForResponse((r) => r.url().includes('/api/signup'), { timeout: 15000 }),
    page1.click('button:has-text("Create my workspace")'),
  ]);
  console.log('signup API status:', response.status(), await response.text());
  await page1.waitForTimeout(2000);
  await page1.screenshot({ path: `${SCREEN_DIR}/s3-after-submit.png` });
  try {
    await page1.waitForURL('**/dashboard', { timeout: 15000 });
    await page1.waitForSelector('text=Overview', { timeout: 15000 });
    await page1.screenshot({ path: `${SCREEN_DIR}/s4-dashboard.png` });
    console.log('Reached dashboard OK');
  } catch (e) {
    console.log('Did NOT reach dashboard:', e.message);
    await page1.screenshot({ path: `${SCREEN_DIR}/s4-fail.png` });
  }

  console.log('Current URL:', page1.url());
  console.log('\nERRORS:', JSON.stringify(errors));
  await page1.close();
  await browser.close();
}

main().catch((e) => { console.error('SCRIPT FAILED:', e); process.exit(1); });
