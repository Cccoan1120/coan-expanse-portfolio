# 霄汉无垠 · COANVERSE

陈宵瀚的三维云海浮岛个人网站：[www.chenxiaohan.cn](https://www.chenxiaohan.cn/)。

「好奇心小岛 · 霄汉之上」是一座浮在云海之上的不规则浮岛：南侧草原、中央高台、西侧攀岩岩壁、东侧瀑布与盘山小路直通东猴顶山顶。支持 **晨曦 / 暮色 / 星野** 三套天色切换（界面与灯光同步联动，星野自动点亮头灯光束与营地暖光），岛上分布五处个人真实经历地标：

- **01 实习经历 · 越野车自驾营地**（车顶帐篷 + 营地串灯，到达时车灯闪烁）
- **02 个人作品 · Vibe Coding 工作台**（滚动代码屏幕 + 8 个作品悬浮 Logo 环绕旋转，点击直达对应作品）
- **03 科研与探索 · 山顶观星台**（东猴顶望远镜 + 登山旗帜 + 流星与日出光晕，需沿盘山小路登顶）
- **04 生活与热爱 · 播客电台小屋**（ON AIR 灯牌与歌单/环境音联动 + 飘动音符）

## 本地运行

需要 Node.js 20.19 或更新版本。

```bash
npm ci
npm run dev -- --port 5191 --strictPort
```

点击地面或山路行走、拖动环顾，或使用 WASD / 方向键；手机有方向按钮。点击人物可挥手，按空格可轻跳，点击「牛仔帽」可自由切换造型；集齐全部 4 枚足迹徽章后解锁山顶日出微光彩蛋。减少动态效果时使用静态招呼，WebGL 不可用时仍可完整阅读全部内容。

顶部音符打开「小岛随身听」，支持四份网易云歌单按需加载，与环境音互斥；开启播放时电台小屋 ON AIR 灯牌亮起，人物戴上耳机。

## 内容与验证

- `src/terrain.js` & `src/navigation.js`：浮岛高度场、不规则海岸线、盘山小路与坡度限制寻路。
- `src/landmarks.js` & `src/avatar.js`：五处专属 3D 地标与 Q 版陈宵瀚形象（含牛仔帽、头灯、地标动作）。
- `src/portfolio.json` & `src/blog-posts.json`：个人资料、实习、作品、科研方案、旅行地图与博客正文。
- `public/assets/`：本地照片、视频、作品 Logo 与专属插画头图（WebP）。

```bash
npm test
npm run build
npm run test:e2e
```

## 许可

基础漫游架构改写自 [panggungunvibe/island-portfolio](https://github.com/panggungunvibe/island-portfolio)（MIT 许可），原版权声明保留于 `LICENSE`。个人照片、简历、插画与作品资料属于各自权利人。
