# Architecture and Design Documentation

## A. For Engineers

### Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────┐
│                         Frontend Layer                          │
│  ┌──────────────────────────────────────────────────────────┐ │
│  │  frontend/public/index.html                                │ │
│  │  - HTML/CSS/JavaScript (Vanilla JS)                        │ │
│  │  - Chart.js for visualizations                            │ │
│  │  - Fetch API for HTTP requests                             │ │
│  └──────────────────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────────────────┘
                              │
                              │ HTTP/REST (Fetch API)
                              │
┌─────────────────────────────────────────────────────────────────┐
│                         REST API Layer                          │
│  ┌──────────────────────────────────────────────────────────┐ │
│  │  Server.ts (Express.js)                                   │ │
│  │  - Route handlers                                         │ │
│  │  - Request validation                                     │ │
│  │  - Error handling                                         │ │
│  │  - CORS middleware                                        │ │
│  └──────────────────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────────────────┘
                              │
                              │ Method calls
                              │
┌─────────────────────────────────────────────────────────────────┐
│                      Business Logic Layer                        │
│  ┌──────────────────────────────────────────────────────────┐ │
│  │  InsightFacade (Facade Pattern)                            │ │
│  │  - Dataset management                                     │ │
│  │  - Persistence (disk I/O)                                 │ │
│  │  - Coordinates processors                                 │ │
│  └──────────────────────────────────────────────────────────┘ │
│                              │                                  │
│        ┌──────────────────────┼──────────────────────┐         │
│        │                      │                      │         │
│  ┌─────▼─────┐      ┌─────────▼─────────┐   ┌────────▼──────┐ │
│  │ Dataset   │      │ QueryProcessor    │   │ RoomProcessor │ │
│  │ Processor │      │                   │   │               │ │
│  │           │      │ - QueryModel      │   │               │ │
│  │ - Parse   │      │ - QueryNode       │   │               │ │
│  │ - Validate│    │ - Execute queries     │   │               │ │
│  └───────────┘      └───────────────────┘   └────────────────┘ │
│        │                                                       │
│  ┌─────▼──────────────────────────────────────────────────┐  │
│  │  Supporting Classes                                      │  │
│  │  - Section, Room (Domain Models)                        │  │
│  │  - HTMLParser, Parser (Parsing utilities)                │  │
│  │  - GeolocationService (Geocoding)                        │  │
│  └──────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────┘
                              │
                              │ File I/O
                              │
