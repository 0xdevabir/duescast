import { randomUUID } from "node:crypto";
import { index, integer, primaryKey, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

/** Money is integer cents, rates are integer basis points, times are UTC. */
const id = () => text("id").primaryKey().$defaultFn(() => randomUUID());
const createdAt = () => integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date());
const associationId = () =>
  text("association_id").notNull().references(() => associations.id, { onDelete: "cascade" });

export const users = sqliteTable("users", {
  id: id(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  createdAt: createdAt(),
});

export const sessions = sqliteTable(
  "sessions",
  {
    idHash: text("id_hash").primaryKey(),
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("sessions_user").on(t.userId)],
);

export const loginAttempts = sqliteTable(
  "login_attempts",
  {
    id: id(),
    emailHash: text("email_hash").notNull(),
    attemptedAt: integer("attempted_at", { mode: "timestamp_ms" }).notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("login_attempts_email").on(t.emailHash, t.attemptedAt)],
);

export const associations = sqliteTable(
  "associations",
  {
    id: id(),
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    state: text("state").notNull(),
    unitCount: integer("unit_count").notNull(),
    inLargerDevelopment: integer("in_larger_development", { mode: "boolean" }).notNull().default(false),
    startFy: integer("start_fy").notNull(),
    openingBalance: integer("opening_balance").notNull(),
    /** Yearly regular assessments WITHOUT the reserve part. */
    operatingAssessments: integer("operating_assessments").notNull(),
    reserveContribution: integer("reserve_contribution").notNull(),
    excludableIncome: integer("excludable_income").notNull().default(0),
    inflationBps: integer("inflation_bps").notNull(),
    interestBps: integer("interest_bps").notNull(),
    goalJson: text("goal_json"),
    isDemo: integer("is_demo", { mode: "boolean" }).notNull().default(false),
    createdAt: createdAt(),
  },
  (t) => [index("associations_user").on(t.userId)],
);

export const unitGroups = sqliteTable(
  "unit_groups",
  {
    id: id(),
    associationId: associationId(),
    label: text("label").notNull(),
    count: integer("count").notNull(),
    weight: integer("weight").notNull(),
    sort: integer("sort").notNull().default(0),
    createdAt: createdAt(),
  },
  (t) => [index("unit_groups_association").on(t.associationId)],
);

export const components = sqliteTable(
  "components",
  {
    id: id(),
    associationId: associationId(),
    name: text("name").notNull(),
    category: text("category").notNull(),
    quantityMilli: integer("quantity_milli").notNull(),
    unitCost: integer("unit_cost").notNull(),
    usefulLife: integer("useful_life").notNull(),
    nextDueFy: integer("next_due_fy").notNull(),
    repeats: integer("repeats", { mode: "boolean" }).notNull().default(true),
    costSource: text("cost_source", { enum: ["example", "quote", "invoice", "professional"] }).notNull(),
    isExample: integer("is_example", { mode: "boolean" }).notNull().default(false),
    note: text("note").notNull().default(""),
    sort: integer("sort").notNull().default(0),
    createdAt: createdAt(),
  },
  (t) => [index("components_association").on(t.associationId)],
);

export const completedProjects = sqliteTable(
  "completed_projects",
  {
    id: id(),
    associationId: associationId(),
    /** Kept when the component is deleted, so the history stays readable. */
    componentId: text("component_id").references(() => components.id, { onDelete: "set null" }),
    componentName: text("component_name").notNull(),
    fiscalYear: integer("fiscal_year").notNull(),
    actualCost: integer("actual_cost").notNull(),
    note: text("note").notNull().default(""),
    /** The due year this record replaced, so a mistaken record can be undone. */
    replacedDueFy: integer("replaced_due_fy"),
    createdAt: createdAt(),
  },
  (t) => [
    index("completed_projects_association").on(t.associationId),
    uniqueIndex("completed_projects_once_a_year").on(t.componentId, t.fiscalYear),
  ],
);

export const scenarios = sqliteTable(
  "scenarios",
  {
    id: id(),
    associationId: associationId(),
    name: text("name").notNull(),
    kind: text("kind", { enum: ["keep", "gradual", "special", "delay"] }).notNull(),
    firstYear: integer("first_year").notNull(),
    increaseBps: integer("increase_bps").notNull(),
    rampYears: integer("ramp_years").notNull(),
    thereafterBps: integer("thereafter_bps").notNull(),
    /** [{ fy, amount }] */
    specialJson: text("special_json").notNull().default("[]"),
    /** { [componentId]: years delayed } */
    shiftsJson: text("shifts_json").notNull().default("{}"),
    isProposal: integer("is_proposal", { mode: "boolean" }).notNull().default(false),
    createdAt: createdAt(),
  },
  (t) => [index("scenarios_association").on(t.associationId)],
);

export const lendingOverrides = sqliteTable(
  "lending_overrides",
  {
    associationId: associationId(),
    agency: text("agency", { enum: ["fannie_mae", "freddie_mac"] }).notNull(),
    minBps: integer("min_bps").notNull(),
    effectiveFrom: text("effective_from").notNull(),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.associationId, t.agency] })],
);

export const proposals = sqliteTable(
  "proposals",
  {
    id: id(),
    associationId: associationId(),
    /** Set when published. */
    token: text("token").unique(),
    title: text("title").notNull(),
    message: text("message").notNull().default(""),
    snapshotJson: text("snapshot_json"),
    publishedAt: integer("published_at", { mode: "timestamp_ms" }),
    revokedAt: integer("revoked_at", { mode: "timestamp_ms" }),
    createdAt: createdAt(),
  },
  (t) => [index("proposals_association").on(t.associationId)],
);

export const planVersions = sqliteTable(
  "plan_versions",
  {
    id: id(),
    associationId: associationId(),
    adoptedOn: text("adopted_on").notNull(),
    note: text("note").notNull().default(""),
    snapshotJson: text("snapshot_json").notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("plan_versions_association").on(t.associationId)],
);
