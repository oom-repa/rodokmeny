import { date, jsonb, pgTable, smallint, text, timestamp, uuid } from "drizzle-orm/pg-core";

// Zrcadlí migrations/*.sql – tabulky se zakládají migracemi, ne Drizzlem.

export const persons = pgTable("persons", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: text("user_id").notNull(),
  givenName: text("given_name").notNull().default(""),
  surname: text("surname").notNull().default(""),
  birthSurname: text("birth_surname"),
  sex: text("sex").notNull().default("U"),
  birthDate: date("birth_date"),
  birthPrecision: text("birth_precision").notNull().default("exact"),
  birthPlace: text("birth_place"),
  deathDate: date("death_date"),
  deathPrecision: text("death_precision").notNull().default("exact"),
  deathPlace: text("death_place"),
  occupation: text("occupation"),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const partnerships = pgTable("partnerships", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: text("user_id").notNull(),
  person1Id: uuid("person1_id").notNull(),
  person2Id: uuid("person2_id").notNull(),
  type: text("type").notNull().default("marriage"),
  weddingDate: date("wedding_date"),
  weddingPrecision: text("wedding_precision").notNull().default("exact"),
  weddingPlace: text("wedding_place"),
  divorceDate: date("divorce_date"),
  divorcePrecision: text("divorce_precision").notNull().default("exact"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const parentChild = pgTable("parent_child", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: text("user_id").notNull(),
  parentId: uuid("parent_id").notNull(),
  childId: uuid("child_id").notNull(),
  partnershipId: uuid("partnership_id"),
  type: text("type").notNull().default("biological"),
});

export const godparents = pgTable("godparents", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: text("user_id").notNull(),
  godparentId: uuid("godparent_id").notNull(),
  godchildId: uuid("godchild_id").notNull(),
});

export const photos = pgTable("photos", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: text("user_id").notNull(),
  personId: uuid("person_id").notNull(),
  storageKey: text("storage_key").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const feedback = pgTable("feedback", {
  id: uuid("id").primaryKey().defaultRandom(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  kind: text("kind").notNull(),
  message: text("message").notNull().default(""),
  who: text("who"),
  ref: text("ref"),
  rating: smallint("rating"),
  question: text("question"),
  attachment: text("attachment"),
  userId: text("user_id"),
  account: text("account"),
  role: text("role"),
  version: text("version"),
  context: jsonb("context").notNull().default({}),
  issueUrl: text("issue_url"),
});
