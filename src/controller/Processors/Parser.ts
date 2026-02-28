import JSZip from "jszip";
// import { InsightError, InsightDatasetKind } from "../IInsightFacade";
// import { DatasetModel } from "./DatasetModel";
import { Room } from "./Room";
import { Section } from "./Section";

export abstract class Parser {
	// public async parseContent(id: string, content: string, kind: InsightDatasetKind): Promise<DatasetModel> {
	// 	const zip = await this.validateZip(content);
	// 	const data = await this.getDataFromZip(zip);
	//
	// 	const dataset = new DatasetModel(id, kind, data);
	// 	dataset.data = data;
	//
	// 	return dataset;
	// }

	// protected async validateZip(content: string): Promise<JSZip> {
	// 	try {
	// 		return await JSZip.loadAsync(content, { base64: true });
	// 	} catch {
	// 		throw new InsightError("Invalid ZIP");
	// 	}
	// }

	public abstract getDataFromZip(zip: JSZip): Promise<Section[] | Room[]>;
}
