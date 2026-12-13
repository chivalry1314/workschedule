---
layout: home

hero:
  name: 排班系统操作手册
  text: 值班排班 · 一站式指南
  tagline: 面向员工与管理员的分角色操作说明，覆盖每个功能的使用流程
  actions:
    - theme: brand
      text: 快速开始
      link: /guide/login
    - theme: alt
      text: 管理员入门
      link: /admin/users

features:
  - icon: 📅
    title: 我的排班
    details: 在月历上自助填写值班计划，受管理员配置的时间窗与排班规则约束，点一天存一天。
    link: /guide/my-schedule
  - icon: 👥
    title: 总排班
    details: 全员排班一览表，管理员可直接调整任何人的排班，并导出 Excel。
    link: /guide/all-schedule
  - icon: 🔁
    title: 换班
    details: 与同事相互换班：发起申请、对方同意后自动交换，规则实时校验。
    link: /guide/swap
  - icon: ⚙️
    title: 管理后台
    details: 人员、角色、值班类型、排班规则与时间窗，全部按月份灵活配置。
    link: /admin/schedule-rules
---

## 系统简介

排班系统是一个面向多项目值班团队的在线排班工具，支持手机浏览器访问，采用「系统管理员 → 项目管理员 → 员工」的三级权限模式：

- **系统管理员**：创建和管理项目，可查看/操作所有项目数据。
- **项目管理员**：负责单个项目的人员、角色、班次、排班规则、模板和统计。
- **普通用户（员工）**：在开放时间内填写自己的值班计划，与同事发起换班，查看排班。

所有核心数据均按项目隔离，系统管理员可通过顶部切换器在不同项目间切换。

## 阅读指引

- **普通用户**：从 [登录与首次使用](guide/login.md) 开始，重点阅读「员工功能」章节。
- **项目管理员**：先阅读 [角色与权限](guide/roles.md)，再重点阅读「项目管理员 / 系统管理员功能」章节。
- **系统管理员**：建议先阅读 [角色与权限](guide/roles.md) 和 [项目管理](admin/projects.md)，再通读全部管理章节。

> 手册中的截图为占位图，后续请替换 `images/` 目录下的同名文件（见 [手册部署](deploy.md)）。
