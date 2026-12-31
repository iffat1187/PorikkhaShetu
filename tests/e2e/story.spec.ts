import AxeBuilder from "@axe-core/playwright";
import { type Browser, type Page, expect, test } from "@playwright/test";
import { SEED } from "../../src/db/seed";
import { dhakaDate } from "../../src/domain/time";
import { en } from "../../src/i18n/en";

/** The demo story. It changes the demo data, so run `npm run db:reset` before each run. */
test.describe.configure({ mode: "serial" });

const TODAY = dhakaDate(new Date());

async function open(browser: Browser, account: keyof typeof en.login.accounts): Promise<Page> {
  const page = await (await browser.newContext({ viewport: { width: 360, height: 740 } })).newPage();
  await page.goto("/login");
  await page.getByRole("button", { name: `${en.login.demoButton} ${en.login.accounts[account]}`, exact: true }).click();
  await expect(page).not.toHaveURL(/login/);
  return page;
}

async function expectGoodPage(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map(({ id, nodes }) => ({ id, targets: nodes.map((node) => node.target) }))).toEqual([]);
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
}

async function answer(page: Page, startTime: string) {
  await page.getByLabel(en.check.fields.date).fill(TODAY);
  await page.getByLabel(en.check.fields.startTime).fill(startTime);
  await page.getByLabel(en.check.fields.centre).selectOption(SEED.centreShapla);
  await page.getByLabel(en.check.fields.room).fill("204");
  await page.getByLabel(en.check.fields.meetingPoint).selectOption("main-gate");
  await page.getByRole("button", { name: en.check.send }).click();
}

test("the exam-morning story: absence, standby, mismatch, confirmed, arrived (T16)", async ({ browser }) => {
  test.setTimeout(90_000);
  const student = await open(browser, "student");
  const rafi = await open(browser, "scribeMain");
  const mitu = await open(browser, "scribeStandby");
  const coordinator = await open(browser, "coordinator");
  const paper = `/student/papers/${SEED.paperReady}`;
  const status = (word: string) => expect(student.getByText(word, { exact: true })).toBeVisible();

  await student.goto(paper);
  await status(en.status.READY);

  // The main scribe cannot come.
  await rafi.getByRole("button", { name: `${en.scribe.absence} Bangla First Paper` }).click();
  await expectGoodPage(rafi);
  await rafi.getByRole("button", { name: en.scribe.absenceConfirm }).click();
  await expect(rafi.getByText(en.done.absenceReported).first()).toBeVisible();

  await coordinator.reload();
  await expect(coordinator.getByRole("article", { name: "Tara Demo" })).toContainText(en.status.NO_SCRIBE);

  // The student asks the approved standby.
  await student.reload();
  await status(en.status.NO_SCRIBE);
  await expectGoodPage(student);
  await student.getByRole("button", { name: "Ask Mitu Demo to take over" }).click();
  await expect(student.getByText(en.done.tookOver).first()).toBeVisible();
  await status(en.status.AT_RISK);

  // They answer apart. The student cannot find the scribe's answers anywhere in the page.
  await mitu.reload();
  await mitu.getByRole("link", { name: `${en.check.open.OPEN} Bangla First Paper` }).click();
  await expectGoodPage(mitu);
  await answer(mitu, "14:00");
  await expect(mitu.getByRole("heading", { name: en.check.waitingTitle })).toBeVisible();
  await expectGoodPage(mitu);
  await student.getByRole("link", { name: `${en.check.open.OPEN} Mitu Demo` }).click();
  await expect(student.getByText("Mitu Demo has already sent their answers.")).toBeVisible();
  expect(await (await student.request.get(student.url())).text()).not.toContain("14:00");
  await answer(student, "10:00");

  // Only the start time is named and reopened, for both of them.
  await expect(student.getByRole("heading", { name: en.check.differTitle })).toBeVisible();
  await mitu.reload();
  for (const page of [student, mitu]) {
    await expect(page.getByText("Start time differs. Please check it and answer again.")).toBeVisible();
    await expect(page.getByLabel(en.check.fields.startTime)).toBeVisible();
    await expect(page.getByLabel(en.check.fields.room)).toHaveCount(0);
    await expectGoodPage(page);
  }
  expect(await (await student.request.get(student.url())).text()).not.toMatch(/14:00|2:00 pm/);
  for (const page of [student, mitu]) {
    await page.getByLabel(en.check.fields.startTime).fill("10:00");
    await page.getByRole("button", { name: en.check.send }).click();
    await expect(page).toHaveURL(/done=answers/);
  }

  // Both confirm.
  await expect(mitu.getByRole("heading", { name: en.check.matchedTitle })).toBeVisible();
  await expectGoodPage(mitu);
  await mitu.getByRole("button", { name: en.check.confirm }).click();
  await expect(mitu.getByText(en.done.confirmedOne).first()).toBeVisible();
  await student.reload();
  await student.getByRole("button", { name: en.check.confirm }).click();
  await expect(student.getByRole("heading", { name: en.check.confirmedTitle })).toBeVisible();
  await expectGoodPage(student);
  await student.goto(paper);
  await status(en.status.READY);
  await expect(student.getByText(en.status.noBackup)).toBeVisible();

  // The coordinator records the arrival, and the student sees it.
  await coordinator.reload();
  const entry = coordinator.getByRole("article", { name: "Tara Demo" });
  await expect(entry).toContainText("Mitu Demo, standby who took over");
  await expectGoodPage(coordinator);
  await entry.getByLabel(en.coordinator.time).fill("");
  await entry.getByRole("button", { name: /Save arrival/ }).click();
  await expect(coordinator.getByRole("alert").filter({ hasText: en.form.errorTitle })).toBeFocused();
  await entry.getByLabel(en.coordinator.time).fill("09:25");
  await entry.getByLabel(en.coordinator.idChecked).check();
  await entry.getByRole("button", { name: /Save arrival/ }).click();
  await expect(coordinator.getByText(en.done.arrivalSaved).first()).toBeVisible();
  await student.reload();
  await expect(student.getByText("Arrived at 9:25 am, identity checked")).toBeVisible();
  await expectGoodPage(student);
});

