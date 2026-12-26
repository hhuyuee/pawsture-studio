/* ==========================================================================
   Default Data: Personalized Weekly Plan, Guided Timers, Workout Market & Cat Copy
   ========================================================================== */

const DAY_NAMES = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
const ORDERED_DAYS = [1, 2, 3, 4, 5, 6, 0]; // Mon -> Sun

const TIME_SLOTS = [
  { id: 'morning', label: '早晨 / 上午', range: '06:00 – 12:00', icon: '🌅', startHour: 6, endHour: 12, defaultStart: '08:30', defaultEnd: '09:00' },
  { id: 'noon', label: '午间时段', range: '12:00 – 14:00', icon: '☀️', startHour: 12, endHour: 14, defaultStart: '12:30', defaultEnd: '13:30' },
  { id: 'afternoon', label: '下午时段', range: '14:00 – 18:00', icon: '🌤️', startHour: 14, endHour: 18, defaultStart: '16:00', defaultEnd: '16:30' },
  { id: 'evening', label: '傍晚 / 晚间', range: '18:00 – 22:00', icon: '🌆', startHour: 18, endHour: 22, defaultStart: '18:00', defaultEnd: '19:00' },
  { id: 'night', label: '睡前放松', range: '22:00 – 24:00', icon: '🌙', startHour: 22, endHour: 24, defaultStart: '22:30', defaultEnd: '22:50' },
  { id: 'anytime', label: '全天灵活', range: '任意时间', icon: '⏰', startHour: -1, endHour: -1, defaultStart: '', defaultEnd: '' }
];

const CATEGORIES = {
  pilates: { label: '普拉提私教', icon: '🤸', badge: 'badge-blue' },
  ballet: { label: '芭蕾课', icon: '🦢', badge: 'badge-coral' },
  cardio: { label: '有氧燃脂', icon: '🏃', badge: 'badge-sage' },
  posture: { label: '体态与脊柱', icon: '🧘', badge: 'badge-blue' },
  anaerobic: { label: '无氧塑形', icon: '💪', badge: 'badge-lavender' },
  foot_hip: { label: '足弓与开胯', icon: '🩰', badge: 'badge-amber' },
  stretch: { label: '放松恢复', icon: '🌙', badge: 'badge-neutral' }
};

function getCategoryInfo(cat) {
  if (CATEGORIES[cat]) return CATEGORIES[cat];
  const label = String(cat || '体态训练').trim() || '体态训练';
  return { label, icon: '✨', badge: 'badge-lavender' };
}

function biliSearchUrl(keyword) {
  return `https://search.bilibili.com/all?keyword=${encodeURIComponent(keyword)}&order=click`;
}

