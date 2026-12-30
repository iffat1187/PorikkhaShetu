import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

const time = (name: string) => timestamp(name, { withTimezone: true });
const id = () => uuid("id").primaryKey().defaultRandom();

export const roleEnum = pgEnum("role", ["STUDENT", "SCRIBE", "OFFICER", "COORDINATOR", "ADMIN"]);
export const levelEnum = pgEnum("student_level", ["SSC", "HSC", "UNIVERSITY"]);
export const kindEnum = pgEnum("nomination_kind", ["MAIN", "STANDBY"]);
export const responseEnum = pgEnum("nomination_response", ["INVITED", "ACCEPTED", "DECLINED", "WITHDRAWN"]);
export const approvalEnum = pgEnum("nomination_approval", ["PENDING", "APPROVED", "REJECTED"]);
export const checkStateEnum = pgEnum("check_state", ["OPEN", "MISMATCH", "MATCHED", "CONFIRMED", "CLOSED"]);
export const sideEnum = pgEnum("check_side", ["STUDENT", "SCRIBE"]);
export const fieldEnum = pgEnum("check_field", ["date", "startTime", "centre", "room", "meetingPoint"]);

export type MeetingPoint = { id: string; name: string };

export const centres = pgTable("centre", {
  id: id(),
  name: text("name").notNull(),
  city: text("city").notNull(),
  meetingPoints: jsonb("meeting_points").$type<MeetingPoint[]>().notNull(),
});

export const users = pgTable("app_user", {
  id: id(),
  role: roleEnum("role").notNull(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  /** Set for coordinators only: the one centre they may see. */
  centreId: uuid("centre_id").references(() => centres.id),
});

export const studentProfiles = pgTable("student_profile", {
  userId: uuid("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
  level: levelEnum("level").notNull(),
  institution: text("institution").notNull(),
});

export const scribeProfiles = pgTable("scribe_profile", {
  userId: uuid("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
  currentClass: integer("current_class").notNull(),
  languages: text("languages").array().notNull(),
  subjects: text("subjects").array().notNull(),
});

export const busyBlocks = pgTable(
  "busy_block",
  {
    id: id(),
    scribeId: uuid("scribe_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    startsAt: time("starts_at").notNull(),
    endsAt: time("ends_at").notNull(),
    label: text("label").notNull(),
  },
  (t) => [index("busy_block_scribe_idx").on(t.scribeId), check("busy_block_order", sql`${t.endsAt} > ${t.startsAt}`)],
);

export const papers = pgTable(
  "paper",
  {
    id: id(),
    studentId: uuid("student_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    subject: text("subject").notNull(),
    startsAt: time("starts_at").notNull(),
    endsAt: time("ends_at").notNull(),
    extraMinutes: integer("extra_minutes").notNull(),
    centreId: uuid("centre_id").notNull().references(() => centres.id),
    room: text("room").notNull(),
  },
  (t) => [
    index("paper_student_idx").on(t.studentId),
    index("paper_centre_start_idx").on(t.centreId, t.startsAt),
    check("paper_order", sql`${t.endsAt} > ${t.startsAt}`),
    check("paper_extra_minutes", sql`${t.extraMinutes} between 0 and 180`),
  ],
);

export const nominations = pgTable(
  "nomination",
  {
    id: id(),
    paperId: uuid("paper_id").notNull().references(() => papers.id, { onDelete: "cascade" }),
    scribeId: uuid("scribe_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    kind: kindEnum("kind").notNull(),
    response: responseEnum("response").notNull().default("INVITED"),
    approval: approvalEnum("approval").notNull().default("PENDING"),
    reason: text("reason"),
    decidedById: uuid("decided_by_id").references(() => users.id),
    decidedAt: time("decided_at"),
    /** Set when the student asks this standby to take over. */
    activatedAt: time("activated_at"),
    createdAt: time("created_at").notNull().defaultNow(),
  },
  (t) => [
    index("nomination_scribe_idx").on(t.scribeId),
    uniqueIndex("nomination_one_live_per_place")
      .on(t.paperId, t.kind)
      .where(sql`response in ('INVITED', 'ACCEPTED') and approval <> 'REJECTED' and activated_at is null`),
    uniqueIndex("nomination_one_live_per_scribe")
      .on(t.paperId, t.scribeId)
      .where(sql`response in ('INVITED', 'ACCEPTED') and approval <> 'REJECTED'`),
    check("nomination_decision_has_reason", sql`${t.approval} = 'PENDING' or ${t.reason} is not null`),
  ],
);

export const checks = pgTable(
  "plan_check",
  {
    id: id(),
    nominationId: uuid("nomination_id").notNull().references(() => nominations.id, { onDelete: "cascade" }),
    version: integer("version").notNull().default(1),
    state: checkStateEnum("state").notNull().default("OPEN"),
    /** Items open for a new answer after a mismatch. Empty means all five. */
    reopenedFields: fieldEnum("reopened_fields").array().notNull().default(sql`'{}'`),
    studentSubmittedAt: time("student_submitted_at"),
    scribeSubmittedAt: time("scribe_submitted_at"),
  },
  (t) => [
    uniqueIndex("plan_check_version").on(t.nominationId, t.version),
    uniqueIndex("plan_check_one_live").on(t.nominationId).where(sql`state <> 'CLOSED'`),
  ],
);

export const checkAnswers = pgTable(
  "check_answer",
  {
    checkId: uuid("check_id").notNull().references(() => checks.id, { onDelete: "cascade" }),
    side: sideEnum("side").notNull(),
    field: fieldEnum("field").notNull(),
    value: text("value").notNull(),
    submittedAt: time("submitted_at").notNull(),
  },
  (t) => [primaryKey({ columns: [t.checkId, t.side, t.field] })],
);

export const confirmations = pgTable(
  "confirmation",
  {
    checkId: uuid("check_id").notNull().references(() => checks.id, { onDelete: "cascade" }),
    side: sideEnum("side").notNull(),
    confirmedAt: time("confirmed_at").notNull(),
  },
  (t) => [primaryKey({ columns: [t.checkId, t.side] })],
);

export const arrivals = pgTable("arrival", {
  id: id(),
  nominationId: uuid("nomination_id").notNull().unique().references(() => nominations.id, { onDelete: "cascade" }),
  coordinatorId: uuid("coordinator_id").notNull().references(() => users.id),
  idChecked: boolean("id_checked").notNull(),
  arrivedAt: time("arrived_at").notNull(),
});

export const notifications = pgTable(
  "notification",
  {
    id: id(),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    text: text("text").notNull(),
    link: text("link"),
    createdAt: time("created_at").notNull().defaultNow(),
    readAt: time("read_at"),
  },
  (t) => [index("notification_user_idx").on(t.userId, t.createdAt)],
);

export const settings = pgTable("setting", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});

export const loginAttempts = pgTable(
  "login_attempt",
  {
    id: id(),
    email: text("email").notNull(),
    addressHash: text("address_hash").notNull(),
    createdAt: time("created_at").notNull(),
  },
  (t) => [index("login_attempt_idx").on(t.email, t.addressHash, t.createdAt)],
);
