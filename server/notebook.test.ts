import { describe, expect, it } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

type AuthenticatedUser = NonNullable<TrpcContext["user"]>;

function createAuthContext(): TrpcContext {
  const user: AuthenticatedUser = {
    id: 1,
    openId: "test-user-123",
    email: "test@example.com",
    name: "Test User",
    loginMethod: "manus",
    role: "user",
    createdAt: new Date(),
    updatedAt: new Date(),
    lastSignedIn: new Date(),
  };

  return {
    user,
    req: {
      protocol: "https",
      headers: {},
    } as TrpcContext["req"],
    res: {
      clearCookie: () => {},
    } as TrpcContext["res"],
  };
}

function createUnauthContext(): TrpcContext {
  return {
    user: null,
    req: {
      protocol: "https",
      headers: {},
    } as TrpcContext["req"],
    res: {
      clearCookie: () => {},
    } as TrpcContext["res"],
  };
}

describe("notebook router", () => {
  describe("notebook.list", () => {
    it("returns empty array for authenticated user with no notebooks", async () => {
      const ctx = createAuthContext();
      const caller = appRouter.createCaller(ctx);
      
      const result = await caller.notebook.list();
      
      expect(Array.isArray(result)).toBe(true);
    });

    it("throws UNAUTHORIZED for unauthenticated user", async () => {
      const ctx = createUnauthContext();
      const caller = appRouter.createCaller(ctx);
      
      await expect(caller.notebook.list()).rejects.toThrow();
    });
  });

  describe("notebook.create", () => {
    it("creates a notebook with valid input", async () => {
      const ctx = createAuthContext();
      const caller = appRouter.createCaller(ctx);
      
      const result = await caller.notebook.create({
        name: "Test Notebook",
        description: "A test notebook",
        tags: ["test", "sample"]
      });
      
      expect(result).toBeDefined();
      expect(result.name).toBe("Test Notebook");
      expect(result.description).toBe("A test notebook");
      expect(result.userId).toBe(1);
    });

    it("throws error for empty name", async () => {
      const ctx = createAuthContext();
      const caller = appRouter.createCaller(ctx);
      
      await expect(caller.notebook.create({
        name: "",
        description: "Test"
      })).rejects.toThrow();
    });
  });

  describe("notebook.get", () => {
    it("returns NOT_FOUND for non-existent notebook", async () => {
      const ctx = createAuthContext();
      const caller = appRouter.createCaller(ctx);
      
      await expect(caller.notebook.get({ id: 99999 })).rejects.toThrow("Notebook not found");
    });
  });

  describe("notebook.delete", () => {
    it("returns NOT_FOUND for non-existent notebook", async () => {
      const ctx = createAuthContext();
      const caller = appRouter.createCaller(ctx);
      
      await expect(caller.notebook.delete({ id: 99999 })).rejects.toThrow("Notebook not found");
    });
  });
});

describe("source router", () => {
  describe("source.addText", () => {
    it("throws NOT_FOUND for non-existent notebook", async () => {
      const ctx = createAuthContext();
      const caller = appRouter.createCaller(ctx);
      
      await expect(caller.source.addText({
        notebookId: 99999,
        title: "Test Source",
        content: "Test content"
      })).rejects.toThrow("Notebook not found");
    });
  });
});

describe("chat router", () => {
  describe("chat.threads", () => {
    it("throws NOT_FOUND for non-existent notebook", async () => {
      const ctx = createAuthContext();
      const caller = appRouter.createCaller(ctx);
      
      await expect(caller.chat.threads({ notebookId: 99999 })).rejects.toThrow("Notebook not found");
    });
  });
});

describe("memo router", () => {
  describe("memo.list", () => {
    it("throws NOT_FOUND for non-existent notebook", async () => {
      const ctx = createAuthContext();
      const caller = appRouter.createCaller(ctx);
      
      await expect(caller.memo.list({ notebookId: 99999 })).rejects.toThrow("Notebook not found");
    });
  });

  describe("memo.delete", () => {
    it("throws NOT_FOUND for non-existent memo", async () => {
      const ctx = createAuthContext();
      const caller = appRouter.createCaller(ctx);
      
      await expect(caller.memo.delete({ id: 99999 })).rejects.toThrow("Memo not found");
    });
  });
});
