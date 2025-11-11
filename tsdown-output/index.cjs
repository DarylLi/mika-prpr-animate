//#region rolldown:runtime
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __copyProps = (to, from, except, desc) => {
	if (from && typeof from === "object" || typeof from === "function") for (var keys = __getOwnPropNames(from), i = 0, n = keys.length, key; i < n; i++) {
		key = keys[i];
		if (!__hasOwnProp.call(to, key) && key !== except) __defProp(to, key, {
			get: ((k) => from[k]).bind(null, key),
			enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable
		});
	}
	return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", {
	value: mod,
	enumerable: true
}) : target, mod));

//#endregion
let https = require("https");
https = __toESM(https);
let cheerio = require("cheerio");
cheerio = __toESM(cheerio);
let fs = require("fs");
fs = __toESM(fs);
let url = require("url");
let path = require("path");

//#region src/crawler.ts
const __dirname$1 = (0, path.dirname)((0, url.fileURLToPath)(require("url").pathToFileURL(__filename).href));
const TARGET_URL = "https://www.ntdm8.com";
const DAYS_OF_WEEK = [
	"周一",
	"周二",
	"周三",
	"周四",
	"周五",
	"周六",
	"周日"
];
const IMAGE_CACHE_FILE = (0, path.join)(__dirname$1, "..", "images.json");
/**
* 获取网页内容
*/
function fetchPage(url$1) {
	return new Promise((resolve, reject) => {
		https.default.get(url$1, (res) => {
			let html = "";
			res.on("data", (chunk) => {
				html += chunk;
			});
			res.on("end", () => {
				resolve(html);
			});
			res.on("error", (err) => {
				reject(err);
			});
		}).on("error", (err) => {
			reject(err);
		});
	});
}
/**
* 从详情页获取图片URL
*/
function getImageFromDetailPage(url$1) {
	return new Promise((resolve) => {
		let img = "";
		let html = "";
		https.default.get(url$1, (res) => {
			res.on("data", (chunk) => {
				html += chunk;
				img = cheerio.load(html)("img.poster").attr("src") || "";
				if (img) resolve(img);
			});
			res.on("end", () => {
				img = cheerio.load(html)("img.poster").attr("src") || "";
				resolve(img || "");
			});
			res.on("error", () => {
				resolve("");
			});
		}).on("error", () => {
			resolve("");
		});
		setTimeout(() => {
			resolve("");
		}, 3e4);
	});
}
/**
* 加载图片缓存
*/
function loadImageCache() {
	try {
		if (fs.default.existsSync(IMAGE_CACHE_FILE)) {
			const content = fs.default.readFileSync(IMAGE_CACHE_FILE, "utf-8");
			return JSON.parse(content);
		}
	} catch (error) {
		console.warn("加载图片缓存失败:", error);
	}
	return {};
}
/**
* 保存图片缓存
*/
function saveImageCache(cache) {
	try {
		fs.default.writeFileSync(IMAGE_CACHE_FILE, JSON.stringify(cache, null, 2));
	} catch (error) {
		console.warn("保存图片缓存失败:", error);
	}
}
/**
* 解析每周放送列表数据
*/
async function parseWeeklySchedule(html, imageCache) {
	const $ = cheerio.load(html);
	const schedule = {};
	DAYS_OF_WEEK.forEach((day) => {
		schedule[day] = [];
	});
	schedule["全部"] = [];
	const weekTabs = $(".new_anime_btn.highlighttag");
	const weekLength = weekTabs.length;
	console.log(`找到 ${weekLength} 个周几标签`);
	weekTabs.each((i) => {
		const day = DAYS_OF_WEEK[i] || `周${i + 1}`;
		const animateList = [];
		const $mod = $(".mod").eq(i);
		if ($mod.length > 0) $mod.find(".one_new_anime").each(function() {
			const $item = $(this);
			const $links = $item.find("a");
			if ($links.length >= 2) {
				const title = $links.eq(0).text().trim();
				const episodes = $links.eq(1).text().trim();
				const href = $links.eq(1).attr("href") || "";
				const detailUrl = href ? `${TARGET_URL}${href}` : "";
				let status = "更新中";
				if (episodes.includes("更新至")) status = episodes;
				else if (episodes.includes("完结")) status = "完结";
				else status = episodes || "更新中";
				const isNew = $item.text().includes("New!") || $item.html()?.includes("New!") || false;
				if (title && title.length > 0) animateList.push({
					title,
					status,
					isNew,
					imageUrl: null,
					detailUrl: detailUrl || null,
					rawText: $item.text().trim()
				});
			}
		});
		schedule[day] = animateList;
		console.log(`${day}: 找到 ${animateList.length} 条番剧`);
	});
	DAYS_OF_WEEK.forEach((day) => {
		schedule["全部"].push(...schedule[day]);
	});
	console.log(`\n开始获取图片URL...`);
	const allAnime = schedule["全部"];
	let updatedCache = false;
	for (let index = 0; index < allAnime.length; index++) {
		const item = allAnime[index];
		if (!item.detailUrl) continue;
		if (imageCache[item.detailUrl]) {
			item.imageUrl = imageCache[item.detailUrl];
			continue;
		}
		try {
			process.stdout.write(`\r进度: ${index + 1}/${allAnime.length} (${((index + 1) / allAnime.length * 100).toFixed(1)}%)`);
			const imgUrl = await getImageFromDetailPage(item.detailUrl);
			if (imgUrl) {
				let finalImgUrl = imgUrl;
				if (!imgUrl.startsWith("http")) if (imgUrl.startsWith("//")) finalImgUrl = "https:" + imgUrl;
				else if (imgUrl.startsWith("/")) finalImgUrl = `${TARGET_URL}${imgUrl}`;
				else finalImgUrl = `${TARGET_URL}/${imgUrl}`;
				item.imageUrl = finalImgUrl;
				imageCache[item.detailUrl] = finalImgUrl;
				updatedCache = true;
			} else item.imageUrl = null;
			if (index < allAnime.length - 1) await new Promise((resolve) => setTimeout(resolve, 200));
		} catch (error) {
			console.warn(`\n获取图片失败 (${item.detailUrl}):`, error);
			item.imageUrl = null;
		}
	}
	if (updatedCache) {
		saveImageCache(imageCache);
		console.log("\n图片缓存已更新");
	}
	DAYS_OF_WEEK.forEach((day) => {
		schedule[day].forEach((item) => {
			const match = allAnime.find((a) => a.title === item.title && a.detailUrl === item.detailUrl);
			if (match && match.imageUrl) item.imageUrl = match.imageUrl;
		});
	});
	return schedule;
}
/**
* 保存数据为JSON文件
*/
function saveToJson(data, filename = "weekly_schedule.json") {
	const filePath = (0, path.join)(__dirname$1, "..", filename);
	const jsonData = JSON.stringify(data, null, 2);
	fs.default.writeFileSync(filePath, jsonData, "utf-8");
	console.log(`\n数据已保存到: ${filePath}`);
}
/**
* 主函数
*/
async function main() {
	console.log("=".repeat(60));
	console.log("开始爬取NT动漫网站每周放送列表");
	console.log(`目标URL: ${TARGET_URL}`);
	console.log("=".repeat(60));
	try {
		const imageCache = loadImageCache();
		console.log(`已加载 ${Object.keys(imageCache).length} 条图片缓存`);
		console.log("\n正在获取网页内容...");
		const html = await fetchPage(TARGET_URL);
		console.log("✓ 网页内容获取成功");
		const schedule = await parseWeeklySchedule(html, imageCache);
		const totalCount = schedule["全部"].length;
		console.log("\n" + "=".repeat(60));
		console.log("数据摘要");
		console.log("=".repeat(60));
		console.log(`总计: ${totalCount} 条番剧`);
		DAYS_OF_WEEK.forEach((day) => {
			const count = schedule[day].length;
			const bar = "█".repeat(Math.floor(count / 2));
			console.log(`${day}: ${count.toString().padStart(3)} 条 ${bar}`);
		});
		if (totalCount === 0) {
			console.warn("\n⚠ 警告: 未找到任何数据");
			return;
		}
		saveToJson({
			source: TARGET_URL,
			crawlTime: (/* @__PURE__ */ new Date()).toISOString(),
			schedule,
			summary: {
				total: totalCount,
				byDay: Object.keys(schedule).reduce((acc, key) => {
					acc[key] = schedule[key].length;
					return acc;
				}, {})
			}
		}, "weekly_schedule.json");
		if (schedule["全部"].length > 0) {
			console.log("\n" + "=".repeat(60));
			console.log("示例数据（前5条）");
			console.log("=".repeat(60));
			schedule["全部"].slice(0, 5).forEach((item, index) => {
				console.log(`${index + 1}. ${item.title}`);
				console.log(`   状态: ${item.status}${item.isNew ? " [New!]" : ""}`);
				if (item.detailUrl) console.log(`   链接: ${item.detailUrl}`);
				if (item.imageUrl) console.log(`   图片: ${item.imageUrl}`);
			});
		}
		console.log("\n" + "=".repeat(60));
		console.log("✓ 爬取完成！");
		console.log("=".repeat(60));
	} catch (error) {
		const errorMessage = error instanceof Error ? error.message : String(error);
		console.error("\n✗ 错误:", errorMessage);
		process.exit(1);
	}
}

//#endregion
//#region src/index.ts
main();

//#endregion