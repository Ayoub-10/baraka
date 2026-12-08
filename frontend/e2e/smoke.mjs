/**
 * Test de fumée de bout en bout : l'application réelle (backend Django + frontend),
 * avec les données de démonstration. Pour chaque rôle, on se connecte, on ouvre
 * chaque page, on relève les erreurs JavaScript et les réponses serveur en erreur,
 * et on enregistre une capture d'écran.
 *
 *   BASE_URL=http://localhost:4173 node e2e/smoke.mjs
 */
import { chromium } from "playwright";
import fs from "node:fs";

const BASE = process.env.BASE_URL ?? "http://localhost:4173";
const OUT = process.env.OUT_DIR ?? "e2e-screenshots";
const PASSWORD = "Baraka2026!";
fs.mkdirSync(OUT, { recursive: true });

const SCENARIOS = [
  { email: "donateur@baraka.dz", role: "donor", pages: ["/", "/besoins", "/besoins/1", "/dons", "/dons/nouveau", "/dons/1", "/mises-en-relation", "/operations", "/notifications", "/jetons", "/compte", "/communaute"] },
  { email: "beneficiaire@baraka.dz", role: "beneficiary", pages: ["/", "/besoins", "/besoins/nouveau", "/dons/explorer", "/mises-en-relation", "/operations"] },
  { email: "asso@baraka.dz", role: "association", pages: ["/", "/besoins?tab=toValidate", "/besoins/4", "/operations", "/operations/nouvelle", "/operations/1", "/mises-en-relation"] },
  { email: "amel@baraka.dz", role: "association-pending", pages: ["/", "/operations/nouvelle"] },
  { email: "benevole@baraka.dz", role: "volunteer", pages: ["/", "/operations", "/operations/2"] },
  { email: "admin@baraka.dz", role: "admin", pages: ["/", "/admin", "/besoins", "/dons/explorer"] },
];

const problems = [];
const shot = (page, name) => page.screenshot({ path: `${OUT}/${name}.png`, fullPage: true });
const slug = (s) => s.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "") || "home";

function watch(page, label) {
  page.on("pageerror", (err) => problems.push(`[${label}] JS error: ${err.message}`));
  page.on("console", (msg) => {
    if (msg.type() === "error" && !/Failed to load resource/.test(msg.text())) problems.push(`[${label}] console: ${msg.text()}`);
  });
  page.on("response", (res) => {
    if (res.url().includes("/api/") && res.status() >= 500) problems.push(`[${label}] ${res.status()} ${res.url()}`);
  });
}

async function tryClick(page, label, selector) {
  try {
    await page.click(selector, { timeout: 8000 });
  } catch (err) {
    problems.push(`[${label}] could not click ${selector}: ${String(err.message).split("\n")[0]}`);
    const hit = await page.evaluate((sel) => {
      const el = document.querySelector(sel);
      if (!el) return "element not found";
      const r = el.getBoundingClientRect();
      const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      return `button rect=${JSON.stringify(r)} hit=${top?.tagName}.${top?.className} viewport=${innerWidth} scrollX=${scrollX} docWidth=${document.documentElement.scrollWidth}`;
    }, selector);
    problems.push(`[${label}] ${hit}`);
  }
}

async function checkWidth(page, label) {
  const { doc, view } = await page.evaluate(() => ({ doc: document.documentElement.scrollWidth, view: window.innerWidth }));
  if (doc > view + 1) problems.push(`[${label}] page is wider than the screen (${doc}px > ${view}px)`);
}

async function mobileVisit(page, label, path) {
  await page.goto(`${BASE}${path}`);
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(300);
  await checkWidth(page, `${label} ${path}`);
  await shot(page, `${label}__${slug(path)}`);
}

async function login(page, email) {
  await page.goto(`${BASE}/connexion`);
  await page.fill('input[type="email"]', email);
  await page.fill('input[type="password"]', PASSWORD);
  await page.click('button:has-text("Se connecter")');
  await page.waitForURL((url) => !url.pathname.startsWith("/connexion"), { timeout: 15000 });
  await page.waitForLoadState("networkidle");
}

