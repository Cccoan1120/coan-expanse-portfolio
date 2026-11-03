# 霄汉无垠 · COANVERSE

陈宵瀚的三维漫游个人网站：[www.chenxiaohan.cn](https://www.chenxiaohan.cn/)。

森林、沙洲、浅海三种主题共享实习经历、个人作品、科研与探索、生活与热爱四个区域。环境音默认关闭；底部分类立即打开内容，人物同时走向目的地。点击岛上营地或小地图时，到达后打开内容。

## 本地运行

需要 Node.js 20.19 或更新版本。

```bash
npm ci
npm run dev -- --port 5191 --strictPort
```

点击地面行走、拖动环顾，或使用 WASD / 方向键；手机有方向按钮。点击人物可挥手，在岛屿画面中按空格可轻跳，桌面和手机也都有动作按钮。减少动态效果时使用静态招呼。WebGL 不可用时仍可阅读全部内容。

顶部音符打开「小岛随身听」，默认选择用户指定的「么」歌单，四份歌单可切换并跳转网易云。只有点击「加载播放器」才连接网易云官方外链播放器，默认不自动播放；收起窗口后可以继续边听边逛。「停止播放」、切换歌单、开启环境音或离开当前页面会卸载播放器。音乐和环境音互斥，可播放曲目取决于网易云官方播放器，完整歌单通过外链查看。

## 内容与验证

- `src/portfolio.json`：个人资料、三段实习、八个作品、五项科研与方案，以及兴趣和历史生活记录。
- `src/blog-posts.json`：个人博客正文；`public/assets/`：本地照片、视频、Logo 和联系素材。
- `src/exhibits.js`、`src/life-views.js`：项目阅读、旅行地图、徒步相册和博客。
- `src/contact.js`：个人介绍、邮箱复制、微信和简历入口。
- `src/music.js`：用户提供的网易云歌单和按需加载的官方播放器。

```bash
npm test
npm run build
npm run test:e2e
```

Playwright 使用 Microsoft Edge，覆盖桌面与手机、人物互动、按需加载歌单、键盘、旧地址、相册、三主题、联系方式、320–1920px 布局和无障碍。播放器流程使用可重复的测试替身，真实网易云曲目加载和播放另做浏览器验证。

## 部署与回滚

Vercel 连接本仓库的 `main` 分支，执行 `npm run build`，发布 `dist/`。保留 `/projects`、`/projects/<slug>`、`/life#<slug>` 和既有锚点。

岛屿版上线前的生产代码保存在 [`backup/pre-island-20261103`](https://github.com/Cccoan1120/coan-expanse-portfolio/tree/backup/pre-island-20261103) 标签，旧提交为 `31f767fcb0c31ab8cd3e70c035fd1dfbc5a62595`。恢复步骤见 [回滚说明](docs/rollback.md)。

## 许可

岛屿模板来自 [panggungunvibe/island-portfolio](https://github.com/panggungunvibe/island-portfolio)，使用 MIT 许可，原版权声明保留于 `LICENSE`。个人照片、简历、联系方式与项目 Logo 属于各自权利人；模板许可不替代这些内容的使用授权。
