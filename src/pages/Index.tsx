import { useState, useCallback, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import { PanelLeftClose, PanelLeftOpen, GitBranch, Trash2, Globe, Brain, Zap, LogOut, Settings, Microscope, Hexagon } from "lucide-react";
import { useChatTree } from "@/hooks/useChatTree";
import ConversationList from "@/components/chat/ConversationList";
import TreeView from "@/components/chat/TreeView";
import ChatPanel from "@/components/chat/ChatPanel";
import TrashPanel from "@/components/chat/TrashPanel";
import KnowledgeGraphPanel from "@/components/knowledge/KnowledgeGraphPanel";
import ActionPanel from "@/components/action/ActionPanel";
import ReviewPanel from "@/components/review/ReviewPanel";
import NewConversationDialog from "@/components/chat/NewConversationDialog";
import SystemPromptSettings from "@/components/settings/SystemPromptSettings";
import HexagonDimensionSettings from "@/components/settings/HexagonDimensionSettings";
import { linkBlueprintConversation } from "@/lib/blueprintDb";
import { useAuth } from "@/contexts/AuthContext";

type AppMode = "think" | "review" | "action";

const Index = () => {
  const [searchParams] = useSearchParams();
  const {
    conversations,
    activeConversationId,
    tree,
    activeNode,
    isLoading,
    isLoadingTree,
    setIsLoading,
    setTree,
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
    updateNode,
  } = useChatTree();

  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [sidebarTab, setSidebarTab] = useState<"conversations" | "tree" | "trash">("conversations");
  const [graphOpen, setGraphOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [hexSettingsOpen, setHexSettingsOpen] = useState(false);
  const [newConversationOpen, setNewConversationOpen] = useState(false);
  const [appMode, setAppMode] = useState<AppMode>("think");
  const { logout } = useAuth();

  const handleLogout = async () => {
    await logout();
  };

  // 自动加载URL参数中的对话
  useEffect(() => {
    const conversationId = searchParams.get('conversationId');
    if (conversationId && !activeConversationId) {
      selectConversation(conversationId);
    }
  }, [searchParams, activeConversationId, selectConversation]);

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
    setAppMode("think");
    setSidebarTab("tree");
  };

  // 创建一个处理来源对话链接的函数
  const handleNavigateToSourceConversation = async (conversationId: string) => {
    await selectConversation(conversationId);
    setAppMode("think");
    setSidebarTab("tree");
  };

  const handleCreateConversation = useCallback(async (systemPromptTemplateId?: string | null, initialPrompt?: string) => {
    await createNewConversation(systemPromptTemplateId, initialPrompt);
    setSidebarTab("tree");
  }, [createNewConversation]);

  const handleCreateThinkFromBlueprint = useCallback(async (blueprintId: string) => {
    // Create a new conversation linked to this blueprint
    await createNewConversation(null);
    // After creation, the activeConversationId will be set
    // We link it in a timeout to ensure state is updated
    setTimeout(async () => {
      const convs = conversations;
      if (convs.length > 0) {
        try {
          await linkBlueprintConversation(blueprintId, convs[0].id);
        } catch (e) { console.error(e); }
      }
    }, 500);
    setAppMode("think");
    setSidebarTab("tree");
  }, [createNewConversation, conversations]);

  return (
    <div className="flex h-screen w-full bg-background overflow-hidden">
      {/* Mode switcher + Sidebar */}
      {appMode === "think" && (
        <motion.div
          initial={false}
          animate={{ width: sidebarOpen ? 320 : 0 }}
          transition={{ duration: 0.25, ease: "easeInOut" }}
          className="shrink-0 overflow-hidden border-r border-border bg-card"
        >
          <div className="w-[320px] h-full flex flex-col">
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
                  onCreate={() => setNewConversationOpen(true)}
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
      )}

      {/* Main */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top bar */}
        <div className="h-11 border-b border-border flex items-center px-3 gap-2 shrink-0">
          {appMode === "think" && (
            <button
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="p-1.5 rounded-lg hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors"
            >
              {sidebarOpen ? <PanelLeftClose className="w-4 h-4" /> : <PanelLeftOpen className="w-4 h-4" />}
            </button>
          )}

          {/* Mode tabs */}
          <div className="flex items-center gap-1 bg-secondary rounded-lg p-0.5">
            <button
              onClick={() => setAppMode("think")}
              className={`flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium transition-colors ${
                appMode === "think"
                  ? "bg-background text-primary shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Brain className="w-3.5 h-3.5" />
              思考
            </button>
            <button
              onClick={() => setAppMode("review")}
              className={`flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium transition-colors ${
                appMode === "review"
                  ? "bg-background text-primary shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Microscope className="w-3.5 h-3.5" />
              审视
            </button>
            <button
              onClick={() => setAppMode("action")}
              className={`flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium transition-colors ${
                appMode === "action"
                  ? "bg-background text-primary shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Zap className="w-3.5 h-3.5" />
              行动
            </button>
          </div>

          <div className="flex-1" />

          <button
            onClick={() => setHexSettingsOpen(true)}
            className="p-1.5 rounded-lg hover:bg-secondary text-muted-foreground hover:text-primary transition-colors flex items-center gap-1.5"
            title="意图六边形维度"
          >
            <Hexagon className="w-4 h-4" />
          </button>

          <button
            onClick={() => setSettingsOpen(true)}
            className="p-1.5 rounded-lg hover:bg-secondary text-muted-foreground hover:text-primary transition-colors flex items-center gap-1.5"
            title="设置"
          >
            <Settings className="w-4 h-4" />
            <span className="text-[10px] font-medium hidden sm:inline">设置</span>
          </button>

          {appMode === "think" && (
            <button
              onClick={() => setGraphOpen(true)}
              className="p-1.5 rounded-lg hover:bg-secondary text-muted-foreground hover:text-primary transition-colors flex items-center gap-1.5"
              title="知识图谱"
            >
              <Globe className="w-4 h-4" />
              <span className="text-[10px] font-medium hidden sm:inline">知识图谱</span>
            </button>
          )}

          <button
            onClick={handleLogout}
            className="p-1.5 rounded-lg hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors flex items-center gap-1.5"
            title="登出"
          >
            <LogOut className="w-4 h-4" />
            <span className="text-[10px] font-medium hidden sm:inline">登出</span>
          </button>
        </div>

        {/* Content area */}
        <div className="flex-1 min-h-0">
          {appMode === "think" ? (
            isLoadingTree ? (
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
                conversationId={activeConversationId ?? undefined}
                isLoading={isLoading}
                setIsLoading={setIsLoading}
                setTree={setTree}
                onSend={sendMessage}
                onStop={stopGeneration}
                onBranch={handleBranch}
                onNavigateParent={handleNavigateParent}
                onUpdateNode={updateNode}
                onSelectNode={setActiveNode}
                onNavigateConversation={handleNavigateToSourceConversation}
              />
            ) : (
              <div className="flex flex-col items-center justify-center h-full text-muted-foreground">
                <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center mb-4">
                  <Brain className="w-8 h-8 text-primary" />
                </div>
                <p className="text-sm font-medium mb-1">思考空间</p>
                <p className="text-xs text-center max-w-[280px] mb-4">
                  支持分支对话的 AI 思考工具。创建新对话开始思考。
                </p>
                <button
                  onClick={() => setNewConversationOpen(true)}
                  className="px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 transition-colors"
                >
                  新建对话
                </button>
              </div>
            )
          ) : appMode === "review" ? (
            <ReviewPanel onSelectConversation={handleNavigateToSourceConversation} />
          ) : (
            <ActionPanel
              conversations={conversations}
              onCreateThinkSession={handleCreateThinkFromBlueprint}
              onSelectConversation={handleNavigateToSourceConversation}
            />
          )}
        </div>
      </div>

      {/* Knowledge Graph Panel */}
      <KnowledgeGraphPanel
        open={graphOpen}
        onClose={() => setGraphOpen(false)}
        onNavigateConversation={handleGraphNavigate}
      />
      <NewConversationDialog
        open={newConversationOpen}
        onOpenChange={setNewConversationOpen}
        onCreate={handleCreateConversation}
      />
      <SystemPromptSettings open={settingsOpen} onOpenChange={setSettingsOpen} />
      <HexagonDimensionSettings open={hexSettingsOpen} onOpenChange={setHexSettingsOpen} />
    </div>
  );
};

export default Index;