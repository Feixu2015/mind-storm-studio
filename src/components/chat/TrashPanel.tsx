import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Trash2, RotateCcw, GitBranch, MessageSquare } from "lucide-react";
import { loadDeletedBranches, restoreNode, type DeletedBranch } from "@/lib/chatDb";
import { supabase } from "@/integrations/supabase/client";

interface DeletedConversation {
  id: string;
  title: string;
  deletedAt: string;
}

interface TrashPanelProps {
  onRestore: () => void;
}

export default function TrashPanel({ onRestore }: TrashPanelProps) {
  const [branches, setBranches] = useState<DeletedBranch[]>([]);
  const [conversations, setConversations] = useState<DeletedConversation[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = async () => {
    setLoading(true);
    try {
      const [branchData, convRes] = await Promise.all([
        loadDeletedBranches(),
        supabase
          .from("conversations")
          .select("id, title, deleted_at")
          .not("deleted_at", "is", null)
          .order("deleted_at", { ascending: false }),
      ]);
      setBranches(branchData);
      setConversations(
        (convRes.data || []).map((c) => ({
          id: c.id,
          title: c.title,
          deletedAt: c.deleted_at!,
        }))
      );
    } catch (e) {
      console.error("Failed to load trash:", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refresh();
  }, []);

  const handleRestoreBranch = async (id: string) => {
    try {
      await restoreNode(id);
      setBranches((prev) => prev.filter((i) => i.id !== id));
      onRestore();
    } catch (e) {
      console.error("Restore failed:", e);
    }
  };

  const handleRestoreConversation = async (id: string) => {
    try {
      await supabase
        .from("conversations")
        .update({ deleted_at: null })
        .eq("id", id);
      setConversations((prev) => prev.filter((c) => c.id !== id));
      onRestore();
    } catch (e) {
      console.error("Restore conversation failed:", e);
    }
  };

  const isEmpty = branches.length === 0 && conversations.length === 0;

  return (
    <div className="flex flex-col h-full">
      <div className="p-4 pb-2">
        <div className="flex items-center gap-2 mb-3 px-1">
          <Trash2 className="w-4 h-4 text-muted-foreground" />
          <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            回收站
          </span>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-2 pb-2">
        {loading ? (
          <p className="text-xs text-muted-foreground text-center py-4">加载中…</p>
        ) : isEmpty ? (
          <div className="flex flex-col items-center justify-center py-8 text-muted-foreground">
            <Trash2 className="w-8 h-8 mb-2 opacity-30" />
            <p className="text-xs">回收站为空</p>
          </div>
        ) : (
          <AnimatePresence>
            {/* Deleted conversations */}
            {conversations.map((item) => (
              <motion.div
                key={`conv-${item.id}`}
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -8 }}
                className="group flex items-center gap-2 px-3 py-2 rounded-lg text-sm mb-1 border border-transparent hover:bg-secondary"
              >
                <MessageSquare className="w-3.5 h-3.5 shrink-0 text-muted-foreground" />
                <div className="flex-1 min-w-0">
                  <span className="truncate text-xs block text-foreground">{item.title}</span>
                  <span className="text-[10px] text-muted-foreground">
                    对话 · {new Date(item.deletedAt).toLocaleDateString()}
                  </span>
                </div>
                <button
                  onClick={() => handleRestoreConversation(item.id)}
                  className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-primary/15 text-muted-foreground hover:text-primary transition-all"
                  title="恢复"
                >
                  <RotateCcw className="w-3 h-3" />
                </button>
              </motion.div>
            ))}

            {/* Deleted branches */}
            {branches.map((item) => (
              <motion.div
                key={`branch-${item.id}`}
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -8 }}
                className="group flex items-center gap-2 px-3 py-2 rounded-lg text-sm mb-1 border border-transparent hover:bg-secondary"
              >
                <GitBranch className="w-3.5 h-3.5 shrink-0 text-muted-foreground" />
                <div className="flex-1 min-w-0">
                  <span className="truncate text-xs block text-foreground">{item.title}</span>
                  <span className="text-[10px] text-muted-foreground block truncate" title={item.path}>
                    {item.conversationTitle} › {item.path}
                  </span>
                  <span className="text-[10px] text-muted-foreground">
                    分支 · {new Date(item.deletedAt).toLocaleDateString()}
                  </span>
                </div>
                <button
                  onClick={() => handleRestoreBranch(item.id)}
                  className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-primary/15 text-muted-foreground hover:text-primary transition-all"
                  title="恢复"
                >
                  <RotateCcw className="w-3 h-3" />
                </button>
              </motion.div>
            ))}
          </AnimatePresence>
        )}
      </div>
    </div>
  );
}
