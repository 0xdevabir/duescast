import { z } from "zod";
import file from "@config/component-templates.json";

export const CATEGORIES = ["Roof", "Exterior", "Grounds", "Building systems", "Interior", "Other"] as const;

/** Made-up starting points. Nothing here is a market price, and every screen that uses them says so. */
export const templates = z
  .object({
    templates: z.array(
      z.object({
        key: z.string(), name: z.string().max(80), category: z.enum(CATEGORIES), quantity: z.number().positive(), unitCost: z.number().positive(),
        usefulLife: z.number().int().min(1).max(100), remainingLife: z.number().int().min(0), per: z.string(),
      }),
    ),
  })
  .parse(file).templates;

export const findTemplate = (key: string | undefined) => templates.find((t) => t.key === key);
