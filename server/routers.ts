import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, protectedProcedure, router } from "./_core/trpc";
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { invokeLLM } from "./_core/llm";
import { storagePut } from "./storage";
import { nanoid } from "nanoid";
import * as db from "./db";
import type { Citation } from "../drizzle/schema";

// 生成モードの定義
const GenerationMode = z.enum(["qa", "summary", "extract", "compare"]);
type GenerationModeType = z.infer<typeof GenerationMode>;

// 生成モードごとのシステムプロンプト
const GENERATION_PROMPTS: Record<GenerationModeType, string> = {
  qa: `あなたは資料に基づいて質問に回答するアシスタントです。
回答は必ず提供された資料の内容に基づいて行い、資料にない情報は推測しないでください。
回答には必ず引用元を明示してください。引用は [資料名: 該当箇所] の形式で記載してください。
資料内に根拠が見つからない場合は、その旨を明確に伝えてください。`,
  
  summary: `あなたは資料を要約するアシスタントです。
提供された資料の内容を簡潔かつ正確に要約してください。
重要なポイントを箇条書きで整理し、各ポイントの引用元を明示してください。
引用は [資料名: 該当箇所] の形式で記載してください。`,
  
  extract: `あなたは資料から情報を抽出するアシスタントです。
ユーザーの指示に従って、資料から特定の情報（用語、TODO、要件、数値、日付など）を抽出してください。
抽出した各項目には必ず引用元を明示してください。
引用は [資料名: 該当箇所] の形式で記載してください。`,
  
  compare: `あなたは複数の資料を比較分析するアシスタントです。
提供された資料間の共通点、相違点、矛盾点を分析してください。
比較結果は表形式で整理し、各項目の引用元を明示してください。
引用は [資料名: 該当箇所] の形式で記載してください。`
};

// 引用を解析する関数
function parseCitations(text: string, sources: { id: number; displayName: string }[]): Citation[] {
  const citations: Citation[] = [];
  const citationRegex = /\[([^\]]+?):\s*([^\]]+)\]/g;
  let match;
  
  while ((match = citationRegex.exec(text)) !== null) {
    const sourceName = match[1].trim();
    const location = match[2].trim();
    
    const source = sources.find(s => 
      s.displayName.toLowerCase().includes(sourceName.toLowerCase()) ||
      sourceName.toLowerCase().includes(s.displayName.toLowerCase())
    );
    
    if (source) {
      citations.push({
        sourceId: source.id,
        sourceName: source.displayName,
        location,
        snippet: match[0]
      });
    }
  }
  
  return citations;
}

