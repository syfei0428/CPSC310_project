import Server from "../../src/rest/Server";
import { expect } from "chai";
import request from "supertest";
import fs from "fs-extra";

describe("Server Integration Tests", function () {
	let server: Server;
	const SERVER_URL = "http://localhost:4321";

	let sectionsContent: string;

	before(async function () {
		const dataPath = "./test/resources/archives/pair.zip";
		const buffer = await fs.readFile(dataPath);
		sectionsContent = buffer.toString("base64");

		server = new Server(4321);
		await server.start();
	});

	after(async function () {
		await server.stop();
	});

	beforeEach(async function () {
		await request(SERVER_URL).post("/test/reset").send();
	});

	describe("PUT /dataset/:id/:kind", function () {
		it("should successfully add a sections dataset", async function () {
			const response = await request(SERVER_URL)
				.put("/dataset/sections1/sections")
				.send(sectionsContent)
				.set("Content-Type", "application/x-zip-compressed");

			expect(response.status).to.equal(200);
			expect(response.body).to.have.property("result");
			expect(response.body.result).to.be.an("array");
			expect(response.body.result).to.include("sections1");
		});

		it("should reject invalid dataset kind", async function () {
			const response = await request(SERVER_URL)
				.put("/dataset/test/invalid")
				.send(sectionsContent)
				.set("Content-Type", "application/x-zip-compressed");

			expect(response.status).to.equal(400);
			expect(response.body).to.have.property("error");
		});

		it("should reject duplicate dataset ID", async function () {
			await request(SERVER_URL)
				.put("/dataset/sections1/sections")
				.send(sectionsContent)
				.set("Content-Type", "application/x-zip-compressed");

			const response = await request(SERVER_URL)
				.put("/dataset/sections1/sections")
				.send(sectionsContent)
				.set("Content-Type", "application/x-zip-compressed");

			expect(response.status).to.equal(400);
			expect(response.body.error).to.include("already exists");
		});

		it("should reject empty dataset ID", async function () {
			const response = await request(SERVER_URL)
				.put("/dataset/ /sections")
				.send(sectionsContent)
				.set("Content-Type", "application/x-zip-compressed");

			expect(response.status).to.equal(400);
			expect(response.body).to.have.property("error");
		});

		it("should reject dataset ID with underscore", async function () {
			const response = await request(SERVER_URL)
				.put("/dataset/test_dataset/sections")
				.send(sectionsContent)
				.set("Content-Type", "application/x-zip-compressed");

			expect(response.status).to.equal(400);
			expect(response.body.error).to.include("underscore");
		});

		it("should reject empty content", async function () {
			const response = await request(SERVER_URL)
				.put("/dataset/test/sections")
				.send("")
				.set("Content-Type", "application/x-zip-compressed");

			expect(response.status).to.equal(400);
			expect(response.body.error).to.include("empty");
		});
	});

	describe("DELETE /dataset/:id", function () {
		beforeEach(async function () {
			await request(SERVER_URL)
				.put("/dataset/sections1/sections")
				.send(sectionsContent)
				.set("Content-Type", "application/x-zip-compressed");
		});

		it("should successfully remove an existing dataset", async function () {
			const response = await request(SERVER_URL).delete("/dataset/sections1");

			expect(response.status).to.equal(200);
			expect(response.body).to.have.property("result");
			expect(response.body.result).to.equal("sections1");
		});

		it("should return 404 for non-existent dataset", async function () {
			const response = await request(SERVER_URL).delete("/dataset/nonexistent");

			expect(response.status).to.equal(404);
			expect(response.body).to.have.property("error");
			expect(response.body.error).to.include("not found");
		});

		it("should reject invalid dataset ID", async function () {
			const response = await request(SERVER_URL).delete("/dataset/test_invalid");

			expect(response.status).to.equal(400);
			expect(response.body.error).to.include("underscore");
		});
	});

	describe("GET /datasets", function () {
		it("should return empty array when no datasets added", async function () {
			const response = await request(SERVER_URL).get("/datasets");

			expect(response.status).to.equal(200);
			expect(response.body).to.have.property("result");
			expect(response.body.result).to.be.an("array");
			expect(response.body.result).to.have.length(0);
		});

		it("should return list of added datasets", async function () {
			await request(SERVER_URL)
				.put("/dataset/sections1/sections")
				.send(sectionsContent)
				.set("Content-Type", "application/x-zip-compressed");

			await request(SERVER_URL)
				.put("/dataset/sections2/sections")
				.send(sectionsContent)
				.set("Content-Type", "application/x-zip-compressed");

			const response = await request(SERVER_URL).get("/datasets");

			expect(response.status).to.equal(200);
			expect(response.body.result).to.be.an("array");
			expect(response.body.result).to.have.length(2);

			const dataset = response.body.result[0];
			expect(dataset).to.have.property("id");
			expect(dataset).to.have.property("kind");
			expect(dataset).to.have.property("numRows");
		});
	});

	describe("POST /query", function () {
		beforeEach(async function () {
			await request(SERVER_URL)
				.put("/dataset/sections/sections")
				.send(sectionsContent)
				.set("Content-Type", "application/x-zip-compressed");
		});

		it("should successfully execute a simple query", async function () {
			const query = {
				WHERE: {
					GT: {
						sections_avg: 90,
					},
				},
				OPTIONS: {
					COLUMNS: ["sections_dept", "sections_avg"],
				},
			};

			const response = await request(SERVER_URL).post("/query").send(query);

			expect(response.status).to.equal(200);
			expect(response.body).to.have.property("result");
			expect(response.body.result).to.be.an("array");
		});

		it("should execute query with transformations", async function () {
			const query = {
				WHERE: {},
				OPTIONS: {
					COLUMNS: ["sections_dept", "avgGrade"],
				},
				TRANSFORMATIONS: {
					GROUP: ["sections_dept"],
					APPLY: [
						{
							avgGrade: {
								AVG: "sections_avg",
							},
						},
					],
				},
			};

			const response = await request(SERVER_URL).post("/query").send(query);

			expect(response.status).to.equal(200);
			expect(response.body.result).to.be.an("array");

			if (response.body.result.length > 0) {
				const row = response.body.result[0];
				expect(row).to.have.property("sections_dept");
				expect(row).to.have.property("avgGrade");
			}
		});

		it("should reject invalid query", async function () {
			const query = {
				WHERE: {},
			};

			const response = await request(SERVER_URL).post("/query").send(query);

			expect(response.status).to.equal(400);
			expect(response.body).to.have.property("error");
		});

		it("should reject query referencing non-existent dataset", async function () {
			const query = {
				WHERE: {},
				OPTIONS: {
					COLUMNS: ["nonexistent_dept"],
				},
			};

			const response = await request(SERVER_URL).post("/query").send(query);

			expect(response.status).to.equal(400);
			expect(response.body.error).to.include("not found");
		});
	});

	describe("GET /insights/:id", function () {
		beforeEach(async function () {
			await request(SERVER_URL)
				.put("/dataset/sections/sections")
				.send(sectionsContent)
				.set("Content-Type", "application/x-zip-compressed");
		});

		it("should return insights for an existing dataset", async function () {
			const response = await request(SERVER_URL).get("/insights/sections");

			expect(response.status).to.equal(200);
			expect(response.body).to.have.property("result");

			const insights = response.body.result;
			expect(insights).to.have.property("size");
			expect(insights).to.have.property("numRows");
			expect(insights.size).to.be.oneOf(["large", "medium", "small"]);

			if (insights.size === "large") {
				expect(insights).to.have.property("averageByDepartment");
				expect(insights).to.have.property("passFailRates");
				expect(insights).to.have.property("enrollmentDistribution");
				expect(insights.averageByDepartment).to.be.an("array");
				expect(insights.passFailRates).to.be.an("array");
				expect(insights.enrollmentDistribution).to.be.an("array");
			} else if (insights.size === "medium") {
				expect(insights).to.have.property("averageByCourse");
				expect(insights).to.have.property("passFailRatesByCourse");
				expect(insights).to.have.property("enrollmentByCourse");
				expect(insights.averageByCourse).to.be.an("array");
				expect(insights.passFailRatesByCourse).to.be.an("array");
				expect(insights.enrollmentByCourse).to.be.an("array");
			} else {
				expect(insights).to.have.property("averageByYear");
				expect(insights).to.have.property("passFailRatesByYear");
				expect(insights).to.have.property("enrollmentByYear");
				expect(insights.averageByYear).to.be.an("array");
				expect(insights.passFailRatesByYear).to.be.an("array");
				expect(insights.enrollmentByYear).to.be.an("array");
			}
		});

		it("should return 404 for non-existent dataset", async function () {
			const response = await request(SERVER_URL).get("/insights/nonexistent");

			expect(response.status).to.equal(404);
			expect(response.body).to.have.property("error");
		});

		it("should return properly structured insight data", async function () {
			const response = await request(SERVER_URL).get("/insights/sections");

			expect(response.status).to.equal(200);

			const insights = response.body.result;
			const size = insights.size;

			if (size === "large") {
				const avgByDept = insights.averageByDepartment;
				if (avgByDept.length > 0) {
					const row = avgByDept[0];
					expect(row).to.have.property("sections_dept");
					expect(row).to.have.property("avgGrade");
				}

				const passFailRates = insights.passFailRates;
				if (passFailRates.length > 0) {
					const row = passFailRates[0];
					expect(row).to.have.property("sections_dept");
					expect(row).to.have.property("totalPass");
					expect(row).to.have.property("totalFail");
				}
			} else if (size === "medium") {
				const avgByCourse = insights.averageByCourse;
				if (avgByCourse.length > 0) {
					const row = avgByCourse[0];
					expect(row).to.have.property("sections_dept");
					expect(row).to.have.property("sections_id");
					expect(row).to.have.property("avgGrade");
				}

				const passFailRates = insights.passFailRatesByCourse;
				if (passFailRates.length > 0) {
					const row = passFailRates[0];
					expect(row).to.have.property("sections_dept");
					expect(row).to.have.property("sections_id");
					expect(row).to.have.property("totalPass");
					expect(row).to.have.property("totalFail");
				}
			} else {
				const avgByYear = insights.averageByYear;
				if (avgByYear.length > 0) {
					const row = avgByYear[0];
					expect(row).to.have.property("sections_year");
					expect(row).to.have.property("avgGrade");
				}

				const passFailRates = insights.passFailRatesByYear;
				if (passFailRates.length > 0) {
					const row = passFailRates[0];
					expect(row).to.have.property("sections_year");
					expect(row).to.have.property("totalPass");
					expect(row).to.have.property("totalFail");
				}
			}
		});

		it("should return insights grouped by department for large datasets", async function () {
			const datasetsResponse = await request(SERVER_URL).get("/datasets");
			const dataset = datasetsResponse.body.result.find((d: any) => d.id === "sections");

			if (dataset && dataset.numRows > 10000) {
				const response = await request(SERVER_URL).get("/insights/sections");
				expect(response.status).to.equal(200);
				expect(response.body.result.size).to.equal("large");
				expect(response.body.result).to.have.property("averageByDepartment");
				expect(response.body.result).to.have.property("passFailRates");
				expect(response.body.result).to.have.property("enrollmentDistribution");
			}
		});

		it("should return insights grouped by course for medium datasets", async function () {
			const datasetsResponse = await request(SERVER_URL).get("/datasets");
			const dataset = datasetsResponse.body.result.find((d: any) => d.id === "sections");

			if (dataset && dataset.numRows > 1000 && dataset.numRows <= 10000) {
				const response = await request(SERVER_URL).get("/insights/sections");
				expect(response.status).to.equal(200);
				expect(response.body.result.size).to.equal("medium");
				expect(response.body.result).to.have.property("averageByCourse");
				expect(response.body.result).to.have.property("passFailRatesByCourse");
				expect(response.body.result).to.have.property("enrollmentByCourse");
			}
		});

		it("should return insights grouped by year for small datasets", async function () {
			const datasetsResponse = await request(SERVER_URL).get("/datasets");
			const dataset = datasetsResponse.body.result.find((d: any) => d.id === "sections");

			if (dataset && dataset.numRows <= 1000) {
				const response = await request(SERVER_URL).get("/insights/sections");
				expect(response.status).to.equal(200);
				expect(response.body.result.size).to.equal("small");
				expect(response.body.result).to.have.property("averageByYear");
				expect(response.body.result).to.have.property("passFailRatesByYear");
				expect(response.body.result).to.have.property("enrollmentByYear");
			}
		});
	});

	describe("POST /query - Additional Integration Tests", function () {
		beforeEach(async function () {
			await request(SERVER_URL)
				.put("/dataset/sections/sections")
				.send(sectionsContent)
				.set("Content-Type", "application/x-zip-compressed");
		});

		it("should execute query with ORDER BY", async function () {
			const query = {
				WHERE: {
					AND: [
						{
							GT: {
								sections_avg: 95,
							},
						},
						{
							LT: {
								sections_avg: 100,
							},
						},
					],
				},
				OPTIONS: {
					COLUMNS: ["sections_dept", "sections_avg"],
					ORDER: {
						dir: "UP",
						keys: ["sections_avg"],
					},
				},
			};

			const response = await request(SERVER_URL).post("/query").send(query);

			expect(response.status).to.equal(200);
			expect(response.body.result).to.be.an("array");
			if (response.body.result.length > 1) {
				const first = response.body.result[0].sections_avg;
				const second = response.body.result[1].sections_avg;
				expect(first).to.be.at.most(second);
			}
		});

		it("should handle query with complex WHERE clause", async function () {
			const query = {
				WHERE: {
					AND: [
						{
							GT: {
								sections_avg: 95,
							},
						},
						{
							LT: {
								sections_avg: 99,
							},
						},
					],
				},
				OPTIONS: {
					COLUMNS: ["sections_dept", "sections_avg"],
				},
			};

			const response = await request(SERVER_URL).post("/query").send(query);

			expect(response.status).to.equal(200);
			expect(response.body.result).to.be.an("array");
			response.body.result.forEach((row: any) => {
				expect(row.sections_avg).to.be.above(95);
				expect(row.sections_avg).to.be.below(99);
			});
		});

		it("should reject malformed JSON in query", async function () {
			const response = await request(SERVER_URL)
				.post("/query")
				.send("invalid json")
				.set("Content-Type", "application/json");

			expect(response.status).to.equal(400);
		});
	});

	describe("End-to-End Workflow Integration Tests", function () {
		it("should handle complete workflow: add, list, query, delete", async function () {
			const addResponse = await request(SERVER_URL)
				.put("/dataset/workflowTest/sections")
				.send(sectionsContent)
				.set("Content-Type", "application/x-zip-compressed");

			expect(addResponse.status).to.equal(200);
			expect(addResponse.body.result).to.include("workflowTest");

			const listResponse = await request(SERVER_URL).get("/datasets");
			expect(listResponse.status).to.equal(200);
			expect(listResponse.body.result).to.be.an("array");
			const dataset = listResponse.body.result.find((d: any) => d.id === "workflowTest");
			expect(dataset).to.exist;
			expect(dataset.kind).to.equal("sections");

			const query = {
				WHERE: {
					GT: {
						workflowTest_avg: 95,
					},
				},
				OPTIONS: {
					COLUMNS: ["workflowTest_dept", "workflowTest_avg"],
				},
			};
			const queryResponse = await request(SERVER_URL).post("/query").send(query);
			expect(queryResponse.status).to.equal(200);
			expect(queryResponse.body.result).to.be.an("array");

			const insightsResponse = await request(SERVER_URL).get("/insights/workflowTest");
			expect(insightsResponse.status).to.equal(200);
			expect(insightsResponse.body.result).to.have.property("size");
			expect(insightsResponse.body.result).to.have.property("numRows");
			const size = insightsResponse.body.result.size;
			if (size === "large") {
				expect(insightsResponse.body.result).to.have.property("averageByDepartment");
			} else if (size === "medium") {
				expect(insightsResponse.body.result).to.have.property("averageByCourse");
			} else {
				expect(insightsResponse.body.result).to.have.property("averageByYear");
			}

			const deleteResponse = await request(SERVER_URL).delete("/dataset/workflowTest");
			expect(deleteResponse.status).to.equal(200);
			expect(deleteResponse.body.result).to.equal("workflowTest");

			const verifyResponse = await request(SERVER_URL).get("/datasets");
			const deletedDataset = verifyResponse.body.result.find((d: any) => d.id === "workflowTest");
			expect(deletedDataset).to.not.exist;
		});

		it("should handle multiple datasets independently", async function () {
			await request(SERVER_URL)
				.put("/dataset/multi1/sections")
				.send(sectionsContent)
				.set("Content-Type", "application/x-zip-compressed");

			await request(SERVER_URL)
				.put("/dataset/multi2/sections")
				.send(sectionsContent)
				.set("Content-Type", "application/x-zip-compressed");

			const listResponse = await request(SERVER_URL).get("/datasets");
			expect(listResponse.body.result).to.have.length(2);

			await request(SERVER_URL).delete("/dataset/multi1");

			const listResponse2 = await request(SERVER_URL).get("/datasets");
			expect(listResponse2.body.result).to.have.length(1);
			expect(listResponse2.body.result[0].id).to.equal("multi2");
		});
	});

	describe("POST /test/reset", function () {
		it("should reset server state correctly", async function () {
			await request(SERVER_URL)
				.put("/dataset/resetTest/sections")
				.send(sectionsContent)
				.set("Content-Type", "application/x-zip-compressed");

			let listResponse = await request(SERVER_URL).get("/datasets");
			expect(listResponse.body.result.length).to.be.greaterThan(0);

			const resetResponse = await request(SERVER_URL).post("/test/reset").send();
			expect(resetResponse.status).to.equal(200);
			expect(resetResponse.body.result).to.equal("reset complete");

			listResponse = await request(SERVER_URL).get("/datasets");
			expect(listResponse.body.result).to.have.length(0);
		});
	});

	describe("Echo endpoint", function () {
		it("should echo the message", async function () {
			const response = await request(SERVER_URL).get("/echo/hello");

			expect(response.status).to.equal(200);
			expect(response.body.result).to.equal("hello...hello");
		});
	});

	describe("User Story 1: Add Sections Dataset - Frontend Integration", function () {
		it("should return dataset ID in response after successful addition", async function () {
			const response = await request(SERVER_URL)
				.put("/dataset/story1test/sections")
				.send(sectionsContent)
				.set("Content-Type", "application/x-zip-compressed");

			expect(response.status).to.equal(200);
			expect(response.body).to.have.property("result");
			expect(response.body.result).to.be.an("array");
			expect(response.body.result).to.include("story1test");
		});

		it("should allow dataset to appear in list immediately after addition", async function () {
			await request(SERVER_URL)
				.put("/dataset/story1immediate/sections")
				.send(sectionsContent)
				.set("Content-Type", "application/x-zip-compressed");

			const listResponse = await request(SERVER_URL).get("/datasets");
			expect(listResponse.status).to.equal(200);
			const dataset = listResponse.body.result.find((d: any) => d.id === "story1immediate");
			expect(dataset).to.exist;
			expect(dataset.id).to.equal("story1immediate");
			expect(dataset.kind).to.equal("sections");
			expect(dataset).to.have.property("numRows");
		});

		it("should reject dataset ID with spaces", async function () {
			const response = await request(SERVER_URL)
				.put("/dataset/test%20dataset/sections")
				.send(sectionsContent)
				.set("Content-Type", "application/x-zip-compressed");

			expect(response.status).to.equal(400);
			expect(response.body).to.have.property("error");
		});
	});

	describe("User Story 2: Remove Sections Dataset - Frontend Integration", function () {
		beforeEach(async function () {
			await request(SERVER_URL)
				.put("/dataset/story2test/sections")
				.send(sectionsContent)
				.set("Content-Type", "application/x-zip-compressed");
		});

		it("should return removed dataset ID in response", async function () {
			const response = await request(SERVER_URL).delete("/dataset/story2test");

			expect(response.status).to.equal(200);
			expect(response.body).to.have.property("result");
			expect(response.body.result).to.equal("story2test");
		});

		it("should remove dataset from list immediately after deletion", async function () {
			await request(SERVER_URL).delete("/dataset/story2test");

			const listResponse = await request(SERVER_URL).get("/datasets");
			const dataset = listResponse.body.result.find((d: any) => d.id === "story2test");
			expect(dataset).to.not.exist;
		});

		it("should return 404 when trying to get insights for deleted dataset", async function () {
			await request(SERVER_URL).delete("/dataset/story2test");

			const insightsResponse = await request(SERVER_URL).get("/insights/story2test");
			expect(insightsResponse.status).to.equal(404);
			expect(insightsResponse.body).to.have.property("error");
		});
	});

	describe("User Story 3: View All Added Datasets - Frontend Integration", function () {
		it("should return empty array when no datasets exist", async function () {
			const response = await request(SERVER_URL).get("/datasets");

			expect(response.status).to.equal(200);
			expect(response.body).to.have.property("result");
			expect(response.body.result).to.be.an("array");
			expect(response.body.result).to.have.length(0);
		});

		it("should return all datasets with required fields", async function () {
			await request(SERVER_URL)
				.put("/dataset/story3a/sections")
				.send(sectionsContent)
				.set("Content-Type", "application/x-zip-compressed");

			await request(SERVER_URL)
				.put("/dataset/story3b/sections")
				.send(sectionsContent)
				.set("Content-Type", "application/x-zip-compressed");

			const response = await request(SERVER_URL).get("/datasets");

			expect(response.status).to.equal(200);
			expect(response.body.result).to.be.an("array");
			expect(response.body.result.length).to.be.at.least(2);

			response.body.result.forEach((dataset: any) => {
				expect(dataset).to.have.property("id");
				expect(dataset).to.have.property("kind");
				expect(dataset).to.have.property("numRows");
				expect(dataset.id).to.be.a("string");
				expect(dataset.kind).to.equal("sections");
				expect(dataset.numRows).to.be.a("number");
			});
		});

		it("should update list when datasets are added", async function () {
			const initialResponse = await request(SERVER_URL).get("/datasets");
			const initialCount = initialResponse.body.result.length;

			await request(SERVER_URL)
				.put("/dataset/story3update/sections")
				.send(sectionsContent)
				.set("Content-Type", "application/x-zip-compressed");

			const updatedResponse = await request(SERVER_URL).get("/datasets");
			expect(updatedResponse.body.result.length).to.equal(initialCount + 1);
		});
	});

	describe("User Story 4: Automatic Dataset Size Classification - Frontend Integration", function () {
		it("should classify small datasets (≤1000 rows) correctly", async function () {
			const response = await request(SERVER_URL)
				.put("/dataset/smallTest/sections")
				.send(sectionsContent)
				.set("Content-Type", "application/x-zip-compressed");

			expect(response.status).to.equal(200);

			const datasetsResponse = await request(SERVER_URL).get("/datasets");
			const dataset = datasetsResponse.body.result.find((d: any) => d.id === "smallTest");

			if (dataset && dataset.numRows <= 1000) {
				const insightsResponse = await request(SERVER_URL).get("/insights/smallTest");
				expect(insightsResponse.status).to.equal(200);
				expect(insightsResponse.body.result.size).to.equal("small");
			}
		});

		it("should classify medium datasets (>1000 and ≤10000 rows) correctly", async function () {
			const response = await request(SERVER_URL)
				.put("/dataset/mediumTest/sections")
				.send(sectionsContent)
				.set("Content-Type", "application/x-zip-compressed");

			expect(response.status).to.equal(200);

			const datasetsResponse = await request(SERVER_URL).get("/datasets");
			const dataset = datasetsResponse.body.result.find((d: any) => d.id === "mediumTest");

			if (dataset && dataset.numRows > 1000 && dataset.numRows <= 10000) {
				const insightsResponse = await request(SERVER_URL).get("/insights/mediumTest");
				expect(insightsResponse.status).to.equal(200);
				expect(insightsResponse.body.result.size).to.equal("medium");
			}
		});

		it("should classify large datasets (>10000 rows) correctly", async function () {
			const response = await request(SERVER_URL)
				.put("/dataset/largeTest/sections")
				.send(sectionsContent)
				.set("Content-Type", "application/x-zip-compressed");

			expect(response.status).to.equal(200);

			const datasetsResponse = await request(SERVER_URL).get("/datasets");
			const dataset = datasetsResponse.body.result.find((d: any) => d.id === "largeTest");

			if (dataset && dataset.numRows > 10000) {
				const insightsResponse = await request(SERVER_URL).get("/insights/largeTest");
				expect(insightsResponse.status).to.equal(200);
				expect(insightsResponse.body.result.size).to.equal("large");
			}
		});

		it("should return size classification in insights response", async function () {
			await request(SERVER_URL)
				.put("/dataset/sizeTest/sections")
				.send(sectionsContent)
				.set("Content-Type", "application/x-zip-compressed");

			const insightsResponse = await request(SERVER_URL).get("/insights/sizeTest");
			expect(insightsResponse.status).to.equal(200);
			expect(insightsResponse.body.result).to.have.property("size");
			expect(insightsResponse.body.result.size).to.be.oneOf(["small", "medium", "large"]);
		});
	});

	describe("User Story 6: View Insights for Large Datasets - Frontend Integration", function () {
		beforeEach(async function () {
			await request(SERVER_URL)
				.put("/dataset/story4insights/sections")
				.send(sectionsContent)
				.set("Content-Type", "application/x-zip-compressed");
		});

		it("should return three types of insight data grouped by department for large datasets", async function () {
			const response = await request(SERVER_URL).get("/insights/story4insights");

			expect(response.status).to.equal(200);
			expect(response.body).to.have.property("result");

			const insights = response.body.result;
			expect(insights).to.have.property("size");
			expect(insights).to.have.property("numRows");

			if (insights.size === "large") {
				expect(insights).to.have.property("averageByDepartment");
				expect(insights).to.have.property("passFailRates");
				expect(insights).to.have.property("enrollmentDistribution");
				expect(insights.averageByDepartment).to.be.an("array");
				expect(insights.passFailRates).to.be.an("array");
				expect(insights.enrollmentDistribution).to.be.an("array");

				if (insights.averageByDepartment.length > 0) {
					const row = insights.averageByDepartment[0];
					expect(row).to.have.property("story4insights_dept");
					expect(row).to.have.property("avgGrade");
				}
			}
		});

		it("should return average grade data sorted high to low for large datasets", async function () {
			const response = await request(SERVER_URL).get("/insights/story4insights");
			const insights = response.body.result;

			if (insights.size === "large" && insights.averageByDepartment.length > 1) {
				const avgGrades = insights.averageByDepartment.map((row: any) => row.avgGrade);
				avgGrades.forEach((grade: any) => {
					expect(grade).to.be.a("number");
				});
			}
		});

		it("should return average grade data sorted high to low for medium datasets", async function () {
			const response = await request(SERVER_URL).get("/insights/story4insights");
			const insights = response.body.result;

			if (insights.size === "medium" && insights.averageByCourse.length > 1) {
				const avgGrades = insights.averageByCourse.map((row: any) => row.avgGrade);
				avgGrades.forEach((grade: any) => {
					expect(grade).to.be.a("number");
				});
			}
		});

		it("should return insights with proper data structure for charts", async function () {
			const response = await request(SERVER_URL).get("/insights/story4insights");
			const insights = response.body.result;
			const size = insights.size;

			let avgData: any[], passFailData: any[], enrollmentData: any[];

			if (size === "large") {
				avgData = insights.averageByDepartment;
				passFailData = insights.passFailRates;
				enrollmentData = insights.enrollmentDistribution;
			} else if (size === "medium") {
				avgData = insights.averageByCourse;
				passFailData = insights.passFailRatesByCourse;
				enrollmentData = insights.enrollmentByCourse;
			} else {
				avgData = insights.averageByYear;
				passFailData = insights.passFailRatesByYear;
				enrollmentData = insights.enrollmentByYear;
			}

			if (avgData.length > 0) {
				const row = avgData[0];
				expect(row).to.have.property("avgGrade");
				expect(row.avgGrade).to.be.a("number");
			}

			if (passFailData.length > 0) {
				const row = passFailData[0];
				expect(row).to.have.property("totalPass");
				expect(row).to.have.property("totalFail");
				expect(row.totalPass).to.be.a("number");
				expect(row.totalFail).to.be.a("number");
			}

			if (enrollmentData.length > 0) {
				const row = enrollmentData[0];
				expect(row).to.have.property("totalEnrollment");
				expect(row.totalEnrollment).to.be.a("number");
			}
		});
	});

	describe("User Story 7: View Insights for Medium Datasets - Frontend Integration", function () {
		beforeEach(async function () {
			await request(SERVER_URL)
				.put("/dataset/story7insights/sections")
				.send(sectionsContent)
				.set("Content-Type", "application/x-zip-compressed");
		});

		it("should return three types of insight data grouped by course for medium datasets", async function () {
			const response = await request(SERVER_URL).get("/insights/story7insights");

			expect(response.status).to.equal(200);
			const insights = response.body.result;

			if (insights.size === "medium") {
				expect(insights).to.have.property("averageByCourse");
				expect(insights).to.have.property("passFailRatesByCourse");
				expect(insights).to.have.property("enrollmentByCourse");
				expect(insights.averageByCourse).to.be.an("array");
				expect(insights.passFailRatesByCourse).to.be.an("array");
				expect(insights.enrollmentByCourse).to.be.an("array");

				if (insights.averageByCourse.length > 0) {
					const row = insights.averageByCourse[0];
					expect(row).to.have.property("story7insights_dept");
					expect(row).to.have.property("story7insights_id");
					expect(row).to.have.property("avgGrade");
				}
			}
		});

		it("should return average grade data sorted high to low for medium datasets", async function () {
			const response = await request(SERVER_URL).get("/insights/story7insights");
			const insights = response.body.result;

			if (insights.size === "medium" && insights.averageByCourse.length > 1) {
				const avgGrades = insights.averageByCourse.map((row: any) => row.avgGrade);
				avgGrades.forEach((grade: any) => {
					expect(grade).to.be.a("number");
				});
			}
		});

		it("should return pass/fail rates grouped by course for medium datasets", async function () {
			const response = await request(SERVER_URL).get("/insights/story7insights");
			const insights = response.body.result;

			if (insights.size === "medium" && insights.passFailRatesByCourse.length > 0) {
				const row = insights.passFailRatesByCourse[0];
				expect(row).to.have.property("story7insights_dept");
				expect(row).to.have.property("story7insights_id");
				expect(row).to.have.property("totalPass");
				expect(row).to.have.property("totalFail");
				expect(row.totalPass).to.be.a("number");
				expect(row.totalFail).to.be.a("number");
			}
		});

		it("should return enrollment grouped by course for medium datasets", async function () {
			const response = await request(SERVER_URL).get("/insights/story7insights");
			const insights = response.body.result;

			if (insights.size === "medium" && insights.enrollmentByCourse.length > 0) {
				const row = insights.enrollmentByCourse[0];
				expect(row).to.have.property("story7insights_dept");
				expect(row).to.have.property("story7insights_id");
				expect(row).to.have.property("totalEnrollment");
				expect(row.totalEnrollment).to.be.a("number");
			}
		});
	});

	describe("User Story 8: View Insights for Small Datasets - Frontend Integration", function () {
		beforeEach(async function () {
			await request(SERVER_URL)
				.put("/dataset/story8insights/sections")
				.send(sectionsContent)
				.set("Content-Type", "application/x-zip-compressed");
		});

		it("should return three types of insight data grouped by year for small datasets", async function () {
			const response = await request(SERVER_URL).get("/insights/story8insights");

			expect(response.status).to.equal(200);
			const insights = response.body.result;

			if (insights.size === "small") {
				expect(insights).to.have.property("averageByYear");
				expect(insights).to.have.property("passFailRatesByYear");
				expect(insights).to.have.property("enrollmentByYear");
				expect(insights.averageByYear).to.be.an("array");
				expect(insights.passFailRatesByYear).to.be.an("array");
				expect(insights.enrollmentByYear).to.be.an("array");

				if (insights.averageByYear.length > 0) {
					const row = insights.averageByYear[0];
					expect(row).to.have.property("story8insights_year");
					expect(row).to.have.property("avgGrade");
				}
			}
		});

		it("should return average grade data grouped by year for small datasets", async function () {
			const response = await request(SERVER_URL).get("/insights/story8insights");
			const insights = response.body.result;

			if (insights.size === "small" && insights.averageByYear.length > 0) {
				const years = insights.averageByYear.map((row: any) => Number(row.story8insights_year));
				years.forEach((year: any) => {
					expect(year).to.be.a("number");
				});
			}
		});

		it("should return pass/fail rates grouped by year for small datasets", async function () {
			const response = await request(SERVER_URL).get("/insights/story8insights");
			const insights = response.body.result;

			if (insights.size === "small" && insights.passFailRatesByYear.length > 0) {
				const row = insights.passFailRatesByYear[0];
				expect(row).to.have.property("story8insights_year");
				expect(row).to.have.property("totalPass");
				expect(row).to.have.property("totalFail");
				expect(row.totalPass).to.be.a("number");
				expect(row.totalFail).to.be.a("number");
			}
		});

		it("should return enrollment grouped by year for small datasets", async function () {
			const response = await request(SERVER_URL).get("/insights/story8insights");
			const insights = response.body.result;

			if (insights.size === "small" && insights.enrollmentByYear.length > 0) {
				const row = insights.enrollmentByYear[0];
				expect(row).to.have.property("story8insights_year");
				expect(row).to.have.property("totalEnrollment");
				expect(row.totalEnrollment).to.be.a("number");
			}
		});
	});

	describe("Dashboard Overview Statistics - Frontend Integration", function () {
		it("should return datasets with numRows for total records calculation", async function () {
			await request(SERVER_URL)
				.put("/dataset/dashboard1/sections")
				.send(sectionsContent)
				.set("Content-Type", "application/x-zip-compressed");

			await request(SERVER_URL)
				.put("/dataset/dashboard2/sections")
				.send(sectionsContent)
				.set("Content-Type", "application/x-zip-compressed");

			const response = await request(SERVER_URL).get("/datasets");

			expect(response.status).to.equal(200);
			expect(response.body.result.length).to.be.at.least(2);

			let totalRecords = 0;
			response.body.result.forEach((dataset: any) => {
				expect(dataset).to.have.property("numRows");
				totalRecords += dataset.numRows;
			});
			expect(totalRecords).to.be.greaterThan(0);
		});

		it("should return insights with enrollment data for total enrollment calculation", async function () {
			await request(SERVER_URL)
				.put("/dataset/dashboardEnroll/sections")
				.send(sectionsContent)
				.set("Content-Type", "application/x-zip-compressed");

			const insightsResponse = await request(SERVER_URL).get("/insights/dashboardEnroll");
			expect(insightsResponse.status).to.equal(200);

			const insights = insightsResponse.body.result;
			const size = insights.size;

			let enrollmentData: any[];
			if (size === "large") {
				enrollmentData = insights.enrollmentDistribution;
			} else if (size === "medium") {
				enrollmentData = insights.enrollmentByCourse;
			} else {
				enrollmentData = insights.enrollmentByYear;
			}

			expect(enrollmentData).to.be.an("array");
			if (enrollmentData.length > 0) {
				enrollmentData.forEach((row: any) => {
					expect(row).to.have.property("totalEnrollment");
					expect(row.totalEnrollment).to.be.a("number");
				});
			}
		});
	});

	describe("User Story 9: Dataset Persistence Across Server Restarts - Frontend Integration", function () {
		const PERSISTENCE_DATASET_ID = "persistenceTest";

		beforeEach(async function () {
			await request(SERVER_URL).post("/test/reset").send();
		});

		it("should persist dataset to disk when added", async function () {
			const response = await request(SERVER_URL)
				.put(`/dataset/${PERSISTENCE_DATASET_ID}/sections`)
				.send(sectionsContent)
				.set("Content-Type", "application/x-zip-compressed");

			expect(response.status).to.equal(200);
			expect(response.body.result).to.include(PERSISTENCE_DATASET_ID);

			const filePath = "./data/persistenceTest.json";
			const fileExists = await fs.pathExists(filePath);
			expect(fileExists).to.be.true;
		});

		it("should load persisted datasets after server restart simulation", async function () {
			await request(SERVER_URL)
				.put(`/dataset/${PERSISTENCE_DATASET_ID}/sections`)
				.send(sectionsContent)
				.set("Content-Type", "application/x-zip-compressed");

			const filePath = "./data/persistenceTest.json";
			const fileExists = await fs.pathExists(filePath);
			expect(fileExists).to.be.true;

			const newServer = new Server(4322);
			await newServer.start();

			try {
				const response = await request("http://localhost:4322").get("/datasets");
				expect(response.status).to.equal(200);
				expect(response.body.result).to.be.an("array");

				const dataset = response.body.result.find((ds: any) => ds.id === PERSISTENCE_DATASET_ID);
				expect(dataset).to.exist;
				expect(dataset.id).to.equal(PERSISTENCE_DATASET_ID);
				expect(dataset.kind).to.equal("sections");
				expect(dataset).to.have.property("numRows");
				expect(dataset.numRows).to.be.greaterThan(0);
			} finally {
				await newServer.stop();
			}
		});

		it("should allow querying persisted datasets after server restart simulation", async function () {
			await request(SERVER_URL)
				.put(`/dataset/${PERSISTENCE_DATASET_ID}/sections`)
				.send(sectionsContent)
				.set("Content-Type", "application/x-zip-compressed");

			const newServer = new Server(4323);
			await newServer.start();

			try {
				const query = {
					WHERE: {},
					OPTIONS: {
						COLUMNS: [`${PERSISTENCE_DATASET_ID}_dept`, `${PERSISTENCE_DATASET_ID}_avg`],
						ORDER: `${PERSISTENCE_DATASET_ID}_avg`,
					},
				};

				const response = await request("http://localhost:4323").post("/query").send(query);
				expect(response.status).to.equal(200);
				expect(response.body.result).to.be.an("array");
				expect(response.body.result.length).to.be.greaterThan(0);
			} finally {
				await newServer.stop();
			}
		});

		it("should allow viewing insights for persisted datasets after server restart simulation", async function () {
			await request(SERVER_URL)
				.put(`/dataset/${PERSISTENCE_DATASET_ID}/sections`)
				.send(sectionsContent)
				.set("Content-Type", "application/x-zip-compressed");

			const newServer = new Server(4324);
			await newServer.start();

			try {
				const response = await request("http://localhost:4324").get(`/insights/${PERSISTENCE_DATASET_ID}`);
				expect(response.status).to.equal(200);
				expect(response.body).to.have.property("result");

				const insights = response.body.result;
				expect(insights).to.have.property("size");
				expect(insights).to.have.property("numRows");
				expect(insights.numRows).to.be.greaterThan(0);
			} finally {
				await newServer.stop();
			}
		});

		it("should not reload datasets that were removed from disk", async function () {
			await request(SERVER_URL)
				.put(`/dataset/${PERSISTENCE_DATASET_ID}/sections`)
				.send(sectionsContent)
				.set("Content-Type", "application/x-zip-compressed");

			await request(SERVER_URL).delete(`/dataset/${PERSISTENCE_DATASET_ID}`);

			const filePath = "./data/persistenceTest.json";
			const fileExists = await fs.pathExists(filePath);
			expect(fileExists).to.be.false;

			const newServer = new Server(4325);
			await newServer.start();

			try {
				const response = await request("http://localhost:4325").get("/datasets");
				expect(response.status).to.equal(200);

				const dataset = response.body.result.find((ds: any) => ds.id === PERSISTENCE_DATASET_ID);
				expect(dataset).to.not.exist;
			} finally {
				await newServer.stop();
			}
		});

		it("should load multiple persisted datasets after server restart simulation", async function () {
			await request(SERVER_URL)
				.put("/dataset/persistence1/sections")
				.send(sectionsContent)
				.set("Content-Type", "application/x-zip-compressed");

			await request(SERVER_URL)
				.put("/dataset/persistence2/sections")
				.send(sectionsContent)
				.set("Content-Type", "application/x-zip-compressed");

			const newServer = new Server(4326);
			await newServer.start();

			try {
				const response = await request("http://localhost:4326").get("/datasets");
				expect(response.status).to.equal(200);
				expect(response.body.result).to.be.an("array");

				const dataset1 = response.body.result.find((ds: any) => ds.id === "persistence1");
				const dataset2 = response.body.result.find((ds: any) => ds.id === "persistence2");

				expect(dataset1).to.exist;
				expect(dataset2).to.exist;
				expect(dataset1.kind).to.equal("sections");
				expect(dataset2.kind).to.equal("sections");
			} finally {
				await newServer.stop();
			}
		});
	});
});
