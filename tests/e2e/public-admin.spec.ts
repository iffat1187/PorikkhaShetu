import AxeBuilder from "@axe-core/playwright";
import { type Page, expect, test } from "@playwright/test";
import { DEMO_ACCOUNTS } from "../../src/db/demo-accounts";
import { en } from "../../src/i18n/en";
import pkg from "../../package.json";

test.use({ viewport: { width: 360, height: 740 } });

async function expectGoodPage(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map(({ id, nodes }) => ({ id, targets: nodes.map((node) => node.target) }))).toEqual([]);
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
}

test("the calculator gives the four documented answers (T8)", async ({ page }) => {
  await page.goto("/journey");
  const words = en.journey;
  const result = page.getByRole("region", { name: /^(Safe|Tight|Risky|Not possible)$/ });
  const cases = [
    ["12:00", "2027-01-16", "10:00", "Tight", "1 hour to spare", "21 hours"],
    ["16:30", "2027-01-16", "10:00", "Risky", "3.5 hours short", "16.5 hours"],
    ["12:00", "2027-01-15", "11:00", "Not possible", "22 hours short", "none"],
    ["12:00", "2027-01-16", "14:00", "Safe", "5 hours to spare", "25 hours"],
  ] as const;
  for (const [end, startDate, start, label, spare, available] of cases) {
    await page.getByLabel(words.fields.endTime).fill(end);
    await page.getByLabel(words.fields.startDate).fill(startDate);
    await page.getByLabel(words.fields.startTime).fill(start);
    await page.getByRole("button", { name: words.submit }).click();
    await expect(page.getByRole("heading", { name: label, exact: true })).toBeFocused();
    await expect(result).toContainText(spare);
    await expect(result).toContainText(available);
    await expectGoodPage(page);
  }
});

test("the calculator works with the keyboard and names every problem", async ({ page }) => {
  await page.goto("/journey");
  await page.getByLabel(en.journey.fields.travel, { exact: true }).fill("ten");
  await page.getByLabel(en.journey.fields.endDate).fill("");
  await page.getByLabel(en.journey.fields.travel, { exact: true }).press("Enter");
  const summary = page.getByRole("alert").filter({ hasText: en.form.errorTitle });
  await expect(summary).toBeFocused();
  await expect(summary.getByRole("listitem")).toHaveText([en.journey.errors.endDate, en.journey.errors.travel]);
  await expect(page.getByLabel(en.journey.fields.travel, { exact: true })).toHaveValue("ten");
  await expectGoodPage(page);
});

test("the documentation lists every login and the versions that are running", async ({ page }) => {
  await page.goto("/docs");
  for (const { email, password } of DEMO_ACCOUNTS) {
    await expect(page.getByText(email)).toBeVisible();
    await expect(page.getByText(password).first()).toBeVisible();
  }
  await expect(page.getByRole("region", { name: en.docs.libraries.title })).toContainText(`next ${pkg.dependencies.next}`);
  await expect(page.getByRole("region", { name: en.docs.ai.title })).toContainText("Claude");
  expect(await page.locator("main").innerText()).not.toContain("undefined");
  for (const link of await page.getByRole("navigation", { name: en.docs.contents }).getByRole("link").all()) {
    await expect(page.locator((await link.getAttribute("href"))!)).toHaveCount(1);
  }
  await expectGoodPage(page);
});

test("the admin changes the limit and a centre, then resets the demo", async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("button", { name: `${en.login.demoButton} ${en.login.accounts.admin}` }).click();
  await expect(page).toHaveURL("/admin");
  const words = en.admin;
  await expect(page.getByText("tara", { exact: false }).first()).toBeVisible();
  await page.getByLabel(words.limit).fill("99");
  await page.getByRole("button", { name: words.saveLimit }).click();
  await expect(page.getByRole("alert").filter({ hasText: en.form.errorTitle })).toBeFocused();
  await expectGoodPage(page);
  await page.getByLabel(words.limit).fill("9");
  await page.getByRole("button", { name: words.saveLimit }).click();
  await expect(page.getByText(en.done.settingSaved).first()).toBeVisible();

  const shapla = page.getByRole("article", { name: "Shapla Demo Centre" });
  await shapla.getByText(words.editCentre, { exact: false }).first().click();
  await shapla.getByLabel(words.points).fill("Canteen");
  await shapla.getByRole("button", { name: words.saveCentre }).click();
  await expect(shapla.getByRole("alert")).toContainText("Main gate is part of a plan");
  await expectGoodPage(page);

  await page.getByLabel(words.centreName).last().fill("Padma Demo Centre");
  await page.getByLabel(words.city).last().fill("Dhaka");
  await page.getByLabel(words.points).last().fill("Gate 1\nGate 2");
  await page.getByRole("button", { name: words.addCentre }).click();
  await expect(page.getByRole("heading", { name: "Padma Demo Centre" })).toBeVisible();

  await page.getByRole("button", { name: words.reset, exact: true }).click();
  await expect(page.getByRole("group", { name: words.resetQuestion })).toBeFocused();
  await expectGoodPage(page);
  await page.getByRole("button", { name: words.resetConfirm }).click();
  await expect(page.getByText(en.done.demoReset).first()).toBeVisible();
  await expect(page.getByRole("heading", { name: "Padma Demo Centre" })).toHaveCount(0);
  await expect(page.getByLabel(words.limit)).toHaveValue("8");
});

test("the nightly reset refuses visitors", async ({ request }) => {
  expect((await request.get("/api/cron/reset")).status()).toBe(401);
});
