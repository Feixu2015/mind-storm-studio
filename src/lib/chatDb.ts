import { supabase } from "@/integrations/supabase/client";
import { ChatTree, ConversationNode, Message } from "@/types/chat";

export interface ConversationSummary {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  systemPromptTemplateId?: string | null;
}

export interface DeletedBranch {
  id: string;
  title: string;
  conversationId: string;
  conversationTitle: string;
  path: string; // e.g. "主对话 / 分支A / 子分支B"
  deletedAt: string;
}

// Load all conversation summaries
export async function loadConversations(): Promise<ConversationSummary[]> {
  const { data, error } = await (supabase as any)
    .from("conversations")
    .select("id, title, created_at, updated_at, system_prompt_template_id")
    .is("deleted_at", null)
    .order("updated_at", { ascending: false });

  if (error) throw error;
  return (data || []).map((c) => ({
    id: c.id,
    title: c.title,
    createdAt: c.created_at,
    updatedAt: c.updated_at,
    systemPromptTemplateId: c.system_prompt_template_id,
  }));
}

// Load a full conversation tree
export async function loadConversationTree(conversationId: string): Promise<ChatTree> {
  const nodesRes = await supabase
    .from("conversation_nodes")
    .select("*")
    .eq("conversation_id", conversationId)
    .is("deleted_at", null);

  if (nodesRes.error) throw nodesRes.error;
  const dbNodes = nodesRes.data || [];
  if (dbNodes.length === 0) throw new Error("No nodes found");

  const nodeIds = dbNodes.map((n) => n.id);
  const { data: dbMsgs, error: msgsErr } = await supabase
    .from("messages")
    .select("*")
    .in("node_id", nodeIds)
    .order("sort_order", { ascending: true });

  if (msgsErr) throw msgsErr;

  const msgsByNode: Record<string, Message[]> = {};
  for (const m of dbMsgs || []) {
    if (!msgsByNode[m.node_id]) msgsByNode[m.node_id] = [];
    msgsByNode[m.node_id].push({
      id: m.id,
      role: m.role as "user" | "assistant",
      content: m.content,
      timestamp: m.created_at ? new Date(m.created_at) : undefined,
    });
  }

  const nodes: Record<string, ConversationNode> = {};
  let rootId = "";

  for (const n of dbNodes) {
    nodes[n.id] = {
      id: n.id,
      parentId: n.parent_node_id,
      title: n.title,
      messages: msgsByNode[n.id] || [],
      children: [],
      compressed_context: n.compressed_context,
      context_compressed_at: n.context_compressed_at,
      original_message_count: n.original_message_count,
    };
    if (!n.parent_node_id) rootId = n.id;
  }

  for (const n of dbNodes) {
    if (n.parent_node_id && nodes[n.parent_node_id]) {
      nodes[n.parent_node_id].children.push(n.id);
    }
  }

  // Sort children by created_at
  const nodeCreatedMap: Record<string, string> = {};
  for (const n of dbNodes) nodeCreatedMap[n.id] = n.created_at;
  for (const node of Object.values(nodes)) {
    node.children.sort((a, b) => (nodeCreatedMap[a] || "").localeCompare(nodeCreatedMap[b] || ""));
  }

  return { nodes, rootId, activeNodeId: rootId };
}

// Create a new conversation with root node
export async function createConversation(
  title = "新对话",
  systemPromptTemplateId?: string | null
): Promise<{ conversationId: string; rootNodeId: string }> {
  const { data: conv, error: convErr } = await (supabase as any)
    .from("conversations")
    .insert({ title, system_prompt_template_id: systemPromptTemplateId ?? null })
    .select("id")
    .single();

  if (convErr) throw convErr;

  const { data: node, error: nodeErr } = await supabase
    .from("conversation_nodes")
    .insert({
      conversation_id: conv.id,
      title: "主对话",
      parent_node_id: null,
    })
    .select("id")
    .single();

  if (nodeErr) throw nodeErr;

  return { conversationId: conv.id, rootNodeId: node.id };
}

// Update conversation title
export async function updateConversationTitle(id: string, title: string) {
  await supabase
    .from("conversations")
    .update({ title, updated_at: new Date().toISOString() })
    .eq("id", id);
}

// Soft-delete a conversation (move to trash)
export async function deleteConversation(id: string) {
  await supabase
    .from("conversations")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", id);
}

// Restore a soft-deleted conversation
export async function restoreConversation(id: string) {
  await supabase
    .from("conversations")
    .update({ deleted_at: null })
    .eq("id", id);
}

// Create a branch node
export async function createBranchNode(
  conversationId: string,
  parentNodeId: string,
  title: string,
  messages: Message[]
): Promise<string> {
  const { data: node, error: nodeErr } = await supabase
    .from("conversation_nodes")
    .insert({
      conversation_id: conversationId,
      parent_node_id: parentNodeId,
      title,
    })
    .select("id")
    .single();

  if (nodeErr) throw nodeErr;

  if (messages.length > 0) {
    const rows = messages.map((m, i) => ({
      node_id: node.id,
      role: m.role,
      content: m.content,
      sort_order: i,
      created_at: m.timestamp ? new Date(m.timestamp).toISOString() : new Date().toISOString(),
    }));
    await supabase.from("messages").insert(rows);
  }

  await supabase
    .from("conversations")
    .update({ updated_at: new Date().toISOString() })
    .eq("id", conversationId);

  return node.id;
}

