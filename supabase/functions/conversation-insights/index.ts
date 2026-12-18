import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import { AI_MODEL } from "../_shared/model.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const { conversationId } = await req.json();
    if (!conversationId) {
      return new Response(JSON.stringify({ error: "conversationId required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY not set");
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    // mark running
    await supabase
      .from("conversation_insights")
      .upsert(
        { conversation_id: conversationId, status: "running", error: "" },
        { onConflict: "conversation_id" }
      );

    // ---- gather current conversation context ----
    const { data: conv } = await supabase
      .from("conversations")
      .select("id, title, created_at")
      .eq("id", conversationId)
      .maybeSingle();
    if (!conv) throw new Error("conversation not found");

    const { data: nodes } = await supabase
      .from("conversation_nodes")
      .select("id")
      .eq("conversation_id", conversationId)
      .is("deleted_at", null);
    const nodeIds = (nodes || []).map((n: any) => n.id);

    let convContent = conv.title;
    if (nodeIds.length > 0) {
      const { data: msgs } = await supabase
        .from("messages")
        .select("role, content")
        .in("node_id", nodeIds)
        .order("sort_order", { ascending: true })
        .limit(20);
      convContent +=
        "\n\n" +
        (msgs || [])
          .map((m: any) => `${m.role === "user" ? "用户" : "AI"}: ${m.content}`)
          .join("\n");
    }
    convContent = convContent.slice(0, 6000);

    // ---- candidate prefilter via knowledge_topics ----
    const { data: myTopicLinks } = await supabase
      .from("conversation_topics")
      .select("topic_id")
      .eq("conversation_id", conversationId);
    const myTopicIds = (myTopicLinks || []).map((t: any) => t.topic_id);

    let candidateIds: string[] = [];
    if (myTopicIds.length > 0) {
      const { data: sib } = await supabase
        .from("conversation_topics")
        .select("conversation_id")
        .in("topic_id", myTopicIds)
        .neq("conversation_id", conversationId)
        .limit(200);
      candidateIds = [...new Set((sib || []).map((s: any) => s.conversation_id))];
    }
    if (candidateIds.length < 5) {
      const { data: recent } = await supabase
        .from("conversations")
        .select("id")
        .neq("id", conversationId)
        .is("deleted_at", null)
        .order("updated_at", { ascending: false })
        .limit(15);
      candidateIds = [
        ...new Set([...candidateIds, ...(recent || []).map((r: any) => r.id)]),
      ];
    }
    candidateIds = candidateIds.slice(0, 25);

    let candidates: { id: string; title: string }[] = [];
    if (candidateIds.length > 0) {
      const { data: cands } = await supabase
        .from("conversations")
        .select("id, title")
        .in("id", candidateIds);
      candidates = cands || [];
    }

    // ---- load hex dimensions ----
    const { data: hexCfg } = await supabase
      .from("hexagon_dimension_config")
      .select("dimensions")
      .limit(1)
      .maybeSingle();
    const dimensions: string[] =
      (hexCfg?.dimensions as string[]) || ["广度", "深度", "交集", "规律", "涌现", "升华"];

    // ---- AI call: single structured JSON output ----
    const sys = `你是一个对话洞察分析师。基于"当前对话"和"候选历史对话标题列表"，输出严格 JSON，结构：
{
  "summary": "对当前对话意图、核心议题与关键信息的中文归纳（120字内）",
  "related": [{"id":"候选id","title":"候选标题","similarity":0-1,"reason":"相关原因(20字内)"}],  // 最多5条，按similarity降序
  "recommendation": {
    "action": "use" | "fork" | "create_new",
    "target_id": "若 use/fork 则填候选id，否则空字符串",
    "reasoning": "推荐理由（30字内）"
  },
  "hexagon": [{"name":"维度名","score":0-10,"reason":"该评分的简短依据(15字内)"}]  // 严格按给定6个维度顺序，name必须与维度完全一致
}
只输出 JSON，不要任何额外文字与 markdown 围栏。`;

    const userPrompt = `# 六个评估维度（严格按顺序）
${dimensions.map((d, i) => `${i + 1}. ${d}`).join("\n")}

# 当前对话
${convContent}

# 候选历史对话
${candidates.length ? candidates.map((c) => `- [${c.id}] ${c.title}`).join("\n") : "（无）"}`;

    const aiResp = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: AI_MODEL,
        messages: [
          { role: "system", content: sys },
          { role: "user", content: userPrompt },
        ],
        response_format: { type: "json_object" },
      }),
    });

    if (!aiResp.ok) {
      const t = await aiResp.text();
      throw new Error(`AI ${aiResp.status}: ${t}`);
    }
    const aiData = await aiResp.json();
    const raw = aiData.choices?.[0]?.message?.content || "{}";
    let parsed: any = {};
    try {
      parsed = JSON.parse(raw.replace(/```json?\s*/g, "").replace(/```/g, "").trim());
    } catch {
      parsed = {};
    }

    const summary = String(parsed.summary || "");
    const related = Array.isArray(parsed.related) ? parsed.related.slice(0, 5) : [];
    const recommendation = parsed.recommendation || {
      action: "create_new",
      target_id: "",
      reasoning: "",
    };
    // ensure hexagon aligns with current dimensions
    const hexagonIn = Array.isArray(parsed.hexagon) ? parsed.hexagon : [];
    const hexagon = dimensions.map((d, i) => {
      const found = hexagonIn.find((h: any) => h?.name === d) || hexagonIn[i] || {};
      return {
        name: d,
        score: Math.max(0, Math.min(10, Number(found.score) || 0)),
        reason: String(found.reason || ""),
      };
    });

    await supabase
      .from("conversation_insights")
      .upsert(
        {
          conversation_id: conversationId,
          status: "ready",
          error: "",
          summary,
          related,
          recommendation,
          hexagon,
        },
        { onConflict: "conversation_id" }
      );

    return new Response(
      JSON.stringify({ ok: true, summary, related, recommendation, hexagon }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (e) {
    console.error("conversation-insights error:", e);
    try {
      const body = await req.clone().json().catch(() => ({}));
      if (body?.conversationId) {
        const supabase = createClient(
          Deno.env.get("SUPABASE_URL")!,
          Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
        );
        await supabase
          .from("conversation_insights")
          .upsert(
            {
              conversation_id: body.conversationId,
              status: "error",
              error: e instanceof Error ? e.message : String(e),
            },
            { onConflict: "conversation_id" }
          );
      }
    } catch {}
    return new Response(
      JSON.stringify({ error: e instanceof Error ? e.message : "Unknown" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