test("a wrong check form names every problem and keeps what was typed", async ({ browser }) => {
  const student = await open(browser, "student");
  await student.goto(`/check/${SEED.checkAtRiskMain}`);
  await student.getByLabel(en.check.fields.room).fill("7B");
  await student.getByLabel(en.check.fields.centre).selectOption(SEED.centreDoyel);
  await student.getByRole("button", { name: en.check.send }).click();
  const summary = student.getByRole("alert").filter({ hasText: en.form.errorTitle });
  await expect(summary).toBeFocused();
  await expect(summary.getByRole("listitem")).toHaveText([en.check.errors.date, en.check.errors.startTime, en.check.errors.meetingPoint]);
  await expect(student.getByLabel(en.check.fields.room)).toHaveValue("7B");
  await expect(student.getByLabel(en.check.fields.meetingPoint).getByRole("option", { name: "Help desk" })).toBeAttached();
  await expectGoodPage(student);
});

test("the officer must give a reason, and the student sees it (T14)", async ({ browser }) => {
  const officer = await open(browser, "officer");
  await expectGoodPage(officer);
  const card = officer.getByRole("article", { name: "English First Paper" });
  await card.getByRole("button", { name: /^Reject/ }).click();
  await expect(officer.getByRole("alert").filter({ hasText: en.form.errorTitle })).toBeFocused();
  await expect(card.getByLabel(en.officer.reason)).toHaveAccessibleDescription(/Write a reason/);
  await expectGoodPage(officer);
  await card.getByLabel(en.officer.reason).fill("Class and school checked.");
  await card.getByRole("button", { name: /^Approve/ }).click();
  await expect(officer.getByText(en.done.approved).first()).toBeVisible();
  await expect(officer.getByText(en.officer.emptyTitle)).toBeVisible();
  const student = await open(browser, "student");
  await student.goto(`/student/papers/${SEED.paperAtRisk}`);
  await expect(student.getByText("Class and school checked.").first()).toBeVisible();
});

test("checks and rosters stay closed to other people (T10, T15)", async ({ browser }) => {
  const officer = await open(browser, "officer");
  for (const path of [`/check/${SEED.checkReadyMain}`, "/check/not-an-id", "/coordinator"]) {
    expect((await officer.goto(path))?.status()).toBe(404);
  }
  const coordinator = await open(browser, "coordinator");
  await coordinator.getByLabel(en.coordinator.date).fill("2030-01-01");
  await coordinator.getByRole("button", { name: en.coordinator.show, exact: true }).click();
  await expect(coordinator.getByText(en.coordinator.emptyTitle)).toBeVisible();
  await expectGoodPage(coordinator);
});
