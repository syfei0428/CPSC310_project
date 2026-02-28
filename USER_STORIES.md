# User Stories

## Story 1: Add Sections Dataset

**As a** user  
**I want to** upload a sections dataset with a custom ID  
**So that** I can analyze course section data in the application

### Acceptance Criteria:
- User can input a custom dataset ID (no underscores or spaces allowed)
- User can select a ZIP file from their computer to upload
- Application provides clear feedback if the ID is invalid (contains underscores/spaces)
- Application provides clear feedback if the dataset file is invalid
- Application shows success message when dataset is added correctly
- After successful addition, the dataset list updates automatically without page refresh
- The new dataset appears in the dataset list immediately

### Definition of Done:
- [ ] User can successfully add a sections dataset via the frontend form
- [ ] Invalid dataset IDs (with underscores or spaces) are rejected with appropriate error messages
- [ ] Invalid dataset files are rejected with appropriate error messages
- [ ] Successfully added datasets appear in the dataset list
- [ ] Backend validates dataset ID format and content
- [ ] Integration tests verify the add dataset workflow end-to-end

---

## Story 2: Remove Dataset

**As a** user  
**I want to** remove a dataset from the application  
**So that** I can manage my datasets and free up space

### Acceptance Criteria:
- User can click a "Remove" button on any dataset card
- Application asks for confirmation before removing
- After removal, the dataset disappears from the list immediately
- Application provides feedback if removal fails (e.g., dataset not found)

### Definition of Done:
- [ ] User can successfully remove a dataset via the frontend
- [ ] Removed datasets disappear from the list immediately
- [ ] Error handling for invalid removal attempts
- [ ] Backend deletes dataset from both memory and disk
- [ ] Integration tests verify the remove dataset workflow

---

## Story 3: View List of Datasets

**As a** user  
**I want to** see a list of all my uploaded datasets  
**So that** I can see what data is available for analysis

### Acceptance Criteria:
- Application displays all added datasets in a list
- Each dataset shows its ID, type (sections/rooms), and number of rows
- The list updates automatically when datasets are added or removed
- The list is visible immediately when the page loads

### Definition of Done:
- [ ] Frontend displays all datasets from the backend
- [ ] Each dataset card shows ID, kind, and numRows
- [ ] List updates automatically after add/remove operations
- [ ] Backend returns correct dataset metadata
- [ ] Integration tests verify dataset listing functionality

---

## Story 3.5: Automatic Dataset Size Classification

**As a** user  
**I want to** have my uploaded datasets automatically classified by size (small, medium, large)  
**So that** I can understand the level of detail provided in the insights

### Acceptance Criteria:
- When a dataset is added, the system automatically determines its size based on dataset content.
- **Small** datasets contain sections for a single unique course.
- **Medium** datasets contain multiple courses that all belong to the same department.
- **Large** datasets contain courses coming from multiple departments.
- The dataset size classification is used to determine the grouping for insights (year, course, or department).

### Definition of Done:
- [ ] The backend correctly classifies datasets as 'small', 'medium', or 'large' using the content-based rules.
- [ ] The `/insights/:id` endpoint returns the correct `size` property in its response.
- [ ] The frontend uses this `size` property to render appropriate charts (e.g., by year for small, by course for medium, by department for large).
- [ ] Integration tests verify size classification for datasets of different sizes.

---

## Story 4: View Insights for Large Datasets (Grouped by Department)

**As a** user  
**I want to** view insights for large datasets grouped by department  
**So that** I can analyze academic performance at the department level

### Acceptance Criteria:
- When viewing insights for a large dataset (courses spanning multiple departments), data is grouped by department
- Three types of insights are displayed:
  - Average grades by department (sorted high to low)
  - Pass/fail rates by department
  - Enrollment distribution by department
- Charts are visually clear and easy to interpret
- Data is automatically sorted to highlight top-performing departments

### Definition of Done:
- [ ] Large datasets return insights grouped by department
- [ ] Average grade data is sorted from highest to lowest
- [ ] All three insight types (average, pass/fail, enrollment) are present
- [ ] Frontend correctly renders department-grouped charts
- [ ] Integration tests verify the structure and content of large dataset insights

---

