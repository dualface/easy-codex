import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";

const root = process.cwd();
const errors = [];

function abs(filePath) {
  return path.join(root, filePath);
}

function readJson(filePath) {
  try {
    return JSON.parse(readFileSync(abs(filePath), "utf8"));
  } catch (error) {
    errors.push(`${filePath}: JSON parse failed: ${error.message}`);
    return null;
  }
}

function readText(filePath) {
  try {
    return readFileSync(abs(filePath), "utf8");
  } catch {
    errors.push(`${filePath}: read failed`);
    return "";
  }
}

function assert(condition, message) {
  if (!condition) {
    errors.push(message);
  }
}

function assertIncludes(text, expected, message) {
  assert(text.includes(expected), message);
}

function assertNotIncludes(text, forbidden, message) {
  assert(!text.includes(forbidden), message);
}

function assertFile(filePath) {
  assert(existsSync(abs(filePath)) && statSync(abs(filePath)).isFile(), `${filePath}: file missing`);
}

function assertDir(dirPath) {
  assert(existsSync(abs(dirPath)) && statSync(abs(dirPath)).isDirectory(), `${dirPath}: directory missing`);
}

function parseFrontmatter(text) {
  const match = text.match(/^---\n([\s\S]*?)\n---\n/);
  if (!match) return null;

  const values = {};
  for (const line of match[1].split("\n")) {
    const field = line.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
    if (!field) continue;
    values[field[1]] = field[2].replace(/^["']|["']$/g, "");
  }
  return values;
}

const pkg = readJson("package.json");
const manifest = readJson("easy-codex.manifest.json");
const manifestSkillByPath = new Map();

if (pkg) {
  assert(pkg.name === "easy-codex", "package.json: name must be easy-codex");
  assert(pkg.type === "module", "package.json: type must be module");
  assert(pkg.scripts?.validate === "node scripts/validate-skill-pack.mjs", "package.json: validate script missing or wrong");
  assert(pkg.easyCodex?.manifest === "./easy-codex.manifest.json", "package.json: easyCodex.manifest missing or wrong");
  assert(pkg.easyCodex?.bootstrapSkill === "using-easy-codex", "package.json: easyCodex.bootstrapSkill missing or wrong");
  assert(pkg.easyCodex?.skillsDir === "./skills", "package.json: easyCodex.skillsDir missing or wrong");
}

if (manifest) {
  assert(manifest.manifestVersion === 1, "manifest: manifestVersion must be 1");
  assert(manifest.packageName === "easy-codex", "manifest: packageName must be easy-codex");
  assert(manifest.skillsDir === "skills", "manifest: skillsDir must be skills");
  assert(manifest.skillFileName === "SKILL.md", "manifest: skillFileName must be SKILL.md");
  assertFile(manifest.bootstrapSkill?.path);
  assertFile(manifest.validation?.scriptPath);

  const seenSkillNames = new Set();
  for (const skill of manifest.skills ?? []) {
    assert(typeof skill.name === "string" && skill.name.length > 0, "manifest: skill name missing");
    assert(typeof skill.path === "string" && skill.path.endsWith("/SKILL.md"), `${skill.name}: invalid skill path`);
    assert(typeof skill.purpose === "string" && skill.purpose.length > 0, `${skill.name}: purpose missing`);
    assertFile(skill.path);
    seenSkillNames.add(skill.name);
    manifestSkillByPath.set(skill.path, skill);
  }

  assert(seenSkillNames.has(manifest.bootstrapSkill?.name), "manifest: bootstrap skill missing from skills list");
}

assertDir("skills");
assertFile("scripts/install.sh");
assertFile("scripts/uninstall.sh");
assertFile("scripts/validate-skill-pack.mjs");

const skillEntries = readdirSync(abs("skills"), { withFileTypes: true }).filter((entry) => entry.isDirectory());
assert(skillEntries.length > 0, "skills: no skill directories found");

for (const entry of skillEntries) {
  const skillFile = `skills/${entry.name}/SKILL.md`;
  const agentFile = `skills/${entry.name}/agents/openai.yaml`;
  assertFile(skillFile);
  assertFile(agentFile);

  const skillText = readText(skillFile);
  const frontmatter = parseFrontmatter(skillText);
  const manifestSkill = manifestSkillByPath.get(skillFile);
  assert(frontmatter !== null, `${skillFile}: YAML frontmatter missing`);
  if (manifest) {
    assert(manifestSkill !== undefined, `manifest: skills list missing ${skillFile}`);
    assert(frontmatter?.name === manifestSkill?.name, `${skillFile}: frontmatter name must match manifest skill name`);
  } else {
    assert(frontmatter?.name === entry.name, `${skillFile}: frontmatter name must match directory`);
  }
  assert(typeof frontmatter?.description === "string" && frontmatter.description.length >= 20, `${skillFile}: description too short`);
  assert(skillText.split("\n").length <= 220, `${skillFile}: keep skill body concise`);
  assert(skillText.includes("## 用户选择"), `${skillFile}: 用户选择 section missing`);
  assert(skillText.includes("可点击选择可用时必须用控件"), `${skillFile}: clickable choice priority rule missing`);
  assert(skillText.includes("工具不可用时用文本降级"), `${skillFile}: text fallback rule missing`);
  assert(skillText.includes("给每个选项编号"), `${skillFile}: numbered text choice rule missing`);
  assert(skillText.includes("要求用户回复编号数字"), `${skillFile}: numeric reply rule missing`);
  assert(skillText.includes("禁止要求用户输入关键词或技能名"), `${skillFile}: no-keyword-input rule missing`);
  assert(skillText.includes("允许用户直接输入自定义内容"), `${skillFile}: other-input rule missing`);

  const agentText = readText(agentFile);
  assert(agentText.includes("display_name:"), `${agentFile}: display_name missing`);
  assert(agentText.includes("short_description:"), `${agentFile}: short_description missing`);
  assert(agentText.includes("default_prompt:"), `${agentFile}: default_prompt missing`);
}

const gitignore = readText(".gitignore");
assert(gitignore.includes(".memsearch/"), ".gitignore: .memsearch/ missing");
assertIncludes(gitignore, "worktrees/", ".gitignore: worktrees/ missing");

const specSkill = readText("skills/spec/SKILL.md");
const writingPlansSkill = readText("skills/writing-plans/SKILL.md");
const executingPlansSkill = readText("skills/executing-plans/SKILL.md");
const reviewSkill = readText("skills/review/SKILL.md");
const shipSkill = readText("skills/ship/SKILL.md");
const usingSkill = readText("skills/using-easy-codex/SKILL.md");
const implementerPrompt = readText("skills/executing-plans/prompts/implementer.md");
const specReviewerPrompt = readText("skills/executing-plans/prompts/spec-reviewer.md");
const codeQualityReviewerPrompt = readText("skills/executing-plans/prompts/code-quality-reviewer.md");
const integrationPreReviewerPrompt = readText("skills/executing-plans/prompts/integration-pre-reviewer.md");
const installScript = readText("scripts/install.sh");

assertIncludes(specSkill, "从规格阶段开始必须使用 git worktree", "spec: worktree gate missing");
assertIncludes(specSkill, "推荐 2-3 个安全的 worktree name", "spec: worktree name recommendation missing");
assertIncludes(specSkill, "^[a-z0-9][a-z0-9._-]{0,63}$", "spec: worktree name safety regex missing");
assertIncludes(specSkill, "mkdir -p <主项目根>/worktrees", "spec: worktrees parent creation rule missing");
assertIncludes(specSkill, "git worktree add <主项目根>/worktrees/<name>", "spec: git worktree add rule missing");
assertIncludes(specSkill, "realpath", "spec: worktree realpath check missing");
assertIncludes(specSkill, "绝对 worktree 路径", "spec: absolute worktree path field missing");
assertIncludes(specSkill, "显示路径：`worktrees/<name>`", "spec: display worktree path field missing");
assertIncludes(specSkill, "禁止在 main worktree 写入", "spec: main worktree write ban missing");
assertIncludes(specSkill, "基准：`<main HEAD SHA>`", "spec: immutable base field missing");
assertIncludes(specSkill, "流程状态", "spec: process status section missing");
assertIncludes(specSkill, "规格批准记录", "spec: approval record missing");
assertIncludes(specSkill, "下一阶段许可", "spec: next-stage permission missing");
assertIncludes(specSkill, "后续只能继承，禁止执行后补写或改写", "spec: immutable base rule missing");
assertIncludes(specSkill, "评估规格规模和预计计划阶段数", "spec: size assessment rule missing");
assertIncludes(specSkill, "必须建议拆分规格", "spec: split large spec recommendation missing");
assertIncludes(specSkill, "拆分规格、保留单规格、停止", "spec: split choice options missing");
assertIncludes(specSkill, "目标已存在且是已注册 git worktree", "spec: existing worktree reuse rule missing");
assertIncludes(specSkill, "目标已存在但不是已注册 git worktree", "spec: non-worktree directory blocker missing");
assertIncludes(specSkill, "脏 worktree", "spec: dirty worktree choice rule missing");
assertIncludes(specSkill, "规格审核子代理用完就关闭", "spec: review subagent close rule missing");
assertIncludes(specSkill, "读完结果必须立即 `close_agent`", "spec: close_agent call rule missing");
assertIncludes(specSkill, "派审前先按自检清单补齐常见缺口", "spec: pre-review self-check rule missing");
assertIncludes(specSkill, "不要把规格审成完整设计", "spec: anti-overaudit rule missing");
assertIncludes(specSkill, "格式、字段、明显缺漏由控制器自动修正", "spec: automatic obvious fix rule missing");
assertIncludes(specSkill, "规格阶段的子代理只用于规格文档审核/修正", "spec: document subagent boundary missing");
assertIncludes(specSkill, "不得跨阶段保留或复用", "spec: no cross-stage document subagent reuse missing");
assertIncludes(specSkill, "选择进入实现计划前", "spec: approval handoff writeback missing");
assertIncludes(specSkill, "允许进入 `$easy-codex-writing-plans`", "spec: next-stage permission value missing");

assertIncludes(writingPlansSkill, "绝对 worktree 路径", "writing-plans: absolute worktree path missing");
assertIncludes(writingPlansSkill, "相对路径", "writing-plans: relative path blocker missing");
assertIncludes(writingPlansSkill, "<主项目根>/<显示路径>", "writing-plans: canonical worktree path check missing");
assertIncludes(writingPlansSkill, "必须不是 main worktree", "writing-plans: main worktree exclusion missing");
assertIncludes(writingPlansSkill, "禁止在 main worktree 写入", "writing-plans: main worktree write ban missing");
assertIncludes(writingPlansSkill, "## 阶段 1", "writing-plans: phase template missing");
assertIncludes(writingPlansSkill, "## 执行拓扑", "writing-plans: execution topology template missing");
assertIncludes(writingPlansSkill, "可并行阶段必须满足", "writing-plans: parallel eligibility rule missing");
assertIncludes(writingPlansSkill, "写集不重叠", "writing-plans: disjoint write-set rule missing");
assertIncludes(writingPlansSkill, "提交信息", "writing-plans: phase commit message missing");
assertIncludes(writingPlansSkill, "基准：`<继承规格基准，不可改写>`", "writing-plans: inherited immutable base field missing");
assertIncludes(writingPlansSkill, "流程状态", "writing-plans: process status section missing");
assertIncludes(writingPlansSkill, "计划批准记录", "writing-plans: approval record missing");
assertIncludes(writingPlansSkill, "下一阶段许可", "writing-plans: next-stage permission missing");
assertIncludes(writingPlansSkill, "计划必须继承规格 `基准`，禁止改写", "writing-plans: immutable base inheritance rule missing");
assertIncludes(writingPlansSkill, "选择开始实现前", "writing-plans: implementation permission writeback missing");
assertIncludes(writingPlansSkill, "计划审核子代理用完就关闭", "writing-plans: review subagent close rule missing");
assertIncludes(writingPlansSkill, "读完结果必须立即 `close_agent`", "writing-plans: close_agent call rule missing");
assertIncludes(writingPlansSkill, "派审前先按自检清单补齐常见缺口", "writing-plans: pre-review self-check rule missing");
assertIncludes(writingPlansSkill, "不要把计划审成完整实现设计", "writing-plans: anti-overaudit rule missing");
assertIncludes(writingPlansSkill, "格式、字段、明显缺漏由控制器自动修正", "writing-plans: automatic obvious fix rule missing");
assertIncludes(writingPlansSkill, "计划阶段的子代理只用于计划文档审核/修正", "writing-plans: document subagent boundary missing");
assertIncludes(writingPlansSkill, "不得跨阶段保留或复用", "writing-plans: no cross-stage document subagent reuse missing");

for (const [skillName, skillText] of [
  ["spec", specSkill],
  ["writing-plans", writingPlansSkill],
]) {
  assertIncludes(skillText, "默认不阻塞，举证才阻塞", `${skillName}: blocking threshold default rule missing`);
  assertIncludes(skillText, "未发现明确阻塞问题时，结论必须为 `通过`", `${skillName}: pass-without-explicit-blocker rule missing`);
  assertIncludes(skillText, "不能说明具体失败模式时，降级为非阻塞建议", `${skillName}: concrete failure mode rule missing`);
  assertIncludes(skillText, "非阻塞建议不得阻止进入下一阶段", `${skillName}: non-blocking suggestion rule missing`);
}

assertIncludes(executingPlansSkill, "绝对 worktree 路径", "executing-plans: absolute worktree path gate missing");
assertIncludes(executingPlansSkill, "相对路径直接阻塞", "executing-plans: relative path blocker missing");
assertIncludes(executingPlansSkill, "<主项目根>/<显示路径>", "executing-plans: canonical worktree path check missing");
assertNotIncludes(executingPlansSkill, "<主项目根>/worktrees/<显示路径名>", "executing-plans: old duplicated display path check still present");
assertIncludes(executingPlansSkill, "不是 main worktree", "executing-plans: main worktree exclusion missing");
assertIncludes(executingPlansSkill, "机械实现，1-2 文件、阶段清楚：`gpt-5.4-mini` + `medium`", "executing-plans: mini default missing");
assertIncludes(executingPlansSkill, "常规实现，多文件但边界清楚：`gpt-5.5` + `medium`", "executing-plans: standard default must use gpt-5.5 medium");
assertIncludes(executingPlansSkill, "高风险安全、数据、架构审查：`gpt-5.5` + `xhigh`", "executing-plans: high-risk review default must use gpt-5.5 xhigh");
assert(!executingPlansSkill.includes("`gpt-5.4`"), "executing-plans: gpt-5.4 default should not be used");
assertIncludes(executingPlansSkill, "每阶段完成后提交一次", "executing-plans: phase commit summary missing");
assertIncludes(executingPlansSkill, "未提交禁止进入下一阶段", "executing-plans: phase commit gate missing");
assertIncludes(executingPlansSkill, "预审有开放问题时禁止进入代码最终审查", "executing-plans: pre-review blocker missing");
assertIncludes(executingPlansSkill, "follow-up 阶段", "executing-plans: follow-up phase rule missing");
assertIncludes(executingPlansSkill, "prompts/integration-pre-reviewer.md", "executing-plans: integration pre-review prompt missing");
assertIncludes(executingPlansSkill, "重新审核并获用户批准", "executing-plans: follow-up approval loop missing");
assertIncludes(executingPlansSkill, "已有阶段提交保持不改", "executing-plans: existing commits preservation missing");
assertIncludes(executingPlansSkill, "任何审查后代码变更，必须重新跑规格符合审查和代码质量审查", "executing-plans: post-review change re-review rule missing");
assertIncludes(executingPlansSkill, "git add", "executing-plans: git add rule missing");
assertIncludes(executingPlansSkill, "git commit", "executing-plans: git commit rule missing");
assertIncludes(executingPlansSkill, "子代理禁止提交", "executing-plans: subagent commit ban missing");
assertIncludes(executingPlansSkill, "只有计划明确并行组且写集不重叠时", "executing-plans: parallel eligibility gate missing");
assertIncludes(executingPlansSkill, "并行组内每个并行分支使用各自的写代码实现子代理", "executing-plans: parallel implementer rule missing");
assertIncludes(executingPlansSkill, "并行组缺少写集/依赖/独立验证证据时降级串行", "executing-plans: serial fallback rule missing");
assertIncludes(executingPlansSkill, "发现同文件或共享生成物冲突时停止并行", "executing-plans: parallel conflict fallback missing");
assertIncludes(executingPlansSkill, "只有本技能创建的写代码实现子代理可以保留", "executing-plans: only local implementer may stay open rule missing");
assertIncludes(executingPlansSkill, "规格/计划文档子代理、审核子代理、审查子代理、预审子代理都用完即关闭", "executing-plans: non-implementer close rule missing");
assertIncludes(executingPlansSkill, "串行执行时写代码实现子代理在整个执行流程中保持打开并复用", "executing-plans: serial implementer reuse rule missing");
assertIncludes(executingPlansSkill, "每个写代码实现子代理在负责的阶段/分支内保持打开并复用", "executing-plans: branch implementer reuse rule missing");
assertIncludes(executingPlansSkill, "流程完成或停止时关闭写代码实现子代理", "executing-plans: implementer close at flow end rule missing");
assertIncludes(executingPlansSkill, "审查和预审子代理返回后，读完结果必须立即 `close_agent`", "executing-plans: reviewer close rule missing");

assertIncludes(implementerPrompt, "git rev-parse --show-toplevel", "implementer prompt: worktree cwd check missing");
assertIncludes(implementerPrompt, "返回 `BLOCKED`，禁止写入", "implementer prompt: wrong worktree blocker missing");
assertIncludes(specReviewerPrompt, "必须先 `cd <目标绝对 worktree 路径>`", "spec-reviewer: cd target worktree rule missing");
for (const [promptName, promptText] of [
  ["spec-reviewer", specReviewerPrompt],
  ["code-quality-reviewer", codeQualityReviewerPrompt],
  ["integration-pre-reviewer", integrationPreReviewerPrompt],
]) {
  assertIncludes(promptText, "只读审查，禁止修改任何文件", `${promptName}: read-only review rule missing`);
  assertIncludes(promptText, "git rev-parse --show-toplevel", `${promptName}: worktree cwd check missing`);
  assertIncludes(promptText, "目标绝对 worktree 路径", `${promptName}: target worktree path missing`);
  assertIncludes(promptText, "返回 `BLOCKED`", `${promptName}: wrong worktree blocker missing`);
}
assertIncludes(integrationPreReviewerPrompt, "只决定是否允许进入 `$easy-codex-review`", "integration pre-reviewer: scope gate missing");
assertIncludes(integrationPreReviewerPrompt, "git log <基准>..HEAD", "integration pre-reviewer: log range missing");
assertIncludes(integrationPreReviewerPrompt, "git diff --stat <基准>..HEAD", "integration pre-reviewer: diff stat range missing");
assertIncludes(integrationPreReviewerPrompt, "结论：通过 | 需要 follow-up | 阻塞", "integration pre-reviewer: return status missing");

assertIncludes(reviewSkill, "绝对 worktree 路径", "review: absolute worktree path gate missing");
assertIncludes(reviewSkill, "<主项目根>/<显示路径>", "review: canonical worktree path check missing");
assertIncludes(reviewSkill, "指向 main worktree 时阻塞", "review: main worktree blocker missing");
assertIncludes(reviewSkill, "独立只读 review", "review: independent read-only review mode missing");
assertIncludes(reviewSkill, "计划审查只能更新被审计划的 `流程状态`", "review: plan review write scope missing");
assertIncludes(reviewSkill, "不改阶段内容、范围、文件结构、验证命令或实现步骤", "review: plan review content edit ban missing");
assertIncludes(reviewSkill, "git log <基准>..HEAD", "review: committed phase log range missing");
assertIncludes(reviewSkill, "git diff --stat <基准>..HEAD", "review: committed phase diff stat missing");
assertIncludes(reviewSkill, "git diff <基准>..HEAD", "review: committed phase diff missing");
assertIncludes(reviewSkill, "git rev-parse --verify <基准>^{commit}", "review: base commit verification missing");
assertIncludes(reviewSkill, "不是 HEAD 祖先时阻塞", "review: base ancestor gate missing");
assertIncludes(reviewSkill, "git ls-files --others --exclude-standard", "review: untracked file check missing");
assertIncludes(reviewSkill, "未提交/未跟踪遗漏", "review: uncommitted/untracked diff limit missing");
assertIncludes(reviewSkill, "提交范围、未提交 diff、暂存 diff、未跟踪文件都为空", "review: no-implementation-diff condition missing");
assertIncludes(reviewSkill, "docs/reviews/YYYY-MM-DD-<slug>.md", "review: review artifact path missing");
assertIncludes(reviewSkill, "基准、HEAD、结论、接受风险和用户选择", "review: review artifact required fields missing");
assertIncludes(reviewSkill, "计划批准记录`、`审核状态`、`下一阶段许可` 更新为允许执行", "review: plan approval writeback missing");
assertIncludes(reviewSkill, "代码最终审查无论通过、有 findings、还是用户接受风险", "review: final review artifact always written missing");
assertIncludes(reviewSkill, "匹配当前 `基准` 和当前 `HEAD`", "review: final review artifact current range missing");

assertIncludes(shipSkill, "绝对 worktree 路径", "ship: absolute worktree path gate missing");
assertIncludes(shipSkill, "<主项目根>/<显示路径>", "ship: canonical worktree path check missing");
assertIncludes(shipSkill, "指向 main worktree 时阻塞", "ship: main worktree blocker missing");
assertIncludes(shipSkill, "git log <基准>..HEAD", "ship: committed phase log range missing");
assertIncludes(shipSkill, "git diff --stat <基准>..HEAD", "ship: committed phase diff stat missing");
assertIncludes(shipSkill, "git rev-parse --verify <基准>^{commit}", "ship: base commit verification missing");
assertIncludes(shipSkill, "不是 HEAD 祖先时阻塞", "ship: base ancestor gate missing");
assertIncludes(shipSkill, "只用 `git diff HEAD`", "ship: uncommitted diff limit missing");
assertIncludes(shipSkill, "git ls-files --others --exclude-standard", "ship: untracked file check missing");
assertIncludes(shipSkill, "未提交/未跟踪遗漏", "ship: uncommitted/untracked check missing");
assertIncludes(shipSkill, "必须读取 `docs/reviews/`", "ship: review artifact gate missing");
assertIncludes(shipSkill, "缺失则返回 `$easy-codex-review`", "ship: missing review artifact blocker missing");
assertIncludes(shipSkill, "基准 == 计划基准", "ship: review artifact base match missing");
assertIncludes(shipSkill, "HEAD == 当前 HEAD", "ship: review artifact head match missing");
assertIncludes(shipSkill, "默认不新增提交", "ship: no-default-commit rule missing");
assertIncludes(shipSkill, "提交未提交改动", "ship: conditional uncommitted-change commit option missing");
assertIncludes(shipSkill, "所属阶段", "ship: uncommitted change phase explanation missing");
assertNotIncludes(shipSkill, "只要总结、准备提交、准备 PR", "ship: old default commit option still present");
assertNotIncludes(shipSkill, "通常只提供：只要总结、准备提交", "ship: default prepare-commit option still present");

assertIncludes(usingSkill, "绝对 worktree 路径", "using-easy-codex: worktree routing constraint missing");
assertIncludes(usingSkill, "禁止在 main worktree 写入", "using-easy-codex: main worktree write ban missing");

const validateIndex = installScript.indexOf("npm run validate");
const copyIndex = installScript.indexOf("for skill_dir in");
assert(validateIndex !== -1 && copyIndex !== -1 && validateIndex < copyIndex, "install: validation must happen before copying skills");

if (errors.length > 0) {
  console.error("Easy Codex validation failed:");
  for (const error of errors) {
    console.error(`- ${error}`);
  }
  process.exit(1);
}

console.log("Easy Codex validation passed");
