/**
 * Every sentence that says "reserve study" lives here or in config/.
 * tests/wording.test.ts fails if the phrase appears anywhere else in src/.
 */
export const standardNotice = (who: "the board" | "you" = "the board") =>
  `This is a planning forecast made from figures ${who} entered. It is not a reserve study and was not prepared or checked by a reserve professional. Some states require a reserve study, and some require a professional to prepare it. Check your state’s law and your governing documents, and ask a qualified reserve professional before you rely on these figures.`;

export const LENDERS_DECIDE = "Lenders decide. This is not an approval.";

export const LENDING_NOTICE =
  "Lenders decide whether a project qualifies. A Duescast forecast cannot be used in place of a reserve study.";

export const LINE_IS_NOT_FUNDING =
  "Reaching the lending line is a test of this year’s budget. It does not mean the building has enough money for its projects.";

export const BASELINE_LABEL =
  "Baseline: lets the balance get close to zero. Fannie Mae and Freddie Mac do not accept baseline funding when a lender relies on a reserve study.";

export const STUDY_ROUTE = {
  title: "The other route: a reserve study by a professional",
  body: "Instead of the percentage, a lender may rely on a reserve study by an independent expert, completed or updated within three years of the project’s approval. The budget must then include the highest amount that study recommends, and baseline funding does not count. A Duescast forecast does not count as that study.",
  sourceName: "Fannie Mae Selling Guide B4-2.2-02",
  sourceUrl: "https://selling-guide.fanniemae.com/sel/b4-2.2-02/full-review-process",
};

export const FOOTER_LINE = "Duescast makes planning forecasts from figures you enter. It is not a reserve study.";
