import { useState, useMemo } from "react";
import { motion } from "framer-motion";
import { GitBranch, MessageSquare, Search, X } from "lucide-react";
import { ChatTree, ConversationNode } from "@/types/chat";

interface TreeViewProps {
  tree: ChatTree;
  activeNodeId: string;
  onSelectNode: (nodeId: string) => void;
}

interface TreeNodeProps {
  node: ConversationNode;
  tree: ChatTree;
  activeNodeId: string;
  onSelectNode: (nodeId: string) => void;
  depth: number;
  index: number;
  matchedNodeIds?: Set<string>;
}

function TreeNodeItem({
  node,
  tree,
  activeNodeId,
  onSelectNode,
  depth,
  index,
  matchedNodeIds,
}: TreeNodeProps) {
  const isActive = node.id === activeNodeId;
  const hasMessages = node.messages.length > 0;
  const isMatch = matchedNodeIds?.has(node.id);
  const children = node.children
    .map((id) => tree.nodes[id])
    .filter(Boolean);

  return (
    <div className="flex items-start gap-0">
      <div className="flex flex-col items-center">
        <motion.button
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: depth * 0.05 + index * 0.03 }}
          onClick={() => onSelectNode(node.id)}
          className={`
            relative flex items-center gap-2 px-3 py-2 rounded-lg text-sm
            whitespace-nowrap cursor-pointer transition-all duration-200 min-w-[100px] max-w-[160px]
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
          <span className="truncate text-xs">{node.title}</span>
          {node.messages.length > 0 && (
            <span className="text-[10px] text-muted-foreground ml-auto">
              {Math.ceil(node.messages.length / 2)}
            </span>
          )}
        </motion.button>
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
}: TreeViewProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const rootNode = tree.nodes[tree.rootId];

  const matchedNodeIds = useMemo(() => {
    if (!searchQuery.trim()) return undefined;
    const q = searchQuery.toLowerCase();
    const matched = new Set<string>();
    for (const node of Object.values(tree.nodes)) {
      // 搜索节点标题
      if (node.title.toLowerCase().includes(q)) {
        matched.add(node.id);
        continue;
      }
      // 搜索消息内容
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
          depth={0}
          index={0}
          matchedNodeIds={matchedNodeIds}
        />
      </div>
    </div>
  );
}
