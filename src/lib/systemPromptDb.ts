import { supabase } from "@/integrations/supabase/client";

export interface SystemPromptTemplate {
  id: string;
  title: string;
  description: string;
  content: string;
  isGlobal: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

const mapTemplate = (row: any): SystemPromptTemplate => ({
  id: row.id,
  title: row.title,
  description: row.description,
  content: row.content,
  isGlobal: row.is_global,
  isActive: row.is_active,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

export async function loadSystemPromptTemplates(query = ""): Promise<SystemPromptTemplate[]> {
  let request = (supabase as any)
    .from("system_prompt_templates")
    .select("*")
    .eq("is_active", true)
    .order("is_global", { ascending: false })
    .order("updated_at", { ascending: false });

  if (query.trim()) {
    const q = query.trim().replace(/%/g, "");
    request = request.or(`title.ilike.%${q}%,description.ilike.%${q}%,content.ilike.%${q}%`);
  }

  const { data, error } = await request;
  if (error) throw error;
  return (data || []).map(mapTemplate);
}

export async function getGlobalSystemPromptTemplate(): Promise<SystemPromptTemplate | null> {
  const { data, error } = await (supabase as any)
    .from("system_prompt_templates")
    .select("*")
    .eq("is_active", true)
    .eq("is_global", true)
    .maybeSingle();

  if (error) throw error;
  return data ? mapTemplate(data) : null;
}

export async function getConversationSystemPrompt(conversationId: string): Promise<string | null> {
  const { data: conversation, error: conversationError } = await (supabase as any)
    .from("conversations")
    .select("system_prompt_template_id")
    .eq("id", conversationId)
    .maybeSingle();

  if (conversationError) throw conversationError;

  const templateId = conversation?.system_prompt_template_id;
  let request = (supabase as any)
    .from("system_prompt_templates")
    .select("content")
    .eq("is_active", true);

  request = templateId ? request.eq("id", templateId) : request.eq("is_global", true);
  const { data, error } = await request.maybeSingle();

  if (error) throw error;
  if (data?.content) return data.content;

  const global = await getGlobalSystemPromptTemplate();
  return global?.content ?? null;
}

export async function createSystemPromptTemplate(input: Pick<SystemPromptTemplate, "title" | "description" | "content">) {
  const { error } = await (supabase as any).from("system_prompt_templates").insert({
    title: input.title,
    description: input.description,
    content: input.content,
  });
  if (error) throw error;
}

export async function updateSystemPromptTemplate(
  id: string,
  input: Pick<SystemPromptTemplate, "title" | "description" | "content">
) {
  const { error } = await (supabase as any)
    .from("system_prompt_templates")
    .update({ title: input.title, description: input.description, content: input.content })
    .eq("id", id);
  if (error) throw error;
}

export async function setGlobalSystemPromptTemplate(id: string) {
  const { error: clearError } = await (supabase as any)
    .from("system_prompt_templates")
    .update({ is_global: false })
    .eq("is_global", true);
  if (clearError) throw clearError;

  const { error } = await (supabase as any)
    .from("system_prompt_templates")
    .update({ is_global: true })
    .eq("id", id);
  if (error) throw error;
}

export async function clearGlobalSystemPromptTemplate() {
  const { error } = await (supabase as any)
    .from("system_prompt_templates")
    .update({ is_global: false })
    .eq("is_global", true);
  if (error) throw error;
}

export async function archiveSystemPromptTemplate(id: string) {
  const { error } = await (supabase as any)
    .from("system_prompt_templates")
    .update({ is_active: false, is_global: false })
    .eq("id", id);
  if (error) throw error;
}