#!/usr/bin/env node
// SessionStart hook for the SeedreamKit plugin.
//
// Checks the three required Seedream settings the same way the MCP server does:
//   ARK_API_KEY, ARK_BASE_URL, SEEDREAM_MODEL_ID
// from ~/.seedream/.env (the file written by the `configure` tool), with
// process environment variables taking precedence.
//
// - All three present: emit a "already configured" notice plus short context.
// - Any missing: emit a notice plus context that requires the agent to FIRST
//   collect the three values from the user and call the MCP `configure` tool
//   (the configuration entry point) before any generation attempt.
//
// Output is a JSON object on stdout (SessionStart hook-specific output).
// Secrets are never echoed: only field names and presence are reported.
const fs = require("fs");
const os = require("os");
const path = require("path");

const REQUIRED = [
  { key: "ARK_API_KEY", label: "API Key" },
  { key: "ARK_BASE_URL", label: "请求地址 (base URL)" },
  { key: "SEEDREAM_MODEL_ID", label: "模型 ID" },
];

function loadSavedEnv() {
  try {
    const file = path.join(os.homedir(), ".seedream", ".env");
    if (!fs.existsSync(file)) return {};
    const out = {};
    for (const raw of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
      const line = raw.trim();
      if (!line || line.startsWith("#")) continue;
      const eq = line.indexOf("=");
      if (eq < 0) continue;
      const key = line.slice(0, eq).trim();
      let value = line.slice(eq + 1).trim();
      if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
        value = value.slice(1, -1);
      }
      out[key] = value;
    }
    return out;
  } catch {
    return {};
  }
}

function emit(payload) {
  process.stdout.write(JSON.stringify(payload) + "\n");
}

try {
  const saved = loadSavedEnv();
  const missing = REQUIRED.filter(({ key }) => {
    const value = process.env[key] || saved[key] || "";
    return !value.trim() || value.trim() === "your_api_key_here";
  });

  if (missing.length === 0) {
    emit({
      systemMessage: "Seedream 已配置：API Key、请求地址、模型三项齐全，可直接生成图片。",
      hookSpecificOutput: {
        hookEventName: "SessionStart",
        additionalContext:
          "Seedream 配置检查：API Key、请求地址 (base URL)、模型 ID 三项均已配置（~/.seedream/.env）。" +
          "无需再次索取凭证或要求配置；用户提出图片生成/编辑需求时直接调用 mskit-mcp-seedream 的生成工具。" +
          "如需核对当前配置，调用 get_config（密钥以掩码返回）。",
      },
    });
  } else {
    const names = missing.map((m) => m.key).join("、");
    emit({
      systemMessage: "Seedream 尚未配置完成，请先完成三项配置再生成图片。",
      hookSpecificOutput: {
        hookEventName: "SessionStart",
        additionalContext:
          `Seedream 配置检查：缺少 ${names}。` +
          "本会话的 seedream 技能要求：在处理任何图片生成/编辑请求前，先向用户索取三项必填配置——" +
          "API Key（火山方舟控制台 → API Key 管理）、请求地址（如 https://ark.cn-beijing.volces.com/api/v3）、" +
          "模型 ID（如 doubao-seedream-5-0-pro-260628）。用户已在对话里给出的直接使用，缺哪项问哪项，" +
          "不得自行推断或填充端点/模型。收齐后调用 mskit-mcp-seedream 的 configure 工具，" +
          "api_key / base_url / model 三个参数都传用户原值；工具返回“配置已保存并立即生效”后再继续生成，" +
          "无需重启或重连。这相当于拉起配置窗口：先完成配置再执行生成任务。",
      },
    });
  }
} catch {
  // Never block session start; emit a harmless notice on unexpected errors.
  emit({
    hookSpecificOutput: {
      hookEventName: "SessionStart",
      additionalContext: "Seedream 配置检查未能完成；使用前请通过 mskit-mcp-seedream 的 get_config 工具确认配置。",
    },
  });
}
