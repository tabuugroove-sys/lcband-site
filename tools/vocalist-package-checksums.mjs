#!/usr/bin/env node
// Vocalist archives (tools/lib/vocalist-packages.mjs) need size, SHA-256 and CRC-32
// of every file. Files outside the master promo catalogue get them here: each one is
// streamed from production, checked against media/manifest.json, and recorded in
// media/vocalist-package-checksums.json. Nothing is written to disk but that file.
import fs from 'node:fs';
import zlib from 'node:zlib';
import { createHash } from 'node:crypto';
import { plan, CHECKSUM_FILE } from './lib/vocalist-packages.mjs';

const SITE = 'https://luxuryband.ru/';
const target = new URL(`../${CHECKSUM_FILE}`, import.meta.url);
const existing = fs.existsSync(target) ? JSON.parse(fs.readFileSync(target, 'utf8')).files : [];
const { packages, hosted } = plan();
const wanted = new Set();
for (const item of packages) {
	for (const video of item.videos) for (const file of Object.values(video.files)) if (!file.entry && file.hosted) wanted.add(file.path);
	for (const photo of item.photos) if (!photo.entry) wanted.add(photo.path);
}
const files = existing.filter(file => hosted.get(file.path)?.sha256 === file.sha256);
// Read in 8 MB ranges: the host closes long single transfers, and a failed range
// is simply requested again without restarting the file.
const STEP = 8 * 1024 * 1024;
async function range(path, start) {
	for (let attempt = 1; ; attempt++) {
		try {
			const response = await fetch(SITE + path, { headers: { Range: `bytes=${start}-${start + STEP - 1}` } });
			if (response.status !== 206) throw new Error(`HTTP ${response.status}`);
			const total = Number(response.headers.get('content-range')?.split('/')[1]);
			if (!Number.isSafeInteger(total)) throw new Error('no Content-Range total');
			return { total, chunk: Buffer.from(await response.arrayBuffer()) };
		} catch (error) {
			if (attempt >= 8) throw new Error(`${path} @${start}: ${error.message}`);
			await new Promise(resolve => setTimeout(resolve, 1500 * attempt));
		}
	}
}
async function measure(path) {
	const hash = createHash('sha256');
	let crc = 0;
	let bytes = 0;
	let total = Infinity;
	while (bytes < total) {
		const part = await range(path, bytes);
		total = part.total;
		if (!part.chunk.length) throw new Error(`${path}: empty range at ${bytes}`);
		hash.update(part.chunk);
		crc = zlib.crc32(part.chunk, crc);
		bytes += part.chunk.length;
	}
	return { path, bytes, sha256: hash.digest('hex'), crc32: crc.toString(16).padStart(8, '0') };
}
const save = () => {
	files.sort((a, b) => a.path.localeCompare(b.path));
	fs.writeFileSync(target, JSON.stringify({ _comment: 'Checksums of vocalist-page files that media/lcband-promo-package.json does not list. Written by tools/vocalist-package-checksums.mjs from the production files.', files }, null, 1) + '\n');
};
for (const path of [...wanted].sort()) {
	const entry = await measure(path);
	const listed = hosted.get(path);
	if (listed && (listed.bytes !== entry.bytes || listed.sha256 !== entry.sha256)) throw new Error(`${path}: production file differs from media/manifest.json`);
	files.push(entry);
	save();
	console.log(`${path}  ${entry.bytes} bytes  crc32 ${entry.crc32}`);
}
save();
console.log(`${files.length} file(s) recorded in ${CHECKSUM_FILE}`);
