import { TRAIL } from "./terrain.js";

const trailMid = TRAIL[Math.floor(TRAIL.length * 0.34)];

// Collectible Curiosity Sparks & Skill Constellations — strictly grounded in portfolio.json facts.
export const CURIOSITY_SPARKS = [
  {
    id: "climbing-hold",
    title: "岩壁上的下一步",
    note: "每次在岩壁上卡住，都会重新观察脚点与重心——不必急着看到终点，先稳稳抓住下一步就够了。",
    position: [-7.2, -0.8],
  },
  {
    id: "podcast-hours",
    title: "251 小时 13 分钟",
    note: "通勤、散步和训练时的声音陪伴记录——听商业思考，也听生动松弛的人生闲谈。",
    position: [7.2, -1.2],
  },
  {
    id: "donghouding-sunrise",
    title: "周五夜爬东猴顶",
    note: "2026 年 8 月下班后临时背起包出发，头灯只照亮脚前一小块路，走到天光破晓站在云海之上。",
    position: [Number(trailMid.x.toFixed(2)), Number(trailMid.z.toFixed(2))],
  },
  {
    id: "sihuhe-fieldwork",
    title: "368 份田野问卷",
    note: "在怀柔四渡河村实地访谈农户与返乡青年，用 Coze 和 RAG 把乡村直播需求拆解成能直接照做的方案。",
    position: [2.2, -8.3],
  },
  {
    id: "steady-motto",
    title: "世界动荡，我不摇晃",
    note: "坐在浮岛南边悬崖木台上听风看云，提醒自己保持清醒、不慌不忙地往前走。",
    position: [0.4, 9.6],
  },
  {
    id: "xilingol-sunset",
    title: "驶向锡林郭勒草原",
    note: "2026 年 7 月从北京自驾进草原，云从蓝紫烧成橙红，只想赶在夜色落下来前再多走几步。",
    position: [-5.1, 6.1],
  },
  {
    id: "vibe-coding-desk",
    title: "把奇思妙想写成工具",
    note: "一旦遇到工作或生活里的小麻烦，总想用 AI 造个轻巧趁手的工具解决它——Mine、Orbito 与这座小岛都是这样长出来的。",
    position: [-2.4, 0.8],
  },
  {
    id: "audience-seat",
    title: "喜欢坐在观众席里",
    note: "总喜欢跑去喜剧和脱口秀现场，坐在暗下来的观众席里，与陌生人一起大笑、记住鲜活的表达。",
    position: [3.8, 3.3],
  },
];

export const SKILL_CONSTELLATIONS = [
  {
    id: "ai-product",
    name: "AI 产品与评估星座",
    color: "#7dd3c8",
    summary: "从 0 到 1 搭建对话质量评估体系、版本诊断与自动化 Skill 流程。",
    stars: [
      { x: 96, y: 84, label: "对话评估口径" },
      { x: 158, y: 54, label: "汀灵智能实习" },
      { x: 214, y: 92, label: "Teeni 分析套件" },
      { x: 174, y: 140, label: "Coze RAG 工作流" },
    ],
  },
  {
    id: "vibe-coding",
    name: "Vibe Coding 星座",
    color: "#f2c16b",
    summary: "用 React / Next.js / Three.js / Express 把想法做成真实可用的工具。",
    stars: [
      { x: 330, y: 66, label: "Mine 创作台" },
      { x: 398, y: 48, label: "Orbito PWA" },
      { x: 432, y: 108, label: "Offer Atlas" },
      { x: 356, y: 126, label: "网申助手 & 宵瀚浮屿" },
    ],
  },
  {
    id: "business-audit",
    name: "商业与财务星座",
    color: "#8ab8e6",
    summary: "北京语言大学会计硕士，连接审计底稿、三维财务建模与海外达人增长。",
    stars: [
      { x: 112, y: 230, label: "致同审计底稿" },
      { x: 184, y: 204, label: "E 小伴三维财报" },
      { x: 232, y: 256, label: "梨源记盈利测算" },
      { x: 146, y: 280, label: "58 同城海外增长" },
    ],
  },
  {
    id: "field-curiosity",
    name: "田野与生活星座",
    color: "#f09d84",
    summary: "2000+ 问卷实证、四次徒步与五座城市出发，持续向真实世界提问。",
    stars: [
      { x: 312, y: 208, label: "东猴顶夜爬" },
      { x: 404, y: 186, label: "智播兴农田野" },
      { x: 446, y: 248, label: "2000+ 问卷研究" },
      { x: 364, y: 278, label: "攀岩 · 播客 · 脱口秀" },
    ],
  },
];
