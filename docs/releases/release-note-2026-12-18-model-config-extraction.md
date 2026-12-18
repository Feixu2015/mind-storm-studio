# Release Note — 模型配置抽取并切换至 gemini-4-hydrogen

- 日期：2026-12-18
- 工程：`/Volumes/Lexar1T/AI/mind-storm-studio`
- 类型：重构（配置收敛）+ 配置变更（模型替换）
- 任务书：`docs/plans/2026-12-18-model-config-extraction/task-book.md`

## 变更内容

### 1. 新增唯一模型配置来源

新增 `supabase/functions/_shared/model.ts`：

- `DEFAULT_AI_MODEL = "google/gemini-4-hydrogen"`
- `resolveAiModel(env)`：纯函数，读取环境变量 `AI_MODEL`，空白回退默认值。
- `AI_MODEL`：Edge 运行时解析结果；非 Deno 环境安全回退默认值（便于单测）。

模型名从「散落在 7 个调用点的字面量」变为「单一模块 + 可选环境变量覆盖」。

### 2. 6 个 Edge Function 全部改为引用共享配置

| Function | 改动 |
|----------|------|
| `chat` | 删除本地常量 `MODEL`，改用 `AI_MODEL` |
| `compress-context` | 内联字面量 → `AI_MODEL` |
| `review-generate` | 内联字面量 → `AI_MODEL` |
| `extract-topics` | 两处内联字面量 → `AI_MODEL` |
| `blueprint` | 内联字面量 → `AI_MODEL` |
| `conversation-insights` | 内联字面量 → `AI_MODEL` |

调用参数、提示词、流式逻辑、工具循环等均未改动。

### 3. 文档与注释同步

- `README.md`：AI 模型段落更新为 `google/gemini-4-hydrogen`，并标注唯一配置来源与 `AI_MODEL` 覆盖方式。
- `src/components/chat/ChatPanel.tsx`：移除已过时的「Gemini 3.5 Flash 上下文窗口」断言注释，预算数值保持不变。

## 验收证据

- 静态断言脚本：6/6 函数 `import ../_shared/model.ts` 存在、使用 `model: AI_MODEL`、无 `model: "google/..."` 内联字面量，导入路径可解析 → 全 PASS。
- 全仓库检索：代码中 `gemini-3.8-flash` 字面量 0 处（仅任务书保留历史记录表述）。
- 单元测试：`src/test/modelConfig.test.ts` 6 例，覆盖默认值 / 未设置 / 覆盖并去空白 / 纯空白回退 / 只读 `AI_MODEL` 键 / 非 Edge 环境导出 → 全部通过。
- `npx vitest run`：2 文件 7 用例全绿。
- `npm run build`（`tsc -b && vite build`）：通过（含对 `_shared/model.ts` 的类型检查）。
- `npm run lint`：**未通过，属既有阻塞**（见下）。

## 遗留问题（Issue）

1. **lint 门禁当前不可用（既有问题，非本次引入）**：`eslint.config.js` 依赖 `typescript-eslint`，但 `package.json` 未声明该 devDependency，导致 ESLint 启动即报 `ERR_MODULE_NOT_FOUND`。修复需新增依赖，触及「不新增第三方依赖」红线，待人工决策。
2. **新模型上下文窗口未确认**：前端 token 预算仍为 1,000,000，其正确性依赖新模型实际窗口。本次刻意不改数值，需人工确认 `google/gemini-4-hydrogen` 的窗口规格后决定是否调整。
3. **真链路未验证**：本环境无 Deno / Supabase CLI 且无网关凭证，Edge Function 部署与新模型实际连通性需在 Supabase 侧人工确认。
4. **生效方式**：需重新部署 6 个函数才会生效；如需临时覆盖，可 `supabase secrets set AI_MODEL=<model>`。

## 回滚方式

还原 7 个改动文件并删除 `supabase/functions/_shared/`、`src/test/modelConfig.test.ts` 即可；无数据库 / 接口契约变更。
