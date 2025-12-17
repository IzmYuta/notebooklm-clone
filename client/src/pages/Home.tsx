import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { getLoginUrl } from "@/const";
import { BookOpen, FileText, MessageSquare, Quote, Sparkles, ArrowRight } from "lucide-react";
import { useLocation } from "wouter";

export default function Home() {
  const { user, loading, isAuthenticated } = useAuth();
  const [, setLocation] = useLocation();

  const features = [
    {
      icon: FileText,
      title: "資料管理",
      description: "PDF、テキスト、URLなど様々な形式の資料をアップロードして一元管理"
    },
    {
      icon: MessageSquare,
      title: "対話型Q&A",
      description: "資料に基づいた質問応答で、必要な情報を素早く取得"
    },
    {
      icon: Quote,
      title: "引用表示",
      description: "回答の根拠となる資料の該当箇所を自動で抽出・表示"
    },
    {
      icon: Sparkles,
      title: "AI生成",
      description: "要約、抽出、比較など多彩な生成モードで情報を整理"
    }
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-background to-accent/20">
      {/* Header */}
      <header className="border-b bg-background/80 backdrop-blur-sm sticky top-0 z-50">
        <div className="container flex items-center justify-between h-16">
          <div className="flex items-center gap-2">
            <BookOpen className="h-6 w-6 text-primary" />
            <span className="font-semibold text-lg">NotebookLM Clone</span>
          </div>
          <div className="flex items-center gap-4">
            {isAuthenticated ? (
              <>
                <span className="text-sm text-muted-foreground">
                  {user?.name || user?.email}
                </span>
                <Button onClick={() => setLocation("/notebooks")}>
                  ノートブックを開く
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              </>
            ) : (
              <Button asChild>
                <a href={getLoginUrl()}>ログイン</a>
              </Button>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="container py-24 text-center">
        <div className="max-w-3xl mx-auto space-y-6">
          <h1 className="text-4xl sm:text-5xl font-bold tracking-tight">
            資料を読み解く、
            <span className="text-primary">新しい方法</span>
          </h1>
          <p className="text-xl text-muted-foreground">
            複数の資料を横断的に検索・参照しながら、対話的に情報を引き出せる
            研究・学習支援のためのノートブックアプリケーション
          </p>
          <div className="flex justify-center gap-4 pt-4">
            {isAuthenticated ? (
              <Button size="lg" onClick={() => setLocation("/notebooks")}>
                ノートブックを開く
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            ) : (
              <Button size="lg" asChild>
                <a href={getLoginUrl()}>
                  無料で始める
                  <ArrowRight className="ml-2 h-4 w-4" />
                </a>
              </Button>
            )}
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="container py-16">
        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
          {features.map((feature, index) => (
            <div
              key={index}
              className="p-6 rounded-xl border bg-card hover:shadow-lg transition-shadow"
            >
              <feature.icon className="h-10 w-10 text-primary mb-4" />
              <h3 className="font-semibold text-lg mb-2">{feature.title}</h3>
              <p className="text-muted-foreground text-sm">{feature.description}</p>
            </div>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section className="container py-16">
        <h2 className="text-2xl font-bold text-center mb-12">使い方</h2>
        <div className="grid md:grid-cols-3 gap-8 max-w-4xl mx-auto">
          <div className="text-center">
            <div className="w-12 h-12 rounded-full bg-primary/10 text-primary flex items-center justify-center mx-auto mb-4 text-xl font-bold">
              1
            </div>
            <h3 className="font-semibold mb-2">ノートブックを作成</h3>
            <p className="text-sm text-muted-foreground">
              テーマやプロジェクトごとにノートブックを作成して資料を整理
            </p>
          </div>
          <div className="text-center">
            <div className="w-12 h-12 rounded-full bg-primary/10 text-primary flex items-center justify-center mx-auto mb-4 text-xl font-bold">
              2
            </div>
            <h3 className="font-semibold mb-2">資料をアップロード</h3>
            <p className="text-sm text-muted-foreground">
              PDF、テキスト、URLなどをドラッグ&ドロップで簡単追加
            </p>
          </div>
          <div className="text-center">
            <div className="w-12 h-12 rounded-full bg-primary/10 text-primary flex items-center justify-center mx-auto mb-4 text-xl font-bold">
              3
            </div>
            <h3 className="font-semibold mb-2">対話で情報を引き出す</h3>
            <p className="text-sm text-muted-foreground">
              質問するだけで、資料に基づいた回答と引用を取得
            </p>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t py-8 mt-16">
        <div className="container text-center text-sm text-muted-foreground">
          <p>NotebookLM Clone - 資料ベースの対話・要約・引用表示アプリケーション</p>
        </div>
      </footer>
    </div>
  );
}
