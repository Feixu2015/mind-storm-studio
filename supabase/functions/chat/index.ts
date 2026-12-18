import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { AI_MODEL } from "../_shared/model.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const AI_URL = "https://ai.gateway.lovable.dev/v1/chat/completions";
const MAX_TOOL_ROUNDS = 10;

// ---------- Tool: DuckDuckGo Web Search (free, no API key) ----------
const tools = [
  {
    type: "function",
    function: {
      name: "web_search",
      description:
        "通过 DuckDuckGo 实时检索互联网。当需要最新信息、事实核查、新闻、技术文档、产品资料或任何模型未必掌握的内容时调用。返回排名靠前的网页结果（标题、URL、摘要）。",
      parameters: {
        type: "object",
        properties: {
          query: { type: "string", description: "搜索查询，使用自然语言或关键词" },
          max_results: {
            type: "number",
            description: "返回结果数量，默认 5，最多 10",
          },
        },
        required: ["query"],
      },
    },
  },
];

async function duckduckgoSearch(query: string, maxResults = 5): Promise<string> {
  const max = Math.min(Math.max(1, maxResults | 0), 10);
  try {
    // 1) 先尝试 Instant Answer API（结构化）
    const iaResp = await fetch(
      `https://api.duckduckgo.com/?q=${encodeURIComponent(query)}&format=json&no_html=1&no_redirect=1&t=lovable`,
    );
    let instant = "";
    if (iaResp.ok) {
      const j = await iaResp.json();
      if (j.AbstractText) instant = `【概要】${j.AbstractText}（来源：${j.AbstractURL || j.AbstractSource}）\n\n`;
      else if (j.Answer) instant = `【直接回答】${j.Answer}\n\n`;
    }

    // 2) 抓取 HTML 结果页（lite 版，最稳定）
    const htmlResp = await fetch(
      `https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`,
      {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36",
        },
      },
    );

    if (!htmlResp.ok) {
      return instant || `搜索失败：HTTP ${htmlResp.status}`;
    }
    const html = await htmlResp.text();

    // 解析结果：result__a 标题/链接，result__snippet 摘要
    const results: { title: string; url: string; snippet: string }[] = [];
    const blockRe = /<a[^>]*class="result__a"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>[\s\S]*?<a[^>]*class="result__snippet"[^>]*>([\s\S]*?)<\/a>/g;
    let m: RegExpExecArray | null;
    while ((m = blockRe.exec(html)) && results.length < max) {
      const stripTags = (s: string) =>
        s.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/\s+/g, " ").trim();
      let url = m[1];
      // DDG 重定向解码 /l/?uddg=...
      const uddg = url.match(/[?&]uddg=([^&]+)/);
      if (uddg) url = decodeURIComponent(uddg[1]);
      results.push({
        title: stripTags(m[2]),
        url,
        snippet: stripTags(m[3]),
      });
    }

    if (results.length === 0) {
      return instant || `未找到 "${query}" 的搜索结果。`;
    }

    const formatted = results
      .map((r, i) => `${i + 1}. ${r.title}\n   URL: ${r.url}\n   摘要: ${r.snippet}`)
      .join("\n\n");
    return instant + formatted;
  } catch (e) {
    console.error("duckduckgoSearch error:", e);
    return `搜索出错：${e instanceof Error ? e.message : String(e)}`;
  }
}

async function executeTool(name: string, args: any): Promise<string> {
  if (name === "web_search") {
    return await duckduckgoSearch(String(args?.query ?? ""), Number(args?.max_results ?? 5));
  }
  return `未知工具：${name}`;
}

// ---------- SSE helpers ----------
function sseEncoder() {
  const encoder = new TextEncoder();
  return (obj: any) => encoder.encode(`data: ${JSON.stringify(obj)}\n\n`);
}

