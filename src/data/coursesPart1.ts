import { mapChallenge, build, circle } from './practice';
import { CourseArticle } from './courseTypes';

export const COURSES_PART_1: CourseArticle[] = [
  {
    id: 'c01-cde-doremi',
    number: 1,
    practicePrompts: [build('C')],
    level: '绝对零基础',
    title: '彻底搞懂 C D E F G A B 与 Do Re Mi',
    subtitle: '零基础第一课：为什么用 C 当 Do？10 秒记住所有音名、唱名和简谱数字',
    readMinutes: 4,
    silentFriendly: true,
    linkedLessonId: '0-1',
    sections: [
      {
        heading: '1. 为什么大家一会儿说 C，一会儿说 Do，一会儿说 1？',
        paragraphs: [
          '刚重启学乐理时最容易懵的，就是同一个音竟然有三套名字。其实它们指的是完全相同的 7 个音，只是用在不同场合：',
          '· **音名（C D E F G A B）**：音乐世界的国际身份证。写和弦（比如 C、Fm、G7）、调音器、贝斯空弦（E-A-D-G）全都用字母。',
          '· **唱名（Do Re Mi Fa Sol La Si）**：嘴里哼歌用的名字。日本音乐圈和五线谱日常习惯把 C 固定唱作 Do（固定唱名）。',
          '· **简谱数字 / 级数（1 2 3 4 5 6 7）**：最适合扒谱记套路。比如大名鼎鼎的“王道 4-5-3-6”，换任何调套用都成立。',
        ],
        callout: {
          title: '为什么不是 A = Do，而是 C = Do？',
          text: '历史早期音乐家是从小调的 A（La）开始按字母表 A-B-C-D-E-F-G 排的；后来阳光明亮的大调成了流行主角，而大调恰好从第 3 个字母 C 开始，所以 C 就成了 Do（1）！',
        },
        widget: 'note-mapping-table',
      },
      {
        heading: '2. 10 秒死记口诀（完全不用死背）',
        paragraphs: [
          '记住下面 3 个“锚点”，剩下 4 个顺着字母表往右数一秒就能推出来：',
        ],
        bullets: [
          'C = Do（1）：钢琴 2 个黑键左边紧挨着的老大。',
          'F = Fa（4）：中文和唱名“Fa”的拼音首字母刚好就是 F！在 3 个黑键左边。',
          'A = La（6）：英文“A”和“La”发音天生押韵，C 调里最忧郁的关系小调就是 Am。',
          '剩下的 D(Re)、E(Mi) 夹在 C 和 F 中间；G(Sol) 紧挨着 F 右边；B(Si) 在 A 右边。',
        ],
        table: {
          headers: ['音名 (字母)', '唱名 (固定)', '简谱数字', '记忆锚点'],
          rows: [
            ['C', 'Do', '1', '2 黑键左侧（老大/家）'],
            ['D', 'Re', '2', '2 黑键正中间'],
            ['E', 'Mi', '3', '2 黑键右侧'],
            ['F', 'Fa', '4', '3 黑键左侧（首字母 F=Fa）'],
            ['G', 'Sol', '5', 'F 右边一颗（高音谱号地标）'],
            ['A', 'La', '6', '押韵 A=La（国际标准音 440Hz）'],
            ['B', 'Si', '7', '3 黑键最右侧（紧贴下一个 C）'],
          ],
        },
      },
      {
        heading: '3. 什么是「八度（Octave）」？为什么有 C3、C4、C5？',
        paragraphs: [
          '从 C 往右数完 C-D-E-F-G-A-B 这 7 个音，第 8 个音又回到了 C——这就是一个“八度”。听起来像同一个人换了个楼层说话，高度翻倍但味道完全一致。',
          '为了区分具体在钢琴哪一层楼，就在字母后面加数字：钢琴正中间的叫 **C4（中央 C）**，往左低一层是 C3、C2，往右高一层是 C5。电贝斯主要活跃在极低的 **E1 到 G3** 这一层楼。',
        ],
        audioExamples: [
          {
            label: '试听三个八度的 C（C3 → C4 → C5）',
            description: '感受不同楼层但完全融合的“同音感”',
            type: 'notes',
            instrument: 'piano',
            midis: [48, 60, 72],
          },
        ],
      },
    ],
    quizzes: [
      {
        id: 'c01-q1',
        question: '唱名「Fa（4）」和「La（6）」对应的英文字母音名分别是？',
        options: [
          { id: 'fa-la', label: 'F 和 A' },
          { id: 'ga', label: 'G 和 A' },
          { id: 'fb', label: 'F 和 B' },
        ],
        correctId: 'fa-la',
        explanation: 'F 对应 Fa（首字母一致），A 对应 La（尾音押韵），记住这两个锚点就能秒算其余所有音！',
      },
      {
        id: 'c01-q2',
        question: '在钢琴上找到 2 个黑键，紧挨着它们左边那颗白键是什么音？',
        options: [
          { id: 'c', label: 'C（Do）' },
          { id: 'f', label: 'F（Fa）' },
          { id: 'g', label: 'G（Sol）' },
        ],
        correctId: 'c',
        explanation: '2 黑键左边永远是 C（Do），3 黑键左边永远是 F（Fa）。',
      },
      {
        id: 'c01-q3',
        question: '为什么和弦谱里写着 C4 和 C5？数字 4 和 5 代表什么？',
        options: [
          { id: 'oct', label: '代表音高所在的八度楼层（C5 比 C4 高一个八度）' },
          { id: 'finger', label: '代表要用第 4 根和第 5 根手指按' },
        ],
        correctId: 'oct',
        explanation: '数字表示八度编号，C4 是钢琴最核心的“中央 C”。',
      },
    ],
  },
  {
    id: 'c02-semitone-sharps',
    number: 2,
    practicePrompts: [{type:'interval-trainer-lab',quizIntervals:[1,2],label:'分辨半音与全音',hint:'从 C 出发，走一格选 m2，走两格选 M2。黑键也算一格。'},build('G')],
    level: '绝对零基础',
    title: '黑键、半音、全音与 # / b 升降号',
    subtitle: '搞明白 12 个半音的底层逻辑，看懂所有黑键和带 # / b 的和弦',
    readMinutes: 4,
    silentFriendly: true,
    linkedLessonId: '0-2',
    sections: [
      {
        heading: '1. 音乐里的最小刻度：半音（Semitone）与全音（Whole Tone）',
        paragraphs: [
          '把一个八度从 C 到高八度 C 切开，中间（算上白键和黑键）一共有 **12 个等距台阶**，每跨 1 个相邻台阶就叫 **1 个半音**，跨 2 个台阶就叫 **1 个全音**。',
          '· 在 **钢琴** 上：紧挨着的任意两颗键（不管黑白）都差 1 个半音。',
          '· 在 **贝斯** 上：同一根弦上每往右移 **1 品 = 升 1 个半音**，往右移 **2 品 = 升 1 个全音**，比钢琴还直观！',
        ],
        widget: 'piano-half-whole',
      },
      {
        heading: '2. 为什么 E-F 和 B-C 中间没有黑键？',
        paragraphs: [
          '这是新手最常问的问题！因为自然大调音阶的 7 个白键之间，距离本来就不是完全相等的——**E 到 F（Mi 到 Fa）** 和 **B 到 C（Si 到 Do）** 天生就只隔 1 个半音，中间挤不下黑键了！',
          '其余的 C-D、D-E、F-G、G-A、A-B 都隔着 1 个全音（2 个半音），所以中间正好塞进 5 颗黑键。7 颗白键 + 5 颗黑键 = 完整的 12 平均律！',
        ],
        callout: {
          title: '死记一条黄金规律',
          text: '3-4（E-F / Mi-Fa）和 7-1（B-C / Si-Do）天生是半音，中间没黑键！在贝斯上 E 空弦往右挪 1 品就是 F，B 往右挪 1 品就是 C！',
        },
      },
      {
        heading: '3. 什么是 #（升号）和 b（降号）？什么是等音？',
        paragraphs: [
          '· **#（Sharp 升号）**：把原来的音**往右升高 1 个半音**。比如 F# 就是 F 右边的黑键。',
          '· **b（Flat 降号）**：把原来的音**往左降低 1 个半音**。比如 Bb 就是 B 左边的黑键。',
          '因此，每颗黑键都有两个合法名字（叫“等音”）：比如 C 右边的黑键既叫 **C#**，又在 D 左边叫 **Db**，发出的声音完全一模一样！至于什么时候写 C# 什么时候写 Db，取决于这首歌用什么调（第 6 课会讲透）。',
        ],
        table: {
          headers: ['5 颗黑键位置', '升号写法（偏亮调）', '降号写法（偏降号调）', '日系常见出现场景'],
          rows: [
            ['C 与 D 之间', 'C#', 'Db', 'D 大调 7 音 / 终副歌升半音转调'],
            ['D 与 E 之间', 'D#', 'Eb', 'Eb 大调主音 / C 调小三和弦 Cm'],
            ['F 与 G 之间', 'F#', 'Gb', 'G 大调和 D 大调必带的核心黑键'],
            ['G 与 A 之间', 'G#', 'Ab', 'C 调副属 III7（E7）/ 热血 bVI（Ab）'],
            ['A 与 B 之间', 'A#', 'Bb', 'F 大调唯一黑键 / 热血 bVII（Bb）'],
          ],
        },
      },
    ],
    quizzes: [
      {
        id: 'c02-q1',
        question: '如果和弦谱上写着「Bb（降B）」，你在钢琴上应该按哪颗键？',
        options: [
          { id: 'left', label: '白键 B 紧挨着左边的那颗黑键' },
          { id: 'right', label: '白键 B 右边的白键 C' },
        ],
        correctId: 'left',
        explanation: 'b（降号）永远表示往左降低 1 个半音，所以 Bb 就是 B 左边相邻的黑键。',
      },
      {
        id: 'c02-q2',
        question: '在 4 弦贝斯同一根弦上，从 3 品往右移动到 5 品，音高一共升高了多少？',
        options: [
          { id: 'whole', label: '1 个全音（2 个半音）' },
          { id: 'semi', label: '1 个半音' },
          { id: 'oct', label: '1 个八度' },
        ],
        correctId: 'whole',
        explanation: '贝斯上 1 品 = 1 半音，跨 2 品 = 2 半音 = 1 个全音！',
      },
    ],
  },
  {
    id: 'c03-rhythm-beats',
    number: 3,
    practicePrompts: [{...build('C'),label:'一拍一音拼 C 大调',hint:'匀速数两小节，每拍点一个白键。第七拍完成拼调，第八拍唱高音 Do。'}],
    level: '绝对零基础',
    title: '节拍、拍号与节奏型（4/4 拍与音符时值）',
    subtitle: '听懂鼓点怎么数“1-2-3-4”，分清四分、八分、十六分与日偶反拍切分',
    readMinutes: 5,
    silentFriendly: true,
    linkedLessonId: '0-3',
    sections: [
      {
        heading: '1. 拍子、小节、拍号 4/4 与 BPM',
        paragraphs: [
          '听歌时脚不由自主跟着踩的均匀点就是**拍（Beat）**。每分钟踩多少下就是 **BPM**（速度）：坂道抒情曲常见 80–95 BPM，王道 J-Pop 常见 125–145 BPM，Love Live!/指原系元气舞曲和 J-Rock 燃曲常在 148–180 BPM。',
          '谱头写的 **4/4 拍** 意思是：以四分音符为 1 拍，每 **4 拍打包成 1 个小节**（用竖线 `|` 隔开）。流行鼓组最经典的规律是：**第 1、3 拍踩底鼓（咚），第 2、4 拍打军鼓（啪）**——扒歌时只要抓准“咚-啪-咚-啪”，就能稳稳数出小节换和弦的位置！',
        ],
      },
      {
        heading: '2. 一张表看懂所有常见音符时值（切披萨法）',
        paragraphs: [
          '把 1 个 4 拍小节想象成一整张披萨，切得越碎、音符跑得越快：',
        ],
        table: {
          headers: ['音符名称', '占几拍（4/4下）', '1 小节放几个', '日系音乐常见用法'],
          rows: [
            ['全音符 (Whole)', '4 拍', '1 个', '抒情歌慢板长音托底'],
            ['二分音符 (Half)', '2 拍', '2 个', '一小节换 2 个和弦时的骨架'],
            ['四分音符 (Quarter)', '1 拍', '4 个', '标准走路节拍 / 偶像四拍钢琴'],
            ['八分音符 (Eighth)', '0.5 拍', '8 个', 'J-Rock 八分根音推进 / 八度跳动贝斯'],
            ['十六分音符 (16th)', '0.25 拍', '16 个', '丸之内切分律动 / 动漫快歌过门'],
          ],
        },
        widget: 'rhythm-visualizer',
      },
      {
        heading: '3. 什么是「附点」与「切分（反拍抢拍）」？',
        paragraphs: [
          '· **附点（Dotted）**：在音符右边加一个小黑点，代表**把原时值延长一半**（比如附点四分音符 = 1 + 0.5 = 1.5 拍），很多 J-Pop 钢琴伴奏（比如 1.5 + 1.5 + 1 拍）就是靠附点产生向前拉扯的律动感。',
          '· **切分 / 抢拍（Syncopation）**：不老老实实踩在“1、2、3、4”正拍上，而是故意提前半拍落在“反拍（&）”上，这正是日偶舞曲和丸之内都市风让人忍不住晃头的关键！',
        ],
      },
    ],
    quizzes: [
      {
        id: 'c03-q1',
        question: '在 4/4 拍的 J-Rock 歌曲里，贝斯手 1 个小节均匀弹了 8 下根音，这是什么音符？',
        options: [
          { id: '8th', label: '八分音符（每拍 2 下）' },
          { id: '4th', label: '四分音符（每拍 1 下）' },
          { id: '16th', label: '十六分音符（每拍 4 下）' },
        ],
        correctId: '8th',
        explanation: '1 小节有 4 拍，均匀弹 8 下 = 每拍 2 下 = 八分音符！',
      },
      {
        id: 'c03-q2',
        question: '附点四分音符（4/4 拍下）一共占几拍？',
        options: [
          { id: '1.5', label: '1.5 拍（原 1 拍 + 延长一半 0.5 拍）' },
          { id: '2', label: '2 拍' },
          { id: '0.5', label: '0.5 拍' },
        ],
        correctId: '1.5',
        explanation: '附点永远把前面音符的时值拉长 50%，所以 1 拍变 1.5 拍。',
      },
    ],
  },
  {
    id: 'c04-bass-guide',
    number: 4,
    practicePrompts: [mapChallenge('E',1),{type:'interval-trainer-lab',initialKey:'E',quizIntervals:[5,7,12],label:'从 E 找贝斯四度、五度和八度',hint:'在指板上找两点。纯四度选 P4，纯五度选 P5，八度选 P8。'}],
    level: '乐器与识谱',
    title: '4 弦电贝斯完全入门图鉴（空弦与几何记忆法）',
    subtitle: '不用背 52 个格子！用 3 个指板几何图形直接打通整把贝斯',
    readMinutes: 5,
    silentFriendly: true,
    linkedLessonId: '1-2',
    sections: [
      {
        heading: '1. 4 根空弦 E - A - D - G 与“相邻差 5 品”规律',
        paragraphs: [
          '标准 4 弦电贝斯从最粗最低到最细最高分别是 **E1 — A1 — D2 — G2**。在标准乐队总谱（TAB）视图里，**最细的 G 弦画在最上面，最粗的 E 弦画在最下面**（和五线谱“高音在上、低音在下”完全一致！）。',
          '最神奇的规律是：**每往上一根更细的弦，音高刚好升高 5 个半音（纯四度）**！所以粗弦的第 5 品，和上面相邻那根弦的空弦（0 品）发出的声音一模一样！',
        ],
        table: {
          headers: ['弦（自下而上）', '空弦音 (0品)', '常用 1–5 品核心音', '等价同音关系'],
          rows: [
            ['第 4 弦（最粗）', 'E1', '1品=F · 3品=G · 5品=A', 'E 弦 5 品 = A 空弦'],
            ['第 3 弦', 'A1', '2品=B · 3品=C · 5品=D', 'A 弦 5 品 = D 空弦'],
            ['第 2 弦', 'D2', '2品=E · 3品=F · 5品=G', 'D 弦 5 品 = G 空弦'],
            ['第 1 弦（最细）', 'G2', '2品=A · 4品=B · 5品=C', '适合弹高八度与旋律加花'],
          ],
        },
        widget: 'bass-neck-guide',
      },
      {
        heading: '2. 贝斯手最幸福的超能力：3 个全指板通用的“几何手型”',
        paragraphs: [
          '钢琴换调要重新记黑键位置，但**贝斯换调只需要把同一个几何形状整只手左右平移**！背熟下面 3 个手型（标准 TAB 视图 G 在上、E 在下）：',
        ],
        bullets: [
          '🔥 **纯五度（力量加花）= 右移 2 品，上移 1 弦**：例如 C(A3品) → G(D5品)。',
          '⚡ **纯八度（Love Live! 日偶跳音）= 右移 2 品，上移 2 弦**：例如 C(A3品) → 高C(G5品)、F(E1品) → 高F(D3品)。',
          '🌤️ **大三度（明亮和弦内音）= 左移 1 品，上移 1 弦**：例如 C(A3品) → E(D2品)！',
        ],
        callout: {
          title: '实操心法：先吃透 0–5 品黄金区',
          text: '整把贝斯虽然有 20 多个品，但 90% 的 J-Pop / 日偶 / J-Rock 基础根音都集中在 E 弦和 A 弦的 0–5 品！先把这 12 个格子按熟，你就能直接扒大部分歌的贝斯线了。',
        },
      },
      {
        heading: '3. 零乐器 1 分钟指板实战热身',
        paragraphs: [
          '打开手机进入 **「练耳 → 🔇 指板 & 琴键秒定位」** 或 **「工坊 → 自由实验台」**，每天按下面顺序点 3 遍，三天就能形成指板肌肉记忆：',
        ],
        bullets: [
          '在 E 弦上依次按出：0品(E) → 1品(F) → 3品(G) → 5品(A)。',
          '在 A 弦上依次按出：0品(A) → 2品(B) → 3品(C) → 5品(D)。',
          '用“右二上二”练习王道 4-5-3-6 的高八度弹跳：F(E1→D3) → G(E3→D5) → E(E0→D2) → A(A0→G2)！',
        ],
      },
    ],
    quizzes: [
      {
        id: 'c04-q1',
        question: '在标准 4 弦贝斯上，按住最粗的 E 弦第 5 品，发出的音和哪根空弦一模一样？',
        options: [
          { id: 'a', label: 'A 弦空弦（0 品）' },
          { id: 'd', label: 'D 弦空弦（0 品）' },
          { id: 'g', label: 'G 弦空弦（0 品）' },
        ],
        correctId: 'a',
        explanation: '相邻两根弦差 5 品，所以 E 弦 5 品 = 空弦 A！这也是贝斯手常用的手动调音验证法。',
      },
      {
        id: 'c04-q2',
        question: '在标准 TAB 视角（G 弦在上、E 弦在下）中，任意一个根音的高八度怎么找？',
        options: [
          { id: 'r2u2', label: '往右移 2 品，再往上移 2 根弦（右二上二）' },
          { id: 'r2u1', label: '往右移 2 品，再往上移 1 根弦（右二上一）' },
        ],
        correctId: 'r2u2',
        explanation: '右二上二是纯八度（日偶跳音必杀技），右二上一是纯五度！',
      },
    ],
  },
  {
    id: 'c05-staff-complete',
    number: 5,
    practicePrompts: [circle('D'),build('F')],
    level: '乐器与识谱',
    title: '五线谱零基础速通说明书（高音/低音/调号/8vb）',
    subtitle: '告别一个个数线！用 4 个地标音 + 2 句调号口诀轻松读懂钢琴与贝斯谱',
    readMinutes: 6,
    silentFriendly: true,
    linkedLessonId: '6-3',
    sections: [
      {
        heading: '1. 五条线、四个间与“中央 C 桥梁”',
        paragraphs: [
          '五线谱其实是一张**竖着的音高坐标纸**：音符越往高处爬，声音就越高；黑点踩在“线”上和夹在“间”里交替往上走（线 → 间 → 线 → 间 = 钢琴上紧挨着的白键 Do → Re → Mi → Fa）。',
          '钢琴音域太宽，所以把两张五线谱用大括号连在一起叫 **大谱表（Grand Staff）**：上面是 **高音谱表（右手）**，下面是 **低音谱表（左手 & 电贝斯）**。正中间浮空画一条短横线（加线）的就是连接两者的 **中央 C（C4）**！',
        ],
        widget: 'staff-cheat-sheet',
      },
      {
        heading: '2. 千万别从下往上死数！记住 4 个地标音 + 经典口诀',
        paragraphs: [
          '高手识谱从不数线，而是先瞄准地标音再往上下偏移 1～2 格：',
        ],
        table: {
          headers: ['谱表', '核心地标音', '四个间口诀（由下往上）', '五条线口诀（由下往上）'],
          rows: [
            ['高音谱表 (Treble)', '第二线 G4（漩涡中心） + 下加一线 C4', 'F - A - C - E（英文“脸 FACE”）', 'E - G - B - D - F'],
            ['低音谱表 (Bass)', '第四线 F3（两点夹着） + 第二间 C3', 'A - C - E - G（All Cows Eat Grass）', 'G - B - D - F - A'],
          ],
        },
        callout: {
          title: '贝斯手必懂：为什么电贝斯要「8vb 记谱」？',
          text: '电贝斯的真实音高（E1–G2）比钢琴左手还要低一整层楼。如果按真实音高画在低音谱表上，满屏都要画 4～5 条下加线根本看不清！所以全世界约定：**贝斯谱统一高八度写（记成 E2–G3），弹的时候电贝斯自然发出低八度的实音**！',
        },
      },
      {
        heading: '3. 谱头一堆 # 和 b 怎么 3 秒看出是什么大调？',
        paragraphs: [
          '五线谱开头那排升降号叫**调号（Key Signature）**，它的意思是“整首歌里凡是遇到这几个音，自动全升或全降，不用每个音符前面再画一遍”。看调号只用两条秒杀口诀：',
        ],
        bullets: [
          '📈 **升号调口诀：找最右边最后一个升号，往上一格（升半音）就是大调名！**（1升 #F → G 大调；2升 #F #C → D 大调；3升 #F #C #G → A 大调；4升 #F #C #G #D → E 大调）',
          '📉 **降号调口诀：1 个降号直接记 F 大调；2 个及以上，倒数第二个降号直接就是调名！**（2降 Bb Eb → Bb 大调；3降 Bb Eb Ab → Eb 大调；4降 Bb Eb Ab Db → Ab 大调）',
        ],
      },
    ],
    quizzes: [
      {
        id: 'c05-q1',
        question: '低音谱号右边那两个小黑点，正好夹着哪一条线上的什么音？',
        options: [
          { id: 'f3', label: '第四线 F3（Fa）' },
          { id: 'g4', label: '第二线 G4（Sol）' },
          { id: 'c4', label: '下加一线 C4（Do）' },
        ],
        correctId: 'f3',
        explanation: '低音谱号又叫 F 谱号，两点正中间夹的就是第四线 F3；高音谱号又叫 G 谱号，漩涡中心绕着第二线 G4。',
      },
      {
        id: 'c05-q2',
        question: '一首日偶曲的五线谱开头有 2 个降号（Bb、Eb），用口诀 3 秒判断它是什么大调？',
        options: [
          { id: 'bb', label: 'Bb 大调（倒数第二个降号就是 Bb！）' },
          { id: 'eb', label: 'Eb 大调' },
          { id: 'f', label: 'F 大调' },
        ],
        correctId: 'bb',
        explanation: '降号调（2 个及以上）倒数第二个降号直接是调名：Bb、Eb 里倒数第二个是 Bb，所以是 Bb 大调！',
      },
    ],
  },
];
