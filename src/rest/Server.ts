import express, { Application, Request, Response } from "express";
import cors from "cors";
import InsightFacade from "../controller/InsightFacade";
import { InsightDatasetKind, InsightError, NotFoundError } from "../controller/IInsightFacade";
import { Log } from "@ubccpsc310/project-support";
import fs from "fs-extra";

export default class Server {
	private readonly port: number;
	private express: Application;
	private server: any;
	private facade: InsightFacade;

	constructor(port: number) {
		Log.info(`Server::<init>( ${port} )`);
		this.port = port;
		this.express = express();
		this.facade = new InsightFacade();

		this.registerMiddleware();
		this.registerRoutes();
	}

	/**
	 * Starts the server. Returns a promise that resolves if success.
	 */
	public start(): Promise<void> {
		return new Promise((resolve, reject) => {
			Log.info("Server::start() - start");
			if (this.server !== undefined) {
				Log.error("Server::start() - server already listening");
				reject(new Error("Server already started"));
			} else {
				this.server = this.express
					.listen(this.port, () => {
						Log.info(`Server::start() - server listening on port: ${this.port}`);
						resolve();
					})
					.on("error", (err: Error) => {
						Log.error(`Server::start() - server ERROR: ${err.message}`);
						reject(err);
					});
			}
		});
	}

	/**
	 * Stops the server. Returns a promise that resolves if success.
	 */
	public stop(): Promise<void> {
		Log.info("Server::stop()");
		return new Promise((resolve, reject) => {
			if (this.server === undefined) {
				Log.error("Server::stop() - ERROR: server not started");
				reject(new Error("Server not started"));
			} else {
				this.server.close(() => {
					Log.info("Server::stop() - server closed");
					resolve();
				});
			}
		});
	}

	private registerMiddleware(): void {
		// Note: JSON parser must come BEFORE raw parser so JSON bodies are handled properly.
		this.express.use(express.json({ limit: "10mb" }));

		// raw parser for binary uploads (ZIP). Keep wildcard application/* to catch zip content types.
		this.express.use(
			express.raw({
				type: "application/*",
				limit: "50mb", // safer
			})
		);

		// Allow CORS
		this.express.use(cors());
	}

	private registerRoutes(): void {
		// Echo endpoint
		this.express.get("/echo/:msg", Server.echo);

		// PUT /dataset/:id/:kind - Add a dataset
		this.express.put("/dataset/:id/:kind", this.putDataset.bind(this));

		// DELETE /dataset/:id - Remove a dataset
		this.express.delete("/dataset/:id", this.deleteDataset.bind(this));

		// POST /query - Perform a query
		this.express.post("/query", this.postQuery.bind(this));

		// GET /datasets - List all datasets
		this.express.get("/datasets", this.getDatasets.bind(this));

		// GET /dataset/:id/sections - Return raw section data
		this.express.get("/dataset/:id/sections", this.getDatasetSections.bind(this));

		// GET /insights/:id - Get insights for a specific dataset
		this.express.get("/insights/:id", this.getInsights.bind(this));

		// TEST HELPER ENDPOINT - enable for tests (avoid registering in production)
		// Some test runners don't set NODE_ENV to 'test', so register the route unless in production.
		if (process.env.NODE_ENV !== "production") {
			this.express.post("/test/reset", this.resetForTesting.bind(this));
		}
	}

	private static echo(req: Request, res: Response): void {
		try {
			Log.info(`Server::echo(..) - params: ${JSON.stringify(req.params)}`);
			const response = Server.performEcho(req.params.msg);
			res.status(200).json({ result: response });
		} catch (err) {
			res.status(400).json({ error: (err as Error).message });
		}
	}

	private static performEcho(msg: string): string {
		if (typeof msg !== "undefined" && msg !== null) {
			return `${msg}...${msg}`;
		} else {
			return "Message not provided";
		}
	}

