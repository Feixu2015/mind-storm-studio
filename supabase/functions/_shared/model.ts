/**
 * 全局 AI 模型配置 —— 所有 Edge Function 的唯一模型来源。
 *
 * 默认模型：google/gemini-4-hydrogen
 * 可通过环境变量 AI_MODEL 覆盖（`supabase secrets set AI_MODEL=<model>`），
 * 便于按环境 / 函数灰度切换，而无需改动代码。
 */

/** 默认模型，也是本项目的统一模型。 */
export const DEFAULT_AI_MODEL = "google/gemini-4-hydrogen";

/** 允许覆盖默认模型的环境变量名。 */
export const AI_MODEL_ENV_KEY = "AI_MODEL";

/** 环境变量读取接口（Deno.env 与其结构兼容）。 */
export interface ModelEnv {
  get(key: string): string | undefined;
}

/**
 * 解析最终生效的模型名。
 * 环境变量存在且去除首尾空白后非空时采用该值，否则回退默认模型。
 */
export function resolveAiModel(env: ModelEnv): string {
  const raw = env.get(AI_MODEL_ENV_KEY);
  if (raw === undefined) return DEFAULT_AI_MODEL;
  const trimmed = raw.trim();
  return trimmed.length > 0 ? trimmed : DEFAULT_AI_MODEL;
}

// Deno Edge 运行时下存在全局 Deno；其他环境（如 Vitest）下安全回退到默认值。
const edgeEnv: ModelEnv | undefined =
  (globalThis as { Deno?: { env: ModelEnv } }).Deno?.env;

/** 当前生效的模型名（Edge 运行时已解析，非 Edge 环境等于默认值）。 */
export const AI_MODEL: string = edgeEnv
  ? resolveAiModel(edgeEnv)
  : DEFAULT_AI_MODEL;
