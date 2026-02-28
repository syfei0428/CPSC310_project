export class Section {
	public id: string;
	public course: string;
	public title: string;
	public professor: string;
	public subject: string;
	public year: number;
	public avg: number;
	public pass: number;
	public fail: number;
	public audit: number;
	public uuid: string;

	constructor(json: any) {
		this.validateInput(json);

		this.subject = json.Subject;
		this.course = String(json.Course);
		this.id = String(json.id);
		this.avg = Number(json.Avg);
		this.professor = json.Professor;
		this.title = json.Title;
		this.pass = Number(json.Pass);
		this.fail = Number(json.Fail);
		this.audit = Number(json.Audit);
		this.year = this.parseYear(json);
		this.uuid = this.id;
	}

	private validateInput(json: any): void {
		const requiredFields = [
			"Subject",
			"Course",
			"id",
			"Avg",
			"Professor",
			"Title",
			"Pass",
			"Fail",
			"Audit",
			"Year",
			"Section",
		];

		for (const field of requiredFields) {
			if (!(field in json)) {
				throw new Error(`Missing required field: ${field}`);
			}
		}
	}

	private parseYear(json: any): number {
		if (json.Section === "overall") {
			return 1900;
		}
		return Number(json.Year);
	}
}
