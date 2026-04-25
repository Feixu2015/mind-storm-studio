import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Loader2, Sparkles, Code, Eye, Trash2, ChevronDown, ChevronRight,
  Maximize2, Copy, Download, Check
} from "lucide-react";
import { toast } from "@/hooks/use-toast";
import {
  ReviewDimension, ReviewDimensionPreset, ReviewSource,
  updateDimension, deleteDimension, generateDimensionHtml, fetchSourceContext,
} from "@/lib/reviewDb";

interface DimensionEditorProps {
  dimension: ReviewDimension;
  preset?: ReviewDimensionPreset;
  sources: ReviewSource[];
  targetQuestion: string;
  onChange: () => void;
}

export default function DimensionEditor({
  dimension, preset, sources, targetQuestion, onChange,
}: DimensionEditorProps) {
  const [expanded, setExpanded] = useState(true);
  const [view, setView] = useState<"prompt" | "preview" | "code">("prompt");
  const [generating, setGenerating] = useState(false);
  const [localPrompt, setLocalPrompt] = useState(dimension.prompt);
  const [localTitle, setLocalTitle] = useState(dimension.title);
  const [copied, setCopied] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);

  useEffect(() => { setLocalPrompt(dimension.prompt); }, [dimension.prompt]);
  useEffect(() => { setLocalTitle(dimension.title); }, [dimension.title]);

  const buildPromptFromTemplate = async () => {
    if (!preset) {
      toast({ title: "无预设模板", description: "请直接编辑提示词" });
      return;
    }
    if (sources.length === 0) {
      toast({ title: "请先添加思考来源", variant: "destructive" });
      return;
    }
    setGenerating(true);
    try {
      const ctxParts = await Promise.all(sources.map(s => fetchSourceContext(s)));
      const context = ctxParts.join("\n\n---\n\n");
      const prompt = preset.prompt_template
        .replace("{CONTEXT}", context)
        .replace("{QUESTION}", targetQuestion || "（未指定）");
      setLocalPrompt(prompt);
      await updateDimension(dimension.id, { prompt });
      onChange();
      toast({ title: "提示词已生成" });
    } catch (e: any) {
      toast({ title: "生成失败", description: e.message, variant: "destructive" });
    } finally { setGenerating(false); }
  };

  const generateHtml = async () => {
    if (!localPrompt.trim()) {
      toast({ title: "提示词为空", variant: "destructive" });
      return;
    }
    setGenerating(true);
    try {
      await updateDimension(dimension.id, { prompt: localPrompt, status: "generating" });
      const html = await generateDimensionHtml(dimension.id, localPrompt);
      await updateDimension(dimension.id, { generated_html: html, status: "ready" });
      onChange();
      setView("preview");
      toast({ title: "HTML 已生成" });
    } catch (e: any) {
      await updateDimension(dimension.id, { status: "error" });
      onChange();
      toast({ title: "生成失败", description: e.message, variant: "destructive" });
    } finally { setGenerating(false); }
  };

  const savePrompt = async () => {
    await updateDimension(dimension.id, { prompt: localPrompt });
    onChange();
    toast({ title: "已保存" });
  };

  const saveTitle = async () => {
    if (localTitle === dimension.title) return;
    await updateDimension(dimension.id, { title: localTitle });
    onChange();
  };

  const copyPrompt = () => {
    navigator.clipboard.writeText(localPrompt);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const downloadHtml = () => {
    const blob = new Blob([dimension.generated_html], { type: "text/html" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${dimension.title || "review"}.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDelete = async () => {
    if (!confirm("删除此维度？")) return;
    await deleteDimension(dimension.id);
    onChange();
  };

  return (
    <div className="border border-border rounded-lg bg-card overflow-hidden">
      {/* Header */}
      <div className="flex items-center gap-2 px-3 py-2 bg-secondary/40 border-b border-border">
        <button onClick={() => setExpanded(!expanded)} className="p-0.5 hover:bg-secondary rounded">
          {expanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
        </button>
        {preset && <span className="text-[10px] px-1.5 py-0.5 rounded bg-primary/10 text-primary border border-primary/30">{preset.title}</span>}
        <input
          value={localTitle}
          onChange={(e) => setLocalTitle(e.target.value)}
          onBlur={saveTitle}
          className="flex-1 bg-transparent text-sm font-medium outline-none focus:bg-background rounded px-1"
        />
        {dimension.status === "ready" && (
          <span className="text-[10px] text-green-400 flex items-center gap-1">
            <Check className="w-3 h-3" />已生成
          </span>
        )}
        {dimension.status === "error" && (
          <span className="text-[10px] text-destructive">出错</span>
        )}
        <button
          onClick={handleDelete}
          className="p-1 hover:bg-destructive/10 hover:text-destructive rounded text-muted-foreground"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>

      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0 }}
            animate={{ height: "auto" }}
            exit={{ height: 0 }}
            className="overflow-hidden"
          >
            {/* Tab bar */}
            <div className="flex items-center gap-1 px-3 pt-2 border-b border-border">
              {(["prompt", "preview", "code"] as const).map(v => (
                <button
                  key={v}
                  onClick={() => setView(v)}
                  className={`px-2.5 py-1 text-[11px] rounded-t border-b-2 transition-colors ${
                    view === v
                      ? "border-primary text-primary"
                      : "border-transparent text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {v === "prompt" ? "提示词" : v === "preview" ? "预览" : "HTML 源码"}
                </button>
              ))}
              <div className="flex-1" />
              {view === "prompt" && (
                <>
                  <button
                    onClick={buildPromptFromTemplate}
                    disabled={generating || !preset}
                    className="flex items-center gap-1 px-2 py-1 text-[11px] rounded hover:bg-secondary text-muted-foreground hover:text-foreground disabled:opacity-30"
                    title="基于来源和模板重新生成提示词"
                  >
                    <Sparkles className="w-3 h-3" />
                    填充模板
                  </button>
                  <button
                    onClick={copyPrompt}
                    className="flex items-center gap-1 px-2 py-1 text-[11px] rounded hover:bg-secondary text-muted-foreground hover:text-foreground"
                  >
                    {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    复制
                  </button>
                  <button
                    onClick={savePrompt}
                    className="px-2 py-1 text-[11px] rounded bg-secondary hover:bg-secondary/80"
                  >
                    保存
                  </button>
                  <button
                    onClick={generateHtml}
                    disabled={generating}
                    className="flex items-center gap-1 px-2.5 py-1 text-[11px] rounded bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
                  >
                    {generating ? <Loader2 className="w-3 h-3 animate-spin" /> : <Code className="w-3 h-3" />}
                    生成 HTML
                  </button>
                </>
              )}
              {view === "preview" && dimension.generated_html && (
                <>
                  <button
                    onClick={() => setFullscreen(true)}
                    className="flex items-center gap-1 px-2 py-1 text-[11px] rounded hover:bg-secondary text-muted-foreground hover:text-foreground"
                  >
                    <Maximize2 className="w-3 h-3" />
                    全屏
                  </button>
                  <button
                    onClick={downloadHtml}
                    className="flex items-center gap-1 px-2 py-1 text-[11px] rounded hover:bg-secondary text-muted-foreground hover:text-foreground"
                  >
                    <Download className="w-3 h-3" />
                    下载
                  </button>
                </>
              )}
            </div>

            {/* Content */}
            <div className="p-3">
              {view === "prompt" && (
                <textarea
                  value={localPrompt}
                  onChange={(e) => setLocalPrompt(e.target.value)}
                  placeholder="完整剖析提示词（可手写或点击「填充模板」）…"
                  className="w-full h-64 bg-background border border-border rounded p-2 text-xs font-mono outline-none focus:border-primary resize-y"
                />
              )}
              {view === "preview" && (
                dimension.generated_html ? (
                  <iframe
                    srcDoc={dimension.generated_html}
                    sandbox="allow-scripts"
                    className="w-full h-[500px] border border-border rounded bg-white"
                    title={dimension.title}
                  />
                ) : (
                  <div className="text-center text-xs text-muted-foreground py-12">
                    尚未生成。在「提示词」页签点击「生成 HTML」。
                  </div>
                )
              )}
              {view === "code" && (
                <textarea
                  readOnly
                  value={dimension.generated_html}
                  placeholder="尚无生成的 HTML"
                  className="w-full h-64 bg-background border border-border rounded p-2 text-[11px] font-mono outline-none resize-y"
                />
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Fullscreen preview */}
      {fullscreen && dimension.generated_html && (
        <div className="fixed inset-0 z-50 bg-background flex flex-col">
          <div className="h-10 border-b border-border flex items-center px-3 gap-2 shrink-0">
            <span className="text-sm font-medium">{dimension.title}</span>
            <div className="flex-1" />
            <button onClick={downloadHtml} className="px-2 py-1 text-xs rounded hover:bg-secondary flex items-center gap-1">
              <Download className="w-3 h-3" />下载
            </button>
            <button onClick={() => setFullscreen(false)} className="px-2 py-1 text-xs rounded hover:bg-secondary">
              关闭
            </button>
          </div>
          <iframe
            srcDoc={dimension.generated_html}
            sandbox="allow-scripts"
            className="flex-1 bg-white"
            title={dimension.title}
          />
        </div>
      )}
    </div>
  );
}