┌─────────────────────────────────────────────────────────────────┐
│                         Data Layer                               │
│  ┌──────────────────────────────────────────────────────────┐ │
│  │  ./data/ directory                                        │ │
│  │  - JSON files (persisted datasets)                        │ │
│  │  - One file per dataset                                   │ │
│  └──────────────────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────────────────┘
```

### UML Class Diagram

以下 UML 类图展示了系统的主要类和它们之间的关系：

```mermaid
classDiagram
    %% REST API Layer
    class Server {
        -port: number
        -express: Application
        -facade: InsightFacade
        +start(): Promise~void~
        +stop(): Promise~void~
        -putDataset(req, res)
        -deleteDataset(req, res)
        -postQuery(req, res)
        -getDatasets(req, res)
        -getInsights(req, res)
    }

    %% Business Logic Layer
    class IInsightFacade {
        <<interface>>
        +addDataset(id, content, kind): Promise~string[]~
        +removeDataset(id): Promise~string~
        +performQuery(query): Promise~InsightResult[]~
        +listDatasets(): Promise~InsightDataset[]~
    }

    class InsightFacade {
        -datasets: DatasetModel[]
        -dataDir: string
        +addDataset(id, content, kind): Promise~string[]~
        +removeDataset(id): Promise~string~
        +performQuery(query): Promise~InsightResult[]~
        +listDatasets(): Promise~InsightDataset[]~
        -getDataset(datasetId): Promise~DatasetModel~
        -loadDatasetsFromDisk(): Promise~void~
    }

    %% Processors
    class DatasetProcessor {
        +{static} idValid(id): boolean
        +{static} processDataset(id, content, kind): Promise~DatasetModel~
        +{static} parseZipContent(content): Promise~JSZip~
        +{static} extractSections(zip): Promise~Section[]~
    }

    class RoomProcessor {
        -geoService: GeolocationService
        +processRoomDataset(id, content, kind): Promise~DatasetModel~
        -extractRooms(zip): Promise~Room[]~
    }

    class QueryProcessor {
        -dataset: DatasetModel
        -model: QueryModel
        +run(): InsightResult[]
        -filterRows(data): Array~Section|Room~
        -applyTransformations(rows): InsightResult[]
    }

    %% Domain Models
    class DatasetModel {
        +id: string
        +kind: InsightDatasetKind
        +numRows: number
        +sections?: Section[]
        +rooms?: Room[]
        +getData(): Section[]|Room[]
    }

    class Section {
        +id: string
        +course: string
        +title: string
        +professor: string
        +subject: string
        +year: number
        +avg: number
        +pass: number
        +fail: number
    }

    class Room {
        +fullname: string
        +shortname: string
        +number: string
        +address: string
        +lat: number
        +lon: number
        +seats: number
        +type: string
        +isValid(): boolean
    }

    %% Query Model
    class QueryModel {
        +root: QueryNode
        +columns: string[]
        +groupKeys: string[]
        +applyRules: ApplyRule[]
        +build(query): void
    }

    class QueryNode {
        <<interface>>
        +evaluate(row): boolean
    }

    class AndNode {
        -children: QueryNode[]
        +evaluate(row): boolean
    }

    class OrNode {
        -children: QueryNode[]
        +evaluate(row): boolean
    }

    class NumericComparatorNode {
        -key: string
        -value: number
        +evaluate(row): boolean
    }

    class StringComparatorNode {
        -key: string
        -target: string
        +evaluate(row): boolean
    }

    %% Supporting Services
    class HTMLParser {
        +{static} parseBuildingsIndex(html): BuildingInfo[]
        +{static} parseRooms(html): RoomInfo[]
    }

    class GeolocationService {
        -teamNumber: string
        +getGeolocation(address): Promise~{lat, lon}~
    }

    %% Error Classes
    class InsightError {
        +message: string
    }

    class NotFoundError {
        +message: string
    }

    class ResultTooLargeError {
        +message: string
    }

    %% Relationships
    Server --> InsightFacade : uses
    InsightFacade ..|> IInsightFacade : implements
    InsightFacade --> DatasetProcessor : uses
    InsightFacade --> RoomProcessor : uses
    InsightFacade --> QueryProcessor : uses
    InsightFacade --> QueryModel : uses
    InsightFacade --> DatasetModel : manages
    InsightFacade --> InsightError : throws
    InsightFacade --> NotFoundError : throws

    DatasetProcessor --> DatasetModel : creates
    DatasetProcessor --> Section : creates

    RoomProcessor --> DatasetModel : creates
    RoomProcessor --> Room : creates
    RoomProcessor --> HTMLParser : uses
    RoomProcessor --> GeolocationService : uses

    QueryProcessor --> DatasetModel : uses
    QueryProcessor --> QueryModel : uses
    QueryProcessor --> Section : processes
    QueryProcessor --> Room : processes
    QueryProcessor --> ResultTooLargeError : throws

    QueryModel --> QueryNode : contains
    AndNode ..|> QueryNode : implements
    OrNode ..|> QueryNode : implements
    NumericComparatorNode ..|> QueryNode : implements
    StringComparatorNode ..|> QueryNode : implements

    DatasetModel --> Section : contains
    DatasetModel --> Room : contains
