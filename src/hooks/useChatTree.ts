import { useState, useCallback, useRef, useEffect } from "react";
import {
  ChatTree,
  ConversationNode,
  Message,
  generateId,
  summarizeTitle,
} from "@/types/chat";
import { toast } from "@/hooks/use-toast";
import * as db from "@/lib/chatDb";
import type { ConversationSummary } from "@/lib/chatDb";
import { extractTopics } from "@/lib/knowledgeDb";
import { getConversationSystemPrompt } from "@/lib/systemPromptDb";

const CHAT_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/chat`;

export function useChatTree() {
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [tree, setTree] = useState<ChatTree | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingTree, setIsLoadingTree] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const pendingInitialPromptRef = useRef<{
    content: string;
    conversationId: string;
    nodeId: string;
    node: ConversationNode;
  } | null>(null);

  const activeNode = tree ? tree.nodes[tree.activeNodeId] : null;

  useEffect(() => {
    db.loadConversations().then(setConversations).catch(console.error);
  }, []);

  const selectConversation = useCallback(async (id: string) => {
    setIsLoadingTree(true);
    try {
      const loaded = await db.loadConversationTree(id);
      setTree(loaded);
      setActiveConversationId(id);
    } catch (e) {
      console.error("Failed to load conversation:", e);
      toast({ title: "加载失败", variant: "destructive" });
    } finally {
      setIsLoadingTree(false);
    }
  }, []);

  const createNewConversation = useCallback(async (systemPromptTemplateId?: string | null, initialPrompt?: string) => {
    try {
      const { conversationId, rootNodeId } = await db.createConversation("新对话", systemPromptTemplateId);
      const newConv: ConversationSummary = {
        id: conversationId,
        title: "新对话",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        systemPromptTemplateId: systemPromptTemplateId ?? null,
      };
      setConversations((prev) => [newConv, ...prev]);

      const rootNode: ConversationNode = {
        id: rootNodeId,
        parentId: null,
        title: "主对话",
        messages: [],
        children: [],
      };
      setTree({
        nodes: { [rootNodeId]: rootNode },
        rootId: rootNodeId,
        activeNodeId: rootNodeId,
      });
      setActiveConversationId(conversationId);

      if (initialPrompt?.trim()) {
        pendingInitialPromptRef.current = {
          content: initialPrompt.trim(),
          conversationId,
          nodeId: rootNodeId,
          node: rootNode,
        };
      }
    } catch (e) {
      console.error("Failed to create conversation:", e);
      toast({ title: "创建失败", variant: "destructive" });
    }
  }, []);

  const deleteConversation = useCallback(async (id: string) => {
    try {
      await db.deleteConversation(id);
      setConversations((prev) => prev.filter((c) => c.id !== id));
      if (activeConversationId === id) {
        setTree(null);
        setActiveConversationId(null);
      }
    } catch (e) {
      console.error("Failed to delete:", e);
    }
  }, [activeConversationId]);

  const renameConversation = useCallback(async (id: string, newTitle: string) => {
    try {
      await db.updateConversationTitle(id, newTitle);
      setConversations((prev) =>
        prev.map((c) => (c.id === id ? { ...c, title: newTitle } : c))
      );
    } catch (e) {
      console.error("Failed to rename:", e);
    }
  }, []);

  const renameNode = useCallback(async (nodeId: string, newTitle: string) => {
    try {
      await db.updateNodeTitle(nodeId, newTitle);
      setTree((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          nodes: {
            ...prev.nodes,
            [nodeId]: { ...prev.nodes[nodeId], title: newTitle },
          },
        };
      });
    } catch (e) {
      console.error("Failed to rename node:", e);
    }
  }, []);

  const softDeleteNode = useCallback(async (nodeId: string) => {
    if (!tree) return;
    // Don't delete root
    if (nodeId === tree.rootId) return;

    try {
      await db.softDeleteNode(nodeId);
      // Reload tree to get clean state
      if (activeConversationId) {
        const loaded = await db.loadConversationTree(activeConversationId);
        // If active node was deleted, go to root
        if (!loaded.nodes[tree.activeNodeId]) {
          loaded.activeNodeId = loaded.rootId;
        } else {
          loaded.activeNodeId = tree.activeNodeId;
        }
        setTree(loaded);
      }
      toast({ title: "分支已移入回收站" });
    } catch (e) {
      console.error("Failed to delete node:", e);
      toast({ title: "删除失败", variant: "destructive" });
    }
  }, [tree, activeConversationId]);

  const refreshTree = useCallback(async () => {
    if (!activeConversationId) return;
    try {
      const loaded = await db.loadConversationTree(activeConversationId);
      if (tree) {
        loaded.activeNodeId = loaded.nodes[tree.activeNodeId] ? tree.activeNodeId : loaded.rootId;
      }
      setTree(loaded);
    } catch (e) {
      console.error("Failed to refresh tree:", e);
    }
  }, [activeConversationId, tree]);

  const setActiveNode = useCallback((nodeId: string) => {
    setTree((prev) => prev ? { ...prev, activeNodeId: nodeId } : prev);
  }, []);

  const createBranch = useCallback(
    async (fromNodeId: string, fromMessageIndex?: number) => {
      if (!tree || !activeConversationId) return "";

      const parentMessages =
        fromMessageIndex !== undefined
          ? tree.nodes[fromNodeId].messages.slice(0, fromMessageIndex + 1)
          : [];

      try {
        const newNodeId = await db.createBranchNode(
          activeConversationId,
          fromNodeId,
          "新分支",
          parentMessages
        );

        const newNode: ConversationNode = {
          id: newNodeId,
          parentId: fromNodeId,
          title: "新分支",
          messages: parentMessages.map((m) => ({ ...m, id: generateId(), timestamp: m.timestamp || new Date() })),
          children: [],
        };

        setTree((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            nodes: {
              ...prev.nodes,
              [fromNodeId]: {
                ...prev.nodes[fromNodeId],
                children: [...prev.nodes[fromNodeId].children, newNodeId],
              },
              [newNodeId]: newNode,
            },
            activeNodeId: newNodeId,
          };
        });

        return newNodeId;
      } catch (e) {
        console.error("Failed to create branch:", e);
        toast({ title: "创建分支失败", variant: "destructive" });
        return "";
      }
    },
    [tree, activeConversationId]
  );

  const sendMessage = useCallback(
    async (content: string, target?: { conversationId: string; nodeId: string; node: ConversationNode }) => {
      const targetConversationId = target?.conversationId ?? activeConversationId;
      const currentNodeId = target?.nodeId ?? tree?.activeNodeId;
      const currentNode = target?.node ?? (currentNodeId && tree ? tree.nodes[currentNodeId] : null);
      if (isLoading || !currentNode || !currentNodeId || !targetConversationId) return;

      const userMsg: Message = { id: generateId(), role: "user", content, timestamp: new Date() };
      const isFirstMessage = currentNode.messages.length === 0;
      const newTitle = isFirstMessage ? summarizeTitle(content) : currentNode.title;

      setTree((prev) => {
        if (!prev) return prev;
        const node = prev.nodes[currentNodeId];
        return {
          ...prev,
          nodes: {
            ...prev.nodes,
            [currentNodeId]: {
              ...node,
              title: newTitle,
              messages: [...node.messages, userMsg],
            },
          },
        };
      });

      const sortOrder = currentNode.messages.length;
      db.saveMessage(currentNodeId, userMsg, sortOrder).catch(console.error);

      if (isFirstMessage) {
        db.updateNodeTitle(currentNodeId, newTitle).catch(console.error);
        db.updateConversationTitle(targetConversationId, newTitle).catch(console.error);
        setConversations((prev) =>
          prev.map((c) => (c.id === targetConversationId ? { ...c, title: newTitle } : c))
        );
        // 仅根节点首条消息时触发"多维观察者"后台分析
        if (!currentNode.parentId) {
          import("@/lib/insightsDb")
            .then((m) => m.triggerInsight(targetConversationId))
            .catch((e) => console.error("triggerInsight failed", e));
        }
      }

      setIsLoading(true);

      const messagesToSend: Array<{ role: string; content: string }> = [];

      const systemPrompt = await getConversationSystemPrompt(targetConversationId).catch((error) => {
        console.error("Failed to load system prompt:", error);
        return null;
      });

      if (systemPrompt) {
        messagesToSend.push({ role: "system", content: systemPrompt });
      }

      if (currentNode.compressed_context) {
        messagesToSend.push({
          role: "system",
          content: `以下是之前对话的压缩摘要，请作为上下文参考：\n\n${currentNode.compressed_context}`,
        });
      }

      const startIdx = currentNode.original_message_count ?? 0;
      const newMessages = currentNode.messages.slice(startIdx);
      [...newMessages, userMsg].forEach((m) => {
        messagesToSend.push({ role: m.role, content: m.content });
      });

      const controller = new AbortController();
      abortRef.current = controller;

      try {
        if (import.meta.env.DEV) {
          console.log('=== AI Request Debug Info ===');
          console.log('Target URL:', CHAT_URL);
          console.log('Publishable Key present:', !!import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY);
          if (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY) {
            console.log('Publishable Key (first 20 chars):', 
              import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY.substring(0, 20) + '...');
          }
          console.log('Request body:', { messages: messagesToSend });
          console.log('============================');
        }

        const resp = await fetch(CHAT_URL, {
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

        setTree((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            nodes: {
              ...prev.nodes,
              [currentNodeId]: {
                ...prev.nodes[currentNodeId],
                messages: [
                  ...prev.nodes[currentNodeId].messages,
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
                  const node = prev.nodes[currentNodeId];
                  return {
                    ...prev,
                    nodes: {
                      ...prev.nodes,
                      [currentNodeId]: {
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

        const assistantMsg: Message = { id: assistantId, role: "assistant", content: assistantContent, timestamp: new Date() };
        db.saveMessage(currentNodeId, assistantMsg, sortOrder + 1).catch(console.error);

        // Auto-extract knowledge topics in background
        if (targetConversationId) {
          const allMsgsForTopics = [...newMessages, userMsg, { role: "assistant", content: assistantContent }];
          extractTopics(targetConversationId, allMsgsForTopics).catch(console.error);
        }
      } catch (e: any) {
        if (e.name !== "AbortError") {
          console.error("Chat error:", e);
          toast({ title: "发送失败", description: e.message, variant: "destructive" });
        }
      } finally {
        setIsLoading(false);
        abortRef.current = null;
      }
    },
    [tree, isLoading, activeConversationId]
  );

  useEffect(() => {
    const pending = pendingInitialPromptRef.current;
    if (!pending || isLoading) return;
    if (activeConversationId !== pending.conversationId || tree?.activeNodeId !== pending.nodeId) return;

    pendingInitialPromptRef.current = null;
    sendMessage(pending.content, {
      conversationId: pending.conversationId,
      nodeId: pending.nodeId,
      node: pending.node,
    });
  }, [activeConversationId, tree?.activeNodeId, isLoading, sendMessage]);

  const stopGeneration = useCallback(() => {
    abortRef.current?.abort();
    setIsLoading(false);
  }, []);

  // 更新节点
  const updateNode = useCallback(async (nodeId: string, updates: Partial<ConversationNode>) => {
    // === TEMP DEBUG LOGS - REMOVE LATER ===
    console.log('[DEBUG] 📝 调用 updateNode 更新节点:', nodeId);
    console.log('[DEBUG] 更新内容:', updates);
    if (updates.compressed_context !== undefined) {
      console.log('[DEBUG] 🚀 检测到压缩上下文更新!');
      console.log('[DEBUG] 压缩内容长度:', updates.compressed_context?.length || 0);
      console.log('[DEBUG] 原始消息数量:', updates.original_message_count);
      console.log('[DEBUG] 压缩时间:', updates.context_compressed_at);
    }
    // =====================================
    
    setTree((prev) => {
      if (!prev || !prev.nodes[nodeId]) return prev;
      
      return {
        ...prev,
        nodes: {
          ...prev.nodes,
          [nodeId]: {
            ...prev.nodes[nodeId],
            ...updates,
          },
        },
      };
    });
    
    // 同步更新数据库
    try {
      await db.updateNode(nodeId, updates);
      // === TEMP DEBUG LOGS - REMOVE LATER ===
      console.log('[DEBUG] ✅ 数据库更新调用完成');
      // =====================================
    } catch (error) {
      console.error("Failed to update node in database:", error);
      // 可能需要回滚UI更新，或显示错误信息
      // === TEMP DEBUG LOGS - REMOVE LATER ===
      console.error('[DEBUG] ❌ 数据库更新失败:', error);
      // =====================================
    }
  }, []);

  return {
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
    updateNode, // 添加updateNode到返回值
  };
}
