import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { toast } from "@/hooks/use-toast";
import { loadHexagonDimensions, saveHexagonDimensions } from "@/lib/insightsDb";

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
}

const DEFAULTS = ["广度", "深度", "交集", "规律", "涌现", "升华"];

export default function HexagonDimensionSettings({ open, onOpenChange }: Props) {
  const [values, setValues] = useState<string[]>(DEFAULTS);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    loadHexagonDimensions()
      .then((d) => setValues(d.length === 6 ? d : DEFAULTS))
      .catch(() => setValues(DEFAULTS));
  }, [open]);

  const save = async () => {
    setSaving(true);
    try {
      await saveHexagonDimensions(values);
      toast({ title: "维度已保存" });
      onOpenChange(false);
    } catch (e: any) {
      toast({ title: "保存失败", description: e?.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>意图六边形维度</DialogTitle>
          <DialogDescription>
            定义用于评估每个新话题的六个维度。修改后下一次生成的洞察将使用新维度。
          </DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-3 py-2">
          {values.map((v, i) => (
            <div key={i} className="space-y-1">
              <label className="text-xs text-muted-foreground">维度 {i + 1}</label>
              <Input
                value={v}
                onChange={(e) => {
                  const next = [...values];
                  next[i] = e.target.value;
                  setValues(next);
                }}
                maxLength={6}
              />
            </div>
          ))}
        </div>
        <div className="flex justify-between items-center">
          <Button variant="ghost" size="sm" onClick={() => setValues(DEFAULTS)}>
            恢复默认
          </Button>
          <Button onClick={save} disabled={saving || values.some((v) => !v.trim())}>
            {saving ? "保存中…" : "保存"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
