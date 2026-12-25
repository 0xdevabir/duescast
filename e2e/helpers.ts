import AxeBuilder from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";

/** Lists the words in a chart that a line runs through, that sit on other words, or that are cut off at the edge. */
const labelProblems = () => {
  const out = new Set<string>();
  for (const svg of document.querySelectorAll<SVGSVGElement>("svg[font-size]")) {
    if (!svg.getClientRects().length) continue;
    const words = [...svg.querySelectorAll("text")].map((t) => {
      const b = t.getBBox();
      return { text: t.textContent, left: b.x, right: b.x + b.width, top: b.y + b.height * 0.22, bottom: b.y + b.height * 0.8 };
    });
    if (getComputedStyle(svg).overflow !== "visible") {
      for (const w of words) if (w.left < -0.5 || w.right > svg.viewBox.baseVal.width + 0.5) out.add(`"${w.text}" is cut off`);
    }
    words.forEach((a, i) => words.slice(i + 1).forEach((b) => {
      if (a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom) out.add(`"${a.text}" is on "${b.text}"`);
    }));
    for (const line of svg.querySelectorAll<SVGGeometryElement>("path[stroke], line[stroke]")) {
      if (line.closest("defs")) continue;
      const clip = line.closest("[clip-path]")?.getAttribute("clip-path")?.match(/#([^)"]+)/)?.[1];
      const area = clip ? document.getElementById(clip)?.querySelector("rect")?.getBBox() : undefined;
      for (let at = 0, end = line.getTotalLength(); at <= end; at += 1) {
        const p = line.getPointAtLength(at);
        if (area && (p.x < area.x || p.x > area.x + area.width || p.y < area.y || p.y > area.y + area.height)) continue;
        for (const w of words) if (p.x > w.left && p.x < w.right && p.y > w.top && p.y < w.bottom) out.add(`a line runs through "${w.text}"`);
      }
    }
  }
  return [...out];
};

/** Every screen must fit a small phone and pass the automatic accessibility rules, contrast included. */
export async function checkScreen(page: Page, name: string) {
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
  expect(violations.map((v) => `${name}: ${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
  const size = page.viewportSize()!;
  await page.setViewportSize({ width: 360, height: 780 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${name} scrolls sideways on a phone`).toBeLessThanOrEqual(0);
  await expect.poll(() => page.evaluate(labelProblems), `${name} chart labels on a phone`).toEqual([]);
  await page.setViewportSize(size);
}

export async function signUp(page: Page) {
  const email = `e2e-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.test`;
  await page.goto("/signup");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("a long enough password");
  await page.getByRole("main").getByRole("button").click();
  await page.waitForURL("**/app");
  return email;
}
