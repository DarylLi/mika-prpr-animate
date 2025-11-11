/**
 * 动漫条目数据类型
 */
export interface AnimeItem {
  title: string;
  status: string;
  isNew: boolean;
  imageUrl: string | null;
  detailUrl: string | null;
  playUrl?: string | null;
  rawText: string;
}

/**
 * 周几类型
 */
export type DayOfWeek = '周一' | '周二' | '周三' | '周四' | '周五' | '周六' | '周日' | '全部';

/**
 * 每周放送列表数据结构
 */
export interface WeeklySchedule {
  [key: string]: AnimeItem[];
}

/**
 * 数据摘要结构
 */
export interface Summary {
  total: number;
  byDay: Record<string, number>;
}

/**
 * 输出数据结构
 */
export interface OutputData {
  source: string;
  crawlTime: string;
  schedule: WeeklySchedule;
  summary: Summary;
}





