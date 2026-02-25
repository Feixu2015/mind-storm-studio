import { useState } from "react";
import { motion } from "framer-motion";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { useChatTree } from "@/hooks/useChatTree";
import TreeView from "@/components/chat/TreeView";
import ChatPanel from "@/components/chat/ChatPanel";

const Index = () => {
  const {
    tree,
    activeNode,
    isLoading,
    setActiveNode,
    createBranch,
    sendMessage,
    stopGeneration,
  } = useChatTree();

  const [treeOpen, setTreeOpen] = useState(true);

  const handleBranch = (messageIndex: number) => {
    createBranch(tree.activeNodeId, messageIndex);
  };

  const handleNavigateParent = () => {
    if (activeNode.parentId) {
      setActiveNode(activeNode.parentId);
    }
  };

  return (
    <div className="flex h-screen w-full bg-background overflow-hidden">
      {/* Tree Panel */}
      <motion.div
        initial={false}
        animate={{ width: treeOpen ? 320 : 0 }}
        transition={{ duration: 0.25, ease: "easeInOut" }}
        className="shrink-0 overflow-hidden border-r border-border bg-card"
      >
        <div className="w-[320px] h-full">
          <TreeView
            tree={tree}
            activeNodeId={tree.activeNodeId}
            onSelectNode={setActiveNode}
          />
        </div>
      </motion.div>

      {/* Main Chat */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top bar */}
        <div className="h-11 border-b border-border flex items-center px-3 gap-2 shrink-0">
          <button
            onClick={() => setTreeOpen(!treeOpen)}
            className="p-1.5 rounded-lg hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors"
          >
            {treeOpen ? (
              <PanelLeftClose className="w-4 h-4" />
            ) : (
              <PanelLeftOpen className="w-4 h-4" />
            )}
          </button>
          <span className="text-xs font-mono text-muted-foreground tracking-wide">
            BranchChat
          </span>
        </div>

        {/* Chat Panel */}
        <div className="flex-1 min-h-0">
          <ChatPanel
            node={activeNode}
            tree={tree}
            isLoading={isLoading}
            onSend={sendMessage}
            onStop={stopGeneration}
            onBranch={handleBranch}
            onNavigateParent={handleNavigateParent}
          />
        </div>
      </div>
    </div>
  );
};

export default Index;
