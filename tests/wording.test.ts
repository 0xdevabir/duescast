import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const files = readdirSync("src", { recursive: true, encoding: "utf8" })
  .filter((f) => /\.(tsx?|css|svg|json)$/.test(f))
  .map((f) => ({ name: f, text: readFileSync(`src/${f}`, "utf8") }));

const offenders = (pattern: RegExp, allowed: string[] = []) =>
  files.filter((f) => !allowed.includes(f.name) && pattern.test(f.text)).map((f) => f.name);

describe("words the product must use", () => {
  it("keeps the study phrase in the notices file and config only", () => {
    expect(files.length).toBeGreaterThan(20);
    expect(offenders(/reserve[\s-]+stud(y|ies)/i, ["content/notices.ts"])).toEqual([]);
  });
  it("never describes a forecast as checked by someone", () => {
    expect(offenders(/\b(certified|compliant|warrantable|guaranteed|approved)\b/i)).toEqual([]);
  });
  it("keeps lending percentages and dates in config/lending-rules.json", () => {
    expect(offenders(/\b1[05](\.0+)?\s?(%|percent)|minBps\W{0,3}1[05]00\b|202[78]-01-0|\b(January 4|4 January)\b/i)).toEqual([]);
  });
});
