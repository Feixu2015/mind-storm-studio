import { useState, useEffect, useCallback, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Loader2, Search, ExternalLink } from "lucide-react";
import { loadKnowledgeGraph, TopicWithConversations, TopicLink } from "@/lib/knowledgeDb";
import KnowledgeGraph2D from "./KnowledgeGraph2D";
import KnowledgeSphere from "./KnowledgeSphere";

type LayoutMode = "force" | "radial" | "3d";

const TYPE_COLORS: Record<string, { dot: string; label: string }> = {
  core: { dot: "#7F77DD", label: "核心概念" },
  tech: { dot: "#1D9E75", label: "技术方法" },
  app: { dot: "#D85A30", label: "应用领域" },
  tool: { dot: "#378ADD", label: "工具平台" },
};

interface KnowledgeGraphPanelProps {
  open: boolean;
  onClose: () => void;
  onNavigateConversation: (conversationId: string) => void;
}

export default function KnowledgeGraphPanel({
  open,
  onClose,
  onNavigateConversation,
}: KnowledgeGraphPanelProps) {
  const [topics, setTopics] = useState<TopicWithConversations[]>([]);
  const [links, setLinks] = useState<TopicLink[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedTopic, setSelectedTopic] = useState<TopicWithConversations | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [layout, setLayout] = useState<LayoutMode>("force");
  const [centerTopicId, setCenterTopicId] = useState<string | null>(null);
  const [tooltip, setTooltip] = useState<{
    topic: TopicWithConversations;
    x: number;
    y: number;
  } | null>(null);
  const graphContainerRef = useRef<HTMLDivElement>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const data = await loadKnowledgeGraph();
      setTopics(data.topics);
      setLinks(data.links);
      if (data.topics.length > 0 && !centerTopicId) {
        setCenterTopicId(data.topics[0].id);
      }
    } catch (e) {
      console.error("Failed to load knowledge graph:", e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (open) {
      loadData();
      setSelectedTopic(null);
      setSearchQuery("");
    }
  }, [open, loadData]);

  const filteredTopics = searchQuery
    ? topics.filter((t) => t.label.toLowerCase().includes(searchQuery.toLowerCase()))
    : topics;

  const handleTopicClick = (topic: TopicWithConversations) => {
    setSelectedTopic(selectedTopic?.id === topic.id ? null : topic);
  };

  const handleTopicHover = (topic: TopicWithConversations | null, event?: MouseEvent) => {
    if (!topic || !event || !graphContainerRef.current) {
      setTooltip(null);
      return;
    }
    const rect = graphContainerRef.current.getBoundingClientRect();
    setTooltip({
      topic,
      x: Math.min(event.clientX - rect.left + 14, rect.width - 220),
      y: Math.max(event.clientY - rect.top - 50, 8),
    });
  };

  const handleConversationClick = (convId: string) => {
    onNavigateConversation(convId);
    onClose();
  };

  const layoutButtons: { key: LayoutMode; label: string }[] = [
    { key: "force", label: "力导向" },
    { key: "radial", label: "放射状" },
    { key: "3d", label: "✦ 3D" },
  ];

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.3 }}
          className="fixed inset-0 z-50 bg-background/95 backdrop-blur-sm flex flex-col"
        >
          {/* Header */}
          <div className="h-12 border-b border-border flex items-center justify-between px-4 shrink-0">
            <div className="flex items-center gap-3">
              <div className="w-2 h-2 rounded-full bg-primary animate-pulse" />
              <h2 className="text-sm font-semibold tracking-wide">知识图谱</h2>
              <span className="text-[10px] text-muted-foreground bg-secondary px-2 py-0.5 rounded-full">
                {topics.length} 个主题
              </span>
            </div>
            <div className="flex items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <input
                  type="text"
                  placeholder="搜索主题…"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="h-7 w-48 pl-8 pr-3 text-xs rounded-lg bg-secondary border border-border focus:outline-none focus:ring-1 focus:ring-ring text-foreground placeholder:text-muted-foreground"
                />
              </div>
              <button
                onClick={onClose}
                className="p-1.5 rounded-lg hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Toolbar */}
          {topics.length > 0 && (
            <div className="flex items-center gap-2 px-4 py-2 border-b border-border shrink-0 flex-wrap">
              {/* Center node selector */}
              <span className="text-xs text-muted-foreground">中心节点</span>
              <select
                value={centerTopicId || ""}
                onChange={(e) => setCenterTopicId(e.target.value)}
                className="text-xs px-2 py-1 rounded-md bg-secondary border border-border text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
              >
                {topics.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>

              <div className="w-px h-4 bg-border" />

              {/* Layout buttons */}
              <div className="flex gap-1">
                {layoutButtons.map((btn) => (
                  <button
                    key={btn.key}
                    onClick={() => setLayout(btn.key)}
                    className={`text-xs px-2.5 py-1 rounded-md border transition-colors ${
                      layout === btn.key
                        ? "bg-secondary border-border text-foreground"
                        : "bg-transparent border-border text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {btn.label}
                  </button>
                ))}
              </div>

              <span className="text-[11px] text-muted-foreground ml-auto">
                {layout === "3d" ? "拖动旋转 · 悬停查看节点" : "点击节点查看详情 · 拖动可移动"}
              </span>
            </div>
          )}

          {/* Content */}
          <div className="flex-1 flex min-h-0">
            {loading ? (
              <div className="flex-1 flex items-center justify-center">
                <Loader2 className="w-6 h-6 text-primary animate-spin" />
              </div>
            ) : topics.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center text-muted-foreground">
                <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center mb-4">
                  <Search className="w-8 h-8 text-primary" />
                </div>
                <p className="text-sm font-medium mb-1">暂无知识图谱</p>
                <p className="text-xs text-center max-w-[280px]">
                  开始对话后，系统会自动提取关键主题构建知识图谱。
                </p>
              </div>
            ) : (
              <>
                {/* Graph area */}
                <div
                  ref={graphContainerRef}
                  className={`flex-1 relative overflow-hidden rounded-lg m-2 border border-border ${
                    layout === "3d" ? "bg-[#080812]" : "bg-secondary"
                  }`}
                >
                  {layout === "3d" ? (
                    <KnowledgeSphere
                      topics={filteredTopics}
                      links={links}
                      selectedTopicId={selectedTopic?.id || null}
                      onTopicClick={handleTopicClick}
                    />
                  ) : (
                    <KnowledgeGraph2D
                      topics={filteredTopics}
                      links={links}
                      layout={layout}
                      centerTopicId={centerTopicId}
                      selectedTopicId={selectedTopic?.id || null}
                      onTopicClick={handleTopicClick}
                      onTopicHover={handleTopicHover}
                    />
                  )}

                  {/* Tooltip (2D only) */}
                  {tooltip && layout !== "3d" && (
                    <div
                      className="absolute z-10 bg-card border border-border rounded-lg px-3 py-2.5 pointer-events-none max-w-[200px]"
                      style={{ left: tooltip.x, top: tooltip.y }}
                    >
                      <div className="text-xs font-medium text-foreground mb-1">
                        {tooltip.topic.label}
                      </div>
                      <div className="text-[10px] text-muted-foreground mb-1">
                        热度: {tooltip.topic.weight} · {tooltip.topic.conversations.length} 个对话
                      </div>
                    </div>
                  )}

                  {/* 3D hint */}
                  {layout === "3d" && (
                    <div className="absolute bottom-3 right-3 text-[10px] text-muted-foreground/30">
                      拖动旋转 · 滚轮缩放
                    </div>
                  )}
                </div>

                {/* Side panel */}
                <AnimatePresence>
                  {selectedTopic && (
                    <motion.div
                      initial={{ width: 0, opacity: 0 }}
                      animate={{ width: 280, opacity: 1 }}
                      exit={{ width: 0, opacity: 0 }}
                      transition={{ duration: 0.2 }}
                      className="border-l border-border bg-card overflow-hidden shrink-0"
                    >
                      <div className="w-[280px] h-full flex flex-col">
                        <div className="p-4 border-b border-border">
                          <div className="flex items-center gap-2 mb-2">
                            <div
                              className="w-3 h-3 rounded-full shrink-0"
                              style={{ backgroundColor: selectedTopic.color }}
                            />
                            <h3 className="text-sm font-semibold truncate">
                              {selectedTopic.label}
                            </h3>
                          </div>
                          <div className="flex items-center gap-3 text-[10px] text-muted-foreground">
                            <span>热度: {selectedTopic.weight}</span>
                            <span>关联: {selectedTopic.conversations.length} 个对话</span>
                          </div>
                        </div>

                        <div className="flex-1 overflow-y-auto p-2">
                          <p className="text-[10px] text-muted-foreground px-2 mb-2 uppercase tracking-wider">
                            关联对话
                          </p>
                          {selectedTopic.conversations.map((conv) => (
                            <button
                              key={conv.id}
                              onClick={() => handleConversationClick(conv.id)}
                              className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-left text-xs hover:bg-secondary transition-colors group"
                            >
                              <span className="flex-1 truncate">{conv.title}</span>
                              <ExternalLink className="w-3 h-3 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                            </button>
                          ))}
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </>
            )}
          </div>

          {/* Bottom: legend + topic chips */}
          {topics.length > 0 && (
            <div className="border-t border-border px-4 py-2 shrink-0">
              {/* Legend */}
              <div className="flex gap-4 mb-2">
                {Object.entries(TYPE_COLORS).map(([key, { dot, label }]) => (
                  <div key={key} className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                    <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: dot }} />
                    {label}
                  </div>
                ))}
              </div>
              {/* Topic chips */}
              <div className="flex gap-1.5 overflow-x-auto">
                {filteredTopics.slice(0, 20).map((topic) => (
                  <button
                    key={topic.id}
                    onClick={() => handleTopicClick(topic)}
                    className={`shrink-0 px-2.5 py-1 rounded-full text-[10px] font-medium transition-all ${
                      selectedTopic?.id === topic.id
                        ? "ring-1 ring-primary text-primary-foreground"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                    style={{
                      backgroundColor:
                        selectedTopic?.id === topic.id
                          ? topic.color
                          : `${topic.color}20`,
                    }}
                  >
                    {topic.label}
                    <span className="ml-1 opacity-60">{topic.weight}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