	private async putDataset(req: Request, res: Response): Promise<void> {
		try {
			const id = req.params.id;
			const kind = req.params.kind;

			Log.info(`Server::putDataset(..) - id: ${id}, kind: ${kind}`);
			Log.info(`Server::putDataset(..) - body type: ${typeof req.body}, isBuffer: ${Buffer.isBuffer(req.body)}`);

			if (kind !== "sections" && kind !== "rooms") {
				res.status(400).json({ error: "Invalid dataset kind" });
				return;
			}

			const datasetKind = kind === "sections" ? InsightDatasetKind.Sections : InsightDatasetKind.Rooms;

			let content: string;

			// The test suite sometimes sends a *base64 string* with Content-Type application/x-zip-compressed.
			// When express.raw() runs it may give us a Buffer containing ASCII base64 text.
			// If we blindly do buffer.toString("base64") we double-encode. Detect base64-looking buffer and handle it.
			if (Buffer.isBuffer(req.body)) {
				// Heuristic: check if buffer interpreted as utf8 contains only base64-friendly characters.
				const asUtf8 = req.body.toString("utf8").trim();

				// Base64 valid chars: A-Z a-z 0-9 + / = and whitespace/newlines
				const base64Like = /^[A-Za-z0-9+/=\s]+$/.test(asUtf8);

				if (base64Like && asUtf8.length > 0) {
					// The payload is likely already a base64 string (tests send this form). Use it directly.
					Log.info("Server::putDataset(..) - detected base64-looking buffer, treating as base64 string");
					content = asUtf8;
				} else {
					// Otherwise assume it's raw binary ZIP bytes -> convert to base64
					Log.info("Server::putDataset(..) - treating buffer as raw binary, encoding to base64");
					content = req.body.toString("base64");
				}
			} else if (typeof req.body === "string") {
				// content already a string (likely base64 when tests call .send with a base64 string)
				content = req.body;
			} else {
				res.status(400).json({ error: "Invalid dataset upload format" });
				return;
			}

			if (!content || content.trim().length === 0) {
				res.status(400).json({ error: "Dataset content cannot be empty" });
				return;
			}

			const result = await this.facade.addDataset(id, content, datasetKind);
			res.status(200).json({ result });
		} catch (err) {
			Log.error(`Server::putDataset(..) - Error: ${(err as Error).message}`);
			// Distinguish NotFound/InsightError at facade level if needed, but addDataset throws InsightError on invalid.
			if (err instanceof InsightError) {
				res.status(400).json({ error: (err as Error).message });
			} else {
				res.status(400).json({ error: (err as Error).message });
			}
		}
	}

	/**
	 * DELETE /dataset/:id
	 * Remove a dataset from the server
	 */
	private async deleteDataset(req: Request, res: Response): Promise<void> {
		try {
			const id = req.params.id;
			Log.info(`Server::deleteDataset(..) - id: ${id}`);

			const result = await this.facade.removeDataset(id);
			res.status(200).json({ result });
		} catch (err) {
			Log.error(`Server::deleteDataset(..) - Error: ${(err as Error).message}`);
			if (err instanceof NotFoundError) {
				res.status(404).json({ error: err.message });
			} else if (err instanceof InsightError) {
				res.status(400).json({ error: err.message });
			} else {
				res.status(400).json({ error: (err as Error).message });
			}
		}
	}

	/**
	 * POST /query
	 * Perform a query on the datasets
	 * Body: Query object in JSON format
	 */
	private async postQuery(req: Request, res: Response): Promise<void> {
		try {
			Log.info(`Server::postQuery(..) - query: ${JSON.stringify(req.body)}`);

			const query = req.body;
			const result = await this.facade.performQuery(query);
			res.status(200).json({ result });
		} catch (err) {
			Log.error(`Server::postQuery(..) - Error: ${(err as Error).message}`);
			res.status(400).json({ error: (err as Error).message });
		}
	}

	/**
	 * GET /datasets
	 * List all datasets currently added to the server
	 */
	private async getDatasets(req: Request, res: Response): Promise<void> {
		try {
			Log.info("Server::getDatasets(..)");

			const result = await this.facade.listDatasets();
			res.status(200).json({ result });
		} catch (err) {
			Log.error(`Server::getDatasets(..) - Error: ${(err as Error).message}`);
			res.status(400).json({ error: (err as Error).message });
		}
	}

