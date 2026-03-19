import { supabase } from "@/integrations/supabase/client";

export interface Blueprint {
  id: string;
  title: string;
  intent: string;
  significance: string;
  concepts: string;
  action_guide: string;
  external_conditions: string;
  internal_conditions: string;
  result_evaluation: string;
  status: "draft" | "confirmed" | "in_progress" | "completed" | "reviewed";
  ai_summary: string;
  ai_review_local: string;
  ai_review_broad: string;
  created_at: string;
  updated_at: string;
}

export interface BlueprintTask {
  id: string;
  blueprint_id: string;
  title: string;
  description: string;
  sort_order: number;
  status: "pending" | "in_progress" | "completed" | "skipped";
  output: string;
  auto_advance: boolean;
  depends_on: string | null;
  phase?: string; // 设为可选字段，以兼容还没有phase字段的数据库
  created_at: string;
  completed_at: string | null;
}

export interface BlueprintSource {
  id: string;
  blueprint_id: string;
  conversation_id: string;
  node_id: string | null;
  created_at: string;
}

const BLUEPRINT_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/blueprint`;

export async function loadBlueprints(): Promise<Blueprint[]> {
  const { data, error } = await supabase
    .from("blueprints")
    .select("*")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data || []) as Blueprint[];
}

export async function loadBlueprint(id: string): Promise<Blueprint | null> {
  const { data, error } = await supabase
    .from("blueprints")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  return data as Blueprint | null;
}

export async function loadBlueprintTasks(blueprintId: string): Promise<BlueprintTask[]> {
  const { data, error } = await supabase
    .from("blueprint_tasks")
    .select("*")
    .eq("blueprint_id", blueprintId)
    .order("sort_order", { ascending: true });
  if (error) throw error;
  return (data || []) as BlueprintTask[];
}

export async function loadBlueprintSources(blueprintId: string): Promise<BlueprintSource[]> {
  const { data, error } = await supabase
    .from("blueprint_sources")
    .select("*")
    .eq("blueprint_id", blueprintId);
  if (error) throw error;
  return (data || []) as BlueprintSource[];
}

export async function createBlueprint(
  intent: string,
  sourceConversations: { conversationId: string; nodeId?: string }[]
): Promise<string> {
  // Gather context from source conversations
  const contextParts: string[] = [];
  for (const src of sourceConversations) {
    const nodeFilter = src.nodeId || undefined;
    let query = supabase
      .from("messages")
      .select("role, content, sort_order")
      .order("sort_order", { ascending: true })
      .limit(50);
    
    if (nodeFilter) {
      query = query.eq("node_id", nodeFilter);
    } else {
      // Get all nodes for this conversation
      const { data: nodes } = await supabase
        .from("conversation_nodes")
        .select("id")
        .eq("conversation_id", src.conversationId)
        .is("deleted_at", null);
      if (nodes && nodes.length > 0) {
        query = query.in("node_id", nodes.map(n => n.id));
      }
    }
    
    const { data: msgs } = await query;
    if (msgs && msgs.length > 0) {
      const convMsgs = msgs.map(m => `${m.role}: ${m.content}`).join("\n");
      contextParts.push(convMsgs);
    }
  }

  const context = contextParts.join("\n---\n");

  // Call AI to generate blueprint
  const resp = await fetch(BLUEPRINT_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
    },
    body: JSON.stringify({
      action: "generate_blueprint",
      messages: { intent, context },
    }),
  });

  if (!resp.ok) {
    const errData = await resp.json().catch(() => ({}));
    throw new Error(errData.error || `HTTP ${resp.status}`);
  }

  const result = await resp.json();

  // Save blueprint
  const { data: bp, error: bpErr } = await supabase
    .from("blueprints")
    .insert({
      title: result.title || "新蓝图",
      intent,
      significance: result.significance || "",
      concepts: result.concepts || "",
      action_guide: result.action_guide || "",
      external_conditions: result.external_conditions || "",
      internal_conditions: result.internal_conditions || "",
      result_evaluation: result.result_evaluation || "",
      status: "draft",
    })
    .select("id")
    .single();
  if (bpErr) throw bpErr;

  const blueprintId = bp.id;

  // Save sources
  const sources = sourceConversations.map(src => ({
    blueprint_id: blueprintId,
    conversation_id: src.conversationId,
    node_id: src.nodeId || null,
  }));
  await supabase.from("blueprint_sources").insert(sources);

  // Save tasks
  let tasksToSave: any[] = [];
  
  // 处理新的 phases 结构（优先）
  if (result.phases && Array.isArray(result.phases)) {
    let sortOrder = 0;
    for (const phase of result.phases) {
      if (phase.tasks && Array.isArray(phase.tasks)) {
        for (const task of phase.tasks) {
          tasksToSave.push({
            blueprint_id: blueprintId,
            title: task.title || `任务 ${sortOrder + 1}`,
            description: task.description || "",
            sort_order: sortOrder,
            auto_advance: task.auto_advance !== false,
            phase: phase.title || "默认阶段",
          });
          sortOrder++;
        }
      }
    }
  } 
  // 兼容旧的 tasks 结构
  else if (result.tasks && Array.isArray(result.tasks) && result.tasks.length > 0) {
    tasksToSave = result.tasks.map((t: any, i: number) => ({
      blueprint_id: blueprintId,
      title: t.title || `任务 ${i + 1}`,
      description: t.description || "",
      sort_order: i,
      auto_advance: t.auto_advance !== false,
      phase: t.phase || "默认阶段",
    }));
  } 
  // 如果都没有，创建默认任务
  else {
    // 如果AI没有生成任务，创建一个默认任务
    tasksToSave = [{
      blueprint_id: blueprintId,
      title: "执行主要行动",
      description: "根据蓝图意图执行相应的行动步骤",
      sort_order: 0,
      auto_advance: true,
      phase: "执行阶段",
    }];
  }
  
  await supabase.from("blueprint_tasks").insert(tasksToSave);

  return blueprintId;
}

export async function confirmBlueprint(id: string) {
  await supabase.from("blueprints").update({ status: "confirmed", updated_at: new Date().toISOString() }).eq("id", id);
  
  // Auto-start first task if exists
  const { data: tasks } = await supabase
    .from("blueprint_tasks")
    .select("id")
    .eq("blueprint_id", id)
    .eq("status", "pending")
    .order("sort_order")
    .limit(1);
    
  if (tasks && tasks.length > 0) {
    await supabase.from("blueprint_tasks").update({ status: "in_progress" }).eq("id", tasks[0].id);
    await supabase.from("blueprints").update({ status: "in_progress" }).eq("id", id);
  }
  // 如果没有任务，保持状态为 confirmed，前端会显示空的任务列表
}

export async function completeTask(taskId: string, output: string, blueprintId: string) {
  await supabase
    .from("blueprint_tasks")
    .update({ status: "completed", output, completed_at: new Date().toISOString() })
    .eq("id", taskId);

  // Reload tasks and auto-advance
  const tasks = await loadBlueprintTasks(blueprintId);
  
  // Find next pending task whose dependencies are all met
  for (const t of tasks) {
    if (t.status !== "pending") continue;
    if (t.depends_on) {
      const dep = tasks.find(d => d.id === t.depends_on);
      if (!dep || dep.status !== "completed") continue;
    }
    await supabase.from("blueprint_tasks").update({ status: "in_progress" }).eq("id", t.id);
    break;
  }

  // Check if all tasks done
  const allDone = tasks.every(t => t.id === taskId || t.status === "completed" || t.status === "skipped");
  if (allDone) {
    await supabase.from("blueprints").update({ status: "completed", updated_at: new Date().toISOString() }).eq("id", blueprintId);
  }
}

// Check if a task can be completed (all dependencies met)
export function canCompleteTask(task: BlueprintTask, allTasks: BlueprintTask[]): boolean {
  if (task.status === "completed" || task.status === "skipped") return false;
  if (!task.depends_on) return true;
  const dep = allTasks.find(t => t.id === task.depends_on);
  return dep?.status === "completed" || false;
}

// Reopen blueprint for another round of action after review
export async function reopenBlueprint(blueprintId: string) {
  // Reset all tasks to pending
  await supabase
    .from("blueprint_tasks")
    .update({ status: "pending", output: "", completed_at: null })
    .eq("blueprint_id", blueprintId);
  
  // Reset blueprint to in_progress and clear reviews
  await supabase.from("blueprints").update({
    status: "in_progress",
    ai_summary: "",
    ai_review_local: "",
    ai_review_broad: "",
    updated_at: new Date().toISOString(),
  }).eq("id", blueprintId);

  // Auto-start first task
  const { data: tasks } = await supabase
    .from("blueprint_tasks")
    .select("id")
    .eq("blueprint_id", blueprintId)
    .order("sort_order")
    .limit(1);
  if (tasks && tasks.length > 0) {
    await supabase.from("blueprint_tasks").update({ status: "in_progress" }).eq("id", tasks[0].id);
  }
}

export async function reviewBlueprint(blueprintId: string): Promise<void> {
  const bp = await loadBlueprint(blueprintId);
  if (!bp) throw new Error("Blueprint not found");

  const tasks = await loadBlueprintTasks(blueprintId);
  const taskResults = tasks
    .map(t => `任务: ${t.title}\n状态: ${t.status}\n输出: ${t.output || "无"}`)
    .join("\n\n");

  const resp = await fetch(BLUEPRINT_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
    },
    body: JSON.stringify({
      action: "review_results",
      blueprint: bp,
      taskResults,
    }),
  });

  if (!resp.ok) {
    const errData = await resp.json().catch(() => ({}));
    throw new Error(errData.error || `HTTP ${resp.status}`);
  }

  const result = await resp.json();

  await supabase.from("blueprints").update({
    status: "reviewed",
    ai_summary: result.summary || "",
    ai_review_local: result.review_local || "",
    ai_review_broad: result.review_broad || "",
    updated_at: new Date().toISOString(),
  }).eq("id", blueprintId);
}

export async function deleteBlueprint(id: string) {
  await supabase.from("blueprints").delete().eq("id", id);
}

// Regenerate a blueprint with the same intent and sources
export async function regenerateBlueprint(blueprintId: string): Promise<string> {
  // Load the original blueprint to get intent and sources
  const originalBlueprint = await loadBlueprint(blueprintId);
  if (!originalBlueprint) {
    throw new Error("Original blueprint not found");
  }

  const sources = await loadBlueprintSources(blueprintId);
  const sourceConversations = sources.map(src => ({
    conversationId: src.conversation_id,
    nodeId: src.node_id || undefined,
  }));

  // Create new blueprint with same intent and sources
  const newBlueprintId = await createBlueprint(originalBlueprint.intent, sourceConversations);
  
  return newBlueprintId;
}

export async function linkBlueprintConversation(blueprintId: string, conversationId: string) {
  await supabase.from("blueprint_conversations").insert({
    blueprint_id: blueprintId,
    conversation_id: conversationId,
  });
}
