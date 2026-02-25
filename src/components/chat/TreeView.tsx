import { motion } from "framer-motion";
import { GitBranch, MessageSquare } from "lucide-react";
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
}

function TreeNodeItem({
  node,
  tree,
  activeNodeId,
  onSelectNode,
  depth,
  index,
}: TreeNodeProps) {
  const isActive = node.id === activeNodeId;
  const hasMessages = node.messages.length > 0;
  const children = node.children
    .map((id) => tree.nodes[id])
    .filter(Boolean);

  return (
    <div className="flex items-start gap-0">
      {/* This node */}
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

      {/* Children expand to the right */}
      {children.length > 0 && (
        <div className="flex flex-col gap-2 ml-2 relative">
          {/* Connector line */}
          <div className="absolute left-0 top-0 bottom-0 w-px bg-border -translate-x-1" />
          {children.map((child, i) => (
            <div key={child.id} className="flex items-center">
              {/* Horizontal connector */}
              <div className={`w-2 h-px ${child.id === activeNodeId ? 'bg-primary' : 'bg-border'}`} />
              <TreeNodeItem
                node={child}
                tree={tree}
                activeNodeId={activeNodeId}
                onSelectNode={onSelectNode}
                depth={depth + 1}
                index={i}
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
  const rootNode = tree.nodes[tree.rootId];
  if (!rootNode) return null;

  return (
    <div className="p-4 overflow-auto h-full">
      <div className="flex items-center gap-2 mb-4 px-1">
        <GitBranch className="w-4 h-4 text-primary" />
        <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          对话树
        </span>
      </div>
      <TreeNodeItem
        node={rootNode}
        tree={tree}
        activeNodeId={activeNodeId}
        onSelectNode={onSelectNode}
        depth={0}
        index={0}
      />
    </div>
  );
}
