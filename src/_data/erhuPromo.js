import { readFileSync } from "node:fs";
const { url, bytes } = JSON.parse(readFileSync(new URL("../../media/erhu-promo.json", import.meta.url), "utf8"));
export default { url, sizeMB: Math.round(bytes / 1000000) };