async function visit(page, label, path) {
  await page.goto(`${BASE}${path}`);
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(300);
  const text = await page.locator("main").innerText().catch(() => "");
  if (/Page introuvable/.test(text) && !path.includes("nouvelle")) problems.push(`[${label}] ${path} shows "page not found"`);
  await shot(page, `${label}__${slug(path)}`);
}

const browser = await chromium.launch();
try {
  // Pages publiques
  {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, locale: "fr-FR" });
    watch(page, "public");
    await page.goto(`${BASE}/connexion`);
    await page.waitForLoadState("networkidle");
    await shot(page, "public__login");
    await page.goto(`${BASE}/inscription`);
    await page.waitForLoadState("networkidle");
    await shot(page, "public__register");
    // Une page protégée sans connexion doit renvoyer vers la connexion (FC2)
    await page.goto(`${BASE}/admin`);
    await page.waitForURL(/\/connexion/, { timeout: 10000 }).catch(() => problems.push("[public] /admin did not redirect to login"));
    await page.close();
  }

  for (const s of SCENARIOS) {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: "fr-FR" });
    const page = await context.newPage();
    watch(page, s.role);
    await login(page, s.email);
    for (const path of s.pages) await visit(page, s.role, path);
    // Une page réservée à l'admin ne doit pas s'ouvrir pour les autres rôles
    if (s.role !== "admin") {
      await page.goto(`${BASE}/admin`);
      await page.waitForLoadState("networkidle");
      const text = await page.locator("main").innerText();
      if (!/Page introuvable/.test(text)) problems.push(`[${s.role}] /admin is accessible`);
    }
    await context.close();
  }

  // Parcours fonctionnel : l'association valide le besoin déclaré, le donateur le voit ensuite (RG1)
  {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: "fr-FR" });
    const page = await context.newPage();
    watch(page, "flow");
    await login(page, "asso@baraka.dz");
    await page.goto(`${BASE}/besoins/4`);
    await page.waitForLoadState("networkidle");
    await page.click('button:has-text("Valider le besoin")');
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(500);
    await shot(page, "flow__need-validated");
    const status = await page.locator("main").innerText();
    if (!/Validé/.test(status)) problems.push("[flow] need 4 not shown as validated after clicking validate");
    await context.close();
  }

  // Arabe (droite à gauche) et mobile
  {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: "fr-FR" });
    const page = await context.newPage();
    watch(page, "mobile");
    await login(page, "donateur@baraka.dz");
    for (const path of ["/", "/besoins/1", "/dons", "/dons/nouveau", "/dons/1", "/mises-en-relation", "/operations", "/operations/1", "/notifications", "/jetons", "/compte", "/communaute"]) {
      await mobileVisit(page, "mobile", path);
    }
    await page.goto(`${BASE}/besoins`);
    await page.waitForLoadState("networkidle");
    await shot(page, "mobile__needs");
    await tryClick(page, "mobile-fr", 'button[aria-label="Ouvrir le menu"]');
    await page.waitForTimeout(400);
    await shot(page, "mobile__menu-fr");
    await page.goto(`${BASE}/besoins`);
    await page.waitForLoadState("networkidle");
    await page.click('button[aria-haspopup="menu"]');
    await page.click('button:has-text("العربية")');
    await page.waitForTimeout(600);
    const dir = await page.evaluate(() => document.documentElement.dir);
    if (dir !== "rtl") problems.push(`[mobile] Arabic did not switch to RTL (dir=${dir})`);
    for (const path of ["/", "/besoins", "/besoins/1", "/jetons"]) await mobileVisit(page, "mobile-ar", path);
    await page.goto(`${BASE}/`);
    await page.waitForLoadState("networkidle");
    await tryClick(page, "mobile-ar", 'button[aria-label="فتح القائمة"]');
    await page.waitForTimeout(400);
    await shot(page, "mobile__menu-arabic");
    await context.close();
  }
} finally {
  await browser.close();
}

fs.writeFileSync(`${OUT}/report.txt`, problems.length ? problems.join("\n") : "No problems found.");
console.log(problems.length ? `PROBLEMS (${problems.length}):\n${problems.join("\n")}` : "Smoke test passed: no problems found.");
process.exit(problems.length ? 1 : 0);
