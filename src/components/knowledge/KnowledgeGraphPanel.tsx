import { useState, useEffect, useCallback, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Loader2, Search, Calendar, Play, Pause, ExternalLink } from "lucide-react";
import { loadKnowledgeGraphByTime, TopicWithConversations, TopicLink } from "@/lib/knowledgeDb";
import KnowledgeGraph2D from "./KnowledgeGraph2D";
import KnowledgeSphere from "./KnowledgeSphere";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";

type LayoutMode = "force" | "radial" | "3d";

const layoutButtons: { key: LayoutMode; label: string }[] = [
  { key: "force", label: "力导向" },
  { key: "radial", label: "放射状" },
  { key: "3d", label: "✦ 3D" },
];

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
  // 全量数据状态（默认一个月范围）
  const [fullTopics, setFullTopics] = useState<TopicWithConversations[]>([]);
  const [fullLinks, setFullLinks] = useState<TopicLink[]>([]);
  const [fullTimeBounds, setFullTimeBounds] = useState<{ min: number; max: number }>({ min: 0, max: 100 });
  
  // 筛选后的数据状态
  const [filteredTopics, setFilteredTopics] = useState<TopicWithConversations[]>([]);
  const [filteredLinks, setFilteredLinks] = useState<TopicLink[]>([]);
  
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
  
  // 用户选择的时间范围（受控状态）
  const [userSelectedTimeRange, setUserSelectedTimeRange] = useState<[number, number]>(() => {
    const saved = sessionStorage.getItem('knowledgeGraphTimeRange');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length === 2) {
          return [Number(parsed[0]), Number(parsed[1])];
        }
      } catch (e) {
        console.warn('Failed to parse saved time range', e);
      }
    }
    const now = Date.now();
    return [now - 30 * 24 * 60 * 60 * 1000, now];
  });
  
  // 实际用于数据加载的时间范围（避免在加载过程中被修改）
  const [effectiveTimeRange, setEffectiveTimeRange] = useState<[number, number]>([0, 1]);
  const [timeBounds, setTimeBounds] = useState<{ min: number; max: number }>({ min: 0, max: 100 });
  const [isPlaying, setIsPlaying] = useState(false);
  const [hasLoadedInitialData, setHasLoadedInitialData] = useState(false);
  
  // 当前显示的节点数量
  const [currentNodeCount, setCurrentNodeCount] = useState(0);
  
  // 使用 ref 存储当前加载状态，避免 useEffect 依赖问题
  const currentLoadPromiseRef = useRef<Promise<void> | null>(null);
  const isMountedRef = useRef(true);
  const dragTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // 数据加载函数 - 只在首次加载或需要重新获取全量数据时调用
  const loadData = useCallback(async () => {
    // 避免同时进行多个加载请求
    if (currentLoadPromiseRef.current) {
      return currentLoadPromiseRef.current;
    }
    
    const loadPromise = (async () => {
      setLoading(true);
      try {
        // 默认加载最近 30 天的完整数据
        const now = Date.now();
        const defaultStart = new Date(now - 30 * 24 * 60 * 60 * 1000).toISOString();
        const defaultEnd = new Date(now).toISOString();
        
        const data = await loadKnowledgeGraphByTime();
        
        if (!isMountedRef.current) return;
        
        console.log('Loaded knowledge graph data:', {
          topicsCount: data.topics.length,
          linksCount: data.links.length,
          timeRange: { start: defaultStart, end: defaultEnd }
        });
        
        setFullTopics(data.topics);
        setFullLinks(data.links);
        
        if (data.topics.length > 0) {
          const allTimes = data.topics.flatMap(topic => [
            new Date(topic.timeRange.earliest).getTime(),
            new Date(topic.timeRange.latest).getTime()
          ]);
          const minTime = Math.min(...allTimes);
          const maxTime = Math.max(...allTimes);
          console.log('Calculated time bounds:', { min: minTime, max: maxTime });
          setFullTimeBounds({ min: minTime, max: maxTime });
          setTimeBounds({ min: minTime, max: maxTime });
          setUserSelectedTimeRange([minTime, maxTime]);
          
          if (!hasLoadedInitialData) {
            if (!centerTopicId) {
              setCenterTopicId(data.topics[0].id);
            }
            setHasLoadedInitialData(true);
          }
        } else {
          // 没有数据时，使用默认时间范围
          const now = Date.now();
          const defaultRange: [number, number] = [now - 30 * 24 * 60 * 60 * 1000, now];
          console.log('No data found, using default time range:', defaultRange);
          setFullTimeBounds({ min: defaultRange[0], max: defaultRange[1] });
          setTimeBounds({ min: defaultRange[0], max: defaultRange[1] });
        }
      } catch (e) {
        if (isMountedRef.current) {
          console.error("Failed to load knowledge graph:", e);
          const now = Date.now();
          const defaultRange: [number, number] = [now - 30 * 24 * 60 * 60 * 1000, now];
          setFullTimeBounds({ min: defaultRange[0], max: defaultRange[1] });
          setTimeBounds({ min: defaultRange[0], max: defaultRange[1] });
        }
      } finally {
        if (isMountedRef.current) {
          setLoading(false);
        }
        currentLoadPromiseRef.current = null;
      }
    })();
    
    currentLoadPromiseRef.current = loadPromise;
    return loadPromise;
  }, [centerTopicId, hasLoadedInitialData]);

  // 本地时间筛选函数
  const filterTopicsByTimeRange = useCallback((topics: TopicWithConversations[], links: TopicLink[], timeRange: [number, number]) => {
    const [start, end] = timeRange;
    console.log('Filtering topics by time range:', { start, end, totalTopics: topics.length });
    
    // 筛选话题：只要话题的时间范围与选择范围有交集就保留
    const filteredTopicIds = new Set<string>();
    const filteredTopicsList = topics.filter(topic => {
      const topicStart = new Date(topic.timeRange.earliest).getTime();
      const topicEnd = new Date(topic.timeRange.latest).getTime();
      
      // 检查时间范围是否有交集
      const hasIntersection = !(topicEnd < start || topicStart > end);
      if (hasIntersection) {
        filteredTopicIds.add(topic.id);
        return true;
      }
      return false;
    });
    
    console.log('Filtered topics result:', { 
      filteredCount: filteredTopicsList.length, 
      originalCount: topics.length 
    });
    
    // 筛选链接：只保留两端都在筛选后话题中的链接
    const filteredLinksList = links.filter(link => 
      filteredTopicIds.has(link.source) && filteredTopicIds.has(link.target)
    );
    
    return { filteredTopics: filteredTopicsList, filteredLinks: filteredLinksList };
  }, []);

  // 应用时间筛选
  const applyTimeFilter = useCallback((newTimeRange: [number, number]) => {
    const { filteredTopics: newFilteredTopics, filteredLinks: newFilteredLinks } = 
      filterTopicsByTimeRange(fullTopics, fullLinks, newTimeRange);
    
    setFilteredTopics(newFilteredTopics);
    setFilteredLinks(newFilteredLinks);
    setCurrentNodeCount(newFilteredTopics.length);
    
    // 更新有效时间范围用于显示
    setEffectiveTimeRange(newTimeRange);
  }, [fullTopics, fullLinks, filterTopicsByTimeRange]);

  // 当面板打开时加载全量数据
  useEffect(() => {
    if (open && fullTopics.length === 0) {
      loadData();
    }
  }, [open, loadData, fullTopics.length]);

  // 当全量数据加载完成或时间范围变化时应用筛选
  useEffect(() => {
    if (fullTopics.length > 0) {
      applyTimeFilter(userSelectedTimeRange);
      setSelectedTopic(null);
      setSearchQuery("");
    }
  }, [fullTopics.length, userSelectedTimeRange, applyTimeFilter]);

  // 处理时间滑块变化 - 只更新用户选择状态，延迟应用筛选
  const handleTimeRangeChange = useCallback(([start, end]: [number, number]) => {
    setUserSelectedTimeRange([start, end]);
    sessionStorage.setItem('knowledgeGraphTimeRange', JSON.stringify([start, end]));
    
    // 清除之前的延迟
    if (dragTimeoutRef.current) {
      clearTimeout(dragTimeoutRef.current);
    }
    
    // 延迟应用筛选（模拟拖动结束）
    dragTimeoutRef.current = setTimeout(() => {
      if (fullTopics.length > 0) {
        applyTimeFilter([start, end]);
      }
    }, 150); // 150ms 延迟，足够平滑但不会太频繁
  }, [fullTopics.length, applyTimeFilter]);

  // 清理函数
  useEffect(() => {
    return () => {
      isMountedRef.current = false;
      if (currentLoadPromiseRef.current) {
        // 取消正在进行的请求（如果可能）
      }
      if (dragTimeoutRef.current) {
        clearTimeout(dragTimeoutRef.current);
      }
    };
  }, []);

  // 预设时间段处理函数
  const handlePresetClick = useCallback((preset: string) => {
    const now = Date.now();
    let newRange: [number, number];
    
    switch (preset) {
      case 'today':
        const todayStart = new Date();
        todayStart.setHours(0, 0, 0, 0);
        newRange = [todayStart.getTime(), now];
        break;
      case 'week':
        const weekStart = new Date(now - 7 * 24 * 60 * 60 * 1000);
        newRange = [weekStart.getTime(), now];
        break;
      case 'month':
        newRange = [now - 30 * 24 * 60 * 60 * 1000, now];
        break;
      case 'all':
      default:
        // "全部"也使用全量数据范围
        if (fullTopics.length > 0) {
          newRange = [fullTimeBounds.min, fullTimeBounds.max];
        } else {
          newRange = [now - 30 * 24 * 60 * 60 * 1000, now];
        }
        break;
    }
    
    setUserSelectedTimeRange(newRange);
    sessionStorage.setItem('knowledgeGraphTimeRange', JSON.stringify(newRange));
    
    // 立即应用筛选
    if (fullTopics.length > 0) {
      applyTimeFilter(newRange);
    }
  }, [fullTopics.length, fullTimeBounds, applyTimeFilter]);

  // 判断预设是否激活
  const isPresetActive = useCallback((preset: string, currentRange: [number, number]) => {
    const now = Date.now();
    const tolerance = 3600000; // 1小时容差
    
    switch (preset) {
      case 'today':
        const todayStart = new Date();
        todayStart.setHours(0, 0, 0, 0);
        return Math.abs(currentRange[0] - todayStart.getTime()) < tolerance && 
               Math.abs(currentRange[1] - now) < tolerance;
      case 'week':
        return Math.abs(currentRange[0] - (now - 7 * 24 * 60 * 60 * 1000)) < tolerance && 
               Math.abs(currentRange[1] - now) < tolerance;
      case 'month':
        return Math.abs(currentRange[0] - (now - 30 * 24 * 60 * 60 * 1000)) < tolerance &&
               Math.abs(currentRange[1] - now) < tolerance;
      case 'all':
        // 对于"本月"和"全部"，检查是否等于全量数据范围
        if (fullTopics.length > 0) {
          return Math.abs(currentRange[0] - fullTimeBounds.min) < tolerance && 
                 Math.abs(currentRange[1] - fullTimeBounds.max) < tolerance;
        } else {
          return Math.abs(currentRange[0] - (now - 30 * 24 * 60 * 60 * 1000)) < tolerance && 
                 Math.abs(currentRange[1] - now) < tolerance;
        }
      default:
        return false;
    }
  }, [fullTopics.length, fullTimeBounds]);

  // 在时间筛选基础上再进行搜索筛选
  const displayedTopics = searchQuery
    ? filteredTopics.filter((t) => t.label.toLowerCase().includes(searchQuery.toLowerCase()))
    : filteredTopics;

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

  // 使用筛选后的数据进行搜索
  const searchedTopics = searchQuery
    ? filteredTopics.filter((t) => t.label.toLowerCase().includes(searchQuery.toLowerCase()))
    : filteredTopics;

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
                {filteredTopics.length} 个主题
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

          {/* Time Range Slider */}
          {(fullTopics.length > 0 || !loading) && (
            <div className="px-4 py-3 border-b border-border shrink-0">
              <div className="flex items-center gap-2 mb-2">
                <Calendar className="w-4 h-4 text-muted-foreground" />
                <span className="text-xs font-medium text-foreground">时间范围</span>
                <div className="ml-auto flex items-center gap-1">
                  <Button 
                    variant="ghost" 
                    size="sm"
                    className="h-6 w-6 p-0"
                    onClick={() => {
                      setIsPlaying(!isPlaying);
                      if (!isPlaying) {
                        // 播放逻辑可以后续实现
                        console.log("播放时间旅行模式");
                      }
                    }}
                  >
                    {isPlaying ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                  </Button>
                </div>
              </div>
              <Slider
                value={userSelectedTimeRange}
                min={timeBounds.min === 0 && timeBounds.max === 100 ? userSelectedTimeRange[0] : timeBounds.min}
                max={timeBounds.min === 0 && timeBounds.max === 100 ? userSelectedTimeRange[1] : timeBounds.max}
                step={3600000} // 1小时步长
                onValueChange={handleTimeRangeChange}
                className="w-full"
              />
              <div className="flex justify-between text-[10px] text-muted-foreground mt-1">
                <span>{new Date(userSelectedTimeRange[0]).toLocaleDateString()}</span>
                <span className="text-primary font-medium">{currentNodeCount} 个节点</span>
                <span>{new Date(userSelectedTimeRange[1]).toLocaleDateString()}</span>
              </div>
            </div>
          )}

          {/* Preset Time Range Buttons */}
          {(fullTopics.length > 0 || !loading) && (
            <div className="px-4 py-2 border-b border-border shrink-0">
              <div className="flex gap-1 flex-wrap">
                {[
                  { label: "今天", value: "today" },
                  { label: "本周", value: "week" },
                  { label: "本月", value: "month" },
                  { label: "全部", value: "all" }
                ].map((preset) => (
                  <Button
                    key={preset.value}
                    variant="ghost"
                    size="sm"
                    className={`text-xs px-2 py-1 h-7 ${
                      isPresetActive(preset.value, userSelectedTimeRange) 
                        ? "bg-primary/10 text-primary border border-primary/30" 
                        : "text-muted-foreground hover:text-foreground hover:bg-secondary"
                    }`}
                    onClick={() => handlePresetClick(preset.value)}
                  >
                    {preset.label}
                  </Button>
                ))}
              </div>
            </div>
          )}

          {/* Toolbar */}
          {filteredTopics.length > 0 && (
            <div className="flex items-center gap-2 px-4 py-2 border-b border-border shrink-0 flex-wrap">
              <span className="text-xs text-muted-foreground">中心节点</span>
              <select
                value={centerTopicId || ""}
                onChange={(e) => setCenterTopicId(e.target.value)}
                className="text-xs px-2 py-1 rounded-md bg-secondary border border-border text-foreground focus:outline-none focus:ring-1 focus:ring-ring max-w-[200px]"
              >
                {displayedTopics.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>

              <div className="w-px h-4 bg-border" />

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
            ) : filteredTopics.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center text-muted-foreground">
                <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center mb-4">
                  <Search className="w-8 h-8 text-primary" />
                </div>
                <p className="text-sm font-medium mb-1">当前时间范围内无知识图谱</p>
                <p className="text-xs text-center max-w-[280px]">
                  调整时间范围或开始新的对话来构建知识图谱。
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
                      topics={searchedTopics}
                      links={filteredLinks}
                      selectedTopicId={selectedTopic?.id || null}
                      onTopicClick={handleTopicClick}
                      onTopicHover={handleTopicHover}
                    />
                  ) : (
                    <KnowledgeGraph2D
                      topics={searchedTopics}
                      links={filteredLinks}
                      layout={layout}
                      centerTopicId={centerTopicId}
                      onTopicClick={handleTopicClick}
                      onTopicHover={handleTopicHover}
                    />
                  )}

                  {/* Tooltip */}
                  {tooltip && (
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
                      {tooltip.topic.conversations.length > 0 && (
                        <div className="text-[10px] text-muted-foreground/70">
                          点击查看关联对话
                        </div>
                      )}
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
                          {selectedTopic.conversations.length === 0 ? (
                            <p className="text-[11px] text-muted-foreground px-2">暂无关联对话</p>
                          ) : (
                            selectedTopic.conversations.map((conv) => (
                              <button
                                key={conv.id}
                                onClick={() => handleConversationClick(conv.id)}
                                className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-left text-xs hover:bg-secondary transition-colors group"
                              >
                                <span className="flex-1 truncate">{conv.title}</span>
                                <ExternalLink className="w-3 h-3 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                              </button>
                            ))
                          )}
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </>
            )}
          </div>

          {/* Bottom: topic chips only, no legend */}
          {filteredTopics.length > 0 && (
            <div className="border-t border-border px-4 py-2 shrink-0">
              <div className="flex gap-1.5 overflow-x-auto">
                {searchedTopics.slice(0, 20).map((topic) => (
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
