import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { trpc } from "@/lib/trpc";
import { getLoginUrl } from "@/const";
import { BookOpen, Loader2, ArrowLeft, PanelRightClose, PanelRightOpen, StickyNote, Quote } from "lucide-react";
import { useState, useEffect } from "react";
import { useLocation, useParams } from "wouter";
import SourcePanel from "@/components/SourcePanel";
import ChatPanel from "@/components/ChatPanel";
import CitationPanel from "@/components/CitationPanel";
import MemoPanel from "@/components/MemoPanel";
import type { Citation } from "../../../drizzle/schema";

export default function NotebookWorkspace() {
  const { id } = useParams<{ id: string }>();
  const notebookId = parseInt(id || "0");
  const { isAuthenticated, loading: authLoading } = useAuth();
  const [, setLocation] = useLocation();
  const [showCitationPanel, setShowCitationPanel] = useState(true);
  const [activeRightPanel, setActiveRightPanel] = useState<"citation" | "memo">("citation");
  const [selectedCitations, setSelectedCitations] = useState<Citation[]>([]);
  const [activeThreadId, setActiveThreadId] = useState<number | null>(null);

  const { data: notebook, isLoading, error } = trpc.notebook.get.useQuery(
    { id: notebookId },
    { enabled: isAuthenticated && notebookId > 0 }
  );

  const { data: memos } = trpc.memo.list.useQuery(
    { notebookId },
    { enabled: isAuthenticated && notebookId > 0 }
  );

  // スレッドが存在しない場合は作成
  const createThreadMutation = trpc.chat.createThread.useMutation();
  const utils = trpc.useUtils();

  useEffect(() => {
    if (notebook && notebook.threads && notebook.threads.length === 0 && !activeThreadId) {
      createThreadMutation.mutate(
        { notebookId, name: "New Chat" },
        {
          onSuccess: (thread) => {
            setActiveThreadId(thread.id);
            utils.notebook.get.invalidate({ id: notebookId });
          }
        }
      );
    } else if (notebook && notebook.threads && notebook.threads.length > 0 && !activeThreadId) {
      setActiveThreadId(notebook.threads[0].id);
    }
  }, [notebook, activeThreadId]);

  const handleCitationSelect = (citations: Citation[]) => {
    setSelectedCitations(citations);
    if (citations.length > 0 && !showCitationPanel) {
      setShowCitationPanel(true);
    }
  };

  if (authLoading || isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4">
        <BookOpen className="h-16 w-16 text-muted-foreground" />
        <h1 className="text-2xl font-semibold">ログインが必要です</h1>
        <Button asChild>
          <a href={getLoginUrl()}>ログイン</a>
        </Button>
      </div>
    );
  }

  if (error || !notebook) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4">
        <BookOpen className="h-16 w-16 text-muted-foreground" />
        <h1 className="text-2xl font-semibold">ノートブックが見つかりません</h1>
        <Button onClick={() => setLocation("/notebooks")}>
          <ArrowLeft className="h-4 w-4 mr-2" />
          一覧に戻る
        </Button>
      </div>
    );
  }

  return (
    <div className="h-screen flex flex-col bg-background">
      {/* Header */}
      <header className="border-b bg-background/80 backdrop-blur-sm flex-shrink-0 z-50">
        <div className="flex items-center justify-between h-14 px-4">
          <div className="flex items-center gap-4">
            <Button variant="ghost" size="icon" onClick={() => setLocation("/notebooks")}>
              <ArrowLeft className="h-5 w-5" />
            </Button>
            <div className="flex items-center gap-2">
              <BookOpen className="h-5 w-5 text-primary" />
              <span className="font-semibold">{notebook.name}</span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant={activeRightPanel === "citation" && showCitationPanel ? "secondary" : "ghost"}
              size="icon"
              onClick={() => {
                if (activeRightPanel === "citation" && showCitationPanel) {
                  setShowCitationPanel(false);
                } else {
                  setActiveRightPanel("citation");
                  setShowCitationPanel(true);
                }
              }}
              title="引用パネル"
            >
              <Quote className="h-5 w-5" />
            </Button>
            <Button
              variant={activeRightPanel === "memo" && showCitationPanel ? "secondary" : "ghost"}
              size="icon"
              onClick={() => {
                if (activeRightPanel === "memo" && showCitationPanel) {
                  setShowCitationPanel(false);
                } else {
                  setActiveRightPanel("memo");
                  setShowCitationPanel(true);
                }
              }}
              title="メモパネル"
            >
              <StickyNote className="h-5 w-5" />
            </Button>
          </div>
        </div>
      </header>

      {/* Main Content - 3 Column Layout */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left Panel - Sources */}
        <div className="w-72 border-r flex-shrink-0 overflow-hidden flex flex-col">
          <SourcePanel notebookId={notebookId} sources={notebook.sources || []} />
        </div>

        {/* Center Panel - Chat */}
        <div className="flex-1 overflow-hidden flex flex-col">
          <ChatPanel
            notebookId={notebookId}
            threadId={activeThreadId}
            sources={notebook.sources || []}
            onCitationSelect={handleCitationSelect}
          />
        </div>

        {/* Right Panel - Citations or Memos */}
        {showCitationPanel && (
          <div className="w-80 border-l flex-shrink-0 overflow-hidden flex flex-col panel-transition">
            {activeRightPanel === "citation" ? (
              <CitationPanel
                citations={selectedCitations}
                sources={notebook.sources || []}
                onClose={() => setShowCitationPanel(false)}
              />
            ) : (
              <MemoPanel
                notebookId={notebookId}
                memos={memos || []}
                onCitationSelect={handleCitationSelect}
              />
            )}
          </div>
        )}
      </div>
    </div>
  );
}
