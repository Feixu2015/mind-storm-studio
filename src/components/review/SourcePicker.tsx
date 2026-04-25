import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Search, MessageSquare, GitBranch, Plus, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { ConversationSummary } from "@/lib/chatDb";

interface NodeOption {
  id: string;
  title: string;
  message_count: number;
}

interface SourcePickerProps {
  open: boolean;
  onClose: () => void;
  onAdd: (conversationId: string, nodeId: string | null) => void;
}

export default function SourcePicker({ open, onClose, onAdd }: SourcePickerProps) {
  const [convs, setConvs] = useState<ConversationSummary[]>([]);
  const [search, setSearch] = useState("");
  const [selectedConv, setSelectedConv] = useState<string | null>(null);
  const [nodes, setNodes] = useState<NodeOption[]>([]);

  useEffect(() => {
    if (!open) return;
    const sb = supabase as any;
    sb.from("conversations")
      .select("*")
      .is("deleted_at", null)
      .order("updated_at", { ascending: false })
      .then(({ data }: any) => setConvs(data || []));
  }, [open]);

  useEffect(() => {
    if (!selectedConv) { setNodes([]); return; }
    const sb = supabase as any;
    (async () => {
      const { data: dbNodes } = await sb
        .from("conversation_nodes")
        .select("id, title")
        .eq("conversation_id", selectedConv)
        .is("deleted_at", null);
      const ids = (dbNodes || []).map((n: any) => n.id);
      if (!ids.length) { setNodes([]); return; }
      const { data: msgs } = await sb
        .from("messages")
        .select("node_id")
        .in("node_id", ids);
      const counts: Record<string, number> = {};
      (msgs || []).forEach((m: any) => { counts[m.node_id] = (counts[m.node_id] || 0) + 1; });
      setNodes((dbNodes || []).map((n: any) => ({
        id: n.id, title: n.title, message_count: counts[n.id] || 0,
      })));
    })();
  }, [selectedConv]);

  if (!open) return null;

  const filtered = convs.filter(c =>
    !search || c.title.toLowerCase().includes(search.toLowerCase())
  );

  const handleAddWhole = (convId: string) => {
    onAdd(convId, null);
    onClose();
  };
  const handleAddNode = (convId: string, nodeId: string) => {
    onAdd(convId, nodeId);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-background/80 backdrop-blur-sm flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        className="w-full max-w-3xl h-[70vh] bg-card border border-border rounded-xl shadow-2xl flex flex-col overflow-hidden"
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-border">
          <h3 className="text-sm font-semibold">选择思考来源</h3>
          <button onClick={onClose} className="p-1 hover:bg-secondary rounded">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-1 min-h-0">
          {/* 对话列表 */}
          <div className="w-1/2 border-r border-border flex flex-col">
            <div className="p-3 border-b border-border">
              <div className="relative">
                <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="搜索对话…"
                  className="w-full pl-8 pr-3 py-1.5 text-xs bg-secondary rounded border border-border focus:border-primary outline-none"
                />
              </div>
            </div>
            <div className="flex-1 overflow-auto">
              {filtered.map(c => (
                <button
                  key={c.id}
                  onClick={() => setSelectedConv(c.id)}
                  className={`w-full text-left px-3 py-2 border-b border-border/50 hover:bg-secondary transition-colors ${
                    selectedConv === c.id ? "bg-secondary" : ""
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <MessageSquare className="w-3 h-3 text-muted-foreground shrink-0" />
                    <span className="text-xs truncate flex-1">{c.title}</span>
                  </div>
                </button>
              ))}
              {filtered.length === 0 && (
                <div className="text-center text-xs text-muted-foreground py-8">暂无对话</div>
              )}
            </div>
          </div>

          {/* 节点列表 */}
          <div className="w-1/2 flex flex-col">
            {selectedConv ? (
              <>
                <div className="p-3 border-b border-border flex items-center justify-between">
                  <span className="text-xs text-muted-foreground">选择粒度</span>
                  <button
                    onClick={() => handleAddWhole(selectedConv)}
                    className="flex items-center gap-1 px-2 py-1 text-[11px] bg-primary text-primary-foreground rounded hover:bg-primary/90"
                  >
                    <Plus className="w-3 h-3" />
                    引用整个对话
                  </button>
                </div>
                <div className="flex-1 overflow-auto">
                  {nodes.map(n => (
                    <button
                      key={n.id}
                      onClick={() => handleAddNode(selectedConv, n.id)}
                      className="w-full text-left px-3 py-2 border-b border-border/50 hover:bg-secondary transition-colors group"
                    >
                      <div className="flex items-center gap-2">
                        <GitBranch className="w-3 h-3 text-primary shrink-0" />
                        <span className="text-xs truncate flex-1">{n.title}</span>
                        <span className="text-[10px] text-muted-foreground">{n.message_count} 条</span>
                        <Plus className="w-3 h-3 opacity-0 group-hover:opacity-100 text-primary" />
                      </div>
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <div className="flex-1 flex items-center justify-center text-xs text-muted-foreground">
                左侧选择一个对话
              </div>
            )}
          </div>
        </div>
      </motion.div>
    </div>
  );
}