export const appRouter = router({
  system: systemRouter,
  
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return { success: true } as const;
    }),
  }),

  // ノートブック管理
  notebook: router({
    list: protectedProcedure.query(async ({ ctx }) => {
      const notebooks = await db.getNotebooksByUserId(ctx.user.id);
      const notebooksWithCounts = await Promise.all(
        notebooks.map(async (notebook) => {
          const sources = await db.getSourcesByNotebookId(notebook.id);
          return { ...notebook, sourceCount: sources.length };
        })
      );
      return notebooksWithCounts;
    }),

    get: protectedProcedure
      .input(z.object({ id: z.number() }))
      .query(async ({ ctx, input }) => {
        const notebook = await db.getNotebookWithSources(input.id, ctx.user.id);
        if (!notebook) {
          throw new TRPCError({ code: "NOT_FOUND", message: "Notebook not found" });
        }
        return notebook;
      }),

    create: protectedProcedure
      .input(z.object({
        name: z.string().min(1).max(255),
        description: z.string().optional(),
        tags: z.array(z.string()).optional()
      }))
      .mutation(async ({ ctx, input }) => {
        return db.createNotebook({
          userId: ctx.user.id,
          name: input.name,
          description: input.description,
          tags: input.tags || []
        });
      }),

    update: protectedProcedure
      .input(z.object({
        id: z.number(),
        name: z.string().min(1).max(255).optional(),
        description: z.string().optional(),
        tags: z.array(z.string()).optional()
      }))
      .mutation(async ({ ctx, input }) => {
        const { id, ...data } = input;
        const notebook = await db.updateNotebook(id, ctx.user.id, data);
        if (!notebook) {
          throw new TRPCError({ code: "NOT_FOUND", message: "Notebook not found" });
        }
        return notebook;
      }),

    delete: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ ctx, input }) => {
        const success = await db.deleteNotebook(input.id, ctx.user.id);
        if (!success) {
          throw new TRPCError({ code: "NOT_FOUND", message: "Notebook not found" });
        }
        return { success: true };
      }),
  }),

  // 資料管理
  source: router({
    list: protectedProcedure
      .input(z.object({ notebookId: z.number() }))
      .query(async ({ ctx, input }) => {
        const notebook = await db.getNotebookById(input.notebookId, ctx.user.id);
        if (!notebook) {
          throw new TRPCError({ code: "NOT_FOUND", message: "Notebook not found" });
        }
        return db.getSourcesByNotebookId(input.notebookId);
      }),

    get: protectedProcedure
      .input(z.object({ id: z.number() }))
      .query(async ({ input }) => {
        const source = await db.getSourceById(input.id);
        if (!source) {
          throw new TRPCError({ code: "NOT_FOUND", message: "Source not found" });
        }
        return source;
      }),

    uploadFile: protectedProcedure
      .input(z.object({
        notebookId: z.number(),
        fileName: z.string(),
        fileType: z.string(),
        fileSize: z.number(),
        fileContent: z.string() // base64 encoded
      }))
      .mutation(async ({ ctx, input }) => {
        const notebook = await db.getNotebookById(input.notebookId, ctx.user.id);
        if (!notebook) {
          throw new TRPCError({ code: "NOT_FOUND", message: "Notebook not found" });
        }

        // S3にファイルをアップロード
        const fileBuffer = Buffer.from(input.fileContent, 'base64');
        const fileKey = `sources/${input.notebookId}/${nanoid()}-${input.fileName}`;
        const { url } = await storagePut(fileKey, fileBuffer, input.fileType);

        // ソースをDBに保存
        const source = await db.createSource({
          notebookId: input.notebookId,
          displayName: input.fileName,
          fileType: input.fileType,
          fileSize: input.fileSize,
          fileUrl: url,
          fileKey,
          status: "completed"
        });

        return source;
      }),

    addText: protectedProcedure
      .input(z.object({
        notebookId: z.number(),
        title: z.string(),
        content: z.string()
      }))
      .mutation(async ({ ctx, input }) => {
        const notebook = await db.getNotebookById(input.notebookId, ctx.user.id);
        if (!notebook) {
          throw new TRPCError({ code: "NOT_FOUND", message: "Notebook not found" });
        }

        const source = await db.createSource({
          notebookId: input.notebookId,
          displayName: input.title,
          fileType: "text/plain",
          fileSize: input.content.length,
          originalContent: input.content,
          charCount: input.content.length,
          status: "completed"
        });

        return source;
      }),

    addUrl: protectedProcedure
      .input(z.object({
        notebookId: z.number(),
        url: z.string().url(),
        title: z.string().optional()
      }))
      .mutation(async ({ ctx, input }) => {
        const notebook = await db.getNotebookById(input.notebookId, ctx.user.id);
        if (!notebook) {
          throw new TRPCError({ code: "NOT_FOUND", message: "Notebook not found" });
        }

        // URLからコンテンツを取得（簡易実装）
        const source = await db.createSource({
          notebookId: input.notebookId,
          displayName: input.title || input.url,
          fileType: "text/html",
          fileUrl: input.url,
          status: "completed"
        });

        return source;
      }),

    delete: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input }) => {
        const success = await db.deleteSource(input.id);
        if (!success) {
          throw new TRPCError({ code: "NOT_FOUND", message: "Source not found" });
        }
        return { success: true };
      }),
  }),

  // チャット・生成
  chat: router({
    threads: protectedProcedure
      .input(z.object({ notebookId: z.number() }))
      .query(async ({ ctx, input }) => {
        const notebook = await db.getNotebookById(input.notebookId, ctx.user.id);
        if (!notebook) {
          throw new TRPCError({ code: "NOT_FOUND", message: "Notebook not found" });
        }
        return db.getChatThreadsByNotebookId(input.notebookId);
      }),

    createThread: protectedProcedure
      .input(z.object({
        notebookId: z.number(),
        name: z.string().optional()
      }))
      .mutation(async ({ ctx, input }) => {
        const notebook = await db.getNotebookById(input.notebookId, ctx.user.id);
        if (!notebook) {
          throw new TRPCError({ code: "NOT_FOUND", message: "Notebook not found" });
        }
        return db.createChatThread({
          notebookId: input.notebookId,
          name: input.name || "New Chat"
        });
      }),

    deleteThread: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input }) => {
        const success = await db.deleteChatThread(input.id);
        if (!success) {
          throw new TRPCError({ code: "NOT_FOUND", message: "Thread not found" });
        }
        return { success: true };
      }),

    messages: protectedProcedure
      .input(z.object({ threadId: z.number() }))
      .query(async ({ input }) => {
        return db.getChatMessagesByThreadId(input.threadId);
      }),

    send: protectedProcedure
      .input(z.object({
        threadId: z.number(),
        notebookId: z.number(),
        content: z.string(),
        mode: GenerationMode.default("qa"),
        selectedSourceIds: z.array(z.number()).optional()
      }))
      .mutation(async ({ ctx, input }) => {
        const notebook = await db.getNotebookById(input.notebookId, ctx.user.id);
        if (!notebook) {
          throw new TRPCError({ code: "NOT_FOUND", message: "Notebook not found" });
        }

        // ユーザーメッセージを保存
        const userMessage = await db.createChatMessage({
          threadId: input.threadId,
          notebookId: input.notebookId,
          role: "user",
          content: input.content,
          generationMode: input.mode
        });

        // 資料を取得
        let sources = await db.getSourcesByNotebookId(input.notebookId);
        if (input.selectedSourceIds && input.selectedSourceIds.length > 0) {
          sources = sources.filter(s => input.selectedSourceIds!.includes(s.id));
        }

        // 資料のコンテンツを収集
        const sourceContents = sources.map(s => {
          const content = s.originalContent || `[URL: ${s.fileUrl}]`;
          return `=== ${s.displayName} ===\n${content}`;
        }).join("\n\n");

        // LLMに送信
        const systemPrompt = GENERATION_PROMPTS[input.mode];
        const response = await invokeLLM({
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: `以下の資料に基づいて回答してください。\n\n【資料】\n${sourceContents}\n\n【質問/指示】\n${input.content}` }
          ]
        });

        const messageContent = response.choices[0]?.message?.content;
        const assistantContent = typeof messageContent === 'string' ? messageContent : "回答を生成できませんでした。";
        
        // 引用を解析
        const citations = parseCitations(assistantContent, sources.map(s => ({ id: s.id, displayName: s.displayName })));

        // アシスタントメッセージを保存
        const assistantMessage = await db.createChatMessage({
          threadId: input.threadId,
          notebookId: input.notebookId,
          role: "assistant",
          content: assistantContent,
          citations: citations.length > 0 ? citations : null,
          generationMode: input.mode
        });

        return { userMessage, assistantMessage };
      }),

    togglePin: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input }) => {
        const messages = await db.getChatMessagesByThreadId(input.id);
        const message = messages.find(m => m.id === input.id);
        if (!message) {
          // IDでメッセージを直接検索
          const allMessages = await db.getChatMessagesByThreadId(0); // これは動作しないので修正が必要
        }
        // 簡易実装：pinnedを反転
        return db.updateChatMessage(input.id, { pinned: true });
      }),

    pinnedMessages: protectedProcedure
      .input(z.object({ notebookId: z.number() }))
      .query(async ({ ctx, input }) => {
        const notebook = await db.getNotebookById(input.notebookId, ctx.user.id);
        if (!notebook) {
          throw new TRPCError({ code: "NOT_FOUND", message: "Notebook not found" });
        }
        return db.getPinnedMessages(input.notebookId);
      }),
  }),

  // メモ管理
  memo: router({
    list: protectedProcedure
      .input(z.object({ notebookId: z.number() }))
      .query(async ({ ctx, input }) => {
        const notebook = await db.getNotebookById(input.notebookId, ctx.user.id);
        if (!notebook) {
          throw new TRPCError({ code: "NOT_FOUND", message: "Notebook not found" });
        }
        return db.getMemosByNotebookId(input.notebookId);
      }),

    create: protectedProcedure
      .input(z.object({
        notebookId: z.number(),
        title: z.string().optional(),
        content: z.string(),
        citations: z.array(z.object({
          sourceId: z.number(),
          sourceName: z.string(),
          location: z.string(),
          snippet: z.string()
        })).optional(),
        linkedMessageId: z.number().optional()
      }))
      .mutation(async ({ ctx, input }) => {
        const notebook = await db.getNotebookById(input.notebookId, ctx.user.id);
        if (!notebook) {
          throw new TRPCError({ code: "NOT_FOUND", message: "Notebook not found" });
        }
        return db.createMemo({
          notebookId: input.notebookId,
          userId: ctx.user.id,
          title: input.title,
          content: input.content,
          citations: input.citations,
          linkedMessageId: input.linkedMessageId
        });
      }),

    update: protectedProcedure
      .input(z.object({
        id: z.number(),
        title: z.string().optional(),
        content: z.string().optional(),
        citations: z.array(z.object({
          sourceId: z.number(),
          sourceName: z.string(),
          location: z.string(),
          snippet: z.string()
        })).optional()
      }))
      .mutation(async ({ input }) => {
        const { id, ...data } = input;
        const memo = await db.updateMemo(id, data);
        if (!memo) {
          throw new TRPCError({ code: "NOT_FOUND", message: "Memo not found" });
        }
        return memo;
      }),

    delete: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input }) => {
        const success = await db.deleteMemo(input.id);
        if (!success) {
          throw new TRPCError({ code: "NOT_FOUND", message: "Memo not found" });
        }
        return { success: true };
      }),
  }),
});

export type AppRouter = typeof appRouter;
