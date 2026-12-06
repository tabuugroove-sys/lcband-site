import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const SITE_DIR = path.join(ROOT, "_site");
const OUT_DIR = path.join(ROOT, "output");
const SITE_URL = "https://luxuryband.ru";
const MEDIA_MANIFEST = JSON.parse(fs.readFileSync(path.join(ROOT, "media", "manifest.json"), "utf8"));
const PUBLISHED_MEDIA = new Set(MEDIA_MANIFEST.files.map(file => file.path));
// /s/<key> is an Apache route to the video card player (see src/.htaccess and
// tools/check-pages.mjs), not a directory Eleventy builds. A key is valid when
// the built card catalogue knows it.
const SHARE_LINK = /^\/s\/([a-z0-9]{1,7})\/?$/;
const SHARE_CARDS_FILE = path.join(SITE_DIR, "embed", "cards.json");
const SHARE_CARDS = fs.existsSync(SHARE_CARDS_FILE) ? JSON.parse(fs.readFileSync(SHARE_CARDS_FILE, "utf8")) : {};
// Photos, archives and PDFs may be uploaded to the host outside git, so their
// absence from _site is not a broken link; it just cannot be verified offline.
const HOSTED_MEDIA = /\.(mp4|webm|mov|zip|jpe?g|png|webp|avif|pdf)$/i;
const ENTITY = /&(#x[\da-f]+|#\d+|amp|quot|apos|lt|gt|nbsp);/gi;
// Google shows a clip in video results with name, thumbnailUrl and uploadDate.
// Yandex video search also needs url, description, duration, isFamilyFriendly
// and a thumbnail object: https://yandex.ru/support/video/ru/partners/schema-org.html
const VIDEO_FIELDS = ["name", "description", "thumbnailUrl", "uploadDate", "url", "duration", "isFamilyFriendly", "thumbnail"];

function walk(dir, predicate = () => true) {
	const out = [];
	if (!fs.existsSync(dir)) return out;
	for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
		const full = path.join(dir, entry.name);
		if (entry.isDirectory()) out.push(...walk(full, predicate));
		else if (predicate(full)) out.push(full);
	}
	return out;
}

// A value may contain the other quote character (content="the band's…"), and
// `src` must not match `data-src`, so match each quote style separately and
// require whitespace before the attribute name.
function attr(tag, name) {
	const match = tag.match(new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, "i"));
	return match ? match[1] ?? match[2] ?? "" : "";
}

function decodeEntities(text) {
	const named = { amp: "&", quot: '"', apos: "'", lt: "<", gt: ">", nbsp: " " };
	return text.replace(ENTITY, (all, code) => {
		if (!code.startsWith("#")) return named[code.toLowerCase()] ?? all;
		const number = code[1].toLowerCase() === "x" ? parseInt(code.slice(2), 16) : Number(code.slice(1));
		return number > 0 && number <= 0x10ffff ? String.fromCodePoint(number) : all;
	});
}

function metaContent(html, key, value) {
	for (const match of html.matchAll(/<meta\b[^>]*>/gi)) {
		if (attr(match[0], key).toLowerCase() === value) return attr(match[0], "content");
	}
	return "";
}

function linkHref(html, rel) {
	for (const match of html.matchAll(/<link\b[^>]*>/gi)) {
		if (attr(match[0], "rel").toLowerCase() === rel) return attr(match[0], "href");
	}
	return "";
}

function stripTags(html) {
	return html.replace(/<script[\s\S]*?<\/script>/gi, " ")
		.replace(/<style[\s\S]*?<\/style>/gi, " ")
		.replace(/<[^>]+>/g, " ")
		.replace(/\s+/g, " ")
		.trim();
}

