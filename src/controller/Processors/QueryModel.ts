import { InsightError } from "../IInsightFacade";
import { Section } from "./Section";
import { Room } from "./Room";

export interface QueryNode {
	evaluate(row: Section | Room): boolean;
}

export class AndNode implements QueryNode {
	constructor(private children: QueryNode[]) {
		if (!Array.isArray(children) || children.length === 0) {
			throw new InsightError("AND must be a non-empty array");
		}
	}
	public evaluate(row: Section | Room): boolean {
		return this.children.every((c) => c.evaluate(row));
	}
}

export class OrNode implements QueryNode {
	constructor(private children: QueryNode[]) {
		if (!Array.isArray(children) || children.length === 0) {
			throw new InsightError("OR must be a non-empty array");
		}
	}
	public evaluate(row: Section | Room): boolean {
		return this.children.some((c) => c.evaluate(row));
	}
}

export class NotNode implements QueryNode {
	constructor(private child: QueryNode) {
		if (!child) throw new InsightError("NOT must have exactly one condition");
	}
	public evaluate(row: Section | Room): boolean {
		return !this.child.evaluate(row);
	}
}

export class NumericComparatorNode implements QueryNode {
	constructor(
		private key: string,
		private value: number,
		private op: (a: number, b: number) => boolean
	) {}
	public evaluate(row: Section | Room): boolean {
		const [, field] = this.key.split("_");
		if (!field) throw new InsightError(`Invalid key: ${this.key}`);

		const actual = this.getNumericField(row, field);
		return this.op(actual, this.value);
	}

	private isSection(row: Section | Room): row is Section {
		return "subject" in row || "professor" in row || "uuid" in row;
	}

	private getNumericField(row: Section | Room, field: string): number {
		if (this.isSection(row)) {
			const section = row as Section;
			switch (field) {
				case "avg":
					return section.avg;
				case "pass":
					return section.pass;
				case "fail":
					return section.fail;
				case "audit":
					return section.audit;
				case "year":
					return section.year;
				default:
					throw new InsightError(`Invalid numeric field for sections: ${field}`);
			}
		} else {
			const room = row as Room;
			switch (field) {
				case "lat":
					return room.lat;
				case "lon":
					return room.lon;
				case "seats":
					return room.seats;
				default:
					throw new InsightError(`Invalid numeric field for rooms: ${field}`);
			}
		}
	}
}

export class StringComparatorNode implements QueryNode {
	constructor(
		private key: string,
		private target: string
	) {
		const starCount = (target.match(/\*/g) || []).length;
		if (starCount > 2) throw new InsightError("Too many * in IS string");

		const middleContent = target.slice(1, -1);
		if (middleContent.includes("*")) {
			throw new InsightError("Asterisks can only be at the start or end of the string");
		}

		if (starCount === 1) {
			if (!target.startsWith("*") && !target.endsWith("*")) {
				throw new InsightError("Wildcard * can only appear at the start or end of the string");
			}
		} else if (starCount === 2) {
			if (!target.startsWith("*") || !target.endsWith("*")) {
				throw new InsightError("If two * are used, they must be at both ends of the string");
			}
		}
	}

	public evaluate(row: Section | Room): boolean {
		const [, field] = this.key.split("_");
		if (!field) throw new InsightError(`Invalid key: ${this.key}`);

		const actual = this.getStringField(row, field);
		const regex = new RegExp("^" + this.target.replace(/\*/g, ".*") + "$");
		return regex.test(actual);
	}

	private getStringField(row: Section | Room, field: string): string {
		if (row instanceof Section) {
			switch (field) {
				case "dept":
					return row.subject;
				case "id":
					return row.course;
				case "instructor":
					return row.professor;
				case "title":
					return row.title;
				case "uuid":
					return row.uuid;
				default:
					throw new InsightError(`Invalid string field for sections: ${field}`);
			}
		} else {
			switch (field) {
				case "fullname":
					return row.fullname;
				case "shortname":
					return row.shortname;
				case "number":
					return row.number;
				case "name":
					return row.name;
				case "address":
					return row.address;
				case "type":
					return row.type;
				case "furniture":
					return row.furniture;
				case "href":
					return row.href;
				default:
					throw new InsightError(`Invalid string field for rooms: ${field}`);
			}
		}
	}
}

export interface ApplyRule {
	applyKey: string;
	applyToken: string;
	key: string;
}

