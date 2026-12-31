import AxeBuilder from "@axe-core/playwright";
import { type Browser, type Page, expect, test } from "@playwright/test";
import { SEED } from "../../src/db/seed";
import { bn } from "../../src/i18n/bn";
import { en } from "../../src/i18n/en";

/** The extras. They start from fresh demo data and leave fresh demo data behind. */
test.describe.configure({ mode: "serial" });
test.beforeAll(({ browser }) => resetDemo(browser));
test.afterAll(({ browser }) => resetDemo(browser));

const paper = `/student/papers/${SEED.paperReady}`;
const SHOTS = process.env.SHOTS;

async function open(browser: Browser, account?: keyof typeof en.login.accounts): Promise<Page> {
  const page = await (await browser.newContext({ viewport: { width: 360, height: 740 } })).newPage();
  if (!account) return page;
  await page.goto("/login");
  await page.getByRole("button", { name: `${en.login.demoButton} ${en.login.accounts[account]}`, exact: true }).click();
  await expect(page).not.toHaveURL(/login/);
  return page;
}

async function resetDemo(browser: Browser) {
  const page = await open(browser, "admin");
  await page.getByRole("button", { name: en.admin.reset, exact: true }).click();
  await page.getByRole("button", { name: en.admin.resetConfirm }).click();
  await expect(page.getByText(en.done.demoReset).first()).toBeVisible();
}

async function expectGoodPage(page: Page, name: string) {
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true });
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map(({ id, nodes }) => ({ id, targets: nodes.map((node) => node.target) }))).toEqual([]);
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
}

test("the calculator adds up a budget and gives backup options (A1, A11)", async ({ browser }) => {
  const page = await open(browser);
  await page.goto("/journey");
  const { fields, moneyFields } = en.journey;
  for (const [label, value] of [[fields.travel, "60"], [moneyFields.fees, "1000"], [moneyFields.travelCost, "3000"], [moneyFields.budget, "2500"]] as const) {
    await page.getByLabel(label, { exact: true }).fill(value);
  }
  await page.getByRole("button", { name: en.journey.submit }).click();
  await expect(page.getByText("It costs 4000 taka in all. That is 1500 taka more than your budget.")).toBeVisible();
  await expect(page.getByRole("heading", { name: en.journey.backup })).toBeVisible();
  await expectGoodPage(page, "journey");
});

test("student and supervisor agree on the room with pictures and numbers (A2)", async ({ browser }) => {
  const student = await open(browser, "student");
  const supervisor = await open(browser, "coordinator");
  const answer = async (page: Page, values: Partial<Record<keyof typeof en.room.fields, string>>) => {
    await page.goto(`/room/${SEED.paperReady}`);
    for (const [field, value] of Object.entries(values)) {
      await page.getByLabel(en.room.fields[field as keyof typeof en.room.fields], { exact: true }).fill(value);
    }
    await page.getByRole("button", { name: en.room.send }).click();
  };
  await student.goto(paper);
  await student.getByRole("link", { name: en.paperTools.room }).click();
  await expect(student.getByRole("heading", { level: 1 })).toHaveText(en.room.title);
  await expectGoodPage(student, "room-form");
  await answer(student, { room: "204", startTime: "10:00", extraMinutes: "30" });
  await expect(student.getByRole("heading", { name: en.room.waiting })).toBeVisible();
  await expectGoodPage(student, "room-waiting");
  await answer(supervisor, { room: "204", startTime: "10:00", extraMinutes: "15" });
  await expect(supervisor.getByRole("heading", { name: en.room.different })).toBeVisible();
  await expect(supervisor.getByLabel(en.room.fields.room, { exact: true })).toHaveCount(0);
  await expectGoodPage(supervisor, "room-different");
  await answer(student, { extraMinutes: "30" });
  await answer(supervisor, { extraMinutes: "30" });
  await expect(supervisor.getByRole("heading", { name: en.room.agreed })).toBeVisible();
  await expectGoodPage(supervisor, "room-agreed");
});

