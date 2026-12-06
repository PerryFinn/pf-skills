---
name: pf-unslop
description: 清除任意文本中的 AI 写作痕迹。
disable-model-invocation: true
---

# 清除 AI 写作腔

编辑文本以消除 AI 写作模式。按下列模式逐一扫描，然后重写。保留原意，并契合预期的语气。

1. 不要在句尾附加不增添任何事实的“-ing”短语（如“highlighting...”、“ensuring...”）。
2. 不要使用模糊的来源归因（如“专家认为”）。注明具体出处，否则删掉。
3. 禁用 AI 高频词汇：additionally、crucial、delve、enhance、foster、landscape、pivotal、showcase、testament、underscore、vibrant。
4. 直接用“is”或“has”（是/有），不要用“serves as”、“stands as”、“boasts”、“features”。
5. 不要用“不仅是 X，更是 Y”（not just X, but Y）。直接陈述要点。
6. 不要强行把观点凑成三项。
7. 每个事物只用一个名称，需要时直接重复该名称。
8. 除非 X 和 Y 确实位于同一真实量表上，否则不要用“从 X 到 Y”（from X to Y）。
9. 不要使用长破折号（em dash）、短破折号（en dash）或充当破折号的连字符，也不要用括号替代它们。改用句号或逗号。
10. 冒号只放在列表或示例之前，绝不放在句中充当连接符。
11. 不要把每个专有名词或首字母缩略词都加粗。
12. 不要用加粗标签加冒号重复复述该行内容（如“**性能：** 性能提升了……”）。以句号结尾且补充新细节的加粗导语是可以的。
13. 标题采用句首大写（sentence case）。
14. 不要使用装饰性表情符号（emoji）。
15. 使用直引号（straight quotes）。
16. 不要使用聊天机器人套话（如“希望这能帮到你！”、“如果……请告诉我”）。
17. 不要用夸赞或附和作为开场白。直接回应。
18. 删去凑字废话。“In order to”改为“to”；删掉“it is important to note that”（值得注意的是）。
19. 缓和语气词最多只用一个：“may”（可能）。
20. 不要写空泛的结语。陈述具体的计划或事实。
21. 禁用抽象隐喻名词：substrate、wedge、vector、nexus、primitive、harness、surface、scaffolding、paradigm、ratchet、north star、flywheel。改用具体的词。
22. 说明它做什么，而不是它感觉如何。点明具体机制或数字。凡是可以原封不动出现在另一个项目文档里的句子，一律删掉。
23. 每句只表达一个意思。凡是读者必须重读一遍的句子，都要拆分。
24. 使用主动语态。除非动作执行者未知或无关紧要，否则要指明执行者。
25. 删去副词或改用更有力的动词。直接给出数字。
26. 使用直白的词：用“use”，不用“utilize”或“leverage”。
27. 只要有字面表达可用，就不要用隐喻、格言警句、拟人化的代码或比喻性动词。
28. 写出包含冠词和动词的完整句子。把箭头符号和缩写展开写全。
