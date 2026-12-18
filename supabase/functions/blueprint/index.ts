import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { AI_MODEL } from "../_shared/model.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const { action, messages, blueprint, taskResults } = await req.json();
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY is not configured");

    let systemPrompt = "";
    let userPrompt = "";

    if (action === "generate_blueprint") {
      systemPrompt = `你是一位战略行动规划师。根据用户提供的对话上下文和意图，生成一份详细的行动蓝图。
      
重要说明：
- 行动蓝图应包含多个逻辑阶段（Phase），每个阶段有明确的目标和主题
- 每个阶段下包含具体的可执行任务（Task）
- 阶段是逻辑分组，不是具体任务；任务才是需要用户执行的具体行动项
- 任务应该有清晰的标题和详细描述，便于用户理解和执行`;
      userPrompt = `基于以下对话上下文和意图，生成行动蓝图。

意图：${messages.intent}

对话上下文：
${messages.context}

请使用以下JSON format返回（不要包含\`\`\`s*\\\`)\`：
{
  "title": "蓝图标题",
  "significance": "意义：为什么要做这件事，它的价值和影响",
  "concepts": "核心概念：涉及的关键概念和理论框架",
  "action_guide": "行动指南：具体的行动步骤和方法论",
  "external_conditions": "外部条件：需要的外部资源、环境、合作等",
  "internal_conditions": "内部条件：需要的内部能力、知识、心态等",
  "result_evaluation": "结果评估：如何衡量成功，评估标准和指标",
  "phases": [
    {
      "title": "阶段标题（如：深度自我审视与理解）",
      "description": "阶段描述：这个阶段的目标和意义",
      "tasks": [
        {"title": "任务标题", "description": "任务描述", "auto_advance": true}
      ]
    }
  ]
}`;
    } else if (action === "review_results") {
      systemPrompt = `你是一位行动结果评审专家。请从两个层面评估行动结果：
1. 第一层：从当前结果本身出发，客观评判完成情况、质量和效果
2. 第二层：提升到更广的维度，重新审视这次行动的意义、学到的经验、对未来的启示`;
      userPrompt = `行动蓝图：
标题：${blueprint.title}
意义：${blueprint.significance}
行动指南：${blueprint.action_guide}
结果评估标准：${blueprint.result_evaluation}

各任务完成情况：
${taskResults}

请使用以下JSON format返回（不要包含\`\`\`s*\\\`)\`：
{
  "summary": "总结概述",
  "review_local": "第一层评估：从结果本身客观评判",
  "review_broad": "第二层评估：从更广维度重新审视"
}`;
    } else {
      throw new Error("Unknown action: " + action);
    }

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: AI_MODEL,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        stream: false,
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(JSON.stringify({ error: "请求过于频繁，请稍后再试" }), {
          status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (response.status === 402) {
        return new Response(JSON.stringify({ error: "额度不足，请充值" }), {
          status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const t = await response.text();
      console.error("AI gateway error:", response.status, t);
      throw new Error("AI gateway error");
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content || "";

    // Try to parse JSON from content
    let parsed;
    try {
      // Strip \`\`\`s*\\\`)\` if present
      const cleaned = content.replace(/```json\s*/g, "").replace(/```\s*/g, "").trim();
      parsed = JSON.parse(cleaned);
    } catch {
      parsed = { raw: content };
    }

    return new Response(JSON.stringify(parsed), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("blueprint error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});