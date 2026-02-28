# UML 类图说明

## 文件说明

- `UML_DIAGRAM.puml` - 完整的 PlantUML 格式 UML 类图

## 如何查看 UML 图

### 方法1: 在线查看
1. 访问 [PlantUML Online Server](http://www.plantuml.com/plantuml/uml/)
2. 复制 `UML_DIAGRAM.puml` 文件内容
3. 粘贴到在线编辑器中即可查看

### 方法2: VS Code 插件
1. 安装 VS Code 插件 "PlantUML"
2. 打开 `UML_DIAGRAM.puml` 文件
3. 按 `Alt+D` 预览图表

### 方法3: 命令行工具
```bash
# 安装 PlantUML (需要 Java)
# Windows: choco install plantuml
# Mac: brew install plantuml
# Linux: apt-get install plantuml

# 生成 PNG 图片
plantuml UML_DIAGRAM.puml

# 生成 SVG 图片
plantuml -tsvg UML_DIAGRAM.puml
```

## 架构层次说明

### 1. REST API 层
- **Server**: Express.js 服务器，处理 HTTP 请求和响应

### 2. 业务逻辑层
- **InsightFacade**: 门面模式，提供统一的业务接口
- **IInsightFacade**: 接口定义

### 3. 处理器层
- **DatasetProcessor**: 处理 Sections 类型数据集
- **RoomProcessor**: 处理 Rooms 类型数据集
- **QueryProcessor**: 执行查询操作

### 4. 数据模型层
- **DatasetModel**: 数据集模型
- **Section**: 课程章节领域模型
- **Room**: 房间领域模型

### 5. 查询模型层
- **QueryModel**: 查询模型构建器
- **QueryNode**: 查询节点接口（策略模式）
  - **AndNode**, **OrNode**, **NotNode**: 逻辑节点
  - **NumericComparatorNode**, **StringComparatorNode**: 比较节点

### 6. 支持服务层
- **HTMLParser**: HTML 解析工具
- **GeolocationService**: 地理定位服务

## 设计模式

1. **Facade Pattern (门面模式)**: `InsightFacade` 提供简化的接口
2. **Builder Pattern (建造者模式)**: `QueryModel` 构建复杂查询结构
3. **Strategy Pattern (策略模式)**: `QueryNode` 的不同实现提供不同的评估策略

## 主要关系

- **Server** → **InsightFacade**: 服务器使用门面
- **InsightFacade** → **Processors**: 门面协调各个处理器
- **Processors** → **Models**: 处理器创建和操作数据模型
- **QueryProcessor** → **QueryModel**: 查询处理器使用查询模型
- **QueryModel** → **QueryNode**: 查询模型包含查询节点树

