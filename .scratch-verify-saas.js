const { chromium } = require('playwright');

const SCREEN_DIR = 'C:/Users/USER/AppData/Local/Temp/claude/c--Users-USER-Desktop-RealtyCRM/2e6312db-d66e-4e04-a45b-8c5c40b26e55/scratchpad';

async function main() {
  const browser = await chromium.launch();
  const errors = [];

  // ── 1. Sign up a brand-new tenant ──────────────────────────────────
  const page1 = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  page1.on('pageerror', (e) => errors.push('signup pageerror: ' + e.message));

  const testEmail = `test-tenant-${Date.now()}@example.com`;
  await page1.goto('http://localhost:3000/signup', { waitUntil: 'networkidle' });
  await page1.fill('input#company-name', 'Test Realty');
  await page1.click('button:has-text("Next")');
  await page1.fill('input#your-name', 'Test Owner');
  await page1.fill('input#email-address', testEmail);
  await page1.fill('input#password', 'TestPass123!');
  await page1.fill('input#confirm-password', 'TestPass123!');
  await page1.click('button:has-text("Next")');
  await page1.screenshot({ path: `${SCREEN_DIR}/saas-01-review.png` });
  const [response] = await Promise.all([
    page1.waitForResponse((r) => r.url().includes('/api/signup'), { timeout: 15000 }),
    page1.click('button:has-text("Create my workspace")'),
  ]);
  console.log('signup API status:', response.status(), await response.text());
  await page1.waitForTimeout(2000);
  await page1.screenshot({ path: `${SCREEN_DIR}/saas-01b-after-submit.png` });
  await page1.waitForURL('**/dashboard', { timeout: 15000 });
  await page1.waitForSelector('text=Overview', { timeout: 15000 });
  await page1.screenshot({ path: `${SCREEN_DIR}/saas-02-new-tenant-dashboard.png` });

  const leadsCount = await page1.locator('text=Total Leads').locator('..').locator('..').textContent();
  console.log('New tenant dashboard "Total Leads" area text:', leadsCount?.replace(/\s+/g, ' '));

  await page1.goto('http://localhost:3000/leads', { waitUntil: 'networkidle' });
  await page1.waitForTimeout(1000);
  await page1.screenshot({ path: `${SCREEN_DIR}/saas-03-new-tenant-leads.png` });
  const leadsPageText = await page1.textContent('body');
  console.log('New tenant /leads mentions "No leads":', leadsPageText.includes('No leads') || leadsPageText.includes('no leads'));
  console.log('New tenant /leads mentions any E-Tech lead id pattern "LD-":', /LD-\d{4}/.test(leadsPageText));

  await page1.close();

  // ── 2. Super-admin login ───────────────────────────────────────────
  const page2 = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  page2.on('pageerror', (e) => errors.push('admin pageerror: ' + e.message));

  await page2.goto('http://localhost:3000/login', { waitUntil: 'networkidle' });
  await page2.fill('input[type="email"]', 'admin@realtycrm.com');
  await page2.fill('input[type="password"]', process.env.SUPER_ADMIN_PASSWORD);
  await page2.click('button:has-text("Sign in")');
  await page2.waitForURL('**/admin', { timeout: 15000 });
  await page2.waitForSelector('text=Companies', { timeout: 15000 });
  await page2.screenshot({ path: `${SCREEN_DIR}/saas-04-admin-companies.png` });

  const adminPageText = await page2.textContent('body');
  console.log('Admin panel shows E-Tech Solutions:', adminPageText.includes('E-Tech Solutions'));
  console.log('Admin panel shows Test Realty:', adminPageText.includes('Test Realty'));

  // Click into Test Realty to generate a code
  await page2.click('text=Test Realty');
  await page2.waitForSelector('text=Generate access code', { timeout: 10000 });
  await page2.screenshot({ path: `${SCREEN_DIR}/saas-05-company-detail.png` });
  await page2.click('button:has-text("Generate access code")');
  await page2.waitForSelector('text=Code generated', { timeout: 10000 });
  await page2.screenshot({ path: `${SCREEN_DIR}/saas-06-code-generated.png` });
  const codeText = await page2.locator('code').first().textContent();
  console.log('Generated access code:', codeText);

  await page2.close();

  console.log('\nERRORS:', JSON.stringify(errors));
  await browser.close();
}

main().catch((e) => { console.error('SCRIPT FAILED:', e); process.exit(1); });
