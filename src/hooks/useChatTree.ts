import { useState, useCallback, useRef } from "react";
import {
  ChatTree,
  ConversationNode,
  Message,
  generateId,
  createRootNode,
  summarizeTitle,
} from "@/types/chat";
import { toast } from "@/hooks/use-toast";

const CHAT_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/chat`;

export function useChatTree() {
  const [tree, setTree] = useState<ChatTree>(() => {
    const root = createRootNode();
    return {
      nodes: { [root.id]: root },
      rootId: root.id,
      activeNodeId: root.id,
    };
  });
  const [isLoading, setIsLoading] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const activeNode = tree.nodes[tree.activeNodeId];

  const setActiveNode = useCallback((nodeId: string) => {
    setTree((prev) => ({ ...prev, activeNodeId: nodeId }));
  }, []);

  const createBranch = useCallback(
    (fromNodeId: string, fromMessageIndex?: number) => {
      const newNode: ConversationNode = {
        id: generateId(),
        parentId: fromNodeId,
        title: "新分支",
        messages:
          fromMessageIndex !== undefined
            ? tree.nodes[fromNodeId].messages.slice(0, fromMessageIndex + 1)
            : [],
        children: [],
      };

      setTree((prev) => ({
        ...prev,
        nodes: {
          ...prev.nodes,
          [fromNodeId]: {
            ...prev.nodes[fromNodeId],
            children: [...prev.nodes[fromNodeId].children, newNode.id],
          },
          [newNode.id]: newNode,
        },
        activeNodeId: newNode.id,
      }));

      return newNode.id;
    },
    [tree.nodes]
  );

  const sendMessage = useCallback(
    async (content: string) => {
      if (isLoading) return;

      const userMsg: Message = {
        id: generateId(),
        role: "user",
        content,
      };

      // Update node with user message and title
      setTree((prev) => {
        const node = prev.nodes[prev.activeNodeId];
        const isFirstMessage = node.messages.length === 0;
        return {
          ...prev,
          nodes: {
            ...prev.nodes,
            [prev.activeNodeId]: {
              ...node,
              title: isFirstMessage ? summarizeTitle(content) : node.title,
              messages: [...node.messages, userMsg],
            },
          },
        };
      });

      setIsLoading(true);

      // Gather messages for context (include parent chain)
      const currentNode = tree.nodes[tree.activeNodeId];
      const allMessages = [...currentNode.messages, userMsg].map((m) => ({
        role: m.role,
        content: m.content,
      }));

      const controller = new AbortController();
      abortRef.current = controller;

      try {
        const resp = await fetch(CHAT_URL, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
          },
          body: JSON.stringify({ messages: allMessages }),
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

        // Add empty assistant message
        setTree((prev) => ({
          ...prev,
          nodes: {
            ...prev.nodes,
            [prev.activeNodeId]: {
              ...prev.nodes[prev.activeNodeId],
              messages: [
                ...prev.nodes[prev.activeNodeId].messages,
                { id: assistantId, role: "assistant", content: "" },
              ],
            },
          },
        }));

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
            if (jsonStr === "[DONE]") {
              streamDone = true;
              break;
            }

            try {
              const parsed = JSON.parse(jsonStr);
              const delta = parsed.choices?.[0]?.delta?.content;
              if (delta) {
                assistantContent += delta;
                const captured = assistantContent;
                setTree((prev) => {
                  const node = prev.nodes[prev.activeNodeId];
                  return {
                    ...prev,
                    nodes: {
                      ...prev.nodes,
                      [prev.activeNodeId]: {
                        ...node,
                        messages: node.messages.map((m) =>
                          m.id === assistantId
                            ? { ...m, content: captured }
                            : m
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
      } catch (e: any) {
        if (e.name !== "AbortError") {
          console.error("Chat error:", e);
          toast({
            title: "发送失败",
            description: e.message || "请稍后重试",
            variant: "destructive",
          });
        }
      } finally {
        setIsLoading(false);
        abortRef.current = null;
      }
    },
    [tree, isLoading]
  );

  const stopGeneration = useCallback(() => {
    abortRef.current?.abort();
    setIsLoading(false);
  }, []);

  return {
    tree,
    activeNode,
    isLoading,
    setActiveNode,
    createBranch,
    sendMessage,
    stopGeneration,
  };
}
