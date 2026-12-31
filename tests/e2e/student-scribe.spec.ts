import AxeBuilder from "@axe-core/playwright";
import { type Page, expect, test } from "@playwright/test";
import { SEED } from "../../src/db/seed";
import { en } from "../../src/i18n/en";

/** Changes the demo data, so run `npm run db:reset` before each run. */
test.describe.configure({ mode: "serial" });
test.use({ viewport: { width: 360, height: 740 } });

async function logInAs(page: Page, account: keyof typeof en.login.accounts) {
  await page.goto("/login");
  await page.getByRole("button", { name: `${en.login.demoButton} ${en.login.accounts[account]}` }).click();
  await expect(page).not.toHaveURL(/login/);
}

/** No accessibility faults, one main heading and nothing wider than the phone. */
async function expectGoodPage(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map(({ id, nodes }) => ({ id, targets: nodes.map((node) => node.target) }))).toEqual([]);
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
}

/** Presses Tab until the wanted control has the focus, as a keyboard user would. */
async function tabTo(page: Page, name: string) {
  for (let i = 0; i < 80; i++) {
    const found = await page.evaluate((wanted) => {
      const active = document.activeElement as HTMLInputElement | null;
      const label = active?.labels?.[0]?.textContent ?? active?.textContent ?? "";
      return label.replace(/\s+/g, " ").trim() === wanted;
    }, name);
    if (found) return;
    await page.keyboard.press("Tab");
  }
  throw new Error(`Could not reach "${name}" with the keyboard`);
}

test("a student adds three papers with the keyboard only", async ({ page }) => {
  await logInAs(page, "student");
  await expectGoodPage(page);
  for (const [subject, day] of [["Physics", "01"], ["Chemistry", "02"], ["Biology", "03"]] as const) {
    await tabTo(page, en.papers.add);
    await page.keyboard.press("Enter");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(en.papers.add);
    await tabTo(page, en.papers.subject);
    await page.keyboard.type(subject);
    await tabTo(page, en.papers.date);
    await page.keyboard.type(`03${day}2027`);
    await tabTo(page, en.papers.start);
    await page.keyboard.type("1000AM");
    await tabTo(page, en.papers.end);
    await page.keyboard.type("0100PM");
    await expect(page.getByLabel(en.papers.extra)).toHaveValue("45"); // 15 minutes for each of 3 hours.
    await tabTo(page, en.papers.centre);
    await page.keyboard.type("Shapla");
    await tabTo(page, en.papers.room);
    await page.keyboard.type("101");
    await page.keyboard.press("Enter");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(subject);
    await expect(page.getByRole("status").first()).toHaveText(en.done.paperAdded);
    await tabTo(page, en.papers.back);
    await page.keyboard.press("Enter");
    await expect(page.getByRole("heading", { level: 2, name: subject })).toBeVisible();
  }
});

test("a wrong paper form names every problem and keeps what was typed", async ({ page }) => {
  await logInAs(page, "student");
  await page.goto("/student/papers/new");
  await expectGoodPage(page);
  await page.getByLabel(en.papers.subject).fill("History");
  await page.getByLabel(en.papers.start).fill("12:00");
  await page.getByLabel(en.papers.end).fill("10:00");
  await page.getByLabel(en.papers.centre).selectOption({ index: 1 });
  await page.getByLabel(en.papers.extra).fill("200");
  await page.getByRole("button", { name: en.papers.add }).click();
  const summary = page.getByRole("alert").filter({ hasText: en.form.errorTitle });
  await expect(summary).toBeFocused();
  await expect(summary.getByRole("listitem")).toHaveText([
    en.papers.errors.date, en.papers.errors.endBeforeStart, en.papers.errors.room, en.papers.errors.extraMinutes,
  ]);
  await expect(page.getByLabel(en.papers.subject)).toHaveValue("History");
  await expect(page.getByLabel(en.papers.start)).toHaveValue("12:00");
  await expect(page.getByLabel(en.papers.centre)).not.toHaveValue("");
  await expect(page.getByLabel(en.papers.extra)).toHaveValue("200");
  await expectGoodPage(page);
  await summary.getByRole("link", { name: en.papers.errors.room }).click();
  await expect(page.getByLabel(en.papers.room)).toBeFocused();
});

test("a student is warned while nominating, and can continue (T13)", async ({ page }) => {
  await logInAs(page, "student");
  await page.goto(`/student/papers/${SEED.paperNoScribe}`);
  await expect(page.getByText(en.status.NO_SCRIBE, { exact: true })).toBeVisible();
  const main = page.getByLabel(en.kinds.MAIN);
  await main.selectOption(SEED.seniorScribe);
  await expect(page.getByText("this scribe is in Class 9")).toBeVisible();
  await main.selectOption(SEED.scribeMain);
  await expect(page.getByText(en.flags.clash)).toBeVisible();
  await expect(page.getByText(en.flags.canContinue)).toBeVisible();
  expect(await page.content()).not.toContain("Science class");
  await expectGoodPage(page);

  await page.getByLabel(en.kinds.STANDBY).selectOption(SEED.scribeMain);
  await page.getByRole("button", { name: en.nominations.submit }).click();
  await expect(page.getByRole("alert").filter({ hasText: en.form.errorTitle })).toBeFocused();
  await expect(main).toHaveValue(SEED.scribeMain);
  await page.getByLabel(en.kinds.STANDBY).selectOption(SEED.scribeStandby);
  await page.getByRole("button", { name: en.nominations.submit }).dblclick();
  await expect(page.getByText(en.done.nominated).first()).toBeVisible();
  await expect(page.getByRole("heading", { level: 3 })).toHaveText(["Rafi Demo", "Mitu Demo"]);
  await expectGoodPage(page);
});

