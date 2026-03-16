import { supabase } from "@/integrations/supabase/client";

export interface KnowledgeTopic {
  id: string;
  label: string;
  weight: number;
  color: string;
}

export interface TopicWithConversations extends KnowledgeTopic {
  conversations: { id: string; title: string }[];
}

export interface TopicLink {
  source: string;
  target: string;
  weight: number;
}

export async function loadKnowledgeGraph(): Promise<{
  topics: TopicWithConversations[];
  links: TopicLink[];
}> {
  // Load all topics
  const { data: topics, error: topicsErr } = await supabase
    .from("knowledge_topics")
    .select("id, label, weight, color")
    .order("weight", { ascending: false });

  if (topicsErr) throw topicsErr;
  if (!topics || topics.length === 0) return { topics: [], links: [] };

  // Load all conversation-topic links
  const { data: links, error: linksErr } = await supabase
    .from("conversation_topics")
    .select("conversation_id, topic_id");

  if (linksErr) throw linksErr;

  // Load conversation titles
  const convIds = [...new Set((links || []).map((l) => l.conversation_id))];
  let convMap: Record<string, string> = {};
  if (convIds.length > 0) {
    const { data: convs } = await supabase
      .from("conversations")
      .select("id, title")
      .in("id", convIds);
    convMap = Object.fromEntries((convs || []).map((c) => [c.id, c.title]));
  }

  // Build topic -> conversations map
  const topicConvs: Record<string, Set<string>> = {};
  for (const l of links || []) {
    if (!topicConvs[l.topic_id]) topicConvs[l.topic_id] = new Set();
    topicConvs[l.topic_id].add(l.conversation_id);
  }

  const enrichedTopics: TopicWithConversations[] = topics.map((t) => ({
    ...t,
    conversations: [...(topicConvs[t.id] || [])].map((cid) => ({
      id: cid,
      title: convMap[cid] || "未知",
    })),
  }));

  // Build links between topics that share conversations
  const topicLinks: TopicLink[] = [];
  const topicIds = topics.map((t) => t.id);
  for (let i = 0; i < topicIds.length; i++) {
    for (let j = i + 1; j < topicIds.length; j++) {
      const a = topicConvs[topicIds[i]] || new Set();
      const b = topicConvs[topicIds[j]] || new Set();
      const shared = [...a].filter((x) => b.has(x)).length;
      if (shared > 0) {
        topicLinks.push({
          source: topicIds[i],
          target: topicIds[j],
          weight: shared,
        });
      }
    }
  }

  return { topics: enrichedTopics, links: topicLinks };
}

export async function extractTopics(
  conversationId: string,
  messages: { role: string; content: string }[]
) {
  try {
    const response = await supabase.functions.invoke("extract-topics", {
      body: { conversationId, messages },
    });
    return response.data?.topics || [];
  } catch (e) {
    console.error("Failed to extract topics:", e);
    return [];
  }
}
