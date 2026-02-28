import path from "path";
import {
	IInsightFacade,
	InsightDataset,
	InsightDatasetKind,
	InsightResult,
	InsightError,
	NotFoundError,
} from "./IInsightFacade";
import { DatasetModel } from "./Processors/DatasetModel";
import { DatasetProcessor } from "./Processors/DatasetProcessor";
import { QueryModel } from "./Processors/QueryModel";
import { QueryProcessor } from "./Processors/QueryProcessor";
import { RoomProcessor } from "./Processors/RoomProcessor";
import fs from "fs-extra";

export class InsightFacade implements IInsightFacade {
	private datasets: DatasetModel[];
	private readonly dataDir: string;
	private initPromise: Promise<void>;

	constructor() {
		this.datasets = [];
		this.dataDir = "./data";
		// Initialize data directory asynchronously
		this.initPromise = this.initializeDataDirectory();
	}

	private async initializeDataDirectory(): Promise<void> {
		try {
			// Ensure data directory exists asynchronously
			await fs.ensureDir(this.dataDir);
		} catch (err) {
			console.error("Failed to initialize data directory:", err);
		}
	}

	private async loadDatasetsFromDisk(): Promise<void> {
		try {
			await fs.ensureDir(this.dataDir);
			const files = await fs.readdir(this.dataDir);
			const jsonFiles = files.filter((file) => file.endsWith(".json"));

			for (const file of jsonFiles) {
				try {
					const filePath = path.join(this.dataDir, file);
					const loadedData = await fs.readJSON(filePath);

					// Reconstruct the dataset with proper class instances
					const dataset = this.reconstructDataset(loadedData);

					if (!this.datasets.find((d) => d.id === dataset.id)) {
						this.datasets.push(dataset);
					}
				} catch (err) {
					console.error(`Failed to load dataset from ${file}:`, err);
				}
			}
		} catch (err) {
			// Directory doesn't exist yet or is empty - this is fine
		}
	}

	private reconstructDataset(data: any): DatasetModel {
		if (!data || !data.id || !data.kind) {
			throw new Error("Invalid dataset data structure");
		}

		if (data.kind === "sections" && data.sections) {
			// Reconstruct Section instances
			const { Section } = require("./Processors/Section");
			const sections = data.sections.map((s: any) => {
				const section = Object.create(Section.prototype);
				return Object.assign(section, s);
			});
			return new DatasetModel(data.id, InsightDatasetKind.Sections, sections);
		} else if (data.kind === "rooms" && data.rooms) {
			// Reconstruct Room instances
			const { Room } = require("./Processors/Room");
			const rooms = data.rooms.map((r: any) => {
				const room = Object.create(Room.prototype);
				return Object.assign(room, r);
			});
			return new DatasetModel(data.id, InsightDatasetKind.Rooms, rooms);
		}
		throw new Error(`Unknown dataset kind: ${data.kind}`);
	}

	public async addDataset(id: string, content: string, kind: InsightDatasetKind): Promise<string[]> {
		await this.initPromise;

		// Validate ID
		if (!DatasetProcessor.idValid(id)) {
			throw new InsightError("Invalid id: cannot be empty, whitespace-only, or contain underscore or space");
		}

		if (this.datasets.some((d) => d.id === id)) {
			throw new InsightError("Dataset with this id already exists");
		}

		const filePath = path.join(this.dataDir, `${id}.json`);
		if (await fs.pathExists(filePath)) {
			throw new InsightError("Dataset with this id already exists");
		}

		let dataset: DatasetModel;
		if (kind === InsightDatasetKind.Sections) {
			dataset = await DatasetProcessor.processDataset(id, content, kind);
		} else if (kind === InsightDatasetKind.Rooms) {
			const roomProcessor = new RoomProcessor();
			dataset = await roomProcessor.processRoomDataset(id, content, kind);
		} else {
			throw new InsightError(`Unsupported dataset kind: ${kind}`);
		}

		this.datasets.push(dataset);

		await fs.ensureDir(this.dataDir);
		await fs.writeJSON(filePath, dataset, { spaces: 2 });

		return this.datasets.map((d) => d.id);
	}

	public async removeDataset(id: string): Promise<string> {
		await this.initPromise;

		if (!DatasetProcessor.idValid(id)) {
			throw new InsightError("Invalid id: cannot be empty, whitespace-only, or contain underscore");
		}

		const filePath = path.join(this.dataDir, `${id}.json`);
		const existsOnDisk = await fs.pathExists(filePath);
		const indexInMemory = this.datasets.findIndex((d) => d.id === id);

		if (!existsOnDisk && indexInMemory === -1) {
			throw new NotFoundError(`Dataset with id '${id}' not found`);
		}

		if (indexInMemory !== -1) {
			this.datasets.splice(indexInMemory, 1);
		}

		if (existsOnDisk) {
			await fs.remove(filePath);
		}

		return id;
	}

	public async performQuery(query: unknown): Promise<InsightResult[]> {
		// Wait for initialization to complete
		await this.initPromise;

		// Build and validate the query model
		const model = new QueryModel("");
		model.build(query);

		// Extract the dataset ID from the query
		const datasetId = this.extractDatasetId(model);

		// Get the dataset (loads from disk if needed)
		const dataset = await this.getDataset(datasetId);

		// Set the dataset ID in the model
		model.datasetId = datasetId;

		// Execute the query
		const processor = new QueryProcessor(dataset, model);
		return processor.run();
	}

	private extractDatasetId(model: QueryModel): string {
		if (model.columns.length === 0) {
			throw new InsightError("Query must have at least one column");
		}

		const firstColumn = model.columns[0];
		const parts = firstColumn.split("_");

		if (parts.length < 2) {
			throw new InsightError(`Invalid column format: ${firstColumn}`);
		}

		return parts[0];
	}

	private async getDataset(datasetId: string): Promise<DatasetModel> {
		// First check if it's already in memory
		let dataset = this.datasets.find((d) => d.id === datasetId);

		if (!dataset) {
			// Try to load from disk (lazy loading)
			const filePath = path.join(this.dataDir, `${datasetId}.json`);
			const existsOnDisk = await fs.pathExists(filePath);

			if (existsOnDisk) {
				try {
					const loadedData = await fs.readJSON(filePath);

					// Reconstruct the dataset properly
					dataset = this.reconstructDataset(loadedData);

					// Add to memory cache
					this.datasets.push(dataset);
				} catch (err) {
					throw new InsightError(`Failed to load dataset '${datasetId}' from disk: ${(err as Error).message}`);
				}
			} else {
				throw new InsightError(`Dataset '${datasetId}' not found. Please add it first.`);
			}
		}

		return dataset;
	}

	public async listDatasets(): Promise<InsightDataset[]> {
		await this.initPromise;

		// Load all datasets from disk to ensure we have the complete list
		await this.loadDatasetsFromDisk();

		return this.datasets.map((ds) => ({
			id: ds.id,
			kind: ds.kind,
			numRows: ds.numRows,
		}));
	}

	public async getDatasetSections(id: string): Promise<any[]> {
		await this.initPromise;

		if (!DatasetProcessor.idValid(id)) {
			throw new InsightError("Invalid dataset id");
		}

		const dataset = await this.getDataset(id);

		if (dataset.kind !== InsightDatasetKind.Sections) {
			throw new InsightError(`Dataset '${id}' is not a Sections dataset`);
		}

		if (!dataset.sections) {
			throw new InsightError(`Dataset '${id}' has no sections`);
		}
		return dataset.sections;
	}
}

export default InsightFacade;
