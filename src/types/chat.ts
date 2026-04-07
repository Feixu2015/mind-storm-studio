export interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp?: Date; // 添加时间戳字段
}

export interface ConversationNode {
  id: string;
  parentId: string | null;
  title: string;
  messages: Message[];
  children: string[]; // child node IDs
  compressed_context?: string | null;
  context_compressed_at?: string | null;
  original_message_count?: number;
}

export interface ChatTree {
  nodes: Record<string, ConversationNode>;
  rootId: string;
  activeNodeId: string;
}

export function generateId(): string {
  return crypto.randomUUID();
}

export function createRootNode(): ConversationNode {
  return {
    id: generateId(),
    parentId: null,
    title: "主对话",
    messages: [],
    children: [],
  };
}

export function summarizeTitle(text: string, maxLen = 20): string {
  const clean = text.replace(/\n/g, " ").trim();
  if (clean.length <= maxLen) return clean;
  return clean.slice(0, maxLen) + "…";
}