test("both scribes see their invitations, the 12:15 class is flagged, and they accept", async ({ page }) => {
  for (const [account, warned] of [["scribeMain", true], ["scribeStandby", false]] as const) {
    await logInAs(page, account);
    const invitation = page.getByRole("article", { name: "Mathematics" });
    await expect(invitation).toContainText("9:30 am to 12:30 pm");
    await expect(invitation.getByText("your busy time Science class")).toHaveCount(warned ? 1 : 0);
    await expectGoodPage(page);
    await invitation.getByRole("button", { name: "Accept Mathematics" }).click();
    await expect(page.getByText(en.done.accepted).first()).toBeVisible();
    await expect(invitation).toContainText(en.nominations.responses.ACCEPTED);
    await page.getByRole("button", { name: en.nav.logout }).click();
  }
  await logInAs(page, "student");
  await page.goto(`/student/papers/${SEED.paperNoScribe}`);
  await expect(page.getByText(en.status.AT_RISK, { exact: true })).toBeVisible();
});

test("a scribe adds and removes a busy time, and can cancel first", async ({ page }) => {
  await logInAs(page, "scribeStandby");
  await page.getByRole("button", { name: en.scribe.busyAdd }).click();
  await expect(page.getByRole("alert").filter({ hasText: en.form.errorTitle })).toBeFocused();
  await expectGoodPage(page);
  await page.getByLabel(en.scribe.busyLabel).fill("Art class");
  await page.getByLabel(en.scribe.busyDate).fill("2027-03-05");
  await page.getByLabel(en.scribe.busyStart).fill("09:00");
  await page.getByLabel(en.scribe.busyEnd).fill("10:00");
  await page.getByRole("button", { name: en.scribe.busyAdd }).click();
  await expect(page.getByRole("heading", { name: "Art class" })).toBeVisible();
  await expect(page.getByLabel(en.scribe.busyLabel)).toHaveValue("");

  const remove = page.getByRole("button", { name: "Remove Art class" });
  await remove.click();
  const question = page.getByRole("group", { name: "Remove Art class?" });
  await expect(question).toBeFocused();
  await expectGoodPage(page);
  await question.getByRole("button", { name: en.form.cancel }).click();
  await expect(remove).toBeFocused();
  await remove.click();
  await page.getByRole("button", { name: en.scribe.busyRemoveConfirm }).click();
  await expect(page.getByRole("heading", { name: "Art class" })).toHaveCount(0);
});

test("a student edits and deletes a paper", async ({ page }) => {
  await logInAs(page, "student");
  await page.goto(`/student/papers/${SEED.paperReady}`);
  await expect(page.getByText(en.status.READY, { exact: true })).toBeVisible();
  await page.getByRole("link", { name: en.papers.edit }).click();
  await expect(page.getByLabel(en.papers.start)).toHaveValue("10:00");
  await expectGoodPage(page);
  await page.getByLabel(en.papers.start).fill("11:00");
  await expect(page.getByLabel(en.papers.extra)).toHaveValue("15");
  await page.getByRole("button", { name: en.papers.save }).click();
  await expect(page.getByText(en.done.paperRestarted).first()).toBeVisible();
  await expect(page.getByText(en.status.AT_RISK, { exact: true })).toBeVisible();
  await page.getByRole("button", { name: en.papers.deleteButton }).click();
  await page.getByRole("button", { name: en.papers.deleteConfirm }).click();
  await expect(page).toHaveURL(/\/student\?/);
  await expect(page.getByRole("heading", { name: "Bangla First Paper" })).toHaveCount(0);
});

test("notifications can be read, and the count in the header follows", async ({ page }) => {
  await logInAs(page, "student");
  const header = page.getByRole("link", { name: /^Notifications/ });
  const unread = async () => Number(/(\d+) unread/.exec((await header.locator(".sr-only").textContent()) ?? "")?.[1] ?? 0);
  const before = await unread();
  expect(before).toBeGreaterThan(1);
  await header.click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(en.notifications.title);
  await expectGoodPage(page);
  await page.getByRole("button", { name: en.notifications.markRead }).first().click();
  await expect(header).toHaveAccessibleName(`Notifications ${before - 1} unread`);
  await page.getByRole("button", { name: en.notifications.markAllRead }).click();
  await expect(header).toHaveAccessibleName("Notifications");
  await expectGoodPage(page);
});

test("addresses of other people's papers and wrong ids are not found (T10)", async ({ page }) => {
  await logInAs(page, "student");
  for (const id of [SEED.otherPaperToday, "not-an-id"]) {
    for (const path of [`/student/papers/${id}`, `/student/papers/${id}/edit`]) {
      expect((await page.goto(path))?.status()).toBe(404);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(en.notFound.title);
    }
  }
  await page.goto("/login");
  await page.getByRole("button", { name: `${en.login.demoButton} ${en.login.accounts.officer}` }).click();
  await expect(page).toHaveURL("/officer");
  expect((await page.goto("/student/papers/new"))?.status()).toBe(404);
  expect((await page.goto("/notifications"))?.status()).toBe(200);
  await expect(page.getByText(en.notifications.emptyTitle)).toBeVisible();
});
