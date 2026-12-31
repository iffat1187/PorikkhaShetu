import AxeBuilder from "@axe-core/playwright";
import { type Page, expect, test } from "@playwright/test";
import { DEMO_ACCOUNTS } from "../../src/db/demo-accounts";
import { en } from "../../src/i18n/en";

const HOME = { STUDENT: "/student", SCRIBE: "/scribe", OFFICER: "/officer", COORDINATOR: "/coordinator", ADMIN: "/admin" };

async function expectAccessible(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map(({ id, nodes }) => ({ id, targets: nodes.map((node) => node.target) }))).toEqual([]);
}

async function logIn(page: Page, email: string, password: string) {
  await page.goto("/login");
  await page.getByLabel(en.login.email).fill(email);
  await page.getByLabel(en.login.password).fill(password);
  await page.getByRole("button", { name: en.login.submit, exact: true }).click();
}

for (const { key, role, email, password } of DEMO_ACCOUNTS) {
  test(`${key} logs in and is refused every other role's page (T10)`, async ({ page }) => {
    await logIn(page, email, password);
    await expect(page).toHaveURL(HOME[role]);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(en.roleHome[role]);
    await expectAccessible(page);
    for (const [other, path] of Object.entries(HOME)) {
      if (other === role) continue;
      const response = await page.goto(path);
      expect(response?.status()).toBe(404);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(en.notFound.title);
      await expect(page.locator("main")).toHaveCount(1);
    }
  });
}

test("one-click demo login and logout", async ({ page, context }) => {
  await page.goto("/login");
  await page.getByRole("button", { name: `${en.login.demoButton} ${en.login.accounts.student}` }).click();
  await expect(page).toHaveURL("/student");
  const [cookie] = await context.cookies();
  expect(cookie).toMatchObject({ httpOnly: true, sameSite: "Lax" });
  await page.getByRole("button", { name: en.nav.logout }).click();
  await expect(page).toHaveURL("/login");
  await page.goto("/student");
  await expect(page).toHaveURL("/login");
  // A copy of the old cookie no longer works.
  await context.addCookies([cookie!]);
  await page.goto("/student");
  await expect(page).toHaveURL("/login");
});

test("scripts run only with the code of that page view", async ({ page }) => {
  const problems: string[] = [];
  page.on("console", (message) => message.type() === "error" && problems.push(message.text()));
  const policy = async () => (await page.goto("/login"))!.headers()["content-security-policy"]!;
  const [first, second] = [await policy(), await policy()];
  expect(first).not.toBe(second);
  expect(first).not.toContain("unsafe");
  await page.evaluate(() => {
    const script = document.createElement("div");
    script.innerHTML = "<img src=x onerror=\"window.hacked = true\">";
    document.body.append(script);
  });
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => "hacked" in window)).toBe(false);
  expect(problems.filter((text) => /inline event handler/i.test(text)).length).toBeGreaterThan(0);
});

test("errors take the focus and are tied to their field", async ({ page }) => {
  await logIn(page, "not-an-email", "");
  const summary = page.getByRole("alert").filter({ hasText: en.form.errorTitle });
  await expect(summary).toBeFocused();
  await expect(page.getByLabel(en.login.email)).toHaveAccessibleDescription(en.login.errors.email);
  await expectAccessible(page);
  await logIn(page, "student@demo.test", "wrong");
  await expect(summary).toContainText(en.login.errors.INVALID);
});

test("public pages are accessible, fit a phone and carry security headers", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  for (const path of ["/", "/login", "/journey", "/docs"]) {
    const response = await page.goto(path);
    expect(response?.headers()["content-security-policy"]).toContain("frame-ancestors 'none'");
    expect(response?.headers()["x-content-type-options"]).toBe("nosniff");
    await expectAccessible(page);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  }
});

test("the skip link is the first stop and moves to the content", async ({ page }) => {
  await page.goto("/");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: en.skipToContent })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("#content")).toBeFocused();
});
