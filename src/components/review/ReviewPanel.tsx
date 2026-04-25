import { useEffect, useState, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Plus, Loader2, Microscope, Trash2, X, MessageSquare, GitBranch,
  Search, Eye, Boxes, GitCommit, Atom, Grid3x3, LayoutGrid, Layers, Sparkles,
} from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import {
  Review, ReviewSource, ReviewDimension, ReviewDimensionPreset,
  loadReviews, createReview, updateReview, deleteReview,
  loadReviewSources, addReviewSource, removeReviewSource,
  loadDimensions, createDimension, loadPresets,
} from "@/lib/reviewDb";
import SourcePicker from "./SourcePicker";
import DimensionEditor from "./DimensionEditor";

const ICON_MAP: Record<string, any> = {
  Eye, Boxes, GitCommit, Atom, Grid3x3, LayoutGrid, Layers,
};

interface ReviewPanelProps {
  onSelectConversation?: (conversationId: string) => void;
}

export default function ReviewPanel({ onSelectConversation }: ReviewPanelProps) {
  const [reviews, setReviews] = useState<Review[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [activeReview, setActiveReview] = useState<Review | null>(null);
  const [sources, setSources] = useState<ReviewSource[]>([]);
  const [dimensions, setDimensions] = useState<ReviewDimension[]>([]);
  const [presets, setPresets] = useState<ReviewDimensionPreset[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [showAddDim, setShowAddDim] = useState(false);

  const refreshReviews = useCallback(async () => {
    try {
      const [rs, ps] = await Promise.all([loadReviews(), loadPresets()]);
      setReviews(rs);
      setPresets(ps);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  }, []);

  const refreshActive = useCallback(async () => {
    if (!activeId) {
      setActiveReview(null); setSources([]); setDimensions([]); return;
    }
    try {
      const r = reviews.find(x => x.id === activeId);
      setActiveReview(r || null);
      const [s, d] = await Promise.all([
        loadReviewSources(activeId),
        loadDimensions(activeId),
      ]);
      setSources(s);
      setDimensions(d);
    } catch (e) { console.error(e); }
  }, [activeId, reviews]);

  useEffect(() => { refreshReviews(); }, [refreshReviews]);
  useEffect(() => { refreshActive(); }, [refreshActive]);

  const handleCreate = async () => {
    const r = await createReview();
    await refreshReviews();
    setActiveId(r.id);
  };

  const handleDelete = async (id: string) => {
    if (!confirm("删除此审视？")) return;
    await deleteReview(id);
    if (activeId === id) setActiveId(null);
    await refreshReviews();
  };

  const handleAddSource = async (convId: string, nodeId: string | null) => {
    if (!activeId) return;
    await addReviewSource(activeId, convId, nodeId);
    await refreshActive();
    toast({ title: "已添加来源" });
  };

  const handleAddDimensionFromPreset = async (preset: ReviewDimensionPreset) => {
    if (!activeId) return;
    await createDimension(activeId, {
      title: preset.title,
      description: preset.description,
      preset_key: preset.preset_key,
      sort_order: dimensions.length,
    });
    setShowAddDim(false);
    await refreshActive();
  };

  const handleAddCustomDimension = async () => {
    if (!activeId) return;
    await createDimension(activeId, {
      title: "自定义维度",
      description: "",
      preset_key: null,
      sort_order: dimensions.length,
    });
    setShowAddDim(false);
    await refreshActive();
  };

  const filtered = reviews.filter(r =>
    !search || r.title.toLowerCase().includes(search.toLowerCase())
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full text-muted-foreground">
        <Loader2 className="w-5 h-5 animate-spin" />
      </div>
    );
  }

  return (
    <div className="flex h-full overflow-hidden">
      {/* Left: review list */}
      <div className="w-72 shrink-0 border-r border-border bg-card flex flex-col">
        <div className="p-3 border-b border-border">
          <button
            onClick={handleCreate}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 bg-primary text-primary-foreground rounded text-sm font-medium hover:bg-primary/90"
          >
            <Plus className="w-4 h-4" />
            新建审视
          </button>
          <div className="mt-2 relative">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="搜索审视…"
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-secondary rounded border border-border focus:border-primary outline-none"
            />
          </div>
        </div>
        <div className="flex-1 overflow-auto">
          {filtered.map(r => (
            <div
              key={r.id}
              role="button"
              tabIndex={0}
              onClick={() => setActiveId(r.id)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  setActiveId(r.id);
                }
              }}
              className={`w-full text-left px-3 py-2 border-b border-border/50 hover:bg-secondary transition-colors group cursor-pointer ${
                activeId === r.id ? "bg-secondary" : ""
              }`}
            >
              <div className="flex items-center gap-2">
                <Microscope className="w-3.5 h-3.5 text-primary shrink-0" />
                <span className="text-xs truncate flex-1">{r.title}</span>
                <button
                  type="button"
                  onClick={(e) => { e.stopPropagation(); handleDelete(r.id); }}
                  className="opacity-0 group-hover:opacity-100 p-0.5 hover:text-destructive"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
              <div className="text-[10px] text-muted-foreground ml-5 mt-0.5">
                {new Date(r.updated_at).toLocaleString("zh-CN")}
              </div>
            </div>
          ))}
          {filtered.length === 0 && (
            <div className="text-center text-xs text-muted-foreground py-8 px-4">
              {search ? "未找到匹配项" : "暂无审视，点击新建开始"}
            </div>
          )}
        </div>
      </div>

      {/* Right: workspace */}
      <div className="flex-1 min-w-0 overflow-auto">
        {activeReview ? (
          <div className="max-w-5xl mx-auto p-6 space-y-4">
            {/* Header */}
            <div className="space-y-2">
              <input
                value={activeReview.title}
                onChange={(e) => setActiveReview({ ...activeReview, title: e.target.value })}
                onBlur={() => updateReview(activeReview.id, { title: activeReview.title }).then(refreshReviews)}
                className="w-full bg-transparent text-xl font-semibold outline-none focus:bg-secondary/50 rounded px-2 py-1"
              />
              <textarea
                value={activeReview.target_question}
                onChange={(e) => setActiveReview({ ...activeReview, target_question: e.target.value })}
                onBlur={() => updateReview(activeReview.id, { target_question: activeReview.target_question })}
                placeholder="核心问题/目标对象（将注入到剖析提示词中）…"
                className="w-full bg-secondary/40 border border-border rounded p-2 text-sm outline-none focus:border-primary resize-y min-h-[60px]"
              />
            </div>

            {/* Sources */}
            <div className="border border-border rounded-lg bg-card">
              <div className="flex items-center justify-between px-3 py-2 border-b border-border">
                <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                  思考来源 ({sources.length})
                </h4>
                <button
                  onClick={() => setPickerOpen(true)}
                  className="flex items-center gap-1 px-2 py-1 text-[11px] rounded bg-primary text-primary-foreground hover:bg-primary/90"
                >
                  <Plus className="w-3 h-3" />
                  添加来源
                </button>
              </div>
              <div className="p-3 space-y-1.5">
                {sources.length === 0 ? (
                  <div className="text-xs text-muted-foreground text-center py-4">
                    引用一个或多个思考对话/分支作为剖析素材
                  </div>
                ) : sources.map(s => (
                  <SourceChip
                    key={s.id}
                    source={s}
                    onRemove={async () => { await removeReviewSource(s.id); refreshActive(); }}
                    onOpen={() => onSelectConversation?.(s.conversation_id)}
                  />
                ))}
              </div>
            </div>

            {/* Dimensions */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                  剖析维度 ({dimensions.length})
                </h4>
                <button
                  onClick={() => setShowAddDim(true)}
                  className="flex items-center gap-1 px-2.5 py-1 text-xs rounded bg-secondary hover:bg-secondary/80"
                >
                  <Plus className="w-3.5 h-3.5" />
                  添加维度
                </button>
              </div>

              {dimensions.length === 0 && (
                <div className="border border-dashed border-border rounded-lg p-8 text-center text-xs text-muted-foreground">
                  尚无剖析维度。点击「添加维度」从预设模板或自定义开始。
                </div>
              )}

              <div className="space-y-3">
                {dimensions.map(d => (
                  <DimensionEditor
                    key={d.id}
                    dimension={d}
                    preset={presets.find(p => p.preset_key === d.preset_key)}
                    sources={sources}
                    targetQuestion={activeReview.target_question}
                    onChange={refreshActive}
                  />
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center h-full text-muted-foreground p-8">
            <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center mb-4">
              <Microscope className="w-8 h-8 text-primary" />
            </div>
            <p className="text-sm font-medium mb-1">审视空间</p>
            <p className="text-xs text-center max-w-[320px] mb-4">
              引用思考成果，从多个维度剖析，由 AI 生成可视化 HTML 帮你发现问题与新机会。
            </p>
            <button
              onClick={handleCreate}
              className="px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90"
            >
              新建审视
            </button>
          </div>
        )}
      </div>

      {/* Source picker */}
      <SourcePicker
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        onAdd={handleAddSource}
      />

      {/* Add dimension dialog */}
      <AnimatePresence>
        {showAddDim && (
          <div className="fixed inset-0 z-50 bg-background/80 backdrop-blur-sm flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="w-full max-w-2xl bg-card border border-border rounded-xl shadow-2xl"
            >
              <div className="flex items-center justify-between px-4 py-3 border-b border-border">
                <h3 className="text-sm font-semibold">选择剖析维度</h3>
                <button onClick={() => setShowAddDim(false)} className="p-1 hover:bg-secondary rounded">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-4">
                <div className="grid grid-cols-2 gap-2">
                  {presets.map(p => {
                    const Icon = ICON_MAP[p.icon] || Layers;
                    return (
                      <button
                        key={p.id}
                        onClick={() => handleAddDimensionFromPreset(p)}
                        className="flex items-start gap-3 p-3 border border-border rounded-lg hover:border-primary hover:bg-secondary/50 transition-colors text-left"
                      >
                        <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                          <Icon className="w-4 h-4 text-primary" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-medium truncate">{p.title}</div>
                          <div className="text-[11px] text-muted-foreground line-clamp-2 mt-0.5">{p.description}</div>
                        </div>
                      </button>
                    );
                  })}
                </div>
                <button
                  onClick={handleAddCustomDimension}
                  className="mt-3 w-full flex items-center justify-center gap-2 p-2.5 border border-dashed border-border rounded-lg hover:border-primary hover:bg-secondary/50 transition-colors text-xs text-muted-foreground hover:text-foreground"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  自定义维度（自由编写提示词）
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

function SourceChip({
  source, onRemove, onOpen,
}: {
  source: ReviewSource;
  onRemove: () => void;
  onOpen: () => void;
}) {
  const [title, setTitle] = useState<string>("");
  useEffect(() => {
    (supabase as any)
      .from("conversations")
      .select("title")
      .eq("id", source.conversation_id)
      .maybeSingle()
      .then(({ data }: any) => setTitle(data?.title || "未命名对话"));
  }, [source.conversation_id]);

  return (
    <div className="flex items-center gap-2 px-2.5 py-1.5 bg-secondary/60 rounded text-xs group">
      {source.node_id ? (
        <GitBranch className="w-3 h-3 text-primary shrink-0" />
      ) : (
        <MessageSquare className="w-3 h-3 text-muted-foreground shrink-0" />
      )}
      <button onClick={onOpen} className="flex-1 truncate text-left hover:text-primary">
        {title || "加载中…"}
        {source.node_id && <span className="text-muted-foreground"> / 单节点</span>}
      </button>
      <button onClick={onRemove} className="opacity-0 group-hover:opacity-100 hover:text-destructive">
        <X className="w-3 h-3" />
      </button>
    </div>
  );
}
