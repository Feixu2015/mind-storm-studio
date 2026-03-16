import { useEffect, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { GitBranch, ArrowLeft, Download } from "lucide-react";
import { ConversationNode, ChatTree } from "@/types/chat";
import ChatMessage from "./ChatMessage";
import ChatInput from "./ChatInput";

interface ChatPanelProps {
  node: ConversationNode;
  tree: ChatTree;
  isLoading: boolean;
  onSend: (message: string) => void;
  onStop: () => void;
  onBranch: (messageIndex: number) => void;
  onNavigateParent: () => void;
}

function nodeToMarkdown(node: ConversationNode, tree: ChatTree): string {
  // Build breadcrumb
  const breadcrumbs: string[] = [];
  let current: ConversationNode | undefined = node;
  while (current) {
    breadcrumbs.unshift(current.title);
    current = current.parentId ? tree.nodes[current.parentId] : undefined;
  }

  let md = `# ${node.title}\n\n`;
  if (breadcrumbs.length > 1) {
    md += `> 路径: ${breadcrumbs.join(" / ")}\n\n`;
  }
  md += `---\n\n`;

  for (const msg of node.messages) {
    const label = msg.role === "user" ? "**用户**" : "**AI**";
    md += `${label}\n\n${msg.content}\n\n---\n\n`;
  }

  return md.trimEnd() + "\n";
}

export default function ChatPanel({
  node,
  tree,
  isLoading,
  onSend,
  onStop,
  onBranch,
  onNavigateParent,
}: ChatPanelProps) {
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [node.messages]);

  const parentNode = node.parentId ? tree.nodes[node.parentId] : null;
  const breadcrumbs: string[] = [];
  let current: ConversationNode | undefined = node;
  while (current) {
    breadcrumbs.unshift(current.title);
    current = current.parentId ? tree.nodes[current.parentId] : undefined;
  }

  const handleDownload = useCallback(() => {
    const md = nodeToMarkdown(node, tree);
    const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${node.title}.md`;
    a.click();
    URL.revokeObjectURL(url);
  }, [node, tree]);

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="border-b border-border px-4 py-3 flex items-center gap-3">
        {parentNode && (
          <button
            onClick={onNavigateParent}
            className="p-1.5 rounded-lg hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors"
            title="返回父节点"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
        )}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <GitBranch className="w-4 h-4 text-primary shrink-0" />
            <h2 className="text-sm font-semibold truncate">{node.title}</h2>
          </div>
          {breadcrumbs.length > 1 && (
            <div className="flex items-center gap-1 mt-0.5 text-[10px] text-muted-foreground">
              {breadcrumbs.map((b, i) => (
                <span key={i} className="flex items-center gap-1">
                  {i > 0 && <span>/</span>}
                  <span className={i === breadcrumbs.length - 1 ? "text-foreground" : ""}>
                    {b}
                  </span>
                </span>
              ))}
            </div>
          )}
        </div>
        {node.messages.length > 0 && (
          <button
            onClick={handleDownload}
            className="p-1.5 rounded-lg hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors"
            title="下载为 Markdown"
          >
            <Download className="w-4 h-4" />
          </button>
        )}
        {node.children.length > 0 && (
          <span className="text-[10px] text-muted-foreground bg-secondary px-2 py-0.5 rounded-full">
            {node.children.length} 个分支
          </span>
        )}
      </div>

      {/* Messages */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto">
        <AnimatePresence mode="popLayout">
          {node.messages.length === 0 ? (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="flex flex-col items-center justify-center h-full text-muted-foreground"
            >
              <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center mb-4">
                <GitBranch className="w-8 h-8 text-primary" />
              </div>
              <p className="text-sm font-medium mb-1">开始对话</p>
              <p className="text-xs text-center max-w-[240px]">
                输入消息开始聊天。你可以随时从任意消息处创建分支来探索子话题。
              </p>
            </motion.div>
          ) : (
            node.messages.map((msg, i) => (
              <ChatMessage
                key={msg.id}
                message={msg}
                index={i}
                messageIndex={i}
                onBranch={onBranch}
              />
            ))
          )}
        </AnimatePresence>

        {isLoading && node.messages.length > 0 && (
          <div className="px-4 py-2">
            <div className="flex gap-1">
              {[0, 1, 2].map((i) => (
                <motion.div
                  key={i}
                  className="w-1.5 h-1.5 rounded-full bg-primary"
                  animate={{ opacity: [0.3, 1, 0.3] }}
                  transition={{
                    duration: 1,
                    repeat: Infinity,
                    delay: i * 0.2,
                  }}
                />
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Input */}
      <ChatInput onSend={onSend} onStop={onStop} isLoading={isLoading} />
    </div>
  );
}
