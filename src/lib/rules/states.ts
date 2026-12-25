import { z } from "zod";
import file from "@config/state-notices.json";

export const STATES: Record<string, string> = {
  AL: "Alabama", AK: "Alaska", AZ: "Arizona", AR: "Arkansas", CA: "California", CO: "Colorado", CT: "Connecticut", DE: "Delaware",
  DC: "District of Columbia", FL: "Florida", GA: "Georgia", HI: "Hawaii", ID: "Idaho", IL: "Illinois", IN: "Indiana", IA: "Iowa",
  KS: "Kansas", KY: "Kentucky", LA: "Louisiana", ME: "Maine", MD: "Maryland", MA: "Massachusetts", MI: "Michigan", MN: "Minnesota",
  MS: "Mississippi", MO: "Missouri", MT: "Montana", NE: "Nebraska", NV: "Nevada", NH: "New Hampshire", NJ: "New Jersey",
  NM: "New Mexico", NY: "New York", NC: "North Carolina", ND: "North Dakota", OH: "Ohio", OK: "Oklahoma", OR: "Oregon",
  PA: "Pennsylvania", RI: "Rhode Island", SC: "South Carolina", SD: "South Dakota", TN: "Tennessee", TX: "Texas", UT: "Utah",
  VT: "Vermont", VA: "Virginia", WA: "Washington", WV: "West Virginia", WI: "Wisconsin", WY: "Wyoming",
};

const notices = z
  .object({
    notices: z.array(
      z.object({
        states: z.array(z.string().refine((s) => s in STATES, "Unknown state")),
        status: z.enum(["confirmed", "secondary"]),
        checkedOn: z.iso.date(),
        sourceName: z.string(),
        sourceUrl: z.url({ protocol: /^https$/ }),
        text: z.string(),
      }),
    ),
    other: z.object({ status: z.literal("unconfirmed"), text: z.string() }),
  })
  .parse(file);

export type StateNotice = { status: "confirmed" | "secondary" | "unconfirmed"; text: string; sourceName?: string; sourceUrl?: string; checkedOn?: string };

export function stateNotice(code: string): StateNotice {
  const row = notices.notices.find((n) => n.states.includes(code)) ?? notices.other;
  const { text, ...rest } = row;
  return { ...rest, text: text.replace("{state}", STATES[code] ?? "this state") };
}
