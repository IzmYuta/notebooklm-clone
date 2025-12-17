import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { trpc } from "@/lib/trpc";
import { StickyNote, Plus, Trash2, Edit, Loader2, Quote, Save } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Streamdown } from "streamdown";
import type { Memo, Citation } from "../../../drizzle/schema";

interface MemoPanelProps {
  notebookId: number;
  memos: Memo[];
  onCitationSelect?: (citations: Citation[]) => void;
}

export default function MemoPanel({ notebookId, memos, onCitationSelect }: MemoPanelProps) {
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingMemo, setEditingMemo] = useState<Memo | null>(null);
  const [newMemo, setNewMemo] = useState({ title: "", content: "" });
  const [editData, setEditData] = useState({ title: "", content: "" });

  const utils = trpc.useUtils();

  const createMutation = trpc.memo.create.useMutation({
    onSuccess: () => {
      utils.memo.list.invalidate({ notebookId });
      setIsCreateOpen(false);
      setNewMemo({ title: "", content: "" });
      toast.success("メモを作成しました");
    },
    onError: (error) => {
      toast.error("作成に失敗しました: " + error.message);
    }
  });

  const updateMutation = trpc.memo.update.useMutation({
    onSuccess: () => {
      utils.memo.list.invalidate({ notebookId });
      setEditingMemo(null);
      toast.success("メモを更新しました");
    },
    onError: (error) => {
      toast.error("更新に失敗しました: " + error.message);
    }
  });

  const deleteMutation = trpc.memo.delete.useMutation({
    onSuccess: () => {
      utils.memo.list.invalidate({ notebookId });
      toast.success("メモを削除しました");
    },
    onError: (error) => {
      toast.error("削除に失敗しました: " + error.message);
    }
  });

  const handleCreate = () => {
    if (!newMemo.content.trim()) {
      toast.error("内容を入力してください");
      return;
    }
    createMutation.mutate({
      notebookId,
      title: newMemo.title || undefined,
      content: newMemo.content
    });
  };

  const handleUpdate = () => {
    if (!editingMemo || !editData.content.trim()) return;
    updateMutation.mutate({
      id: editingMemo.id,
      title: editData.title || undefined,
      content: editData.content
    });
  };

  const handleDelete = (id: number) => {
    if (confirm("このメモを削除しますか？")) {
      deleteMutation.mutate({ id });
    }
  };

  const startEdit = (memo: Memo) => {
    setEditingMemo(memo);
    setEditData({
      title: memo.title || "",
      content: memo.content
    });
  };

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="p-4 border-b flex items-center justify-between flex-shrink-0">
        <div className="flex items-center gap-2">
          <StickyNote className="h-5 w-5 text-primary" />
          <h2 className="font-semibold text-sm">メモ</h2>
        </div>
        <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
          <DialogTrigger asChild>
            <Button size="sm" variant="outline">
              <Plus className="h-4 w-4 mr-1" />
              追加
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>新しいメモ</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="memo-title">タイトル（任意）</Label>
                <Input
                  id="memo-title"
                  placeholder="メモのタイトル"
                  value={newMemo.title}
                  onChange={(e) => setNewMemo({ ...newMemo, title: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="memo-content">内容（Markdown対応）</Label>
                <Textarea
                  id="memo-content"
                  placeholder="メモの内容を入力..."
                  rows={8}
                  value={newMemo.content}
                  onChange={(e) => setNewMemo({ ...newMemo, content: e.target.value })}
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setIsCreateOpen(false)}>
                キャンセル
              </Button>
              <Button onClick={handleCreate} disabled={createMutation.isPending}>
                {createMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                作成
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {/* Memos List */}
      <ScrollArea className="flex-1">
        <div className="p-4 space-y-3">
          {memos.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <StickyNote className="h-10 w-10 mx-auto mb-2 opacity-50" />
              <p className="text-sm">メモがありません</p>
              <p className="text-xs mt-1">重要な情報をメモに残しましょう</p>
            </div>
          ) : (
            memos.map((memo) => (
              <div
                key={memo.id}
                className="rounded-lg border bg-card p-4 space-y-2"
              >
                <div className="flex items-start justify-between">
                  <h3 className="font-medium text-sm">
                    {memo.title || "無題のメモ"}
                  </h3>
                  <div className="flex gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7"
                      onClick={() => startEdit(memo)}
                    >
                      <Edit className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 text-destructive hover:text-destructive"
                      onClick={() => handleDelete(memo.id)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
                <div className="prose prose-sm dark:prose-invert max-w-none">
                  <Streamdown>{memo.content}</Streamdown>
                </div>
                {memo.citations && memo.citations.length > 0 && (
                  <div className="pt-2 border-t">
                    <p className="text-xs text-muted-foreground mb-1">関連引用:</p>
                    <div className="flex flex-wrap gap-1">
                      {memo.citations.map((citation, idx) => (
                        <button
                          key={idx}
                          className="text-xs px-2 py-1 rounded bg-muted hover:bg-accent transition-colors flex items-center gap-1"
                          onClick={() => onCitationSelect?.([citation])}
                        >
                          <Quote className="h-3 w-3" />
                          {citation.sourceName}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                <p className="text-xs text-muted-foreground">
                  {new Date(memo.updatedAt).toLocaleString("ja-JP")}
                </p>
              </div>
            ))
          )}
        </div>
      </ScrollArea>

      {/* Edit Dialog */}
      <Dialog open={editingMemo !== null} onOpenChange={(open) => !open && setEditingMemo(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>メモを編集</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="edit-memo-title">タイトル</Label>
              <Input
                id="edit-memo-title"
                value={editData.title}
                onChange={(e) => setEditData({ ...editData, title: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-memo-content">内容</Label>
              <Textarea
                id="edit-memo-content"
                rows={8}
                value={editData.content}
                onChange={(e) => setEditData({ ...editData, content: e.target.value })}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingMemo(null)}>
              キャンセル
            </Button>
            <Button onClick={handleUpdate} disabled={updateMutation.isPending}>
              {updateMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              <Save className="h-4 w-4 mr-2" />
              保存
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
