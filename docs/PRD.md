# Duescast: product requirements

Rules checked 25 December 2026. Sources are in section 9.

## 1. What it is
A 30-year reserve **forecast** for small US condo associations. A volunteer treasurer lists the shared parts of the building, sees the years the money runs out, moves one slider until it holds, and gives owners one plain page to vote on. It also shows how the budget compares with the lenders' reserve percentage.

**It is not a reserve study.** This limits the wording everywhere (section 7).

## 2. Users
| User | Needs |
|---|---|
| Treasurer or president of a self-managed association, 11-100 units (main) | Know what dues must be, explain it at a meeting |
| Small manager with several associations | The same for each building, kept separate |
| Unit owner (no account) | Read the proposal on a phone or on paper |
| Anyone with a budget (no account) | Use the free lending line check |

Assume no finance knowledge, and use only a few times a year.

## 3. Core workflow
Set up building and budget -> list components -> see the 30-year curve and shortfall years -> move the slider or ask for the smallest amount that works -> compare scenarios -> publish an owner proposal -> record what was adopted.

## 4. User stories and acceptance criteria

**S1 Account**
- Sign up with email and a password of 12+ characters; log in; log out. Emails are unique ignoring case.
- A wrong email and a wrong password give the same message. After 5 failures for one email in 15 minutes, further tries are refused until the window passes.
- Opening another user's association, scenario, component, version or proposal by id returns 404.

**S2 Association and budget**
- Required: name, state, number of units, first forecast year (e.g. 2027), reserve balance on the first day of that year, yearly operating assessments **without** the reserve part, yearly reserve contribution.
- The form shows the sum "Total regular assessments" as you type, so users do not count reserves twice.
- Optional: unit groups (label, count, share weight). If given, counts must add up to the unit number. If not, all units pay equally.
- Assumptions: inflation (example 3.00%), interest after tax (example 2.00%). Both are editable and labelled "example, choose your own".
- Money fields accept `12,500` and `$12,500.50`; reject negatives, more than 2 decimals and text, with a message beside the field.

**S3 Components**
- Add from a template or from scratch: name, category, quantity, unit cost, useful life, remaining life, repeats or one-off, note, cost source (example / quote / past invoice / professional report).
- Every template value shows "Example. Replace with your quote." until its cost is edited. The forecast page shows "N of M costs are still examples" while any remain.
- Remaining life is 0 to useful life. If a part has outlived its expected life, the form says to raise the useful life.
- A useful life of 1 year shows "yearly items usually belong in the operating budget".
- Edit, duplicate and delete (with confirmation). Maximum 60.

**S4 Forecast**
- Shows 30 years using section 5. Test fixtures match to the cent.
- States in words: first shortfall year and amount, or "No shortfall in 30 years on these assumptions", and the lowest balance and its year.
- The slider changes the first-year contribution in whole dollars. Curve, sentence and dues per unit change without a page load. There is a number box and keyboard control for the same value.
- A table with every year is available under the chart. Shortfalls are marked by words and pattern as well as colour.
- Percent funded is shown per year with its definition, and the note "This compares savings with wear so far. It does not show when money runs out."
- With no components, it shows a prompt to add the first one and no curve.

**S5 Find the smallest amount**
- Goals: (a) never below $0; (b) never below a dollar amount the user picks; (c) reach a chosen percent funded by a chosen year (example 100% by year 30) and never go below $0.
- The answer is the smallest whole-dollar first-year contribution that meets the goal with the chosen yearly increases. $1 less fails.
- Optional "also reach the lending percentage in the first year". The result says which limit decided the amount.
- Goal (a) is always labelled: "Baseline: lets the balance get close to zero. Fannie Mae and Freddie Mac do not accept baseline funding when a lender relies on a reserve study."
- If nothing works, it says why (for example, the money runs out before the one-off charge arrives).

