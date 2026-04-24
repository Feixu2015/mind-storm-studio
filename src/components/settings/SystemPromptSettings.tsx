import { useEffect, useMemo, useState } from "react";
import { Check, Pencil, Plus, Search, Star, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { toast } from "@/hooks/use-toast";
import {
  archiveSystemPromptTemplate,
  clearGlobalSystemPromptTemplate,
  createSystemPromptTemplate,
  loadSystemPromptTemplates,
  setGlobalSystemPromptTemplate,
  SystemPromptTemplate,
  updateSystemPromptTemplate,
} from "@/lib/systemPromptDb";

interface SystemPromptSettingsProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const emptyDraft = { title: "", description: "", content: "" };

export default function SystemPromptSettings({ open, onOpenChange }: SystemPromptSettingsProps) {
  const [templates, setTemplates] = useState<SystemPromptTemplate[]>([]);
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<SystemPromptTemplate | null>(null);
  const [draft, setDraft] = useState(emptyDraft);
  const [loading, setLoading] = useState(false);

  const activeDraft = useMemo(() => draft.title.trim() && draft.content.trim(), [draft]);

  const refresh = async (q = query) => {
    setLoading(true);
    try {
      setTemplates(await loadSystemPromptTemplates(q));
    } catch (error) {
      console.error(error);
      toast({ title: "提示词模板加载失败", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!open) return;
    const timer = setTimeout(() => refresh(query), 250);
    return () => clearTimeout(timer);
  }, [open, query]);

  const startEdit = (template?: SystemPromptTemplate) => {
    setEditing(template ?? null);
    setDraft(template ? { title: template.title, description: template.description, content: template.content } : emptyDraft);
  };

  const save = async () => {
    if (!activeDraft) return;
    try {
      if (editing) await updateSystemPromptTemplate(editing.id, draft);
      else await createSystemPromptTemplate(draft);
      startEdit();
      await refresh();
      toast({ title: editing ? "模板已更新" : "模板已创建" });
    } catch (error) {
      console.error(error);
      toast({ title: "保存失败", variant: "destructive" });
    }
  };

  const makeGlobal = async (id: string) => {
    try {
      await setGlobalSystemPromptTemplate(id);
      await refresh();
      toast({ title: "全局提示词已切换" });
    } catch (error) {
      console.error(error);
      toast({ title: "设置失败", variant: "destructive" });
    }
  };

  const clearGlobal = async () => {
    try {
      await clearGlobalSystemPromptTemplate();
      if (editing) setEditing({ ...editing, isGlobal: false });
      await refresh();
      toast({ title: "已取消全局提示词" });
    } catch (error) {
      console.error(error);
      toast({ title: "取消失败", variant: "destructive" });
    }
  };

  const archive = async (id: string) => {
    try {
      await archiveSystemPromptTemplate(id);
      await refresh();
      toast({ title: "模板已移除" });
    } catch (error) {
      console.error(error);
      toast({ title: "移除失败", variant: "destructive" });
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-5xl h-[82vh] overflow-hidden p-0 gap-0">
        <DialogHeader className="px-5 py-4 border-b border-border">
          <DialogTitle>系统提示词模板</DialogTitle>
          <DialogDescription>管理对话的默认角色、语气、边界与输出风格。</DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-[minmax(280px,360px)_1fr] min-h-0 flex-1">
          <div className="border-r border-border min-h-0 flex flex-col">
            <div className="p-4 space-y-3 border-b border-border">
              <div className="relative">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="搜索模板…" className="pl-8" />
              </div>
              <Button onClick={() => startEdit()} className="w-full" size="sm">
                <Plus className="w-4 h-4" /> 新建模板
              </Button>
            </div>

            <div className="flex-1 overflow-y-auto p-2">
              {templates.map((template) => (
                <button
                  key={template.id}
                  onClick={() => startEdit(template)}
                  className="w-full text-left p-3 rounded-md border border-transparent hover:bg-secondary transition-colors"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-sm font-medium truncate flex-1">{template.title}</span>
                    {template.isGlobal && <Badge className="shrink-0">全局</Badge>}
                  </div>
                  <p className="text-xs text-muted-foreground line-clamp-2 mt-1">{template.description || template.content}</p>
                </button>
              ))}
              {!loading && templates.length === 0 && <p className="text-xs text-muted-foreground text-center py-8">没有匹配模板</p>}
            </div>
          </div>

          <div className="min-h-0 flex flex-col p-5 gap-4">
            <div className="flex items-center gap-2 text-sm font-medium">
              {editing ? <Pencil className="w-4 h-4 text-primary" /> : <Plus className="w-4 h-4 text-primary" />}
              {editing ? "编辑模板" : "新建模板"}
            </div>
            <Input value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} placeholder="模板名称" />
            <Input value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} placeholder="简短说明" />
            <Textarea
              value={draft.content}
              onChange={(e) => setDraft({ ...draft, content: e.target.value })}
              placeholder="输入系统提示词内容…"
              className="flex-1 min-h-[260px] font-mono text-xs resize-none"
            />
            <div className="flex items-center justify-between gap-2">
              <div className="flex gap-2">
                {editing && !editing.isGlobal && (
                  <Button variant="outline" onClick={() => makeGlobal(editing.id)}>
                    <Star className="w-4 h-4" /> 设为全局
                  </Button>
                )}
                {editing?.isGlobal && (
                  <Button variant="outline" onClick={clearGlobal}>
                    <Star className="w-4 h-4" /> 取消全局
                  </Button>
                )}
                {editing && (
                  <Button variant="destructive" onClick={() => archive(editing.id)}>
                    <Trash2 className="w-4 h-4" /> 移除
                  </Button>
                )}
              </div>
              <Button onClick={save} disabled={!activeDraft}>
                <Check className="w-4 h-4" /> 保存
              </Button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}