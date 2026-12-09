# 分支协作

本项目采用 Git Flow。日常集成使用 `develop`，`main` 保存可发布版本。

| 工作 | 从哪里创建 | 完成时合入 |
| --- | --- | --- |
| 功能或日常修复 `feature/<名称>` | `develop` | `develop` |
| 发布准备 `release/<版本>` | `develop` | `main` 和 `develop`，在 `main` 的发布提交上打 `v<版本>` 标签 |
| 已发布版本的紧急修复 `hotfix/<名称>` | `main` | `main` 和 `develop`，在 `main` 的修复发布提交上打标签 |

例如开发商品链接导入，先运行 `git switch develop`，再运行 `git switch -c feature/product-link-import`。
