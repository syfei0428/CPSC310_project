export class Room {
	public fullname: string;
	public shortname: string;
	public number: string;
	public name: string;
	public address: string;
	public lat: number;
	public lon: number;
	public seats: number;
	public type: string;
	public furniture: string;
	public href: string;

	constructor(
		fullname: string,
		shortname: string,
		number: string,
		address: string,
		lat: number,
		lon: number,
		seats: number,
		type: string,
		furniture: string,
		href: string
	) {
		this.fullname = fullname;
		this.shortname = shortname;
		this.number = number;
		this.name = `${shortname}_${number}`;
		this.address = address;
		this.lat = lat;
		this.lon = lon;
		this.seats = seats;
		this.type = type;
		this.furniture = furniture;
		this.href = href;
	}

	public isValid(): boolean {
		return (
			this.fullname !== undefined &&
			this.fullname !== "" &&
			this.shortname !== undefined &&
			this.shortname !== "" &&
			this.number !== undefined &&
			this.number !== "" &&
			this.name !== undefined &&
			this.name !== "" &&
			this.address !== undefined &&
			this.address !== "" &&
			// typeof this.lat === "number" &&
			!isNaN(this.lat) &&
			// typeof this.lon === "number" &&
			!isNaN(this.lon) &&
			// typeof this.seats === "number" &&
			!isNaN(this.seats) &&
			this.type !== undefined &&
			this.furniture !== undefined &&
			this.href !== undefined
		);
	}
}