**S6 Lending line check** (public at `/check`, and inside each association)
- Inputs: yearly regular assessments **including** the reserve part, yearly reserve contribution, loan application date (today by default), number of units, whether the project is part of a larger development or master association, and optional excludable income.
- Picks the percentage from dated settings by application date. With default settings, 3 January 2027 uses 10% and 4 January 2027 uses 15%.
- Shows the percentage, one of three results (section 5.9), and the gap two ways: moved within the current budget, or added by raising dues; each per year and per unit per month.
- Always shows the rule's status, the date we last checked it, a source link, and "Lenders decide. This is not an approval."
- Small projects: 2-4 units shows "Project review is generally waived"; 5-10 units outside a larger development or master association shows "Project review may be waived"; 5-10 inside one shows that attached units need a full review. These notes never replace the result.
- Shows the reserve study route as information only (R9 in section 6), and that a Duescast forecast does not count for it.
- Nothing entered on the public page is stored.

**S7 Scenarios**
- Up to 6 per association. New ones start from: keep today's amount, gradual rise, one-off charge, delay a project. All settings can then be edited.
- Compare up to 4 as overlaid curves with a table: first-year dues per unit, total one-off charge per unit, lowest balance and year, number of shortfall years, percent funded at the end.
- A one-off charge can be typed or solved: the smallest whole-dollar amount in the chosen year that meets the goal.
- One scenario is marked "Our proposal".

**S8 Owner proposal**
- Built from one scenario, compared with "keep today's amount". Contains: title, message from the board (plain text), dues now and proposed per unit group per month, one-off charge if any, curve, projects in the next 10 years, "If we vote no", assumptions and the notice from section 7.
- "If we vote no" is made from the forecast: first shortfall year, amount and average per unit. If keeping today's amount has no shortfall, it says so plainly and does not invent a risk.
- Publishing freezes a snapshot. Later edits do not change it. The link has at least 128 random bits and is `noindex`. The owner can turn it off; it then returns 404.
- Shows no email address or account detail of the user.
- Prints cleanly on Letter paper with the notice on the page.

**S9 Actuals and versions**
- Record a finished project: component, year (the first forecast year or earlier), real cost. The forecast uses the real cost that year and restarts the part's life.
- Update a component's cost from a new quote.
- "Start next year": enter the new opening balance; the first forecast year moves on by one; optional "raise all costs by inflation" (on by default).
- "Record as adopted" saves a fixed copy with date and note. Versions are listed, viewable, and can be overlaid on today's forecast. They cannot be edited.
- Download the 30-year table as CSV. Text cells starting with `=`, `+`, `-` or `@` are made safe.

**S10 Demo**
- `/demo` opens the forecast with a fictional building, clearly labelled as demo, with a working slider and no saving. No account needed.

## 5. The forecast maths
Reference code: `docs/reference/forecast_reference.py`. Expected results: `docs/reference/forecast_examples.json`. If this text and the script disagree, stop and report it.

### 5.1 Units and rounding
- Money is integer cents. Rates are integer basis points (3.00% = 300). Never use floats for money; parse input as text.
- Use BigInt inside the engine and plain numbers at its edges. Compounding produces products far above the safe integer limit.
- `halfUp(n, d) = floor((2n + d) / 2d)`, for n >= 0. Used for costs, contributions, interest and funded balance.
- Compound from the original amount and round **once**. Do not round year by year.
- Round amounts needed **up** (gap, dues per unit). Round percentages **down** for display, so 14.999% never appears as 15%.
- Decide pass or fail by comparing whole numbers, never a rounded percentage.
- `cost = halfUp(quantityInThousandths x unitCost, 1000)`.

### 5.2 Years
Year `t` runs 1 to 30 and is a fiscal year; year 1 is the first forecast year. The opening balance is on the first day of year 1. Component costs are in year 1 prices.

