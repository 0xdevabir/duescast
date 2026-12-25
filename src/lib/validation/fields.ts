import { z } from "zod";
import { parseMoney, parsePercent, parseQuantity, parseWhole, type Parsed } from "./parse";

const typed = (parse: (text: string) => Parsed) =>
  z.string({ error: "This field is missing." }).max(60, "This is too long.").transform((text, ctx) => {
    const r = parse(text);
    if (r.ok) return r.value;
    ctx.addIssue(r.error);
    return z.NEVER;
  });

export const zMoney = typed((t) => parseMoney(t));
export const zPercent = (maxBps: number) => typed((t) => parsePercent(t, maxBps));
export const zQuantity = typed(parseQuantity);
export const zWhole = (min: number, max: number, unit?: string) => typed((t) => parseWhole(t, min, max, unit));
export const zCheck = z.literal("on").optional().transform((v) => v === "on");
export const zText = (max: number, empty?: string) => {
  const text = z.string({ error: "This field is missing." }).trim().max(max, `Use ${max.toLocaleString("en-US")} characters or fewer.`);
  return empty ? text.min(1, empty) : text;
};
