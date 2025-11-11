import https from 'https';
import * as cheerio from 'cheerio';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { AnimeItem, WeeklySchedule, OutputData } from './types';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// 目标网站URL
const TARGET_URL = 'https://www.ntdm8.com';

// 周几的映射
const DAYS_OF_WEEK: readonly string[] = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'] as const;

// 图片缓存文件路径
const IMAGE_CACHE_FILE = join(__dirname, '..', 'images.json');

/**
 * 获取网页内容
 */
function fetchPage(url: string): Promise<string> {
  return new Promise((resolve, reject) => {
    https.get(url, (res) => {
      let html = '';
      res.on('data', (chunk) => {
        html += chunk;
      });
      res.on('end', () => {
        resolve(html);
      });
      res.on('error', (err) => {
        reject(err);
      });
    }).on('error', (err) => {
      reject(err);
    });
  });
}

/**
 * 从详情页获取图片URL
 */
function getImageFromDetailPage(url: string): Promise<string> {
  return new Promise((resolve) => {
    let img = '';
    let html = '';
    
    https.get(url, (res) => {
      res.on('data', (chunk) => {
        html += chunk;
        const $ = cheerio.load(html);
        img = $('img.poster').attr('src') || '';
        if (img) {
          resolve(img);
        }
      });
      res.on('end', () => {
        const $ = cheerio.load(html);
        img = $('img.poster').attr('src') || '';
        resolve(img || '');
      });
      res.on('error', () => {
        resolve('');
      });
    }).on('error', () => {
      resolve('');
    });
    
    // 30秒超时
    setTimeout(() => {
      resolve('');
    }, 30000);
  });
}

/**
 * 加载图片缓存
 */
function loadImageCache(): Record<string, string> {
  try {
    if (fs.existsSync(IMAGE_CACHE_FILE)) {
      const content = fs.readFileSync(IMAGE_CACHE_FILE, 'utf-8');
      return JSON.parse(content);
    }
  } catch (error) {
    console.warn('加载图片缓存失败:', error);
  }
  return {};
}

/**
 * 保存图片缓存
 */
function saveImageCache(cache: Record<string, string>): void {
  try {
    fs.writeFileSync(IMAGE_CACHE_FILE, JSON.stringify(cache, null, 2));
  } catch (error) {
    console.warn('保存图片缓存失败:', error);
  }
}

/**
 * 解析每周放送列表数据
 */
async function parseWeeklySchedule(html: string, imageCache: Record<string, string>): Promise<WeeklySchedule> {
  const $ = cheerio.load(html);
  const schedule: WeeklySchedule = {};
  
  // 初始化周几分组
  DAYS_OF_WEEK.forEach(day => {
    schedule[day] = [];
  });
  schedule['全部'] = [];

  // 查找所有周几标签（使用 .new_anime_btn.highlighttag 选择器）
  const weekTabs = $('.new_anime_btn.highlighttag');
  const weekLength = weekTabs.length;

  console.log(`找到 ${weekLength} 个周几标签`);

  // 遍历每个周几
  weekTabs.each((i: number) => {
    const dayIndex = i; // 周几索引（0-6）
    const day = DAYS_OF_WEEK[dayIndex] || `周${i + 1}`;
    
    const animateList: AnimeItem[] = [];
    
    // 找到对应的 .mod 容器（使用 .eq(i) 匹配）
    const $mod = $('.mod').eq(i);
    
    if ($mod.length > 0) {
      // 在 .mod 中查找所有 .one_new_anime 元素
      $mod.find('.one_new_anime').each(function() {
        const $item = $(this);
        const $links = $item.find('a');
        
        if ($links.length >= 2) {
          // 第一个 a 标签是标题
          const title = $links.eq(0).text().trim();
          // 第二个 a 标签是集数和链接
          const episodes = $links.eq(1).text().trim();
          const href = $links.eq(1).attr('href') || '';
          const detailUrl = href ? `${TARGET_URL}${href}` : '';
          
          // 提取状态（更新至XX集 或 完结）
          let status = '更新中';
          if (episodes.includes('更新至')) {
            status = episodes;
          } else if (episodes.includes('完结')) {
            status = '完结';
            } else {
            status = episodes || '更新中';
          }
          
          // 检查是否有 New! 标记
          const isNew = $item.text().includes('New!') || $item.html()?.includes('New!') || false;
          
          if (title && title.length > 0) {
            animateList.push({
              title,
              status,
              isNew,
              imageUrl: null, // 稍后从详情页获取
              detailUrl: detailUrl || null,
              rawText: $item.text().trim()
            });
          }
        }
      });
    }
    
    schedule[day] = animateList;
    console.log(`${day}: 找到 ${animateList.length} 条番剧`);
  });

  // 合并所有天的数据到"全部"
  DAYS_OF_WEEK.forEach(day => {
    schedule['全部'].push(...schedule[day]);
  });

  // 获取图片URL（从详情页或缓存）
  console.log(`\n开始获取图片URL...`);
  const allAnime = schedule['全部'];
  let updatedCache = false;

  for (let index = 0; index < allAnime.length; index++) {
    const item = allAnime[index];
    
    if (!item.detailUrl) {
      continue;
    }

    // 检查缓存
    if (imageCache[item.detailUrl]) {
      item.imageUrl = imageCache[item.detailUrl];
      continue;
    }

    // 从详情页获取图片
    try {
      process.stdout.write(`\r进度: ${index + 1}/${allAnime.length} (${((index + 1) / allAnime.length * 100).toFixed(1)}%)`);
      
      const imgUrl = await getImageFromDetailPage(item.detailUrl);
      if (imgUrl) {
        // 处理相对路径
        let finalImgUrl = imgUrl;
        if (!imgUrl.startsWith('http')) {
          if (imgUrl.startsWith('//')) {
            finalImgUrl = 'https:' + imgUrl;
          } else if (imgUrl.startsWith('/')) {
            finalImgUrl = `${TARGET_URL}${imgUrl}`;
          } else {
            finalImgUrl = `${TARGET_URL}/${imgUrl}`;
          }
        }
        
        item.imageUrl = finalImgUrl;
        imageCache[item.detailUrl] = finalImgUrl;
        updatedCache = true;
      } else {
        item.imageUrl = null;
      }
      
      // 延迟避免请求过快
      if (index < allAnime.length - 1) {
        await new Promise(resolve => setTimeout(resolve, 200));
    }
  } catch (error) {
      console.warn(`\n获取图片失败 (${item.detailUrl}):`, error);
      item.imageUrl = null;
    }
  }

  // 如果缓存有更新，保存缓存
  if (updatedCache) {
    saveImageCache(imageCache);
    console.log('\n图片缓存已更新');
  }

  // 更新各周几的图片URL
  DAYS_OF_WEEK.forEach(day => {
    schedule[day].forEach(item => {
      const match = allAnime.find(a => a.title === item.title && a.detailUrl === item.detailUrl);
      if (match && match.imageUrl) {
        item.imageUrl = match.imageUrl;
      }
    });
  });

  return schedule;
}

