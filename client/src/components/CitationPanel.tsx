import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { X, FileText, ExternalLink, Quote, File, Globe } from "lucide-react";
import type { Source, Citation } from "../../../drizzle/schema";

interface CitationPanelProps {
  citations: Citation[];
  sources: Source[];
  onClose: () => void;
}

export default function CitationPanel({ citations, sources, onClose }: CitationPanelProps) {
  const getSourceById = (id: number) => sources.find(s => s.id === id);

  const getFileIcon = (fileType: string) => {
    if (fileType.includes("pdf")) return <File className="h-4 w-4 text-red-500" />;
    if (fileType.includes("html")) return <Globe className="h-4 w-4 text-blue-500" />;
    return <FileText className="h-4 w-4 text-gray-500" />;
  };

  return (
    <div className="h-full flex flex-col bg-background">
      {/* Header */}
      <div className="p-4 border-b flex items-center justify-between flex-shrink-0">
        <div className="flex items-center gap-2">
          <Quote className="h-5 w-5 text-primary" />
          <h2 className="font-semibold text-sm">引用・根拠</h2>
        </div>
        <Button variant="ghost" size="icon" onClick={onClose}>
          <X className="h-4 w-4" />
        </Button>
      </div>

      {/* Content */}
      <ScrollArea className="flex-1">
        <div className="p-4 space-y-4">
          {citations.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Quote className="h-10 w-10 mx-auto mb-2 opacity-50" />
              <p className="text-sm">引用を選択してください</p>
              <p className="text-xs mt-1">
                回答の引用元をクリックすると、ここに詳細が表示されます
              </p>
            </div>
          ) : (
            citations.map((citation, idx) => {
              const source = getSourceById(citation.sourceId);
              return (
                <div
                  key={idx}
                  className="rounded-lg border bg-card p-4 space-y-3"
                >
                  {/* Source Info */}
                  <div className="flex items-start gap-2">
                    {source && getFileIcon(source.fileType)}
                    <div className="flex-1 min-w-0">
                      <h3 className="font-medium text-sm truncate">
                        {citation.sourceName}
                      </h3>
                      {citation.location && (
                        <p className="text-xs text-muted-foreground">
                          {citation.location}
                        </p>
                      )}
                    </div>
                    {source?.fileUrl && (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 flex-shrink-0"
                        asChild
                      >
                        <a href={source.fileUrl} target="_blank" rel="noopener noreferrer">
                          <ExternalLink className="h-4 w-4" />
                        </a>
                      </Button>
                    )}
                  </div>

                  {/* Snippet */}
                  {citation.snippet && (
                    <div className="bg-muted/50 rounded p-3">
                      <p className="text-sm italic text-muted-foreground">
                        "{citation.snippet}"
                      </p>
                    </div>
                  )}

                  {/* Source Preview */}
                  {source?.originalContent && (
                    <div className="pt-2 border-t">
                      <p className="text-xs text-muted-foreground mb-2">資料プレビュー:</p>
                      <div className="bg-muted/30 rounded p-3 max-h-40 overflow-y-auto">
                        <p className="text-xs whitespace-pre-wrap">
                          {source.originalContent.slice(0, 500)}
                          {source.originalContent.length > 500 && "..."}
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </ScrollArea>

      {/* Footer */}
      {citations.length > 0 && (
        <div className="p-4 border-t flex-shrink-0">
          <p className="text-xs text-muted-foreground text-center">
            {citations.length} 件の引用
          </p>
        </div>
      )}
    </div>
  );
}
