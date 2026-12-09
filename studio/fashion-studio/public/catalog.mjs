// Sample product library. Prices, merchants and availability are fictional fixtures.
export const profiles = [
  {
    id: 'xu', name: '阿序', audience: 'male', subtitle: '简洁通勤',
    description: '自然肩宽，平实比例。用深灰、米白和海军蓝解决日常通勤搭配。',
    color: '#626873', image: '/assets/xu.webp', anchorId: 'outer-graphite',
  },
  {
    id: 'ye', name: '阿野', audience: 'male', subtitle: '周末工装',
    description: '稍宽肩的轮廓适合工装外套。橄榄绿、燕麦色和深蓝更容易叠穿。',
    color: '#6D7055', image: '/assets/ye.webp', anchorId: 'outer-olive',
  },
  {
    id: 'he', name: '小禾', audience: 'female', subtitle: '小个子比例',
    description: '自然的小个子比例。通过短外套、直筒下装和鞋口衔接梳理视觉重心。',
    color: '#946C57', image: '/assets/he.webp', anchorId: 'outer-cocoa',
  },
  {
    id: 'qiu', name: '知秋', audience: 'female', subtitle: '轻熟通勤',
    description: '保留自然的腰胯轮廓。关注中长外套、内搭和裤装的空间关系。',
    color: '#495569', image: '/assets/qiu.webp', anchorId: 'outer-navy',
  },
];

export const occasions = [
  { id: 'commute', label: '上班通勤', description: '利落好打理，方便办公室与户外切换。' },
  { id: 'weekend', label: '周末出门', description: '舒适、好活动，适合散步、约饭和逛街。' },
  { id: 'outdoor', label: '户外叠穿', description: '为城市步行增加层次和覆盖感。' },
];

const merchants = {
  daily: '演示货源 · 折线日常',
  craft: '演示货源 · 旷原制衣',
  studio: '演示货源 · 留白衣舍',
  footwear: '演示货源 · 步间鞋履',
};

function product(category, details) {
  return { category, stock: true, image: '', ...details };
}

