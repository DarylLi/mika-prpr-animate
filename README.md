# NT动漫每周放送列表爬虫

这是一个用于爬取 NT动漫网站（https://www.ntdm8.com/）每周放送列表数据的 Node.js 爬虫脚本（TypeScript版本）。

## 功能特点

- ✅ 自动爬取网站上的每周放送列表数据
- ✅ 解析动漫标题、更新状态（更新至XX集/完结）、是否为新番
- ✅ 提取详情页链接：每个番剧的详情页URL
- ✅ 从详情页获取图片URL
- ✅ **图片缓存机制**：避免重复请求，提升效率
- ✅ 将数据保存为结构化的 JSON 文件
- ✅ 包含数据摘要和统计信息
- ✅ **TypeScript支持**：完整的类型定义，更好的代码提示和错误检查

## 安装依赖

```bash
npm install
```

## 使用方法

### 开发模式（直接运行TypeScript，无需编译）

```bash
npm run dev
```

### 生产模式（编译后运行）

```bash
# 构建TypeScript代码
npm run build

# 运行编译后的代码
npm start
```

### 使用 tsdown 构建（CommonJS格式）

```bash
# 使用 tsdown 构建为 CommonJS 格式
npm run tsdown-build

# 运行 tsdown 构建的版本
npm run tsdown-start
```

### 构建命令

- `npm run build` - 使用 TypeScript 编译器编译到 `dist/` 目录
- `npm run build:watch` - 监听模式编译（开发时使用）
- `npm run tsdown-build` - 使用 tsdown 构建为 CommonJS 格式（输出到 `tsdown-output/`）
- `npm run dev` - 直接运行TypeScript源码（使用tsx，无需编译）
- `npm run clean` - 清理构建输出目录

## 项目结构

```
.
├── src/              # TypeScript源代码
│   ├── index.ts      # 入口文件
│   ├── crawler.ts    # 主爬虫脚本
│   └── types.ts      # 类型定义
├── dist/             # TypeScript编译后的JavaScript代码（ES模块）
├── tsdown-output/    # tsdown构建输出（CommonJS格式，可选）
├── tsconfig.json     # TypeScript配置文件
├── tsdown.config.ts  # tsdown配置文件
├── package.json      # 项目配置
├── weekly_schedule.json  # 输出数据文件
└── images.json       # 图片URL缓存文件（自动生成）
```

## 输出文件

运行成功后，会在当前目录生成以下文件：

### weekly_schedule.json

包含爬取的每周放送列表数据，结构如下：

```json
{
  "source": "https://www.ntdm8.com",
  "crawlTime": "2025-01-XX...",
  "schedule": {
    "周一": [
      {
        "title": "动漫标题",
        "status": "更新至05集",
        "isNew": false,
        "imageUrl": "https://...",
        "detailUrl": "https://www.ntdm8.com/video/xxx.html",
        "rawText": "原始文本"
      }
    ],
    "周二": [...],
    "周三": [...],
    "周四": [...],
    "周五": [...],
    "周六": [...],
    "周日": [...],
    "全部": [...]
  },
  "summary": {
    "total": 100,
    "byDay": {
      "周一": 20,
      "周二": 20,
      "周三": 15,
      "周四": 15,
      "周五": 10,
      "周六": 10,
      "周日": 10,
      "全部": 100
    }
  }
}
```

### images.json

图片URL缓存文件，用于存储已获取的图片URL，避免重复请求详情页。格式：

```json
{
  "https://www.ntdm8.com/video/xxx.html": "https://image-url.jpg",
  ...
}
```

### 字段说明

- `title`: 动漫标题
- `status`: 更新状态（"更新至XX集" 或 "完结"）
- `isNew`: 是否为新番标记（New!）
- `imageUrl`: 图片URL（从详情页获取，可能为null）
- `detailUrl`: 详情页链接
- `rawText`: 原始HTML文本（用于调试）

## 工作原理

1. **获取主页内容**：使用原生 `https` 模块获取网站首页
2. **解析周几标签**：使用 `.new_anime_btn.highlighttag` 选择器找到所有周几标签
3. **匹配内容区域**：使用 `.mod` 选择器配合 `.eq(i)` 匹配对应的周几内容
4. **提取番剧信息**：从 `.one_new_anime` 元素中提取标题、集数和链接
5. **获取图片URL**：
   - 首先检查 `images.json` 缓存
   - 如果缓存中没有，访问详情页获取（使用 `img.poster` 选择器）
   - 将获取到的图片URL保存到缓存中
6. **保存数据**：将所有数据保存为 JSON 文件

## 图片缓存机制

脚本实现了智能的图片缓存机制：

- 首次运行时会访问每个番剧的详情页获取图片URL
- 获取到的图片URL会保存到 `images.json` 文件中
- 后续运行时会优先使用缓存，只获取新番剧的图片
- 这样可以大大减少请求次数，提升运行速度

## 注意事项

1. ⚠️ 请遵守网站的 robots.txt 和使用条款
2. ⚠️ 脚本已内置请求延迟（200ms），避免对服务器造成压力
3. ⚠️ 如果网站结构发生变化，可能需要调整解析逻辑
4. ⚠️ 首次运行获取图片可能需要较长时间，请耐心等待
5. ⚠️ 如果某个详情页无法访问，脚本会跳过并继续处理其他番剧

## 依赖项

### 运行时依赖
- **cheerio**: 用于解析 HTML（类似 jQuery）
- **原生 https 模块**: 用于发送 HTTP 请求（Node.js 内置，无需安装）

### 开发依赖
- **typescript**: TypeScript编译器
- **@types/node**: Node.js类型定义
- **tsx**: 直接运行TypeScript代码（开发时使用）
- **rimraf**: 跨平台删除工具（用于清理构建目录）
- **tsdown**: TypeScript打包工具（可选，用于生成CommonJS格式）

## 技术特点

- 🚀 使用原生 `https` 模块，无需额外依赖
- 🎯 精确的 CSS 选择器，直接匹配网站结构
- 💾 智能缓存机制，避免重复请求
- 📦 TypeScript 类型安全，减少运行时错误
- 🔧 清晰的代码结构，易于维护和扩展
- 📝 ES 模块支持，使用 `.js` 扩展名导入（符合 Node.js ES 模块规范）

## 故障排除

### 如果爬取不到数据

1. 检查网络连接是否正常
2. 检查网站是否可访问（https://www.ntdm8.com）
3. 查看控制台输出的错误信息
4. 检查网站结构是否发生变化（可能需要更新选择器）

### 如果图片获取失败

1. 检查 `images.json` 文件是否存在且格式正确
2. 检查详情页URL是否有效
3. 某些番剧可能没有图片，这是正常现象

### 如果模块导入错误

- 确保使用 `npm run build` 构建后再运行
- 源代码中使用 `.js` 扩展名导入（如 `import { main } from "./crawler.js"`）
- 这是 Node.js ES 模块的要求，即使源文件是 `.ts`

