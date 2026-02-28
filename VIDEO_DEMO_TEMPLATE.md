# Video Demo Template and Script

## Video Structure (Under 10 minutes)

### Section 1: Introduction (30 seconds)
- Show the application running
- Brief overview of what will be demonstrated

### Section 2: User Story 1 - Add Dataset (1.5 minutes)
- Show GitHub issue
- Demonstrate adding a dataset
- Show network requests
- Show integration test code
- Run integration test

### Section 3: User Story 2 - Remove Dataset (1 minute)
- Show GitHub issue
- Demonstrate removing a dataset
- Show network requests
- Show integration test code
- Run integration test

### Section 4: User Story 3 - View Datasets (1 minute)
- Show GitHub issue
- Demonstrate viewing dataset list
- Show network requests
- Show integration test code
- Run integration test

### Section 5: User Story 3.5 - Size Classification (1 minute)
- Show GitHub issue
- Demonstrate size classification
- Show network requests
- Show integration test code
- Run integration test

### Section 6: User Stories 4, 5, 6 - Insights (2.5 minutes)
- Show GitHub issues
- Demonstrate insights for different dataset sizes
- Show network requests
- Show integration test code
- Run integration tests

### Section 7: Server Endpoints Overview (1.5 minutes)
- Show Server.ts code
- Explain each endpoint
- Show REST conventions

### Section 8: Dashboard Statistics (30 seconds)
- Show dashboard overview
- Demonstrate statistics calculation

---

## Detailed Script

### [00:00-00:30] Introduction

**Visual**: Application homepage with dashboard visible, browser dev tools Network tab open

**Script**:
> "Hello, I'm demonstrating the Sections Insights application. This is a full-stack web application that allows users to upload, manage, and visualize UBC course section data. The frontend runs in the browser and communicates with a REST API server. Throughout this demo, you'll see the Network tab open to show all API requests. Let me start by demonstrating the user stories we've implemented."

---

### [00:30-02:00] User Story 1: Add a Sections Dataset

**Visual**: 
1. Show GitHub issue for Story 1
2. Switch to browser showing the application
3. Fill in dataset ID field
4. Select a ZIP file
5. Click "Add Dataset"
6. Show network request in dev tools
7. Show dataset appearing in list without refresh
8. Switch to code editor showing integration test
9. Run the test

**Script**:
> "First, let's look at User Story 1: Adding a Sections Dataset. Here's the GitHub issue. [Show issue] The story requires users to be able to add datasets through the browser with their own ID and a ZIP file. Let me demonstrate this. [Fill in form] I'm entering a dataset ID 'demo1' and selecting a ZIP file. [Click add] When I click Add Dataset, you can see in the Network tab a PUT request to `/dataset/demo1/sections` with status 200. [Show network] Notice that the dataset list updates immediately without any page refresh - the new dataset appears right here. [Point to list] Now let me show you the integration test for this story. [Show test code] This test verifies that the dataset is added successfully and appears in the list. [Run test] The test passes, confirming that all Definition of Done items are satisfied."

---

### [02:00-03:00] User Story 2: Remove a Sections Dataset

**Visual**:
1. Show GitHub issue for Story 2
2. Click Remove button on a dataset
3. Show confirmation dialog
4. Confirm removal
5. Show network request (DELETE)
6. Show dataset disappearing from list
7. Show integration test code
8. Run the test

**Script**:
> "Next is User Story 2: Removing a Dataset. [Show issue] When I click the Remove button on a dataset, a confirmation dialog appears. [Show dialog] After confirming, you can see a DELETE request to `/dataset/demo1` in the Network tab. [Show network] The dataset immediately disappears from the list without a page refresh. [Show test code] Our integration test verifies the removal functionality. [Run test] Test passes."

---

### [03:00-04:00] User Story 3: View All Added Datasets

**Visual**:
1. Show GitHub issue for Story 3
2. Show dataset list with multiple datasets
3. Show each dataset card with ID, type, rows
4. Show network request (GET /datasets)
5. Show integration test code
6. Run the test

**Script**:
> "User Story 3 is about viewing all added datasets. [Show issue] As you can see, the application displays all datasets in a list. Each card shows the dataset ID, type, number of rows, and size classification. [Point to cards] The GET request to `/datasets` returns this information. [Show network] [Show test code] The integration test verifies that all required fields are returned. [Run test] Test passes."

---

### [04:00-05:00] User Story 3.5: Automatic Size Classification

