import { describe, expect, it } from "vitest";
import {
  AI_MODEL,
  AI_MODEL_ENV_KEY,
  DEFAULT_AI_MODEL,
  resolveAiModel,
} from "../../supabase/functions/_shared/model.ts";

describe("AI 模型配置（_shared/model.ts）", () => {
  it("默认模型为 google/gemini-4-hydrogen", () => {
    expect(DEFAULT_AI_MODEL).toBe("google/gemini-4-hydrogen");
  });

  it("未设置环境变量时回退默认模型", () => {
    expect(resolveAiModel({ get: () => undefined })).toBe(DEFAULT_AI_MODEL);
  });

  it("环境变量存在时优先使用，并去除首尾空白", () => {
    expect(resolveAiModel({ get: () => "  openai/gpt-5  " })).toBe(
      "openai/gpt-5"
    );
  });

  it("环境变量为纯空白时回退默认模型", () => {
    expect(resolveAiModel({ get: () => "   " })).toBe(DEFAULT_AI_MODEL);
  });

  it("只读取 AI_MODEL 这一个键", () => {
    const keys: string[] = [];
    resolveAiModel({
      get: (key: string) => {
        keys.push(key);
        return undefined;
      },
    });
    expect(keys).toEqual([AI_MODEL_ENV_KEY]);
    expect(AI_MODEL_ENV_KEY).toBe("AI_MODEL");
  });

  it("非 Edge 环境下导出的 AI_MODEL 等于默认值", () => {
    expect(AI_MODEL).toBe(DEFAULT_AI_MODEL);
  });
});
