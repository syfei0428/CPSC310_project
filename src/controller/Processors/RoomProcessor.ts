import { InsightError, InsightDatasetKind } from "../IInsightFacade";
import { DatasetModel } from "./DatasetModel";
import { Room } from "./Room";
import JSZip from "jszip";
import { HTMLParser } from "./HTMLParser";
import { GeolocationService } from "./GeolocationService";

export class RoomProcessor {
	private geoService: GeolocationService;

	constructor(teamNumber: string = "142") {
		this.geoService = new GeolocationService(teamNumber);
	}

	public async processRoomDataset(id: string, content: string, kind: InsightDatasetKind): Promise<DatasetModel> {
		if (kind !== InsightDatasetKind.Rooms) {
			throw new InsightError(`Expected Rooms kind, got: ${kind}`); // ADD TEST
		}

		const zip = await this.parseZipContent(content);
		const rooms = await this.extractRooms(zip);

		if (rooms.length === 0) {
			throw new InsightError("No valid rooms found in dataset"); // ADD TEST
		}

		return new DatasetModel(id, kind, rooms);
	}

	private async parseZipContent(content: string): Promise<JSZip> {
		if (!content) {
			throw new InsightError("Content must be a non-empty base64 string"); // ADD TEST
		}

		try {
			const buffer = Buffer.from(content, "base64");
			return await JSZip.loadAsync(buffer);
		} catch (err) {
			throw new InsightError("Invalid zip content or base64 encoding"); // ADD TEST
		}
	}

	private async extractRooms(zip: JSZip): Promise<Room[]> {
		const indexFile = zip.file("index.htm");
		if (!indexFile) {
			throw new InsightError("Missing index.htm file in zip"); // ADD TEST
		}

		const indexHtml = await indexFile.async("string");
		const buildings = HTMLParser.parseBuildingsIndex(indexHtml);

		if (buildings.length === 0) {
			throw new InsightError("No valid buildings found in index.htm"); // ADD TEST
		}

		const rooms: Room[] = [];
		const buildingPromises = buildings.map((building) => this.processBuilding(zip, building, rooms));

		await Promise.all(buildingPromises);

		return rooms;
	}

	private async processBuilding(zip: JSZip, building: any, rooms: Room[]): Promise<void> {
		try {
			// Get geolocation for the building
			const { lat, lon } = await this.geoService.getGeolocation(building.address);

			// Extract building file path from href
			const filePath = building.href.startsWith("./") ? building.href.substring(2) : building.href;
			const buildingFile = zip.file(filePath);

			if (!buildingFile) {
				return; // Skip buildings without valid files
			}

			const buildingHtml = await buildingFile.async("string");
			const roomInfos = HTMLParser.parseRooms(buildingHtml);

			for (const roomInfo of roomInfos) {
				const room = new Room(
					building.fullname,
					building.shortname,
					roomInfo.number,
					building.address,
					lat,
					lon,
					roomInfo.seats,
					roomInfo.type,
					roomInfo.furniture,
					roomInfo.href
				);

				if (room.isValid()) {
					rooms.push(room);
				}
			}
		} catch (err) {
			// Skip buildings that fail geolocation or processing
		}
	}
}
