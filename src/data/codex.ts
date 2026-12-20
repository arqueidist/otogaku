import { GrooveStyle, KeyId } from '../theory';

export interface CodexDemo {
  type: 'notes' | 'chord' | 'progression';
  instrument?: 'piano' | 'bass';
  midis?: number[];
  bars?: string[];
  keyId?: KeyId;
  style?: GrooveStyle;
  bpm?: number;
}

export interface CodexEntry {
  id: string;
  title: string;
  category: '基础手感' | '贝斯律动' | '日系和声' | '扒谱与识谱';
  oneLiner: string;
  jpopVibe: string;
  cheatSheet: string;
  demo: CodexDemo;
}

export const CODEX_ENTRIES: readonly CodexEntry[] = [
  {
    id: 'pitch-octave',
    title: '音高与八度（同名的双胞胎）',
    category: '基础手感',
    oneLiner: '每隔 12 个半音就会回到同一个音名，听起来像“一模一样，只是高了一层楼”。',
    jpopVibe: '日偶副歌里女生高八度和贝斯低八度同时响起，靠的就是八度的天然融合感。',
    cheatSheet: '扒谱时就算不确定具体在第几个八度，先找准音名（Pitch Class）就算抓对了一大半！',
    demo: { type: 'notes', instrument: 'piano', midis: [48, 60, 72] },
  },
  {
    id: 'piano-landmarks',
    title: '钢琴黑键路标（2黑 + 3黑）',
    category: '基础手感',
    oneLiner: '钢琴键盘靠黑键分组认路：2 个黑键左边紧挨着 C（Do），3 个黑键左边紧挨着 F（Fa）。',
    jpopVibe: '所有 J-Pop 钢琴前奏再花哨，左手落脚点都离不开这两个路标。',
    cheatSheet: '不用从头数 Do Re Mi！一眼扫到“2黑键左白键”就是 C，“3黑键左白键”就是 F。',
    demo: { type: 'notes', instrument: 'piano', midis: [60, 65, 67, 72] },
  },
  {
    id: 'bass-open-strings',
    title: '4 弦贝斯空弦 E-A-D-G',
    category: '贝斯律动',
    oneLiner: '从最粗的弦到最细的弦分别是 E、A、D、G，每相邻两根弦刚好相差 5 品（纯四度）。',
    jpopVibe: 'J-Rock 乐队最爱用 E 弦和 A 弦空弦轰出沉稳的低音地基。',
    cheatSheet: '记口诀“粗弦 E 垫底，相邻差 5 品”：E 弦 5 品就是 A，A 弦 5 品就是 D，D 弦 5 品就是 G。',
    demo: { type: 'notes', instrument: 'bass', midis: [28, 33, 38, 43] },
  },
  {
    id: 'tonic-home',
    title: '主音与“回家感”（定调第一步）',
    category: '基础手感',
    oneLiner: '每首歌里都有一个最稳、停在上面最像“故事讲完了”的音，它就是主音（1级 / Tonic）。',
    jpopVibe: '不管是 Love Live! 元气主打还是乃木坂抒情曲，副歌最后一句往往稳稳落回主音。',
    cheatSheet: '扒歌第一步：跟着副歌结尾哼出那个最舒服的收尾长音，在键盘上挨个按，重合的那个就是这首歌的调！',
    demo: { type: 'notes', instrument: 'piano', midis: [67, 65, 64, 62, 60] },
  },
  {
    id: 'major-scale',
    title: '大调音阶（全全半全全全半）',
    category: '基础手感',
    oneLiner: '大调音阶就是熟悉的 Do-Re-Mi-Fa-Sol-La-Si，7 个音像阶梯一样构成明亮欢快的底色。',
    jpopVibe: '90% 以上元气日偶曲和动画 OP 的旋律，几乎全踩在这 7 个大调音阶音里。',
    cheatSheet: '定好调后，只试这 7 个调内音，猜中副歌旋律和贝斯根音的概率立刻飙升。',
    demo: { type: 'notes', instrument: 'piano', midis: [60, 62, 64, 65, 67, 69, 71, 72] },
  },
  {
    id: 'eighth-bass-drive',
    title: 'J-Rock 八分音符根音推进',
    category: '贝斯律动',
    oneLiner: '一小节均匀弹 8 下（哒哒哒哒 哒哒哒哒），像发动机一样把整首歌往前推。',
    jpopVibe: '动漫燃曲、摇滚乐队和樱坂系酷飒曲风最经典的贝斯打底手法。',
    cheatSheet: '听 J-Rock 扒贝斯时，先别数它弹了几下，专心听“每小节第一拍低音换去了哪”。',
    demo: { type: 'progression', bars: ['IV', 'V', 'vi', 'vi'], keyId: 'C', style: 'jrock-eighth', bpm: 146 },
  },
  {
    id: 'octave-bass',
    title: '日偶灵魂：八度跳动贝斯',
    category: '贝斯律动',
    oneLiner: '在低音根音和高八度之间“低-高-低-高”来回弹跳，瞬间产生想挥荧光棒的跃动感。',
    jpopVibe: 'Love Live! 和指原系（=LOVE / ≠ME）元气舞曲的标志性低音律动！',
    cheatSheet: '在标准贝斯指板（G在上、E在下）上，任意根音往“右移 2 品、上移 2 弦”就是它的高八度！',
    demo: { type: 'progression', bars: ['IV', 'V', 'iii', 'vi'], keyId: 'C', style: 'idol-octave', bpm: 152 },
  },
  {
    id: 'core-intervals',
    title: '扒谱必听三音程（大三/纯五/八度）',
    category: '基础手感',
    oneLiner: '音程是两个音之间的“距离感”：大三度明亮、纯五度像太空英雄般空旷有力、八度最融合。',
    jpopVibe: '贝斯过门最爱从根音跳到五度（右二上一），副歌旋律开头常直接向上大跳五度或八度。',
    cheatSheet: '贝斯指板上“右 2 品、上 1 弦”永远是纯五度，不用算音名闭眼都能按准。',
    demo: { type: 'notes', instrument: 'piano', midis: [60, 64, 60, 67, 60, 72] },
  },
  {
    id: 'major-minor-triads',
    title: '大三和弦 vs 小三和弦',
    category: '日系和声',
    oneLiner: '三个音叠在一起构成和弦：大三和弦像大晴天（阳光开阔），小三和弦像傍晚细雨（温柔忧郁）。',
    jpopVibe: '大三撑起偶像曲的灿烂副歌，小三（尤其是 vi 级和 iii 级）负责青春酸涩感。',
    cheatSheet: '钢琴上“隔一个白键按一个”（如 C-E-G）就是三和弦；只把中间那个音降半音，晴天秒变阴天！',
    demo: { type: 'chord', instrument: 'piano', midis: [60, 64, 67] },
  },
  {
    id: 'degree-thinking',
    title: '级数思维（1-2-3-4-5-6 通用密码）',
    category: '日系和声',
    oneLiner: '不死记 C/F/G，而是把当前调的 7 个音编成 1～7 号——换了调，情绪和功能一模一样！',
    jpopVibe: '日系音乐人聊歌都直接说“4536”“6451”，因为无论男声女声怎么升降调，套路不变。',
    cheatSheet: '记住 1/4/5 是大三和弦（阳光），2/3/6 是小三和弦（抒情），扒歌先写级数再套调名！',
    demo: { type: 'progression', bars: ['I', 'IV', 'V', 'I'], keyId: 'C', style: 'royal-drive', bpm: 128 },
  },
  {
    id: 'royal-road-4536',
    title: '王道进行（4-5-3-6 / IV-V-iii-vi）',
    category: '日系和声',
    oneLiner: '日本流行乐最具代表性的“黄金副歌进行”：上扬、期待、微酸、情绪绽放一气呵成。',
    jpopVibe: '从 Love Live! 到乃木坂、=LOVE、动漫神曲，几乎每张专辑里都能听见它的身影。',
    cheatSheet: '听觉锚点：贝斯先往上走一步（4→5），再往下落到 3，最后上到 6（4-5-3-6）。',
    demo: { type: 'progression', bars: ['IV', 'V', 'iii', 'vi'], keyId: 'C', style: 'royal-drive', bpm: 138 },
  },
  {
    id: 'komuro-6451',
    title: '小室进行（6-4-5-1 / vi-IV-V-I）',
    category: '日系和声',
    oneLiner: '从小调的忧郁 6 级出发，经过 4、5 级蓄力冲向灿烂的 1 级，既有疾走感又有逆转爽感。',
    jpopVibe: 'J-Rock、二次元燃曲和指原系疾走主打曲的超级常客！',
    cheatSheet: '听觉锚点：副歌第一拍偏酷、偏燃的小和弦起手（6），然后落低到 4 再一路爬坡 4→5→1。',
    demo: { type: 'progression', bars: ['vi', 'IV', 'V', 'I'], keyId: 'C', style: 'jrock-eighth', bpm: 148 },
  },
  {
    id: 'canon-slash-bass',
    title: '卡农进行与下行贝斯线（分数和弦）',
    category: '日系和声',
    oneLiner: '用分数和弦（如 V/VII、I/III）让贝斯像下楼梯一样“1-7-6-5-4-3-2-5”丝滑往下走。',
    jpopVibe: '坂道系毕业单曲、催泪中板抒情歌与王道动漫 ED 最经典的温暖流动感。',
    cheatSheet: '当你听到贝斯一步一个脚印往下走（1→7→6→5），第二个音 7 下面十有八九配的是 V/VII！',
    demo: { type: 'progression', bars: ['I', 'V/VII', 'vi', 'iii/V'], keyId: 'C', style: 'sakamichi-ballad', bpm: 96 },
  },
  {
    id: 'sakamichi-ivm',
    title: '坂道泪腺开关：小四级（IVm）',
    category: '日系和声',
    oneLiner: '本来阳光的大四级（IV）突然变成小三和弦（IVm），像笑着笑着眼眶突然一酸。',
    jpopVibe: '乃木坂46 / 樱坂46 / 日向坂46 抒情副歌和怀旧日系流行歌的绝杀催泪弹！',
    cheatSheet: '听觉锚点：贝斯停在 4 级没动，但上面的钢琴色彩突然从亮变暗、带出一丝怀旧的酸楚，就是 IV → IVm！',
    demo: { type: 'progression', bars: ['I', 'IV', 'IVm', 'I'], keyId: 'C', style: 'sakamichi-ballad', bpm: 90 },
  },
  {
    id: 'secondary-dominant',
    title: '副属和弦（III7 → vi 的强力拉扯）',
    category: '日系和声',
    oneLiner: '把原本温柔的小三级（iii）改成带推力的大属七和弦（III7），狠狠把耳朵拉向 vi 级。',
    jpopVibe: '几乎所有高情绪日系王道副歌（4-5-III7-6）里，那一下“心头一紧”的抓耳感就是它！',
    cheatSheet: '在 4-5-3-6 里如果觉得第 3 小节特别亮、特别抓心，把 iii 换成 III7 就对了。',
    demo: { type: 'progression', bars: ['IV', 'V', 'III7', 'vi'], keyId: 'C', style: 'royal-drive', bpm: 136 },
  },
  {
    id: 'marunouchi-groove',
    title: '丸之内进行（IVmaj7-III7-vi7-I7）',
    category: '日系和声',
    oneLiner: '把王道骨架升级成爵士七和弦，瞬间变得时髦、都会、微醺又抓耳。',
    jpopVibe: '现代 J-Pop、City Pop、夜晚系 J-Rock 和时尚风格偶像单曲的头号招牌进行。',
    cheatSheet: '听觉锚点：整体带有轻微摇摆律动、和弦听起来“毛茸茸的很高级”，第 4 小节结尾带一点点蓝调推力（I7）。',
    demo: { type: 'progression', bars: ['IVmaj7', 'III7', 'vi7', 'I7'], keyId: 'C', style: 'marunouchi-groove', bpm: 112 },
  },
  {
    id: 'mario-cadence',
    title: '热血终止（bVI - bVII - I）',
    category: '日系和声',
    oneLiner: '借用两个调外大三和弦一路大跨步冲回主和弦，像通关烟花一样热血沸腾！',
    jpopVibe: '动画 OP 结尾、游戏主题曲、Love Live! 舞台大合唱收尾必杀技。',
    cheatSheet: '听觉锚点：最后三下贝斯“全音 + 全音”大步往上顶回到 1 级（如 Ab → Bb → C），一听就燃！',
    demo: { type: 'progression', bars: ['IV', 'bVI', 'bVII', 'I'], keyId: 'C', style: 'idol-octave', bpm: 150 },
  },
  {
    id: 'transcribe-sop',
    title: '独立扒谱四步 SOP',
    category: '扒谱与识谱',
    oneLiner: '别试图一口气听出所有音！永远按“定拍 → 找家（定调）→ 抓贝斯 → 填和弦与旋律”拆解。',
    jpopVibe: '日系编曲乐器很满，先把贝斯根音抓出来，和弦就已经猜对 80% 了。',
    cheatSheet: '遇到听不清的低音，在本地扒谱台开 0.75x 慢速 + “贝斯透视”低通滤波，贝斯线会直接浮到最前面。',
    demo: { type: 'progression', bars: ['IV', 'V', 'iii', 'vi'], keyId: 'G', style: 'royal-drive', bpm: 120 },
  },
  {
    id: 'final-chorus-modulation',
    title: '日偶高潮绝招：最终副歌升调（转调）',
    category: '扒谱与识谱',
    oneLiner: '最后一遍副歌前所有音一起往上抬 1 个或 2 个半音，瞬间把现场气氛推到最高潮！',
    jpopVibe: 'Love Live!、指原系、坂道系几乎人手必备的“最后副歌起飞键”。',
    cheatSheet: '扒到最后副歌突然按不准时别慌：和弦级数（比如 4536）完全没变，只是把所有手型整体往右平移 1 品或 2 品！',
    demo: { type: 'progression', bars: ['IV', 'V', 'I', 'I'], keyId: 'Db', style: 'idol-octave', bpm: 152 },
  },
  {
    id: 'staff-clefs-8vb',
    title: '高/低音谱号与贝斯 8vb 记谱',
    category: '扒谱与识谱',
    oneLiner: '高音谱号绕着 G4 画圈（钢琴右手），低音谱号两点夹着 F3（钢琴左手 & 贝斯）。',
    jpopVibe: '看日系乐队总谱（Band Score）时，钢琴占上下两行大谱表，贝斯单独用低音谱表。',
    cheatSheet: '电贝斯实际发声比低音谱表写出来的低一个八度（8vb），这样音符才能舒服地待在五条线里，不用画满屏下加线！',
    demo: { type: 'notes', instrument: 'bass', midis: [28, 33, 38, 43] },
  },
  {
    id: 'fifths-circle', title: '五度圈 · 一步七个半音', category: '基础手感',
    oneLiner: '顺时针从 C 跳到 G 再到 D，每次上行纯五度。内圈写共用调号的小调。',
    jpopVibe: '把 C 调副歌搬到 G 调，原来的 F 要换成 F#。',
    cheatSheet: '听 C G D A，折回同一八度。相邻扇区的调号通常只差一个升降音。',
    demo: { type: 'notes', midis: [60,67,62,69] },
  },
  {
    id: 'seven-letters', title: '七字母唯一原则', category: '基础手感',
    oneLiner: '大调每一级轮到一个字母。先从主音排七个字母，再用升降号调准距离。',
    jpopVibe: '读 B 调旋律时，D# 接 E 在谱上顺着走一级。写成 Eb 接 E 就挤到同一位置。',
    cheatSheet: '听 B C# D# E。第三音必须是 D 家族，不能漏写 D。',
    demo: { type: 'notes', midis: [59,61,63,64] },
  },
  {
    id: 'sharp-order', title: '升号调速记与降号调速记', category: '基础手感',
    oneLiner: '升号依次 F# C# G# D# A# E# B#，最后一个升音上方半音是大调主音。降号依次 Bb Eb Ab Db Gb Cb Fb，倒数第二个是大调主音。',
    jpopVibe: '三个升号看 G#，向上到 A。三个降号看倒数第二个 Eb。只有一个降号单记 F。',
    cheatSheet: '试听依次给出 G、D、A 大调的导音与主音。',
    demo: { type: 'notes', midis: [66,67,61,62,68,69] },
  },
  {
    id: 'enharmonic-keys', title: '等音调 · F# 与 Gb', category: '基础手感',
    oneLiner: '钢琴上两调按键完全相同。六升从 F 排字母，六降从 G 排字母。',
    jpopVibe: '乐队换谱时，钢琴可沿用指法，但报音名要跟大家的谱一致。',
    cheatSheet: '试听同一音阶。第四级 B 也写 Cb，第七级 E# 也写 F。',
    demo: { type: 'notes', midis: [66,68,70,71,73,75,77,78] },
  },
  {
    id: 'perfect-fifth', title: '纯五度 · 七个半音', category: '基础手感',
    oneLiner: '从 C 到 G 数五个字母、走七个半音。没有三音时，大小调色彩还没确定。',
    jpopVibe: '摇滚副歌的贝斯可以在根音和五音间交替，让吉他负责明暗。',
    cheatSheet: '听 C G C。标准贝斯往细弦跨一根再加两品。',
    demo: { type: 'notes', midis: [48,55,48] },
  },
  {
    id: 'tritone', title: '三全音 · 增四与减五', category: '基础手感',
    oneLiner: '三个全音正好六个半音。F 到 B 是增四度，B 到上方 F 是减五度。',
    jpopVibe: '属七和弦的紧张来自三音与七音之间的三全音。',
    cheatSheet: '试听 G7 中的 B 和 F。试在键盘上让 B 走到 C、F 走到 E。',
    demo: { type: 'chord', midis: [59,65] },
  },
  {
    id: 'third-pair', title: '大小三度 · 明暗的开关', category: '基础手感',
    oneLiner: 'C 到 E 是大三度四半音，C 到 Eb 是小三度三半音。两者只差一格。',
    jpopVibe: '给同一句人声做和声时，先按调内音找上下三度，距离会随级数变化。',
    cheatSheet: '试听 C E 与 C Eb。保持根音不变，只移动另一个音。',
    demo: { type: 'notes', midis: [60,64,60,63] },
  },
  {
    id: 'natural-minor', title: '自然小调 · 换个落点', category: '日系和声',
    oneLiner: '大调第六级起步，共用原调七个音。A 自然小调只用白键，归属点在 A。',
    jpopVibe: '同一段白键旋律用低音 A 托住，尾句停在 Am，重心就会改变。',
    cheatSheet: '全半全全半全全。听 A B C D E F G A。',
    demo: { type: 'notes', midis: [57,59,60,62,64,65,67,69] },
  },
  {
    id: 'harmonic-minor', title: '和声小调 · 升高七级', category: '日系和声',
    oneLiner: '自然小调的七级升半音，形成贴近主音的导音。A 小调中 G 变 G#，Em 变 E。',
    jpopVibe: '副歌前用 E7 推回 Am，留意 G# 到 A 的吸引力。',
    cheatSheet: '听 E F G# A。F 到 G# 是增二度。G# 和声小调的导音写 F##。',
    demo: { type: 'notes', midis: [64,65,68,69] },
  },
  {
    id: 'melodic-minor', title: '旋律小调 · 让上行更平顺', category: '日系和声',
    oneLiner: '在和声小调基础上再升第六级，把六到七级的增二度缩成全音。',
    jpopVibe: '主唱上行冲到 A 时可以唱 F# G# A，回落时试试 G F E。',
    cheatSheet: '听古典常见的上行升六七、下行还原。爵士用法常双向都保留变化音。',
    demo: { type: 'notes', midis: [64,66,68,69,67,65,64] },
  },
  {
    id: 'parallel-borrow', title: '平行大小调互借 · 同主音', category: '日系和声',
    oneLiner: '保留主音，从另一种调式临时借和弦。C 大调可以向 Cm 借 Fm，反过来小调也能借大主和弦收尾。',
    jpopVibe: '试唱 F–Fm–C 上方的 A–Ab–G，感受抒情副歌的半音下行。',
    cheatSheet: '试听分解和弦。F A C 变 F Ab C，变化集中在三音。',
    demo: { type: 'notes', midis: [53,57,60,53,56,60,48,52,55] },
  },
  {
    id: 'tsd', title: '和声功能 · T-S-D', category: '日系和声',
    oneLiner: '主 T 偏稳定，下属 S 带你离开，属 D 形成回归期待。同一个和弦的作用也看前后文。',
    jpopVibe: '把 C–F–G–C 的 F 换成 Dm，听共享的 F 与 A 怎样保留准备感。',
    cheatSheet: '听分解 I–IV–V–I。停在第三组，再试着哼出最后的 C。',
    demo: { type: 'notes', midis: [60,64,67,65,69,72,67,71,74,60,64,67] },
  },
  {
    id: 'diatonic-sevenths', title: '顺阶七和弦 · 隔一个再取一个', category: '日系和声',
    oneLiner: '在调内按三度叠四个音。C 调有两个大七、三个小七、一个属七和一个半减七。',
    jpopVibe: '抒情段用 Dm7–G7–Cmaj7，听七音怎样一步步接到下一个和弦。',
    cheatSheet: '试听 D F A C、G B D F、C E G B 三组分解和弦。',
    demo: { type: 'notes', midis: [50,53,57,60,55,59,62,65,48,52,55,59] },
  },
  {
    id: 'sus-pair', title: '挂留和弦 sus2 / sus4 与加九和弦 add9', category: '日系和声',
    oneLiner: 'sus2 用二音替代三音，sus4 用四音替代三音。add9 保留三音，再加九音，不自动加入七音。',
    jpopVibe: 'Gsus4 回 G 时 C 落 B。尾声停在 Cadd9，三音 E 与高 D 可以一起保留。',
    cheatSheet: '试听 Csus2、Csus4、Cadd9 分解。最后一组同时含 E 和高 D。',
    demo: { type: 'notes', midis: [60,62,67,60,65,67,60,64,67,74] },
  },
  {
    id: 'half-diminished', title: '半减七和弦 · m7b5 / ø7', category: '日系和声',
    oneLiner: '小七和弦把五音降低半音，公式 0、3、6、10。减三和弦上方仍配小七度。',
    jpopVibe: '在 A 小调先弹 Bm7b5，再弹 E7 和 Am，听回主音前的两级推动。',
    cheatSheet: '试听 B D F A。把 A 再降到 Ab 才是全减七。',
    demo: { type: 'chord', midis: [59,62,65,69] },
  },
] as const;

export function getCodexEntry(id: string): CodexEntry | undefined {
  return CODEX_ENTRIES.find((e) => e.id === id);
}