export const catalog = [
  product('outer', {
    id: 'outer-graphite', name: '石墨灰短外套', audience: 'male', color: '石墨灰', hex: '#4B4F53',
    price: 249, warmth: 2, style: ['简约', '通勤'], occasions: ['commute', 'weekend'], merchant: merchants.daily,
    description: '直身短款，翻领和暗色扣子保持简洁。可留出薄针织的叠穿空间。',
  }),
  product('outer', {
    id: 'outer-olive', name: '橄榄绿工装夹克', audience: 'male', color: '橄榄绿', hex: '#666B45',
    price: 259, warmth: 2, style: ['工装', '休闲', '户外'], occasions: ['weekend', 'outdoor'], merchant: merchants.craft,
    description: '横向翻袋和直身剪裁。用浅色内搭减轻外套正面的厚重感。',
  }),
  product('outer', {
    id: 'outer-midnight', name: '墨蓝翻领毛呢外套', audience: 'male', color: '墨蓝', hex: '#344357',
    price: 369, warmth: 3, style: ['简约', '通勤'], occasions: ['commute', 'outdoor'], merchant: merchants.studio,
    description: '中长外套提供较多覆盖。搭配裤口干净的直筒裤，减少层次堆积。',
  }),
  product('outer', {
    id: 'outer-cocoa', name: '可可棕小翻领短外套', audience: 'female', color: '可可棕', hex: '#846252',
    price: 229, warmth: 2, style: ['比例', '轻熟', '简约'], occasions: ['commute', 'weekend'], merchant: merchants.studio,
    description: '前摆利落，建议与腰线清楚的直筒下装对照，看整体比例是否合意。',
  }),
  product('outer', {
    id: 'outer-navy', name: '海军蓝中长外套', audience: 'female', color: '海军蓝', hex: '#364358',
    price: 329, warmth: 3, style: ['轻熟', '通勤', '简约'], occasions: ['commute', 'weekend'], merchant: merchants.studio,
    description: '中长直身与窄驳领。内搭优先选领口清楚、袖口易叠穿的款式。',
  }),
  product('outer', {
    id: 'outer-sand-trench', name: '砂岩色短风衣', audience: 'female', color: '砂岩色', hex: '#B4A187',
    price: 199, warmth: 1, style: ['比例', '简约', '通勤'], occasions: ['commute', 'weekend'], merchant: merchants.daily,
    description: '浅色短版风衣，适合换季。深色内搭能把门襟与肩部轮廓衬得更清楚。',
  }),
  product('outer', {
    id: 'outer-quilt-black', name: '黑色绗缝外套', audience: 'unisex', color: '黑色', hex: '#2C2D2D',
    price: 199, warmth: 3, style: ['户外', '休闲'], occasions: ['weekend', 'outdoor'], merchant: merchants.craft,
    description: '短身绗缝款。保留内层空间，配较低视觉厚度的下装和鞋面。',
  }),
  product('outer', {
    id: 'outer-stone-fleece', name: '岩灰立领抓绒', audience: 'unisex', color: '岩灰', hex: '#81827A',
    price: 169, warmth: 3, style: ['户外', '休闲', '简约'], occasions: ['weekend', 'outdoor'], merchant: merchants.craft,
    description: '正面拉链与立领。搭圆领或低领内层，可减少领口堆叠。',
  }),
  product('outer', {
    id: 'outer-brown-vest', name: '烟棕绗缝背心', audience: 'unisex', color: '烟棕', hex: '#7A6355',
    price: 149, warmth: 2, style: ['休闲', '户外', '工装'], occasions: ['weekend', 'outdoor'], merchant: merchants.craft,
    description: '无袖外层，侧重躯干覆盖。内搭袖筒的松量决定整体活动空间。',
  }),

  product('top', {
    id: 'top-ivory-knit', name: '米白圆领薄针织', audience: 'unisex', color: '米白', hex: '#E2D9C3',
    price: 99, warmth: 2, style: ['简约', '通勤', '轻熟'], occasions: ['commute', 'weekend'], merchant: merchants.daily,
    description: '浅色基础内搭，领口完整露出。适合搭深灰或海军蓝外套。',
  }),
  product('top', {
    id: 'top-oat-sweat', name: '燕麦色圆领卫衣', audience: 'unisex', color: '燕麦色', hex: '#C7B79F',
    price: 119, warmth: 2, style: ['休闲', '工装'], occasions: ['weekend', 'outdoor'], merchant: merchants.craft,
    description: '落肩圆领，适合作为休闲中层。叠穿时注意袖口和肩部空间。',
  }),
  product('top', {
    id: 'top-blue-oxford', name: '雾蓝牛津纺衬衫', audience: 'male', color: '雾蓝', hex: '#889EAE',
    price: 119, warmth: 1, style: ['通勤', '简约'], occasions: ['commute', 'weekend'], merchant: merchants.daily,
    description: '低饱和蓝色，适合在灰或深蓝外套里露出一小段领缘。',
  }),
  product('top', {
    id: 'top-rust-knit', name: '铁锈红罗纹针织', audience: 'male', color: '铁锈红', hex: '#965747',
    price: 149, warmth: 3, style: ['工装', '休闲', '户外'], occasions: ['weekend', 'outdoor'], merchant: merchants.craft,
    description: '用小面积暖色提亮橄榄绿或灰色外层。外层的领口宜保持简洁。',
  }),
  product('top', {
    id: 'top-milk-cardigan', name: '奶白短针织开衫', audience: 'female', color: '奶白', hex: '#E9E0CD',
    price: 129, warmth: 2, style: ['比例', '轻熟', '简约'], occasions: ['commute', 'weekend'], merchant: merchants.studio,
    description: '短摆开衫，打开门襟可当叠穿中层。搭中高腰下装时注意摆长与腰头的关系。',
  }),
  product('top', {
    id: 'top-smoke-knit', name: '烟灰半高领针织', audience: 'female', color: '烟灰', hex: '#81818B',
    price: 119, warmth: 3, style: ['轻熟', '通勤', '简约'], occasions: ['commute', 'weekend', 'outdoor'], merchant: merchants.studio,
    description: '低反差烟灰，半高领适合外套敞开时单独显出内层。',
  }),
  product('top', {
    id: 'top-black-tee', name: '炭黑加厚长袖', audience: 'unisex', color: '炭黑', hex: '#373638',
    price: 79, warmth: 1, style: ['简约', '休闲'], occasions: ['commute', 'weekend', 'outdoor'], merchant: merchants.daily,
    description: '基础圆领和较薄袖口，方便塞进袖管较窄的外套。',
  }),
  product('top', {
    id: 'top-sage-halfzip', name: '鼠尾草绿半拉链', audience: 'unisex', color: '鼠尾草绿', hex: '#89947A',
    price: 139, warmth: 2, style: ['户外', '休闲'], occasions: ['weekend', 'outdoor'], merchant: merchants.craft,
    description: '低饱和绿能连接灰色外层和棕色下装。拉链可改变领口层次。',
  }),
  product('top', {
    id: 'top-wine-mockneck', name: '酒红细针半高领', audience: 'unisex', color: '酒红', hex: '#6D3F4A',
    price: 129, warmth: 2, style: ['轻熟', '简约'], occasions: ['commute', 'weekend'], merchant: merchants.studio,
    description: '饱和度适中的酒红内搭，通过大面积深色外层保留小范围的对比。', stock: false,
  }),

  product('bottom', {
    id: 'bottom-black-straight', name: '黑色直筒长裤', audience: 'male', color: '黑色', hex: '#2D2D32',
    price: 139, warmth: 2, style: ['简约', '通勤'], occasions: ['commute', 'weekend'], merchant: merchants.daily,
    description: '裤脚从膝部向下保持直线。可让鞋面与裤口留少量空间，减少积褶。',
  }),
  product('bottom', {
    id: 'bottom-indigo-denim', name: '靛蓝直筒牛仔裤', audience: 'male', color: '靛蓝', hex: '#424D6B',
    price: 169, warmth: 2, style: ['休闲', '工装', '简约'], occasions: ['weekend', 'outdoor'], merchant: merchants.craft,
    description: '深蓝无明显洗水效果，搭橄榄绿和燕麦色时层次清楚。',
  }),
  product('bottom', {
    id: 'bottom-clay-cargo', name: '泥棕直身工装裤', audience: 'male', color: '泥棕', hex: '#75644F',
    price: 179, warmth: 2, style: ['工装', '户外', '休闲'], occasions: ['weekend', 'outdoor'], merchant: merchants.craft,
    description: '裤腿保留活动空间，侧袋与上身口袋尽量一多一少。',
  }),
  product('bottom', {
    id: 'bottom-blue-highrise', name: '深蓝高腰直筒牛仔裤', audience: 'female', color: '深蓝', hex: '#455472',
    price: 149, warmth: 2, style: ['比例', '休闲', '简约'], occasions: ['commute', 'weekend'], merchant: merchants.daily,
    description: '直裤腿与明确腰头适合和短外套一起比较。实际裤长需按规格另行核对。',
  }),
  product('bottom', {
    id: 'bottom-light-tailored', name: '浅灰直筒通勤裤', audience: 'female', color: '浅灰', hex: '#A9A8AE',
    price: 159, warmth: 2, style: ['轻熟', '通勤', '简约'], occasions: ['commute', 'weekend'], merchant: merchants.studio,
    description: '用比外套浅一档的灰色分开上下身。较干净的裤口适合搭乐福鞋。',
  }),
  product('bottom', {
    id: 'bottom-charcoal-skirt', name: '炭灰直身半裙', audience: 'female', color: '炭灰', hex: '#53535D',
    price: 139, warmth: 1, style: ['轻熟', '通勤', '比例'], occasions: ['commute', 'weekend'], merchant: merchants.studio,
    description: '简洁中长半裙，裙摆与靴口的距离会影响视觉连贯，选购时注意长度。',
  }),
  product('bottom', {
    id: 'bottom-khaki-chino', name: '浅卡其直筒斜纹裤', audience: 'unisex', color: '浅卡其', hex: '#B5A17F',
    price: 119, warmth: 1, style: ['休闲', '简约', '通勤'], occasions: ['commute', 'weekend'], merchant: merchants.daily,
    description: '偏暖的中性裤色，可与燕麦内搭、墨蓝外套形成柔和分层。',
  }),
  product('bottom', {
    id: 'bottom-dark-corduroy', name: '深咖直身灯芯绒裤', audience: 'unisex', color: '深咖', hex: '#544235',
    price: 139, warmth: 3, style: ['工装', '休闲', '户外'], occasions: ['weekend', 'outdoor'], merchant: merchants.craft,
    description: '纵向纹理。上层可搭平滑或低纹理的衣料，避免整套都太厚重。',
  }),
  product('bottom', {
    id: 'bottom-stone-utility', name: '岩灰束脚休闲裤', audience: 'unisex', color: '岩灰', hex: '#727871',
    price: 129, warmth: 2, style: ['户外', '休闲', '工装'], occasions: ['weekend', 'outdoor'], merchant: merchants.craft,
    description: '裤口收窄，适合露出鞋面的轮廓。上身可保留一层轻薄外套。',
  }),

  product('shoes', {
    id: 'shoes-black-derby', name: '黑色圆头德比鞋', audience: 'male', color: '黑色', hex: '#292929',
    price: 179, warmth: 2, style: ['通勤', '简约'], occasions: ['commute', 'weekend'], merchant: merchants.footwear,
    description: '低调圆头和简洁鞋面。搭直筒长裤时可让鞋尖与少量鞋面露出来。',
  }),
  product('shoes', {
    id: 'shoes-brown-laceup', name: '深棕系带短靴', audience: 'male', color: '深棕', hex: '#514035',
    price: 219, warmth: 3, style: ['工装', '户外', '休闲'], occasions: ['weekend', 'outdoor'], merchant: merchants.footwear,
    description: '系带鞋面和短靴筒，搭深色直筒裤容易在裤口形成连续过渡。',
  }),
  product('shoes', {
    id: 'shoes-cocoa-ankle', name: '可可棕方头短靴', audience: 'female', color: '可可棕', hex: '#765849',
    price: 179, warmth: 3, style: ['比例', '轻熟', '通勤'], occasions: ['commute', 'weekend'], merchant: merchants.footwear,
    description: '鞋头有一定量感。短外套组合可用同深浅裤袜或裤腿连接靴口。',
  }),
  product('shoes', {
    id: 'shoes-black-loafer', name: '黑色低跟乐福鞋', audience: 'female', color: '黑色', hex: '#2C2B2D',
    price: 149, warmth: 1, style: ['轻熟', '通勤', '简约'], occasions: ['commute', 'weekend'], merchant: merchants.footwear,
    description: '较平缓的鞋面让裤脚更容易垂落。常与灰色通勤裤或深蓝直筒裤搭配。',
  }),
  product('shoes', {
    id: 'shoes-cream-sneaker', name: '米白复古运动鞋', audience: 'unisex', color: '米白', hex: '#DAD2C0',
    price: 109, warmth: 1, style: ['休闲', '简约', '比例'], occasions: ['commute', 'weekend', 'outdoor'], merchant: merchants.footwear,
    description: '低帮与浅色鞋面。搭卡其或灰色裤腿时让下半身少一点沉重感。',
  }),
  product('shoes', {
    id: 'shoes-moss-trail', name: '苔绿拼接徒步风休闲鞋', audience: 'unisex', color: '苔绿', hex: '#707852',
    price: 159, warmth: 2, style: ['户外', '休闲', '工装'], occasions: ['weekend', 'outdoor'], merchant: merchants.footwear,
    description: '鞋面有拼接和包边，适合与简洁裤口搭配。名称表示造型风格。',
  }),
  product('shoes', {
    id: 'shoes-stone-runner', name: '岩灰低帮休闲鞋', audience: 'unisex', color: '岩灰', hex: '#7C807D',
    price: 129, warmth: 2, style: ['休闲', '简约', '户外'], occasions: ['weekend', 'outdoor'], merchant: merchants.footwear,
    description: '中灰鞋面搭深蓝牛仔或卡其裤都容易过渡。适合放在低饱和配色里。',
  }),
  product('shoes', {
    id: 'shoes-navy-canvas', name: '海军蓝帆布休闲鞋', audience: 'unisex', color: '海军蓝', hex: '#3D4960',
    price: 99, warmth: 1, style: ['休闲', '简约'], occasions: ['weekend'], merchant: merchants.footwear,
    description: '低帮深蓝帆布鞋。轻松的周末组合中可与牛仔裤呼应。',
  }),
  product('shoes', {
    id: 'shoes-black-chelsea', name: '哑黑切尔西短靴', audience: 'unisex', color: '哑黑', hex: '#363536',
    price: 199, warmth: 3, style: ['轻熟', '通勤', '简约'], occasions: ['commute', 'weekend', 'outdoor'], merchant: merchants.footwear,
    description: '松紧结构和短靴筒，鞋面没有额外装饰。适合与利落的外套呼应。',
  }),
];
