import { useState, useMemo } from "react";
import { motion } from "framer-motion";
import { GitBranch, MessageSquare, Search, X, Pencil, Trash2, Check } from "lucide-react";
import { ChatTree, ConversationNode } from "@/types/chat";

interface TreeViewProps {
  tree: ChatTree;
  activeNodeId: string;
  onSelectNode: (nodeId: string) => void;
  onRenameNode?: (nodeId: string, newTitle: string) => void;
  onDeleteNode?: (nodeId: string) => void;
}

interface TreeNodeProps {
  node: ConversationNode;
  tree: ChatTree;
  activeNodeId: string;
  onSelectNode: (nodeId: string) => void;
  onRenameNode?: (nodeId: string, newTitle: string) => void;
  onDeleteNode?: (nodeId: string) => void;
  depth: number;
  index: number;
  matchedNodeIds?: Set<string>;
  isRoot?: boolean;
}

function TreeNodeItem({
  node,
  tree,
  activeNodeId,
  onSelectNode,
  onRenameNode,
  onDeleteNode,
  depth,
  index,
  matchedNodeIds,
  isRoot,
}: TreeNodeProps) {
  const isActive = node.id === activeNodeId;
  const hasMessages = node.messages.length > 0;
  const isMatch = matchedNodeIds?.has(node.id);
  const [editing, setEditing] = useState(false);
  const [editTitle, setEditTitle] = useState("");
  const children = node.children
    .map((id) => tree.nodes[id])
    .filter(Boolean);

  const startEdit = (e: React.MouseEvent) => {
    e.stopPropagation();
    setEditTitle(node.title);
    setEditing(true);
  };

  const confirmEdit = () => {
    if (editTitle.trim() && onRenameNode) {
      onRenameNode(node.id, editTitle.trim());
    }
    setEditing(false);
  };

  return (
    <div className="flex items-start gap-0">
      <div className="flex flex-col items-center">
        <div className="group relative">
          <motion.button
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: depth * 0.05 + index * 0.03 }}
            onClick={() => onSelectNode(node.id)}
            className={`
              relative flex items-center gap-2 px-3 py-2 rounded-lg text-sm
              whitespace-nowrap cursor-pointer transition-all duration-200 min-w-[100px] max-w-[180px]
              border
              ${
                isActive
                  ? "bg-primary/15 border-primary text-primary glow-primary-subtle"
                  : isMatch
                  ? "bg-primary/10 border-primary/50 text-primary"
                  : "bg-node border-border text-secondary-foreground hover:border-node-hover hover:bg-node-hover/10"
              }
            `}
          >
            {hasMessages ? (
              <MessageSquare className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <GitBranch className="w-3.5 h-3.5 shrink-0" />
            )}
            {editing ? (
              <input
                autoFocus
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                onBlur={confirmEdit}
                onKeyDown={(e) => {
                  if (e.key === "Enter") confirmEdit();
                  if (e.key === "Escape") setEditing(false);
                }}
                onClick={(e) => e.stopPropagation()}
                className="w-full text-xs bg-secondary border border-border rounded px-1 py-0 outline-none focus:border-primary"
              />
            ) : (
              <span className="truncate text-xs">{node.title}</span>
            )}
            {!editing && node.messages.length > 0 && (
              <span className="text-[10px] text-muted-foreground ml-auto">
                {Math.ceil(node.messages.length / 2)}
              </span>
            )}
          </motion.button>

          {/* Action buttons on hover */}
          {!editing && (
            <div className="absolute -right-1 -top-1 flex gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
              {onRenameNode && (
                <button
                  onClick={startEdit}
                  className="p-0.5 rounded bg-secondary border border-border text-muted-foreground hover:text-foreground"
                  title="重命名"
                >
                  <Pencil className="w-2.5 h-2.5" />
                </button>
              )}
              {onDeleteNode && !isRoot && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeleteNode(node.id);
                  }}
                  className="p-0.5 rounded bg-secondary border border-border text-muted-foreground hover:text-destructive"
                  title="删除分支"
                >
                  <Trash2 className="w-2.5 h-2.5" />
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {children.length > 0 && (
        <div className="flex flex-col gap-2 ml-2 relative">
          <div className="absolute left-0 top-0 bottom-0 w-px bg-border -translate-x-1" />
          {children.map((child, i) => (
            <div key={child.id} className="flex items-center">
              <div className={`w-2 h-px ${child.id === activeNodeId ? 'bg-primary' : 'bg-border'}`} />
              <TreeNodeItem
                node={child}
                tree={tree}
                activeNodeId={activeNodeId}
                onSelectNode={onSelectNode}
                onRenameNode={onRenameNode}
                onDeleteNode={onDeleteNode}
                depth={depth + 1}
                index={i}
                matchedNodeIds={matchedNodeIds}
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function TreeView({
  tree,
  activeNodeId,
  onSelectNode,
  onRenameNode,
  onDeleteNode,
}: TreeViewProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const rootNode = tree.nodes[tree.rootId];

  const matchedNodeIds = useMemo(() => {
    if (!searchQuery.trim()) return undefined;
    const q = searchQuery.toLowerCase();
    const matched = new Set<string>();
    for (const node of Object.values(tree.nodes)) {
      if (node.title.toLowerCase().includes(q)) {
        matched.add(node.id);
        continue;
      }
      if (node.messages.some((m) => m.content.toLowerCase().includes(q))) {
        matched.add(node.id);
      }
    }
    return matched;
  }, [searchQuery, tree.nodes]);

  if (!rootNode) return null;

  return (
    <div className="flex flex-col h-full">
      <div className="p-4 pb-2">
        <div className="flex items-center gap-2 mb-3 px-1">
          <GitBranch className="w-4 h-4 text-primary" />
          <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            对话树
          </span>
        </div>
        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="搜索节点或会话内容…"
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
        {matchedNodeIds && (
          <p className="text-[10px] text-muted-foreground mt-1.5 px-1">
            找到 {matchedNodeIds.size} 个匹配节点
          </p>
        )}
      </div>
      <div className="flex-1 overflow-auto p-4 pt-2">
        <TreeNodeItem
          node={rootNode}
          tree={tree}
          activeNodeId={activeNodeId}
          onSelectNode={onSelectNode}
          onRenameNode={onRenameNode}
          onDeleteNode={onDeleteNode}
          depth={0}
          index={0}
          matchedNodeIds={matchedNodeIds}
          isRoot
        />
      </div>
    </div>
  );
}