### 5.3 Replacement cycles
`UL` = useful life, `RUL` = remaining life at the start of year 1. `shift` = years delayed (scenario, positive) or done early (recorded actual, negative); normally 0.
- First replacement year `F = RUL + 1 + shift`, at least 1. RUL 0 means due in year 1.
- Repeating: F, F + UL, F + 2UL ... up to 30. One-off: F only.
- Cost in year t = `halfUp(cost x (10000 + inflation)^(t-1), 10000^(t-1))`. Year 1 has no inflation.
- A recorded real cost replaces the first occurrence and is not inflated.

### 5.4 Contributions
Inputs: first-year amount C1, yearly increase g for R years, then h.
`C(t) = halfUp(C1 x (10000+g)^a x (10000+h)^b, 10000^(t-1))`, where a = min(t-1, R) and b = t-1-a.
"Keep today's amount" means today's contribution with **no** increase, and the screen says so.

### 5.5 Special assessments (one-off charges)
A list of (year, total). Several can share a year; they add up. They raise the balance that year. They never count towards the lending percentage.

### 5.6 Balance and interest
```
interest(t)  = halfUp(max(0, 2 x opening + C + A - S) x rate, 20000)
closing(t)   = opening + C + A + interest - S
opening(t+1) = closing(t)
```
C = contribution, A = special assessments, S = spending. Interest is on the average balance, so contributions and spending are treated as mid-year. No interest is earned or charged on a negative average. A negative balance carries forward as unpaid work; loans are not modelled. This timing is our own simple convention and is shown to users.
- **Shortfall:** closing < 0.
- **Timing warning:** closing >= 0 but opening - S < 0. The year works only if dues arrive before the bill.

### 5.7 Fully funded balance (FFB) and percent funded
Per component, at the **start** of year t:
`FFB(t) = halfUp(cost x (10000+inflation)^(t-1) x age, 10000^(t-1) x UL)`, then add components.
- Before the first replacement (t <= F): `age = min(UL, UL - RUL + t - 1)`. A delay does **not** lower age, or delaying work would look like better funding.
- After it, repeating: `age = ((t - F - 1) mod UL) + 1`. One-off: 0.
- `percent funded = floor(max(0, opening) x 10000 / FFB)` in basis points. If FFB is 0, show "not applicable".
- Also calculate it for the start of year 31, which is the end of the forecast.

### 5.8 Solver
A plan meets a goal when closing >= floor in all 30 years and, if a percent target is set, `closing(t) x 10000 >= target x FFB(t+1)` for every t from the target year to 30.
Raising C1 or a special assessment never lowers a later balance, so use binary search over whole dollars: test 0, double until it passes, then halve the gap. Stop at $10 billion and return "no solution".
If the lending option is on, the answer is the larger of the solver's amount and the lending minimum, rounded up to a whole dollar. The lending minimum for operating assessments O is `ceil(p x O / (10000 - p))`.

### 5.9 Lending percentage
R = budgeted yearly reserve contribution. T = budgeted yearly regular assessments including R. X = excludable income that is already inside T (default 0). p = minimum in basis points.
- `meets` when R x 10000 >= p x T.
- else `lender_decides` when R x 10000 >= p x (T - X). Text: "Reaches the line only if the lender leaves out some income."
- else `below`.
- Invalid when T <= 0, T - X <= 0 or R > T.
- Gap if money is moved within the same budget: `ceil((p x T - R x 10000) / 10000)`.
- Gap if dues are raised: `ceil((p x T - R x 10000) / (10000 - p))`. This is larger, because a raise also increases T. Show both.

It is a budget test, not a test of the bank balance.

### 5.10 Per unit
`monthly = ceil(annual x weight / (totalWeight x 12))`. `totalWeight` is the sum of count x weight over all groups. Label as "about", since rounding up collects a few cents extra. The forecast uses the yearly amount, not the rounded sum.
A one-off charge per unit uses the same rule without the 12.

