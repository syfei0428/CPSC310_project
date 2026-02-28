# Specification Requirements Checklist

## General Requirements

- [x] **At least 4 user stories** - We have 6 user stories (Story 1, 2, 3, 3.5, 4, 5, 6, plus Dashboard)
- [x] **User stories satisfy INVEST principles** - All stories are Independent, Negotiable, Valuable, Estimable, Small, Testable
- [x] **User stories include Definition of Done** - All stories have detailed DoD checklists
- [x] **Application satisfies DoDs** - Implementation covers all DoD items

## Technical Requirements

- [x] **Server and frontend are separate services** - Frontend runs in browser, communicates via REST API
- [x] **Frontend uses Fetch API** - All requests use browser's built-in Fetch API
- [x] **Server is a REST API** - Multiple endpoints following REST conventions:
  - `PUT /dataset/:id/:kind` - Add dataset
  - `DELETE /dataset/:id` - Remove dataset
  - `GET /datasets` - List all datasets
  - `GET /insights/:id` - Get insights for a dataset
  - `POST /query` - Execute queries
- [x] **REST conventions followed**:
  - Proper HTTP methods (GET, POST, PUT, DELETE)
  - Appropriate status codes (200, 400, 404)
  - Stateless design
  - Noun-based resource naming
- [x] **No framework required** - Pure JavaScript/TypeScript implementation
- [x] **Testing requirements**:
  - [x] At least one DoD tested from each user story
  - [x] At least one frontend integration test
  - [x] At least one backend integration test
  - [x] Tests in `test/rest/Server.spec.ts` cover all user stories

## Sections Insights Specification Requirements

### Adding a Sections Dataset
- [x] User can create their own ID via input
- [x] User can choose ZIP file from computer
- [x] Feedback for invalid ID (underscores/spaces)
- [x] Feedback for invalid dataset
- [x] Success feedback when added correctly
- [x] UI updates without page refresh after addition
- [x] New dataset appears in list immediately

### Removing a Sections Dataset
- [x] User can remove a dataset
- [x] UI updates without page refresh after removal
- [x] Removed dataset disappears from list

### Viewing Added Datasets
- [x] Display ID of each added dataset
- [x] Display dataset type (sections)
- [x] Display number of rows
- [x] Display size classification (Small/Medium/Large)

### Dataset Insights
- [x] Three visual insights (charts/graphs) for each dataset
- [x] Charts are visual (not just numbers or tables)
- [x] Uses Chart.js library
- [x] Different insights based on dataset size:
  - Large (courses from multiple departments): Grouped by department
  - Medium (multiple courses within one department): Grouped by course
  - Small (single-course dataset): Grouped by year
- [x] Charts show meaningful insights:
  - Average grades
  - Pass/fail rates
  - Enrollment distribution
- [x] Charts are sorted appropriately (high to low for large/medium)
- [x] Charts update when different dataset selected
- [x] Empty state shown when no dataset selected

## Additional Features Implemented

- [x] **Automatic size classification** - Datasets classified as small/medium/large
- [x] **Dashboard overview statistics**:
  - Total datasets count
  - Total records count
  - Total enrollment
  - Total unique courses
- [x] **UI/UX improvements**:
  - Blue and gold theme (UBC colors)
  - Responsive design
  - Loading states
  - Error handling
  - Success/error messages

## Potential Gaps or Missing Items

### Checked Items:
- ✅ All specification bullet points implemented
- ✅ User stories cover all requirements
- ✅ Tests cover DoDs
- ✅ REST API properly designed
- ✅ Frontend-backend separation
- ✅ No page refresh requirement met
- ✅ Visual charts (not tables/numbers)
- ✅ Size-based insight grouping

### Notes:
- All requirements from the Sections Insights specification have been implemented
- Additional features (dashboard, size classification) enhance the user experience
- Testing coverage is comprehensive for all user stories

