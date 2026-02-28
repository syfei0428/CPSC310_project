import { InsightDataset, InsightDatasetKind } from "../IInsightFacade";
import { Section } from "./Section";
import { Room } from "./Room";

export class DatasetModel implements InsightDataset {
	public id: string;
	public kind: InsightDatasetKind;
	public numRows: number;
	public sections?: Section[];
	public rooms?: Room[];

	constructor(id: string, kind: InsightDatasetKind, data: Section[] | Room[]) {
		this.id = id;
		this.kind = kind;
		this.numRows = data.length;

		if (kind === InsightDatasetKind.Sections) {
			this.sections = data as Section[];
		} else if (kind === InsightDatasetKind.Rooms) {
			this.rooms = data as Room[];
		}
	}

	public getData(): Section[] | Room[] {
		if (this.kind === InsightDatasetKind.Sections && this.sections) {
			return this.sections;
		} else if (this.kind === InsightDatasetKind.Rooms && this.rooms) {
			return this.rooms;
		}
		return [];
	}
}