### 5.11 Worked examples (all fictional; full 30 years in the JSON)
**A. By hand.** $20,000 balance, $8,000 a year, no inflation or interest, one $60,000 roof, UL 20, RUL 4.
- Year 5: 52,000 + 8,000 - 60,000 = **$0.00**, with a timing warning. The roof returns in year 25. End balance $140,000.00.
- Start FFB = 60,000 x 16/20 = $48,000; percent funded 41.66%.
- Smallest contribution: $8,000 for a $0 floor; $10,000 for a $10,000 floor.

**B. Percent funded.** Roof $200,000, 7 of 20 years used; painting $50,000, 3 of 5 used; balance $40,000. FFB = 70,000 + 30,000 = $100,000, so **40%**. Matches a published example [S7].

**C. Rates.** $50,000 balance; paint $30,000, UL 7, RUL 2; inflation 3%, interest 2%; $6,000 rising 5% for 3 years, then 3%.
| Year | Opening | Contribution | Interest | Spending | Closing |
|---|---|---|---|---|---|
| 1 | 50,000.00 | 6,000.00 | 1,060.00 | 0.00 | 57,060.00 |
| 2 | 57,060.00 | 6,300.00 | 1,204.20 | 0.00 | 64,564.20 |
| 3 | 64,564.20 | 6,615.00 | 1,039.16 | 31,827.00 | 40,391.36 |
| 4 | 40,391.36 | 6,945.75 | 877.28 | 0.00 | 48,214.39 |
| 5 | 48,214.39 | 7,154.12 | 1,035.83 | 0.00 | 56,404.34 |

**D. Demo building, "Maple Court (demo)".** 24 units, $96,000 balance, operating assessments $151,200, reserve $14,400, inflation 3%, interest 2%, seven components.
| Plan | First year | Result |
|---|---|---|
| Keep $14,400, no increase | $14,400 | Short from year 7: -$145,067.91 when the roof is due |
| Never below $0, +3% a year | $35,695 | Lowest $3.29 in year 14 |
| Never below $25,000, +3% a year | $36,977 | Lowest $25,007.69 in year 14 |
| 100% funded by year 30, +3% a year | $39,724 | Ends at 100.00% |
| +10% for 5 years, then +3%, floor $25,000 | $28,303 | Lowest $25,013.12 in year 14 |
| $30,000 (+3%) and a one-off charge in year 3, floor $25,000 | charge $111,322 | Lowest $25,000.95 in year 27 |
| $36,977 (+3%), roof delayed 3 years | $36,977 | Lowest **falls** to $17,395.84. Delay can make things worse |

Opening percent funded 27.74% (FFB $346,046.67). Today's lending percentage: 14,400 / 165,600 = 8.69%.

**F. Lending, 15%.**
| Assessments T | Reserve R | Result |
|---|---|---|
| $240,000 | $24,000 | below, 10.00%. Move $12,000.00, or raise dues by $14,117.65 |
| $240,000 | $36,000 | meets, exactly 15% |
| $240,000 | $35,999.99 | below, shown as 14.99% |
| $240,000, of which $24,000 excludable | $34,000 | lender decides: 14.16%, or 15.74% after exclusions |

The first row meets the line at 10%. The JSON also covers E (recorded cost, early work, one-off part, empty list) and G (rounding).

