# mskit-seedream — Codex 图像生成插件

一个 **Codex 插件**：内置 [Seedream 图像生成 MCP 服务器](server/seedream_mcp)（文生图 / 图生图 / 多图融合 / 组图生成 / 图层拆分），并附带 `mskit-seedream-image-generation` 技能，让 Codex 在生成、编辑、融合、找回图片时自动调用正确工具与参数。

## 基本信息

| 项目 | 值 |
| :- | :- |
| 标识符（`name`） | `mskit-seedream` |
| MCP 服务器名 | `mskit-mcp-seedream` |
| 类型 | Codex 插件（技能 + 内置 stdio MCP 服务器） |
| 清单 | `plugin.json`（portable 入口，OpenAI 设置位于 `extensions.com.openai`）；兼容回退 `.codex-plugin/plugin.json` |
| MCP 声明 | `mcp.json`（portable，stdio，经 `uv` 启动）；兼容回退 `.mcp.json` |
| SessionStart hook | `hooks/hooks.json` → `hooks/scripts/session-context.js`：启动时检查三项配置，缺项要求先索取并调用 `configure`；齐全则提示已配置 |
| 宿主 | OpenAI Codex（支持插件的版本） |
| 版本 | 4.3.4 |
| 作者 | Ms&Kit |
| 许可 | MIT |

## 前置要求

