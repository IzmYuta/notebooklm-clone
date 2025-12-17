import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { trpc } from "@/lib/trpc";
import { Send, Loader2, Pin, Copy, Sparkles, FileSearch, ListChecks, GitCompare, MessageSquare } from "lucide-react";
import { useState, useRef, useEffect } from "react";
import { toast } from "sonner";
import { Streamdown } from "streamdown";
import type { Source, Citation } from "../../../drizzle/schema";

interface ChatPanelProps {
  notebookId: number;
  threadId: number | null;
  sources: Source[];
  onCitationSelect: (citations: Citation[]) => void;
}

type GenerationMode = "qa" | "summary" | "extract" | "compare";

const MODE_CONFIG: Record<GenerationMode, { label: string; icon: React.ElementType; description: string }> = {
  qa: { label: "Q&A", icon: MessageSquare, description: "質問に回答" },
  summary: { label: "要約", icon: FileSearch, description: "資料を要約" },
  extract: { label: "抽出", icon: ListChecks, description: "情報を抽出" },
  compare: { label: "比較", icon: GitCompare, description: "資料を比較" }
};

const TEMPLATES = [
  { label: "要約して", prompt: "この資料の内容を要約してください。" },
  { label: "論点を箇条書き", prompt: "この資料の主要な論点を箇条書きで整理してください。" },
  { label: "重要なポイント", prompt: "この資料で最も重要なポイントを3つ挙げてください。" },
  { label: "用語を抽出", prompt: "この資料に含まれる専門用語とその定義を抽出してください。" },
  { label: "TODOを抽出", prompt: "この資料からアクションアイテムやTODOを抽出してください。" }
];

export default function ChatPanel({ notebookId, threadId, sources, onCitationSelect }: ChatPanelProps) {
  const [input, setInput] = useState("");
  const [mode, setMode] = useState<GenerationMode>("qa");
  const scrollRef = useRef<HTMLDivElement>(null);

  const { data: messages, isLoading } = trpc.chat.messages.useQuery(
    { threadId: threadId! },
    { enabled: !!threadId }
  );

  const utils = trpc.useUtils();

  const sendMutation = trpc.chat.send.useMutation({
    onSuccess: () => {
      utils.chat.messages.invalidate({ threadId: threadId! });
      setInput("");
    },
    onError: (error) => {
      toast.error("送信に失敗しました: " + error.message);
    }
  });

  const togglePinMutation = trpc.chat.togglePin.useMutation({
    onSuccess: () => {
      utils.chat.messages.invalidate({ threadId: threadId! });
      toast.success("ピン留めを更新しました");
    }
  });

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSend = () => {
    if (!input.trim() || !threadId) return;
    sendMutation.mutate({
      threadId,
      notebookId,
      content: input,
      mode
    });
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleTemplateClick = (prompt: string) => {
    setInput(prompt);
  };

  const handleCopyMessage = (content: string) => {
    navigator.clipboard.writeText(content);
    toast.success("コピーしました");
  };

  const handleCitationClick = (citations: Citation[] | null) => {
    if (citations && citations.length > 0) {
      onCitationSelect(citations);
    }
  };

  if (!threadId) {
    return (
      <div className="h-full flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col">
      {/* Mode Selector */}
      <div className="p-3 border-b flex items-center gap-3 flex-shrink-0">
        <Select value={mode} onValueChange={(v) => setMode(v as GenerationMode)}>
          <SelectTrigger className="w-32">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {Object.entries(MODE_CONFIG).map(([key, config]) => (
              <SelectItem key={key} value={key}>
                <div className="flex items-center gap-2">
                  <config.icon className="h-4 w-4" />
                  {config.label}
                </div>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <span className="text-sm text-muted-foreground">
          {MODE_CONFIG[mode].description}
        </span>
      </div>

      {/* Messages */}
      <ScrollArea className="flex-1" ref={scrollRef}>
        <div className="p-4 space-y-4">
          {isLoading ? (
            <div className="flex justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
            </div>
          ) : messages && messages.length > 0 ? (
            messages.map((message) => (
              <div
                key={message.id}
                className={`message-appear ${
                  message.role === "user" ? "flex justify-end" : ""
                }`}
              >
                <div
                  className={`max-w-[85%] rounded-lg p-4 ${
                    message.role === "user"
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted"
                  }`}
                >
                  {message.role === "assistant" ? (
                    <div className="prose prose-sm dark:prose-invert max-w-none">
                      <Streamdown>{message.content}</Streamdown>
                    </div>
                  ) : (
                    <p className="text-sm whitespace-pre-wrap">{message.content}</p>
                  )}
                  
                  {/* Citations */}
                  {message.role === "assistant" && message.citations && message.citations.length > 0 && (
                    <div className="mt-3 pt-3 border-t border-border/50">
                      <p className="text-xs text-muted-foreground mb-2">引用元:</p>
                      <div className="flex flex-wrap gap-1">
                        {message.citations.map((citation, idx) => (
                          <button
                            key={idx}
                            className="text-xs px-2 py-1 rounded bg-background/50 hover:bg-background transition-colors"
                            onClick={() => handleCitationClick(message.citations)}
                          >
                            [{idx + 1}] {citation.sourceName}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Actions */}
                  {message.role === "assistant" && (
                    <div className="mt-2 flex items-center gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7"
                        onClick={() => handleCopyMessage(message.content)}
                      >
                        <Copy className="h-3 w-3" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className={`h-7 w-7 ${message.pinned ? "text-primary" : ""}`}
                        onClick={() => togglePinMutation.mutate({ id: message.id })}
                      >
                        <Pin className="h-3 w-3" />
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            ))
          ) : (
            <div className="text-center py-12">
              <Sparkles className="h-12 w-12 text-muted-foreground/50 mx-auto mb-4" />
              <h3 className="font-medium mb-2">会話を始めましょう</h3>
              <p className="text-sm text-muted-foreground mb-6">
                資料に基づいて質問したり、要約を生成できます
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                {TEMPLATES.map((template, idx) => (
                  <Button
                    key={idx}
                    variant="outline"
                    size="sm"
                    onClick={() => handleTemplateClick(template.prompt)}
                  >
                    {template.label}
                  </Button>
                ))}
              </div>
            </div>
          )}

          {/* Loading indicator */}
          {sendMutation.isPending && (
            <div className="flex items-center gap-2 text-muted-foreground">
              <div className="flex gap-1">
                <span className="loading-dot w-2 h-2 rounded-full bg-current" />
                <span className="loading-dot w-2 h-2 rounded-full bg-current" />
                <span className="loading-dot w-2 h-2 rounded-full bg-current" />
              </div>
              <span className="text-sm">回答を生成中...</span>
            </div>
          )}
        </div>
      </ScrollArea>

      {/* Input */}
      <div className="p-4 border-t flex-shrink-0">
        <div className="flex gap-2">
          <Input
            placeholder={`${MODE_CONFIG[mode].description}...`}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={sendMutation.isPending}
            className="flex-1"
          />
          <Button
            onClick={handleSend}
            disabled={!input.trim() || sendMutation.isPending}
          >
            {sendMutation.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
          </Button>
        </div>
        <p className="text-xs text-muted-foreground mt-2">
          {sources.length} 件の資料を参照中
        </p>
      </div>
    </div>
  );
}
