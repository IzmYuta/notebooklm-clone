import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { trpc } from "@/lib/trpc";
import { Plus, FileText, Link, Type, Trash2, Loader2, Upload, File, Globe, CheckCircle, XCircle, Clock } from "lucide-react";
import { useState, useCallback } from "react";
import { toast } from "sonner";
import type { Source } from "../../../drizzle/schema";

interface SourcePanelProps {
  notebookId: number;
  sources: Source[];
}

export default function SourcePanel({ notebookId, sources }: SourcePanelProps) {
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [textInput, setTextInput] = useState({ title: "", content: "" });
  const [urlInput, setUrlInput] = useState({ url: "", title: "" });

  const utils = trpc.useUtils();

  const uploadMutation = trpc.source.uploadFile.useMutation({
    onSuccess: () => {
      utils.notebook.get.invalidate({ id: notebookId });
      toast.success("ファイルをアップロードしました");
    },
    onError: (error) => {
      toast.error("アップロードに失敗しました: " + error.message);
    }
  });

  const addTextMutation = trpc.source.addText.useMutation({
    onSuccess: () => {
      utils.notebook.get.invalidate({ id: notebookId });
      setTextInput({ title: "", content: "" });
      setIsAddOpen(false);
      toast.success("テキストを追加しました");
    },
    onError: (error) => {
      toast.error("追加に失敗しました: " + error.message);
    }
  });

  const addUrlMutation = trpc.source.addUrl.useMutation({
    onSuccess: () => {
      utils.notebook.get.invalidate({ id: notebookId });
      setUrlInput({ url: "", title: "" });
      setIsAddOpen(false);
      toast.success("URLを追加しました");
    },
    onError: (error) => {
      toast.error("追加に失敗しました: " + error.message);
    }
  });

  const deleteMutation = trpc.source.delete.useMutation({
    onSuccess: () => {
      utils.notebook.get.invalidate({ id: notebookId });
      toast.success("資料を削除しました");
    },
    onError: (error) => {
      toast.error("削除に失敗しました: " + error.message);
    }
  });

  const handleFileUpload = useCallback(async (files: FileList | null) => {
    if (!files || files.length === 0) return;

    for (const file of Array.from(files)) {
      const reader = new FileReader();
      reader.onload = async (e) => {
        const base64 = (e.target?.result as string)?.split(",")[1];
        if (base64) {
          uploadMutation.mutate({
            notebookId,
            fileName: file.name,
            fileType: file.type || "application/octet-stream",
            fileSize: file.size,
            fileContent: base64
          });
        }
      };
      reader.readAsDataURL(file);
    }
  }, [notebookId, uploadMutation]);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    handleFileUpload(e.dataTransfer.files);
  }, [handleFileUpload]);

  const handleAddText = () => {
    if (!textInput.title.trim() || !textInput.content.trim()) {
      toast.error("タイトルと内容を入力してください");
      return;
    }
    addTextMutation.mutate({
      notebookId,
      title: textInput.title,
      content: textInput.content
    });
  };

  const handleAddUrl = () => {
    if (!urlInput.url.trim()) {
      toast.error("URLを入力してください");
      return;
    }
    addUrlMutation.mutate({
      notebookId,
      url: urlInput.url,
      title: urlInput.title || undefined
    });
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "completed":
        return <CheckCircle className="h-4 w-4 text-green-500" />;
      case "failed":
        return <XCircle className="h-4 w-4 text-red-500" />;
      default:
        return <Clock className="h-4 w-4 text-yellow-500" />;
    }
  };

  const getFileIcon = (fileType: string) => {
    if (fileType.includes("pdf")) return <File className="h-4 w-4 text-red-500" />;
    if (fileType.includes("html")) return <Globe className="h-4 w-4 text-blue-500" />;
    return <FileText className="h-4 w-4 text-gray-500" />;
  };

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="p-4 border-b flex-shrink-0">
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-semibold text-sm">資料</h2>
          <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
            <DialogTrigger asChild>
              <Button size="sm" variant="outline">
                <Plus className="h-4 w-4 mr-1" />
                追加
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-lg">
              <DialogHeader>
                <DialogTitle>資料を追加</DialogTitle>
                <DialogDescription>
                  ファイル、URL、またはテキストを追加できます
                </DialogDescription>
              </DialogHeader>
              <Tabs defaultValue="file" className="mt-4">
                <TabsList className="grid w-full grid-cols-3">
                  <TabsTrigger value="file">
                    <Upload className="h-4 w-4 mr-1" />
                    ファイル
                  </TabsTrigger>
                  <TabsTrigger value="url">
                    <Link className="h-4 w-4 mr-1" />
                    URL
                  </TabsTrigger>
                  <TabsTrigger value="text">
                    <Type className="h-4 w-4 mr-1" />
                    テキスト
                  </TabsTrigger>
                </TabsList>
                <TabsContent value="file" className="mt-4">
                  <div
                    className={`border-2 border-dashed rounded-lg p-8 text-center transition-colors ${
                      isDragging ? "border-primary bg-primary/5" : "border-muted-foreground/25"
                    }`}
                    onDragOver={handleDragOver}
                    onDragLeave={handleDragLeave}
                    onDrop={handleDrop}
                  >
                    <Upload className="h-10 w-10 text-muted-foreground mx-auto mb-4" />
                    <p className="text-sm text-muted-foreground mb-2">
                      ファイルをドラッグ&ドロップ
                    </p>
                    <p className="text-xs text-muted-foreground mb-4">または</p>
                    <Button variant="outline" asChild>
                      <label>
                        ファイルを選択
                        <input
                          type="file"
                          className="hidden"
                          multiple
                          accept=".pdf,.txt,.md,.html,.doc,.docx"
                          onChange={(e) => handleFileUpload(e.target.files)}
                        />
                      </label>
                    </Button>
                  </div>
                </TabsContent>
                <TabsContent value="url" className="mt-4 space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="url">URL</Label>
                    <Input
                      id="url"
                      placeholder="https://example.com/document"
                      value={urlInput.url}
                      onChange={(e) => setUrlInput({ ...urlInput, url: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="url-title">タイトル（任意）</Label>
                    <Input
                      id="url-title"
                      placeholder="ドキュメント名"
                      value={urlInput.title}
                      onChange={(e) => setUrlInput({ ...urlInput, title: e.target.value })}
                    />
                  </div>
                  <Button onClick={handleAddUrl} disabled={addUrlMutation.isPending} className="w-full">
                    {addUrlMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                    URLを追加
                  </Button>
                </TabsContent>
                <TabsContent value="text" className="mt-4 space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="text-title">タイトル</Label>
                    <Input
                      id="text-title"
                      placeholder="メモのタイトル"
                      value={textInput.title}
                      onChange={(e) => setTextInput({ ...textInput, title: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="text-content">内容</Label>
                    <Textarea
                      id="text-content"
                      placeholder="テキストを入力..."
                      rows={6}
                      value={textInput.content}
                      onChange={(e) => setTextInput({ ...textInput, content: e.target.value })}
                    />
                  </div>
                  <Button onClick={handleAddText} disabled={addTextMutation.isPending} className="w-full">
                    {addTextMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                    テキストを追加
                  </Button>
                </TabsContent>
              </Tabs>
            </DialogContent>
          </Dialog>
        </div>
        <p className="text-xs text-muted-foreground">{sources.length} 件の資料</p>
      </div>

      {/* Drop Zone */}
      <div
        className={`flex-1 overflow-hidden ${isDragging ? "bg-primary/5" : ""}`}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        <ScrollArea className="h-full">
          <div className="p-2 space-y-1">
            {sources.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <FileText className="h-10 w-10 mx-auto mb-2 opacity-50" />
                <p className="text-sm">資料がありません</p>
                <p className="text-xs mt-1">ファイルをドラッグ&ドロップ</p>
              </div>
            ) : (
              sources.map((source) => (
                <div
                  key={source.id}
                  className="group flex items-center gap-2 p-2 rounded-md hover:bg-accent cursor-pointer"
                >
                  {getFileIcon(source.fileType)}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{source.displayName}</p>
                    <p className="text-xs text-muted-foreground">
                      {source.fileSize ? `${Math.round(source.fileSize / 1024)} KB` : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    {getStatusIcon(source.status)}
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 opacity-0 group-hover:opacity-100 transition-opacity"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (confirm("この資料を削除しますか？")) {
                          deleteMutation.mutate({ id: source.id });
                        }
                      }}
                    >
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                </div>
              ))
            )}
          </div>
        </ScrollArea>
      </div>
    </div>
  );
}
