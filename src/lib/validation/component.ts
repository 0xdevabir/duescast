import { z } from "zod";
import { componentCost } from "@/lib/engine";
import { CATEGORIES } from "@/lib/templates";
import { zMoney, zQuantity, zText, zWhole } from "./fields";
import { MAX_MONEY } from "./parse";

export const COST_SOURCES = {
  example: "Our own estimate",
  quote: "A quote",
  invoice: "A past invoice",
  professional: "A professional’s report",
} as const;
export type CostSource = keyof typeof COST_SOURCES;

export const componentSchema = z
  .object({
    name: zText(80, "Enter a name, for example “Flat roof”."),
    category: z.enum(CATEGORIES, "Choose a category."),
    quantityMilli: zQuantity,
    unitCost: zMoney,
    usefulLife: zWhole(1, 100, "number of years"),
    remainingLife: zWhole(0, 100, "number of years"),
    repeats: z.enum(["yes", "no"], "Choose one.").transform((v) => v === "yes"),
    costSource: z.enum(["example", "quote", "invoice", "professional"], "Choose where the cost comes from."),
    note: zText(500).optional().default(""),
  })
  .superRefine((v, ctx) => {
    if (v.remainingLife > v.usefulLife)
      ctx.addIssue({ code: "custom", path: ["remainingLife"], message: `This cannot be more than the useful life of ${v.usefulLife}. If the part is lasting longer than expected, raise the useful life.` });
    if (componentCost(v.quantityMilli, v.unitCost) > MAX_MONEY)
      ctx.addIssue({ code: "custom", path: ["unitCost"], message: "Quantity times unit cost is above $100,000,000." });
  });

export type ComponentInput = z.output<typeof componentSchema>;