function localPathFromUrl(url, pageFile) {
	if (!url || url.startsWith("#") || url.startsWith("mailto:") || url.startsWith("tel:")) return null;
	if (/^https?:\/\//.test(url)) {
		if (!url.startsWith(SITE_URL)) return null;
		url = url.slice(SITE_URL.length) || "/";
	}
	if (url.startsWith("//")) return null;
	const clean = url.split("#")[0].split("?")[0];
	if (!clean) return null;
	if (clean.startsWith("/")) {
		const joined = path.join(SITE_DIR, clean);
		if (clean.endsWith("/")) return path.join(joined, "index.html");
		return joined;
	}
	return path.resolve(path.dirname(pageFile), clean);
}

function existsUrlTarget(url, pageFile) {
	let publishedPath = url;
	if (/^https?:\/\//.test(publishedPath) && publishedPath.startsWith(SITE_URL)) {
		publishedPath = publishedPath.slice(SITE_URL.length);
	}
	publishedPath = publishedPath.split("#")[0].split("?")[0].replace(/^\/+/, "");
	if (PUBLISHED_MEDIA.has(publishedPath)) return true;
	const target = localPathFromUrl(url, pageFile);
	if (!target) return true;
	if (fs.existsSync(target)) return true;
	if (fs.existsSync(path.join(target, "index.html"))) return true;
	return false;
}

// Path of a same-site URL as the server would see it, or null for other hosts.
function sitePath(url, page) {
	try {
		const parsed = new URL(url, SITE_URL + page);
		return parsed.origin === SITE_URL ? parsed.pathname : null;
	} catch {
		return null;
	}
}

function linkIssue(href, pageFile, page) {
	if (existsUrlTarget(href, pageFile)) return null;
	const target = sitePath(href, page) || "";
	const share = SHARE_LINK.exec(target);
	if (share) {
		return Object.hasOwn(SHARE_CARDS, share[1]) ? null : { level: "error", issue: `unknown video short link: ${href}` };
	}
	if (HOSTED_MEDIA.test(target)) {
		return { level: "info", issue: `media link outside git and the media manifest, not verified here: ${href}` };
	}
	return { level: "error", issue: `broken internal link: ${href}` };
}

function parseJsonLd(html) {
	const blocks = [...html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)];
	const parsed = [];
	const errors = [];
	for (const block of blocks) {
		const raw = block[1].trim();
		try {
			parsed.push(JSON.parse(raw));
		} catch (err) {
			errors.push(err.message);
		}
	}
	return { count: blocks.length, parsed, errors };
}

function textQuality(text) {
	const lower = text.toLowerCase();
	const commercialTerms = [
		"кавер", "группа", "свадь", "корпоратив", "мероприят", "живая музыка",
		"москва", "программа", "вокал", "саксофон", "юбилей"
	];
	const hits = commercialTerms.filter(term => lower.includes(term));
	return { words: text ? text.split(/\s+/).length : 0, terms: hits };
}

const htmlFiles = walk(SITE_DIR, f => f.endsWith(".html"));
const issues = [];
const pages = [];
const indexable = [];

