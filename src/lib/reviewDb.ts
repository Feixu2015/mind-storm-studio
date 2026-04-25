import { supabase } from "@/integrations/supabase/client";

export interface Review {
  id: string;
  title: string;
  target_question: string;
  notes: string;
  status: string;
  created_at: string;
  updated_at: string;
}

export interface ReviewSource {
  id: string;
  review_id: string;
  conversation_id: string;
  node_id: string | null;
  excerpt: string;
  created_at: string;
}

export interface ReviewDimension {
  id: string;
  review_id: string;
  title: string;
  description: string;
  preset_key: string | null;
  prompt: string;
  generated_html: string;
  status: string;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface ReviewDimensionPreset {
  id: string;
  preset_key: string;
  title: string;
  description: string;
  prompt_template: string;
  icon: string;
  is_builtin: boolean;
  sort_order: number;
}

const sb = supabase as any;

// ============ Reviews ============
export async function loadReviews(): Promise<Review[]> {
  const { data, error } = await sb
    .from("reviews")
    .select("*")
    .is("deleted_at", null)
    .order("updated_at", { ascending: false });
  if (error) throw error;
  return data || [];
}

export async function loadReview(id: string): Promise<Review> {
  const { data, error } = await sb.from("reviews").select("*").eq("id", id).single();
  if (error) throw error;
  return data;
}

export async function createReview(title = "新审视"): Promise<Review> {
  const { data, error } = await sb
    .from("reviews")
    .insert({ title })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function updateReview(
  id: string,
  patch: Partial<Pick<Review, "title" | "target_question" | "notes" | "status">>
) {
  const { error } = await sb.from("reviews").update(patch).eq("id", id);
  if (error) throw error;
}

export async function deleteReview(id: string) {
  const { error } = await sb
    .from("reviews")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw error;
}

// ============ Sources ============
export async function loadReviewSources(reviewId: string): Promise<ReviewSource[]> {
  const { data, error } = await sb
    .from("review_sources")
    .select("*")
    .eq("review_id", reviewId)
    .order("created_at", { ascending: true });
  if (error) throw error;
  return data || [];
}

export async function addReviewSource(
  reviewId: string,
  conversationId: string,
  nodeId: string | null,
  excerpt = ""
): Promise<ReviewSource> {
  const { data, error } = await sb
    .from("review_sources")
    .insert({
      review_id: reviewId,
      conversation_id: conversationId,
      node_id: nodeId,
      excerpt,
    })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function removeReviewSource(id: string) {
  const { error } = await sb.from("review_sources").delete().eq("id", id);
  if (error) throw error;
}

// ============ Dimensions ============
export async function loadDimensions(reviewId: string): Promise<ReviewDimension[]> {
  const { data, error } = await sb
    .from("review_dimensions")
    .select("*")
    .eq("review_id", reviewId)
    .order("sort_order", { ascending: true });
  if (error) throw error;
  return data || [];
}

export async function createDimension(
  reviewId: string,
  init: Partial<ReviewDimension>
): Promise<ReviewDimension> {
  const { data, error } = await sb
    .from("review_dimensions")
    .insert({
      review_id: reviewId,
      title: init.title || "新维度",
      description: init.description || "",
      preset_key: init.preset_key || null,
      prompt: init.prompt || "",
      sort_order: init.sort_order || 0,
    })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function updateDimension(
  id: string,
  patch: Partial<ReviewDimension>
) {
  const { error } = await sb.from("review_dimensions").update(patch).eq("id", id);
  if (error) throw error;
}

export async function deleteDimension(id: string) {
  const { error } = await sb.from("review_dimensions").delete().eq("id", id);
  if (error) throw error;
}

// ============ Presets ============
export async function loadPresets(): Promise<ReviewDimensionPreset[]> {
  const { data, error } = await sb
    .from("review_dimension_presets")
    .select("*")
    .order("sort_order", { ascending: true });
  if (error) throw error;
  return data || [];
}

// ============ Source content fetch ============
/**
 * 为指定来源拉取对话/节点上下文（messages 拼接）
 */
export async function fetchSourceContext(source: ReviewSource): Promise<string> {
  const { data: convData } = await sb
    .from("conversations")
    .select("title")
    .eq("id", source.conversation_id)
    .maybeSingle();
  const convTitle = convData?.title || "未命名对话";

  let nodeIds: string[] = [];
  if (source.node_id) {
    nodeIds = [source.node_id];
  } else {
    const { data: nodes } = await sb
      .from("conversation_nodes")
      .select("id")
      .eq("conversation_id", source.conversation_id)
      .is("deleted_at", null);
    nodeIds = (nodes || []).map((n: any) => n.id);
  }
  if (nodeIds.length === 0) return `# ${convTitle}\n(无内容)`;

  const { data: msgs } = await sb
    .from("messages")
    .select("role, content, sort_order, node_id")
    .in("node_id", nodeIds)
    .order("sort_order", { ascending: true });

  const parts = (msgs || []).map(
    (m: any) => `**${m.role === "user" ? "用户" : "AI"}**: ${m.content}`
  );
  return `# ${convTitle}\n\n${parts.join("\n\n")}`;
}

// ============ Generate HTML via edge function ============
export async function generateDimensionHtml(
  dimensionId: string,
  prompt: string
): Promise<string> {
  const { data, error } = await supabase.functions.invoke("review-generate", {
    body: { prompt, dimensionId },
  });
  if (error) throw error;
  if (data?.error) throw new Error(data.error);
  return data?.html || "";
}
