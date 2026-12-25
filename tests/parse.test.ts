import { describe, expect, it } from "vitest";
import { dollars, dollarsUp, money, moneyInput, percent, percentInput, quantity } from "@/lib/format";
import { parseMoney, parsePercent, parseQuantity, parseWhole } from "@/lib/validation/parse";

describe("reading what people type", () => {
  it.each([["12,500", 1_250_000], ["$12,500.50", 1_250_050], ["0", 0], [" 7.5 ", 750], ["1234567.89", 123_456_789], ["100,000,000", 10_000_000_000], ["5.", 500]])(
    "money %s", (text, cents) => expect(parseMoney(text)).toEqual({ ok: true, value: cents }));
  it.each(["", "-5", "$-5", "(500)", "1.234", "abc", "12k", "1,23", "12,50.00", "100,000,000.01", "1e5", "٣", "9".repeat(40)])(
    "rejects money %s", (text) => expect(parseMoney(text).ok).toBe(false));
  it("percent", () => {
    expect(parsePercent("3.25%", 1500)).toEqual({ ok: true, value: 325 });
    expect(parsePercent("15", 1500)).toEqual({ ok: true, value: 1500 });
    for (const t of ["15.01", "-1", "3.123", "x", ""]) expect(parsePercent(t, 1500).ok).toBe(false);
  });
  it("quantity and whole numbers", () => {
    expect(parseQuantity("2,400.125")).toEqual({ ok: true, value: 2_400_125 });
    for (const t of ["0", "-1", "1.2345", "1,000,000.001"]) expect(parseQuantity(t).ok).toBe(false);
    expect(parseWhole("24", 1, 2000)).toEqual({ ok: true, value: 24 });
    for (const t of ["0", "2001", "2.5", ""]) expect(parseWhole(t, 1, 2000).ok).toBe(false);
  });
});

it("writes amounts with whole-number arithmetic", () => {
  expect(money(-14_506_791)).toBe("-$145,067.91");
  expect(dollarsUp(-14_506_791)).toBe("$145,068");
  expect(dollars(329)).toBe("$3");
  expect(percent(1499)).toBe("14.99%");
  expect([percent(1500), percent(1450), percent(5)]).toEqual(["15%", "14.5%", "0.05%"]);
  expect([moneyInput(1_250_050), percentInput(300), quantity(2_400_125), quantity(1000)]).toEqual(["12,500.50", "3", "2,400.125", "1"]);
});
