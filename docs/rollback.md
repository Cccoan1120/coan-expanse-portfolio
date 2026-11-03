# 恢复岛屿版上线前的网站

## 已保存的版本

- GitHub 标签：`backup/pre-island-20261103`
- Git 提交：`31f767fcb0c31ab8cd3e70c035fd1dfbc5a62595`
- Vercel 部署：`nDLbDjvzsiVbctrYDwv8Cn5bHhy6`
- [旧部署控制台](https://vercel.com/cccoan1120s-projects/coan-expanse-portfolio/nDLbDjvzsiVbctrYDwv8Cn5bHhy6)
- 原部署地址：`https://coan-expanse-portfolio-7cibziag3-cccoan1120s-projects.vercel.app`

## 快速恢复线上

在 Vercel 项目的 Production Deployment 中使用 **Instant Rollback**，选择上述旧部署。操作完成后核对 `https://www.chenxiaohan.cn/`。此方法恢复域名指向，GitHub `main` 仍保留小岛源码。

## 同步恢复代码与线上

在没有未提交修改的独立 checkout 中执行：

```bash
git fetch origin main --tags
git switch -c codex/restore-pre-island origin/main
git restore --source backup/pre-island-20261103 --staged --worktree .
git commit -m "Restore website before island release"
git push origin HEAD:main
```

这会新增恢复提交，保留所有历史；Vercel 随 `main` 更新重新构建旧网站。等待生产部署显示 Ready，再检查正式域名。恢复前应确认 `main` 没有需要保留的后续变更。
