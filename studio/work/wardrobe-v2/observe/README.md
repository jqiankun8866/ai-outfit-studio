# 单品观察

输入是一件衣服的照片，或一张主体明确的全身穿搭照。对拼图先分出每一格，对多人画面先选择主体。选择上装时取最外一层，选择下装时记录能看到的下装证据。

在仓库的 `studio/` 目录执行以下命令，在本机已配置 Ollama 视觉模型时会读取照片并打印结构化观察。默认模型为 qwen3-vl:4b，可用环境变量 FITTING_VISION_MODEL 或 --model 指定本机模型。

    node work/wardrobe-v2/observe/cli.cjs --image 照片.jpg --slot top --output 观察.json

缺少模型时先生成空表，查看原图填写，再导入已复核属性。填写者在能辨认款式、主色与可见证据时把 status 填为 confirmed。无法确定独立单品或裙裤归属时保留 review。observed、unknown、excluded 分别写可见信息、疑点和排除的遮挡物。照片字节指纹和上下装位置在导入时再次核对。

    node work/wardrobe-v2/observe/cli.cjs --image 照片.jpg --slot top --blank --output 待填.json
    node work/wardrobe-v2/observe/cli.cjs --image 照片.jpg --slot top --reviewed 待填.json --output 已核对.json

observations.json 是此次八套的首次观察。Codex 在会话中看原图，记录每件近似款和疑点。sourceRegion 指回原始拼图的相应一格；这是来源定位。渲染阶段读取款式字段，不用这些像素制作布料。sourceSha256 绑定原文件。色号为照片光照下的视觉近似，material 表示外观。第 02、06 套各有一个待核实的下装候选。

    node work/wardrobe-v2/observe/verify.cjs
