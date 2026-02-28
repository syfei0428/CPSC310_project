import { ResultTooLargeError, InsightResult, InsightError } from "../IInsightFacade";
import { DatasetModel } from "./DatasetModel";
import { QueryModel } from "./QueryModel";
import { Section } from "./Section";
import { Room } from "./Room";
import Decimal from "decimal.js";

const MAX_RESULTS = 5000;

export class QueryProcessor {
	constructor(
		private dataset: DatasetModel,
		private model: QueryModel
	) {}

	public run(): InsightResult[] {
		const data = this.dataset.getData();
		const filteredRows = this.filterRows(data);

		let results: InsightResult[];

		if (this.model.hasTransformations) {
			results = this.applyTransformations(filteredRows);
		} else {
			results = this.mapToResults(filteredRows);
		}

		if (results.length > MAX_RESULTS) {
			throw new ResultTooLargeError(`Query returned ${results.length} results, maximum is ${MAX_RESULTS}`);
		}

		this.sortResults(results);

		return results;
	}

	private filterRows(data: Array<Section | Room>): Array<Section | Room> {
		if (!this.model.root) {
			return data;
		}
		return data.filter((row) => this.model.root!.evaluate(row));
	}

	private mapToResults(rows: Array<Section | Room>): InsightResult[] {
		return rows.map((row) => this.mapRowToResult(row));
	}

	private mapRowToResult(row: Section | Room): InsightResult {
		const result: InsightResult = {};

		for (const column of this.model.columns) {
			result[column] = this.extractFieldValue(row, column);
		}

		return result;
	}

	private extractFieldValue(row: Section | Room, column: string): string | number {
		const parts = column.split("_");
		if (parts.length < 2) {
			throw new InsightError(`Invalid column format: ${column}`);
		}

		// Join all parts after the first underscore for the field name
		// This handles cases like "rooms_shortname" correctly
		const field = parts.slice(1).join("_");

		// Type guard: check if row has section-specific or room-specific fields
		if (this.isSection(row)) {
			return this.extractSectionField(row as Section, field);
		} else {
			return this.extractRoomField(row as Room, field);
		}
	}

	private isSection(row: Section | Room): row is Section {
		return "subject" in row || "professor" in row || "uuid" in row;
	}

	private extractSectionField(section: Section, field: string): string | number {
		switch (field) {
			case "dept":
				return section.subject;
			case "id":
				return section.course;
			case "avg":
				return section.avg;
			case "instructor":
				return section.professor;
			case "title":
				return section.title;
			case "pass":
				return section.pass;
			case "fail":
				return section.fail;
			case "audit":
				return section.audit;
			case "year":
				return section.year;
			case "uuid":
				return section.uuid;
			default:
				throw new InsightError(`Unknown section field: ${field}`);
		}
	}

	private extractRoomField(room: Room, field: string): string | number {
		switch (field) {
			case "fullname":
				return room.fullname;
			case "shortname":
				return room.shortname;
			case "number":
				return room.number;
			case "name":
				return room.name;
			case "address":
				return room.address;
			case "lat":
				return room.lat;
			case "lon":
				return room.lon;
			case "seats":
				return room.seats;
			case "type":
				return room.type;
			case "furniture":
				return room.furniture;
			case "href":
				return room.href;
			default:
				throw new InsightError(`Unknown room field: ${field}`);
		}
	}

	private applyTransformations(rows: Array<Section | Room>): InsightResult[] {
		const groups = this.groupRows(rows);
		const results: InsightResult[] = [];

		for (const group of groups) {
			const result = this.applyGroup(group);
			results.push(result);
		}

		return results;
	}

	private groupRows(rows: Array<Section | Room>): Array<Array<Section | Room>> {
		const groupMap = new Map<string, Array<Section | Room>>();

		for (const row of rows) {
			const groupKey = this.getGroupKey(row);
			if (!groupMap.has(groupKey)) {
				groupMap.set(groupKey, []);
			}
			groupMap.get(groupKey)!.push(row);
		}

		return Array.from(groupMap.values());
	}

	private getGroupKey(row: Section | Room): string {
		const keyParts: string[] = [];
		for (const groupKey of this.model.groupKeys) {
			const value = this.extractFieldValue(row, groupKey);
			keyParts.push(String(value));
		}
		return keyParts.join("|||");
	}

	private applyGroup(group: Array<Section | Room>): InsightResult {
		const result: InsightResult = {};

		// Add GROUP keys
		for (const groupKey of this.model.groupKeys) {
			result[groupKey] = this.extractFieldValue(group[0], groupKey);
		}

		// Add APPLY rules
		for (const rule of this.model.applyRules) {
			result[rule.applyKey] = this.executeApplyRule(rule, group);
		}

		return result;
	}

	private executeApplyRule(rule: any, group: Array<Section | Room>): number {
		const { applyToken, key } = rule;

		const values = group.map((row) => this.extractFieldValue(row, key));

		switch (applyToken) {
			case "MAX":
				return Math.max(...(values as number[]));
			case "MIN":
				return Math.min(...(values as number[]));
			case "AVG":
				return this.calculateAverage(values as number[]);
			case "SUM":
				return this.calculateSum(values as number[]);
			case "COUNT":
				return new Set(values).size;
			default:
				throw new InsightError(`Unknown APPLYTOKEN: ${applyToken}`);
		}
	}

	private calculateAverage(values: number[]): number {
		let total = new Decimal(0);
		for (const val of values) {
			total = total.add(new Decimal(val));
		}
		const avg = total.toNumber() / values.length;
		return Number(avg.toFixed(2));
	}

	private calculateSum(values: number[]): number {
		const sum = values.reduce((acc, val) => acc + val, 0);
		return Number(sum.toFixed(2));
	}

	private sortResults(results: InsightResult[]): void {
		if (!this.model.order) {
			return;
		}

		if (typeof this.model.order === "string") {
			this.sortByKey(results, this.model.order, "UP");
		} else if (typeof this.model.order === "object" && "dir" in this.model.order && "keys" in this.model.order) {
			this.sortByMultipleKeys(results, this.model.order.keys, this.model.order.dir);
		}
	}

	private sortByKey(results: InsightResult[], key: string, direction: string): void {
		results.sort((a, b) => {
			return this.compareValues(a[key], b[key], direction);
		});
	}

	private sortByMultipleKeys(results: InsightResult[], keys: string[], direction: string): void {
		results.sort((a, b) => {
			for (const key of keys) {
				const comparison = this.compareValues(a[key], b[key], direction);
				if (comparison !== 0) {
					return comparison;
				}
			}
			return 0;
		});
	}

	private compareValues(a: string | number, b: string | number, direction: string): number {
		let comparison: number;

		if (a < b) {
			comparison = -1;
		} else if (a > b) {
			comparison = 1;
		} else {
			comparison = 0;
		}

		return direction === "DOWN" ? -comparison : comparison;
	}
}