**Visual**:
1. Show GitHub issue for Story 3.5
2. Show datasets with different sizes (Small/Medium/Large badges)
3. Explain classification criteria
4. Show insights endpoint returning size
5. Show integration test code
6. Run the test

**Script**:
> "User Story 3.5 covers automatic dataset size classification. [Show issue] After adding a dataset, the system inspects its content to classify it. Datasets with sections for a single course are marked **Small**, datasets with multiple courses from the same department are **Medium**, and datasets that span multiple departments are **Large**. [Point to badges] You can see the size badge on each dataset card. When we request insights, the response includes the size classification, which drives how the charts are grouped. [Show network request] [Show test code] Our tests verify the classification logic for all three categories. [Run test] All tests pass."

---

### [05:00-07:30] User Stories 4, 5, 6: Dataset Insights

**Visual**:
1. Show GitHub issues for Stories 4, 5, 6
2. Select a large dataset, show department-grouped insights
3. Select a medium dataset, show course-grouped insights
4. Select a small dataset, show year-grouped insights
5. Show network requests for each
6. Show integration test code
7. Run tests

**Script**:
> "Now let's look at the insights functionality, which is split into three stories based on dataset size. [Show issues] Story 4 is for large datasets grouped by department, Story 5 for medium datasets grouped by course, and Story 6 for small datasets grouped by year. Let me demonstrate each. [Select large dataset] For this large dataset, the insights are grouped by department. You can see three charts: Average Grade by Department, Pass/Fail Rate by Department, and Enrollment Distribution by Department. The average grade chart is sorted high to low. [Show network request] [Select medium dataset] For medium datasets, insights are grouped by individual courses. [Select small dataset] For small datasets, we use a line chart grouped by year, with an overall average reference line. Year 1900 is filtered out. [Show network requests] [Show test code] Our integration tests verify the correct insight structure for each size category. [Run tests] All tests pass."

---

### [07:30-09:00] Server Endpoints Overview

**Visual**:
1. Open Server.ts file
2. Scroll through and explain each endpoint
3. Highlight REST conventions

**Script**:
> "Let me show you the server implementation. [Open Server.ts] This is our REST API server built with Express. We have several endpoints following REST conventions. [Scroll] PUT `/dataset/:id/:kind` adds a dataset - notice the noun-based resource naming. [Scroll] DELETE `/dataset/:id` removes a dataset. [Scroll] GET `/datasets` lists all datasets - this is a collection endpoint. [Scroll] GET `/insights/:id` returns pre-computed insights for a dataset. [Scroll] POST `/query` executes queries on the data. Each endpoint uses appropriate HTTP methods, returns proper status codes like 200 for success, 400 for bad requests, and 404 for not found. The server is stateless - each request is independent. All endpoints are used by the frontend via the Fetch API."

---

### [09:00-09:30] Dashboard Statistics

**Visual**:
1. Show dashboard overview section
2. Show statistics updating
3. Show network requests for insights calculation

**Script**:
> "Finally, the dashboard overview shows aggregate statistics across all datasets. [Point to dashboard] It displays total datasets, total records, total enrollment, and total unique courses. These statistics are calculated by fetching insights from all datasets in parallel. [Show network requests] The statistics update automatically when datasets are added or removed."

---

### [09:30-10:00] Conclusion

**Visual**: Application overview

**Script**:
> "This completes the demonstration. We've shown all user stories, their integration tests, and the REST API implementation. The application satisfies all specification requirements, with separate frontend and backend services communicating via REST API, comprehensive testing, and a usable interface. Thank you for watching."

---

## Technical Setup for Recording

### Browser Setup:
1. Open Chrome/Edge DevTools
2. Go to Network tab
3. Keep it visible throughout the demo
4. Filter to show only requests to `localhost:4321`

### Code Editor Setup:
1. Have VS Code/IntelliJ open with:
   - `test/rest/Server.spec.ts` visible
   - `src/rest/Server.ts` visible
   - `USER_STORIES.md` visible (for GitHub issues reference)

### Terminal Setup:
1. Have terminal open to run tests
2. Have server running on `localhost:4321`

### Screen Layout:
- Left side: Browser with application (Network tab open)
- Right side: Code editor
- Bottom: Terminal for running tests

### Recording Tips:
- Practice the demo 2-3 times before recording
- Speak clearly and at a moderate pace
- Pause briefly when switching between windows
- Point to specific UI elements when mentioning them
- Show network requests clearly before moving on
- Keep the demo under 10 minutes

