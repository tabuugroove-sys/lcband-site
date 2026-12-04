import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { verifyProductionMediaEntry } from "./media-production-check.mjs";
import { stalePromoEntries } from "./sync-promo-catalogue.mjs";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const mediaDirectory = path.join(root, "src", "assets", "video", "mp4");
const manifestFile = path.join(root, "media", "manifest.json");
const publicOrigin = "https://luxuryband.ru";
const options = new Set(process.argv.slice(2));
const excludedVideos = JSON.parse(fs.readFileSync(path.join(root, "media", "lcband-promo-package.json"), "utf8")).excludedVideos || [];

function sha256(file) {
	const hash = crypto.createHash("sha256");
	hash.update(fs.readFileSync(file));
	return hash.digest("hex");
}

function localEntries() {
	if (!fs.existsSync(mediaDirectory)) {
		throw new Error(`Local media directory is missing: ${mediaDirectory}`);
	}
	return fs.readdirSync(mediaDirectory)
		.filter(name => name.endsWith(".mp4") && !excludedVideos.some(slug => name === `${slug}.mp4` || name.startsWith(`${slug}-`)))
		.sort()
		.map(name => {
			const file = path.join(mediaDirectory, name);
			return {
				path: `assets/video/mp4/${name}`,
				bytes: fs.statSync(file).size,
				sha256: sha256(file),
			};
		});
}

function readManifest() {
	return JSON.parse(fs.readFileSync(manifestFile, "utf8"));
}

function writeManifest() {
	const manifest = {
		version: 1,
		origin: publicOrigin,
		files: localEntries(),
	};
	fs.mkdirSync(path.dirname(manifestFile), { recursive: true });
	fs.writeFileSync(manifestFile, `${JSON.stringify(manifest, null, 2)}\n`);
	console.log(`Media manifest: ${manifest.files.length} file(s), ${manifestFile}`);
}

async function checkProduction() {
	const manifest = readManifest();
	const failures = [];
	let cursor = 0;
	const workers = Array.from({ length: 8 }, async () => {
		while (cursor < manifest.files.length) {
			const entry = manifest.files[cursor++];
			try {
				await verifyProductionMediaEntry(entry, manifest.origin);
			} catch (error) {
				failures.push(error.message);
			}
		}
	});
	await Promise.all(workers);
	if (failures.length) {
		throw new Error(`Production media check failed:\n${failures.join("\n")}`);
	}
	console.log(`Production media: ${manifest.files.length} file(s) verified on ${manifest.origin}.`);
	// /promo-package.php answers 503 for the whole archive when a listed file has
	// another size on the server, so a stale catalogue must not reach production.
	const catalogue = JSON.parse(fs.readFileSync(path.join(root, "media", "lcband-promo-package.json"), "utf8"));
	const stale = await stalePromoEntries(catalogue, manifest.origin);
	if (stale.length) {
		throw new Error(`Promo catalogue is stale for ${stale.length} file(s):\n${stale.map(item => item.reason).join("\n")}\nRun: node tools/sync-promo-catalogue.mjs --write`);
	}
	console.log(`Promo catalogue: listed files match ${manifest.origin}.`);
}

if (options.has("--write")) writeManifest();
if (options.has("--check-production")) await checkProduction();
if (!["--write", "--check-production"].some(option => options.has(option))) {
	console.error("Usage: node tools/media-manifest.mjs --write | --check-production");
	process.exit(2);
}
