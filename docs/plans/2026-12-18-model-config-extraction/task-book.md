# 任务书：模型配置抽取与替换为 google/gemini-4-hydrogen

- 日期：2026-12-18
- 工程：`/Volumes/Lexar1T/AI/mind-storm-studio`（Mind Storm Studio，React + Supabase Edge Functions）
- 目标：把所有「指定调用哪个 AI 模型」的地方收敛到唯一配置来源，并将默认模型替换为 `google/gemini-4-hydrogen`。

## 1. 现状盘点（证据）

模型字面量 `google/gemini-3.8-flash` 硬编码在 6 个 Edge Function、共 7 处：

| # | 文件 | 行 | 形态 |
|---|------|----|------|
| 1 | `supabase/functions/chat/index.ts` | 10 / 156 | 常量 `MODEL` + 请求体 |
| 2 | `supabase/functions/compress-context/index.ts` | 55 | 请求体内联字面量 |
| 3 | `supabase/functions/review-generate/index.ts` | 41 | 请求体内联字面量 |
| 4 | `supabase/functions/extract-topics/index.ts` | 63 | 请求体内联字面量 |
| 5 | `supabase/functions/extract-topics/index.ts` | 125 | 请求体内联字面量 |
| 6 | `supabase/functions/blueprint/index.ts` | 83 | 请求体内联字面量 |
| 7 | `supabase/functions/conversation-insights/index.ts` | 148 | 请求体内联字面量 |

关联引用（非调用点，但含模型断言）：

- `README.md:98` 文档声明统一使用 `google/gemini-3.8-flash`。
- `src/components/chat/ChatPanel.tsx:96` 注释断言上下文窗口为 1M tokens（声称来自 Gemini 3.5 Flash）。

所有函数均通过 `LOVABLE_API_KEY` + `https://ai.gateway.lovable.dev/v1/chat/completions` 调用，模型名是请求体里的唯一可变项。

## 2. 第一性原理分析

- 本质问题：模型标识属于「环境相关配置」，却被复制到 7 个调用点。复制导致两处代价：切换模型需改 7 处（易漏），且无法按环境灰度。
- 联系：6 个函数是独立部署单元，共享代码必须放在它们都能引用、且会被打包的位置 —— Supabase Edge Functions 的 `_shared/` 约定目录。
- 区别：前端不直接调用模型（只消费 token 预算展示），因此配置只需落在 Edge 侧；前端仅存在一处「由模型推导的常量」需剥离模型命名。
- 不做的事（最小改动边界）：不重构 AI_URL / API Key 读取方式，不改任何提示词与调用参数，不动 token 预算数值。

## 3. 设计决策

新增 `supabase/functions/_shared/model.ts` 作为唯一模型来源：

- `DEFAULT_AI_MODEL = "google/gemini-4-hydrogen"`（默认值即目标模型）。
- `resolveAiModel(env)`：纯函数，读取环境变量 `AI_MODEL`，空白则回退默认值 —— 满足「配置化」，可经 `supabase secrets set AI_MODEL=...` 按环境覆盖，无需改代码。
- `AI_MODEL`：Edge 运行时解析结果；非 Deno 环境（单元测试）安全回退默认值。

理由：既消除重复，又保留运维可覆盖能力；纯函数形态让配置逻辑可被 Vitest 直接测试。

## 4. DAG

```mermaid
graph TD
    A[新增 _shared/model.ts 唯一模型配置] --> B[chat 改用 AI_MODEL]
    A --> C[compress-context 改用 AI_MODEL]
    A --> D[review-generate 改用 AI_MODEL]
    A --> E[extract-topics 两处改用 AI_MODEL]
    A --> F[blueprint 改用 AI_MODEL]
    A --> G[conversation-insights 改用 AI_MODEL]
    B & C & D & E & F & G --> H[同步 README 与前端注释]
    H --> I[单元测试 + 静态无残留校验]
    I --> J[npm run build / lint / test]
    J --> K[Business View Check]
    K --> L[release-note + 钉钉通知]
```

## 5. 验收标准

1. 全仓库（排除 node_modules/锁文件）不再出现 `gemini-3.8-flash` 字面量。
2. 6 个函数全部从 `_shared/model.ts` 导入，请求体不再内联模型字符串。
3. 新增单元测试覆盖：默认解析、环境变量覆盖、空白回退。
4. `npm run build`、`npm run lint`、`npm run test` 全绿。
5. README 与前端注释不再出现已废弃模型名或错误模型断言。

## 6. 风险与对策

- 风险：新模型上下文窗口未知，前端 1M token 预算可能失真。对策：本次不改数值，仅在 BVC 记录为待人工确认项（见 Issue）。
- 风险：`_shared` 相对路径写错导致部署失败。对策：静态校验脚本断言导入路径存在且可解析。