## Story 5: View Insights for Medium Datasets (Grouped by Course)

**As a** user  
**I want to** view insights for medium datasets grouped by course  
**So that** I can analyze academic performance at the course level

### Acceptance Criteria:
- When viewing insights for a medium dataset (multiple courses within the same department), data is grouped by course
- Three types of insights are displayed:
  - Average grades by course (sorted high to low)
  - Pass/fail rates by course
  - Enrollment by course
- Charts are visually clear and easy to interpret
- Data is automatically sorted to highlight top-performing courses

### Definition of Done:
- [ ] Medium datasets return insights grouped by course
- [ ] Average grade data is sorted from highest to lowest
- [ ] All three insight types (average, pass/fail, enrollment) are present
- [ ] Frontend correctly renders course-grouped charts
- [ ] Integration tests verify the structure and content of medium dataset insights

---

## Story 6: View Insights for Small Datasets (Grouped by Year)

**As a** user  
**I want to** view insights for small datasets grouped by year  
**So that** I can analyze academic performance trends over time

### Acceptance Criteria:
- When viewing insights for a small dataset (single-course dataset), data is grouped by year
- Three types of insights are displayed:
  - Average grades by year
  - Pass/fail rates by year
  - Enrollment by year
- Charts are visually clear and easy to interpret
- Data shows trends over time

### Definition of Done:
- [ ] Small datasets return insights grouped by year
- [ ] All three insight types (average, pass/fail, enrollment) are present
- [ ] Frontend correctly renders year-grouped charts
- [ ] Integration tests verify the structure and content of small dataset insights

---

## Story 7: Dataset Persistence Across Server Restarts

**As a** user  
**I want to** have my datasets persist when I close the browser and restart the server  
**So that** I don't lose my data and can continue working with previously uploaded datasets

### Acceptance Criteria:
- When a dataset is added, it is automatically saved to disk
- When the server restarts, all previously added datasets are automatically loaded from disk
- Datasets remain available after closing the browser and reopening the application
- The dataset list shows all persisted datasets when the page loads
- Users can immediately query or view insights for persisted datasets without re-uploading
- Removing a dataset also removes it from disk, so it won't reappear after server restart

### Definition of Done:
- [ ] Datasets are saved to disk in JSON format when added (in `./data/` directory)
- [ ] Server automatically loads all datasets from disk on startup
- [ ] After server restart, `GET /datasets` returns all previously added datasets
- [ ] After server restart, users can query persisted datasets without re-uploading
- [ ] After server restart, users can view insights for persisted datasets
- [ ] Removed datasets are deleted from disk and do not reappear after restart
- [ ] Integration tests verify persistence by:
  - Adding a dataset
  - Restarting the server (or creating a new server instance)
  - Verifying the dataset is still available via API calls
  - Verifying the dataset can be queried and insights can be retrieved

---

## Story 8: Dashboard Overview Statistics

**As a** user  
**I want to** see overview statistics about all my datasets  
**So that** I can quickly understand the scope of data I'm working with

### Acceptance Criteria:
- Dashboard displays total number of datasets
- Dashboard displays total number of records across all datasets
- Dashboard displays total enrollment across all datasets
- Dashboard displays total number of unique courses
- Statistics update automatically when datasets are added or removed

### Definition of Done:
- [ ] Dashboard shows total datasets count
- [ ] Dashboard shows total records count
- [ ] Dashboard shows total enrollment (summed from all datasets)
- [ ] Dashboard shows total unique courses (across all datasets)
- [ ] Statistics update automatically after add/remove operations
- [ ] Integration tests verify dashboard statistics calculation

---

## Story 9: Query Datasets

**As a** user  
**I want to** perform queries on my datasets  
**So that** I can extract specific information and analyze data according to my needs

### Acceptance Criteria:
- User can construct queries using the query interface
- Queries return results in a structured format
- Invalid queries are rejected with clear error messages
- Queries can filter, group, and aggregate data
- Query results are displayed in a readable format

### Definition of Done:
- [ ] Backend accepts and processes valid queries
- [ ] Backend rejects invalid queries with appropriate errors
- [ ] Query results are correctly formatted
- [ ] Integration tests verify query functionality