```

**图例说明：**
- **实线箭头 (-->)**：表示依赖关系（uses, creates, manages）
- **虚线箭头 (..|>)**：表示实现关系（implements）
- **设计模式**：
  - **Facade Pattern**: `InsightFacade` 提供统一的业务接口
  - **Strategy Pattern**: `QueryNode` 的不同实现提供不同的查询策略
  - **Builder Pattern**: `QueryModel` 构建复杂的查询结构

### High-Level Design Analysis

#### Strengths

1. **Separation of Concerns (SoC) and Layered Architecture**
   - The system follows a clear three-layer architecture: Frontend, REST API, and Business Logic
   - Each layer has distinct responsibilities, promoting **high cohesion** within layers
   - The **Facade Pattern** (InsightFacade) provides a simplified interface to complex subsystems (processors, persistence)
   - This separation makes the system **highly testable** - each layer can be tested independently
   - Example: Integration tests can test the REST API without needing the frontend, and unit tests can test processors in isolation

2. **Low Coupling Between Components**
   - Frontend and backend are completely decoupled - they communicate only through REST API contracts
   - Processors (DatasetProcessor, QueryProcessor, RoomProcessor) are independent and can be modified without affecting each other
   - The use of interfaces (IInsightFacade) allows for dependency inversion, reducing coupling
   - This design enables **easy extensibility** - new dataset types or query operations can be added without modifying existing code

#### Weaknesses

1. **God Object Anti-Pattern and Violation of Single Responsibility Principle**
   - **Critical Design Flaw**: The `InsightFacade` class is a **God Object** that violates the Single Responsibility Principle (SRP) in multiple ways. It simultaneously handles:
     - Business logic coordination (orchestrating processors)
     - Data persistence (direct file I/O with fs-extra)
     - Memory management (maintaining in-memory dataset array)
     - Data reconstruction (reconstructing objects from JSON)
     - Initialization logic (async directory setup)
   - **High Coupling**: The Facade has **tight coupling** to the file system implementation. Every method that needs persistence directly calls `fs-extra` methods, making it impossible to swap storage backends (database, cloud storage, in-memory cache) without modifying the core business logic class.
   - **Low Cohesion**: The class mixes concerns that should be separated - persistence logic is intertwined with business logic, making the class **highly cohesive in the wrong way** (doing too many unrelated things).
   - **Poor Testability**: This design makes unit testing extremely difficult. To test business logic, we must either:
     - Mock the entire file system (complex and brittle)
     - Create actual files on disk (slow, requires cleanup, not isolated)
     - Accept that we're testing persistence along with business logic (violates test isolation)
   - **Code Smell**: This is a classic example of the **God Object** code smell - a class that knows too much and does too much. It's also a violation of the **Open/Closed Principle** - we cannot extend persistence behavior without modifying the Facade.
   - **Impact**: This design flaw makes the system **rigid and fragile**. Any change to persistence requirements (e.g., adding caching, switching to a database, implementing data versioning) requires touching the core business logic, increasing the risk of introducing bugs.
   - **Improvement**: Implement the **Repository Pattern** to abstract persistence. Create a `DatasetRepository` interface with implementations like `FileSystemRepository` and `DatabaseRepository`. The Facade should depend on the repository abstraction, not concrete file system operations. This would achieve **dependency inversion** and dramatically improve testability and flexibility.

### End-to-End Workflow: Adding a Dataset and Viewing Insights

**Workflow: User adds a dataset and views insights**

```
1. User Action (Frontend)
   └─> User fills form: ID="ubc2024", selects ZIP file
       └─> JavaScript: addDataset() function
           └─> Fetch API: PUT /dataset/ubc2024/sections
               └─> Body: ZIP file (binary/base64)

2. REST API Layer (Server.ts)
   └─> putDataset() handler receives request
       └─> Validates Content-Type
       └─> Converts body to base64 string
       └─> Calls: facade.addDataset("ubc2024", content, Sections)

3. Business Logic Layer (InsightFacade)
   └─> Validates ID (no underscores/spaces)
   └─> Checks for duplicates
   └─> Calls: DatasetProcessor.processDataset()
       └─> Unzips file
       └─> Parses HTML files
       └─> Creates Section objects
       └─> Returns DatasetModel
   └─> Saves to disk: ./data/ubc2024.json
   └─> Returns: ["ubc2024", ...other datasets]

4. REST API Response
   └─> Server sends: 200 OK, { result: ["ubc2024", ...] }

5. Frontend Update
   └─> JavaScript receives response
       └─> Updates dataset list (no page refresh)
       └─> Calls: loadDatasets() → GET /datasets

6. User Views Insights
   └─> User selects "ubc2024" from dropdown
       └─> JavaScript: loadInsights("ubc2024")
           └─> Fetch API: GET /insights/ubc2024