/**
 * 保存数据为JSON文件
 */
function saveToJson(data: OutputData, filename: string = 'weekly_schedule.json'): void {
  const filePath = join(__dirname, '..', filename);
  const jsonData = JSON.stringify(data, null, 2);
  
  fs.writeFileSync(filePath, jsonData, 'utf-8');
  console.log(`\n数据已保存到: ${filePath}`);
}

/**
 * 主函数
 */
export async function main(): Promise<void> {
  console.log('='.repeat(60));
  console.log('开始爬取NT动漫网站每周放送列表');
  console.log(`目标URL: ${TARGET_URL}`);
  console.log('='.repeat(60));

  try {
    // 加载图片缓存
    const imageCache = loadImageCache();
    console.log(`已加载 ${Object.keys(imageCache).length} 条图片缓存`);

    // 获取网页内容
    console.log('\n正在获取网页内容...');
    const html = await fetchPage(TARGET_URL);
    console.log('✓ 网页内容获取成功');

    // 解析数据
    const schedule = await parseWeeklySchedule(html, imageCache);

    // 生成摘要
    const totalCount = schedule['全部'].length;
    
    console.log('\n' + '='.repeat(60));
    console.log('数据摘要');
    console.log('='.repeat(60));
    console.log(`总计: ${totalCount} 条番剧`);
    
    DAYS_OF_WEEK.forEach(day => {
      const count = schedule[day].length;
      const bar = '█'.repeat(Math.floor(count / 2));
      console.log(`${day}: ${count.toString().padStart(3)} 条 ${bar}`);
    });
    
    if (totalCount === 0) {
      console.warn('\n⚠ 警告: 未找到任何数据');
      return;
    }

      // 保存数据
      const outputData: OutputData = {
        source: TARGET_URL,
        crawlTime: new Date().toISOString(),
        schedule: schedule,
        summary: {
          total: totalCount,
          byDay: Object.keys(schedule).reduce((acc, key) => {
            acc[key] = schedule[key].length;
            return acc;
          }, {} as Record<string, number>)
        }
      };

      saveToJson(outputData, 'weekly_schedule.json');
      
    // 显示示例
    if (schedule['全部'].length > 0) {
      console.log('\n' + '='.repeat(60));
      console.log('示例数据（前5条）');
      console.log('='.repeat(60));
        schedule['全部'].slice(0, 5).forEach((item, index) => {
        console.log(`${index + 1}. ${item.title}`);
        console.log(`   状态: ${item.status}${item.isNew ? ' [New!]' : ''}`);
        if (item.detailUrl) console.log(`   链接: ${item.detailUrl}`);
          if (item.imageUrl) console.log(`   图片: ${item.imageUrl}`);
      });
    }
    
    console.log('\n' + '='.repeat(60));
    console.log('✓ 爬取完成！');
    console.log('='.repeat(60));
     
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    console.error('\n✗ 错误:', errorMessage);
    process.exit(1);
  }
}

// main();
