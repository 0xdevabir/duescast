import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { demoComponents } from "../src/lib/demo";
import { checkScreen, signUp } from "./helpers";

test("a treasurer goes from an empty account to an adopted plan", async ({ page, browser }) => {
  test.setTimeout(240_000);
  const problems: string[] = [];
  page.on("pageerror", (e) => problems.push(e.message));
  page.on("console", (m) => { if (m.type() === "error" && !m.text().includes("404")) problems.push(m.text()); });

  await signUp(page);
  await checkScreen(page, "no buildings yet");

  // The building. A bad amount is refused and nothing typed is lost.
  await page.goto("/app/new");
  await page.getByLabel("Association’s name").fill("Harbor Lofts");
  await page.getByLabel("State").selectOption("OH");
  await page.getByLabel("Number of units").fill("24");
  await page.getByLabel("First forecast year").fill("2027");
  await page.getByLabel("Reserve balance on the first day").fill("lots");
  await page.getByLabel("Yearly operating assessments").fill("151,200");
  await page.getByLabel("Yearly amount going to reserves").fill("14,400");
  await page.getByRole("main").getByRole("button").last().click();
  await expect(page.locator("#openingBalance-error")).toBeVisible();
  await expect(page.getByLabel("Association’s name")).toHaveValue("Harbor Lofts");
  await checkScreen(page, "new building with an error");
  await page.getByLabel("Reserve balance on the first day").fill("96,000");
  await page.getByRole("main").getByRole("button").last().click();
  await page.waitForURL(/\/app\/[\w-]{8,}/);
  const building = page.url().match(/.*\/app\/[^/]+/)![0];

  for (const sub of ["", "/components", "/scenarios", "/proposal", "/lending", "/history", "/settings"]) {
    await page.goto(building + sub);
    await checkScreen(page, `empty ${sub || "forecast"}`);
  }

  // The seven components of the reference example, typed in by hand.
  for (const c of demoComponents) {
    await page.goto(`${building}/components/new`);
    await page.getByLabel("Name").fill(c.name);
    await page.getByLabel("Category").selectOption(c.category);
    await page.getByLabel("Quantity").fill(String(c.quantityMilli / 1000));
    await page.getByLabel("Cost each").fill(String(c.unitCost / 100));
    await page.getByLabel("Useful life").fill(String(c.usefulLife));
    await page.getByLabel("Remaining life").fill(String(c.remainingLife));
    await page.getByLabel("Where the cost comes from").selectOption("quote");
    await page.getByRole("main").locator("button.btn-main").click();
    await page.waitForURL(/\/components$/);
  }
  await checkScreen(page, "components");

  // The forecast matches the reference to the dollar.
  await page.goto(building);
  await page.getByLabel("Into reserves in 2027").fill("14400");
  await expect(page.getByText("$575.00").first()).toBeVisible();
  await page.getByText("Never below an amount").click();
  await page.getByLabel("Lowest balance allowed").fill("25,000");
  await page.getByRole("button", { name: "Move the slider to this amount" }).click();
  await expect(page.getByLabel("Into reserves in 2027")).toHaveValue("36,977");
  await expect(page.getByText("$653.40").first()).toBeVisible();
  await page.getByRole("button", { name: "Save this amount" }).click();
  await expect(page.getByRole("button", { name: /^Save this/ })).toBeDisabled();
  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("No shortfall in 30 years");
  await checkScreen(page, "forecast");

  await page.goto(`${building}/scenarios/new?from=special`);
  await page.getByLabel("Into reserves in 2027").fill("30,000");
  await page.getByRole("button", { name: "Work out the smallest amount" }).click();
  await expect(page.getByLabel("Total")).toHaveValue("111,322");
  await checkScreen(page, "new scenario");
  const longName = "Lower dues now and one larger charge when the flat roof is replaced";
  await page.locator("[name=name]").fill(longName);
  await page.getByRole("button", { name: "Add scenario" }).click();
  await page.waitForURL(/\/scenarios$/);
  await expect(page.locator("figcaption").getByText(longName, { exact: true })).toBeVisible();
  await checkScreen(page, "scenarios");

  // The owner page works without an account until the board turns it off.
  await page.goto(`${building}/proposal`);
  await page.getByLabel("Title").fill("Paying for the roof");
  await page.getByLabel("Message").fill("Please read this before the annual meeting.");
  await page.getByRole("button", { name: "Save and preview" }).click();
  await page.waitForURL(/\/preview$/);
  await checkScreen(page, "preview");
  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await page.waitForURL(/\/proposal$/);
  const link = (await page.locator("a[href^='/p/']").first().getAttribute("href"))!;
  await checkScreen(page, "published");
  const owner = await (await browser.newContext()).newPage();
  const opened = await owner.goto(link);
  expect(opened!.status()).toBe(200);
  expect(opened!.headers()["x-robots-tag"]).toContain("noindex");
  expect(opened!.headers()["referrer-policy"]).toBe("no-referrer");
  await expect(owner.getByText("$653.40")).toBeVisible();
  await expect(owner.getByText("$145,068")).toBeVisible();
  await checkScreen(owner, "owner page");
  await page.getByText("Turn off this link").click();
  await page.getByLabel("Yes, turn it off").check();
  await page.getByRole("button", { name: "Turn off link" }).click();
  await expect(page.getByRole("heading", { name: "Turned off" })).toBeVisible();
  expect((await owner.goto(link))!.status()).toBe(404);

  // Adopt the plan, take the file, and look at the fixed copy.
  await page.goto(`${building}/history`);
  await page.getByRole("button", { name: "Record as adopted" }).click();
  await page.waitForURL(/\/history\/[\w-]{8,}$/);
  await checkScreen(page, "adopted plan");
  await page.goto(building);
  const [file] = await Promise.all([page.waitForEvent("download"), page.locator("a[href$='export.csv'], a[href*='export.csv']").first().click()]);
  const csv = readFileSync((await file.path())!, "utf8");
  expect(csv).toContain("2056");
  expect(csv).toContain("25007.69");

  // A year later: one project is finished and the forecast moves on.
  await page.goto(`${building}/history`);
  const record = page.locator("form", { has: page.getByRole("button", { name: "Record project" }) });
  await record.locator("[name=componentId]").selectOption({ label: "Entry doors and intercom" });
  await record.locator("[name=actualCost]").fill("19,420.50");
  await record.getByRole("button", { name: "Record project" }).click();
  await expect(record.getByRole("status")).toContainText("next due in 2042");
  await page.goto(`${building}/history/next-year`);
  await page.locator("[name=openingBalance]").fill("101,250");
  await page.locator("[name=reserveContribution]").fill("36,977");
  await checkScreen(page, "next year");
  await page.getByRole("button", { name: "Start 2028" }).click();
  await page.waitForURL(building);
  await expect(page.getByLabel("Into reserves in 2028")).toBeVisible();

  // Someone else with an account sees nothing.
  const other = await (await browser.newContext()).newPage();
  await signUp(other);
  for (const sub of ["", "/components", "/history", "/settings", "/export.csv"]) expect((await other.request.get(building + sub)).status(), sub).toBe(404);

  expect(problems).toEqual([]);
});
