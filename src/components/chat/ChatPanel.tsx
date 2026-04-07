import { useEffect, useRef, useCallback, useState, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { GitBranch, ArrowLeft, Download, Search, ChevronUp, ChevronDown, Edit3, Minimize2, BarChart3 } from "lucide-react";
import { ConversationNode, ChatTree, Message, generateId } from "@/types/chat";
import ChatMessage from "./ChatMessage";
import ChatInput from "./ChatInput";
import * as db from "@/lib/chatDb";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";

interface ChatPanelProps {
  node: ConversationNode;
  tree: ChatTree;
  isLoading: boolean;
  setIsLoading: (loading: boolean) => void;
  setTree: (updater: (prev: ChatTree | null) => ChatTree | null) => void;
  onSend: (message: string) => void;
  onStop: () => void;
  onBranch: (messageIndex: number) => void;
  onNavigateParent: () => void;
  onUpdateNode?: (nodeId: string, updates: Partial<ConversationNode>) => void;
  onSelectNode?: (nodeId: string) => void;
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
  setIsLoading,
  setTree,
  onSend,
  onStop,
  onBranch,
  onNavigateParent,
  onUpdateNode,
  onSelectNode,
}: ChatPanelProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [searchResults, setSearchResults] = useState<number[]>([]);
  const [currentSearchIndex, setCurrentSearchIndex] = useState(0);
  const [editingMessageIndex, setEditingMessageIndex] = useState<number | null>(null);
  const [editingMessageContent, setEditingMessageContent] = useState("");
  const { toast } = useToast();

  // 计算上下文用量
  const [contextStats, setContextStats] = useState({
    used: 0,
    total: 32000, // 假设上下文窗口为32k tokens
    ratio: 0,
    remaining: 32000
  });
  
  // 压缩上下文状态
  const [isCompressing, setIsCompressing] = useState(false);

  // 计算上下文用量
  useEffect(() => {
    const calculateUsage = async () => {
      try {
        const stats = await db.calculateNodeTokenUsage(node);
        setContextStats(stats);
      } catch (error) {
        console.error("计算上下文用量失败:", error);
      }
    };
    
    calculateUsage();
  }, [node]);

  // 获取压缩上下文
  const compressedContext = useMemo(() => {
    return node.compressed_context || null;
  }, [node.compressed_context]);

  // 调用AI服务压缩上下文
  const compressContext = async () => {
    if (isCompressing || node.messages.length === 0) return;
    
    setIsCompressing(true);
    
    try {
      // 构建需要压缩的对话内容
      const conversationContent = node.messages.map(msg => `[${msg.role}]: ${msg.content}`).join('\n');
      
      // 如果已有压缩内容，则加上这部分
      const fullContext = node.compressed_context 
        ? `${node.compressed_context}\n\n原始对话:\n${conversationContent}`
        : conversationContent;
      
      // 调用Supabase edge function来执行AI总结
      const { data, error } = await supabase.functions.invoke('extract-topics', {
        body: JSON.stringify({
          content: fullContext,
          type: 'summarize_context'
        })
      });
      
      if (error) {
        console.error("AI压缩服务调用失败:", error);
        toast({
          title: "压缩失败",
          description: "AI服务调用失败，请稍后重试",
          variant: "destructive",
        });
        return;
      }
      
      const result = data?.result || data;
      const compressedContent = typeof result === 'string' ? result : JSON.stringify(result);
      
      // 保存压缩后的上下文到数据库
      await db.updateNodeWithCompressedContext(node.id, compressedContent, node.messages.length);
      
      // 更新本地状态
      if (onUpdateNode) {
        onUpdateNode(node.id, {
          compressed_context: compressedContent,
          context_compressed_at: new Date().toISOString(),
          original_message_count: node.messages.length
        });
      }
      
      toast({
        title: "上下文压缩成功",
        description: `已压缩 ${node.messages.length} 条消息，释放了大量上下文空间`,
      });
    } catch (error) {
      console.error("压缩上下文失败:", error);
      toast({
        title: "压缩失败",
        description: "尝试压缩上下文时发生错误，请稍后重试",
        variant: "destructive",
      });
    } finally {
      setIsCompressing(false);
    }
  };

  // 确定用量显示的颜色
  const contextUsageColor = contextStats.ratio > 0.8 ? "text-red-500 font-bold" : "text-muted-foreground";

  // 消息渲染部分
  const renderMessages = useCallback(() => {
    return node.messages.map((msg, i) => {
      // Find child nodes that were created from this message index
      const childNodesForMessage = node.children
        .map(childId => tree.nodes[childId])
        .filter(childNode => childNode && childNode.messages.length === i + 1);
      
      return (
        <div key={`wrapper-${msg.id}`}>
          <ChatMessage
            key={msg.id}
            message={msg}
            index={i}
            messageIndex={i}
            onBranch={onBranch ? (idx) => onBranch(idx) : undefined}
            id={`message-${i}`}
            onDeleteSingle={onUpdateNode ? (index) => {
              // 删除单条消息的处理
              const updatedMessages = [...node.messages];
              updatedMessages.splice(index, 1);
              
              onUpdateNode(node.id, {
                messages: updatedMessages
              });
            } : undefined}
            onDeleteFromIndex={onUpdateNode ? (index) => {
              // 从此索引开始删除所有消息
              const updatedMessages = node.messages.slice(0, index);
              
              onUpdateNode(node.id, {
                messages: updatedMessages
              });
            } : undefined}
            totalMessages={node.messages.length}
            isEditing={editingMessageIndex === i}
            editingContent={editingMessageContent}
            onSendEdit={(content) => {
              // 编辑消息的处理
              const updatedMessages = [...node.messages];
              updatedMessages[i] = {...updatedMessages[i], content};
              
              onUpdateNode?.(node.id, {
                messages: updatedMessages
              });
              
              setEditingMessageIndex(null);
            }}
            onCancelEdit={() => setEditingMessageIndex(null)}
            onSetEditingContent={setEditingMessageContent}
            onSetEditingState={setEditingMessageIndex}
            onUpdateNode={onUpdateNode}
            nodeId={node.id}
            isLastMessage={i === node.messages.length - 1}
            childNodes={childNodesForMessage}
            onSelectNode={onSelectNode}
          />
        </div>
      );
    });
  }, [node, tree.nodes, node.children, onBranch, onUpdateNode, editingMessageIndex, editingMessageContent, onSelectNode]);

  // 滚动到指定消息
  const scrollToMessage = (index: number) => {
    const element = document.getElementById(`message-${index}`);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  // 消息列表，包含压缩上下文
  const allMessagesWithCompression = useMemo(() => {
    const messages = [];
    
    // 如果有压缩上下文，先添加它
    if (compressedContext) {
      messages.push({
        id: 'compressed-context',
        role: 'compressed',
        content: compressedContext,
        timestamp: new Date(node.context_compressed_at || Date.now()),
        originalCount: node.original_message_count || 0,
        index: -1 // 压缩消息的索引为-1
      });
    }
    
    // 添加普通消息
    node.messages.forEach((msg, idx) => {
      messages.push({...msg, index: idx});
    });
    
    return messages;
  }, [node.messages, compressedContext, node.context_compressed_at, node.original_message_count]);

  // 估算Token数量的函数
  const estimateTokens = (text: string): number => {
    // 简单的Token估算，1个Token约等于4个字符
    return Math.ceil(text.length / 4);
  };

  return (
    <div className="flex h-full">
      {/* 左侧时间轴导航 - 仅在宽屏显示 */}
      <div className="w-16 border-r border-border hidden md:block relative">
        <div className="h-full flex flex-col items-center pt-4 pb-8">
          {/* 压缩上下文的时间点 */}
          {compressedContext && (
            <div className="relative group mb-4">
              <div className={`
                w-3 h-3 rounded-full mx-1 my-1
                bg-purple-500/70
              `}></div>
              <div className="absolute left-5 -top-1/2 hidden group-hover:flex bg-gray-800 text-white text-xs rounded px-2 py-1 z-20 whitespace-nowrap">
                压缩上下文 ({estimateTokens(compressedContext)} Token)
                <div className="absolute left-[-4px] top-1/2 w-0 h-0 border-t-[6px] border-b-[6px] border-r-[6px] border-r-gray-800 border-t-transparent border-b-transparent"></div>
              </div>
            </div>
          )}
          
          {node.messages.map((msg, idx) => {
            // 获取消息摘要（最多20个字符）和字数统计
            const summary = msg.content.length <= 20 
              ? msg.content 
              : msg.content.substring(0, 20) + '...';
            const wordCount = msg.content.split(/\s+/).filter(word => word.length > 0).length;
            
            return (
              <div key={`timeline-container-${idx}`} className="relative group">
                <button
                  key={`timeline-${idx}`}
                  onClick={() => scrollToMessage(idx)}
                  className={`
                    w-3 h-3 rounded-full mx-1 my-1 transition-colors
                    ${(searchResults.length > 0 && searchResults.includes(idx))
                      ? "bg-yellow-500/70 ring-2 ring-yellow-300/50 scale-125"
                      : (searchResults.length > 0 && idx === searchResults[currentSearchIndex])
                        ? "bg-primary/80 ring-2 ring-primary/50 scale-150 z-10"
                        : msg.role === 'user'
                          ? "bg-blue-500/70 hover:bg-blue-600/80"  // 用户消息为半透明蓝色
                          : "bg-green-500/70 hover:bg-green-600/80"}  // AI消息为半透明绿色
                  `}
                  aria-label={`${msg.role === 'user' ? '用户' : 'AI'}消息: ${summary}`}
                />
                {/* 悬停提示 */}
                <div className="absolute left-5 -top-1/2 hidden group-hover:flex bg-gray-800 text-white text-xs rounded px-2 py-1 z-20 whitespace-nowrap">
                  {summary} ({wordCount} Token)
                  <div className="absolute left-[-4px] top-1/2 w-0 h-0 border-t-[6px] border-b-[6px] border-r-[6px] border-r-gray-800 border-t-transparent border-b-transparent"></div>
                </div>
              </div>
            )
          })}
        </div>
      </div>

      <div className="flex-1 flex flex-col">
        {/* Header */}
        <div className="border-b p-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <button 
              onClick={onNavigateParent}
              className="p-1.5 rounded-md hover:bg-accent hover:text-accent-foreground transition-colors"
              disabled={!node.parentId}
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <h2 className="font-semibold truncate max-w-xs">{node.title}</h2>
            <button 
              onClick={() => {
                const md = nodeToMarkdown(node, tree);
                navigator.clipboard.writeText(md);
                toast({
                  title: "已复制",
                  description: "对话内容已复制到剪贴板",
                });
              }}
              className="p-1.5 rounded-md hover:bg-accent hover:text-accent-foreground transition-colors ml-2"
              title="复制对话内容"
            >
              <Download className="w-4 h-4" />
            </button>
          </div>
          
          {/* 搜索 */}
          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="搜索消息..."
                className="pl-9 pr-10 py-2 bg-background border border-input rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent w-48"
              />
              {searchResults.length > 0 && (
                <div className="absolute right-8 top-1/2 transform -translate-y-1/2 text-xs text-muted-foreground">
                  {currentSearchIndex + 1}/{searchResults.length}
                </div>
              )}
            </div>
            <button
              onClick={() => {
                if (searchResults.length === 0) return;
                const nextIndex = (currentSearchIndex + 1) % searchResults.length;
                setCurrentSearchIndex(nextIndex);
                const msgIndex = searchResults[nextIndex];
                document.getElementById(`message-${msgIndex}`)?.scrollIntoView({ behavior: 'smooth' });
              }}
              className="p-1.5 rounded-md hover:bg-accent hover:text-accent-foreground transition-colors"
            >
              <ChevronDown className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Messages */}
        <div ref={scrollRef} className="flex-1 overflow-y-auto relative">
          {/* 压缩后的上下文显示 */}
          {compressedContext && (
            <div className="border-l-4 border-purple-500/50 bg-purple-50 dark:bg-purple-950/20 p-4 m-4 rounded-r-lg">
              <div className="flex items-center gap-2 mb-2">
                <Minimize2 className="w-4 h-4 text-purple-600" />
                <span className="text-sm font-medium text-purple-700 dark:text-purple-300">
                  压缩的对话历史 ({node.original_message_count || node.messages.length} 轮对话)
                </span>
                <Badge variant="secondary" className="text-xs">
                  {Math.ceil((compressedContext || '').length / 4)} Token
                </Badge>
              </div>
              <p className="text-sm text-muted-foreground whitespace-pre-wrap">
                {compressedContext}
              </p>
            </div>
          )}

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
              renderMessages()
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

        {/* Context usage bar */}
        <div className="border-t p-2 bg-secondary/10 flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs">
            <BarChart3 className="w-4 h-4 text-muted-foreground" />
            <span className={contextUsageColor}>
              {contextStats.used.toLocaleString()} / {contextStats.total.toLocaleString()} Token
            </span>
            <span className={contextUsageColor}>
              ({(contextStats.ratio * 100).toFixed(1)}%)
            </span>
          </div>
          
          {contextStats.ratio > 0.8 && (
            <span className="text-xs text-red-500 font-medium animate-pulse">
              上下文用量过高，请考虑压缩历史记录
            </span>
          )}
          
          <Button
            variant="outline"
            size="sm"
            onClick={compressContext}
            disabled={isCompressing || node.messages.length === 0}
            className="text-xs"
          >
            {isCompressing ? (
              <div className="animate-spin rounded-full h-3 w-3 border-b-2 border-current mr-1" />
            ) : (
              <Minimize2 className="w-3 h-3 mr-1" />
            )}
            {isCompressing ? "压缩中..." : "压缩上下文"}
          </Button>
        </div>

        {/* Input */}
        <ChatInput onSend={onSend} onStop={onStop} isLoading={isLoading} />
      </div>
    </div>
  );
}