const DEFAULT_WEEKLY_PLAN = {
  1: { // 周一
    isRest: false,
    tasks: [
      {
        id: 'mon-cardio',
        slot: 'morning',
        time: '08:30 – 09:00',
        title: '早间有氧 ① · 低冲击走步/户外快走',
        category: 'cardio',
        duration: 30,
        tip: '温和 Zone 2（微微出汗能完整说话），帮助排解周日 90 分钟芭蕾肌群课后的下肢酸痛；起床先喝温水垫两口碳水。',
        videoUrl: biliSearchUrl('Jo姐 30分钟 踏步燃脂 无跳跃'),
        timerPreset: 'countdown-30'
      },
      {
        id: 'mon-noon',
        slot: 'noon',
        time: '12:30',
        title: '工位微拉伸 · 收下巴 + 门框开胸',
        category: 'posture',
        duration: 5,
        tip: '午饭后起身贴墙收出双下巴，释放上午写代码的颈前倾与胸肌紧张。',
        videoUrl: '',
        timerPreset: 'routine-desk'
      },
      {
        id: 'mon-night',
        slot: 'night',
        time: '22:30 – 22:50',
        title: '欧阳春晓 · 足弓训练 + 小腿柔和拉伸',
        category: 'foot_hip',
        duration: 18,
        tip: '光脚练习，感受大脚趾球、小脚趾球、脚跟三点稳稳抓地，不要抠脚趾；给芭蕾与脊柱打好地基。',
        videoUrl: biliSearchUrl('欧阳春晓 足弓训练 4.0'),
        timerPreset: 'countdown-18'
      }
    ]
  },
  2: { // 周二
    isRest: false,
    tasks: [
      {
        id: 'tue-morning',
        slot: 'morning',
        time: '08:40',
        title: '晨起温和唤醒 · 猫牛式与胸椎呼吸',
        category: 'stretch',
        duration: 8,
        tip: '周二中午有私教课，早上不累身体，只用温和呼吸唤醒脊柱纵向延展。',
        videoUrl: '',
        timerPreset: 'countdown-8'
      },
      {
        id: 'tue-pilates',
        slot: 'noon',
        time: '12:30 – 13:30',
        title: '【固定课】普拉提私教（1对1体态矫正）',
        category: 'pilates',
        duration: 60,
        tip: '体态重塑核心阵地！带好 12° S 型侧弯信息，课后把教练布置的 1–2 个家庭作业记在“私教备忘录”里。',
        videoUrl: '',
        timerPreset: 'countdown-60'
      },
      {
        id: 'tue-night',
        slot: 'night',
        time: '22:40',
        title: '普拉提私教作业复盘 + 360° 肋骨呼吸',
        category: 'posture',
        duration: 12,
        tip: '低心率巩固白天学到的骨盆中立位与凹侧呼吸扩展，做完直接准备睡觉。',
        videoUrl: '',
        timerPreset: 'countdown-12'
      }
    ]
  },
  3: { // 周三
    isRest: false,
    tasks: [
      {
        id: 'wed-cardio',
        slot: 'morning',
        time: '08:20 – 08:55',
        title: '早间有氧 ② · Jo姐/帕梅拉低冲击走步操',
        category: 'cardio',
        duration: 35,
        tip: '全程无跑跳护膝护腰，抬头挺胸收腹，把注意力放在肩胛自然下沉。',
        videoUrl: biliSearchUrl('Jo姐 华语歌单 30分钟 有氧'),
        timerPreset: 'countdown-35'
      },
      {
        id: 'wed-ballet',
        slot: 'noon',
        time: '12:30 – 13:00',
        title: '【固定课】芭蕾软开（柔韧延展）',
        category: 'ballet',
        duration: 30,
        tip: '12° 侧弯注意：优先追求脊柱向上拔高、肩胸打开和髋腿柔韧，不硬折腰或强行猛拧脊柱。',
        videoUrl: '',
        timerPreset: 'countdown-30'
      },
      {
        id: 'wed-night',
        slot: 'night',
        time: '22:30 – 22:50',
        title: '欧阳春晓 · 开胯与髋关节灵活训练',
        category: 'foot_hip',
        duration: 18,
        tip: '承接中午芭蕾软开效果翻倍！全程微收核心防止塌腰代偿，左右紧绷度不同时多用呼吸慢慢松开。',
        videoUrl: biliSearchUrl('欧阳春晓 开胯 髋关节'),
        timerPreset: 'countdown-18'
      }
    ]
  },
  4: { // 周四
    isRest: false,
    tasks: [
      {
        id: 'thu-posture',
        slot: 'morning',
        time: '08:30 – 08:55',
        title: '上背体态 + 稳髋核心无氧专项',
        category: 'posture',
        duration: 25,
        tip: '直击程序员驼背与脖子前伸！点击“去计时”直接进入内置分步引导：开胸 → 收下巴 → 靠墙天使 → Y-T-W → 蚌式稳髋 → 臀桥 → 退阶死虫。',
        videoUrl: biliSearchUrl('周六野 斜方肌 驼背 圆肩 10分钟'),
        timerPreset: 'routine-upper'
      },
      {
        id: 'thu-noon',
        slot: 'noon',
        time: '12:30',
        title: '工位 2 分钟防驼背微拉伸',
        category: 'posture',
        duration: 5,
        tip: '缓解午间肩颈发紧，保护颈椎曲度。',
        videoUrl: '',
        timerPreset: 'routine-desk'
      },
      {
        id: 'thu-night',
        slot: 'night',
        time: '22:30 – 22:50',
        title: '欧阳春晓 · 足弓训练 + 侧卧胸椎翻书式',
        category: 'foot_hip',
        duration: 18,
        tip: '胸椎翻书式左右柔和缓慢打开即可，不要猛拽腰椎。',
        videoUrl: biliSearchUrl('欧阳春晓 足弓训练 4.0'),
        timerPreset: 'countdown-18'
      }
    ]
  },
  5: { // 周五
    isRest: false,
    tasks: [
      {
        id: 'fri-cardio',
        slot: 'morning',
        time: '08:20 – 08:55',
        title: '早间有氧 ③ · 快走 / 跑步机爬坡 / 椭圆机',
        category: 'cardio',
        duration: 35,
        tip: '跑步机爬坡建议坡度 4%–6%、速度 4.5–5.5 km/h，不扶扶手，保持平视前方。',
        videoUrl: biliSearchUrl('帕梅拉 30分钟 有氧 无跑跳'),
        timerPreset: 'countdown-35'
      },
      {
        id: 'fri-noon',
        slot: 'noon',
        time: '12:30',
        title: '工位久坐救星 · 髂腰肌与胸肌拉伸',
        category: 'stretch',
        duration: 5,
        tip: '释放一周敲代码带来的髋前侧和胸口发紧。',
        videoUrl: '',
        timerPreset: 'routine-desk'
      },
      {
        id: 'fri-night',
        slot: 'night',
        time: '22:30 – 22:50',
        title: '欧阳春晓 · 开胯训练 + 泡沫轴松解',
        category: 'foot_hip',
        duration: 20,
        tip: '泡沫轴可以滚胸椎上背和大腿前侧，切记不要直接来回滚压腰椎！',
        videoUrl: biliSearchUrl('欧阳春晓 开胯 髋关节'),
        timerPreset: 'countdown-20'
      }
    ]
  },
  6: { // 周六
    isRest: true,
    tasks: [
      {
        id: 'sat-rest',
        slot: 'anytime',
        time: '全天自由',
        title: '主动恢复日 · 轻松散步或彻底躺平',
        category: 'stretch',
        duration: 20,
        tip: '休息也是训练的一部分！给肌肉充分修复时间，明天 10:00 满血上 90 分钟芭蕾肌群课。',
        videoUrl: '',
        timerPreset: 'countdown-20'
      }
    ]
  },
  0: { // 周日
    isRest: false,
    tasks: [
      {
        id: 'sun-ballet',
        slot: 'morning',
        time: '10:00 – 11:30',
        title: '【固定课】芭蕾肌群（腿臀核心控制）',
        category: 'ballet',
        duration: 90,
        tip: '本周强度最高的一节！提前 1 小时吃好碳水+蛋白质早餐，课后多补水与蛋白质。',
        videoUrl: '',
        timerPreset: 'countdown-90'
      },
      {
        id: 'sun-night',
        slot: 'night',
        time: '22:30 – 22:45',
        title: '芭蕾课后下肢深度舒缓 + 足底滚球放松',
        category: 'stretch',
        duration: 15,
        tip: '重点拉伸小腿腓肠肌、比目鱼肌和髋屈肌，第二天走路不酸痛。',
        videoUrl: biliSearchUrl('芭蕾 课后 拉伸 小腿 放松'),
        timerPreset: 'countdown-15'
      }
    ]
  }
};

