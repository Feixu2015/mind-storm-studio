import { useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { getGlobalSystemPromptTemplate, loadSystemPromptTemplates, SystemPromptTemplate } from "@/lib/systemPromptDb";

interface NewConversationDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreate: (systemPromptTemplateId?: string | null) => void;
}

const GLOBAL_VALUE = "__global__";

export default function NewConversationDialog({ open, onOpenChange, onCreate }: NewConversationDialogProps) {
  const [templates, setTemplates] = useState<SystemPromptTemplate[]>([]);
  const [globalTemplate, setGlobalTemplate] = useState<SystemPromptTemplate | null>(null);
  const [selectedId, setSelectedId] = useState(GLOBAL_VALUE);

  useEffect(() => {
    if (!open) return;
    Promise.all([loadSystemPromptTemplates(), getGlobalSystemPromptTemplate()]).then(([all, global]) => {
      setTemplates(all);
      setGlobalTemplate(global);
      setSelectedId(GLOBAL_VALUE);
    }).catch(console.error);
  }, [open]);

  const submit = () => {
    onCreate(selectedId === GLOBAL_VALUE ? null : selectedId);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>新建对话</DialogTitle>
          <DialogDescription>可选择一个系统提示词模板；不选择时使用当前全局模板。</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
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
          <Button onClick={submit} className="w-full">
            <Plus className="w-4 h-4" /> 创建对话
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}