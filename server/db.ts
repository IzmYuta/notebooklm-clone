import { eq, desc, and } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { 
  InsertUser, users, 
  notebooks, InsertNotebook, Notebook,
  sources, InsertSource, Source,
  chatThreads, InsertChatThread, ChatThread,
  chatMessages, InsertChatMessage, ChatMessage,
  memos, InsertMemo, Memo
} from "../drizzle/schema";
import { ENV } from './_core/env';

let _db: ReturnType<typeof drizzle> | null = null;

export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = drizzle(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

// ========== User Functions ==========
export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) {
    throw new Error("User openId is required for upsert");
  }

  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot upsert user: database not available");
    return;
  }

  try {
    const values: InsertUser = { openId: user.openId };
    const updateSet: Record<string, unknown> = {};

    const textFields = ["name", "email", "loginMethod"] as const;
    type TextField = (typeof textFields)[number];

    const assignNullable = (field: TextField) => {
      const value = user[field];
      if (value === undefined) return;
      const normalized = value ?? null;
      values[field] = normalized;
      updateSet[field] = normalized;
    };

    textFields.forEach(assignNullable);

    if (user.lastSignedIn !== undefined) {
      values.lastSignedIn = user.lastSignedIn;
      updateSet.lastSignedIn = user.lastSignedIn;
    }
    if (user.role !== undefined) {
      values.role = user.role;
      updateSet.role = user.role;
    } else if (user.openId === ENV.ownerOpenId) {
      values.role = 'admin';
      updateSet.role = 'admin';
    }

    if (!values.lastSignedIn) {
      values.lastSignedIn = new Date();
    }

    if (Object.keys(updateSet).length === 0) {
      updateSet.lastSignedIn = new Date();
    }

    await db.insert(users).values(values).onDuplicateKeyUpdate({ set: updateSet });
  } catch (error) {
    console.error("[Database] Failed to upsert user:", error);
    throw error;
  }
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

// ========== Notebook Functions ==========
export async function createNotebook(data: InsertNotebook): Promise<Notebook> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  const result = await db.insert(notebooks).values(data);
  const insertId = result[0].insertId;
  const [notebook] = await db.select().from(notebooks).where(eq(notebooks.id, insertId));
  return notebook;
}

export async function getNotebooksByUserId(userId: number): Promise<Notebook[]> {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(notebooks).where(eq(notebooks.userId, userId)).orderBy(desc(notebooks.updatedAt));
}

export async function getNotebookById(id: number, userId: number): Promise<Notebook | undefined> {
  const db = await getDb();
  if (!db) return undefined;
  const [notebook] = await db.select().from(notebooks).where(and(eq(notebooks.id, id), eq(notebooks.userId, userId)));
  return notebook;
}

export async function updateNotebook(id: number, userId: number, data: Partial<InsertNotebook>): Promise<Notebook | undefined> {
  const db = await getDb();
  if (!db) return undefined;
  await db.update(notebooks).set(data).where(and(eq(notebooks.id, id), eq(notebooks.userId, userId)));
  return getNotebookById(id, userId);
}

export async function deleteNotebook(id: number, userId: number): Promise<boolean> {
  const db = await getDb();
  if (!db) return false;
  const result = await db.delete(notebooks).where(and(eq(notebooks.id, id), eq(notebooks.userId, userId)));
  return result[0].affectedRows > 0;
}

// ========== Source Functions ==========
export async function createSource(data: InsertSource): Promise<Source> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  const result = await db.insert(sources).values(data);
  const insertId = result[0].insertId;
  const [source] = await db.select().from(sources).where(eq(sources.id, insertId));
  return source;
}

export async function getSourcesByNotebookId(notebookId: number): Promise<Source[]> {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(sources).where(eq(sources.notebookId, notebookId)).orderBy(desc(sources.createdAt));
}

export async function getSourceById(id: number): Promise<Source | undefined> {
  const db = await getDb();
  if (!db) return undefined;
  const [source] = await db.select().from(sources).where(eq(sources.id, id));
  return source;
}

export async function updateSource(id: number, data: Partial<InsertSource>): Promise<Source | undefined> {
  const db = await getDb();
  if (!db) return undefined;
  await db.update(sources).set(data).where(eq(sources.id, id));
  return getSourceById(id);
}