// Save a message to a node
export async function saveMessage(
  nodeId: string,
  message: Message,
  sortOrder: number
) {
  await supabase.from("messages").insert({
    id: message.id,
    node_id: nodeId,
    role: message.role,
    content: message.content,
    sort_order: sortOrder,
    created_at: message.timestamp ? new Date(message.timestamp).toISOString() : new Date().toISOString(),
  });
}

// Update message content (for streaming)
export async function updateMessageContent(messageId: string, content: string) {
  await supabase.from("messages").update({ content }).eq("id", messageId);
}

// Update node title
export async function updateNodeTitle(nodeId: string, title: string) {
  await supabase
    .from("conversation_nodes")
    .update({ title })
    .eq("id", nodeId);
}

// Update node (for updating messages array)
export async function updateNode(nodeId: string, updates: Partial<ConversationNode>) {
  // Note: We can't directly update the messages array in PostgreSQL
  // This function is used to sync with the frontend state
  // The actual message updates should be done via saveMessage/updateMessageContent
  
  const updateFields: any = {};
  
  if (updates.title !== undefined) {
    updateFields.title = updates.title;
  }
  
  // === TEMP DEBUG LOGS - REMOVE LATER ===
  console.log('[DEBUG] 📝 chatDb.updateNode 被调用');
  console.log('[DEBUG] 更新字段:', updates);
  // =====================================
  
  // 支持压缩上下文字段
  if (updates.compressed_context !== undefined) {
    updateFields.compressed_context = updates.compressed_context;
  }
  
  if (updates.context_compressed_at !== undefined) {
    updateFields.context_compressed_at = updates.context_compressed_at;
  }
  
  if (updates.original_message_count !== undefined) {
    updateFields.original_message_count = updates.original_message_count;
  }
  
  if (Object.keys(updateFields).length > 0) {
    const { error } = await supabase
      .from("conversation_nodes")
      .update(updateFields)
      .eq("id", nodeId);
      
    if (error) {
      // === TEMP DEBUG LOGS - REMOVE LATER ===
      console.error('[DEBUG] ❌ chatDb.updateNode 数据库更新失败:', error);
      // =====================================
      throw error;
    }
    
    // === TEMP DEBUG LOGS - REMOVE LATER ===
    console.log('[DEBUG] ✅ chatDb.updateNode 数据库更新成功');
    // =====================================
  }
}

// Soft delete a branch node
export async function softDeleteNode(nodeId: string) {
  const now = new Date().toISOString();
  // Also soft-delete all descendants
  // First get all descendant IDs recursively
  const toDelete = [nodeId];
  let i = 0;
  while (i < toDelete.length) {
    const { data } = await supabase
      .from("conversation_nodes")
      .select("id")
      .eq("parent_node_id", toDelete[i])
      .is("deleted_at", null);
    if (data) {
      for (const d of data) toDelete.push(d.id);
    }
    i++;
  }

  await supabase
    .from("conversation_nodes")
    .update({ deleted_at: now })
    .in("id", toDelete);
}

// Load deleted branches with tree path
export async function loadDeletedBranches(): Promise<DeletedBranch[]> {
  const { data, error } = await supabase
    .from("conversation_nodes")
    .select("id, title, conversation_id, deleted_at, parent_node_id")
    .not("deleted_at", "is", null)
    .order("deleted_at", { ascending: false });

  if (error) throw error;
  if (!data || data.length === 0) return [];

  // Get all nodes (including non-deleted) to build paths
  const convIds = [...new Set(data.map((n) => n.conversation_id))];
  const [allNodesRes, convsRes] = await Promise.all([
    supabase
      .from("conversation_nodes")
      .select("id, title, parent_node_id, conversation_id")
      .in("conversation_id", convIds),
    supabase
      .from("conversations")
      .select("id, title")
      .in("id", convIds),
  ]);

  const allNodes = allNodesRes.data || [];
  const nodeMap: Record<string, { title: string; parentId: string | null }> = {};
  for (const n of allNodes) {
    nodeMap[n.id] = { title: n.title, parentId: n.parent_node_id };
  }

  const convMap: Record<string, string> = {};
  for (const c of convsRes.data || []) {
    convMap[c.id] = c.title;
  }

  // Build path for each deleted node
  return data.map((n) => {
    const pathParts: string[] = [];
    let current: string | null = n.id;
    const visited = new Set<string>();
    while (current && nodeMap[current] && !visited.has(current)) {
      visited.add(current);
      pathParts.unshift(nodeMap[current].title);
      current = nodeMap[current].parentId;
    }

    return {
      id: n.id,
      title: n.title,
      conversationId: n.conversation_id,
      conversationTitle: convMap[n.conversation_id] || "未知",
      path: pathParts.join(" / "),
      deletedAt: n.deleted_at!,
    };
  });
}

