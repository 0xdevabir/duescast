import { z } from "zod";
import { zMoney } from "./fields";

export const amountSchema = z.object({ firstYear: zMoney });