	/**
	 * GET /insights/:id
	 * Get pre-computed insights for a specific dataset
	 * Returns aggregated data suitable for visualization
	 *
	 * Dataset size classification:
	 * - Large (>10000 rows): insights by department
	 * - Medium (>1000 rows): insights by course
	 * - Small (<=1000 rows): insights by year
	 */
	private async getInsights(req: Request, res: Response): Promise<void> {
		try {
			const id = req.params.id;
			Log.info(`Server::getInsights(..) - id: ${id}`);

			// Get dataset info to determine size
			const datasets = await this.facade.listDatasets();
			const dataset = datasets.find((d) => d.id === id);

			if (!dataset) {
				res.status(404).json({ error: `Dataset '${id}' not found` });
				return;
			}

			const numRows = dataset.numRows;
			const isLarge = numRows > 10000;
			const isMedium = numRows > 1000 && numRows <= 10000;
			const isSmall = numRows <= 1000;

			let avgQuery: any;
			let passFailQuery: any;
			let enrollmentQuery: any;
			let groupBy: string[];
			let resultKeys: { avg: string; passFail: string; enrollment: string } = {
				avg: "",
				passFail: "",
				enrollment: "",
			};

			if (isLarge) {
				// Large dataset: group by department
				groupBy = [`${id}_dept`];
				resultKeys = {
					avg: "averageByDepartment",
					passFail: "passFailRates",
					enrollment: "enrollmentDistribution",
				};

				// Query 1: Average by Department
				avgQuery = {
					WHERE: {},
					OPTIONS: {
						COLUMNS: [`${id}_dept`, "avgGrade"],
					},
					TRANSFORMATIONS: {
						GROUP: groupBy,
						APPLY: [
							{
								avgGrade: {
									AVG: `${id}_avg`,
								},
							},
						],
					},
				};

				// Query 2: Pass/Fail Rates by Department
				passFailQuery = {
					WHERE: {},
					OPTIONS: {
						COLUMNS: [`${id}_dept`, "totalPass", "totalFail"],
					},
					TRANSFORMATIONS: {
						GROUP: groupBy,
						APPLY: [
							{
								totalPass: {
									SUM: `${id}_pass`,
								},
							},
							{
								totalFail: {
									SUM: `${id}_fail`,
								},
							},
						],
					},
				};

				// Query 3: Enrollment by Department
				enrollmentQuery = {
					WHERE: {},
					OPTIONS: {
						COLUMNS: [`${id}_dept`, "totalEnrollment"],
					},
					TRANSFORMATIONS: {
						GROUP: groupBy,
						APPLY: [
							{
								totalEnrollment: {
									SUM: `${id}_pass`,
								},
							},
						],
					},
				};
			} else if (isMedium) {
				// Medium dataset: group by course (dept + id)
				groupBy = [`${id}_dept`, `${id}_id`];
				resultKeys = {
					avg: "averageByCourse",
					passFail: "passFailRatesByCourse",
					enrollment: "enrollmentByCourse",
				};

				// Query 1: Average by Course
				avgQuery = {
					WHERE: {},
					OPTIONS: {
						COLUMNS: [`${id}_dept`, `${id}_id`, "avgGrade"],
					},
					TRANSFORMATIONS: {
						GROUP: groupBy,
						APPLY: [
							{
								avgGrade: {
									AVG: `${id}_avg`,
								},
							},
						],
					},
				};

				// Query 2: Pass/Fail Rates by Course
				passFailQuery = {
					WHERE: {},
					OPTIONS: {
						COLUMNS: [`${id}_dept`, `${id}_id`, "totalPass", "totalFail"],
					},
					TRANSFORMATIONS: {
						GROUP: groupBy,
						APPLY: [
							{
								totalPass: {
									SUM: `${id}_pass`,
								},
							},
							{
								totalFail: {
									SUM: `${id}_fail`,
								},
							},
						],
					},
				};

				// Query 3: Enrollment by Course
				enrollmentQuery = {
					WHERE: {},
					OPTIONS: {
						COLUMNS: [`${id}_dept`, `${id}_id`, "totalEnrollment"],
					},
					TRANSFORMATIONS: {
						GROUP: groupBy,
						APPLY: [
							{
								totalEnrollment: {
									SUM: `${id}_pass`,
								},
							},
						],
					},
				};
			} else {
				// Small dataset: group by year
				groupBy = [`${id}_year`];
				resultKeys = {
					avg: "averageByYear",
					passFail: "passFailRatesByYear",
					enrollment: "enrollmentByYear",
				};

				// Query 1: Average by Year
				avgQuery = {
					WHERE: {},
					OPTIONS: {
						COLUMNS: [`${id}_year`, "avgGrade"],
					},
					TRANSFORMATIONS: {
						GROUP: groupBy,
						APPLY: [
							{
								avgGrade: {
									AVG: `${id}_avg`,
								},
							},
						],
					},
				};

				// Query 2: Pass/Fail Rates by Year
				passFailQuery = {
					WHERE: {},
					OPTIONS: {
						COLUMNS: [`${id}_year`, "totalPass", "totalFail"],
					},
					TRANSFORMATIONS: {
						GROUP: groupBy,
						APPLY: [
							{
								totalPass: {
									SUM: `${id}_pass`,
								},
							},
							{
								totalFail: {
									SUM: `${id}_fail`,
								},
							},
						],
					},
				};

				// Query 3: Enrollment by Year
				enrollmentQuery = {
					WHERE: {},
					OPTIONS: {
						COLUMNS: [`${id}_year`, "totalEnrollment"],
					},
					TRANSFORMATIONS: {
						GROUP: groupBy,
						APPLY: [
							{
								totalEnrollment: {
									SUM: `${id}_pass`,
								},
							},
						],
					},
				};
			}

			// Execute all queries
			const [avgResults, passFailResults, enrollmentResults] = await Promise.all([
				this.facade.performQuery(avgQuery),
				this.facade.performQuery(passFailQuery),
				this.facade.performQuery(enrollmentQuery),
			]);

			// Return insights data with appropriate keys based on dataset size
			res.status(200).json({
				result: {
					[resultKeys.avg]: avgResults,
					[resultKeys.passFail]: passFailResults,
					[resultKeys.enrollment]: enrollmentResults,
					size: isLarge ? "large" : isMedium ? "medium" : "small",
					numRows: numRows,
				},
			});
		} catch (err) {
			Log.error(`Server::getInsights(..) - Error: ${(err as Error).message}`);
			if (err instanceof NotFoundError || (err as Error).message.includes("not found")) {
				res.status(404).json({ error: `Dataset '${req.params.id}' not found` });
			} else {
				res.status(400).json({ error: (err as Error).message });
			}
		}
	}

	/**
	 * POST /test/reset
	 * TESTING ONLY: Reset the server state by creating a new InsightFacade
	 */
	private async resetForTesting(req: Request, res: Response): Promise<void> {
		try {
			Log.info("Server::resetForTesting(..) - resetting facade");

			// Clear data directory
			await fs.remove("./data");
			await fs.ensureDir("./data");

			// Create new facade instance
			this.facade = new InsightFacade();

			res.status(200).json({ result: "reset complete" });
		} catch (err) {
			Log.error(`Server::resetForTesting(..) - Error: ${(err as Error).message}`);
			res.status(500).json({ error: (err as Error).message });
		}
	}

	private async getDatasetSections(req: Request, res: Response): Promise<void> {
		const id = req.params.id;
		console.log("GET /dataset/:id/sections called with id =", id);

		try {
			const sections = await this.facade.getDatasetSections(id);

			console.log("Returning sections length:", sections.length);
			res.status(200).json({ result: sections });
		} catch (err) {
			console.error("Error in getDatasetSections:", err);
			const message = (err as Error).message;

			res.status(400).json({ error: message });
		}
	}
}
