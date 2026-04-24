import { useEffect, useState } from "react";
import { Plus, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { getGlobalSystemPromptTemplate, loadSystemPromptTemplates, SystemPromptTemplate } from "@/lib/systemPromptDb";

interface NewConversationDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreate: (systemPromptTemplateId?: string | null, initialPrompt?: string) => void;
}

const GLOBAL_VALUE = "__global__";

export default function NewConversationDialog({ open, onOpenChange, onCreate }: NewConversationDialogProps) {
  const [templates, setTemplates] = useState<SystemPromptTemplate[]>([]);
  const [globalTemplate, setGlobalTemplate] = useState<SystemPromptTemplate | null>(null);
  const [selectedId, setSelectedId] = useState(GLOBAL_VALUE);
  const [prompt, setPrompt] = useState("");

  useEffect(() => {
    if (!open) return;
    Promise.all([loadSystemPromptTemplates(), getGlobalSystemPromptTemplate()]).then(([all, global]) => {
      setTemplates(all);
      setGlobalTemplate(global);
      setSelectedId(GLOBAL_VALUE);
      setPrompt("");
    }).catch(console.error);
  }, [open]);

  const submit = () => {
    onCreate(selectedId === GLOBAL_VALUE ? null : selectedId, prompt.trim());
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>新建对话</DialogTitle>
          <DialogDescription>先写下你要问的问题；模板只是辅助设定。</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <Textarea
            value={prompt}
            onChange={(event) => setPrompt(event.target.value)}
            placeholder="输入你的第一条提示…"
            className="min-h-32 resize-none text-sm"
            autoFocus
          />
          <div className="space-y-2">
            <p className="text-xs text-muted-foreground">提示词模板（可选）</p>
          <Select value={selectedId} onValueChange={setSelectedId}>
            <SelectTrigger>
              <SelectValue placeholder="选择提示词模板" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={GLOBAL_VALUE}>使用全局模板{globalTemplate ? `：${globalTemplate.title}` : ""}</SelectItem>
              {templates.map((template) => (
                <SelectItem key={template.id} value={template.id}>{template.title}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          </div>
          <Button onClick={submit} className="w-full" disabled={!prompt.trim()}>
            {prompt.trim() ? <Send className="w-4 h-4" /> : <Plus className="w-4 h-4" />} 开始对话
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}