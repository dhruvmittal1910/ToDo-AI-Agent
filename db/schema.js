import { integer, pgTable, varchar,timestamp,text } from "drizzle-orm/pg-core";

// create todo table
export const todosTable = pgTable("todos", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  todo: text().notNull(),
  created_at: timestamp("created_at").defaultNow(),
  updated_at: timestamp("updated_at").$onUpdate(()=>new Date())
});