test("the student's history, saved agreement, print page and arrival message (A5, A6, A10, A12)", async ({ browser }) => {
  const page = await open(browser, "student");
  await page.goto(paper);
  await page.getByRole("button", { name: en.paperTools.arrive }).click();
  await expect(page.getByLabel(en.paperTools.contact)).toHaveAttribute("aria-invalid", "true");
  await page.getByLabel(en.paperTools.contact).fill("My mother");
  await page.getByRole("button", { name: en.paperTools.arrive }).click();
  await expect(page.getByText(/^Tara Demo reached Shapla Demo Centre at/)).toBeVisible();
  await expectGoodPage(page, "paper");
  await page.goto(`/check/${SEED.checkReadyMain}`);
  await expect(page.getByRole("heading", { name: en.check.agreement })).toBeVisible();
  await expectGoodPage(page, "agreement");
  await page.goto(`/papers/${SEED.paperReady}/history`);
  await expect(page.getByText(en.history.events.studentArrived)).toBeVisible();
  await expectGoodPage(page, "history");
  await page.goto(`${paper}/print`);
  await expectGoodPage(page, "print");
  await page.emulateMedia({ media: "print" });
  await expect(page.getByRole("button", { name: en.print.button })).toBeHidden();
  await expect(page.getByRole("navigation")).toBeHidden();
  if (SHOTS) await page.pdf({ path: `${SHOTS}/print.pdf`, format: "A4" });
});

test("both scribes drop out and an officer takes the case (A4, A8, A9, A13)", async ({ browser }) => {
  for (const account of ["scribeMain", "scribeStandby"] as const) {
    const page = await open(browser, account);
    const card = page.locator("li, article, section").filter({ hasText: "Bangla First Paper" }).last();
    await card.getByText(en.scribe.absence, { exact: false }).first().click();
    await page.getByRole("button", { name: en.scribe.absenceConfirm }).first().click();
    await expect(page.getByText(en.done.absenceReported).first()).toBeVisible();
  }
  const officer = await open(browser, "officer");
  await expect(officer.getByRole("heading", { name: en.officer.casesTitle })).toBeVisible();
  await expect(officer.getByRole("heading", { name: en.officer.notReadyTitle })).toBeVisible();
  await expect(officer.getByText(/^Mitu Demo, Class 7, Chattogram/).first()).toBeVisible();
  await expectGoodPage(officer, "officer");
  await officer.getByLabel(en.officer.caseDate).fill("2020-01-01");
  await officer.getByLabel(en.officer.caseTime).fill("10:00");
  await officer.getByRole("button", { name: en.officer.caseTake }).click();
  await expect(officer.getByText(en.officer.caseBadTime).first()).toBeVisible();
  await officer.getByLabel(en.officer.caseDate).fill("2030-01-01");
  await officer.getByRole("button", { name: en.officer.caseTake }).click();
  await expect(officer.getByText(en.done.caseTaken).first()).toBeVisible();
  await officer.getByRole("link", { name: en.officer.impact }).click();
  await expect(officer.getByRole("heading", { level: 1 })).toHaveText(en.impact.title);
  await expectGoodPage(officer, "impact");
  const student = await open(browser, "student");
  await student.goto(paper);
  await expect(student.getByText(/^Officer Demo is handling this/)).toBeVisible();
});

test("every page works in Bangla, and the choice stays (A3)", async ({ browser }) => {
  const page = await open(browser);
  await page.goto("/");
  await page.getByRole("button", { name: en.nav.language }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "bn");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(bn.home.title);
  const visit = async (paths: string[]) => {
    for (const path of paths) {
      await page.goto(path);
      await expectGoodPage(page, `bn${path.replace(/\W+/g, "-").replace(/0{4,}|4000-8000-/g, "")}`);
    }
  };
  const as = async (account: keyof typeof en.login.accounts, paths: string[]) => {
    await page.goto("/login");
    await page.getByRole("button", { name: `${bn.login.demoButton} ${bn.login.accounts[account]}`, exact: true }).click();
    await expect(page).not.toHaveURL(/login/);
    await visit(paths);
    await page.getByRole("button", { name: bn.nav.logout }).click();
    await expect(page).toHaveURL("/login");
  };
  await visit(["/", "/login", "/journey", "/docs"]);
  await as("student", ["/student", paper, `${paper}/print`, "/student/papers/new", `/papers/${SEED.paperReady}/history`, "/notifications", `/check/${SEED.checkAtRiskMain}`, `/room/${SEED.paperReady}`]);
  await as("scribeMain", ["/scribe"]);
  await as("officer", ["/officer", "/impact"]);
  await as("coordinator", ["/coordinator"]);
  await as("admin", ["/admin"]);
  await page.getByRole("button", { name: bn.nav.language }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
});
