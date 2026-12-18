/**
 * 30 道内置题模型（T01—T30）的物理特征词库与一句话模型摘要：
 * 用于自有错题录入时的快速实时匹配，也为下阶段 OCR / 视觉识别后的题型分类提供稳定特征映射。
 */
export interface TemplateMatchMeta {
  readonly featureSummary: string;
  readonly coreKeywords: readonly string[];
  readonly diagramCues?: readonly string[];
}

export const TEMPLATE_MATCH_META: Readonly<Record<string, TemplateMatchMeta>> = {
  T01: {
    featureSummary: '匀减速至零后反向加速，区分总路程与位移大小',
    coreKeywords: ['减速', '反向', '折返', '路程', '位移', '匀变速', '初速度', '往返'],
  },
  T02: {
    featureSummary: '汽车刹车提前停住，不能直接代入更长时间算位移',
    coreKeywords: ['刹车', '停车', '制动', '停止', '匀减速', '汽车', '滑行'],
  },
  T03: {
    featureSummary: '斜向上拉力拖动物体，支持力小于重力导致摩擦力变化',
    coreKeywords: ['斜向拉力', '斜向上', '拉力', '支持力', '滑动摩擦力', '动摩擦因数', '水平面', '夹角'],
  },
  T04: {
    featureSummary: '物体沿粗糙斜面下滑，需用动能定理扣除摩擦力做功',
    coreKeywords: ['粗糙斜面', '斜面', '下滑', '动能定理', '摩擦力做功', '机械能守恒', '末动能'],
  },
  T05: {
    featureSummary: '汽车过拱形/凸桥最高点，重力减支持力提供向心力',
    coreKeywords: ['凸桥', '拱形桥', '拱桥', '最高点', '向心力', '支持力', '压力', '圆弧'],
  },
  T06: {
    featureSummary: '不同轨道卫星的半径、线速度与周期比例换算',
    coreKeywords: ['卫星', '轨道半径', '线速度', '周期', '万有引力', '角速度', '向心加速度', '天体'],
  },
  T07: {
    featureSummary: '两物体碰后粘在一起共速，动量守恒但动能有损失',
    coreKeywords: ['完全非弹性', '碰撞', '粘在一起', '共速', '动量守恒', '动能损失', '机械能损失'],
  },
  T08: {
    featureSummary: '负电荷在电场中移动，区分电场力做功、电势能与电势高低',
    coreKeywords: ['负电荷', '电势', '电势能', '电场力做功', '正功', '负功', '静电场'],
  },
  T09: {
    featureSummary: '平行板电容器接电源(U不变)或断开(Q不变)时的动态变化',
    coreKeywords: ['电容器', '平行板', '极板间距', '断开电源', '连接电源', '电介质', '场强', '电荷量'],
  },
  T10: {
    featureSummary: '闭合电路外电阻变化时，总电流与路端电压变化方向相反',
    coreKeywords: ['闭合电路', '路端电压', '电源内阻', '外电阻', '总电流', '电动势', '内电压', 'U=E-Ir'],
  },
  T11: {
    featureSummary: '导体棒切割磁感线，算感应电流并由楞次定律判安培力方向',
    coreKeywords: ['导体棒', '切割磁感线', '导轨', '安培力', '楞次定律', '动生电动势', '匀强磁场'],
  },
  T12: {
    featureSummary: '热力学第一定律吸放热与做功符号判断内能变化',
    coreKeywords: ['热力学第一定律', '内能', '吸热', '放热', '对外做功', '外界做功', '热量'],
  },
  T13: {
    featureSummary: '平抛运动中速度偏转角正切恒为位移偏转角正切的两倍',
    coreKeywords: ['平抛', '偏转角', '速度偏转角', '位移偏转角', '水平抛出', '正切', '抛体'],
  },
  T14: {
    featureSummary: '机车恒定功率启动，先求牵引力 F=P/v 再减阻力求加速度',
    coreKeywords: ['恒定功率', '机车启动', '牵引力', '额定功率', '阻力', '瞬时加速度', '汽车启动'],
  },
  T15: {
    featureSummary: '小球撞墙/地面反弹，动量定理计算冲量时末速度需带负号',
    coreKeywords: ['反弹', '冲量', '动量定理', '动量变化', '平均作用力', '撞击', '碰撞时间'],
  },
  T16: {
    featureSummary: '带电粒子在匀强磁场做圆周运动，半径与速度成正比、周期与速度无关',
    coreKeywords: ['洛伦兹力', '磁场', '圆周运动', '轨道半径', '周期', '带电粒子', '比荷'],
  },
  T17: {
    featureSummary: '理想变压器原副线圈电压、电流与功率的决定关系',
    coreKeywords: ['变压器', '理想变压器', '原线圈', '副线圈', '匝数比', '负载电阻', '输入功率'],
  },
  T18: {
    featureSummary: '多匝线圈磁感应强度均匀变化，法拉第定律别漏乘匝数 n',
    coreKeywords: ['法拉第', '感应电动势', '线圈', '匝数', '磁通量', '磁感应强度', '变化率'],
  },
  T19: {
    featureSummary: '理想气体等压/等容变化，温度必须先换算为开尔文热力学温度',
    coreKeywords: ['理想气体', '状态方程', '摄氏度', '开尔文', '热力学温度', '等压', '等容', '气缸'],
  },
  T20: {
    featureSummary: '分子动理论微观解释：平均动能只看温度，压强看温度与数密度',
    coreKeywords: ['分子平均动能', '数密度', '微观解释', '等温压缩', '气体压强', '分子动理论', '碰撞频率'],
  },
  T21: {
    featureSummary: '简谐横波中波速/波长/周期换算，区分波传播距离与质点振动路程',
    coreKeywords: ['简谐横波', '机械波', '波长', '波速', '振幅', '质点路程', '振动', '周期'],
  },
  T22: {
    featureSummary: '光从光密射向光疏介质的全反射条件与临界角计算',
    coreKeywords: ['全反射', '临界角', '折射率', '光密介质', '光疏介质', '折射定律', '入射角'],
  },
  T23: {
    featureSummary: '光电效应方程求最大初动能与遏止电压，与入射光强无关',
    coreKeywords: ['光电效应', '最大初动能', '遏止电压', '逸出功', '光强', '光子能量', '光电子'],
  },
  T24: {
    featureSummary: '氢原子能级跃迁：一群原子辐射谱线为组合数，单个原子最多 n-1 种',
    coreKeywords: ['氢原子', '能级', '跃迁', '谱线', '一群', '单个', '光子频率', '玻尔'],
  },
  T25: {
    featureSummary: 'v-t 图像折线面积求位移与路程，t 轴下方面积为负位移',
    coreKeywords: ['v-t', 'v-t图', '速度时间图像', '速度-时间', '面积', '负位移', '路程', '折线', '反向'],
    diagramCues: ['v-t', '图像', '图线', '坐标系'],
  },
  T26: {
    featureSummary: '含滑动变阻器的闭合电路图动态分析，判电表示数变化',
    coreKeywords: ['滑动变阻器', '滑片', '电压表', '电流表', '电路图', '动态电路', '示数'],
    diagramCues: ['电路图', '如图所示', '滑片', '电表'],
  },
  T27: {
    featureSummary: '有界匀强磁场粒子偏转轨迹图，由边界宽度与偏转角求轨道半径',
    coreKeywords: ['有界磁场', '匀强磁场', '偏转角', '轨迹', '磁场宽度', '轨道半径', '垂直射入'],
    diagramCues: ['磁场', '轨迹', '如图所示', '偏转'],
  },
  T28: {
    featureSummary: '理想气体 p-V 图像中，等压膨胀面积算对外做功并结合热一判断吸放热',
    coreKeywords: ['p-V', 'p-V图', '压强体积图像', '等压膨胀', '等容降压', '对外做功', '热力学第一定律', '面积', '理想气体'],
    diagramCues: ['p-V', '图像', '图线', '如图所示'],
  },
  T29: {
    featureSummary: '简谐横波 y-x 波形图，用上下坡法判断质点振动方向与路程',
    coreKeywords: ['波形图', 'y-x', 'y-x图', '波动图像', '上下坡法', '振动方向', '传播方向', '简谐横波', '质点'],
    diagramCues: ['波形图', 'y-x', '图像', '如图所示'],
  },
  T30: {
    featureSummary: '光电效应 Ek-ν 图像，斜率为普朗克常量 h，纵截距绝对值为逸出功',
    coreKeywords: ['Ek-ν', 'Ek-v', 'Ek-f', '光电效应', '斜率', '截距', '截止频率', '逸出功', '普朗克常量'],
    diagramCues: ['Ek', '图像', '图线', '斜率', '截距'],
  },
};

export function getTemplateMatchMeta(templateId: string): TemplateMatchMeta | undefined {
  return TEMPLATE_MATCH_META[templateId];
}
