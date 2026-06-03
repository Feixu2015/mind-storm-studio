import { useEffect, useRef, useCallback, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { GitBranch, ArrowLeft, Download, Search, ChevronUp, ChevronDown, Edit3, Minimize2, Loader2, Archive, Hexagon as HexagonIcon } from "lucide-react";
import { ConversationNode, ChatTree, Message, generateId } from "@/types/chat";
import ChatMessage from "./ChatMessage";
import ChatInput from "./ChatInput";
import ConversationBackPanel from "./ConversationBackPanel";
import * as db from "@/lib/chatDb";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";

interface ChatPanelProps {
  node: ConversationNode;
  tree: ChatTree;
  conversationId?: string;
  isLoading: boolean;
  setIsLoading: (loading: boolean) => void;
  setTree: (updater: (prev: ChatTree | null) => ChatTree | null) => void;
  onSend: (message: string) => void;
  onStop: () => void;
  onBranch: (messageIndex: number) => void;
  onNavigateParent: () => void;
  onUpdateNode?: (nodeId: string, updates: Partial<ConversationNode>) => void;
  onSelectNode?: (nodeId: string) => void;
  onNavigateConversation?: (conversationId: string) => void;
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

  let hasInsertedCompressed = false;
  for (let i = 0; i < node.messages.length; i++) {
    const msg = node.messages[i];
    const label = msg.role === "user" ? "**用户**" : "**AI**";
    md += `${label}\n\n${msg.content}\n\n---\n\n`;

    if (node.compressed_context && !hasInsertedCompressed && i === (node.original_message_count || 0) - 1) {
      hasInsertedCompressed = true;
      md += `## 📋 压缩上下文\n\n${node.compressed_context}\n\n---\n\n`;
    }
  }

  // 如果压缩点在所有消息之后（或没有消息），追加到末尾
  if (node.compressed_context && !hasInsertedCompressed) {
    md += `## 📋 压缩上下文\n\n${node.compressed_context}\n\n---\n\n`;
  }

  return md.trimEnd() + "\n";
}

export default function ChatPanel({
  node,
  tree,
  conversationId,
  isLoading,
  setIsLoading,
  setTree,
  onSend,
  onStop,
  onBranch,
  onNavigateParent,
  onUpdateNode,
  onSelectNode,
  onNavigateConversation,
}: ChatPanelProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [showBack, setShowBack] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [searchResults, setSearchResults] = useState<number[]>([]);
  const [currentSearchIndex, setCurrentSearchIndex] = useState(0);
  const [editingMessageIndex, setEditingMessageIndex] = useState<number | null>(null);
  const [editingMessageContent, setEditingMessageContent] = useState("");
  const [isCompressing, setIsCompressing] = useState(false);
  const { toast } = useToast();
  const [nodeKey, setNodeKey] = useState(0);
  const [timelineTooltip, setTimelineTooltip] = useState<{ index: number; summary: string; wordCount: number; y: number } | null>(null);

  useEffect(() => {
    setNodeKey(prev => prev + 1);
  }, [node.compressed_context, node.context_compressed_at, node.original_message_count]);

  const estimateTokenUsage = useCallback(() => {
    let totalChars = 0;
    const totalTokens = 1_000_000; // Gemini 3.5 Flash 上下文窗口：1M tokens
    
    if (node.compressed_context && node.original_message_count !== undefined) {
      // 有压缩上下文时，只计算压缩内容 + 压缩后的新消息
      totalChars += node.compressed_context.length;
      
      // 只计算压缩点之后的新消息
      const newMessages = node.messages.slice(node.original_message_count);
      totalChars += newMessages.reduce((sum, msg) => sum + msg.content.length, 0);
    } else {
      // 没有压缩上下文时，计算所有消息
      totalChars = node.messages.reduce((sum, msg) => sum + msg.content.length, 0);
    }
    
    const tokenCount = Math.ceil(totalChars / 4);
    const ratio = (tokenCount / totalTokens) * 100;
    return { used: tokenCount, total: totalTokens, ratio };
  }, [node.messages, node.compressed_context, node.original_message_count]);

  const handleCompressContext = useCallback(async () => {
    // === TEMP DEBUG LOGS - REMOVE LATER ===
    console.log('[DEBUG] 🚀 开始执行上下文压缩流程');
    console.log('[DEBUG] 压缩参数:', {
      isCompressing: isCompressing,
      nodeMessagesLength: node.messages.length,
      nodeId: node.id,
      hasOnUpdateNode: !!onUpdateNode
    });
    // =====================================
    
    if (isCompressing || node.messages.length === 0) {
      // === TEMP DEBUG LOGS - REMOVE LATER ===
      console.log('[DEBUG] ⚠️ 压缩条件不满足，跳过执行');
      if (isCompressing) console.log('[DEBUG] 原因: 正在压缩中 (isCompressing=true)');
      if (node.messages.length === 0) console.log('[DEBUG] 原因: 消息数量为0');
      // =====================================
      return;
    }
    
    setIsCompressing(true);
    
    try {
      const content = node.messages.map(msg => `${msg.role}: ${msg.content}`).join('\n');
      
      // === TEMP DEBUG LOGS - REMOVE LATER ===
      console.log('[DEBUG] 📝 准备发送压缩请求到Edge Function');
      console.log('[DEBUG] 请求内容预览:', {
        contentLength: content.length,
        messageCount: node.messages.length,
        firstMessagePreview: node.messages[0]?.content?.substring(0, 50) + '...',
        lastMessagePreview: node.messages[node.messages.length - 1]?.content?.substring(0, 50) + '...'
      });
      console.log('[DEBUG] 调用 /functions/v1/chat 端点进行压缩');
      // =====================================
      
      const resp = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/chat`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
          },
          body: JSON.stringify({
            messages: [
              {
                role: 'system',
                content: `你是一个对话摘要专家。请将以下对话压缩为简洁的上下文摘要，保留所有关键信息和决策点，但大幅减少token使用。

压缩要求：
1. 保持原始对话的核心意图和关键决策
2. 移除重复和冗余内容
3. 保留专业术语和重要数据
4. 输出应为连贯的段落，不超过原始内容的20%
5. 用中文输出
6. 只输出压缩后的内容，不要其他解释`,
              },
              {
                role: 'user',
                content,
              },
            ],
          }),
        }
      );

      if (!resp.ok) {
        const errData = await resp.json().catch(() => ({}));
        throw new Error(errData.error || `HTTP ${resp.status}`);
      }

      // Read streaming response
      const reader = resp.body?.getReader();
      if (!reader) throw new Error('No response body');
      const decoder = new TextDecoder();
      let textBuffer = '';
      let compressedContent = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        textBuffer += decoder.decode(value, { stream: true });

        let newlineIndex: number;
        while ((newlineIndex = textBuffer.indexOf('\n')) !== -1) {
          let line = textBuffer.slice(0, newlineIndex);
          textBuffer = textBuffer.slice(newlineIndex + 1);
          if (line.endsWith('\r')) line = line.slice(0, -1);
          if (line.startsWith(':') || line.trim() === '') continue;
          if (!line.startsWith('data: ')) continue;

          const jsonStr = line.slice(6).trim();
          if (jsonStr === '[DONE]') break;

          try {
            const parsed = JSON.parse(jsonStr);
            const delta = parsed.choices?.[0]?.delta?.content;
            if (delta) compressedContent += delta;
          } catch { /* skip malformed */ }
        }
      }
      
      const originalMessageCount = node.messages.length;
      
      // === TEMP DEBUG LOGS - REMOVE LATER ===
      console.log('[DEBUG] ✅ Edge Function 调用成功');
      console.log('[DEBUG] 压缩结果:', {
        compressedContentLength: compressedContent?.length || 0,
        compressedContentPreview: compressedContent?.substring(0, 100) + '...',
        originalMessageCount: originalMessageCount,
        compressionRatio: compressedContent ? Math.round((compressedContent.length / content.length) * 100) : 'N/A',
        isCompressedContentValid: !!compressedContent && compressedContent.length > 0
      });
      
      if (!compressedContent || compressedContent.length === 0) {
        console.warn('[DEBUG] ⚠️ 压缩内容为空或无效，可能AI服务返回了空结果');
        throw new Error('AI压缩服务返回了空结果');
      }
      // =====================================

      onUpdateNode?.(node.id, {
        compressed_context: compressedContent,
        context_compressed_at: new Date().toISOString(),
        original_message_count: originalMessageCount
      } as Partial<ConversationNode>);
      
      // === TEMP DEBUG LOGS - REMOVE LATER ===
      console.log('[DEBUG] 💾 已调用 onUpdateNode 更新节点数据');
      console.log('[DEBUG] 更新的字段:', {
        compressed_context: compressedContent?.substring(0, 50) + '...',
        context_compressed_at: new Date().toISOString(),
        original_message_count: originalMessageCount
      });
      // =====================================

      toast({
        title: "上下文压缩成功",
        description: `已压缩${originalMessageCount}条消息`
      });
      
      // === TEMP DEBUG LOGS - REMOVE LATER ===
      console.log('[DEBUG] 🎉 上下文压缩流程完成！');
      // =====================================
    } catch (error) {
      console.error("压缩上下文失败:", error);
      toast({
        title: "压缩失败",
        description: "AI服务调用失败，请稍后重试",
        variant: "destructive"
      });
      
      // === TEMP DEBUG LOGS - REMOVE LATER ===
      console.error('[DEBUG] 🚨 压缩流程异常终止');
      if (error instanceof Error) {
        console.error('[DEBUG] 异常详情:', {
          message: error.message,
          stack: error.stack?.split('\n').slice(0, 3).join('\n')
        });
      } else {
        console.error('[DEBUG] 异常详情:', error);
      }
      // =====================================
    } finally {
      setIsCompressing(false);
      // === TEMP DEBUG LOGS - REMOVE LATER ===
      console.log('[DEBUG] 🔚 压缩状态已重置 (isCompressing=false)');
      // =====================================
    }
  }, [isCompressing, node, onUpdateNode, toast]);

  // 找到最后一条用户消息的索引
  const getLastUserMessageIndex = useCallback(() => {
    for (let i = node.messages.length - 1; i >= 0; i--) {
      if (node.messages[i].role === 'user') {
        return i;
      }
    }
    return -1;
  }, [node.messages]);

  // 开始编辑最后一条用户消息
  const startEditingLastUserMessage = useCallback(() => {
    const lastUserMessageIndex = getLastUserMessageIndex();
    if (lastUserMessageIndex !== -1) {
      setEditingMessageIndex(lastUserMessageIndex);
      setEditingMessageContent(node.messages[lastUserMessageIndex].content);
    }
  }, [getLastUserMessageIndex, node.messages]);

  // 创建分支并编辑最后一条用户消息（仅当最后一条消息是用户消息时）
  const handleBranchAndEdit = useCallback((messageIndex: number) => {
    onBranch(messageIndex);
    // 如果最后一条消息是用户消息，则开始编辑
    const lastMessageIndex = node.messages.length - 1;
    if (lastMessageIndex >= 0 && node.messages[lastMessageIndex].role === 'user') {
      // 延迟执行，确保分支创建完成后编辑最后一条用户消息
      setTimeout(() => {
        startEditingLastUserMessage();
      }, 100);
    }
  }, [onBranch, node.messages, startEditingLastUserMessage]);

  // 调用 AI 接口的辅助函数
  const callAI = useCallback(async (messages: Array<{ role: string; content: string }>, nodeId: string, compressedContext?: string) => {
    setIsLoading(true);
    const controller = new AbortController();

    const messagesToSend: Array<{ role: string; content: string }> = [];

    if (compressedContext) {
      messagesToSend.push({
        role: "system",
        content: `以下是之前对话的压缩摘要，请作为上下文参考：\n\n${compressedContext}`,
      });
    }

    messages.forEach((m) => {
      messagesToSend.push({ role: m.role, content: m.content });
    });

    try {
      const resp = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/chat`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
        },
        body: JSON.stringify({ messages: messagesToSend }),
        signal: controller.signal,
      });

      if (!resp.ok) {
        const errData = await resp.json().catch(() => ({}));
        throw new Error(errData.error || `HTTP ${resp.status}`);
      }
      if (!resp.body) throw new Error("No response body");

      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      let textBuffer = "";
      let assistantContent = "";
      const assistantId = generateId();

      // 添加空的 AI 消息占位
      setTree((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          nodes: {
            ...prev.nodes,
            [nodeId]: {
              ...prev.nodes[nodeId],
              messages: [
                ...prev.nodes[nodeId].messages,
                { id: assistantId, role: "assistant", content: "", timestamp: new Date() },
              ],
            },
          },
        };
      });

      let streamDone = false;
      while (!streamDone) {
        const { done, value } = await reader.read();
        if (done) break;
        textBuffer += decoder.decode(value, { stream: true });

        let newlineIndex: number;
        while ((newlineIndex = textBuffer.indexOf("\n")) !== -1) {
          let line = textBuffer.slice(0, newlineIndex);
          textBuffer = textBuffer.slice(newlineIndex + 1);
          if (line.endsWith("\r")) line = line.slice(0, -1);
          if (line.startsWith(":") || line.trim() === "") continue;
          if (!line.startsWith("data: ")) continue;

          const jsonStr = line.slice(6).trim();
          if (jsonStr === "[DONE]") { streamDone = true; break; }

          try {
            const parsed = JSON.parse(jsonStr);
            const delta = parsed.choices?.[0]?.delta?.content;
            if (delta) {
              assistantContent += delta;
              const captured = assistantContent;
              setTree((prev) => {
                if (!prev) return prev;
                const node = prev.nodes[nodeId];
                return {
                  ...prev,
                  nodes: {
                    ...prev.nodes,
                    [nodeId]: {
                      ...node,
                      messages: node.messages.map((m) =>
                        m.id === assistantId ? { ...m, content: captured } : m
                      ),
                    },
                  },
                };
              });
            }
          } catch {
            textBuffer = line + "\n" + textBuffer;
            break;
          }
        }
      }

      // 保存 AI 响应到数据库
      const assistantMsg: Message = { id: assistantId, role: "assistant", content: assistantContent, timestamp: new Date() };
      const sortOrder = messages.length;
      await db.saveMessage(nodeId, assistantMsg, sortOrder);
    } catch (e: any) {
      if (e.name !== "AbortError") {
        console.error("Chat error:", e);
        toast({ title: "发送失败", description: e.message, variant: "destructive" });
      }
    } finally {
      setIsLoading(false);
    }
  }, [setIsLoading, setTree, toast]);

  // 发送编辑后的消息
  const sendEditedMessage = useCallback(async (content: string) => {
    if (editingMessageIndex !== null && onUpdateNode) {
      const messageToUpdate = node.messages[editingMessageIndex];
      if (!messageToUpdate) return;

      // 更新消息对象（保持原 ID，只更新内容）
      const updatedMessages = [...node.messages];
      updatedMessages[editingMessageIndex] = {
        ...messageToUpdate,
        content: content
      };

      // 更新前端节点状态
      onUpdateNode(node.id, {
        messages: updatedMessages
      });

      // 更新数据库中的消息记录
      await db.updateMessageContent(messageToUpdate.id, content);

      // 清除编辑状态
      setEditingMessageIndex(null);
      setEditingMessageContent("");

      // 获取编辑后的消息列表（只发送到压缩后的新消息为止）
      const startIdx = node.original_message_count ?? 0;
      const messagesToSend = node.messages.slice(startIdx, editingMessageIndex + 1).map(m => ({
        role: m.role,
        content: m.content,
      }));

      // 直接调用 AI 接口，不通过 onSend（避免创建新用户消息）
      await callAI(messagesToSend, node.id, node.compressed_context);
    }
  }, [editingMessageIndex, node, onUpdateNode, callAI]);

  // 取消编辑
  const cancelEditing = useCallback(() => {
    setEditingMessageIndex(null);
    setEditingMessageContent("");
  }, []);

  // 删除单条消息
  const handleDeleteSingleMessage = useCallback(async (index: number) => {
    if (!node || !onUpdateNode) return;
    
    // 获取要删除的消息ID
    const messageToDelete = node.messages[index];
    if (!messageToDelete) return;
    
    try {
      // 从数据库中删除消息
      await db.deleteMessage(messageToDelete.id);
      
      // 更新前端状态
      const updatedMessages = [...node.messages];
      updatedMessages.splice(index, 1);
      
      onUpdateNode(node.id, {
        messages: updatedMessages,
      });
    } catch (error) {
      console.error("Failed to delete message:", error);
      // 可能需要向用户显示错误信息
      toast({
        title: "删除失败",
        description: "消息删除未能完成，请重试",
        variant: "destructive",
      });
    }
  }, [node, onUpdateNode]);
  
  // 删除从指定索引开始的所有消息
  const handleDeleteFromIndex = useCallback(async (startIndex: number) => {
    if (!node || !onUpdateNode) return;
    
    try {
      // 从数据库中删除从指定索引开始的消息
      await db.deleteMessagesFromIndex(node.id, startIndex);
      
      // 更新前端状态
      const updatedMessages = node.messages.slice(0, startIndex);
      
      onUpdateNode(node.id, {
        messages: updatedMessages,
      });
    } catch (error) {
      console.error("Failed to delete messages from index:", error);
      // 可能需要向用户显示错误信息
      toast({
        title: "删除失败",
        description: "批量消息删除未能完成，请重试",
        variant: "destructive",
      });
    }
  }, [node, onUpdateNode]);
  
  // 查找搜索结果
  const performSearch = useCallback(() => {
    if (!searchTerm.trim()) {
      setSearchResults([]);
      setCurrentSearchIndex(0);
      return;
    }
    
    const results = node.messages.flatMap((msg, idx) => 
      msg.content.toLowerCase().includes(searchTerm.toLowerCase()) ? [idx] : []
    );
    
    setSearchResults(results);
    setCurrentSearchIndex(results.length > 0 ? 0 : 0);
  }, [node.messages, searchTerm]);
  
  // 导航到下一个搜索结果
  const nextSearchResult = useCallback(() => {
    if (searchResults.length > 0) {
      const nextIndex = (currentSearchIndex + 1) % searchResults.length;
      setCurrentSearchIndex(nextIndex);
      scrollToMessage(searchResults[nextIndex]);
    }
  }, [currentSearchIndex, searchResults]);
  
  // 导航到上一个搜索结果
  const prevSearchResult = useCallback(() => {
    if (searchResults.length > 0) {
      const prevIndex = (currentSearchIndex - 1 + searchResults.length) % searchResults.length;
      setCurrentSearchIndex(prevIndex);
      scrollToMessage(searchResults[prevIndex]);
    }
  }, [currentSearchIndex, searchResults]);
  
  // 滚动到指定消息
  const scrollToMessage = useCallback((index: number) => {
    requestAnimationFrame(() => {
      const element = document.getElementById(`message-${index}`);
      if (element && scrollRef.current) {
        element.scrollIntoView({ behavior: 'smooth', block: 'start' });
        element.classList.add('bg-yellow-100/30', 'dark:bg-yellow-900/30');
        setTimeout(() => {
          element.classList.remove('bg-yellow-100/30', 'dark:bg-yellow-900/30');
        }, 1500);
      }
    });
  }, []);
  
  // 处理回车键执行搜索
  const handleSearchKeyPress = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      performSearch();
    }
  };

  // 当消息列表变化时，如果正在编辑的消息已被删除或移动，则退出编辑模式
  useEffect(() => {
    if (editingMessageIndex !== null && editingMessageIndex >= node.messages.length) {
      setEditingMessageIndex(null);
      setEditingMessageContent("");
    }
  }, [node.messages, editingMessageIndex]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [node.messages]);

  useEffect(() => {
    // 当搜索结果变化时，如果存在结果则滚动到当前索引位置
    if (searchResults.length > 0 && searchResults[currentSearchIndex] !== undefined) {
      scrollToMessage(searchResults[currentSearchIndex]);
    }
  }, [currentSearchIndex, searchResults, scrollToMessage]);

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

  // 计算Token用量和压缩状态
  const { used, total, ratio } = estimateTokenUsage();
  const isHighUsage = ratio > 80;

  return (
    <div className="flex h-full">
      {/* 左侧时间轴导航 - 仅在宽屏显示 */}
      <div className="w-8 border-r border-border hidden md:block relative">
        <div className="h-full flex flex-col items-center pt-4 pb-8 overflow-y-auto">
          {node.messages.map((msg, idx) => {
            const summary = msg.content.length <= 20
              ? msg.content
              : msg.content.substring(0, 20) + '...';
            const wordCount = msg.content.split(/\s+/).filter(word => word.length > 0).length;

            return (
              <div
                key={`timeline-container-${idx}`}
                className="relative group"
                onMouseEnter={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  setTimelineTooltip({ index: idx, summary, wordCount, y: rect.top });
                }}
                onMouseLeave={() => setTimelineTooltip(null)}
              >
                <button
                  onClick={() => scrollToMessage(idx)}
                  className={`
                    w-2.5 h-2.5 rounded-full transition-colors
                    ${(searchResults.length > 0 && searchResults.includes(idx))
                      ? "bg-yellow-500/70 ring-2 ring-yellow-300/50 scale-125"
                      : (searchResults.length > 0 && idx === searchResults[currentSearchIndex])
                        ? "bg-primary/80 ring-2 ring-primary/50 scale-150 z-10"
                        : msg.role === 'user'
                          ? "bg-blue-500/70 hover:bg-blue-600/80"
                          : "bg-green-500/70 hover:bg-green-600/80"}
                  `}
                  aria-label={`${msg.role === 'user' ? '用户' : 'AI'}消息: ${summary}`}
                />
              </div>
            )
          })}
        </div>

        {/* Tooltip rendered outside overflow container */}
        {timelineTooltip && (
          <div
            className="absolute left-full top-0 z-50 bg-popover border border-border rounded-md px-2.5 py-1.5 text-xs shadow-md pointer-events-none whitespace-nowrap"
            style={{ top: timelineTooltip.y - 40 }}
          >
            {timelineTooltip.summary}
            <span className="text-muted-foreground ml-1">({timelineTooltip.wordCount} 字)</span>
            <div className="absolute right-full top-1/2 -translate-y-1/2 w-0 h-0 border-t-[5px] border-b-[5px] border-r-[5px] border-r-popover border-t-transparent border-b-transparent"></div>
          </div>
        )}
      </div>

      <div className="flex-1 flex flex-col">
        {/* Header */}
        <div className="border-b border-border px-4 py-3 flex items-center gap-3">
          {parentNode && (
            <button
              onClick={onNavigateParent}
              className="p-1.5 rounded-lg hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1"
              title="返回父节点"
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="text-xs">返回</span>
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
          
          {/* 显示子分支列表 */}
          {node.children.length > 0 && (
            <div className="flex items-center gap-1 ml-2">
              <span className="text-[10px] text-muted-foreground bg-secondary px-2 py-0.5 rounded-full">
                {node.children.length} 个分支
              </span>
              <div className="relative group">
                <button 
                  className="text-[10px] text-muted-foreground bg-secondary px-2 py-0.5 rounded-full hover:bg-accent"
                  title="查看分支列表"
                >
                  查看
                </button>
                <div className="absolute right-0 mt-1 w-64 bg-popover border border-border rounded-md shadow-lg p-2 opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all z-10">
                  <div className="text-xs font-medium text-foreground mb-1">子分支</div>
                  {node.children.map(childId => {
                    const childNode = tree.nodes[childId];
                    // 获取分支的第一条用户消息作为摘要
                    const firstUserMessage = childNode.messages.find(msg => msg.role === 'user');
                    const summary = firstUserMessage 
                      ? firstUserMessage.content.length > 30 
                        ? firstUserMessage.content.substring(0, 30) + '...' 
                        : firstUserMessage.content
                      : '新分支';

                    return (
                      <div 
                        key={childId} 
                        className="py-2 px-3 hover:bg-secondary rounded text-xs cursor-pointer hover:text-primary truncate border-b border-border/30 last:border-b-0"
                        onClick={() => onSelectNode?.(childId)}
                      >
                        <div className="font-medium truncate">{childNode.title}</div>
                        <div className="text-muted-foreground mt-1">{summary}</div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
          
          {/* 搜索框 */}
          <div className="ml-4 flex-1 max-w-md">
            <div className="relative">
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                onKeyPress={handleSearchKeyPress}
                placeholder="搜索对话内容..."
                className="w-full bg-background border border-input rounded-lg pl-8 pr-24 py-1.5 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
              />
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
              
              {searchResults.length > 0 && (
                <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
                  <span className="text-xs text-muted-foreground">
                    {currentSearchIndex + 1}/{searchResults.length}
                  </span>
                  <button 
                    onClick={prevSearchResult}
                    className="p-1 rounded hover:bg-secondary"
                  >
                    <ChevronUp className="w-3 h-3" />
                  </button>
                  <button 
                    onClick={nextSearchResult}
                    className="p-1 rounded hover:bg-secondary"
                  >
                    <ChevronDown className="w-3 h-3" />
                  </button>
                </div>
              )}
            </div>
          </div>
          
          {/* Token用量显示 */}
          {node.messages.length > 0 && (
            <span className={`text-[10px] px-2 py-0.5 rounded-full ml-2 ${
              ratio > 80 ? "text-red-500 bg-red-500/10 font-bold animate-pulse" :
              ratio > 50 ? "text-orange-500 bg-orange-500/10" :
              ratio > 20 ? "text-yellow-500 bg-yellow-500/10" :
              "text-green-500 bg-green-500/10"
            }`}>
              {used}/{total} Token
            </span>
          )}
          
          {/* 压缩上下文按钮 - 仅显示图标 */}
          {node.messages.length > 0 && (
            <button
              onClick={handleCompressContext}
              disabled={isCompressing || node.messages.length === 0}
              className="p-1.5 rounded-lg hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors"
              title="压缩上下文"
            >
              {isCompressing ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Archive className="w-4 h-4" />
              )}
            </button>
          )}
          
          {/* === 图标候选方案视觉预览区（开发时使用，上线前删除）=== */}
          {/* 
          {node.messages.length > 0 && (
            <div className="flex items-center gap-2 ml-2 border-l border-border pl-2">
              <span className="text-[10px] text-muted-foreground">图标预览:</span>
              <Archive className="w-4 h-4 text-muted-foreground hover:text-foreground cursor-pointer" title="Archive - 归档" />
              <FileText className="w-4 h-4 text-muted-foreground hover:text-foreground cursor-pointer" title="FileText - 文档" />
              <FolderArchive className="w-4 h-4 text-muted-foreground hover:text-foreground cursor-pointer" title="FolderArchive - 归档文件夹" />
              <HardDrive className="w-4 h-4 text-muted-foreground hover:text-foreground cursor-pointer" title="HardDrive - 硬盘" />
              <Save className="w-4 h-4 text-muted-foreground hover:text-foreground cursor-pointer" title="Save - 保存" />
              <GitPullRequest className="w-4 h-4 text-muted-foreground hover:text-foreground cursor-pointer" title="GitPullRequest - 合并" />
              <Minimize2 className="w-4 h-4 text-primary hover:text-foreground cursor-pointer" title="Minimize2 - 最小化 (当前)" />
            </div>
          )}
          {/* =================================================== */}
          
          {/* 多维观察者按钮 - 仅在根节点显示 */}
          {!node.parentId && conversationId && (
            <button
              onClick={() => setShowBack((v) => !v)}
              className={`p-1.5 rounded-lg transition-colors ${showBack ? "bg-primary/15 text-primary" : "hover:bg-secondary text-muted-foreground hover:text-foreground"}`}
              title={showBack ? "返回对话" : "查看多维洞察（话题的另一面）"}
            >
              <HexagonIcon className="w-4 h-4" />
            </button>
          )}

          {/* 下载按钮 - 移到最右侧 */}
          {node.messages.length > 0 && (
            <button
              onClick={handleDownload}
              className="p-1.5 rounded-lg hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors"
              title="下载为 Markdown"
            >
              <Download className="w-4 h-4" />
            </button>
          )}
        </div>

        {showBack && conversationId ? (
          <div className="flex-1 min-h-0">
            <ConversationBackPanel
              conversationId={conversationId}
              onSelectConversation={(id) => {
                setShowBack(false);
                onNavigateConversation?.(id);
              }}
            />
          </div>
        ) : (
        <>


        {/* Messages */}
        <div key={nodeKey} ref={scrollRef} className="flex-1 overflow-y-auto">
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
              (() => {
                console.log('[ChatPanel] node.id:', node.id, 'node.children:', node.children);
                console.log('[ChatPanel] tree.nodes keys:', Object.keys(tree.nodes));
                console.log('[ChatPanel] child nodes data:', node.children.map(id => ({
                  childId: id,
                  existsInTree: !!tree.nodes[id],
                  nodeData: tree.nodes[id] ? { title: tree.nodes[id].title, messages: tree.nodes[id].messages.length } : null
                })));

                // First, pre-compute the fork point for each child node
                const childForkMap = new Map<string, number>();
                for (const childId of node.children) {
                  const childNode = tree.nodes[childId];
                  if (!childNode) continue;

                  const parentMessages = node.messages;
                  const childMessages = childNode.messages;
                  const minLen = Math.min(parentMessages.length, childMessages.length);

                  let forkIndex = minLen - 1; // Default: fork at end of shorter array

                  for (let j = 0; j < minLen; j++) {
                    if (parentMessages[j].content !== childMessages[j].content) {
                      forkIndex = j - 1; // Fork happened before this differing message
                      break;
                    }
                  }

                  childForkMap.set(childId, forkIndex);
                }

                // Now render messages
                let hasRenderedCompressedContent = false;
                return node.messages.flatMap((msg, i) => {
                  const { used, total, ratio } = estimateTokenUsage();
                  const isHighUsage = ratio > 80;

                  // Find child nodes that fork from this message index
                  const childNodesForMessage = node.children
                    .map(childId => tree.nodes[childId])
                    .filter(childNode => childNode && childForkMap.get(childNode.id) === i);

                  console.log('[ChatPanel] Message', i, 'childNodesForMessage:', childNodesForMessage?.length || 0, childNodesForMessage?.map(c => c.title));

                  const elements = [];
                  elements.push(
                    <div key={`wrapper-${msg.id}`}>      
                      <ChatMessage
                        key={msg.id}
                        message={msg}
                        index={i}
                        messageIndex={i}
                        onBranch={handleBranchAndEdit}
                        id={`message-${i}`}
                        onDeleteSingle={onUpdateNode ? handleDeleteSingleMessage : undefined}
                        onDeleteFromIndex={onUpdateNode ? handleDeleteFromIndex : undefined}
                        totalMessages={node.messages.length}
                        isEditing={editingMessageIndex === i}
                        editingContent={editingMessageContent}
                        onSendEdit={sendEditedMessage}
                        onCancelEdit={cancelEditing}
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

                  if (node.compressed_context && !hasRenderedCompressedContent && i === node.original_message_count - 1) {
                    hasRenderedCompressedContent = true;
                    elements.push(
                      <div
                        key="compressed-content"
                        className="mx-4 my-3 relative"
                      >
                        <div className="flex items-center gap-2 mb-1.5 px-1">
                          <div className="h-px flex-1 bg-border/60" />
                          <span className="text-[10px] text-muted-foreground/60 tracking-wider uppercase">
                            已压缩 {node.original_message_count} 条对话
                          </span>
                          <div className="h-px flex-1 bg-border/60" />
                        </div>
                        <div className="px-3 py-2.5 bg-muted/30 rounded-lg border border-border/40">
                          <p className="text-xs text-muted-foreground leading-relaxed">
                            {node.compressed_context}
                          </p>
                          <div className="flex items-center gap-2 mt-1.5 text-[10px] text-muted-foreground/50">
                            <span>~{Math.ceil(node.compressed_context.length / 4)} tokens</span>
                            <span>·</span>
                            <span>{new Date(node.context_compressed_at!).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })}</span>
                          </div>
                        </div>
                      </div>
                    );
                  }

                  return elements;
                });
              })()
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
        </>
        )}
      </div>
    </div>
  );
}

