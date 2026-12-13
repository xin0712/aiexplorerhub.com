# 每日简报维护

## 已实现

- 北京时间每天 07:17、09:17、11:17 三个错峰调度尝试；后两次是补跑窗口。
- 内容写入 `src/data/newsletter/issues.json`，首页 `/newsletter` 显示最新一期，历史期刊通过日期链接查看。
- 自动打开或更新 `codex/newsletter-daily` 分支的审核 PR；合并后，由仓库已关联的站点部署流程发布。
- 自动发布是明确开启后的行为：不再要求逐期人工审批。每次发布仍保留 PR、构建记录和预览链接作为审计。
- 无新内容不发刊。单个来源失败重试 3 次；少于 4 个来源成功则终止。成功发布后按来源分别保存水位，失败来源下次最多补抓 7 天。
- 同日已发布则跳过，已收录链接不重复使用。摘要 URL 必须来自采集候选，出处和日期从原始数据回填。
- 每条“是否有价值、事实是否正确”仍需要人工审核，结构验证不能替代事实核查。

## 首次启用

1. 将代码推送到 GitHub 默认分支（定时任务只在默认分支运行）。
2. 仓库 Settings → Secrets and variables → Actions 新增 Secret `NEWSLETTER_API_KEY`。
3. 默认调用 OpenAI 的 `https://api.openai.com/v1/responses`，模型 `gpt-6.2-sol`，低推理强度，不保存 API 响应。如需其他兼容接口，可添加 Repository Variables `NEWSLETTER_API_BASE`（不含 `/responses` 或 `/chat/completions`）、`NEWSLETTER_MODEL`。使用已开通且支持 JSON 输出的模型。
4. Settings → Actions → General → Workflow permissions 允许 Actions 创建 Pull Requests。需要成功的 Vercel Preview 状态回报至 PR；建议为该仓库的 `main` 分支设置保护，要求此工作流完成预览检查。
5. Actions → Daily newsletter publish → Run workflow 手动验证，确认 Preview 成功后会自动合并；查看 `newsletter-collection` 附件中的诊断和候选。
6. 合并本次自动发布工作流的代码变更后，后续每日简报会在 Preview 成功后自动合并发布；首次启用后检查正式站点 `/newsletter`。

如果组织策略禁止默认 GITHUB_TOKEN 创建 PR，可配置 `NEWSLETTER_GITHUB_TOKEN` Secret，使用仅授权本仓库 Contents / Pull requests 读写权限的 token。默认 token 创建的 PR 不一定触发其他工作流；需要 PR 预览构建时使用该独立 token，或在合并前本地验证。此工作流本身已执行完整构建；创建 PR 后还会等待 Vercel Preview 状态成功再自动合并。

目前没有配置生产部署的新凭证，也不另建部署通道；现有 GitHub 与 Vercel 的关联需要在首次合并时确认。

## 本地运行

```sh
npm run newsletter:collect   # 仅采集，不使用模型、不改已发布数据
npm run newsletter:test     # 时间、解析、来源约束验证
npm run newsletter:generate # 从环境读取 NEWSLETTER_API_KEY
npm run build
```

密钥只放环境或 GitHub Secrets，不写进源码。`newsletter-output/` 已加入 gitignore，Actions 保留诊断附件 14 天。任务失败请在 Actions 中查看并重跑，失败不会替换线上内容；可在 GitHub 通知设置中开启失败通知。

## 来源维护

`sources.json` 是白名单，支持 RSS/Atom 和 GitHub releases/commits。当前接入 OpenAI、Google、Qwen 官方信息，以及 DeepSeek、GLM、Kimi 的官方仓库、Anthropic SDK 与 LangGraph 发布记录，共 8 个来源。

SDK / 仓库提交仅用于工具和工程更新，不能据此宣布新模型发布。当前对 Claude、GLM、Kimi、DeepSeek 的覆盖不是完整公告覆盖；后续应增加可稳定采集的官方公告源。不要用第三方转载补成“官方消息”。

新增来源后先运行 `newsletter:collect`，核对候选标题、日期、URL 和正文摘录。RSS 只提供摘要时，生成内容也只能依据摘要；审核时阅读原文。默认只保留最多 60 个最新候选，单条摘录最多 5000 字符，生成最多 8 条，控制请求体与费用。