function deltaEvent(text: string) {
  return {
    choices: [{ delta: { content: text }, index: 0, finish_reason: null }],
  };
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const { messages: inputMessages } = await req.json();
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY is not configured");

    // 注入 Agent system 提示（追加在用户已有 system 之后）
    const agentSystem = {
      role: "system",
      content:
        [
          "你是一个具备工具能力的智能助手（Agent 模式）。",
          "【工具使用原则】",
          "1. 默认优先使用你自身的知识直接回答，不要上来就调用工具。",
          "2. 仅当满足以下任一条件时才调用 web_search：",
          "   - 用户明确要求搜索 / 查最新 / 查资料；",
          "   - 涉及实时信息（新闻、价格、版本号、赛事、天气、政策变动等）；",
          "   - 涉及你知识截止日期之后或不确定的具体事实、数据、文档；",
          "   - 需要可引用的信源支撑结论。",
          "3. 闲聊、概念解释、推理、代码编写、基于上下文的分析等 —— 直接回答，禁止滥用搜索。",
          `4. 单次对话最多可进行 ${MAX_TOOL_ROUNDS} 轮工具调用，请按需精炼使用，避免重复检索。`,
          "【最终回复要求】",
          "工具调用全部完成后，你必须结合：用户原始问题 + 已有上下文（含历史对话） + 所有工具返回结果，进行综合推理，给出结构化、有依据的最终回答。引用来源时标注链接。不要只是罗列搜索结果，要做信息整合与判断。",
        ].join("\n"),
    };
    const messages: any[] = [agentSystem, ...inputMessages];

    const stream = new ReadableStream({
      async start(controller) {
        const enc = sseEncoder();
        const send = (o: any) => controller.enqueue(enc(o));
        const sendText = (t: string) => send(deltaEvent(t));

        try {
          for (let round = 0; round <= MAX_TOOL_ROUNDS; round++) {
            const isLastRound = round === MAX_TOOL_ROUNDS;
            const body: any = {
              model: AI_MODEL,
              messages,
              stream: true,
            };
            if (!isLastRound) {
              body.tools = tools;
              body.tool_choice = "auto";
            }

            const resp = await fetch(AI_URL, {
              method: "POST",
              headers: {
                Authorization: `Bearer ${LOVABLE_API_KEY}`,
                "Content-Type": "application/json",
              },
              body: JSON.stringify(body),
            });

            if (!resp.ok) {
              const errText = await resp.text();
              console.error("AI gateway error:", resp.status, errText);
              if (resp.status === 429) {
                sendText("\n\n[错误] 请求过于频繁，请稍后再试。");
              } else if (resp.status === 402) {
                sendText("\n\n[错误] AI 额度不足，请充值后再试。");
              } else {
                sendText(`\n\n[错误] AI 服务暂时不可用 (${resp.status})。`);
              }
              break;
            }
            if (!resp.body) break;

            // 解析 SSE，分离 content / tool_calls
            const reader = resp.body.getReader();
            const decoder = new TextDecoder();
            let buf = "";
            let assistantContent = "";
            // 聚合 tool_calls（按 index）
            const toolCallsMap: Record<number, { id?: string; name?: string; args: string }> = {};
            let finishReason: string | null = null;

            let done = false;
            while (!done) {
              const { value, done: rdone } = await reader.read();
              if (rdone) break;
              buf += decoder.decode(value, { stream: true });
              let nl: number;
              while ((nl = buf.indexOf("\n")) !== -1) {
                let line = buf.slice(0, nl);
                buf = buf.slice(nl + 1);
                if (line.endsWith("\r")) line = line.slice(0, -1);
                if (!line.startsWith("data: ")) continue;
                const json = line.slice(6).trim();
                if (json === "[DONE]") { done = true; break; }
                try {
                  const parsed = JSON.parse(json);
                  const choice = parsed.choices?.[0];
                  if (!choice) continue;
                  const delta = choice.delta || {};
                  if (delta.content) {
                    assistantContent += delta.content;
                    // 仅当本轮不会再产生 tool_calls 时透传给前端
                    // 但我们无法预知；为避免幻读，先缓存，等本轮结束再决定是否输出
                  }
                  if (delta.tool_calls) {
                    for (const tc of delta.tool_calls) {
                      const idx = tc.index ?? 0;
                      if (!toolCallsMap[idx]) toolCallsMap[idx] = { args: "" };
                      if (tc.id) toolCallsMap[idx].id = tc.id;
                      if (tc.function?.name) toolCallsMap[idx].name = tc.function.name;
                      if (tc.function?.arguments) toolCallsMap[idx].args += tc.function.arguments;
                    }
                  }
                  if (choice.finish_reason) finishReason = choice.finish_reason;
                } catch {
                  buf = line + "\n" + buf;
                  break;
                }
              }
            }

            const toolCalls = Object.entries(toolCallsMap)
              .sort((a, b) => Number(a[0]) - Number(b[0]))
              .map(([, v]) => v)
              .filter((v) => v.name);

            if (toolCalls.length > 0 && !isLastRound) {
              // 工具调用轮：把 assistant 工具调用追加进上下文，执行工具，再下一轮
              const toolMsg: any = {
                role: "assistant",
                content: assistantContent || "",
                tool_calls: toolCalls.map((t, i) => ({
                  id: t.id || `call_${round}_${i}`,
                  type: "function",
                  function: { name: t.name, arguments: t.args || "{}" },
                })),
              };
              messages.push(toolMsg);

              // 给前端一个轻量的"思考中"提示（仅首轮提示一次工具开始）
              for (const t of toolCalls) {
                let argsParsed: any = {};
                try { argsParsed = JSON.parse(t.args || "{}"); } catch {}
                const hint = t.name === "web_search"
                  ? `🔍 正在搜索：${argsParsed.query ?? ""}\n\n`
                  : `🛠️ 调用工具：${t.name}\n\n`;
                sendText(hint);

                const result = await executeTool(t.name!, argsParsed);
                messages.push({
                  role: "tool",
                  tool_call_id: toolMsg.tool_calls.find((x: any) => x.function.name === t.name)?.id || `call_${round}`,
                  content: result,
                });
              }
              // 继续下一轮
              continue;
            }

            // 最终回答轮：把缓存的 assistantContent 一次性发给前端
            if (assistantContent) sendText(assistantContent);
            break;
          }

          // 标准结束
          controller.enqueue(new TextEncoder().encode("data: [DONE]\n\n"));
        } catch (e) {
          console.error("agent loop error:", e);
          const enc2 = sseEncoder();
          controller.enqueue(enc2(deltaEvent(`\n\n[错误] ${e instanceof Error ? e.message : "Unknown"}`)));
          controller.enqueue(new TextEncoder().encode("data: [DONE]\n\n"));
        } finally {
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: { ...corsHeaders, "Content-Type": "text/event-stream" },
    });
  } catch (e) {
    console.error("chat error:", e);
    return new Response(
      JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
