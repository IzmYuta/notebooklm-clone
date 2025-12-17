import { int, mysqlEnum, mysqlTable, text, timestamp, varchar, json, boolean } from "drizzle-orm/mysql-core";

// ユーザーテーブル（認証用）
export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

// ノートブックテーブル
export const notebooks = mysqlTable("notebooks", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  name: varchar("name", { length: 255 }).notNull(),
  description: text("description"),
  tags: json("tags").$type<string[]>(),
  fileSearchStoreName: varchar("fileSearchStoreName", { length: 255 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Notebook = typeof notebooks.$inferSelect;
export type InsertNotebook = typeof notebooks.$inferInsert;

// 資料（ソース）テーブル
export const sources = mysqlTable("sources", {
  id: int("id").autoincrement().primaryKey(),
  notebookId: int("notebookId").notNull(),
  displayName: varchar("displayName", { length: 255 }).notNull(),
  fileType: varchar("fileType", { length: 50 }).notNull(),
  fileSize: int("fileSize"),
  fileUrl: text("fileUrl"),
  fileKey: varchar("fileKey", { length: 512 }),
  originalContent: text("originalContent"),
  status: mysqlEnum("status", ["processing", "completed", "failed"]).default("processing").notNull(),
  pageCount: int("pageCount"),
  charCount: int("charCount"),
  tags: json("tags").$type<string[]>(),
  customMetadata: json("customMetadata").$type<Record<string, unknown>>(),
  errorMessage: text("errorMessage"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Source = typeof sources.$inferSelect;
export type InsertSource = typeof sources.$inferInsert;

// チャットスレッドテーブル
export const chatThreads = mysqlTable("chatThreads", {
  id: int("id").autoincrement().primaryKey(),
  notebookId: int("notebookId").notNull(),
  name: varchar("name", { length: 255 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type ChatThread = typeof chatThreads.$inferSelect;
export type InsertChatThread = typeof chatThreads.$inferInsert;

// チャットメッセージテーブル
export const chatMessages = mysqlTable("chatMessages", {
  id: int("id").autoincrement().primaryKey(),
  threadId: int("threadId").notNull(),
  notebookId: int("notebookId").notNull(),
  role: mysqlEnum("role", ["user", "assistant"]).notNull(),
  content: text("content").notNull(),
  citations: json("citations").$type<Citation[]>(),
  generationMode: varchar("generationMode", { length: 50 }),
  pinned: boolean("pinned"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type ChatMessage = typeof chatMessages.$inferSelect;
export type InsertChatMessage = typeof chatMessages.$inferInsert;

// 引用型定義
export interface Citation {
  sourceId: number;
  sourceName: string;
  location: string;
  snippet: string;
  pageNumber?: number;
  startIndex?: number;
  endIndex?: number;
}

// メモテーブル
export const memos = mysqlTable("memos", {
  id: int("id").autoincrement().primaryKey(),
  notebookId: int("notebookId").notNull(),
  userId: int("userId").notNull(),
  title: varchar("title", { length: 255 }),
  content: text("content").notNull(),
  citations: json("citations").$type<Citation[]>(),
  linkedMessageId: int("linkedMessageId"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Memo = typeof memos.$inferSelect;
export type InsertMemo = typeof memos.$inferInsert;
