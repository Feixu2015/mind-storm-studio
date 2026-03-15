import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Plus, MessageSquare, Trash2, Search, X, GitBranch, Pencil, Check } from "lucide-react";
import type { ConversationSummary } from "@/lib/chatDb";
import { globalSearch } from "@/lib/chatDb";

interface ConversationListProps {
  conversations: ConversationSummary[];
  activeId: string | null;
  onSelect: (id: string) => void;
  onCreate: () => void;
  onDelete: (id: string) => void;
  onRename: (id: string, newTitle: string) => void;
  onSelectNode?: (conversationId: string, nodeId: string) => void;
}

export default function ConversationList({
  conversations,
  activeId,
  onSelect,
  onCreate,
  onDelete,
  onRename,
  onSelectNode,
}: ConversationListProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<{
    conversations: ConversationSummary[];
    nodeMatches: { nodeId: string; conversationId: string; nodeTitle: string; conversationTitle: string }[];
  } | null>(null);
  const [searching, setSearching] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");

  const doSearch = useCallback(async (q: string) => {
    if (!q.trim()) {
      setSearchResults(null);
      return;
    }
    setSearching(true);
    try {
      const results = await globalSearch(q);
      setSearchResults(results);
    } catch (e) {
      console.error("Search error:", e);
    } finally {
      setSearching(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => doSearch(searchQuery), 300);
    return () => clearTimeout(timer);
  }, [searchQuery, doSearch]);

  const isSearching = searchQuery.trim().length > 0;

  const startRename = (id: string, currentTitle: string) => {
    setEditingId(id);
    setEditTitle(currentTitle);
  };

  const confirmRename = () => {
    if (editingId && editTitle.trim()) {
      onRename(editingId, editTitle.trim());
    }
    setEditingId(null);
  };

  return (
    <div className="flex flex-col h-full">
      <div className="p-4 pb-2">
        <div className="flex items-center justify-between mb-3 px-1">
          <div className="flex items-center gap-2">
            <GitBranch className="w-4 h-4 text-primary" />
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              对话列表
            </span>
          </div>
          <button
            onClick={onCreate}
            className="p-1.5 rounded-lg bg-primary/15 text-primary hover:bg-primary/25 transition-colors"
            title="新建对话"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="全局搜索对话和节点…"
            className="w-full bg-secondary border border-border rounded-lg pl-8 pr-8 py-1.5 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary transition-colors"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery("")}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {isSearching && searchResults && (
          <p className="text-[10px] text-muted-foreground mt-1.5 px-1">
            {searchResults.conversations.length} 个对话，{searchResults.nodeMatches.length} 个节点匹配
          </p>
        )}
      </div>

      <div className="flex-1 overflow-y-auto px-2 pb-2">
        <AnimatePresence mode="popLayout">
          {isSearching && searchResults ? (
            <>
              {searchResults.conversations.map((conv) => (
                <motion.button
                  key={`conv-${conv.id}`}
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0 }}
                  onClick={() => {
                    onSelect(conv.id);
                    setSearchQuery("");
                  }}
                  className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg text-left text-sm mb-1 transition-colors border ${
                    conv.id === activeId
                      ? "bg-primary/15 border-primary text-primary"
                      : "border-transparent hover:bg-secondary text-foreground"
                  }`}
                >
                  <MessageSquare className="w-3.5 h-3.5 shrink-0 text-primary" />
                  <span className="truncate text-xs">{conv.title}</span>
                </motion.button>
              ))}

              {searchResults.nodeMatches.map((match) => (
                <motion.button
                  key={`node-${match.nodeId}`}
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0 }}
                  onClick={() => {
                    onSelectNode?.(match.conversationId, match.nodeId);
                    setSearchQuery("");
                  }}
                  className="w-full flex items-start gap-2 px-3 py-2 rounded-lg text-left text-sm mb-1 transition-colors border border-transparent hover:bg-secondary text-foreground"
                >
                  <GitBranch className="w-3.5 h-3.5 shrink-0 text-muted-foreground mt-0.5" />
                  <div className="min-w-0">
                    <span className="truncate text-xs block">{match.nodeTitle}</span>
                    <span className="text-[10px] text-muted-foreground truncate block">
                      {match.conversationTitle}
                    </span>
                  </div>
                </motion.button>
              ))}

              {searchResults.conversations.length === 0 && searchResults.nodeMatches.length === 0 && (
                <p className="text-xs text-muted-foreground text-center py-4">无搜索结果</p>
              )}
            </>
          ) : (
            conversations.map((conv) => (
              <motion.div
                key={conv.id}
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0 }}
                className={`group flex items-center gap-2 px-3 py-2 rounded-lg text-sm mb-1 transition-colors border cursor-pointer ${
                  conv.id === activeId
                    ? "bg-primary/15 border-primary text-primary"
                    : "border-transparent hover:bg-secondary text-foreground"
                }`}
                onClick={() => {
                  if (editingId !== conv.id) onSelect(conv.id);
                }}
              >
                <MessageSquare className="w-3.5 h-3.5 shrink-0" />
                {editingId === conv.id ? (
                  <input
                    autoFocus
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    onBlur={confirmRename}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") confirmRename();
                      if (e.key === "Escape") setEditingId(null);
                    }}
                    onClick={(e) => e.stopPropagation()}
                    className="flex-1 text-xs bg-secondary border border-border rounded px-1.5 py-0.5 outline-none focus:border-primary"
                  />
                ) : (
                  <span className="truncate text-xs flex-1">{conv.title}</span>
                )}
                {editingId !== conv.id && (
                  <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-all">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        startRename(conv.id, conv.title);
                      }}
                      className="p-1 rounded hover:bg-secondary text-muted-foreground hover:text-foreground"
                    >
                      <Pencil className="w-3 h-3" />
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onDelete(conv.id);
                      }}
                      className="p-1 rounded hover:bg-destructive/20 text-muted-foreground hover:text-destructive"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                )}
              </motion.div>
            ))
          )}
        </AnimatePresence>

        {!isSearching && conversations.length === 0 && (
          <div className="flex flex-col items-center justify-center py-8 text-muted-foreground">
            <MessageSquare className="w-8 h-8 mb-2 opacity-30" />
            <p className="text-xs">暂无对话</p>
            <button
              onClick={onCreate}
              className="mt-2 text-xs text-primary hover:underline"
            >
              创建第一个对话
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
