import { useState } from "react";
import { motion } from "framer-motion";
import { PanelLeftClose, PanelLeftOpen, GitBranch, Trash2, Globe } from "lucide-react";
import { useChatTree } from "@/hooks/useChatTree";
import ConversationList from "@/components/chat/ConversationList";
import TreeView from "@/components/chat/TreeView";
import ChatPanel from "@/components/chat/ChatPanel";
import TrashPanel from "@/components/chat/TrashPanel";
import KnowledgeGraphPanel from "@/components/knowledge/KnowledgeGraphPanel";

const Index = () => {
  const {
    conversations,
    activeConversationId,
    tree,
    activeNode,
    isLoading,
    isLoadingTree,
    selectConversation,
    createNewConversation,
    deleteConversation,
    renameConversation,
    renameNode,
    softDeleteNode,
    refreshTree,
    setActiveNode,
    createBranch,
    sendMessage,
    stopGeneration,
  } = useChatTree();

  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [sidebarTab, setSidebarTab] = useState<"conversations" | "tree" | "trash">("conversations");
  const [graphOpen, setGraphOpen] = useState(false);

  const handleBranch = (messageIndex: number) => {
    if (tree) createBranch(tree.activeNodeId, messageIndex);
  };

  const handleNavigateParent = () => {
    if (activeNode?.parentId) {
      setActiveNode(activeNode.parentId);
    }
  };

  const handleSelectNode = async (conversationId: string, nodeId: string) => {
    if (conversationId !== activeConversationId) {
      await selectConversation(conversationId);
    }
    setActiveNode(nodeId);
    setSidebarTab("tree");
  };

  const handleGraphNavigate = async (conversationId: string) => {
    await selectConversation(conversationId);
    setSidebarTab("tree");
  };

  return (
    <div className="flex h-screen w-full bg-background overflow-hidden">
      {/* Sidebar */}
      <motion.div
        initial={false}
        animate={{ width: sidebarOpen ? 320 : 0 }}
        transition={{ duration: 0.25, ease: "easeInOut" }}
        className="shrink-0 overflow-hidden border-r border-border bg-card"
      >
        <div className="w-[320px] h-full flex flex-col">
          {/* Sidebar tabs */}
          <div className="flex border-b border-border">
            <button
              onClick={() => setSidebarTab("conversations")}
              className={`flex-1 text-xs py-2 font-medium transition-colors ${
                sidebarTab === "conversations"
                  ? "text-primary border-b-2 border-primary"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              对话
            </button>
            <button
              onClick={() => setSidebarTab("tree")}
              disabled={!tree}
              className={`flex-1 text-xs py-2 font-medium transition-colors disabled:opacity-30 ${
                sidebarTab === "tree"
                  ? "text-primary border-b-2 border-primary"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              分支树
            </button>
            <button
              onClick={() => setSidebarTab("trash")}
              className={`flex-1 text-xs py-2 font-medium transition-colors ${
                sidebarTab === "trash"
                  ? "text-primary border-b-2 border-primary"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Trash2 className="w-3 h-3 inline-block mr-1" />
              回收站
            </button>
          </div>

          <div className="flex-1 min-h-0">
            {sidebarTab === "conversations" ? (
              <ConversationList
                conversations={conversations}
                activeId={activeConversationId}
                onSelect={(id) => {
                  selectConversation(id);
                  setSidebarTab("tree");
                }}
                onCreate={createNewConversation}
                onDelete={deleteConversation}
                onRename={renameConversation}
                onSelectNode={handleSelectNode}
              />
            ) : sidebarTab === "tree" && tree ? (
              <TreeView
                tree={tree}
                activeNodeId={tree.activeNodeId}
                onSelectNode={setActiveNode}
                onRenameNode={renameNode}
                onDeleteNode={softDeleteNode}
              />
            ) : sidebarTab === "trash" ? (
              <TrashPanel onRestore={refreshTree} />
            ) : null}
          </div>
        </div>
      </motion.div>

      {/* Main */}
      <div className="flex-1 flex flex-col min-w-0">
        <div className="h-11 border-b border-border flex items-center px-3 gap-2 shrink-0">
          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="p-1.5 rounded-lg hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors"
          >
            {sidebarOpen ? <PanelLeftClose className="w-4 h-4" /> : <PanelLeftOpen className="w-4 h-4" />}
          </button>
          <span className="text-xs font-mono text-muted-foreground tracking-wide">
            BranchChat
          </span>
          <div className="flex-1" />
          <button
            onClick={() => setGraphOpen(true)}
            className="p-1.5 rounded-lg hover:bg-secondary text-muted-foreground hover:text-primary transition-colors flex items-center gap-1.5"
            title="知识图谱"
          >
            <Globe className="w-4 h-4" />
            <span className="text-[10px] font-medium hidden sm:inline">知识图谱</span>
          </button>
        </div>

        <div className="flex-1 min-h-0">
          {isLoadingTree ? (
            <div className="flex items-center justify-center h-full text-muted-foreground">
              <div className="flex flex-col items-center gap-2">
                <motion.div
                  animate={{ rotate: 360 }}
                  transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                >
                  <GitBranch className="w-6 h-6 text-primary" />
                </motion.div>
                <span className="text-xs">加载中…</span>
              </div>
            </div>
          ) : tree && activeNode ? (
            <ChatPanel
              node={activeNode}
              tree={tree}
              isLoading={isLoading}
              onSend={sendMessage}
              onStop={stopGeneration}
              onBranch={handleBranch}
              onNavigateParent={handleNavigateParent}
            />
          ) : (
            <div className="flex flex-col items-center justify-center h-full text-muted-foreground">
              <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center mb-4">
                <GitBranch className="w-8 h-8 text-primary" />
              </div>
              <p className="text-sm font-medium mb-1">BranchChat</p>
              <p className="text-xs text-center max-w-[280px] mb-4">
                支持分支对话的 AI 聊天工具。创建新对话开始使用。
              </p>
              <button
                onClick={createNewConversation}
                className="px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 transition-colors"
              >
                新建对话
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Knowledge Graph Panel */}
      <KnowledgeGraphPanel
        open={graphOpen}
        onClose={() => setGraphOpen(false)}
        onNavigateConversation={handleGraphNavigate}
      />
    </div>
  );
};

export default Index;
