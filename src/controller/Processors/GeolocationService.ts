import http from "http";

interface GeoResponse {
	lat?: number;
	lon?: number;
	error?: string;
}

export class GeolocationService {
	private static readonly BASE_URL = "http://cs310.students.cs.ubc.ca:11316/api/v1/project_team";
	private teamNumber: string;

	constructor(teamNumber: string) {
		this.teamNumber = teamNumber;
	}

	public async getGeolocation(address: string): Promise<{ lat: number; lon: number }> {
		const encodedAddress = encodeURIComponent(address);
		const url = `${GeolocationService.BASE_URL}${this.teamNumber}/${encodedAddress}`;

		return new Promise((resolve, reject) => {
			http
				.get(url, (res) => {
					let data = "";

					res.on("data", (chunk) => {
						data += chunk;
					});

					res.on("end", () => {
						try {
							const response: GeoResponse = JSON.parse(data);

							if (response.error) {
								reject(new Error(`Geolocation error: ${response.error}`));
							} else if (response.lat !== undefined && response.lon !== undefined) {
								resolve({ lat: response.lat, lon: response.lon });
							} else {
								reject(new Error("Invalid geolocation response"));
							}
						} catch (err) {
							reject(new Error("Failed to parse geolocation response"));
						}
					});
				})
				.on("error", (err) => {
					reject(new Error(`HTTP request failed: ${err.message}`));
				});
		});
	}
}