7. REST API Layer
   └─> getInsights() handler
       └─> Calls: facade.listDatasets() to load dataset metadata (numRows, kind)
       └─> Determines size (small/medium/large) by inspecting dataset content (unique courses/departments)
       └─> Calls: facade.performQuery() multiple times
           └─> Query 1: Average grades grouped by dept/course/year
           └─> Query 2: Pass/fail rates grouped by dept/course/year
           └─> Query 3: Enrollment grouped by dept/course/year
       └─> Returns: { result: { size, numRows, averageBy..., ... } }

8. Frontend Visualization
   └─> JavaScript receives insights data
       └─> Sorts data (high to low for large/medium)
       └─> Renders charts using Chart.js
       └─> Updates UI with three visual charts
```

**Data Flow:**
- **Request**: ZIP file (binary) → base64 string → parsed Sections → DatasetModel
- **Response**: DatasetModel → JSON → HTTP response → JavaScript objects → Chart data
- **Persistence**: DatasetModel → JSON file on disk → loaded on server restart

### Alternative Design Comparison

#### Alternative Design: Monolithic Server with All Logic in One Class

**Description**: A simpler, more naive design where all business logic is contained directly in the `Server` class without separation of concerns. This design represents a common starting point for many projects before refactoring.

**Key Characteristics:**
- **No Facade Pattern**: All business logic methods are directly in the `Server` class
- **No Separate Processors**: Dataset processing, query execution, and room processing are all methods in a single `DataHandler` class
- **No Query Model**: Queries are parsed and executed directly from JSON objects without a structured model
- **No Interface Abstraction**: Direct use of concrete classes, no dependency inversion
- **Tight Coupling**: Business logic, persistence, and HTTP handling are all intertwined

**Architecture Diagram:**
```
┌─────────────────────────────────────────────────────────┐
│                    Server (Monolithic)                     │
│  ┌────────────────────────────────────────────────────┐  │
│  │  - HTTP route handlers                              │  │
│  │  - Dataset processing logic                         │  │
│  │  - Query execution logic                           │  │
│  │  - File I/O operations                             │  │
│  │  - Data validation                                 │  │
│  │  - All business rules                              │  │
│  └────────────────────────────────────────────────────┘  │
│                          │                                │
│  ┌────────────────────────▼──────────────────────────┐  │
│  │         DataHandler (God Object)                   │  │
│  │  - processSectionsDataset()                        │  │
│  │  - processRoomsDataset()                           │  │
│  │  - executeQuery()                                  │  │
│  │  - parseZipFile()                                  │  │
│  │  - filterData()                                    │  │
│  │  - groupData()                                     │  │
│  │  - aggregateData()                                 │  │
│  └────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────┘
```

**Comparison:**

| Aspect | Alternative Design (Monolithic) | Current Design (Layered with Facade) |
|--------|-------------------------------|-------------------------------------|
| **Separation of Concerns** | **Poor** - All logic in one place | **Good** - Clear layer separation |
| **Testability** | **Difficult** - Must test HTTP + business logic together | **Easy** - Can test layers independently |
| **Maintainability** | **Poor** - Changes affect entire class | **Good** - Changes isolated to specific components |
| **Code Reusability** | **Low** - Logic tied to HTTP context | **High** - Processors can be reused |
| **Complexity** | **Lower** - Fewer classes, simpler structure | **Higher** - More classes, but clearer responsibilities |
| **Extensibility** | **Difficult** - Must modify large class | **Easy** - Add new processors without changing existing code |
| **Coupling** | **High** - Everything depends on Server | **Low** - Components are loosely coupled |
| **Single Responsibility** | **Violated** - Server does everything | **Followed** - Each class has one responsibility |
| **Development Speed** | **Faster initially** - Quick to write | **Slower initially** - More upfront design |
| **Long-term Cost** | **Higher** - Harder to maintain and extend | **Lower** - Easier to maintain and extend |

**Why We Chose Current Design:**

1. **Maintainability and Testability**
   - **Alternative**: Testing requires spinning up HTTP server, making actual HTTP requests. Cannot test business logic in isolation.
   - **Current**: Can unit test `InsightFacade` and processors independently. Integration tests only needed for HTTP layer.
   - **Benefit**: Faster test execution, easier debugging, better test coverage.

2. **Separation of Concerns**
   - **Alternative**: Adding a new dataset type requires modifying the large `Server` class, risking breaking existing functionality.
   - **Current**: Add a new processor class (e.g., `BuildingProcessor`) without touching existing code.
   - **Benefit**: Follows Open/Closed Principle - open for extension, closed for modification.

3. **Code Reusability**
   - **Alternative**: Business logic is tied to Express.js request/response objects, cannot be reused in CLI tools or other contexts.
   - **Current**: `InsightFacade` and processors are framework-agnostic, can be used in any context.
   - **Benefit**: Can build CLI tools, batch scripts, or other interfaces using the same business logic.

**Refactoring Path from Alternative to Current Design:**

The following refactoring steps can transform the alternative design into our current design:

1. **Extract Facade Pattern**
   - Move all business logic methods from `Server` to a new `InsightFacade` class
   - Server now only handles HTTP concerns (parsing requests, sending responses)
   - **Benefit**: Separates HTTP layer from business logic

2. **Extract Processor Classes**
   - Extract `processSectionsDataset()` → `DatasetProcessor` class
   - Extract `processRoomsDataset()` → `RoomProcessor` class
   - Extract `executeQuery()` → `QueryProcessor` class
   - **Benefit**: Each processor has single responsibility, easier to test and maintain

3. **Introduce Query Model**
   - Replace direct JSON query parsing with `QueryModel` builder
   - Extract query node evaluation logic into separate `QueryNode` classes
   - **Benefit**: Structured query representation, easier to validate and extend

4. **Extract Interface**
   - Create `IInsightFacade` interface
   - Make `InsightFacade` implement the interface
   - **Benefit**: Enables dependency inversion, easier to mock for testing

5. **Separate Domain Models**
   - Extract data structures into `Section`, `Room`, `DatasetModel` classes
   - Replace raw JSON objects with typed domain models
   - **Benefit**: Type safety, clearer data contracts

**When Alternative Design Might Be Acceptable:**
- Prototype or proof-of-concept phase
- Very small project with single developer
- Short-lived application (< 3 months)
- When speed of initial development is more important than long-term maintainability

**Tradeoffs:**

1. **Initial Development Speed vs. Long-term Maintainability**
   - **Alternative**: Faster to write initially - just put everything in one class
   - **Current**: More upfront design time, but much easier to maintain and extend
   - **Decision**: Chose current design because this is a production system that will evolve over time

2. **Simplicity vs. Flexibility**
   - **Alternative**: Simpler structure, fewer files to navigate
   - **Current**: More files, but each file has clear purpose and is easier to understand
   - **Decision**: Chose current design because the complexity is justified by improved maintainability

#### Alternative Design UML Class Diagram

以下 UML 类图展示了替代设计的类结构（更简单但耦合度更高）：

```mermaid
classDiagram
    %% Monolithic Server
    class Server {
        -port: number
        -express: Application
        -dataHandler: DataHandler
        -datasets: Map~string, any~
        +start(): Promise~void~
        +stop(): Promise~void~
        -putDataset(req, res): void
        -deleteDataset(req, res): void
        -postQuery(req, res): void
        -getDatasets(req, res): void
        -getInsights(req, res): void
        -validateDatasetId(id): boolean
        -saveDatasetToDisk(id, data): void
        -loadDatasetFromDisk(id): any
    }

    %% God Object - All Processing Logic
    class DataHandler {
        +processSectionsDataset(id, content): any[]
        +processRoomsDataset(id, content): any[]
        +executeQuery(queryJson, datasetId): any[]
        -parseZipFile(content): JSZip
        -extractSectionsFromZip(zip): any[]
        -extractRoomsFromZip(zip): any[]
        -parseHTML(html): any
        -getGeolocation(address): {lat, lon}
        -filterData(data, whereClause): any[]
        -groupData(data, groupKeys): Map~string, any[]~
        -aggregateData(group, applyRules): any
        -calculateAverage(values): number
        -calculateSum(values): number
        -sortResults(results, order): void
        -validateQuery(queryJson): boolean
    }

    %% No separate domain models - just JSON objects
    note for Server "Monolithic Design:\nAll HTTP handling,\nvalidation, and\nbusiness logic in one class"
    
    note for DataHandler "God Object Anti-Pattern:\nHandles dataset processing,\nquery execution, parsing,\ngeocoding, aggregation -\neverything in one class"

    %% Relationships
    Server --> DataHandler : uses
    Server --> Map : manages datasets
    DataHandler --> JSZip : uses for parsing
    DataHandler --> http : uses for geocoding

    %% No interfaces, no processors, no models
    %% Everything is tightly coupled
