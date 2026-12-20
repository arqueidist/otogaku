import { analyzeKey, LabKey } from '../theory';
import type { CourseArticle, CourseAudioExample, CourseQuiz } from './courseTypes';
import { mapChallenge, build, circle, thirds } from './practice';

function quiz(id: string, question: string, choices: string[], answer: number, explanation: string): CourseQuiz {
  return { id, question, options: choices.map((label,i) => ({ id:String(i), label })), correctId:String(answer), explanation };
}

function listen(label: string, midis: number[], type: 'notes' | 'chord' = 'notes'): CourseAudioExample {
  return { label, type, midis };
}

function row(key: LabKey) {
  const { notes,signature } = analyzeKey(key);
  return [key,signature.accidentals.join(' ') || '无',notes.map(n=>n.name).join(' ')];
}

export const COURSES_PART_3: CourseArticle[] = [
  {
    number:11, linkedLessonId:'7-1',  id:'c11-build-keys', level:'和声与日系套路', readMinutes:16, silentFriendly:true,
    title:'12 大调构成全解：从 C 大调推演 B 大调与全部升降号调',
    subtitle:'先排字母，再量距离。只靠两个检查步骤写出陌生调的音阶。',
    practicePrompts:[build('B'),build('Eb'),build('Gb'),mapChallenge('Eb',5)],
    codexIds:['seven-letters','sharp-order','enharmonic-keys'],
    sections:[
      {
        heading:'1. 先用 C 校准你的尺子',
        paragraphs:[
          '找到两枚相邻黑键，左边紧贴的白键就是 C。向右弹到下一个 C，每次落在白键。E 到 F、B 到 C 之间没有黑键，这两步只有半音。其余五步都跨过一枚黑键，各走两个半音。',
          '把出发键记成 0，在纸上写 0、2、4、5、7、9、11、12。相邻数字相减，就得到全全半全全全半。最后的 12 是高八度主音，用来验算闭合，不占第八种音名。',
          '换到 B，先留七个位置 B C D E F G A。对照尺子逐一修正。第一步 B 到 C 太近，改成 C#。第二步 C# 到 D 也太近，改成 D#。第三步只需半音，E 保持原样。请先自己推完后四步，再看下表。'
        ],
        audioExamples:[listen('白键基准 · C',[60,62,64,65,67,69,71,72]),listen('五个升号 · B',[59,61,63,64,66,68,70,71])]
      },
      {
        heading:'2. 每次换到第五级，修正第七音',
        paragraphs:[
          '把 C 调的七个音从 G 开始排列，得到 G A B C D E F。前五步合格，E 到 F 只有半音，F 到高 G 却有全音。把 F 推高半音，两处一起修好。新调正是 G 大调。',
          '下一轮从 D 开始，保留 F#，让 C 升到 C#。再从 A、E、B 开始，依次补上 G#、D#、A#。读表时遮住最后一列，只看调号，试着自己拼出音阶。'
        ],
        table:{headers:['主音','调号顺序','七个音'],rows:[row('C'),row('G'),row('D'),row('A'),row('E'),row('B'),row('F#')]},
        callout:{title:'反查主音',text:'看到四个升号，最后是 D#，再向右走半音就是 E。调号按加入顺序写，演奏时从主音起按音高排列。'}
      },
      {
        heading:'3. 反方向走到第四级，修正第四音',
        paragraphs:[
          '从 F 起弹白键，F G A 没问题。A 到 B 多走了半音，把 B 降到 Bb，接着 Bb 到 C 就刚好是全音。把 Bb 当下一轮的起点，保留 Bb，再把 E 降到 Eb。每轮只改一个音。',
          '接着以 Eb、Ab、Db、Gb 起步。每次降低新调第四音，依次得到 Ab、Db、Gb、Cb。降号至少两个时，倒数第二个降音是主音。只有一个 Bb 时单独记住 F。'
        ],
        table:{headers:['主音','调号顺序','七个音'],rows:[row('F'),row('Bb'),row('Eb'),row('Ab'),row('Db'),row('Gb')]},
        audioExamples:[listen('F 调听 Bb',[65,67,69,70,72,74,76,77]),listen('Gb 调听 Cb',[66,68,70,71,73,75,77,78])]
      },
      {
        heading:'4. 同一排琴键，两种谱面',
        paragraphs:[
          '十二平均律钢琴上，F# 与 Gb 的起点相同。前者从 F 排到 E，最后一级必须用 E，白键 F 写成 E#。后者从 G 排到 F，第四级必须用 C，白键 B 写成 Cb。两张表合计 13 个写法，对应 12 组琴键。',
          '在实验室先选 Gb，听第三级到第四级，再换 F# 重做。用固定唱名确认实际音高，用级数确认它在调里的位置。最后关掉音名提示，试着把同一段 1–3–5–3 搬到 B 调。'
        ],
        bullets:['检查每个字母是否恰好出现一次。','检查 3→4、7→高音 1 是否恰好半音。','升降号表示移动方向，不能据此判断键的颜色。'],
        widget:'key-builder-lab'
      }
    ],
    quizzes:[
      quiz('c11-q1','保留 D 大调的调号，从 A 起排，还要改哪个音？',['C → C#','G → G#','D → D#'],1,'D 调已有 F# 和 C#。A 调需要 G# 作为第七级，向上半音回 A。'),
      quiz('c11-q2','谱首依次出现 Bb、Eb、Ab、Db，哪个大调符合？',['Db','Eb','Ab'],2,'倒数第二个降音是 Ab。Db 是它的第四级。'),
      quiz('c11-q3','为什么 Gb 的第四级写 Cb？',['第四个字母是 C，且与 Bb 相距半音','Cb 是黑键','第四级总要降半音'],0,'G A B C 决定字母，Bb 往上半音确定琴键，两项合起来就是 Cb。'),
      quiz('c11-q4','F# 大调缺了第七级。哪个写法同时符合谱面和音高？',['F','E#','E'],1,'第七级要用 E，且离高 F# 半音，因此用 E#。')
    ]
  },
  {
    number:12, linkedLessonId:'7-2', id:'c12-circle',level:'和声与日系套路',readMinutes:14,silentFriendly:true,
    title:'五度圈实战密码：调号、近关系调与日系升调转调',
    subtitle:'学会读相邻的三扇区，为副歌选一条平稳或突然提亮的路线。',
    codexIds:['fifths-circle','perfect-fifth'],practicePrompts:[circle('D'),circle('Eb'),build('B')],
    sections:[
      {
        heading:'1. 为什么绕一圈能回家？',
        paragraphs:[
          '把 C 放在钟面十二点。向上数七个半音到 G，字母 C D E F G 共五个，这就是纯五度。继续上行到 D、A、E。每次超出一个八度，就把音移低八度，保留音名。',
          '逆时针从 C 到 F 可以向下走纯五度，也可以向上走纯四度，即五个半音。两种走法相差一个八度。连续走十二次纯五度共 84 个半音，正好七个八度。中途从 F# 改写成 Gb，就接到降号一侧。'
        ],
        audioExamples:[listen('顺时针 · C G D A E',[60,67,62,69,64]),listen('逆时针 · C F Bb Eb Ab',[60,65,70,63,68])]
      },
      {
        heading:'2. 圈出三个扇区，拿到六个常用三和弦',
        paragraphs:[
          '先点 C，外圈中间是 I，左侧是 IV，右侧是 V。每个大调往内看，都是同调号的关系小调。把这些调的主三和弦拿出来，就得到 C 调六个常用和弦。',
          '换成 D。先找左右两格 G 与 A，再看内圈 Em、Bm、F#m。按左外、右外、右内、中内的顺序点名，得到 G–A–F#m–Bm，正好是 4–5–3–6。'
        ],
        table:{headers:['位置','外圈','内圈','D 调示例'],rows:[
          ['左邻','IV','ii','G / Em'],['中心','I','vi','D / Bm'],['右邻','V','iii','A / F#m']
        ]},
        bullets:['去掉中心大调，剩下五个是常说的近关系调。','第七级减三和弦没有独立的大小调扇区。D 调要另外补 C# E G。','在等音接缝处按原调重拼。B 调的属和弦写 F#，圈上对应 Gb。'],
        widget:'circle-of-fifths-lab'
      },
      {
        heading:'3. 想平稳换景，先找共同和弦',
        paragraphs:[
          '从 C 调唱到 Am，原来它是 vi，也可以把它听成 G 调的 ii。接上 D7 再到 G。D7 里的 F# 是新出现的音，它向 G 上行半音，把原来的属音变成新的中心。',
          '先弹 Am–D7–G，再把 D7 换成 Dm。留心 F# 改回 F 后，去 G 的方向感怎样变化。只有旋律和后续终止也站稳 G，才更像真正转调。'
        ],
        audioExamples:[listen('听共同和弦与新导音 · 分解弹奏',[57,60,64,62,66,69,72,67,71,74]),listen('对照 Dm → G',[62,65,69,67,71,74])]
      },
      {
        heading:'4. 尾副歌突然升调，先让歌手试最高音',
        paragraphs:[
          '假设副歌原来在 C 调，末尾留一拍空白，让鼓做过门，再把副歌所有声部一起升高。升半音去 Db，升全音去 D。圈上相邻代表调号接近，琴键上相邻才是半音。',
          '先把旋律 1–2–3–5 移过去，随后移动低音和和弦。原来 F–G–Em–Am，升半音变 Gb–Ab–Fm–Bbm，升全音变 G–A–F#m–Bm。若最高音已吃力，可把前段起调降低。'
        ],
        audioExamples:[listen('原句 C',[60,62,64,67]),listen('升半音 Db',[61,63,65,68]),listen('升全音 D',[62,64,66,69])]
      }
    ],
    quizzes:[
      quiz('c12-q1','从 Eb 逆时针一格到哪里？',['Bb','E','Ab'],2,'从 Eb 上行纯四度到 Ab，调号由三个降号变四个。'),
      quiz('c12-q2','D 调右邻的内圈是哪一个？',['Bm','F#m','Em'],1,'右邻是 A 大调，它的关系小调 F#m 也是 D 调的 iii。'),
      quiz('c12-q3','C 调升半音，原来的 Em 怎么移？',['Fm','F','F#m'],0,'E 上行半音是 F，整体平移保留小三和弦性质。'),
      quiz('c12-q4','Am–D7–G 里哪个音最明确地指向新主音 G？',['A','C','F#'],2,'F# 距 G 半音，是 G 调导音；它也区分 D7 和 Dm7。')
    ]
  },
  {
    number:13, linkedLessonId:'7-1', id:'c13-intervals',level:'乐器与识谱',readMinutes:15,silentFriendly:true,
    title:'音程完全手册：旋律距离、协和色彩与贝斯指板几何',
    subtitle:'先数包含两端的字母，再量半音。把耳朵听到的距离变成手指的移动。',
    codexIds:['third-pair','tritone'],practicePrompts:[thirds,{type:'interval-trainer-lab',initialKey:'D',quizIntervals:[5,6,7,12],label:'从 D 辨四度、三全音、五度和八度',hint:'比较 5、6、7、12 个半音。'}],
    sections:[
      {
        heading:'1. 为什么四个半音叫大三度？',
        paragraphs:[
          '从 C 到 E，先把两个端点都算上，C D E 是三度。再数琴键之间的缝，C 到 C# 是第一步，到 D 第二步，到 D# 第三步，到 E 第四步。三度量得四个半音，就是大三度。',
          '把 E 改成 Eb，字母数没变，距离缩成三格，得到小三度。如果拼成 D#，声音相同，字母却只跨两级，名称随之变成增二度。看谱命名时必须知道拼写。'
        ],
        table:{headers:['家族','常规半音数','变化规则'],rows:[
          ['纯一、四、五、八','0、5、7、12','纯扩大半音为增，缩小半音为减（纯一度除外）'],
          ['大二、三、六、七','2、4、9、11','大缩半音是小，再缩是减'],
          ['小二、三、六、七','1、3、8、10','小扩半音是大，再扩是增'],
          ['增四、减五','6','都等于三个全音']
        ]},
        audioExamples:[listen('C–Eb · 小三度',[60,63]),listen('C–E · 大三度',[60,64])]
      },
      {
        heading:'2. 先后弹听距离，同时弹听融合',
        paragraphs:[
          '先后出现叫旋律音程，两个音同时出现叫和声音程。保持 C 不动，依次叠 G、E、Eb、B。纯五度轮廓清楚，大小三度带出明暗，大七度离八度差半音，常有向上靠拢的感觉。',
          '传统和声里，纯一、五、八度完全协和，三、六度不完全协和，二、七度与三全音不协和。纯四度要看低音。低音 C 上的 F 在 Csus4 里常落回 E；C 和弦上方的 G 到高 C 却可以很稳定。'
        ],
        bullets:['协和描述音响关系，不替你决定好不好听。','同样的小二度在低音区会更浑。把两音一起升高八度再比较。'],
        widget:'interval-trainer-lab'
      },
      {
        heading:'3. 听清 G7 里最想移动的两条线',
        paragraphs:[
          '把 G7 的根音和五音暂时拿掉，只留 B 和上方 F。字母 B C D E F 是五度，只有六个半音，所以是减五度。换成 F 在下、B 在上就写增四度。',
          '让 B 上行到 C，同时 F 下行到 E。两条线各移动半音，减五度向内缩成大三度。先听紧张的一对，再听解决的一对，最后用左手补 G → C。'
        ],
        audioExamples:[listen('停在 B 与 F',[59,65],'chord'),listen('落在 C 与 E',[60,64],'chord'),listen('分别跟唱两条线',[59,60,65,64])]
      },
      {
        heading:'4. 把 5 个半音换成一次换弦',
        paragraphs:[
          '标准四弦贝斯从粗到细是 E A D G，相邻空弦升高五个半音，同弦每加一品升一个半音。所以换一根细弦后，目标品差等于目标半音数减五。换两根就减十。',
          '把食指放在 E 弦第 5 品的 A 上，先弹根音，再按表找目标。每组弹四拍，第一、三拍回根音，第二、四拍弹目标。最后把整组平移到 E 弦第 7 品，从 B 再做一遍。'
        ],
        table:{headers:['上行音程','向细弦方向','从 E 弦 5 品出发'],rows:[
          ['小三度 3','跨一弦退 2 品','A 弦 3 品 C'],['大三度 4','跨一弦退 1 品','A 弦 4 品 C#'],
          ['纯四度 5','跨一弦同品','A 弦 5 品 D'],['纯五度 7','跨一弦加 2 品','A 弦 7 品 E'],
          ['纯八度 12','跨两弦加 2 品','D 弦 7 品 A']
        ]},
        callout:{title:'遇到空弦边界',text:'A 弦空弦上行小三度不能退到负品，直接同弦加三品。若已在最细 G 弦，也优先考虑同弦走。'},
        audioExamples:[{...listen('低音 A 与各目标音',[33,36,33,37,33,38,33,40,33,45]),instrument:'bass'}]
      }
    ],
    quizzes:[
      quiz('c13-q1','C 到 D# 与 C 到 Eb 的区别是什么？',['同名同距','同距，前者增二度、后者小三度','差半音'],1,'先数字母。C D 是二度，C D E 是三度，两者都跨三个半音。'),
      quiz('c13-q2','E 弦 7 品上行大三度，换到 A 弦应落几品？',['6','7','9'],0,'换弦已经升了五个半音，退一品得到四个半音。'),
      quiz('c13-q3','G7 回 C，B 与上方 F 最小幅度怎样移动？',['都向上全音','B 到 A，F 到 G','B 到 C，F 到 E'],2,'导音上行半音，属七的七音下行半音，形成稳定的大三度。'),
      quiz('c13-q4','A 弦 3 品的高八度在哪里？',['D 弦 5 品','G 弦 5 品','G 弦 3 品'],1,'跨两根细弦加十个半音，再加两品才满十二个半音。')
    ]
  },
  {
    number:14, linkedLessonId:'7-3', id:'c14-minor',level:'和声与日系套路',readMinutes:17,silentFriendly:true,
    title:'小调体系深潜：自然小调、和声小调、旋律小调与平行借用',
    subtitle:'用同一组白键改变归属感，再用一枚临时升号把旋律带回家。',
    codexIds:['natural-minor','harmonic-minor','melodic-minor','parallel-borrow'],
    practicePrompts:[
      {type:'minor-modes-lab',tonic:'G#',mode:'harmonic',label:'听 G# 和声小调',hint:'听 F## 如何向上解决到 G#，再切回自然小调。'},
      {type:'chord-voicing-lab',initialKey:'B',degree:6,seventh:true,practice:true,label:'拼 B 大调的 G#m7',hint:'从关系小调主音起叠三度。'},
      {type:'key-builder-lab',initialKey:'B',label:'拆开 G# 小调的导音',hint:'向下找到关系小调，比较自然与和声两行，唱最后三音。'},circle('C')],
    sections:[
      {
        heading:'1. 白键相同，句号落在哪里？',
        paragraphs:[
          '左手持续弹 C，右手弹 E D C，最后落在 C E G。再让左手持续弹 A，右手弹 C B A，最后落在 A C E。两次都只用白键，第二次却会觉得 A 更像终点。',
          'C 大调与 A 自然小调共用调号，叫关系大小调。把大调第六级当主音，自然小调步幅是全半全全半全全。判断调性时，多看长音、低音与段尾反复落点，单看第一个音容易猜错。'
        ],
        audioExamples:[listen('停在 C',[64,62,60,67,64,60]),listen('停在 A',[60,59,57,64,60,57])]
      },
      {
        heading:'2. 升高第七级，为什么突然有了 E7？',
        paragraphs:[
          'A 自然小调的第五级是 E，隔一个音取一个得到 E G B D，即 Em7。G 离高 A 还有全音。把 G 升成 G#，它离 A 只差半音，和弦也变成 E G# B D。这个 E7 的三音 G# 向 A，七音 D 向 C，两条线共同催促回家。',
          '以 A 小调为坐标，E7 是 V7。回到 C 大调的坐标，E 是第三级，常写 III7。更精确的 V7/vi 说明它临时指向 Am。两个标签描述同一个和弦在不同参照系里的角色。'
        ],
        audioExamples:[listen('Em7 · 自然小调',[52,55,59,62],'chord'),listen('E7 · 升高七级',[52,56,59,62],'chord'),listen('解决到 Am',[57,60,64],'chord')]
      },
      {
        heading:'3. 第六级也升高，旋律就顺了',
        paragraphs:[
          '和声小调从 F 到 G# 跨三个半音，两个相邻级之间出现增二度。若想让上行旋律更平顺，可以把 F 也升到 F#。试唱 E F# G# A，再唱 E F G# A，比较哪一步最难唱准。',
          '古典练习中旋律小调上行常升六、七级，下行常恢复自然小调。爵士旋律小调常上下行都保留升六、升七。实际旋律依据和声与走向选择，同一首曲子里可以混用。'
        ],
        table:{headers:['A 小调','从主音起的半音数','唱一唱'],rows:[
          ['自然','0 2 3 5 7 8 10','A B C D E F G A'],
          ['和声','0 2 3 5 7 8 11','A B C D E F G# A'],
          ['旋律上行','0 2 3 5 7 9 11','A B C D E F# G# A'],
          ['古典常见下行','12 10 8 7 5 3 2 0','A G F E D C B A']
        ]},
        audioExamples:[listen('和声小调的跳距',[64,65,68,69]),listen('旋律上行与自然下行',[64,66,68,69,67,65,64])]
      },
      {
        heading:'4. G# 的前一个字母必须是 F',
        paragraphs:[
          'B 大调的关系小调从 G# 开始，依次是 G# A# B C# D# E F#。第七级已经是 F#，再升半音必须写 F##。钢琴上按白键 G，但写成 G 会与主音 G# 重复字母，并掩盖七级到一级的关系。',
          '打开 B 调拆解，找到关系小调的两行。先听 F# 到 G#，再听 F## 到 G#。试着写出属七 D# F## A# C#，逐个确认与根音相距 0、4、7、10 个半音。'
        ],
        audioExamples:[listen('自然与升高的导音',[66,68,67,68])],widget:'key-builder-lab'
      },
      {
        heading:'5. 同主音借用，给明亮段落添一笔暗色',
        paragraphs:[
          '这里的平行借用取英文 parallel 的含义，即主音相同。C 大调向 C 自然小调借 Eb、Ab、Bb。先弹 F–Fm–C，顶声部唱 A–Ab–G。只挪一个音就能做出坂道系抒情段落那种短暂的回望。',
          '试做日系摇滚尾句，低音从 Ab 经 Bb 到 C，上方依次叠 Ab C Eb、Bb D F、C E G，得到 bVI–bVII–I。最后的大三音 E 让回归更鲜明。先慢弹，检查人声是否与借来的音撞在一起。'
        ],
        bullets:['Am 与 C 大调共调号。Cm 与 C 大调共主音。','IVm 也写作 iv。临时借一个和弦，不必立刻更换整段调号。'],
        audioExamples:[listen('IV → IVm → I 分解',[53,60,69,53,60,68,48,60,67]),listen('bVI → bVII → I 分解',[56,60,63,58,62,65,60,64,67])]
      }
    ],
    quizzes:[
      quiz('c14-q1','A 小调里把 Em7 改成 E7，要移动哪个音？',['D 到 D#','B 到 C','G 到 G#'],2,'升高小调第七级，正好把属和弦的小三音改成大三音。'),
      quiz('c14-q2','G# 和声小调的第七级如何记谱？',['F##','G','F#'],0,'自然七级 F# 再升半音，仍保留 F 字母。'),
      quiz('c14-q3','A 旋律小调上行为何常用 F#？',['为了保留增二度','缩短到 G# 的距离','改变主音'],1,'F# 到 G# 是全音，平顺地连接 E 与导音。'),
      quiz('c14-q4','C 大调里 F 变 Fm，借入了哪个音？',['Eb','Bb','Ab'],2,'F A C 的三音 A 降到 Ab，来自同主音 C 小调。')
    ]
  },
  {
    number:15, linkedLessonId:'7-4', id:'c15-arrange',level:'编配与扒谱实战',readMinutes:18,silentFriendly:true,
    title:'进阶和声与编配：T-S-D 功能替代、七和弦、sus/add9 与副属和弦链',
    subtitle:'把四小节骨架改成能弹的八小节。先安排方向，再写低音，最后减少右手跳动。',
    codexIds:['tsd','diatonic-sevenths','sus-pair','half-diminished'],
    practicePrompts:[
      {type:'chord-voicing-lab',degree:4,seventh:true,inversion:1,practice:true,label:'拼 C 大调 Fmaj7 第一转位',hint:'让三音 A 在最低，根音 F 放到顶端。'},
      circle('A'),{type:'key-builder-lab',initialKey:'Eb',label:'在 Eb 调重做 ii7–V7–Imaj7',hint:'切到七和弦，依次点 Fm7、Bb7、Ebmaj7。找出能原地保留的音。'}],
    sections:[
      {
        heading:'1. 先写方向，再决定用哪个和弦',
        paragraphs:[
          '用四拍一小节弹 C–F–G–C。先唱每个和弦的根音，再试着在 G 停住。还想回 C 的感觉就是属功能的线索。把四小节看成稳定、离开、期待、回归，记作 T–S–D–T。',
          '第二遍把 F 换成 Dm。F A C 与 D F A 共享 F 和 A，旋律若停在 A 就能平稳替换。第三遍最后改成 Am，G 的导音 B 仍能升到 C，低音却去了 A，形成意外的阻碍终止。'
        ],
        table:{headers:['作用','候选','替换前检查'],rows:[
          ['T 稳定','I、vi，有时 iii','结尾需要明确收束吗？优先 I'],
          ['S 准备','IV、ii','旋律能否留在共同音上？'],
          ['D 推回','V、V7、vii°','导音与七音最后落在哪里？']
        ]},
        audioExamples:[listen('原句根音',[48,53,55,48]),listen('换成 ii 与 vi',[48,50,55,57])]
      },
      {
        heading:'2. 七和弦先弹三音和七音',
        paragraphs:[
          '在每个三和弦上再按调内音阶隔一个音叠一次。C 调得到 Cmaj7、Dm7、Em7、Fmaj7、G7、Am7、Bm7b5。大七和弦的根到七音是 11 半音，属七是 10 半音。小七和弦还把三音降到 3 半音。',
          '第七级 B D F A 从根音算是 0、3、6、10，减三和弦加小七度叫半减七。若最后换成 Ab，才是全减七。试弹 Bm7b5–E7–Am，把它听成 A 小调的 iiø7–V7–i。',
          '排练时让贝斯弹 D、G、C，钢琴只弹 F C → F B → E B。第一处 C 下移到 B，第二处 F 下移到 E。两条短线就交代了 ii7–V7–Imaj7 的方向。'
        ],
        audioExamples:[listen('半减七 B D F A',[59,62,65,69],'chord'),listen('全减七 B D F Ab',[59,62,65,68],'chord')],
        widget:'chord-formula-lab'
      },
      {
        heading:'3. 给目标和弦安排一个自己的属七',
        paragraphs:[
          '先选目标 Am。由 A 向上找纯五度 E，在 E 上叠大三度、纯五度和小七度，得到 E7。它是 vi 的属七，写 V7/vi。目标换成 Dm，照做得到 A7，即 V7/ii。斜线右边在这里表示目标级数。',
          '想连成链，试 E7–A7–Dm7–G7–Cmaj7。E7 原本可以落 Am，这里落到同根的 A7，让 A 立刻成为 Dm 的属。跟唱 G#→A、C#→D 两次半音上行，听它们怎样接力。'
        ],
        table:{headers:['临时目标','准备和弦','最关键的移动'],rows:[
          ['vi · Am','E G# B D','G# → A'],['ii · Dm','A C# E G','C# → D'],['I · C','G B D F','B → C，F → E']
        ]},
        bullets:['V7/ii 是功能标签。C/E 是和弦名加指定低音，弹 C 和弦、低音放 E。','加副属前核对人声长音。若人声持续唱 C，A7 的 C# 会与它摩擦。'],
        audioExamples:[listen('E7 → Am',[52,56,59,62,57,60,64]),listen('A7 → Dm',[57,61,64,67,62,65,69]),listen('连起来听根音',[52,57,50,55,48])]
      },
      {
        heading:'4. 低音每次下行半音，右手尽量不动',
        paragraphs:[
          '左手弹 C、B、Bb、A，右手一直按 E G C。合起来就是 C、Cmaj7/B、C7/Bb、Am7。中间两拍经过和弦把首尾接起来。把低音分别延长一拍，再缩到半拍，比较听感重心。',
          '另做一个转位练习。左手弹 C F G C，右手弹 E G C → F A C → D G B → E G C。第一个转换保留高 C，最后一次 B 上行到 C。每次换和弦只抬起要移动的手指。'
        ],
        audioExamples:[{...listen('贝斯半音下行',[36,35,34,33]),instrument:'bass'},listen('右手转位分解',[64,67,72,65,69,72,62,67,71,64,67,72])]
      },
      {
        heading:'5. 写一段八小节尾声',
        paragraphs:[
          '前四小节用 Cadd9、Cmaj7/B、C7/Bb、Am7。第一小节右手在 E G C 上加高 D，保留三音 E，听起来更开阔。若换成 Csus2 就拿掉 E，让 D 取代三度位置。',
          '后四小节接 A7、Dm7、Gsus4 转 G7、Cadd9。第七小节先弹 G C D，两拍后让 C 落到 B 并加 F，最后 F 落 E。先用每拍一次的低音慢练，再让右手加入。录完只听最上面一条线，检查它是否能单独唱出来。'
        ],
        callout:{title:'一次只改变一个因素',text:'先录三和弦版，再加七音，再换低音。每次保留同一段旋律与速度，才听得出是哪一步改变了情绪。'},
        audioExamples:[listen('Gsus4',[55,60,62],'chord'),listen('G7',[55,59,62,65],'chord'),listen('Cadd9',[48,64,67,74],'chord')]
      }
    ],
    quizzes:[
      quiz('c15-q1','C 调里想短暂强调 Dm，前一小节放什么？',['E7','A7','D7'],1,'D 上方纯五度是 A。A7 的 C# 领先半音进入 D。'),
      quiz('c15-q2','贝斯弹 Bb，右手保持 E G C，整体是什么？',['C7/Bb','Cmaj7/B','Cm7'],0,'Bb 是 C 的小七音，E 是大三音，合成 C7，最低音指定为 Bb。'),
      quiz('c15-q3','哪组音保留大三音又增加九度？',['C D G','C F G','C E G D'],2,'add9 保留 E 并添加 D；前两组都用其他音替代了三音。'),
      quiz('c15-q4','Bm7b5 与 Bdim7 相差哪个音？',['F 与 F#','A 与 Ab','D 与 D#'],1,'两者都有 B D F，前者叠小七度 A，后者叠减七度 Ab。')
    ]
  }
];
