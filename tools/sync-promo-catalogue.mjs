// Keeps media/lcband-promo-package.json in line with the files on production.
//
// /promo-package.php answers 503 for the whole archive when one listed file has a
// different size on the server than in the catalogue. Videos live only on the
// server, so after a listed video is re-encoded the catalogue has to be refreshed:
//
//   node tools/sync-promo-catalogue.mjs           list stale entries, exit 1 if any
//   node tools/sync-promo-catalogue.mjs --write   re-read stale files from production
//                                                 and rewrite sizes and checksums
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { verifyProductionMediaEntry } from "./media-production-check.mjs";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const defaultCatalogueFile = path.join(root, "media", "lcband-promo-package.json");
const manifestFile = path.join(root, "media", "manifest.json");

// Same stored ZIP64 length as src/lib/promo-zip.php, including UTF-8 filenames.
const archiveBytes = files => files.reduce((sum, file) => sum + file.bytes + 124 + 2 * Buffer.byteLength(file.name), 98);

function entriesByPath(catalogue) {
	const lists = [catalogue.files, ...Object.values(catalogue.variants || {}).map(variant => variant.files)];
	const byPath = new Map();
	for (const entry of lists.flat()) {
		if (!byPath.has(entry.path)) byPath.set(entry.path, []);
		byPath.get(entry.path).push(entry);
	}
	return byPath;
}

// Paths whose size on production differs from the catalogue (or that are missing there).
export async function stalePromoEntries(catalogue, origin, { verify = verifyProductionMediaEntry } = {}) {
	const queue = [...entriesByPath(catalogue)];
	const stale = [];
	const workers = Array.from({ length: 8 }, async () => {
		while (queue.length) {
			const [entryPath, entries] = queue.shift();
			try {
				if (entries.some(entry => entry.bytes !== entries[0].bytes)) throw new Error(`${entryPath}: catalogue lists two different sizes`);
				await verify(entries[0], origin);
			} catch (error) {
				stale.push({ path: entryPath, reason: error.message });
			}
		}
	});
	await Promise.all(workers);
	return stale.sort((a, b) => a.path.localeCompare(b.path));
}

async function readProductionFile(entryPath, origin) {
	const response = await fetch(`${origin}/${entryPath}`, { redirect: "follow" });
	if (!response.ok) throw new Error(`${response.status} ${entryPath}`);
	const hash = crypto.createHash("sha256");
	let crc = 0;
	let bytes = 0;
	for await (const chunk of response.body) {
		hash.update(chunk);
		crc = zlib.crc32(chunk, crc);
		bytes += chunk.length;
	}
	return { bytes, sha256: hash.digest("hex"), crc32: crc.toString(16).padStart(8, "0") };
}

async function main() {
	const args = process.argv.slice(2);
	const write = args.includes("--write");
	const catalogueFile = args.find(arg => !arg.startsWith("--")) || defaultCatalogueFile;
	const catalogue = JSON.parse(fs.readFileSync(catalogueFile, "utf8"));
	const manifest = JSON.parse(fs.readFileSync(manifestFile, "utf8"));
	const manifestByPath = new Map(manifest.files.map(entry => [entry.path, entry]));

	const stale = await stalePromoEntries(catalogue, manifest.origin);
	if (!stale.length) {
		console.log(`Promo catalogue: ${entriesByPath(catalogue).size} file(s) match ${manifest.origin}.`);
		return;
	}
	if (!write) {
		console.error(`Promo catalogue is stale for ${stale.length} file(s):\n${stale.map(item => item.reason).join("\n")}\nRun: node tools/sync-promo-catalogue.mjs --write`);
		process.exit(1);
	}

	const byPath = entriesByPath(catalogue);
	for (const { path: entryPath } of stale) {
		const fresh = await readProductionFile(entryPath, manifest.origin);
		const listed = manifestByPath.get(entryPath);
		if (listed && (listed.bytes !== fresh.bytes || listed.sha256 !== fresh.sha256)) {
			throw new Error(`${entryPath}: production differs from media/manifest.json. Fix the manifest first (npm run media:manifest).`);
		}
		for (const entry of byPath.get(entryPath)) Object.assign(entry, fresh);
		console.log(`${entryPath}: ${fresh.bytes} bytes, crc32 ${fresh.crc32}`);
	}
	catalogue.bytes = archiveBytes(catalogue.files);
	for (const variant of Object.values(catalogue.variants || {})) variant.bytes = archiveBytes(variant.files);
	catalogue.version = `${new Date().toISOString().slice(0, 10).replaceAll("-", "")}-production-sync`;
	fs.writeFileSync(catalogueFile, `${JSON.stringify(catalogue, null, 2)}\n`);
	console.log(`Promo catalogue: ${stale.length} file(s) refreshed, 4K archive is ${catalogue.bytes} bytes.`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === new URL(import.meta.url).pathname) await main();
