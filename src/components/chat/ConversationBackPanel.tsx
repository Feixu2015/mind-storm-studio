import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Loader2, RefreshCw, GitFork, Plus, ArrowRight, Sparkles } from "lucide-react";
import { loadInsight, triggerInsight, ConversationInsight } from "@/lib/insightsDb";
import { useToast } from "@/hooks/use-toast";

interface Props {
  conversationId: string;
  onSelectConversation?: (id: string) => void;
}

function Hexagon({ data }: { data: { name: string; score: number; reason: string }[] }) {
  // 6 axes radar chart
  const size = 260;
  const cx = size / 2;
  const cy = size / 2;
  const R = 95;
  const axes = data.length === 6 ? data : [];
  const angle = (i: number) => -Math.PI / 2 + (i * Math.PI * 2) / 6;
  const point = (i: number, r: number) => [cx + Math.cos(angle(i)) * r, cy + Math.sin(angle(i)) * r];

  const grid = [0.25, 0.5, 0.75, 1].map((f) =>
    axes.map((_, i) => point(i, R * f).join(",")).join(" ")
  );

  const polyPts = axes.map((a, i) => point(i, (a.score / 10) * R).join(",")).join(" ");

  return (
    <svg width={size} height={size} className="overflow-visible">
      {grid.map((pts, idx) => (
        <polygon
          key={idx}
          points={pts}
          fill="none"
          stroke="hsl(var(--border))"
          strokeWidth={0.5}
        />
      ))}
      {axes.map((_, i) => {
        const [x, y] = point(i, R);
        return (
          <line
            key={i}
            x1={cx}
            y1={cy}
            x2={x}
            y2={y}
            stroke="hsl(var(--border))"
            strokeWidth={0.5}
          />
        );
      })}
      <polygon
        points={polyPts}
        fill="hsl(var(--primary) / 0.25)"
        stroke="hsl(var(--primary))"
        strokeWidth={1.5}
      />
      {axes.map((a, i) => {
        const [x, y] = point(i, R + 18);
        return (
          <g key={i}>
            <text
              x={x}
              y={y}
              textAnchor="middle"
              dominantBaseline="middle"
              className="fill-foreground"
              style={{ fontSize: 11, fontWeight: 500 }}
            >
              {a.name}
            </text>
            <text
              x={x}
              y={y + 12}
              textAnchor="middle"
              className="fill-primary"
              style={{ fontSize: 10, fontFamily: "JetBrains Mono, monospace" }}
            >
              {a.score.toFixed(1)}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export default function ConversationBackPanel({ conversationId, onSelectConversation }: Props) {
  const [insight, setInsight] = useState<ConversationInsight | null>(null);
  const [loading, setLoading] = useState(true);
  const [regenerating, setRegenerating] = useState(false);
  const [pollCount, setPollCount] = useState(0);
  const { toast } = useToast();

  const STALE_MS = 90_000;
  const MAX_POLLS = 30; // ~90s

  const isStale = (data: ConversationInsight | null) => {
    if (!data) return false;
    if (data.status !== "pending" && data.status !== "running") return false;
    const t = new Date(data.updated_at).getTime();
    return Date.now() - t > STALE_MS;
  };

  const regenerate = async () => {
    setRegenerating(true);
    try {
      await triggerInsight(conversationId);
      setPollCount(0);
      const data = await loadInsight(conversationId).catch(() => null);
      setInsight(data);
      toast({ title: "已重新触发多维洞察" });
    } catch (e: any) {
      toast({ title: "触发失败", description: e?.message || "请稍后重试", variant: "destructive" });
    } finally {
      setRegenerating(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    let timer: any = null;
    setLoading(true);
    setInsight(null);
    setPollCount(0);

    (async () => {
      try {
        const data = await loadInsight(conversationId);
        if (cancelled) return;
        setInsight(data);
        // 自动触发：从未生成过
        if (!data) {
          triggerInsight(conversationId).catch((e) => {
            console.error("auto triggerInsight failed", e);
            if (!cancelled)
              toast({
                title: "自动触发失败",
                description: e?.message || "请点击重试",
                variant: "destructive",
              });
          });
        }
      } catch (e) {
        console.error(e);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    const tick = async () => {
      const data = await loadInsight(conversationId).catch(() => null);
      if (cancelled) return;
      if (data) setInsight(data);
      setPollCount((c) => c + 1);
      if (data && (data.status === "ready" || data.status === "error")) return;
      timer = setTimeout(tick, 3000);
    };
    timer = setTimeout(tick, 3000);

    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversationId]);


  const actionLabel = useMemo(() => {
    const a = insight?.recommendation?.action;
    if (a === "use") return { text: "建议使用已有话题", icon: ArrowRight, tone: "text-blue-400" };
    if (a === "fork") return { text: "建议从已有话题 Fork", icon: GitFork, tone: "text-purple-400" };
    return { text: "建议新建独立话题", icon: Plus, tone: "text-emerald-400" };
  }, [insight]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full text-muted-foreground gap-2">
        <Loader2 className="w-4 h-4 animate-spin" /> 加载多维洞察…
      </div>
    );
  }

  if (!insight || insight.status === "pending" || insight.status === "running") {
    const stale = isStale(insight) || pollCount >= MAX_POLLS;
    return (
      <div className="flex flex-col items-center justify-center h-full text-muted-foreground gap-3 p-6 text-center">
        {!stale && <Loader2 className="w-6 h-6 animate-spin text-primary" />}
        <p className="text-sm">
          {!insight
            ? "尚未生成，正在自动触发…"
            : stale
            ? "后台任务似乎超时未返回结果"
            : "后台正在生成多维洞察…"}
        </p>
        <p className="text-xs">
          {stale ? "可能是模型超时或网络异常，请重试" : "通常需要 10~30 秒"}
        </p>
        <button
          onClick={regenerate}
          disabled={regenerating}
          className="mt-2 px-3 py-1.5 rounded-md border border-border text-xs hover:bg-secondary disabled:opacity-50"
        >
          {regenerating ? "请求中…" : stale ? "重新生成" : "立即触发"}
        </button>
      </div>
    );
  }


  if (insight.status === "error") {
    return (
      <div className="flex flex-col items-center justify-center h-full text-muted-foreground gap-3">
        <p className="text-sm text-destructive">生成失败：{insight.error || "未知错误"}</p>
        <button
          onClick={regenerate}
          disabled={regenerating}
          className="px-3 py-1.5 rounded-md border border-border text-xs hover:bg-secondary"
        >
          重试
        </button>
      </div>
    );
  }

  const ActionIcon = actionLabel.icon;

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="h-full overflow-y-auto p-5 space-y-5"
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Sparkles className="w-4 h-4 text-primary" />
          话题的「另一面」 · 多维观察者视角
        </div>
        <button
          onClick={regenerate}
          disabled={regenerating}
          className="p-1.5 rounded-md hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors"
          title="重新生成"
        >
          <RefreshCw className={`w-4 h-4 ${regenerating ? "animate-spin" : ""}`} />
        </button>
      </div>

      {/* Summary */}
      <section className="rounded-lg border border-border bg-card/50 p-4">
        <h3 className="text-xs font-semibold text-muted-foreground mb-2 uppercase tracking-wider">
          归纳总结
        </h3>
        <p className="text-sm leading-relaxed text-foreground whitespace-pre-wrap">
          {insight.summary || "（无总结）"}
        </p>
      </section>

      {/* Recommendation */}
      <section className="rounded-lg border border-border bg-card/50 p-4">
        <h3 className="text-xs font-semibold text-muted-foreground mb-2 uppercase tracking-wider">
          话题归属建议
        </h3>
        <div className={`flex items-center gap-2 text-sm font-medium ${actionLabel.tone}`}>
          <ActionIcon className="w-4 h-4" />
          {actionLabel.text}
        </div>
        {insight.recommendation?.reasoning && (
          <p className="text-xs text-muted-foreground mt-2">{insight.recommendation.reasoning}</p>
        )}
        {insight.recommendation?.target_id && onSelectConversation && (
          <button
            onClick={() => onSelectConversation(insight.recommendation.target_id)}
            className="mt-3 text-xs text-primary hover:underline"
          >
            跳转到推荐话题 →
          </button>
        )}
      </section>

      {/* Related */}
      <section className="rounded-lg border border-border bg-card/50 p-4">
        <h3 className="text-xs font-semibold text-muted-foreground mb-3 uppercase tracking-wider">
          相关历史话题
        </h3>
        {insight.related?.length ? (
          <ul className="space-y-2">
            {insight.related.map((r) => (
              <li
                key={r.id}
                className="flex items-start justify-between gap-3 p-2 rounded-md hover:bg-secondary/60 transition-colors group cursor-pointer"
                onClick={() => onSelectConversation?.(r.id)}
              >
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-medium truncate group-hover:text-primary">
                    {r.title}
                  </div>
                  <div className="text-xs text-muted-foreground mt-0.5 truncate">{r.reason}</div>
                </div>
                <div
                  className="text-xs font-mono shrink-0 px-1.5 py-0.5 rounded bg-primary/10 text-primary"
                  title="相关度"
                >
                  {(r.similarity * 100).toFixed(0)}%
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-xs text-muted-foreground">无相关历史话题</p>
        )}
      </section>

      {/* Hexagon */}
      <section className="rounded-lg border border-border bg-card/50 p-4">
        <h3 className="text-xs font-semibold text-muted-foreground mb-3 uppercase tracking-wider">
          意图维度评估
        </h3>
        <div className="flex flex-col md:flex-row items-center gap-5">
          <Hexagon data={insight.hexagon || []} />
          <ul className="flex-1 space-y-1.5 text-xs w-full">
            {(insight.hexagon || []).map((h) => (
              <li key={h.name} className="flex items-start gap-2">
                <span className="font-medium text-foreground w-12 shrink-0">{h.name}</span>
                <span className="font-mono text-primary w-10 shrink-0">{h.score.toFixed(1)}</span>
                <span className="text-muted-foreground">{h.reason}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </motion.div>
  );
}
