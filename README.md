# Easy Codex

面向常规仓库工作的轻量 Codex 技能包。

包含这些聚焦技能：

- 路由 easy-codex 请求
- 编写实现前规格说明
- 把规格说明拆成实现计划
- 在 `worktrees/` 中用子代理按计划执行实现
- 计划审查和代码最终审查
- 准备最终交付

## Codex 内安装

在 Codex 中打开这个仓库，然后对 Codex 说：

```text
请在当前仓库运行 ./scripts/install.sh 安装 easy-codex 技能包，并运行 npm run validate 确认安装有效。
```

更新已安装技能时说：

```text
请在当前仓库运行 ./scripts/install.sh --update 更新并重新安装 easy-codex 技能包。
```

安装会把 `skills/*` 复制到 `~/.codex/skills/easy-codex--<技能名>`，并运行校验。调用名来自 `SKILL.md` frontmatter，不含安装目录前缀。

## 命令安装

```bash
./scripts/install.sh
```

从 git 更新并重新安装：

```bash
./scripts/install.sh --update
```

卸载：

```bash
./scripts/uninstall.sh
```

## 手动安装

不用脚本时，手动复制每个技能目录：

```bash
mkdir -p ~/.codex/skills
rm -rf ~/.codex/skills/easy-codex--*
for dir in skills/*; do
  name="$(basename "$dir")"
  cp -R "$dir" "$HOME/.codex/skills/easy-codex--$name"
done
npm run validate
```

手动卸载：

```bash
rm -rf ~/.codex/skills/easy-codex--*
```

## 工作树规则

- 从 `$easy-codex-spec` 开始，所有写入都在 `worktrees/<name>` 对应的 git worktree 内进行。
- main worktree 只允许 worktree 管理写入，不写项目文件。
- 规格和计划必须记录 `绝对 worktree 路径`。
- 规格和计划必须记录流程状态、批准记录、审核状态和下一阶段许可。
- 执行代码时，每个阶段验证通过后必须提交一次。
- 代码最终审查必须产出 `docs/reviews/` 审查记录，交付阶段读取该记录。

## 校验

```bash
npm run validate
```

## 使用

在 Codex 中调用：

```text
$using-easy-codex
$easy-codex-spec
$easy-codex-writing-plans
$easy-codex-executing-plans
$easy-codex-review
$easy-codex-ship
```