/* Built-in Guided Interval Routines */
const GUIDED_ROUTINES = [
  {
    id: 'routine-upper',
    name: '上背体态 & 颈肩归位',
    tag: '驼背/头前伸专项 · 约 12 分钟',
    steps: [
      { name: '门框开胸拉伸（左侧）', seconds: 30, rest: 8, cue: '大臂与肩平齐抵门框，身体轻前倾，感受胸前拉伸，不耸肩。' },
      { name: '门框开胸拉伸（右侧）', seconds: 30, rest: 10, cue: '保持自然呼吸，感受右侧胸大肌缓慢展开。' },
      { name: '靠墙收下巴（第 1 组）', seconds: 45, rest: 15, cue: '后脑勺、上背、臀部贴墙，水平向后收出双下巴，每次停 3–5 秒再放松。' },
      { name: '靠墙收下巴（第 2 组）', seconds: 45, rest: 15, cue: '不要低头或仰头，保持眼睛平视正前方。' },
      { name: '靠墙天使（第 1 组）', seconds: 45, rest: 20, cue: '手臂贴墙缓慢上下滑动，腰背轻收核心不刻意顶腰，全程沉肩。' },
      { name: '靠墙天使（第 2 组）', seconds: 45, rest: 20, cue: '动作越慢越有效，感受中下斜方肌微微发酸。' },
      { name: '站姿 Y-T-W 字母操（第 1 组）', seconds: 45, rest: 15, cue: '微屈膝俯身或直立，用肩胛骨向后下方夹紧，而不是甩手臂。' },
      { name: '站姿 Y-T-W 字母操（第 2 组）', seconds: 45, rest: 15, cue: '脖子拉长远离肩膀，呼气发力夹背。' },
      { name: '温和抱肩放松呼吸', seconds: 30, rest: 0, cue: '双臂轻抱自己，深吸气扩开后背，慢呼气彻底放松肩颈。' }
    ]
  },
  {
    id: 'routine-core',
    name: '稳髋 & 脊柱中立核心',
    tag: '开胯搭档 · 12° S弯友好 · 约 11 分钟',
    steps: [
      { name: '侧卧蚌式开合（左侧）', seconds: 40, rest: 10, cue: '骨盆垂直垫面不向后倒，呼气用臀部外侧（臀中肌）打开膝盖。' },
      { name: '侧卧蚌式开合（右侧）', seconds: 40, rest: 15, cue: '双脚脚跟紧贴，动作控制稳定不借腰力。' },
      { name: '臀桥（第 1 组）', seconds: 45, rest: 15, cue: '呼气夹臀抬起，肩髋膝成斜直线，绝不顶腰！' },
      { name: '臀桥（第 2 组）', seconds: 45, rest: 15, cue: '脚跟发力踩稳，顶端停顿 1 秒感受臀大肌发力。' },
      { name: '退阶死虫式（第 1 组）', seconds: 45, rest: 15, cue: '仰卧腰背轻压垫面不悬空，呼气缓慢单腿前伸滑动，左右交替。' },
      { name: '退阶死虫式（第 2 组）', seconds: 45, rest: 15, cue: '如果腰开始拱起就减小伸腿幅度，保护腰椎第一。' },
      { name: '鸟狗式脊柱延展（第 1 组）', seconds: 45, rest: 15, cue: '四足支撑，对侧手脚向前后“拉长”，不要把腿踢太高导致塌腰。' },
      { name: '婴儿式脊柱舒缓', seconds: 40, rest: 0, cue: '臀部坐向脚跟，手臂向前延伸，柔和深呼吸 5 次。' }
    ]
  },
  {
    id: 'routine-desk',
    name: '工位 2 分钟防驼背急救',
    tag: '程序员写代码间隙专属',
    steps: [
      { name: '立姿靠墙收下巴', seconds: 40, rest: 5, cue: '离开屏幕！水平向后收回下巴，拉伸紧张的枕下肌群。' },
      { name: '门框 / 扩胸伸展', seconds: 40, rest: 5, cue: '双手背后轻扣或扶门框，缓慢打开胸腔，顺畅呼吸。' },
      { name: '肩胛下沉 & 颈侧拉伸', seconds: 40, rest: 0, cue: '左右各 20 秒轻柔侧倾头部，不要用力硬掰脖子。' }
    ]
  }
];