for (const file of htmlFiles) {
	const rel = "/" + path.relative(SITE_DIR, file).replace(/\\/g, "/").replace(/index\.html$/, "");
	// Search-engine verification files are service artifacts, not pages:
	// they legitimately have no h1/canonical/meta and must not be audited.
	if (/^\/(google[0-9a-f]+|yandex_[0-9a-f]+)\.html$/.test(rel)) continue;
	if (rel.startsWith("/assets/repertoire/")) continue;
	const html = fs.readFileSync(file, "utf8");
	// Redirect stubs only forward the visitor; nothing on them is meant to rank.
	if (/<meta[^>]+http-equiv=["']?refresh/i.test(html)) continue;
	const rawTitle = html.match(/<title>([\s\S]*?)<\/title>/i)?.[1]?.trim() || "";
	const rawDesc = metaContent(html, "name", "description");
	const title = decodeEntities(rawTitle);
	const desc = decodeEntities(rawDesc);
	const canonical = linkHref(html, "canonical");
	// A noindex page (player, internal draft) is kept out of search on purpose,
	// so title/description/h1/canonical/markup advice does not apply to it.
	const noindex = /\bnoindex\b/i.test(metaContent(html, "name", "robots"));
	const h1s = [...html.matchAll(/<h1[^>]*>([\s\S]*?)<\/h1>/gi)].map(m => stripTags(m[1]));
	const images = [...html.matchAll(/<img\b[^>]*>/gi)].map(m => ({
		src: attr(m[0], "src"),
		alt: attr(m[0], "alt"),
		hasAlt: /\salt\s*=/i.test(m[0]),
	}));
	const links = [...html.matchAll(/<a\b[^>]*>/gi)].map(m => attr(m[0], "href")).filter(Boolean);
	const videos = [...html.matchAll(/data-video=["']([^"']+)["']/gi)].map(m => m[1]);
	const jsonLd = parseJsonLd(html);
	const visibleText = stripTags(html);
	const quality = textQuality(visibleText);

	if (!noindex) {
		if (title.length < 25 || title.length > 75) issues.push({ level: "warn", page: rel, issue: `title length ${title.length}` });
		if (desc.length < 90 || desc.length > 170) issues.push({ level: "warn", page: rel, issue: `description length ${desc.length}` });
		if (h1s.length !== 1) issues.push({ level: "error", page: rel, issue: `h1 count ${h1s.length}` });
		if (!canonical.startsWith(SITE_URL)) issues.push({ level: "error", page: rel, issue: `bad canonical ${canonical}` });
		if (!jsonLd.count) issues.push({ level: "warn", page: rel, issue: "missing JSON-LD" });
		// An entity that survives one decoding was escaped twice by the templates
		// and reaches the search result as literal "&amp;" or "&#39;".
		const shown = [
			["title", title],
			["description", desc],
			["og:title", decodeEntities(metaContent(html, "property", "og:title"))],
			["og:description", decodeEntities(metaContent(html, "property", "og:description"))],
		];
		for (const [field, value] of shown) {
			const leftover = value.match(ENTITY);
			if (leftover) issues.push({ level: "error", page: rel, issue: `double-escaped ${field}: shows "${leftover[0]}" as text` });
		}
		// JSON-LD is read as plain text, so an HTML entity in it is shown as is.
		const nodes = [];
		const collect = node => {
			if (!node || typeof node !== "object") return;
			if (!Array.isArray(node)) nodes.push(node);
			Object.values(node).forEach(collect);
		};
		jsonLd.parsed.forEach(collect);
		const escaped = nodes.flatMap(node => Object.values(node)).find(value => typeof value === "string" && value.match(ENTITY));
		if (escaped) issues.push({ level: "error", page: rel, issue: `HTML entity inside JSON-LD: shows "${escaped.match(ENTITY)[0]}" as text` });
		const ids = new Set([...html.matchAll(/\sid\s*=\s*["']([^"']+)["']/gi)].map(match => match[1]));
		for (const video of nodes.filter(node => node["@type"] === "VideoObject" && node.contentUrl)) {
			const missing = VIDEO_FIELDS.filter(field => video[field] === undefined || video[field] === "");
			if (missing.length) issues.push({ level: "warn", page: rel, issue: `video markup without ${missing.join(", ")}: ${video.name || video.contentUrl}` });
			// A clip's own address on this page (#video-…) must lead to the clip.
			const here = `${SITE_URL}${rel}#`;
			const anchor = typeof video.url === "string" && video.url.startsWith(here) ? video.url.slice(here.length) : "";
			if (anchor && !ids.has(anchor)) issues.push({ level: "warn", page: rel, issue: `video url points at #${anchor}, which is not on the page` });
		}
		if (canonical === SITE_URL + rel) indexable.push({ page: rel, title, description: desc });
	}
	for (const err of jsonLd.errors) issues.push({ level: "error", page: rel, issue: `invalid JSON-LD: ${err}` });
	for (const img of images) {
		// alt="" is valid HTML for decorative/tracking images (e.g. the Metrika
		// pixel); only a MISSING attribute or a short non-empty value is a defect.
		if (!img.hasAlt) issues.push({ level: "warn", page: rel, issue: `missing img alt: ${img.src}` });
		else if (!noindex && img.alt && img.alt.length < 8) issues.push({ level: "warn", page: rel, issue: `weak img alt: ${img.src}` });
		if (!existsUrlTarget(img.src, file)) issues.push({ level: "error", page: rel, issue: `missing image: ${img.src}` });
	}
	for (const href of new Set(links)) {
		const problem = linkIssue(href, file, rel);
		if (problem) issues.push({ level: problem.level, page: rel, issue: problem.issue });
	}
	for (const slug of new Set(videos)) {
		// 720 is the baseline every player slug must have; higher qualities are
		// optional — the player degrades gracefully and hides unavailable ones,
		// so a missing 1080 is a note for the media backlog, not a search issue.
		for (const q of ["720", "1080"]) {
			const mp4 = `assets/video/mp4/${slug}-${q}.mp4`;
			if (!PUBLISHED_MEDIA.has(mp4)) {
				issues.push({
					level: q === "720" ? "error" : "info",
					page: rel,
					issue: `missing production video in media manifest: /${mp4}`,
				});
			}
		}
	}
	pages.push({ page: rel, title, descriptionLength: desc.length, noindex, h1: h1s[0] || "", jsonLd: jsonLd.count, images: images.length, videos: [...new Set(videos)].length, words: quality.words, seoTerms: quality.terms });
}

// Yandex Webmaster and Google both report pages that share a title or a
// description; search engines then pick the snippet text themselves.
for (const field of ["title", "description"]) {
	const groups = new Map();
	for (const entry of indexable) {
		if (!entry[field]) continue;
		groups.set(entry[field], [...(groups.get(entry[field]) || []), entry.page]);
	}
	for (const group of groups.values()) {
		if (group.length < 2) continue;
		for (const page of group) {
			issues.push({ level: "warn", page, issue: `duplicate ${field}, also on ${group.filter(other => other !== page).join(", ")}` });
		}
	}
}

for (const sitemap of ["sitemap.xml", "image-sitemap.xml", "video-sitemap.xml", "robots.txt"]) {
	if (!fs.existsSync(path.join(SITE_DIR, sitemap))) issues.push({ level: "error", page: "/", issue: `missing ${sitemap}` });
}

fs.mkdirSync(OUT_DIR, { recursive: true });
const summary = {
	generatedAt: new Date().toISOString(),
	pagesChecked: pages.length,
	errors: issues.filter(i => i.level === "error").length,
	warnings: issues.filter(i => i.level === "warn").length,
	notes: issues.filter(i => i.level === "info").length,
	pages,
	issues
};
fs.writeFileSync(path.join(OUT_DIR, "seo-report.json"), JSON.stringify(summary, null, 2));

const md = [
	"# SEO Audit",
	"",
	`Generated: ${summary.generatedAt}`,
	`Pages checked: ${summary.pagesChecked}`,
	`Errors: ${summary.errors}`,
	`Warnings: ${summary.warnings}`,
	`Notes: ${summary.notes}`,
	"",
	"## Issues",
	"",
	...(issues.length ? issues.map(i => `- ${i.level.toUpperCase()} ${i.page}: ${i.issue}`) : ["No issues found."]),
	"",
	"## Pages",
	"",
	...pages.map(p => `- ${p.page}: ${p.words} words, ${p.images} images, ${p.videos} videos, JSON-LD ${p.jsonLd}, terms: ${p.seoTerms.join(", ") || "none"}${p.noindex ? ", noindex" : ""}`)
];
fs.writeFileSync(path.join(OUT_DIR, "seo-report.md"), md.join("\n") + "\n");

console.log(`SEO audit: ${summary.errors} error(s), ${summary.warnings} warning(s), ${summary.notes} note(s).`);
console.log(`Report: ${path.join(OUT_DIR, "seo-report.md")}`);
if (summary.errors) process.exit(1);
