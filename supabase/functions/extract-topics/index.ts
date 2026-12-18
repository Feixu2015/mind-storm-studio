import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import { AI_MODEL } from "../_shared/model.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

// 简单的 Token 估算函数 (1 token ≈ 4 chars for English, slightly different for Chinese but good enough for debug)
const estimateTokenUsage = (text: string) => Math.ceil(text.length / 4);

serve(async (req) => {
  if (req.method === "OPTIONS")
    return new Response(null, { headers: corsHeaders });

  try {
    const body = await req.json();
    
    // === TEMP DEBUG LOGS - REMOVE LATER ===
    console.log('[DEBUG] 🚀 extract-topics 函数被调用 (VERSION 2.0 - COMPRESS FIX)');
    console.log('[DEBUG] 完整请求体:', JSON.stringify(body, null, 2));
    // =====================================
    
    // 直接检查 type 字段
    if (body.type === 'summarize_context' && body.content) {
      // === TEMP DEBUG LOGS - REMOVE LATER ===
      console.log('[DEBUG] ✅ 检测到压缩请求，开始处理 (VERSION 2.0)');
      // =======================================
      
      const content = body.content;
      const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
      if (!LOVABLE_API_KEY) {
        // === TEMP DEBUG LOGS - REMOVE LATER ===
        console.error('[DEBUG] ❌ LOVABLE_API_KEY 未配置');
        // =====================================
        throw new Error("LOVABLE_API_KEY not set");
      }

      const prompt = `
你是一个对话摘要专家。请将以下对话压缩为简洁的上下文摘要，保留所有关键信息和决策点，但大幅减少token使用。

压缩要求：
1. 保持原始对话的核心意图和关键决策
2. 移除重复和冗余内容  
3. 保留专业术语和重要数据
4. 输出应为连贯的段落，不超过原始内容的20%
5. 用中文输出

对话内容：
${content}
`;

      const response = await fetch(
        "https://ai.gateway.lovable.dev/v1/chat/completions",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${LOVABLE_API_KEY}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model: AI_MODEL,
            messages: [
              { role: "user", content: prompt },
            ],
          }),
        }
      );

      if (!response.ok) {
        // === TEMP DEBUG LOGS - REMOVE LATER ===
        console.error('[DEBUG] ❌ AI服务调用失败:', response.status);
        // =====================================
        
        return new Response(JSON.stringify({ error: "Compression failed" }), {
          status: response.status,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const aiResult = await response.json();
      const compressedContent = aiResult.choices?.[0]?.message?.content || "";

      // === TEMP DEBUG LOGS - REMOVE LATER ===
      console.log('[DEBUG] ✅ 压缩完成，返回结果');
      // =====================================

      return new Response(JSON.stringify({ result: compressedContent }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    
    // 如果不是压缩请求，继续执行原有逻辑
    const { conversationId, messages } = body;
    
    // === TEMP DEBUG LOGS - REMOVE LATER ===
    console.log('[DEBUG] 📌 执行默认话题提取逻辑 (VERSION 2.0)');
    // =====================================
    
    if (!conversationId || !messages?.length) {
      return new Response(JSON.stringify({ topics: [] }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY not set");

    // Extract topics using AI
    const recentMessages = messages.slice(-10);
    const chatContent = recentMessages
      .map((m: { role: string; content: string }) => `${m.role}: ${m.content}`)
      .join("\n");

    const response = await fetch(
      "https://ai.gateway.lovable.dev/v1/chat/completions",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${LOVABLE_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: AI_MODEL,
          messages: [
            {
              role: "system",
              content: `你是一个知识分类专家。分析以下对话内容，提取3-5个核心知识主题关键词。
规则：
- 每个关键词2-4个中文字或一个英文术语
- 返回JSON数组格式：["关键词1", "关键词2", ...]
- 只返回JSON，不要其他文字
- 关键词要有概括性，如"机器学习"而不是"如何训练模型"
- 避免过于宽泛的词如"技术""问题"`,
            },
            { role: "user", content: chatContent },
          ],
        }),
      }
    );

    if (!response.ok) {
      return new Response(JSON.stringify({ topics: [] }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const aiResult = await response.json();
    const rawContent = aiResult.choices?.[0]?.message?.content || "[]";
    
    // Parse keywords from AI response
    let keywords: string[] = [];
    try {
      const cleaned = rawContent.replace(/```json?\n?/g, "").replace(/```/g, "").trim();
      keywords = JSON.parse(cleaned);
      if (!Array.isArray(keywords)) keywords = [];
      keywords = keywords.filter((k: unknown) => typeof k === "string" && k.length > 0).slice(0, 5);
    } catch {
      return new Response(JSON.stringify({ topics: [] }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (keywords.length === 0) {
      return new Response(JSON.stringify({ topics: [] }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Upsert topics into DB
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const topicColors = [
      "#00b8d4", "#ff6b6b", "#ffd93d", "#6bcb77", "#4d96ff",
      "#9b59b6", "#e67e22", "#1abc9c", "#e74c3c", "#3498db",
    ];

    const topicIds: string[] = [];

    for (const label of keywords) {
      // Try to find existing
      const { data: existing } = await supabase
        .from("knowledge_topics")
        .select("id, weight")
        .eq("label", label)
        .maybeSingle();

      if (existing) {
        // Increment weight
        await supabase
          .from("knowledge_topics")
          .update({ weight: existing.weight + 1 })
          .eq("id", existing.id);
        topicIds.push(existing.id);
      } else {
        // Create new
        const color = topicColors[Math.floor(Math.random() * topicColors.length)];
        const { data: newTopic } = await supabase
          .from("knowledge_topics")
          .insert({ label, color, weight: 1 })
          .select("id")
          .single();
        if (newTopic) topicIds.push(newTopic.id);
      }
    }

    // Link conversation to topics (upsert)
    for (const topicId of topicIds) {
      await supabase
        .from("conversation_topics")
        .upsert(
          { conversation_id: conversationId, topic_id: topicId },
          { onConflict: "conversation_id,topic_id" }
        );
    }

    return new Response(JSON.stringify({ topics: keywords }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("extract-topics error:", e);
    return new Response(
      JSON.stringify({ error: e instanceof Error ? e.message : "Unknown" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});