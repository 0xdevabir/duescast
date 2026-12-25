import { expect, test } from "@playwright/test";
import { checkScreen } from "./helpers";

test("landing page shows what a change in dues does", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("status")).toContainText("2033");
  await page.getByText("The board’s proposal").click();
  await expect(page.getByRole("status")).toContainText("no year ends short");
  await checkScreen(page, "landing");
});

test("the demo works without an account and saves nothing", async ({ page }) => {
  await page.goto("/demo");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("No shortfall in 30 years");
  await page.getByLabel("Into reserves in 2027").fill("14,400");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("2033");
  await expect(page.getByRole("button", { name: /^Save/ })).toHaveCount(0);
  await expect(page.getByText("Lines that reach the bottom edge go lower.")).toBeVisible();
  await checkScreen(page, "demo");
  await page.goto("/demo/proposal");
  await expect(page.getByText("If we vote no")).toBeVisible();
  await checkScreen(page, "demo proposal");
});

test("the slider works from the keyboard", async ({ page }) => {
  await page.goto("/demo");
  const slider = page.getByRole("slider", { name: "Reserve contribution" });
  await slider.focus();
  const before = await slider.inputValue();
  await page.keyboard.press("ArrowLeft");
  expect(Number(await slider.inputValue())).toBeLessThan(Number(before));
  await expect(slider).toHaveAttribute("aria-valuetext", /\$/);
});

test("the lending check gives the reference results", async ({ page }) => {
  await page.goto("/check");
  await page.getByLabel("Regular assessments for the year").fill("240,000");
  await page.getByLabel("the amount going to reserves").fill("24,000");
  await page.getByLabel("Number of units").fill("24");
  await page.getByLabel("Date of the loan application").fill("2027-01-04");
  await expect(page.getByText("$14,117.65")).toBeVisible();
  await expect(page.getByText("$12,000.00")).toBeVisible();
  await checkScreen(page, "check");
  await page.getByLabel("the amount going to reserves").fill("36,000");
  await expect(page.getByRole("heading", { name: /reaches the/ })).toBeVisible();
});

test("other public pages load, and pages carry the security headers", async ({ page, request }) => {
  for (const path of ["/how-it-works", "/login", "/signup"]) {
    await page.goto(path);
    await checkScreen(page, path);
  }
  const res = await request.get("/");
  expect(res.headers()["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(res.headers()["x-content-type-options"]).toBe("nosniff");
  expect(res.headers()["x-powered-by"]).toBeUndefined();
  expect((await request.get("/p/not-a-real-link")).status()).toBe(404);
  expect((await request.get("/nothing-here")).status()).toBe(404);
});

test("private pages ask for a login", async ({ request }) => {
  for (const path of ["/app", "/app/some-id", "/app/some-id/export.csv"]) {
    const res = await request.get(path, { maxRedirects: 0 });
    expect([303, 307]).toContain(res.status());
    expect(res.headers().location).toContain("/login");
  }
});
