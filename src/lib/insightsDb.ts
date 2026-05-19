import { supabase } from "@/integrations/supabase/client";

export interface RelatedItem {
  id: string;
  title: string;
  similarity: number;
  reason: string;
}
export interface Recommendation {
  action: "use" | "fork" | "create_new" | string;
  target_id: string;
  reasoning: string;
}
export interface HexAxis {
  name: string;
  score: number;
  reason: string;
}
export interface ConversationInsight {
  id: string;
  conversation_id: string;
  status: "pending" | "running" | "ready" | "error" | string;
  error: string;
  summary: string;
  recommendation: Recommendation;
  related: RelatedItem[];
  hexagon: HexAxis[];
  created_at: string;
  updated_at: string;
}

const sb = supabase as any;

export async function loadInsight(conversationId: string): Promise<ConversationInsight | null> {
  const { data, error } = await sb
    .from("conversation_insights")
    .select("*")
    .eq("conversation_id", conversationId)
    .maybeSingle();
  if (error) throw error;
  return data || null;
}

export async function triggerInsight(conversationId: string) {
  const { data, error } = await supabase.functions.invoke("conversation-insights", {
    body: { conversationId },
  });
  if (error) throw error;
  return data;
}

export async function loadHexagonDimensions(): Promise<string[]> {
  const { data, error } = await sb
    .from("hexagon_dimension_config")
    .select("dimensions")
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  const dims = (data?.dimensions as string[]) || [];
  if (dims.length === 6) return dims;
  return ["广度", "深度", "交集", "规律", "涌现", "升华"];
}

export async function saveHexagonDimensions(dimensions: string[]) {
  const trimmed = dimensions.map((d) => d.trim()).filter(Boolean);
  if (trimmed.length !== 6) throw new Error("必须正好 6 个维度");
  const { data: existing } = await sb
    .from("hexagon_dimension_config")
    .select("id")
    .limit(1)
    .maybeSingle();
  if (existing?.id) {
    const { error } = await sb
      .from("hexagon_dimension_config")
      .update({ dimensions: trimmed })
      .eq("id", existing.id);
    if (error) throw error;
  } else {
    const { error } = await sb
      .from("hexagon_dimension_config")
      .insert({ dimensions: trimmed });
    if (error) throw error;
  }
}
