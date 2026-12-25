"""Reference implementation of the Duescast forecast maths (see docs/PRD.md, section 5).

Integers only: money in cents, rates in basis points (300 = 3.00%). Standard library only.
Run:  python3 forecast_reference.py > forecast_examples.json
The JSON is the expected output for the TypeScript engine's tests. All data is fictional.
"""
import json

YEARS = 30
BP = 10_000
SOLVER_STEP = 100              # solver answers are whole dollars
SOLVER_CAP = 10_000_000_000_00  # ten billion dollars, then "no solution"


def div_half_up(n, d):
    """Round n/d to the nearest integer, halves up. n >= 0, d > 0."""
    assert n >= 0 and d > 0
    return (2 * n + d) // (2 * d)


def div_ceil(n, d):
    return -(-n // d)


def grow(cents, bps, years):
    """Compound from the base amount and round once."""
    return div_half_up(cents * (BP + bps) ** years, BP ** years)


def due_years(c, last=YEARS):
    """Plan years (1-based) in which the component is replaced."""
    first = c["rul"] + 1 + c.get("shift", 0)
    assert first >= 1
    if not c.get("repeats", True):
        return [first] if first <= last else []
    return list(range(first, last + 1, c["ul"]))


def spend_for(c, t, inflation):
    first = c["rul"] + 1 + c.get("shift", 0)
    if t not in due_years(c):
        return 0
    if t == first and c.get("actual") is not None:
        return c["actual"]                       # recorded cost, no inflation
    return grow(c["cost"], inflation, t - 1)


def age_at_start(c, t):
    """Effective age on the first day of plan year t (t may be YEARS + 1)."""
    first = c["rul"] + 1 + c.get("shift", 0)
    if t <= first:                                # not replaced yet; a delay never lowers age
        return min(c["ul"], c["ul"] - c["rul"] + t - 1)
    if not c.get("repeats", True):
        return 0
    return (t - first - 1) % c["ul"] + 1


def ffb_at_start(components, t, inflation):
    total = 0
    for c in components:
        num = c["cost"] * (BP + inflation) ** (t - 1) * age_at_start(c, t)
        total += div_half_up(num, BP ** (t - 1) * c["ul"])
    return total


def percent_funded_bps(balance, ffb):
    if ffb == 0:
        return None
    return max(0, balance) * BP // ffb            # floor


def contribution(plan, t):
    ramp = min(t - 1, plan["rampYears"])
    after = t - 1 - ramp
    n = plan["firstYear"] * (BP + plan["increase"]) ** ramp * (BP + plan["thereafter"]) ** after
    return div_half_up(n, BP ** (t - 1))


def project(b, plan):
    rows, opening = [], b["opening"]
    for t in range(1, YEARS + 1):
        c = contribution(plan, t)
        a = sum(x["amount"] for x in plan.get("special", []) if x["year"] == t)
        s = sum(spend_for(k, t, b["inflation"]) for k in b["components"])
        base2 = max(0, 2 * opening + c + a - s)   # twice the average balance
        i = div_half_up(base2 * b["interest"], 2 * BP)
        closing = opening + c + a + i - s
        ffb = ffb_at_start(b["components"], t, b["inflation"])
        rows.append(dict(year=t, opening=opening, contribution=c, special=a, interest=i,
                         spending=s, closing=closing, ffbStart=ffb,
                         percentFundedStartBps=percent_funded_bps(opening, ffb),
                         shortfall=closing < 0,
                         timingRisk=closing >= 0 and opening - s < 0))
        opening = closing
    ffb_end = ffb_at_start(b["components"], YEARS + 1, b["inflation"])
    low = min(rows, key=lambda r: r["closing"])
    short = [r["year"] for r in rows if r["shortfall"]]
    return dict(rows=rows, endFfb=ffb_end, endPercentFundedBps=percent_funded_bps(opening, ffb_end),
                lowestClosing=low["closing"], lowestYear=low["year"], shortfallYears=short,
                firstShortfallYear=short[0] if short else None)


def meets(b, plan, goal):
    p = project(b, plan)
    if any(r["closing"] < goal.get("floor", 0) for r in p["rows"]):
        return False
    pct, by = goal.get("percentBps"), goal.get("byYear", YEARS)
    if pct is None:
        return True
    for t in range(by, YEARS + 1):
        ffb_next = p["rows"][t]["ffbStart"] if t < YEARS else p["endFfb"]
        if p["rows"][t - 1]["closing"] * BP < pct * ffb_next:
            return False
    return True


def solve(test):
    """Smallest whole-dollar amount (in cents) for which test(amount) is true, else None."""
    if test(0):
        return 0
    lo, hi = 0, 1
    while not test(hi * SOLVER_STEP):
        lo, hi = hi, hi * 2
        if hi * SOLVER_STEP > SOLVER_CAP:
            return None
    while hi - lo > 1:
        mid = (lo + hi) // 2
        if test(mid * SOLVER_STEP):
            hi = mid
        else:
            lo = mid
    return hi * SOLVER_STEP


def solve_contribution(b, plan, goal):
    return solve(lambda x: meets(b, {**plan, "firstYear": x}, goal))


def solve_special(b, plan, goal, year):
    extra = plan.get("special", [])
    return solve(lambda x: meets(b, {**plan, "special": extra + [dict(year=year, amount=x)]}, goal))


def lending(assessments, reserve, exclusions, min_bps):
    """assessments = all regular budgeted assessments, including the part that goes to reserves."""
    denom = assessments - exclusions
    if assessments <= 0 or denom <= 0 or reserve > assessments:
        return dict(status="invalid")
    strict = reserve * BP >= min_bps * assessments
    adjusted = reserve * BP >= min_bps * denom
    need = max(0, min_bps * assessments - reserve * BP)
    return dict(ratioBps=reserve * BP // assessments, adjustedRatioBps=reserve * BP // denom,
                status="meets" if strict else "lender_decides" if adjusted else "below",
                shiftWithinBudget=div_ceil(need, BP),
                raiseDues=div_ceil(need, BP - min_bps))


def lending_floor(operating, min_bps):
    """Smallest whole-dollar reserve contribution R with R / (operating + R) >= min_bps."""
    raw = div_ceil(min_bps * operating, BP - min_bps)
    return div_ceil(raw, SOLVER_STEP) * SOLVER_STEP


def per_unit_monthly(annual, weight, total_weight):
    return div_ceil(annual * weight, total_weight * 12)


D = 100
FLAT = dict(increase=0, rampYears=0, thereafter=0)


def comp(name, dollars, ul, rul, **kw):
    return dict(name=name, cost=dollars * D, ul=ul, rul=rul, **kw)


def main():
    out = {}
    # A: checkable by hand
    a = dict(opening=20_000 * D, inflation=0, interest=0, components=[comp("Roof", 60_000, 20, 4)])
    pa = dict(FLAT, firstYear=8_000 * D)
    out["A_hand_check"] = dict(input=a, plan=pa, output=project(a, pa),
        baseline=solve_contribution(a, FLAT, dict(floor=0)),
        floor10k=solve_contribution(a, FLAT, dict(floor=10_000 * D)))
    # B: published 40% example
    b = dict(opening=40_000 * D, inflation=0, interest=0,
             components=[comp("Roof", 200_000, 20, 13), comp("Painting", 50_000, 5, 2)])
    f = ffb_at_start(b["components"], 1, 0)
    out["B_percent_funded"] = dict(input=b, ffb=f, percentFundedBps=percent_funded_bps(b["opening"], f))
    # C: inflation, interest, rounding
    c = dict(opening=50_000 * D, inflation=300, interest=200, components=[comp("Paint", 30_000, 7, 2)])
    pc = dict(firstYear=6_000 * D, increase=500, rampYears=3, thereafter=300)
    out["C_rates"] = dict(input=c, plan=pc, output=project(c, pc))
    # D: demo building
    d = dict(opening=96_000 * D, inflation=300, interest=200, components=[
        comp("Flat roof membrane", 185_000, 20, 6), comp("Exterior painting", 48_000, 8, 2),
        comp("Parking lot resurfacing", 62_000, 25, 9), comp("Lift modernisation", 140_000, 25, 13),
        comp("Boiler", 55_000, 20, 4), comp("Hallway carpet and lighting", 28_000, 12, 7),
        comp("Entry doors and intercom", 18_000, 15, 0)])
    keep = dict(FLAT, firstYear=14_400 * D)
    shape = dict(increase=300, rampYears=29, thereafter=300)
    goals = dict(baseline=dict(floor=0), threshold=dict(floor=25_000 * D),
                 full=dict(floor=0, percentBps=10_000, byYear=30))
    solved = {}
    for name, goal in goals.items():
        x = solve_contribution(d, shape, goal)
        assert meets(d, {**shape, "firstYear": x}, goal)
        assert not meets(d, {**shape, "firstYear": x - 100}, goal)
        solved[name] = dict(goal=goal, firstYear=x, output=project(d, {**shape, "firstYear": x}))
    ramp = dict(increase=1000, rampYears=5, thereafter=300)
    x = solve_contribution(d, ramp, goals["threshold"])
    keep3 = dict(shape, firstYear=30_000 * D)
    sp = solve_special(d, keep3, goals["threshold"], 3)
    delayed = json.loads(json.dumps(d)); delayed["components"][0]["shift"] = 3
    out["D_demo"] = dict(input=d, keep=dict(plan=keep, output=project(d, keep)), shape=shape, solved=solved,
        ramp=dict(plan=dict(ramp, firstYear=x), output=project(d, dict(ramp, firstYear=x))),
        special=dict(plan=keep3, year=3, solvedAmount=sp,
            output=project(d, dict(keep3, special=[dict(year=3, amount=sp)]))),
        specialTooLate=solve_special(d, keep, goals["threshold"], 10),
        delayRoof3=dict(input=delayed, plan=dict(shape, firstYear=solved["threshold"]["firstYear"]),
            output=project(delayed, dict(shape, firstYear=solved["threshold"]["firstYear"]))))
    # E: recorded actual, early (shift -2), one-off component, zero components
    e = dict(opening=10_000 * D, inflation=300, interest=0, components=[
        comp("Boiler", 9_000, 15, 2, shift=-2, actual=8_750_25), comp("Ramp (one-off)", 5_000, 10, 1, repeats=False)])
    pe = dict(FLAT, firstYear=2_000 * D)
    out["E_actual_and_one_off"] = dict(input=e, plan=pe, output=project(e, pe))
    z = dict(opening=0, inflation=300, interest=200, components=[])
    out["E_empty"] = dict(input=z, output=project(z, dict(FLAT, firstYear=0)))
    # F: lending checks
    cases = [("below", 240_000 * D, 24_000 * D, 0, 1500), ("same budget at 10%", 240_000 * D, 24_000 * D, 0, 1000),
             ("exactly 15%", 240_000 * D, 36_000 * D, 0, 1500), ("one cent short", 240_000 * D, 36_000 * D - 1, 0, 1500),
             ("passes only with exclusions", 240_000 * D, 34_000 * D, 24_000 * D, 1500),
             ("raise applied to first case", 240_000 * D + 14_117_65, 24_000 * D + 14_117_65, 0, 1500),
             ("no assessments", 0, 0, 0, 1500)]
    out["F_lending"] = [dict(name=n, assessments=p, reserve=q, exclusions=r, minBps=m, output=lending(p, q, r, m))
                        for n, p, q, r, m in cases]
    out["F_lending_floor"] = dict(operating=151_200 * D, minBps=1500, result=lending_floor(151_200 * D, 1500))
    # G: rounding primitives
    out["G_rounding"] = dict(
        halfUp=[dict(n=n, d=q, result=div_half_up(n, q)) for n, q in [(1, 2), (3, 2), (149, 100), (150, 100), (0, 7)]],
        grow=[dict(cents=k, bps=i, years=y, result=grow(k, i, y)) for k, i, y in
              [(18_500_000, 300, 6), (18_500_000, 300, 26), (1, 300, 29), (100_000_000_00, 1500, 29)]],
        perUnitMonthly=[dict(annual=v, weight=w, totalWeight=tw, result=per_unit_monthly(v, w, tw)) for v, w, tw in
              [(3_600_000, 1, 24), (3_600_001, 1, 24), (3_600_000, 525, 10_000)]])
    print(json.dumps(out, indent=1))


if __name__ == "__main__":
    main()