- **OpenAI Codex**，且支持插件安装
- **[uv](https://docs.astral.sh/uv/)**：MCP 服务器经 `uv run` 启动；若机器未安装 uv，见下方「无 uv 环境」
- **火山方舟 API Key**：无需在安装时填写，安装后在会话里说一句「我的 API Key 是 xxx」即可，助手调用 `configure` 工具写入 `~/.seedream/.env` 并立即生效
- 可访问火山方舟 API（`ark.cn-beijing.volces.com`）的网络

## 安装

先添加本插件所在的 marketplace，再从目录中安装：

```bash
codex plugin marketplace add chatgpt-plugins-mskit/chatgpt-plugins-mskit-marketplace
codex plugin add mskit-seedream@chatgpt-plugins-mstore
```

验证安装：`codex plugin list -m chatgpt-plugins-mstore`。

首次使用只需在会话里说一句（把 Key 换成你自己的）：

```
我的火山方舟 API Key 是 xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx
```

助手会调用 `configure` 工具把三项一起写入 `~/.seedream/.env` 并立即生效，不需要重启、不需要命令行。Codex 插件**没有安装时配置项**，所以端点、模型和 Key 全部由会话内配置提供。之后想换 Key / 换模型，同样一句话即可覆盖；想看当前配置就问「当前 Seedream 配置是什么」，助手用 `get_config` 返回（Key 打码）。

三项配置都是必填、都没有默认值——助手不会自行填充端点或模型：

| 配置项 | 说明 |
| :- | :- |
| 请求地址 | API 端点 `ARK_BASE_URL`，必填，如 `https://ark.cn-beijing.volces.com/api/v3`（可填至 `/images/generations` 的完整端点，两种写法均可） |
| 火山方舟 API Key | 必填，明文存于 `~/.seedream/.env` |
| 图像模型 | 必填，自由填写版本化模型 ID，如 `doubao-seedream-5-0-pro-260628` |

图片、日志与配置文件统一保存在用户主目录下的 `.seedream`（如 `C:\Users\<用户名>\.seedream`），其中 `.env` 由 `configure` 工具维护。

## 提供的工具

| 工具 | 用途 |
| :- | :- |
| `text_to_image` | 文生图 |
| `image_to_image` | 图生图、换风格、图层拆分、透明背景 |
| `multi_image_fusion` | 多张参考图融合（2 张起） |
| `sequential_generation` | 一次生成一组连贯组图（连环画 / 故事书） |
| `browse_images` | 浏览已保存图片（只读） |
| `get_model_info` | 查询当前模型能力（只读） |
| `configure` | 保存 API Key（可选带端点、模型）并立即生效 |
| `get_config` | 查看当前生效配置，Key 打码（只读） |

工具名在 Codex 会话中带插件前缀，例如 `mcp__mskit-mcp-seedream__text_to_image`。详细用法、提示词写法与排错见技能 `mskit-seedream-image-generation`（位于 `skills/mskit-seedream-image-generation/`，同时经 MCP 资源 `skill://mskit-seedream-image-generation/SKILL.md` 暴露）。

## 配置与环境变量

Codex 插件清单不提供 `userConfig` 安装表单；三项核心配置请在会话中通过 `configure` 工具提供：

- `ARK_BASE_URL` / `ARK_API_KEY` / `SEEDREAM_MODEL_ID`：由 `configure` 写入 `~/.seedream/.env`，无需手动设置环境变量
- 高级调优项仍可用环境变量覆盖（优先级：CLI > 系统环境变量 > `.env`）：
  - `SEEDREAM_DEFAULT_SIZE`：默认尺寸（默认 `2K`）
  - `SEEDREAM_DATA_ROOT`：数据根目录（默认用户主目录）
  - `SEEDREAM_LOG_LEVEL`：日志级别（默认 `INFO`）
  - `SEEDREAM_AUTO_SAVE_ENABLED`：自动下载保存开关（默认开启）
  - 完整清单见 `server/seedream_mcp/config.py`

`.env` 文件也可放在当前项目目录，支持 `ARK_API_KEY` 与上述 `SEEDREAM_*` 变量（适合多 Key 切换场景）。

### 启动时自动检查配置（SessionStart hook）

插件内置 `hooks/hooks.json`，会话启动时由 `hooks/scripts/session-context.js` 读取 `~/.seedream/.env`（并参考同名环境变量）检查三项必填配置：

- **三项齐全**（`ARK_API_KEY`、`ARK_BASE_URL`、`SEEDREAM_MODEL_ID`）：注入一条“已配置”提示与上下文，智能体可直接开始生成，不会重复索要凭证。
- **缺任一项**：注入提示要求智能体**先**向用户索取缺的配置项（API Key、请求地址、模型 ID，均为必填且无默认值），收齐后调用 `mcp__mskit-mcp-seedream__configure` 写入配置，再继续生成任务。过程不读取/复述密钥明文，不自行推断端点或模型。
- 检查失败时仅输出提示，不阻断会话启动。

Hook 在根 `plugin.json` 的 `extensions.com.openai.hooks` 与 `.codex-plugin/plugin.json` 中同时声明（root 清单优先）。和所有插件 hook 一样，首次使用需要在 `/hooks` 里审查并信任后才会执行。

## 图片保存

- 生成结果自动下载到 `<用户主目录>/.seedream/images/<日期>/<工具名>/`，文件名含提示词词干；日志在 `<用户主目录>/.seedream/logs/`
- API 返回的图片 URL 仅 24 小时有效，引用历史图片请使用本地保存路径（可经 `browse_images` 找回）
- 保存目录默认 30 天清理、总量 10GB 上限，重要图片另行归档

## 无 uv 环境

若机器没有 uv，可手工准备环境后把两个 MCP 声明中的 `command` 改为 `python`、`args` 改为 `["-m", "seedream_mcp"]`，并保证：

```bash
pip install -e server/seedream_mcp
```

## 目录结构

```
mskit-seedream/
├── plugin.json                 # portable 清单（身份 + extensions.com.openai）
├── mcp.json                    # portable MCP 声明（stdio，uv 启动）
├── .codex-plugin/plugin.json   # 兼容回退清单
├── .mcp.json                   # 兼容回退 MCP 声明
├── hooks/
│   ├── hooks.json              # SessionStart hook 定义
│   └── scripts/session-context.js  # 检查 ~/.seedream/.env 并注入配置提示
├── skills/                     # Codex 自动发现的技能目录
│   └── mskit-seedream-image-generation/
│       ├── SKILL.md
│       └── references/
├── server/
│   ├── pyproject.toml / uv.lock # 依赖定义与锁定
│   └── seedream_mcp/           # MCP 服务器包（含 skill:// 资源副本）
├── LICENSE
└── README.md
```

MCP 服务器名固定为 `mskit-mcp-seedream`（Codex 工具前缀 `mcp__mskit-mcp-seedream__`）。若另外手动配置了同名 MCP 连接器，两路启动会互相挤占，请为手动连接器另取名字。

## 安全说明

- API Key 由 `configure` 工具写入用户主目录下的 `~/.seedream/.env`，不写入插件仓库文件
- MCP 声明只保留 `PYTHONUTF8`，不嵌入任何密钥或插件专有占位符
- 插件以 stdio 传输运行；如需 HTTP 模式，参见 `server/seedream_mcp/transport.py` 与 `cli.py` 的 `--transport streamable-http` 说明