export async function deleteSource(id: number): Promise<boolean> {
  const db = await getDb();
  if (!db) return false;
  const result = await db.delete(sources).where(eq(sources.id, id));
  return result[0].affectedRows > 0;
}

// ========== Chat Thread Functions ==========
export async function createChatThread(data: InsertChatThread): Promise<ChatThread> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  const result = await db.insert(chatThreads).values(data);
  const insertId = result[0].insertId;
  const [thread] = await db.select().from(chatThreads).where(eq(chatThreads.id, insertId));
  return thread;
}

export async function getChatThreadsByNotebookId(notebookId: number): Promise<ChatThread[]> {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(chatThreads).where(eq(chatThreads.notebookId, notebookId)).orderBy(desc(chatThreads.updatedAt));
}

export async function getChatThreadById(id: number): Promise<ChatThread | undefined> {
  const db = await getDb();
  if (!db) return undefined;
  const [thread] = await db.select().from(chatThreads).where(eq(chatThreads.id, id));
  return thread;
}

export async function updateChatThread(id: number, data: Partial<InsertChatThread>): Promise<ChatThread | undefined> {
  const db = await getDb();
  if (!db) return undefined;
  await db.update(chatThreads).set(data).where(eq(chatThreads.id, id));
  return getChatThreadById(id);
}

export async function deleteChatThread(id: number): Promise<boolean> {
  const db = await getDb();
  if (!db) return false;
  await db.delete(chatMessages).where(eq(chatMessages.threadId, id));
  const result = await db.delete(chatThreads).where(eq(chatThreads.id, id));
  return result[0].affectedRows > 0;
}

// ========== Chat Message Functions ==========
export async function createChatMessage(data: InsertChatMessage): Promise<ChatMessage> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  const result = await db.insert(chatMessages).values(data);
  const insertId = result[0].insertId;
  const [message] = await db.select().from(chatMessages).where(eq(chatMessages.id, insertId));
  return message;
}

export async function getChatMessagesByThreadId(threadId: number): Promise<ChatMessage[]> {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(chatMessages).where(eq(chatMessages.threadId, threadId)).orderBy(chatMessages.createdAt);
}

export async function updateChatMessage(id: number, data: Partial<InsertChatMessage>): Promise<ChatMessage | undefined> {
  const db = await getDb();
  if (!db) return undefined;
  await db.update(chatMessages).set(data).where(eq(chatMessages.id, id));
  const [message] = await db.select().from(chatMessages).where(eq(chatMessages.id, id));
  return message;
}

export async function getPinnedMessages(notebookId: number): Promise<ChatMessage[]> {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(chatMessages).where(and(eq(chatMessages.notebookId, notebookId), eq(chatMessages.pinned, true))).orderBy(desc(chatMessages.createdAt));
}

// ========== Memo Functions ==========
export async function createMemo(data: InsertMemo): Promise<Memo> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  const result = await db.insert(memos).values(data);
  const insertId = result[0].insertId;
  const [memo] = await db.select().from(memos).where(eq(memos.id, insertId));
  return memo;
}

export async function getMemosByNotebookId(notebookId: number): Promise<Memo[]> {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(memos).where(eq(memos.notebookId, notebookId)).orderBy(desc(memos.updatedAt));
}

export async function getMemoById(id: number): Promise<Memo | undefined> {
  const db = await getDb();
  if (!db) return undefined;
  const [memo] = await db.select().from(memos).where(eq(memos.id, id));
  return memo;
}

export async function updateMemo(id: number, data: Partial<InsertMemo>): Promise<Memo | undefined> {
  const db = await getDb();
  if (!db) return undefined;
  await db.update(memos).set(data).where(eq(memos.id, id));
  return getMemoById(id);
}

export async function deleteMemo(id: number): Promise<boolean> {
  const db = await getDb();
  if (!db) return false;
  const result = await db.delete(memos).where(eq(memos.id, id));
  return result[0].affectedRows > 0;
}

// ========== Utility Functions ==========
export async function getNotebookWithSources(notebookId: number, userId: number) {
  const notebook = await getNotebookById(notebookId, userId);
  if (!notebook) return null;
  
  const notebookSources = await getSourcesByNotebookId(notebookId);
  const threads = await getChatThreadsByNotebookId(notebookId);
  
  return {
    ...notebook,
    sources: notebookSources,
    threads,
    sourceCount: notebookSources.length
  };
}
