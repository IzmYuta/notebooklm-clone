import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { trpc } from "@/lib/trpc";
import { getLoginUrl } from "@/const";
import { BookOpen, Plus, FileText, Trash2, Edit, Loader2, ArrowLeft } from "lucide-react";
import { useState } from "react";
import { useLocation } from "wouter";
import { toast } from "sonner";

export default function NotebookList() {
  const { user, isAuthenticated, loading: authLoading } = useAuth();
  const [, setLocation] = useLocation();
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [newNotebook, setNewNotebook] = useState({ name: "", description: "" });
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editData, setEditData] = useState({ name: "", description: "" });

  const utils = trpc.useUtils();
  const { data: notebooks, isLoading } = trpc.notebook.list.useQuery(undefined, {
    enabled: isAuthenticated
  });

  const createMutation = trpc.notebook.create.useMutation({
    onSuccess: () => {
      utils.notebook.list.invalidate();
      setIsCreateOpen(false);
      setNewNotebook({ name: "", description: "" });
      toast.success("ノートブックを作成しました");
    },
    onError: (error) => {
      toast.error("作成に失敗しました: " + error.message);
    }
  });

  const updateMutation = trpc.notebook.update.useMutation({
    onSuccess: () => {
      utils.notebook.list.invalidate();
      setEditingId(null);
      toast.success("ノートブックを更新しました");
    },
    onError: (error) => {
      toast.error("更新に失敗しました: " + error.message);
    }
  });

  const deleteMutation = trpc.notebook.delete.useMutation({
    onSuccess: () => {
      utils.notebook.list.invalidate();
      toast.success("ノートブックを削除しました");
    },
    onError: (error) => {
      toast.error("削除に失敗しました: " + error.message);
    }
  });

  const handleCreate = () => {
    if (!newNotebook.name.trim()) {
      toast.error("ノートブック名を入力してください");
      return;
    }
    createMutation.mutate({
      name: newNotebook.name,
      description: newNotebook.description || undefined
    });
  };

  const handleUpdate = () => {
    if (!editingId || !editData.name.trim()) return;
    updateMutation.mutate({
      id: editingId,
      name: editData.name,
      description: editData.description || undefined
    });
  };

  const handleDelete = (id: number) => {
    if (confirm("このノートブックを削除しますか？")) {
      deleteMutation.mutate({ id });
    }
  };

  if (authLoading) {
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

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b bg-background/80 backdrop-blur-sm sticky top-0 z-50">
        <div className="container flex items-center justify-between h-16">
          <div className="flex items-center gap-4">
            <Button variant="ghost" size="icon" onClick={() => setLocation("/")}>
              <ArrowLeft className="h-5 w-5" />
            </Button>
            <div className="flex items-center gap-2">
              <BookOpen className="h-6 w-6 text-primary" />
              <span className="font-semibold text-lg">ノートブック</span>
            </div>
          </div>
          <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="h-4 w-4 mr-2" />
                新規作成
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>新しいノートブック</DialogTitle>
                <DialogDescription>
                  ノートブックを作成して資料を整理しましょう
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4 py-4">
                <div className="space-y-2">
                  <Label htmlFor="name">ノートブック名</Label>
                  <Input
                    id="name"
                    placeholder="例: 研究プロジェクト"
                    value={newNotebook.name}
                    onChange={(e) => setNewNotebook({ ...newNotebook, name: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="description">説明（任意）</Label>
                  <Textarea
                    id="description"
                    placeholder="このノートブックの目的や内容を記述..."
                    value={newNotebook.description}
                    onChange={(e) => setNewNotebook({ ...newNotebook, description: e.target.value })}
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
      </header>

      {/* Content */}
      <main className="container py-8">
        {isLoading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : notebooks && notebooks.length > 0 ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {notebooks.map((notebook) => (
              <Card
                key={notebook.id}
                className="source-card cursor-pointer hover:border-primary/50"
                onClick={() => setLocation(`/notebooks/${notebook.id}`)}
              >
                <CardHeader className="pb-2">
                  <div className="flex items-start justify-between">
                    <CardTitle className="text-lg line-clamp-1">{notebook.name}</CardTitle>
                    <div className="flex gap-1" onClick={(e) => e.stopPropagation()}>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        onClick={() => {
                          setEditingId(notebook.id);
                          setEditData({
                            name: notebook.name,
                            description: notebook.description || ""
                          });
                        }}
                      >
                        <Edit className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-destructive hover:text-destructive"
                        onClick={() => handleDelete(notebook.id)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                  {notebook.description && (
                    <CardDescription className="line-clamp-2">
                      {notebook.description}
                    </CardDescription>
                  )}
                </CardHeader>
                <CardContent>
                  <div className="flex items-center gap-4 text-sm text-muted-foreground">
                    <div className="flex items-center gap-1">
                      <FileText className="h-4 w-4" />
                      <span>{notebook.sourceCount || 0} 資料</span>
                    </div>
                    <span>
                      更新: {new Date(notebook.updatedAt).toLocaleDateString("ja-JP")}
                    </span>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : (
          <div className="text-center py-16">
            <BookOpen className="h-16 w-16 text-muted-foreground mx-auto mb-4" />
            <h2 className="text-xl font-semibold mb-2">ノートブックがありません</h2>
            <p className="text-muted-foreground mb-4">
              新しいノートブックを作成して始めましょう
            </p>
            <Button onClick={() => setIsCreateOpen(true)}>
              <Plus className="h-4 w-4 mr-2" />
              ノートブックを作成
            </Button>
          </div>
        )}
      </main>

      {/* Edit Dialog */}
      <Dialog open={editingId !== null} onOpenChange={(open) => !open && setEditingId(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>ノートブックを編集</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="edit-name">ノートブック名</Label>
              <Input
                id="edit-name"
                value={editData.name}
                onChange={(e) => setEditData({ ...editData, name: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-description">説明</Label>
              <Textarea
                id="edit-description"
                value={editData.description}
                onChange={(e) => setEditData({ ...editData, description: e.target.value })}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingId(null)}>
              キャンセル
            </Button>
            <Button onClick={handleUpdate} disabled={updateMutation.isPending}>
              {updateMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              保存
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