// Restore a soft-deleted branch
export async function restoreNode(nodeId: string) {
  // Restore the node and all its descendants
  const toRestore = [nodeId];
  let i = 0;
  while (i < toRestore.length) {
    const { data } = await supabase
      .from("conversation_nodes")
      .select("id")
      .eq("parent_node_id", toRestore[i])
      .not("deleted_at", "is", null);
    if (data) {
      for (const d of data) toRestore.push(d.id);
    }
    i++;
  }

  await supabase
    .from("conversation_nodes")
    .update({ deleted_at: null })
    .in("id", toRestore);
}

// Permanently delete a conversation (hard delete)
export async function permanentlyDeleteConversation(conversationId: string) {
  // First delete all messages in all nodes of this conversation
  const { data: nodes } = await supabase
    .from("conversation_nodes")
    .select("id")
    .eq("conversation_id", conversationId);
  
  if (nodes && nodes.length > 0) {
    const nodeIds = nodes.map(n => n.id);
    await supabase
      .from("messages")
      .delete()
      .in("node_id", nodeIds);
    
    // Then delete all conversation nodes
    await supabase
      .from("conversation_nodes")
      .delete()
      .eq("conversation_id", conversationId);
  }
  
  // Finally delete the conversation itself
  await supabase
    .from("conversations")
    .delete()
    .eq("id", conversationId);
}

// Permanently delete a branch node and all its descendants (hard delete)
export async function permanentlyDeleteBranch(nodeId: string) {
  // Get all descendant IDs recursively (including the node itself)
  const toDelete = [nodeId];
  let i = 0;
  while (i < toDelete.length) {
    const { data } = await supabase
      .from("conversation_nodes")
      .select("id")
      .eq("parent_node_id", toDelete[i]);
    if (data) {
      for (const d of data) toDelete.push(d.id);
    }
    i++;
  }

  // Delete all messages in these nodes
  await supabase
    .from("messages")
    .delete()
    .in("node_id", toDelete);

  // Delete the nodes themselves
  await supabase
    .from("conversation_nodes")
    .delete()
    .in("id", toDelete);
}

// 删除单条消息
export async function deleteMessage(messageId: string) {
  await supabase
    .from("messages")
    .delete()
    .eq("id", messageId);
}

// 删除从指定索引开始的所有消息
export async function deleteMessagesFromIndex(nodeId: string, startIndex: number) {
  // 首先获取所有消息，按sort_order排序
  const { data: messages, error } = await supabase
    .from("messages")
    .select("id, sort_order")
    .eq("node_id", nodeId)
    .order("sort_order", { ascending: true });

  if (error) throw error;

  if (!messages) return;

  // 找到起始索引对应的消息ID
  if (startIndex < messages.length) {
    const messagesToDelete = messages.slice(startIndex).map(m => m.id);
    
    // 删除从指定索引开始的所有消息
    if (messagesToDelete.length > 0) {
      await supabase
        .from("messages")
        .delete()
        .in("id", messagesToDelete);
    }
  }
}

// Global search across all conversations
export async function globalSearch(query: string): Promise<{
  conversations: ConversationSummary[];
  nodeMatches: { nodeId: string; conversationId: string; nodeTitle: string; conversationTitle: string }[];
}> {
  const q = `%${query}%`;

  const [convRes, nodeRes, msgRes] = await Promise.all([
    supabase.from("conversations").select("id, title, created_at, updated_at").ilike("title", q),
    supabase.from("conversation_nodes").select("id, conversation_id, title").ilike("title", q).is("deleted_at", null),
    supabase.from("messages").select("node_id, content").ilike("content", q),
  ]);

  const conversations = (convRes.data || []).map((c) => ({
    id: c.id,
    title: c.title,
    createdAt: c.created_at,
    updatedAt: c.updated_at,
  }));

  const matchedNodeIds = new Set<string>();
  for (const n of nodeRes.data || []) matchedNodeIds.add(n.id);
  for (const m of msgRes.data || []) matchedNodeIds.add(m.node_id);

  const allNodeIds = [...matchedNodeIds];
  let nodeMatches: { nodeId: string; conversationId: string; nodeTitle: string; conversationTitle: string }[] = [];

  if (allNodeIds.length > 0) {
    const { data: nodes } = await supabase
      .from("conversation_nodes")
      .select("id, conversation_id, title")
      .in("id", allNodeIds)
      .is("deleted_at", null);

    if (nodes) {
      const convIds = [...new Set(nodes.map((n) => n.conversation_id))];
      const { data: convs } = await supabase
        .from("conversations")
        .select("id, title")
        .in("id", convIds);

      const convMap = Object.fromEntries((convs || []).map((c) => [c.id, c.title]));

      nodeMatches = nodes.map((n) => ({
        nodeId: n.id,
        conversationId: n.conversation_id,
        nodeTitle: n.title,
        conversationTitle: convMap[n.conversation_id] || "未知",
      }));
    }
  }

  return { conversations, nodeMatches };
}