/* Curated Workout Market (运动市场 · 高赞视频学习库) */
const DEFAULT_MARKET_ITEMS = [
  // 足弓与开胯
  {
    id: 'mk-oy-arch',
    title: '欧阳春晓 · 足弓训练（足弓 4.0 / 重建足底力线）',
    creator: '欧阳春晓 Aurora',
    category: 'foot_hip',
    duration: 15,
    difficulty: '入门小白',
    beginnerFriendly: true,
    noJump: true,
    target: '足底内肌 · 脚踝稳定 · 腿型力线',
    desc: '你正在练的王牌足弓课！改善扁平足/足底塌陷，打牢芭蕾立半脚尖与站姿平衡地基。',
    safety: '睡前 22:30 光脚练极佳，专注足底三点抓地，避免脚趾过度蜷曲抽筋。',
    url: biliSearchUrl('欧阳春晓 足弓训练 4.0'),
    recommendedSlot: 'night'
  },
  {
    id: 'mk-oy-hip',
    title: '欧阳春晓 · 开胯与髋关节灵活度跟练',
    creator: '欧阳春晓 Aurora',
    category: 'foot_hip',
    duration: 18,
    difficulty: '入门小白',
    beginnerFriendly: true,
    noJump: true,
    target: '髋屈肌 · 骨盆灵活 · 芭蕾外开',
    desc: '针对久坐程序员紧绷髋部的经典跟练，和周三芭蕾软开绝配。',
    safety: '12° S弯注意：全程微收腹部不塌腰，感受肌肉酸胀而非关节刺痛，左右较紧一侧勿硬压。',
    url: biliSearchUrl('欧阳春晓 开胯 髋关节'),
    recommendedSlot: 'night'
  },
  {
    id: 'mk-oy-trio',
    title: '欧阳春晓 · 体态矫正三件套合集（足弓+骨盆+体态）',
    creator: '欧阳春晓 / B站高赞合集',
    category: 'foot_hip',
    duration: 22,
    difficulty: '入门小白',
    beginnerFriendly: true,
    noJump: true,
    target: '全下肢力线 · 骨盆中立',
    desc: 'B站百万播放网友自用串联版，适合周末或晚间一站式全身校准。',
    safety: '跟练时保持脊柱向上拔长，有不对称发力感时适当放慢速度。',
    url: biliSearchUrl('欧阳春晓 体态矫正三件套 足弓 骨盆'),
    recommendedSlot: 'night'
  },

  // 有氧燃脂
  {
    id: 'mk-jo-5000',
    title: 'Jo姐 (growwithjo) · 30分钟 5000 步室内踏步有氧',
    creator: 'growwithjo · B站高赞跟练',
    category: 'cardio',
    duration: 30,
    difficulty: '入门小白',
    beginnerFriendly: true,
    noJump: true,
    target: '心肺耐力 · 全身温和燃脂',
    desc: '无跑跳、无深蹲、膝盖与脊柱极度友好的室内走步天花板，早上 8 点踩点超容易坚持！',
    safety: '全程挺胸平视屏幕，保持 Zone 2 微喘可说话状态，不追求疯狂暴汗。',
    url: biliSearchUrl('Jo姐 30分钟 踏步燃脂 无跳跃'),
    recommendedSlot: 'morning'
  },
  {
    id: 'mk-jo-cpop',
    title: 'Jo姐 × 华语/K-pop 歌单 · 30分钟快乐走步燃脂',
    creator: 'B站高赞配乐二创',
    category: 'cardio',
    duration: 30,
    difficulty: '入门小白',
    beginnerFriendly: true,
    noJump: true,
    target: '快乐有氧 · 提神减压',
    desc: '搭配周杰伦、蔡依林或 K-pop 热门歌单卡点踩步，治好“运动无聊症”，程序员早起唤醒神器。',
    safety: '穿缓震运动鞋在瑜伽垫或木地板上练，保护足弓与踝关节。',
    url: biliSearchUrl('Jo姐 华语歌单 30分钟 有氧'),
    recommendedSlot: 'morning'
  },
  {
    id: 'mk-pamela-nojump',
    title: '帕梅拉 · 20/30分钟无跳跃低冲击有氧操',
    creator: 'Pamela Reif 帕梅拉',
    category: 'cardio',
    duration: 25,
    difficulty: '轻进阶',
    beginnerFriendly: true,
    noJump: true,
    target: '全身心肺 · 下肢肌耐力',
    desc: '动作干脆利落、节奏感强，适合练完 2–3 周 Jo 姐后进阶提升早间有氧效率。',
    safety: '遇到深蹲/俯身动作一定收紧腹部护腰，不勉强跟速度。',
    url: biliSearchUrl('帕梅拉 30分钟 有氧 无跑跳'),
    recommendedSlot: 'morning'
  },
  {
    id: 'mk-incline-walk',
    title: '跑步机爬坡 & 户外 Zone 2 科学快走姿势教学',
    creator: 'B站高赞跑步机爬坡教程',
    category: 'cardio',
    duration: 35,
    difficulty: '入门小白',
    beginnerFriendly: true,
    noJump: true,
    target: '心肺基础 · 臀腿后链激活',
    desc: '健身房爬坡黄金公式（坡度 4%–8%，速度 4.5–5.5），不伤膝盖、顺带练翘臀。',
    safety: '切记不要耸肩扶死扶手！双手自然摆臂，保持脊柱中立微前倾。',
    url: biliSearchUrl('跑步机爬坡 正确姿势 新手'),
    recommendedSlot: 'morning'
  },

  // 无氧塑形
  {
    id: 'mk-band-back',
    title: '弹力带美背抗阻无氧 · 划船/面拉/改善圆肩驼背',
    creator: 'B站高赞弹力带教程',
    category: 'anaerobic',
    duration: 15,
    difficulty: '入门小白',
    beginnerFriendly: true,
    noJump: true,
    target: '中下斜方肌 · 菱形肌 · 背阔肌',
    desc: '一条轻阻力弹力带就能在家做的无氧练背！把无力的后背练强，才能从根本拉直驼背。',
    safety: '从 10–15 磅轻阻力开始，发力时呼气夹紧肩胛骨，避免脖子代偿发酸。',
    url: biliSearchUrl('弹力带 练背 改善驼背 15分钟'),
    recommendedSlot: 'morning'
  },
  {
    id: 'mk-core-deadbug',
    title: '核心保姆级无氧激活 · 死虫式 & 臀桥精准发力',
    creator: 'B站高赞核心教学',
    category: 'anaerobic',
    duration: 12,
    difficulty: '入门小白',
    beginnerFriendly: true,
    noJump: true,
    target: '腹横肌 · 多裂肌 · 臀大肌',
    desc: '零卷腹、零脖子痛！专治久坐核心失忆与腰痛，建立强壮的脊柱“天然护腰”。',
    safety: '非常适合轻度脊柱侧弯的对称核心稳定练习，全程保持腰部轻压垫面。',
    url: biliSearchUrl('死虫 臀桥 核心激活 新手教学'),
    recommendedSlot: 'morning'
  },
  {
    id: 'mk-glute-med',
    title: '臀中肌稳髋无氧训练 · 侧卧蚌式 + 弹力带侧步',
    creator: 'B站高赞臀中肌教程',
    category: 'anaerobic',
    duration: 12,
    difficulty: '入门小白',
    beginnerFriendly: true,
    noJump: true,
    target: '臀中肌 · 骨盆侧向稳定',
    desc: '“开胯”的黄金无氧搭档！稳住骨盆减少腰椎侧弯代偿，同时让芭蕾单腿站立更稳。',
    safety: '感受屁股侧面凹陷处发酸，而不是大腿前侧酸。',
    url: biliSearchUrl('臀中肌 训练 蚌式 稳髋'),
    recommendedSlot: 'morning'
  },
  {
    id: 'mk-oy-back',
    title: '欧阳春晓 · 经典直角肩少女背无氧塑形',
    creator: '欧阳春晓 Aurora',
    category: 'anaerobic',
    duration: 12,
    difficulty: '轻进阶',
    beginnerFriendly: true,
    noJump: true,
    target: '肩背线条 · 手臂后侧 · 上背耐力',
    desc: '纯徒手或握两瓶矿泉水即可跟练，打造清薄优雅的芭蕾感肩背线条。',
    safety: '酸胀时立刻检查自己有没有耸肩或顶肋骨，动作宁慢勿快。',
    url: biliSearchUrl('欧阳春晓 少女背 直角肩 纯跟练'),
    recommendedSlot: 'morning'
  },
  {
    id: 'mk-dumbbell-back',
    title: '新手小哑铃上肢与背部塑形（1–2kg 居家无氧）',
    creator: 'B站高赞居家哑铃课',
    category: 'anaerobic',
    duration: 15,
    difficulty: '轻进阶',
    beginnerFriendly: true,
    noJump: true,
    target: '背部肌群 · 手臂紧致 · 代谢提升',
    desc: '当你徒手练背 3–4 周觉得轻松后，用一对 1–2kg 小哑铃开启系统抗阻进阶。',
    safety: '全程对称发力、镜前检查双肩等高，避免盲目上大重量。',
    url: biliSearchUrl('新手 小哑铃 练背 塑形 15分钟'),
    recommendedSlot: 'morning'
  },

  // 体态与脊柱专项
  {
    id: 'mk-zoey-trap',
    title: '周六野 Zoey · 10分钟改善斜方肌、圆肩驼背与头前伸',
    creator: '周六野 Zoey',
    category: 'posture',
    duration: 10,
    difficulty: '入门小白',
    beginnerFriendly: true,
    noJump: true,
    target: '上斜方肌放松 · 颈肩归位',
    desc: 'B站现象级千万播放体态神课！特别适合写代码一整天后做肩颈松解。',
    safety: '动作温和舒缓，做完脖子立竿见影轻松，可安排在周四早或晚间。',
    url: biliSearchUrl('周六野 斜方肌 10分钟 纯跟练'),
    recommendedSlot: 'night'
  },
  {
    id: 'mk-zoey-wing',
    title: '周六野 Zoey · 20分钟矫正圆肩驼背与翼状肩胛',
    creator: '周六野 Zoey',
    category: 'posture',
    duration: 20,
    difficulty: '入门小白',
    beginnerFriendly: true,
    noJump: true,
    target: '前锯肌 · 菱形肌 · 胸椎展开',
    desc: '结合松解与上背强化，完整覆盖程序员上交叉体态问题，讲解温柔清晰。',
    safety: '俯卧背起动作不需要抬太高，重点在胸椎延展而非折腰。',
    url: biliSearchUrl('周六野 20分钟 驼背 圆肩 翼状肩胛'),
    recommendedSlot: 'morning'
  },
  {
    id: 'mk-scoliosis-guide',
    title: '轻度脊柱侧弯日常呼吸、睡姿与体态自救科普',
    creator: '叔贵 / 运动康复科普',
    category: 'posture',
    duration: 15,
    difficulty: '入门小白',
    beginnerFriendly: true,
    noJump: true,
    target: '脊柱认知 · 呼吸模式 · 日常避坑',
    desc: '帮你彻底搞懂 12° 轻度 S 型侧弯的日常坐姿、背包习惯、避坑动作与呼吸发力原理。',
    safety: '科普学习类视频，具体单侧矫正动作仍以周二普拉提私教面对面评估为准。',
    url: biliSearchUrl('叔贵 脊柱侧弯 改善 体态'),
    recommendedSlot: 'noon'
  },

  // 拉伸放松
  {
    id: 'mk-ballet-stretch',
    title: '芭蕾形体课后下肢舒缓 & 睡前全身放松拉伸',
    creator: 'B站高赞拉伸跟练',
    category: 'stretch',
    duration: 15,
    difficulty: '入门小白',
    beginnerFriendly: true,
    noJump: true,
    target: '小腿 · 腘绳肌 · 髋屈肌 · 助眠',
    desc: '专为周日 90 分钟芭蕾肌群课后与加班夜晚设计，边拉边听轻音乐直接入睡。',
    safety: '全程轻柔呼吸，拉伸感控制在 6/10 分即可，不硬压弹震。',
    url: biliSearchUrl('睡前 15分钟 全身拉伸 助眠 放松'),
    recommendedSlot: 'night'
  }
];

const CAT_MESSAGES = {
  zero: [
    '浪浪在太空舱眯眼盯你：今天还没交作业呢，先把脊柱拉直动起来！',
    '浪浪和波波双猫巡检中：再忙也要给身体留 15 分钟呀，快挑一项开练～',
    '浪浪严肃监督：脖子又往屏幕凑了吧？起身动一动，本喵验收！'
  ],
  partial: [
    '波波挥舞绿逗猫棒打气：今天已经打卡一半啦，把剩下的优雅收尾吧！',
    '波波翻肚皮为你加油：节奏超稳！记得动作慢一点、呼吸别憋气哦～'
  ],
  allDone: [
    '浪浪冰蓝大眼亮晶晶点赞：今日计划 100% 达成！你的体态正在悄悄变挺拔 ✨',
    '双猫集体好评！今日份的自律已经刻进骨子里，今晚好好睡觉长肌肉～'
  ],
  rest: [
    '浪浪 & 波波批准今日为“充能恢复日”！好好拉伸散步，为明天的训练蓄满电。'
  ]
};