```

**对比说明：**

| 设计元素 | Alternative Design | Current Design |
|---------|-------------------|----------------|
| **类数量** | 2个主要类 | 15+个类 |
| **职责分离** | ❌ 所有逻辑在一个类中 | ✅ 每个类单一职责 |
| **接口抽象** | ❌ 无接口 | ✅ 有IInsightFacade接口 |
| **处理器分离** | ❌ 所有处理在DataHandler中 | ✅ 独立的Processor类 |
| **查询模型** | ❌ 直接解析JSON | ✅ QueryModel + QueryNode |
| **领域模型** | ❌ 使用JSON对象 | ✅ Section, Room类 |
| **测试难度** | ❌ 难以单元测试 | ✅ 易于单元测试 |
| **代码复用** | ❌ 逻辑与HTTP绑定 | ✅ 业务逻辑可复用 |

**重构路径示例：**

从Alternative Design重构到Current Design的关键步骤：

1. **Extract Method → Extract Class (DataHandler → Processors)**
   ```
   DataHandler.processSectionsDataset() 
   → DatasetProcessor.processDataset()
   ```

2. **Extract Class (Server → InsightFacade)**
   ```
   Server中的业务逻辑方法
   → InsightFacade类
   ```

3. **Introduce Parameter Object (Query JSON → QueryModel)**
   ```
   直接解析query JSON对象
   → QueryModel.build(query)
   ```

4. **Replace Primitive with Object (JSON → Domain Models)**
   ```
   使用any[]和JSON对象
   → Section[], Room[], DatasetModel
   ```

### REST API Design

#### REST Endpoints

| HTTP Method | URL (Noun) | Action | Description |
|-------------|------------|--------|-------------|
| `GET` | `/datasets` | List | Returns array of all added datasets with metadata |
| `PUT` | `/dataset/:id/:kind` | Create/Update | Adds a new dataset or replaces existing one |
| `DELETE` | `/dataset/:id` | Delete | Removes a dataset by ID |
| `GET` | `/dataset/:id/sections` | Read | Returns raw section data for a dataset |
| `GET` | `/insights/:id` | Read | Returns pre-computed insights (charts data) for a dataset |
| `POST` | `/query` | Execute | Performs a query on datasets and returns results |
| `GET` | `/echo/:msg` | Echo | Test endpoint (echoes message) |
| `POST` | `/test/reset` | Reset | Test helper to reset server state |

#### Design Justification

**Why these endpoints?**

1. **Resource-Based Naming (RESTful)**
   - `/datasets` (plural) for collection operations
   - `/dataset/:id` (singular) for individual resource operations
   - Follows REST convention: nouns represent resources, verbs (HTTP methods) represent actions

2. **Hierarchical Structure**
   - `/dataset/:id/sections` shows that sections are a sub-resource of a dataset
   - `/insights/:id` treats insights as a derived resource from datasets
   - This makes the API intuitive and self-documenting

**Two Design Benefits:**

1. **Statelessness and Scalability**
   - Each request contains all information needed (no server-side session state)
   - Server can handle requests from any client without maintaining context
   - Enables horizontal scaling - multiple server instances can handle requests independently
   - Example: `GET /insights/ubc2024` is self-contained - server doesn't need to remember previous requests

2. **Cacheability and Performance**
   - GET requests (`/datasets`, `/insights/:id`) are cacheable by HTTP caches
   - Frontend can cache dataset lists and insights to reduce server load
   - Browser can cache responses, improving performance for repeated requests
   - Example: Dashboard statistics can be cached and only refreshed when datasets change

---

## B. For Non-Coding Managers

### Testing Quality

**How well is your new code tested?**

Our application has comprehensive test coverage across multiple levels:

1. **Unit Tests** (InsightFacade.spec.ts)
   - Test individual components in isolation (646 test cases)
   - Cover edge cases, error handling, and business logic
   - **Testability**: High - components are designed with dependency injection and clear interfaces

2. **Integration Tests** (Server.spec.ts)
   - Test full workflows from HTTP request to response (1075 lines, 170+ passing tests)
   - Verify REST API contracts and end-to-end functionality
   - Cover all user stories with specific test suites
   - **Coverage**: All REST endpoints tested, all user story DoDs verified

3. **Test Quality Metrics**
   - **Coverage**: We use NYC (Istanbul) for coverage reporting - run `yarn cover` to see coverage metrics
   - **Testability**: High - separation of concerns allows testing layers independently
   - **Mutation Testing**: While not explicitly run, our tests catch errors through comprehensive edge case coverage

**Areas for Improvement:**

1. **Frontend Integration Tests**
   - Currently, we test the REST API but not the frontend JavaScript directly
   - **Why improve**: Would catch UI bugs, JavaScript errors, and browser compatibility issues
   - **How**: Could use tools like Selenium or Playwright to test user interactions

2. **Performance Testing**
   - No tests for large dataset handling or query performance
   - **Why improve**: Would ensure application scales well with real-world data volumes
   - **How**: Add load testing with tools like Artillery or k6

### User Story Selection

**Why these 4 user stories?**

We selected these user stories because they represent the **core value proposition** of the application:

1. **Story 1: Add Dataset** - Foundation functionality; without it, the application is useless
2. **Story 2: Remove Dataset** - Essential for data management and user control
3. **Story 3: View Datasets** - Critical for user awareness and dataset discovery
4. **Story 4/5/6: View Insights** - The primary value-add; transforms raw data into actionable insights

These stories form a **complete user journey**: add → manage → discover → analyze.

**Future Changes and Design Adaptation:**

**Potential Change**: Users might want to **share datasets** with other users or export insights as PDF reports.

**Design Adaptation Required:**
- **Current**: Datasets are user-local (stored on server, no user accounts)
- **Future**: Would need to add:
  1. **Authentication/Authorization layer** - identify users, manage permissions
  2. **Database instead of file system** - support multi-user access, concurrent modifications
  3. **Sharing service** - new component to handle dataset sharing logic
  4. **Export service** - generate PDFs from chart data

This would require **refactoring the Facade** to use a Repository Pattern (as mentioned in weaknesses), allowing us to swap file system for database without changing business logic.

### Security Vulnerabilities

#### Vulnerability 1: ZIP Bomb Attack (Denial of Service)

**Description**: A ZIP bomb is a malicious archive file designed to crash or render useless the program or system reading it. The file is crafted so that:
- The compressed size is small (e.g., 42 KB)
- When decompressed, it expands to an enormous size (e.g., 4.5 GB or even petabytes)
- The compression ratio is extremely high (e.g., 1:100,000 or higher)

**Why This Is Dangerous:**
1. **Memory Exhaustion**: When our application unzips the file using JSZip, it loads the entire decompressed content into memory. A 42 KB ZIP bomb could expand to 4.5 GB, causing the Node.js process to run out of memory and crash.
2. **Disk Space Exhaustion**: Even if we stream the decompression, the extracted files would fill up the server's disk space, preventing other operations.
3. **CPU Exhaustion**: Decompressing a ZIP bomb requires significant CPU resources, making the server unresponsive to other requests.
4. **Cascading Failures**: If the server crashes, all users lose access. If disk fills up, the application cannot save new datasets or even write logs.

**Attack Scenario:**
```
Attacker uploads "dataset.zip" (42 KB)
→ Server accepts it (under 50MB limit)
→ Server starts decompressing
→ Memory usage spikes to 4.5 GB
→ Node.js process crashes with "FATAL ERROR: Reached heap limit"
→ All users lose access until server restarts
```

**Current Handling:**
- File size limit: 50MB on compressed file (frontend and backend)
- **Problem**: This only checks the compressed size, not the decompressed size. A 42 KB ZIP bomb passes this check but expands to gigabytes.

**Mitigation Strategies:**
1. **Decompression Size Limit**: Before fully decompressing, check the total uncompressed size by reading ZIP file headers. Reject if uncompressed size > reasonable limit (e.g., 500 MB).
2. **Streaming Decompression**: Use streaming APIs instead of loading entire file into memory. Process files one at a time and discard after processing.
3. **Resource Quotas**: Set per-request memory limits and timeouts. Kill requests that exceed limits.
4. **File Count Limits**: Limit the number of files in a ZIP archive (e.g., max 1000 files) to prevent archive-of-archives attacks.
5. **Compression Ratio Check**: Reject files with suspiciously high compression ratios (e.g., > 1:1000).

#### Vulnerability 2: Path Traversal Attack

**Description**: A malicious ZIP file could contain files with paths like `../../../../etc/passwd` or `../../data/other-dataset.json`. When extracted, these could:
- Overwrite critical system files
- Access or modify other users' datasets
- Expose sensitive server files

**Why This Is Dangerous:**
- Our current code extracts ZIP files without validating file paths
- If a malicious ZIP contains `../../../data/important-dataset.json`, it could overwrite legitimate datasets
- Could potentially access files outside the intended directory

**Mitigation:**
- **Path Sanitization**: Normalize all extracted file paths and reject any that contain `..` or absolute paths
- **Extraction Directory**: Always extract to a temporary, isolated directory
- **Whitelist Approach**: Only allow files in expected subdirectories (e.g., `courses/*.json`)

#### Vulnerability 3: Malformed ZIP File Parser Exploits

**Description**: Maliciously crafted ZIP files could exploit vulnerabilities in the JSZip library or our parsing logic:
- Buffer overflow attacks
- Infinite loops in parsing logic
- Type confusion attacks (treating data as code)

**Why This Is Dangerous:**
- Could lead to remote code execution (RCE) if the parser has vulnerabilities
- Could crash the server with malformed data
- Could bypass validation by crafting edge cases

**Mitigation:**
- **Library Updates**: Keep JSZip and all dependencies up-to-date with security patches
- **Input Validation**: Validate ZIP file structure before processing (check magic numbers, validate headers)
- **Sandboxing**: Run file processing in a separate, isolated process with limited permissions
- **Error Handling**: Catch and log all parsing errors without exposing internal details

#### Vulnerability 4: Resource Exhaustion via Concurrent Uploads

**Description**: An attacker could launch a distributed attack by uploading many datasets simultaneously from multiple IP addresses, exhausting server resources.

**Why This Is Dangerous:**
- Each upload consumes memory, CPU, and disk I/O
- With no rate limiting, an attacker could upload 100 datasets simultaneously
- Could cause server to become unresponsive or crash

**Mitigation:**
- **Rate Limiting**: Limit uploads per IP address (e.g., 5 uploads per minute)
- **Concurrent Request Limits**: Limit number of simultaneous uploads server-wide (e.g., max 10 concurrent)
- **Queue System**: Queue uploads and process them sequentially if server is busy
- **Monitoring**: Alert when resource usage exceeds thresholds

#### Vulnerability 5: Information Disclosure via Error Messages

**Description**: Error messages might leak sensitive information about the server's file system structure, internal implementation, or dataset contents.

**Why This Is Dangerous:**
- Error messages like "Failed to read /data/secret-dataset.json" reveal file paths
- Stack traces might reveal internal code structure
- Could help attackers plan more sophisticated attacks

**Mitigation:**
- **Generic Error Messages**: Return generic errors to users (e.g., "Failed to process dataset")
- **Detailed Logging**: Log detailed errors server-side only, not in HTTP responses
- **Error Sanitization**: Remove file paths, stack traces, and internal details from user-facing errors

### Ethical Considerations

**Situation: Student Grade Data Privacy**

**Scenario**: The application processes and visualizes student course section data, which may include grade distributions, pass/fail rates, and enrollment information. This data could potentially be used to:
- Identify struggling courses or departments
- Make decisions about course offerings
- Compare academic performance across departments

**Benefit (Green):**
- **Transparency in Academic Performance**: Students and administrators can make data-driven decisions about course selection and resource allocation. This promotes **educational equity** by providing equal access to information about course difficulty and success rates.

**Drawback (Red):**
- **Privacy Concerns**: Aggregated data might still reveal patterns about individual students or small groups, especially in small datasets. There's a risk of **re-identification** if someone combines insights with other available information.

**Mitigation:**
- Only aggregate data (never show individual student information)
- Require minimum dataset sizes before showing insights
- Implement data anonymization for small datasets
- Add terms of use requiring responsible data handling

