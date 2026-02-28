import { InsightError, InsightDatasetKind } from "../IInsightFacade";
import { DatasetModel } from "./DatasetModel";
import { Section } from "./Section";
import fs from "fs-extra";
import path from "path";
import JSZip from "jszip";

const DATA_DIR = "./data";
const COURSES_FOLDER = "courses";

export class DatasetProcessor {
	public static idValid(id: string): boolean {
		const trimmed = id.trim();
		return trimmed.length > 0 && !trimmed.includes("_") && !trimmed.includes(" ");
	}

	public static async duplicate(id: string): Promise<boolean> {
		const dataPath = path.join(DATA_DIR, `${id}.json`);
		try {
			await fs.access(dataPath);
			return true;
		} catch {
			return false;
		}
	}

	public static async parseZipContent(content: string): Promise<JSZip> {
		const trimmed = content.trim();
		if (trimmed.length === 0) {
			throw new InsightError("Content must be a non-empty base64 string");
		}

		try {
			const buffer = Buffer.from(content, "base64");
			return await JSZip.loadAsync(buffer);
		} catch (err) {
			throw new InsightError("Invalid zip content or base64 encoding");
		}
	}

	public static async extractSections(zip: JSZip): Promise<Section[]> {
		const sections: Section[] = [];
		const folder = zip.folder(COURSES_FOLDER);

		if (!folder) {
			throw new InsightError(`Missing '${COURSES_FOLDER}' folder in zip file`);
		}

		const filePromises: Array<Promise<void>> = [];

		folder.forEach((relativePath, file) => {
			if (!file.dir) {
				const promise = this.processFile(file, sections);
				filePromises.push(promise);
			}
		});

		await Promise.all(filePromises);

		if (sections.length === 0) {
			throw new InsightError("No valid sections found in dataset");
		}

		return sections;
	}

	private static async processFile(file: JSZip.JSZipObject, sections: Section[]): Promise<void> {
		try {
			const data = await file.async("string");
			const json = JSON.parse(data);

			if (!json.result || !Array.isArray(json.result)) {
				return; // Skip files without valid result array
			}

			for (const entry of json.result) {
				try {
					const section = new Section(entry);
					if (this.isValidSection(section)) {
						sections.push(section);
					}
				} catch (err) {
					// Skip invalid sections silently
				}
			}
		} catch (err) {
			// Skip files that can't be parsed
		}
	}

	private static isValidSection(section: Section): boolean {
		return (
			section.subject !== undefined &&
			section.course !== undefined &&
			section.avg !== undefined &&
			section.professor !== undefined &&
			section.title !== undefined &&
			section.pass !== undefined &&
			section.fail !== undefined &&
			section.audit !== undefined &&
			section.id !== undefined &&
			section.year !== undefined &&
			section.uuid !== undefined
		);
	}

	public static async processDataset(id: string, content: string, kind: InsightDatasetKind): Promise<DatasetModel> {
		if (kind !== InsightDatasetKind.Sections) {
			throw new InsightError(`Unsupported dataset kind: ${kind}`);
		}

		const zip = await this.parseZipContent(content);
		const sections = await this.extractSections(zip);

		return new DatasetModel(id, kind, sections);
	}
}