export class QueryModel {
	public root: QueryNode | null = null;
	public columns: string[] = [];
	public order: any = null;
	public groupKeys: string[] = [];
	public applyRules: ApplyRule[] = [];
	public hasTransformations: boolean = false;

	constructor(public datasetId: string) {}

	public build(query: any) {
		if (!query || typeof query !== "object") {
			throw new InsightError("Query must be an object");
		}

		// Parse WHERE
		if (!("WHERE" in query)) {
			throw new InsightError("Query missing WHERE block");
		}
		if (typeof query.WHERE !== "object" || query.WHERE === null) {
			throw new InsightError("WHERE must be an object");
		}
		this.root = this.buildWhere(query.WHERE);

		// Parse OPTIONS
		if (!("OPTIONS" in query)) {
			throw new InsightError("Query missing OPTIONS block");
		}
		this.parseOptions(query.OPTIONS);

		// Parse TRANSFORMATIONS (if present)
		if ("TRANSFORMATIONS" in query) {
			this.hasTransformations = true;
			this.parseTransformations(query.TRANSFORMATIONS);
		}

		// Validate dataset consistency
		this.validateDatasetConsistency(query);
	}

	private parseOptions(options: any) {
		if (!options || typeof options !== "object") {
			throw new InsightError("OPTIONS must be an object");
		}

		if (!("COLUMNS" in options) || !Array.isArray(options.COLUMNS) || options.COLUMNS.length === 0) {
			throw new InsightError("OPTIONS must contain a non-empty COLUMNS array");
		}
		this.columns = options.COLUMNS;

		// Parse ORDER (optional)
		if ("ORDER" in options) {
			this.order = options.ORDER;
			this.validateOrder();
		}
	}

	private parseTransformations(transformations: any) {
		if (!transformations || typeof transformations !== "object") {
			throw new InsightError("TRANSFORMATIONS must be an object");
		}

		// Parse GROUP
		if (!("GROUP" in transformations)) {
			throw new InsightError("TRANSFORMATIONS must have GROUP");
		}
		if (!Array.isArray(transformations.GROUP)) {
			throw new InsightError("GROUP must be an array");
		}
		this.groupKeys = transformations.GROUP;

		// Parse APPLY
		if (!("APPLY" in transformations)) {
			throw new InsightError("TRANSFORMATIONS must have APPLY");
		}
		if (!Array.isArray(transformations.APPLY)) {
			throw new InsightError("APPLY must be an array");
		}
		this.parseApplyRules(transformations.APPLY);

		// Validate COLUMNS with GROUP/APPLY
		this.validateColumnsWithTransformations();
	}

	private parseApplyRules(applyArray: any[]) {
		const applyKeys = new Set<string>();

		for (const rule of applyArray) {
			if (typeof rule !== "object" || rule === null) {
				throw new InsightError("APPLY RULE must be an object");
			}

			const keys = Object.keys(rule);
			if (keys.length !== 1) {
				throw new InsightError("APPLY RULE must have exactly one key");
			}

			const applyKey = keys[0];
			if (applyKey.includes("_")) {
				throw new InsightError("apply key cannot contain underscore");
			}

			if (applyKeys.has(applyKey)) {
				throw new InsightError("Duplicate apply key: " + applyKey);
			}
			applyKeys.add(applyKey);

			const applyBody = rule[applyKey];
			if (typeof applyBody !== "object" || applyBody === null) {
				throw new InsightError("APPLY RULE body must be an object");
			}

			const tokenKeys = Object.keys(applyBody);
			if (tokenKeys.length !== 1) {
				throw new InsightError("APPLY RULE body must have exactly one token");
			}

			const applyToken = tokenKeys[0];
			const validTokens = ["MAX", "MIN", "AVG", "COUNT", "SUM"];
			if (!validTokens.includes(applyToken)) {
				throw new InsightError(`Invalid APPLY TOKEN: ${applyToken}`);
			}

			const key = applyBody[applyToken];
			if (typeof key !== "string") {
				throw new InsightError("APPLY TOKEN key must be a string");
			}

			// Validate numeric tokens
			if (["MAX", "MIN", "AVG", "SUM"].includes(applyToken)) {
				const [, field] = key.split("_");
				const numericFields = ["avg", "pass", "fail", "audit", "year", "lat", "lon", "seats"];
				if (!numericFields.includes(field)) {
					throw new InsightError(`${applyToken} must be applied to numeric field`);
				}
			}

			this.applyRules.push({ applyKey, applyToken, key });
		}
	}