## 6. Rules: what is confirmed
| # | Rule | Status |
|---|---|---|
| R1 | FFB per component = current cost x effective age / useful life; effective age = useful life - remaining life; sum the components | **Confirmed** in Washington law, RCW 64.90.010 [S1], and by a reserve study firm [S7] |
| R2 | Percent funded = reserve balance / FFB, measured at the start of the fiscal year | **Confirmed** [S7]. The timing is a professional convention |
| R3 | Fannie Mae's test = budgeted replacement reserve allocation / annual budgeted **assessment income**, which includes regular common expense fees | **Confirmed**, Selling Guide B4-2.2-02 [S2]. Not total expenses, not the bank balance |
| R4 | A lender **may** leave out: incidental income the project does not rely on; income for utilities normally paid by owners (cable, internet); income allocated to reserve accounts; special assessment income | **Confirmed** [S2]. "May", so it is the lender's choice |
| R5 | Minimum is 10% now | **Confirmed**: Fannie Mae [S2], Freddie Mac [S4] |
| R6 | Minimum becomes 15% for applications dated on or after 4 January 2027, both agencies | **Confirmed only by secondary sources**, not from the original text. The date is in [S6, S8, S9] and in CAI [S5]; Orrick [S5] gives the 15% but only "early 2027". The Selling Guide page still says 10%. We could not open the text of LL-2026-03 or Freddie Mac Bulletin 2026-C, which are PDFs |
| R7 | Five groups asked on 19 November 2026 for a delay to 4 January 2028 | **Confirmed**. No decision found; a 23 December 2026 article still gives 4 January 2027 [S6, S9] |
| R8 | Fannie Mae uses the application date, Freddie Mac the application **received** date | Freddie Mac wording confirmed for its August 2026 changes [S4]; professional source for the 15% change [S8] |
| R9 | Alternative: a lender may use a reserve study by an independent, expert third party, completed or updated within three years of project approval. The budget must include its highest recommended amount. Baseline funding does not count | **Confirmed**: Fannie Mae [S2]. Freddie Mac confirms the highest-amount and baseline rules [S4] |
| R10 | Fannie Mae waives project review for 2-4 units, and for 5-10 units not in a larger development or master association; detached units too. Other conditions still apply. Freddie Mac has a similar "Exempt from Review" | **Confirmed** for Fannie Mae [S3], partly for Freddie Mac [S4]. This **corrects** the idea file, which left out the master association limit |
| R11 | Special assessments cannot replace the budgeted percentage | **Confirmed**, Freddie Mac [S4] |
| R12 | Freddie Mac lets authorised lenders request a project waiver for reserves | **Confirmed** [S4]. Mention only |
| R13 | Washington: a full funding plan reaches 100% by the end of 30 years; a baseline plan stays above zero for 30 years | **Confirmed**, RCW 64.90.550 [S1]. Basis for our examples only |

**Not confirmed. Must be a setting or left out:**
| # | Point | Handling |
|---|---|---|
| U1 | Whether the 15% date will be delayed | Dated setting, status shown to users |
| U2 | Whether a small threshold above $0 satisfies lenders | Never say a threshold plan is accepted |
| U3 | Whether owners' insurance pass-through can be left out of T | Do not offer it as an exclusion. A typed amount can only lead to "lender decides" |
| U4 | Exact wording of the CAI Reserve Study Standards (PDF not readable here). Secondary sources give a 30-year minimum forecast and full, threshold, baseline and statutory goals | Do not quote CAI or claim to follow its standards |
| U5 | A second FFB formula that adds interest and inflation, believed to be in the CAI standards | Not used |
| U6 | "Under 30% weak, over 70% strong" | One company's convention. Do not show |
| U7 | State-by-state duties, apart from Washington | Section 8 |

### 6.1 Lending rules are dated settings
Defaults live in `config/lending-rules.json`, checked at startup:
```json
{ "agency": "fannie_mae", "minBps": 1500, "effectiveFrom": "2027-01-04", "dateBasis": "application date",
  "status": "scheduled", "checkedOn": "2026-12-25", "sourceUrl": "...", "note": "One-year delay requested 19 Nov 2026. No decision found." }
```
Statuses: `in_force`, `scheduled`, `unconfirmed`. Four default rows: each agency at 1000 (`in_force`, `effectiveFrom` null = always) and 1500 (`scheduled`).
- Pick the row for the agency with the latest `effectiveFrom` on or before the application date.
- An association can override the percentage and start date in Settings, with "reset to default". An override is labelled "your setting".
- If a `scheduled` date has passed: "Was due to start on {date}. Confirm that it did."
- If `checkedOn` is over 90 days old: "Our information may be out of date."
- Do not write a percentage or date directly in components or page text; read them from the settings.

