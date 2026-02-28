import {
	IInsightFacade,
	InsightDatasetKind,
	InsightError,
	InsightResult,
	NotFoundError,
	ResultTooLargeError,
} from "../../src/controller/IInsightFacade";
import InsightFacade from "../../src/controller/InsightFacade";
import { clearDisk, getContentFromArchives, loadTestQuery } from "../TestUtil";
import fs from "fs-extra";

import { expect, use } from "chai";
import chaiAsPromised from "chai-as-promised";
import { beforeEach } from "mocha";
// import { GeolocationService } from "../../src/controller/Processors/GeolocationService";

use(chaiAsPromised);

export interface ITestQuery {
	title?: string;
	input: unknown;
	errorExpected: boolean;
	expected: any;
}

describe("InsightFacade", function () {
	let facade: IInsightFacade;

	// Declare datasets used in tests. You should add more datasets like this!
	let sections: string;
	let rooms: string;

	before(async function () {
		// This block runs once and loads the datasets.
		sections = await getContentFromArchives("pair.zip");
		rooms = await getContentFromArchives("campus.zip");

		// Just in case there is anything hanging around from a previous run of the test suite
		await clearDisk();
	});

	describe("AddDataset", function () {
		beforeEach(async function () {
			await clearDisk();
			facade = new InsightFacade();
		});

		it("should reject with  an empty dataset id", async function () {
			// Read the "Free Mutant Walkthrough" in the spec for tips on how to get started!
			try {
				await facade.addDataset("", sections, InsightDatasetKind.Sections);
				expect.fail("Should have thrown!");
			} catch (err) {
				expect(err).to.be.instanceOf(InsightError);
			}
		});

		it("should reject with an whitespace id", async function () {
			try {
				await facade.addDataset(" ", sections, InsightDatasetKind.Sections);
				expect.fail("Should have thrown!");
			} catch (err) {
				expect(err).to.be.instanceOf(InsightError);
			}
		});

		it("should successfully add a dataset (1)", async function () {
			const result = await facade.addDataset("ubc", sections, InsightDatasetKind.Sections);

			expect(result).to.have.members(["ubc"]);
			expect(result).to.include("ubc");

			const datasets = await facade.listDatasets();
			expect(datasets).to.have.length(1);
			expect(datasets[0].id).to.equal("ubc");
			expect(datasets[0].kind).to.equal(InsightDatasetKind.Sections);
			expect(datasets[0].numRows).to.be.greaterThan(0);
		});

		it("should successfully add another different dataset(2)", async function () {
			await facade.addDataset("ubc", sections, InsightDatasetKind.Sections);
			const result = await facade.addDataset("lars", sections, InsightDatasetKind.Sections);
			expect(result).to.have.members(["ubc", "lars"]);
			expect(result).to.have.length(2);
		});

		it("should reject adding the same dataset twice", async function () {
			await facade.addDataset("ubc", sections, InsightDatasetKind.Sections);
			await expect(facade.addDataset("ubc", sections, InsightDatasetKind.Sections)).to.be.rejectedWith(InsightError);
		});

		it("should reject when adding dataset with underscore in id", async function () {
			await expect(facade.addDataset("abc_def", sections, InsightDatasetKind.Sections)).to.be.rejectedWith(
				InsightError
			);
		});

		it("should reject when adding dataset with many underscores in id", async function () {
			await expect(facade.addDataset("_a_b_c_def_", sections, InsightDatasetKind.Sections)).to.be.rejectedWith(
				InsightError
			);
		});

		it("should reject when adding not base 64", async function () {
			await expect(facade.addDataset("invalid", "not-base64", InsightDatasetKind.Sections)).to.be.rejectedWith(
				InsightError
			);
		});
		it("should reject when adding with whitespace", async function () {
			await expect(facade.addDataset("abc def", sections, InsightDatasetKind.Sections)).to.be.rejectedWith(
				InsightError
			);
		});
		it("should reject when adding multi whitespace", async function () {
			try {
				await facade.addDataset("    ", sections, InsightDatasetKind.Sections);
				expect.fail("Should have thrown!");
			} catch (err) {
				expect(err).to.be.instanceOf(InsightError);
			}
		});
	});

	describe("RemoveDataset", function () {
		beforeEach(async function () {
			await clearDisk();
			facade = new InsightFacade();
		});
		it("Remove a dataset that is the only dataset exists", async function () {
			await facade.addDataset("ubc", sections, InsightDatasetKind.Sections);
			const result = await facade.removeDataset("ubc");
			expect(result).to.equal("ubc");
			const datasets = await facade.listDatasets();
			expect(datasets).to.be.empty;
		});
		it("Reject to Remove a dataset that do not exist", async function () {
			await expect(facade.removeDataset("abc")).to.be.rejectedWith(NotFoundError);
		});

		it("should reject when removing dataset with empty id", async function () {
			await expect(facade.removeDataset("")).to.be.rejectedWith(InsightError);
		});

		it("should reject when removing dataset with underscore in id", async function () {
			await expect(facade.removeDataset("abc_def")).to.be.rejectedWith(InsightError);
		});

		it("should reject when removing dataset with only whitespace id", async function () {
			await expect(facade.removeDataset("   ")).to.be.rejectedWith(InsightError);
		});
	});

	describe("ListDatasets", function () {
		beforeEach(async function () {
			await clearDisk();
			facade = new InsightFacade();
		});
		it("List all the datasets added", async function () {
			await facade.addDataset("ubc", sections, InsightDatasetKind.Sections);
			await facade.addDataset("maps", sections, InsightDatasetKind.Sections);
			const datasets = await facade.listDatasets();
			const ids = datasets.map((d) => d.id);
			expect(ids).to.have.members(["ubc", "maps"]);
			expect(ids.length).to.eq(2);
		});

		it("List datasets when no dataset added return empty array", async function () {
			const datasets = await facade.listDatasets();
			const ids = datasets.map((d) => d.id);
			expect(datasets).to.be.an("array").that.is.empty;
			expect(ids.length).to.eq(0);
		});
	});

	describe("PerformQuery", function () {
		/**
		 * Loads the TestQuery specified in the test name and asserts the behavior of performQuery.
		 *
		 * Note: the 'this' parameter is automatically set by Mocha and contains information about the test.
		 */
		async function checkQuery(this: Mocha.Context): Promise<void> {
			if (!this.test) {
				throw new Error(
					"Invalid call to checkQuery." +
						"Usage: 'checkQuery' must be passed as the second parameter of Mocha's it(..) function." +
						"Do not invoke the function directly."
				);
			}
			// Destructuring assignment to reduce property accesses
			const { input, expected, errorExpected } = await loadTestQuery(this.test.title);
			let result: InsightResult[] = []; // dummy value before being reassigned
			try {
				result = await facade.performQuery(input);
			} catch (err) {
				if (!errorExpected) {
					expect.fail(`performQuery threw unexpected error: ${err}`);
				}
				// TODO: replace this failing assertion with your assertions. You will need to reason about the code in this function
				// to determine what to put here :)
				if (expected === "ResultTooLargeError") {
					expect(err).to.be.instanceOf(ResultTooLargeError);
				} else {
					expect(err).to.be.instanceOf(InsightError);
				}
				return;
			}
			if (errorExpected) {
				expect.fail(`performQuery resolved when it should have rejected with ${expected}`);
			}
			// TODO: replace this failing assertion with your assertions. You will need to reason about the code in this function
			// to determine what to put here :)
			expect(result).to.deep.members(expected);
		}

		before(async function () {
			facade = new InsightFacade();

			// Add the datasets to InsightFacade once.
			// Will *fail* if there is a problem reading ANY dataset.
			const loadDatasetPromises: Promise<string[]>[] = [
				facade.addDataset("sections", sections, InsightDatasetKind.Sections),
			];

			try {
				await Promise.all(loadDatasetPromises);
			} catch (err) {
				throw new Error(`In PerformQuery Before hook, dataset(s) failed to be added. \n${err}`);
			}

			const loadRoomPromises: Promise<string[]>[] = [facade.addDataset("rooms", rooms, InsightDatasetKind.Rooms)];

			try {
				await Promise.all(loadRoomPromises);
			} catch (err) {
				throw new Error(`In PerformQuery Before hook, dataset(s) failed to be added. \n${err}`);
			}
		});

		after(async function () {
			await clearDisk();
		});

		// Examples demonstrating how to test performQuery using the JSON Test Queries.
		// The relative path to the query file must be given in square brackets.
		it("[valid/simple.json] SELECT dept, avg WHERE avg > 97", checkQuery);
		it("[invalid/invalid.json] Query missing WHERE", checkQuery);
		it("[invalid/tooManyStars.json] Too many Stars", checkQuery); //**biol*
		it("[invalid/too_long.json] query result too long", checkQuery); //c*
		it("[invalid/order.json] query where ORDER does not reference a column", checkQuery); //bi*
		it("[invalid/miss_options.json] query missing OPTIONS", checkQuery); //where{}
		it("[invalid/typoInQuery.json] Typo in Query", checkQuery);
		it("[invalid/compareString.json] Compare String", checkQuery);
		it("[invalid/wildcard.json] Query includes an invalid wildcard", checkQuery); //ma*th
		it("[invalid/tooBig.json] Result too big", checkQuery);
		it("[invalid/datasetNotAdded.json] Reference Dataset not added", checkQuery);
		it("[invalid/emptyWhere.json] Empty where result with too long", checkQuery);
		it("[invalid/referenceMultiple.json] reference multiple datasets", checkQuery);
		it("[invalid/eBNFGrammar.json] or has empty array", checkQuery);
		it("[invalid/grammar.json] and has empty array", checkQuery);
		it("[invalid/invalidType.json] is with integer type", checkQuery);
		it("[invalid/invalidTypeEqual.json] equal with invalid type", checkQuery);

		it("[invalid/invalid2.json] Query missing OPTION", checkQuery);
		it("[invalid/invalid3.json] OPTION missing COLUMNS", checkQuery);
		it("[invalid/result_too_large.json] OR GT but too large", checkQuery);
		it("[invalid/b_too_long.json] SELECT dept, avg WHERE dept = b_, order = avg", checkQuery);
		it("[invalid/star_only.json] dept, avg WHERE dept = _, order = avg", checkQuery);
		it("[invalid/double_star.json] dept, avg WHERE dept = __, order = avg", checkQuery);
		it("[invalid/order_notin_columns.json] SELECT dept, avg WHERE dept = biol, order = id", checkQuery);
		it("[invalid/empty_where.json] SELECT dept, avg WHERE", checkQuery);
		it("[invalid/empty_string.json] SELECT instructor, avg WHERE instructor = empty", checkQuery);
		it("[invalid/wrongDept.json] section_dep(wrong)", checkQuery);
		it("[invalid/typeMatch.json] greater than a type(wrong)", checkQuery);
		it("[invalid/typeMatch2.json] is a type(wrong)", checkQuery);
		it("[invalid/notAddedDataset.json] use abc dataset", checkQuery);
		it("[invalid/ma_th.json] SELECT dept, avg WHERE dept = ma_th, order = avg", checkQuery);
		it("[invalid/__io_.json] SELECT dept, avg WHERE dept = __io_, order = avg", checkQuery);
		it("[invalid/referenceTwoDatasets.json] use ubc and pair", checkQuery);
		it("[invalid/cases_sensitive.json] use Section_avg", checkQuery);
		it("[invalid/empty_AND.json] Query with empty AND", checkQuery);
		it("[invalid/empty_OR.json] Query with empty OR", checkQuery);
		it("[invalid/empty_NOT.json] Query with empty NOT", checkQuery);
		it("[invalid/notNumber.json] SELECT dept, avg WHERE avg > not number", checkQuery);
		it("[invalid/invalid_filter_key.json] SELECT dept, avg WHERE avg FOO 97", checkQuery);
		it("[invalid/invalid_key_in_columns.json] SELECT else, avg WHERE avg > 97", checkQuery);
		it("[invalid/room_noWhere.json] room with no where", checkQuery);
		it("[invalid/sections_noApply.json] course with no apply", checkQuery);
		it("[invalid/sections_noGroup.json] course with no group", checkQuery);
		it("[invalid/room_minKeyInvalid.json] room with min key invalid", checkQuery);
		it("[invalid/room_minInvalid.json] room with min Invalid", checkQuery);
		it("[invalid/room_twoReferenceData.json] room query with two reference data", checkQuery);
		it("[invalid/sections_direction.json] section with invalid direction", checkQuery);
		it("[invalid/room_tooLarge.json] section with too large", checkQuery);
		it("[invalid/sections_invalidField.json] section with invalid field", checkQuery);
		it("[invalid/sections_invalidKey.json] section with invalid key", checkQuery);
		it("[invalid/sections_extraApply.json] section with an extra apply", checkQuery);
		it("[invalid/rooms_orderInvalid.json] room with order invalid", checkQuery);
		it("[invalid/room_applyEmpty.json] room with apply but empty array", checkQuery);
		it("[invalid/room_groupEmpty.json] room with group but empty array", checkQuery);
		it("[invalid/room_groupNotArray.json] room with group but not array", checkQuery);

		it("[valid/valid_avg.json] SELECT dept, avg WHERE avg > 99.5", checkQuery);
		it("[valid/starFirst.json] star first", checkQuery); //valid - *ath
		it("[valid/starLast.json] star last", checkQuery); //valid - mat*
		it("[valid/outputEmpty.json] Output is Empty", checkQuery);
		it("[valid/sectionInstructor.json] filter Instructor", checkQuery);
		it("[valid/averageLessThan.json] average Less Than", checkQuery);
		it("[valid/checkNot.json] check NOT", checkQuery);
		it("[valid/allOptions.json] check all options in output", checkQuery);
		it("[valid/allOptionsOrder.json] check all options in output with order", checkQuery);
		it("[valid/andOneFilter.json] check and with one filter", checkQuery);
		it("[valid/orOneFilter.json] check or with one filter", checkQuery);
		it("[valid/andMoreFilter.json] check and with multiple filter", checkQuery);
		it("[valid/orMoreFilter.json] check or with multiple filter", checkQuery);
		it("[valid/andOrFilter.json] check filter with and or", checkQuery);
		it("[valid/orAndFilter.json] check filter with and in or", checkQuery);
		it("[valid/doubleNot.json] check double not", checkQuery);
		it("[valid/example_complex.json] check example query", checkQuery);
		it("[valid/room_groupCount.json] check room group count", checkQuery);
		it("[valid/rooms_lat.json] check room latitude", checkQuery);
		it("[valid/rooms_href.json] check room href", checkQuery);
		it("[valid/sections_countUUID.json] check section UUID count", checkQuery);
		it("[valid/sections_minMaxAvg.json] check section aggregation", checkQuery);
		it("[valid/room_countLat.json] check room latitude", checkQuery);
		it("[valid/room_groupAndMax.json] check room query group max", checkQuery);
		it("[valid/room_groupAverage.json] check room group Average", checkQuery);
		it("[valid/room_EQSeats.json] check room on seats", checkQuery);
		it("[valid/room_noResult.json] check room with no result", checkQuery);
		it("[valid/room_wildcardFirst.json] check room with wildcard", checkQuery);
		it("[valid/room_sumInvalid.json] check room with invalid sum", checkQuery);
		it("[valid/rooms_minSeats.json] check room with min seats", checkQuery);
		it("[valid/rooms_totalCIRS.json] check room with total building", checkQuery);
		it("[valid/room_count_string.json] check room counting string", checkQuery);
	});

	describe("Persistence Tests", function () {
		let sections: string;
		let rooms: string;

		before(async function () {
			// Load test datasets
			sections = await getContentFromArchives("pair.zip");
			rooms = await getContentFromArchives("campus.zip");
			await clearDisk();
		});

		describe("Basic Persistence", function () {
			beforeEach(async function () {
				await clearDisk();
			});

			it("should persist a sections dataset to disk", async function () {
				const facade = new InsightFacade();
				await facade.addDataset("sections", sections, InsightDatasetKind.Sections);

				// Check that the file exists on disk
				const fileExists = await fs.pathExists("./data/sections.json");
				expect(fileExists).to.be.true;
			});

			it("should persist a rooms dataset to disk", async function () {
				const facade = new InsightFacade();
				await facade.addDataset("rooms", rooms, InsightDatasetKind.Rooms);

				// Check that the file exists on disk
				const fileExists = await fs.pathExists("./data/rooms.json");
				expect(fileExists).to.be.true;
			});

			it("should persist multiple datasets to disk", async function () {
				const facade = new InsightFacade();
				await facade.addDataset("sections", sections, InsightDatasetKind.Sections);
				await facade.addDataset("rooms", rooms, InsightDatasetKind.Rooms);

				// Check that both files exist
				const sectionsExists = await fs.pathExists("./data/sections.json");
				const roomsExists = await fs.pathExists("./data/rooms.json");
				expect(sectionsExists).to.be.true;
				expect(roomsExists).to.be.true;
			});

			it("should remove dataset from disk when removeDataset is called", async function () {
				const facade = new InsightFacade();
				await facade.addDataset("sections", sections, InsightDatasetKind.Sections);

				// Verify file exists
				let fileExists = await fs.pathExists("./data/sections.json");
				expect(fileExists).to.be.true;

				// Remove dataset
				await facade.removeDataset("sections");

				// Verify file is deleted
				fileExists = await fs.pathExists("./data/sections.json");
				expect(fileExists).to.be.false;
			});
		});

		describe("Loading from Disk", function () {
			beforeEach(async function () {
				await clearDisk();
			});

			it("should load sections dataset from disk on new instance", async function () {
				// Add dataset with first instance
				const facade1 = new InsightFacade();
				await facade1.addDataset("sections", sections, InsightDatasetKind.Sections);

				// Create new instance (simulates restart)
				const facade2 = new InsightFacade();

				// Wait for async initialization
				await new Promise((resolve) => setTimeout(resolve, 100));

				// Should list the dataset loaded from disk
				const datasets = await facade2.listDatasets();
				expect(datasets).to.have.lengthOf(1);
				expect(datasets[0].id).to.equal("sections");
				expect(datasets[0].kind).to.equal(InsightDatasetKind.Sections);
				expect(datasets[0].numRows).to.be.greaterThan(0);
			});

			it("should load rooms dataset from disk on new instance", async function () {
				// Add dataset with first instance
				const facade1 = new InsightFacade();
				await facade1.addDataset("rooms", rooms, InsightDatasetKind.Rooms);

				// Create new instance (simulates restart)
				const facade2 = new InsightFacade();

				// Wait for async initialization
				await new Promise((resolve) => setTimeout(resolve, 100));

				// Should list the dataset loaded from disk
				const datasets = await facade2.listDatasets();
				expect(datasets).to.have.lengthOf(1);
				expect(datasets[0].id).to.equal("rooms");
				expect(datasets[0].kind).to.equal(InsightDatasetKind.Rooms);
				expect(datasets[0].numRows).to.be.greaterThan(0);
			});

			it("should load multiple datasets from disk on new instance", async function () {
				// Add datasets with first instance
				const facade1 = new InsightFacade();
				await facade1.addDataset("sections", sections, InsightDatasetKind.Sections);
				await facade1.addDataset("rooms", rooms, InsightDatasetKind.Rooms);

				// Create new instance (simulates restart)
				const facade2 = new InsightFacade();

				// Wait for async initialization
				await new Promise((resolve) => setTimeout(resolve, 100));

				// Should list both datasets loaded from disk
				const datasets = await facade2.listDatasets();
				expect(datasets).to.have.lengthOf(2);

				const ids = datasets.map((d) => d.id);
				expect(ids).to.have.members(["sections", "rooms"]);

				const sectionsDataset = datasets.find((d) => d.id === "sections");
				const roomsDataset = datasets.find((d) => d.id === "rooms");

				expect(sectionsDataset?.kind).to.equal(InsightDatasetKind.Sections);
				expect(roomsDataset?.kind).to.equal(InsightDatasetKind.Rooms);
			});

			it("should start with empty list when no datasets on disk", async function () {
				// Create instance with no prior datasets
				const facade = new InsightFacade();

				// Wait for async initialization
				await new Promise((resolve) => setTimeout(resolve, 100));

				// Should have empty list
				const datasets = await facade.listDatasets();
				expect(datasets).to.be.an("array").that.is.empty;
			});
		});

		describe("Querying Persisted Datasets", function () {
			beforeEach(async function () {
				await clearDisk();
			});

			it("should query sections dataset loaded from disk", async function () {
				// Add dataset with first instance
				const facade1 = new InsightFacade();
				await facade1.addDataset("sections", sections, InsightDatasetKind.Sections);

				// Create new instance and query
				const facade2 = new InsightFacade();

				// Wait for async initialization
				await new Promise((resolve) => setTimeout(resolve, 100));

				const query = {
					WHERE: {
						GT: {
							sections_avg: 97,
						},
					},
					OPTIONS: {
						COLUMNS: ["sections_dept", "sections_avg"],
						ORDER: "sections_avg",
					},
				};

				const results = await facade2.performQuery(query);
				expect(results).to.be.an("array");
				expect(results.length).to.be.greaterThan(0);

				// Verify results are properly formatted
				for (const result of results) {
					expect(result).to.have.property("sections_dept");
					expect(result).to.have.property("sections_avg");
					expect(result.sections_avg as number).to.be.greaterThan(97);
				}

				// Verify ORDER works
				for (let i = 1; i < results.length; i++) {
					expect(results[i].sections_avg as number).to.be.at.least(results[i - 1].sections_avg as number);
				}
			});

			it("should query rooms dataset loaded from disk", async function () {
				// Add dataset with first instance
				const facade1 = new InsightFacade();
				await facade1.addDataset("rooms", rooms, InsightDatasetKind.Rooms);

				// Create new instance and query
				const facade2 = new InsightFacade();

				// Wait for async initialization
				await new Promise((resolve) => setTimeout(resolve, 100));

				const query = {
					WHERE: {
						GT: {
							rooms_seats: 100,
						},
					},
					OPTIONS: {
						COLUMNS: ["rooms_shortname", "rooms_seats"],
						ORDER: "rooms_seats",
					},
				};

				const results = await facade2.performQuery(query);
				expect(results).to.be.an("array");
				expect(results.length).to.be.greaterThan(0);

				// Verify results are properly formatted
				for (const result of results) {
					expect(result).to.have.property("rooms_shortname");
					expect(result).to.have.property("rooms_seats");
					expect(result.rooms_seats as number).to.be.greaterThan(100);
				}

				// Verify ORDER works
				for (let i = 1; i < results.length; i++) {
					expect(results[i].rooms_seats as number).to.be.at.least(results[i - 1].rooms_seats as number);
				}
			});

			it("should perform complex query with GROUP/APPLY on loaded dataset", async function () {
				// Add dataset with first instance
				const facade1 = new InsightFacade();
				await facade1.addDataset("sections", sections, InsightDatasetKind.Sections);

				// Create new instance and query
				const facade2 = new InsightFacade();

				// Wait for async initialization
				await new Promise((resolve) => setTimeout(resolve, 100));

				const query = {
					WHERE: {},
					OPTIONS: {
						COLUMNS: ["sections_dept", "maxAvg"],
					},
					TRANSFORMATIONS: {
						GROUP: ["sections_dept"],
						APPLY: [
							{
								maxAvg: {
									MAX: "sections_avg",
								},
							},
						],
					},
				};

				const results = await facade2.performQuery(query);
				expect(results).to.be.an("array");
				expect(results.length).to.be.greaterThan(0);

				// Verify results have correct structure
				for (const result of results) {
					expect(result).to.have.property("sections_dept");
					expect(result).to.have.property("maxAvg");
					expect(result.maxAvg).to.be.a("number");
					expect(result.maxAvg as number).to.be.greaterThan(0);
				}
			});

			it("should perform multi-key sort on loaded dataset", async function () {
				// Add dataset with first instance
				const facade1 = new InsightFacade();
				await facade1.addDataset("rooms", rooms, InsightDatasetKind.Rooms);

				// Create new instance and query
				const facade2 = new InsightFacade();

				// Wait for async initialization
				await new Promise((resolve) => setTimeout(resolve, 100));

				const query = {
					WHERE: {
						GT: {
							rooms_seats: 50,
						},
					},
					OPTIONS: {
						COLUMNS: ["rooms_shortname", "rooms_seats"],
						ORDER: {
							dir: "DOWN",
							keys: ["rooms_seats", "rooms_shortname"],
						},
					},
				};

				const results = await facade2.performQuery(query);
				expect(results).to.be.an("array");
				expect(results.length).to.be.greaterThan(0);

				// Verify descending order by seats
				for (let i = 1; i < results.length; i++) {
					expect(results[i].rooms_seats as number).to.be.at.most(results[i - 1].rooms_seats as number);
				}
			});
		});
	});
});
