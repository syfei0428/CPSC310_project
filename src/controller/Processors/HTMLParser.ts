import * as parse5 from "parse5";

interface BuildingInfo {
	fullname: string;
	shortname: string;
	address: string;
	href: string;
}

interface RoomInfo {
	number: string;
	seats: number;
	type: string;
	furniture: string;
	href: string;
}

export class HTMLParser {
	// Find all text content within a node
	private static getTextContent(node: any): string {
		if (node.nodeName === "#text") {
			return node.value.trim();
		}

		if (node.childNodes) {
			return node.childNodes
				.map((child: any) => this.getTextContent(child))
				.join("")
				.trim();
		}

		return "";
	}

	// Find nodes by class name
	private static findNodesByClass(node: any, className: string, results: any[] = []): any[] {
		if (node.attrs) {
			const classAttr = node.attrs.find((attr: any) => attr.name === "class");
			if (classAttr && classAttr.value.split(" ").includes(className)) {
				results.push(node);
			}
		}

		if (node.childNodes) {
			for (const child of node.childNodes) {
				this.findNodesByClass(child, className, results);
			}
		}

		return results;
	}

	// Find nodes by tag name
	private static findNodesByTag(node: any, tagName: string, results: any[] = []): any[] {
		if (node.nodeName === tagName) {
			results.push(node);
		}

		if (node.childNodes) {
			for (const child of node.childNodes) {
				this.findNodesByTag(child, tagName, results);
			}
		}

		return results;
	}

	// Find a single node by class name
	private static findNodeByClass(node: any, className: string): any | null {
		const results = this.findNodesByClass(node, className);
		return results.length > 0 ? results[0] : null;
	}

	// Get href attribute from a link node
	private static getHref(node: any): string | null {
		const links = this.findNodesByTag(node, "a");
		if (links.length > 0 && links[0].attrs) {
			const hrefAttr = links[0].attrs.find((attr: any) => attr.name === "href");
			return hrefAttr ? hrefAttr.value : null;
		}
		return null;
	}

	// Parse index.htm to extract building information
	public static parseBuildingsIndex(html: string): BuildingInfo[] {
		const document = parse5.parse(html) as unknown as Document;
		const buildings: BuildingInfo[] = [];

		// Find all table rows
		const rows = this.findNodesByTag(document, "tr");

		for (const row of rows) {
			try {
				// Look for cells with building data classes
				const titleCell = this.findNodeByClass(row, "views-field-title");
				const addressCell = this.findNodeByClass(row, "views-field-field-building-address");

				if (!titleCell || !addressCell) {
					continue;
				}

				const fullname = this.getTextContent(titleCell);
				const address = this.getTextContent(addressCell);
				const href = this.getHref(titleCell);

				if (!fullname || !address || !href) {
					continue;
				}

				// Extract shortname from href (e.g., "./campus/.../BUCH.htm" -> "BUCH")
				const match = href.match(/([^/]+)\.htm$/);
				const shortname = match ? match[1] : "";

				if (shortname) {
					buildings.push({ fullname, shortname, address, href });
				}
			} catch (err) {
				// Skip invalid rows
			}
		}

		return buildings;
	}

	// Parse building HTML file to extract room information
	public static parseRooms(html: string): RoomInfo[] {
		const document = parse5.parse(html) as unknown as Document;
		const rooms: RoomInfo[] = [];

		// Find all table rows
		const rows = this.findNodesByTag(document, "tr");

		for (const row of rows) {
			try {
				// Look for cells with room data classes
				const numberCell = this.findNodeByClass(row, "views-field-field-room-number");
				const capacityCell = this.findNodeByClass(row, "views-field-field-room-capacity");
				const furnitureCell = this.findNodeByClass(row, "views-field-field-room-furniture");
				const typeCell = this.findNodeByClass(row, "views-field-field-room-type");
				const hrefCell = this.findNodeByClass(row, "views-field-nothing");

				if (!numberCell || !capacityCell || !furnitureCell || !typeCell) {
					continue;
				}

				const number = this.getTextContent(numberCell);
				const seatsStr = this.getTextContent(capacityCell);
				const seats = parseInt(seatsStr, 10);
				const furniture = this.getTextContent(furnitureCell);
				const type = this.getTextContent(typeCell);
				const href = hrefCell ? this.getHref(hrefCell) : "";

				if (!number || isNaN(seats)) {
					continue;
				}

				rooms.push({
					number,
					seats,
					type: type || "",
					furniture: furniture || "",
					href: href || "",
				});
			} catch (err) {
				// Skip invalid rows
			}
		}

		return rooms;
	}
}