## 7. Words the product must use
- The app and its output are called a **"reserve forecast"** or **"planning forecast"**. Never describe them as a "reserve study", "certified", "compliant", "approved", "guaranteed" or "warrantable".
- "Reserve study" may appear only when saying we are not one, or when describing one made by a professional. Keep all such text in `src/content/notices.ts` and `config/`. A test fails if the phrase appears anywhere else in `src/`, apart from that test.
- Standard notice, on the forecast, proposal, print, CSV and public check:
  > This is a planning forecast made from figures the board entered. It is not a reserve study and was not prepared or checked by a reserve professional. Some states require a reserve study, and some require a professional to prepare it. Check your state's law and your governing documents, and ask a qualified reserve professional before you rely on these figures.
- On the public check, replace "figures the board entered" with "figures you entered".
- Beside any lending result: "Lenders decide whether a project qualifies. A Duescast forecast cannot be used in place of a reserve study."
- No invented testimonials, customer numbers or logos. No savings claims.

## 8. State notice
Every association sees a notice for its state; it links to the statute when one is held.
- **Washington (confirmed, RCW 64.90.545):** an initial study by a reserve professional, yearly updates, and an update by a professional with a site visit at least every third year. Exceptions exist, including where the study costs over 10% of the annual budget.
- **California, Delaware, Florida, Hawaii, Maryland, Nevada, New Jersey, Oregon, Tennessee, Utah, Virginia (secondary source, 29 July 2026 [S10]):** "A 2026 industry list includes {state} among states with reserve study rules. Check the current law."
- **All others:** "We have not confirmed the rules for {state}. That does not mean there are none."
- Data is in `config/state-notices.json` with `status`, `checkedOn` and `sourceUrl`. The app never says that a state has no requirement, and never says that a user complies.

## 9. Sources
- S1 [RCW 64.90.010](https://app.leg.wa.gov/rcw/default.aspx?cite=64.90.010), [64.90.545](https://app.leg.wa.gov/rcw/default.aspx?cite=64.90.545), [64.90.550](https://app.leg.wa.gov/rcw/default.aspx?cite=64.90.550)
- S2 [Fannie Mae Selling Guide B4-2.2-02, Full Review](https://selling-guide.fanniemae.com/sel/b4-2.2-02/full-review-process), updated 5 August 2026
- S3 [Selling Guide B4-2.1-02, Waiver of Project Review](https://selling-guide.fanniemae.com/sel/b4-2.1-02/waiver-project-review), 5 August 2026
- S4 [Freddie Mac condominium FAQ](https://sf.freddiemac.com/faqs/condominium-unit-mortgage-faq)
- S5 [Orrick, 27 March 2026](https://infobytes.orrick.com/2026-03-27/fannie-mae-and-freddie-mac-revise-homeowners-insurance-and-condominium-requirements/), for the percentage only, it does not give the start date; [CAI, March 2026](https://advocacy.caionline.org/fannie-freddie-update031826/)
- S6 [MPA, 23 December 2026](https://www.mpamag.com/us/specialty/wholesale/the-big-interview-namb-pushes-fhfa-to-delay-condo-changes-as-jan-4-start-nears/601918)
- S7 [Association Reserves, percent funded](https://www.reservestudy.com/resource/article/what-exactly-is-percent-funded/)
- S8 [Reserve Study Group, 15% rule](https://www.reservestudygroup.com/post/fannie-mae-condo-reserve-requirements)
- S9 [Scotsman Guide, 19 November 2026](https://www.scotsmanguide.com/news/industry-groups-ask-fhfa-to-delay-condo-reserve-increase/)
- S10 [Condo Control, state list, 29 July 2026](https://www.condocontrol.com/blog/reserve-study-requirements-by-state/)

## 10. Out of scope for this version
Collecting dues, accounting, bank links, payments or plan limits, sending email (including password reset by email), several users per association, loans, monthly cash flow, separate inflation per component, uploading PDF studies, state-law checks, legal advice, and anything presented as a professional study. The pricing in the idea file is an untested assumption, so the site shows no prices.