	private validateColumnsWithTransformations() {
		const applyKeys = new Set(this.applyRules.map((r) => r.applyKey));
		const groupKeySet = new Set(this.groupKeys);

		for (const col of this.columns) {
			if (!col.includes("_")) {
				// Must APPLY key
				if (!applyKeys.has(col)) {
					throw new InsightError(`Column ${col} is not in GROUP or APPLY`);
				}
			} else {
				// Must be a GROUP key
				if (!groupKeySet.has(col)) {
					throw new InsightError(`Column ${col} is not in GROUP`);
				}
			}
		}
	}

	private validateOrder() {
		if (typeof this.order === "string") {
			if (!this.columns.includes(this.order)) {
				throw new InsightError("ORDER must reference a column in COLUMNS");
			}
		} else if (typeof this.order === "object" && "dir" in this.order && "keys" in this.order) {
			const { dir, keys } = this.order;
			if (dir !== "UP" && dir !== "DOWN") {
				throw new InsightError("ORDER dir must be UP or DOWN");
			}
			if (!Array.isArray(keys) || keys.length === 0) {
				throw new InsightError("ORDER.keys must be a non-empty array");
			}
			for (const key of keys) {
				if (!this.columns.includes(key)) {
					throw new InsightError("ORDER keys must all reference columns in COLUMNS");
				}
			}
		} else {
			throw new InsightError("Invalid ORDER format");
		}
	}

	private validateDatasetConsistency(query: any) {
		const datasetIds = new Set<string>();
		const collectDatasetIds = (obj: any) => {
			if (!obj || typeof obj !== "object") return;
			for (const [k, v] of Object.entries(obj)) {
				if (k.includes("_")) {
					datasetIds.add(k.split("_")[0]);
				}
				if (typeof v === "string" && v.includes("_")) {
					datasetIds.add(v.split("_")[0]);
				}
				if (typeof v === "object") {
					collectDatasetIds(v);
				}
			}
		};
		collectDatasetIds(query);

		if (datasetIds.size > 1) {
			throw new InsightError("Query cannot reference multiple datasets");
		}
	}

	private buildWhere(where: any): QueryNode | null {
		if (!where || Object.keys(where).length === 0) return null;

		if (where.AND) {
			if (!Array.isArray(where.AND)) throw new InsightError("AND must be an array");
			return new AndNode(where.AND.map((c: any) => this.buildWhere(c)!));
		}
		if (where.OR) {
			if (!Array.isArray(where.OR)) throw new InsightError("OR must be an array");
			return new OrNode(where.OR.map((c: any) => this.buildWhere(c)!));
		}
		if (where.NOT) {
			if (typeof where.NOT !== "object") {
				throw new InsightError("NOT must contain one valid condition");
			}
			return new NotNode(this.buildWhere(where.NOT)!);
		}
		if (where.GT) {
			const keys = Object.keys(where.GT);
			if (keys.length !== 1) throw new InsightError("GT must have exactly one key");
			const key = keys[0];
			const value = where.GT[key];
			if (typeof value !== "number") throw new InsightError("GT value must be a number");
			return new NumericComparatorNode(key, value, (a, b) => a > b);
		}
		if (where.LT) {
			const keys = Object.keys(where.LT);
			if (keys.length !== 1) throw new InsightError("LT must have exactly one key");
			const key = keys[0];
			const value = where.LT[key];
			if (typeof value !== "number") throw new InsightError("LT value must be a number");
			return new NumericComparatorNode(key, value, (a, b) => a < b);
		}
		if (where.EQ) {
			const keys = Object.keys(where.EQ);
			if (keys.length !== 1) throw new InsightError("EQ must have exactly one key");
			const key = keys[0];
			const value = where.EQ[key];
			if (typeof value !== "number") throw new InsightError("EQ value must be a number");
			return new NumericComparatorNode(key, value, (a, b) => a === b);
		}
		if (where.IS) {
			const keys = Object.keys(where.IS);
			if (keys.length !== 1) throw new InsightError("IS must have exactly one key");
			const key = keys[0];
			const value = where.IS[key];
			if (typeof value !== "string") throw new InsightError("IS value must be a string");
			return new StringComparatorNode(key, value);
		}
		throw new InsightError("Invalid WHERE clause");
	}
}
