import { supabase } from "@/integrations/supabase/client";

export interface KnowledgeTopic {
  id: string;
  label: string;
  weight: number;
  color: string;
  createdAt: string; // 添加创建时间
}

export interface TopicWithConversations extends KnowledgeTopic {
  conversations: { id: string; title: string; createdAt: string }[];
  timeRange: {
    earliest: string;
    latest: string;
  };
}

export interface TopicLink {
  source: string;
  target: string;
  weight: number;
}

export async function loadKnowledgeGraphByTime(
  startTime?: string, 
  endTime?: string
): Promise<{
  topics: TopicWithConversations[];
  links: TopicLink[];
}> {
  console.log('loadKnowledgeGraphByTime called with:', { startTime, endTime });
  
  // Load all conversation-topic links first to get time-based topic IDs
  let conversationTopicsQuery = supabase
    .from("conversation_topics")
    .select("conversation_id, topic_id, created_at");
  
  // Apply time filtering on conversation-topic links
  if (startTime) {
    conversationTopicsQuery = conversationTopicsQuery.gte("created_at", startTime);
  }
  if (endTime) {
    conversationTopicsQuery = conversationTopicsQuery.lte("created_at", endTime);
  }
  
  const { data: filteredLinks, error: linksErr } = await conversationTopicsQuery;
  
  if (linksErr) {
    console.error('Error loading conversation_topics:', linksErr);
    throw linksErr;
  }
  
  console.log('Filtered conversation-topic links:', filteredLinks?.length || 0);
  
  if (!filteredLinks || filteredLinks.length === 0) {
    console.log('No conversation-topic links found in time range');
    return { topics: [], links: [] };
  }
  
  // Get unique topic IDs from filtered links
  const topicIds = [...new Set(filteredLinks.map(l => l.topic_id))];
  console.log('Unique topic IDs:', topicIds.length);
  
  // Load topics for these IDs
  const { data: topics, error: topicsErr } = await supabase
    .from("knowledge_topics")
    .select("id, label, weight, color, created_at")
    .in("id", topicIds)
    .order("weight", { ascending: false });

  if (topicsErr) {
    console.error('Error loading knowledge_topics:', topicsErr);
    throw topicsErr;
  }
  
  console.log('Loaded knowledge topics:', topics?.length || 0);
  
  if (!topics || topics.length === 0) {
    console.log('No knowledge topics found for the topic IDs');
    return { topics: [], links: [] };
  }

  // Load conversation titles and created_at for the filtered conversation IDs
  const convIds = [...new Set(filteredLinks.map((l) => l.conversation_id))];
  console.log('Conversation IDs to load:', convIds.length);
  let convMap: Record<string, { title: string; createdAt: string }> = {};
  if (convIds.length > 0) {
    const { data: convs } = await supabase
      .from("conversations")
      .select("id, title, created_at")
      .in("id", convIds);
    convMap = Object.fromEntries((convs || []).map((c) => [c.id, { title: c.title, createdAt: c.created_at }]));
    console.log('Loaded conversations:', Object.keys(convMap).length);
  }

  // Build topic -> conversations map and calculate time ranges (only for filtered links)
  const topicConvs: Record<string, Array<{ id: string; title: string; createdAt: string }>> = {};
  const topicTimeRanges: Record<string, { earliest: string; latest: string }> = {};

  for (const l of filteredLinks) {
    if (!topicConvs[l.topic_id]) {
      topicConvs[l.topic_id] = [];
      topicTimeRanges[l.topic_id] = { 
        earliest: l.created_at, 
        latest: l.created_at 
      };
    }
    
    const convInfo = convMap[l.conversation_id];
    if (convInfo) {
      topicConvs[l.topic_id].push({
        id: l.conversation_id,
        title: convInfo.title,
        createdAt: convInfo.createdAt
      });
      
      // Update time range
      if (l.created_at < topicTimeRanges[l.topic_id].earliest) {
        topicTimeRanges[l.topic_id].earliest = l.created_at;
      }
      if (l.created_at > topicTimeRanges[l.topic_id].latest) {
        topicTimeRanges[l.topic_id].latest = l.created_at;
      }
    }
  }

  const enrichedTopics: TopicWithConversations[] = topics.map((t) => ({
    id: t.id,
    label: t.label,
    weight: t.weight,
    color: t.color,
    createdAt: t.created_at,
    conversations: topicConvs[t.id] || [],
    timeRange: topicTimeRanges[t.id] || { 
      earliest: t.created_at, 
      latest: t.created_at 
    },
  }));
  
  console.log('Final enriched topics:', enrichedTopics.length);

  // Build links between topics that share conversations (from filtered data)
  const topicLinks: TopicLink[] = [];
  const topicIdArray = topics.map((t) => t.id);
  for (let i = 0; i < topicIdArray.length; i++) {
    for (let j = i + 1; j < topicIdArray.length; j++) {
      const a = topicConvs[topicIdArray[i]] || [];
      const b = topicConvs[topicIdArray[j]] || [];
      const shared = a.filter(convA => 
        b.some(convB => convA.id === convB.id)
      ).length;
      if (shared > 0) {
        topicLinks.push({
          source: topicIdArray[i],
          target: topicIdArray[j],
          weight: shared,
        });
      }
    }
  }
  
  console.log('Final topic links:', topicLinks.length);

  return { topics: enrichedTopics, links: topicLinks };
}

// 保持原有的loadKnowledgeGraph函数向后兼容
export async function loadKnowledgeGraph(): Promise<{
  topics: TopicWithConversations[];
  links: TopicLink[];
}> {
  return loadKnowledgeGraphByTime();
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