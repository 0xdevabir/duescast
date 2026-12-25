import { z } from "zod";
import { zText } from "./fields";

export const proposalSchema = z.object({ title: zText(120, "Give the proposal a title."), message: zText(3000) });
export type ProposalInput = z.output<typeof proposalSchema>;
