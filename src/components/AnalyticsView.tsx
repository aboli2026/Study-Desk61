import React, { useMemo, useState, useEffect, startTransition } from 'react';
import {
  Award,
  BarChart2,
  BookOpen,
  Calendar,
  CalendarCheck,
  Check,
  Clock,
  Download,
  Flame,
  Layers,
  Minus,
  Search,
  Sun,
  Target,
  TrendingDown,
  TrendingUp,
  Trophy,
  X,
  Zap,
} from 'lucide-react';
import { FileCategory, PomodoroSession, StudyFile, toEnglishDigits } from '../types';
import {
  CategoryShareItem,
  HeatmapDayCell,
  StudyStreakStats,
  SubjectShareItem,
  WeeklyTrendPoint,
  cleanLessonTitle,
  computeDailyStudyStats,
  computeOverallStudyStats,
  computeStudyStreak,
  computeWeeklyStudyStats,
  formatCompactMinutesPersian,
  formatDurationPersian,
  getSessionTimestampMs,
  isStudySession,
  toLocalDayKey,
} from '../utils/studyStatsEngine';
import { StudyLineChart } from './StudyLineChart';
import { ReviewPlanTab } from './ReviewPlanTab';

interface AnalyticsViewProps {
  sessions: PomodoroSession[];
  files: StudyFile[];
  onOpenFileAtPage?: (file: StudyFile, pageNumber: number) => void;
}

type MainAnalyticsTab = 'stats' | 'plan';
type StatsPeriod = 'daily' | 'weekly' | 'all';

const DAILY_GOAL_STORAGE_KEY = 'study_daily_goal_minutes';
const DEFAULT_DAILY_GOAL_MINUTES = 240; // 4 hours
const DAILY_GOAL_PRESETS = [120, 180, 240, 360, 480];

function loadDailyGoalMinutes(): number {
  try {
    const raw = localStorage.getItem(DAILY_GOAL_STORAGE_KEY);
    if (!raw) return DEFAULT_DAILY_GOAL_MINUTES;
    const parsed = Number(raw);
    if (Number.isFinite(parsed) && parsed >= 15 && parsed <= 1440) {
      return Math.round(parsed);
    }
    return DEFAULT_DAILY_GOAL_MINUTES;
  } catch {
    return DEFAULT_DAILY_GOAL_MINUTES;
  }
}

function loadCategoriesFromStorage(): FileCategory[] {
  try {
    const raw = localStorage.getItem('study_file_categories');
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

const StudyStreakCard: React.FC<{
  streak: StudyStreakStats;
  className?: string;
}> = ({ streak, className = '' }) => {
  const statusText = streak.studiedToday
    ? 'امروز ثبت شد'
    : streak.currentStreak > 0
      ? 'امروز هنوز ثبت نشده'
      : 'امروز شروع کنید';

  return (
    <div
      className={`bg-white rounded-3xl shadow-[0_10px_26px_-4px_rgba(0,0,0,0.09),0_3px_10px_-2px_rgba(0,0,0,0.05)] p-5 flex flex-col justify-between gap-3 ${className}`}
    >
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <span className="text-xs font-semibold text-neutral-500 block">
            روزهای مطالعه پیاپی
          </span>
          <div className="text-xl sm:text-2xl font-extrabold text-neutral-900 tabular-nums mt-1.5">
            {streak.currentStreak} روز
          </div>
        </div>
        <div className="w-11 h-11 rounded-2xl bg-neutral-100 text-neutral-800 flex items-center justify-center shrink-0">
          <Flame className="w-5 h-5" />
        </div>
      </div>

      <div className="space-y-2">
        <div
          className="grid grid-cols-7 gap-1.5"
          aria-label="وضعیت مطالعه هفته جاری از شنبه تا جمعه"
        >
          {streak.recentSevenDays.map((day) => {
            const tileStyle = day.studied
              ? day.isToday
                ? 'bg-neutral-900 text-white ring-2 ring-neutral-900/25'
                : 'bg-neutral-900 text-white'
              : day.isToday
                ? 'bg-neutral-100 text-neutral-800 ring-1 ring-neutral-400'
                : day.isFuture
                  ? 'bg-neutral-50 text-neutral-300'
                  : 'bg-neutral-100 text-neutral-400';

            return (
              <div
                key={day.dayKey}
                title={`${day.weekdayLabel} ${day.dateLabel}${day.studied ? ' · مطالعه ثبت شده' : ''}`}
                aria-label={`${day.weekdayLabel} ${day.dateLabel}${day.studied ? '، مطالعه ثبت شده' : day.isFuture ? '، پیش‌رو' : '، بدون مطالعه'}`}
                className={`h-7 rounded-xl flex items-center justify-center text-[11px] font-bold transition-colors ${tileStyle}`}
              >
                {day.weekdayShort}
              </div>
            );
          })}
        </div>

        <div className="flex items-center justify-between gap-2 text-[11px] text-neutral-400 tabular-nums">
          <span className="truncate">{statusText}</span>
          {streak.longestStreak > 0 && (
            <span className="shrink-0">
              بیشترین رکورد: {streak.longestStreak} روز
            </span>
          )}
        </div>
      </div>
    </div>
  );
};

const OverallWeeklyTrendChart: React.FC<{
  points: WeeklyTrendPoint[];
  recentFourWeeksMinutes: number;
  previousFourWeeksMinutes: number;
  fourWeekDeltaPercent: number | null;
}> = ({
  points,
  recentFourWeeksMinutes,
  previousFourWeeksMinutes,
  fourWeekDeltaPercent,
}) => {
  const [activeIdx, setActiveIdx] = useState<number | null>(null);

  const maxMinutes = useMemo(() => {
    const peak = points.reduce((m, p) => Math.max(m, p.minutes), 0);
    if (peak <= 0) return 120;
    return Math.ceil(peak / 60) * 60;
  }, [points]);

  const activePoint =
    activeIdx !== null && points[activeIdx] ? points[activeIdx] : null;

  const avgWeeklyMinutes = useMemo(() => {
    const nonZero = points.filter((p) => p.minutes > 0);
    if (nonZero.length === 0) return 0;
    return Math.round(nonZero.reduce((acc, p) => acc + p.minutes, 0) / nonZero.length);
  }, [points]);

  const avgLineBottomPct =
    avgWeeklyMinutes > 0 ? Math.min(96, Math.round((avgWeeklyMinutes / maxMinutes) * 100)) : 0;

  return (
    <section
      aria-label="روند مطالعه 12 هفته اخیر"
      className="bg-white rounded-3xl shadow-[0_12px_30px_-4px_rgba(0,0,0,0.10),0_4px_10px_-2px_rgba(0,0,0,0.06)] p-5 sm:p-6 space-y-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-neutral-900">
            روند مطالعه 12 هفته اخیر
          </h2>
          <p className="text-[11px] text-neutral-500 mt-0.5 tabular-nums">
            {activePoint
              ? `${activePoint.rangeLabel} · ${formatDurationPersian(activePoint.minutes)} (${activePoint.sessionCount} نشست در ${activePoint.activeDays} روز)`
              : avgWeeklyMinutes > 0
                ? `میانگین هفته‌های فعال: ${formatDurationPersian(avgWeeklyMinutes)}`
                : 'مقایسه حجم مطالعه هفتگی در ۳ ماه گذشته'}
          </p>
        </div>

        <div className="text-left tabular-nums">
          <div className="text-xs font-bold text-neutral-900">
            ۴ هفته اخیر: {formatDurationPersian(recentFourWeeksMinutes)}
          </div>
          <div className="text-[11px] text-neutral-400 mt-0.5">
            {fourWeekDeltaPercent !== null
              ? fourWeekDeltaPercent > 0
                ? `${fourWeekDeltaPercent}% رشد نسبت به ۴ هفته قبل`
                : fourWeekDeltaPercent < 0
                  ? `${Math.abs(fourWeekDeltaPercent)}% کمتر از ۴ هفته قبل`
                  : 'برابر با ۴ هفته قبل'
              : previousFourWeeksMinutes === 0 && recentFourWeeksMinutes > 0
                ? 'شروع روند ۴ هفته اخیر'
                : 'برای جزئیات روی هر ستون بروید'}
          </div>
        </div>
      </div>

      {/* 12-Week Vertical Bar Chart (oldest left -> current week right) */}
      <div className="w-full" dir="ltr">
        <div className="relative h-36 sm:h-40 pt-5 border-b border-neutral-200/80 flex items-end gap-1.5 sm:gap-2">
          {avgLineBottomPct > 0 && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute left-0 right-0 border-t border-dashed border-neutral-300"
              style={{ bottom: `${avgLineBottomPct}%` }}
            />
          )}

          {points.map((pt, idx) => {
            const heightPct =
              pt.minutes > 0 ? Math.max(6, Math.round((pt.minutes / maxMinutes) * 100)) : 2;
            const isSelected = activeIdx === idx;
            return (
              <button
                key={pt.weekKey}
                type="button"
                onMouseEnter={() => setActiveIdx(idx)}
                onFocus={() => setActiveIdx(idx)}
                onMouseLeave={() => setActiveIdx(null)}
                onClick={() => setActiveIdx((prev) => (prev === idx ? null : idx))}
                aria-label={`${pt.rangeLabel}: ${formatDurationPersian(pt.minutes)}`}
                title={`${pt.rangeLabel} · ${formatDurationPersian(pt.minutes)}`}
                className="relative flex-1 h-full flex flex-col justify-end items-center group cursor-pointer focus:outline-none"
              >
                {pt.minutes > 0 && (
                  <span
                    className={`mb-1 text-[9px] sm:text-[10px] tabular-nums transition-opacity ${
                      isSelected || pt.isCurrentWeek
                        ? 'opacity-100 font-bold text-neutral-900'
                        : 'opacity-0 group-hover:opacity-100 font-medium text-neutral-500'
                    }`}
                  >
                    {formatCompactMinutesPersian(pt.minutes)}
                  </span>
                )}
                <div
                  className={`w-full rounded-t-lg transition-all duration-200 ${
                    pt.minutes === 0
                      ? 'bg-neutral-100'
                      : isSelected || pt.isCurrentWeek
                        ? 'bg-neutral-900'
                        : 'bg-neutral-400 group-hover:bg-neutral-700'
                  }`}
                  style={{ height: `${heightPct}%` }}
                />
              </button>
            );
          })}
        </div>

        <div className="flex items-center justify-between gap-2 pt-2 text-[10px] text-neutral-400 tabular-nums">
          <span>{points[0]?.shortLabel || ''}</span>
          <span className="hidden sm:inline">{points[4]?.shortLabel || ''}</span>
          <span className="hidden sm:inline">{points[8]?.shortLabel || ''}</span>
          <span className="font-bold text-neutral-700">این هفته</span>
        </div>
      </div>
    </section>
  );
};

type SubjectSortOption = 'minutes' | 'recent' | 'sessions';

const SubjectShareList: React.FC<{
  title: string;
  items: SubjectShareItem[];
  emptyMessage: string;
  onOpenFileAtPage?: (file: StudyFile, pageNumber: number) => void;
  showDetailedMeta?: boolean;
  searchQuery?: string;
  onSearchChange?: (value: string) => void;
  totalItemsCount?: number;
  categoryOptions?: CategoryShareItem[];
  selectedCategoryId?: string;
  onCategoryChange?: (categoryId: string) => void;
  sortBy?: SubjectSortOption;
  onSortChange?: (sort: SubjectSortOption) => void;
}> = ({
  title,
  items,
  emptyMessage,
  onOpenFileAtPage,
  showDetailedMeta = false,
  searchQuery = '',
  onSearchChange,
  totalItemsCount,
  categoryOptions,
  selectedCategoryId = 'all',
  onCategoryChange,
  sortBy = 'minutes',
  onSortChange,
}) => {
  const effectiveTotal = totalItemsCount ?? items.length;
  const isFiltered = Boolean(searchQuery.trim()) || selectedCategoryId !== 'all';

  return (
    <section className="bg-white rounded-3xl shadow-[0_12px_30px_-4px_rgba(0,0,0,0.10),0_4px_10px_-2px_rgba(0,0,0,0.06)] p-5 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <h2 className="text-sm font-bold text-neutral-900">{title}</h2>
          {effectiveTotal > 0 && (
            <span className="text-xs font-medium text-neutral-500 tabular-nums shrink-0">
              {isFiltered ? `${items.length} از ${effectiveTotal} درس` : `${effectiveTotal} درس`}
            </span>
          )}
        </div>

        {effectiveTotal > 0 && (onSearchChange || onCategoryChange || onSortChange) && (
          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            {onCategoryChange && categoryOptions && categoryOptions.length > 1 && (
              <select
                value={selectedCategoryId}
                onChange={(e) => onCategoryChange(e.target.value)}
                aria-label="فیلتر بر اساس دسته‌بندی"
                className="h-8 px-2.5 rounded-xl bg-neutral-100/90 text-xs font-medium text-neutral-800 focus:outline-none focus:ring-2 focus:ring-neutral-900/15 cursor-pointer"
              >
                <option value="all">همه دسته‌ها</option>
                {categoryOptions.map((cat) => (
                  <option key={cat.categoryId} value={cat.categoryId}>
                    {cat.name}
                  </option>
                ))}
              </select>
            )}

            {onSortChange && effectiveTotal > 1 && (
              <select
                value={sortBy}
                onChange={(e) => onSortChange(e.target.value as SubjectSortOption)}
                aria-label="مرتب‌سازی درس‌ها"
                className="h-8 px-2.5 rounded-xl bg-neutral-100/90 text-xs font-medium text-neutral-800 focus:outline-none focus:ring-2 focus:ring-neutral-900/15 cursor-pointer"
              >
                <option value="minutes">بیشترین زمان</option>
                <option value="recent">جدیدترین مطالعه</option>
                <option value="sessions">بیشترین نشست</option>
              </select>
            )}

            {onSearchChange && effectiveTotal > 3 && (
              <div className="relative flex-1 sm:flex-initial sm:w-48">
                <Search className="w-3.5 h-3.5 text-neutral-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => onSearchChange(e.target.value)}
                  placeholder="جستجوی درس..."
                  aria-label="جستجوی درس"
                  className="w-full h-8 pr-8 pl-7 rounded-xl bg-neutral-100/90 text-xs text-neutral-900 placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-neutral-900/15 transition-shadow"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => onSearchChange('')}
                    aria-label="پاک کردن جستجو"
                    className="absolute left-2 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-700 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {items.length === 0 ? (
        <div className="py-8 text-center text-xs text-neutral-500 bg-neutral-100/70 rounded-2xl">
          {isFiltered ? 'درسی مطابق با فیلتر یا جستجوی شما یافت نشد.' : emptyMessage}
        </div>
      ) : (
        <div className="space-y-4">
          {items.map((item) => {
            const hasPages = Boolean(item.file?.pageCount && item.file.pageCount > 0);
            const currentPage = item.file?.currentPage || 1;

            return (
              <div key={item.key} className="space-y-1.5">
                <div className="flex items-center justify-between gap-3 text-xs sm:text-[13px]">
                  <div className="flex items-center gap-2 min-w-0">
                    {onOpenFileAtPage && item.file ? (
                      <button
                        type="button"
                        onClick={() =>
                          onOpenFileAtPage(item.file!, item.file!.currentPage || 1)
                        }
                        className="font-bold text-neutral-900 hover:underline truncate cursor-pointer text-right"
                      >
                        {item.title}
                      </button>
                    ) : (
                      <span className="font-bold text-neutral-900 truncate">{item.title}</span>
                    )}
                    {item.categoryName && (
                      <span className="text-[11px] text-neutral-400 shrink-0 hidden sm:inline">
                        · {item.categoryName}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0 tabular-nums text-xs">
                    <span className="font-bold text-neutral-900">
                      {formatDurationPersian(item.minutes)}
                    </span>
                    <span className="text-neutral-400">·</span>
                    <span className="font-semibold text-neutral-600 w-9 text-left">
                      {item.sharePercent}%
                    </span>
                  </div>
                </div>

                <div className="w-full h-2 bg-neutral-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-neutral-900 rounded-full transition-all duration-300"
                    style={{ width: `${Math.min(100, Math.max(3, item.sharePercent))}%` }}
                  />
                </div>

                {showDetailedMeta && (
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-neutral-400 tabular-nums">
                    <span>{item.sessionCount} نشست</span>
                    {item.lastStudiedLabel && (
                      <>
                        <span>·</span>
                        <span>آخرین مطالعه: {item.lastStudiedLabel}</span>
                      </>
                    )}
                    {hasPages && (
                      <>
                        <span>·</span>
                        <span>
                          صفحه {currentPage} از {item.file!.pageCount}
                        </span>
                      </>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({
  sessions,
  files,
  onOpenFileAtPage,
}) => {
  const [activeTab, setActiveTab] = useState<MainAnalyticsTab>('stats');
  const [hasVisitedPlan, setHasVisitedPlan] = useState(false);
  const [statsPeriod, setStatsPeriod] = useState<StatsPeriod>('daily');
  const [categories, setCategories] = useState<FileCategory[]>(() =>
    loadCategoriesFromStorage()
  );
  const [dailyGoalMinutes, setDailyGoalMinutes] = useState<number>(() =>
    loadDailyGoalMinutes()
  );
  const [isEditingGoal, setIsEditingGoal] = useState(false);
  const [selectedHeatmapCell, setSelectedHeatmapCell] = useState<HeatmapDayCell | null>(null);
  const [subjectQuery, setSubjectQuery] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('all');
  const [subjectSortBy, setSubjectSortBy] = useState<SubjectSortOption>('minutes');
  const [exportSuccess, setExportSuccess] = useState(false);

  useEffect(() => {
    const syncCategories = () => {
      setCategories(loadCategoriesFromStorage());
      setDailyGoalMinutes(loadDailyGoalMinutes());
    };
    window.addEventListener('study_files_updated', syncCategories);
    window.addEventListener('study_workspace_data_restored', syncCategories);
    window.addEventListener('storage', syncCategories);
    return () => {
      window.removeEventListener('study_files_updated', syncCategories);
      window.removeEventListener('study_workspace_data_restored', syncCategories);
      window.removeEventListener('storage', syncCategories);
    };
  }, []);

  const updateDailyGoal = (nextMinutes: number) => {
    const clamped = Math.max(30, Math.min(960, Math.round(nextMinutes)));
    setDailyGoalMinutes(clamped);
    try {
      localStorage.setItem(DAILY_GOAL_STORAGE_KEY, String(clamped));
    } catch {
      // Ignore storage errors
    }
  };

  const dailyStats = useMemo(
    () => computeDailyStudyStats(sessions, files, categories, new Date()),
    [sessions, files, categories]
  );

  const weeklyStats = useMemo(
    () => computeWeeklyStudyStats(sessions, files, categories, new Date()),
    [sessions, files, categories]
  );

  const overallStats = useMemo(
    () => computeOverallStudyStats(sessions, files, categories, dailyGoalMinutes, new Date()),
    [sessions, files, categories, dailyGoalMinutes]
  );

  const filteredOverallSubjects = useMemo(() => {
    const q = subjectQuery.trim().toLowerCase();
    const list = overallStats.subjectShares.filter((item) => {
      if (selectedCategoryId !== 'all') {
        const itemCatId = item.categoryId || '__uncategorized__';
        if (itemCatId !== selectedCategoryId) return false;
      }
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        (item.categoryName && item.categoryName.toLowerCase().includes(q))
      );
    });

    if (subjectSortBy === 'recent') {
      return [...list].sort(
        (a, b) => (b.lastStudiedMs || 0) - (a.lastStudiedMs || 0) || b.minutes - a.minutes
      );
    }
    if (subjectSortBy === 'sessions') {
      return [...list].sort(
        (a, b) => b.sessionCount - a.sessionCount || b.minutes - a.minutes
      );
    }
    return list;
  }, [overallStats.subjectShares, subjectQuery, selectedCategoryId, subjectSortBy]);

  const handleExportOverallCsv = () => {
    const valid = sessions
      .filter((s) => isStudySession(s) && getSessionTimestampMs(s) > 0)
      .sort((a, b) => getSessionTimestampMs(b) - getSessionTimestampMs(a));

    const escapeCsv = (val: string | number) => {
      const str = String(val ?? '').replace(/"/g, '""');
      return `"${str}"`;
    };

    const dateFmt = new Intl.DateTimeFormat('fa-IR-u-nu-latn', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    const timeFmt = new Intl.DateTimeFormat('fa-IR-u-nu-latn', {
      hour: '2-digit',
      minute: '2-digit',
    });

    const rows: string[] = [
      ['تاریخ', 'ساعت', 'عنوان درس', 'مدت (دقیقه)', 'نوع ثبت'].map(escapeCsv).join(','),
    ];

    for (const s of valid) {
      const ms = getSessionTimestampMs(s);
      const d = new Date(ms);
      const title = s.fileName ? cleanLessonTitle(s.fileName) : 'مطالعه آزاد و یادداشت';
      const sourceLabel = s.source === 'file' || s.type === 'file-study' ? 'مطالعه فایل' : 'استفاده از میز';
      rows.push(
        [
          toEnglishDigits(dateFmt.format(d)),
          toEnglishDigits(timeFmt.format(d)),
          title,
          Math.round(s.durationMinutes),
          sourceLabel,
        ]
          .map(escapeCsv)
          .join(',')
      );
    }

    const blob = new Blob(['\uFEFF' + rows.join('\n')], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `study-report-${toLocalDayKey(new Date())}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    setExportSuccess(true);
    window.setTimeout(() => setExportSuccess(false), 2500);
  };

  const studyStreak = useMemo(
    () => computeStudyStreak(sessions, new Date()),
    [sessions]
  );

  const dailyGoalPercent = useMemo(() => {
    if (dailyGoalMinutes <= 0) return 0;
    return Math.min(100, Math.round((dailyStats.totalMinutes / dailyGoalMinutes) * 100));
  }, [dailyStats.totalMinutes, dailyGoalMinutes]);

  return (
    <div
      className="flex-1 flex flex-col h-full bg-neutral-100/80 overflow-hidden select-none font-sans"
      dir="rtl"
    >
      {/* Top Bar with Clear, Immediately Recognizable Main Tabs */}
      <header className="bg-white shadow-[0_8px_24px_-4px_rgba(0,0,0,0.08),0_2px_8px_-2px_rgba(0,0,0,0.05)] relative z-10 px-4 sm:px-8 py-4 shrink-0">
        <div className="max-w-5xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-neutral-900 text-white flex items-center justify-center shadow-md shrink-0">
              <BarChart2 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-extrabold text-neutral-900 tracking-tight whitespace-nowrap">
                تحلیل عملکرد
              </h1>
              <p className="text-xs text-neutral-500 mt-0.5 whitespace-nowrap truncate">
                {activeTab === 'stats'
                  ? statsPeriod === 'daily'
                    ? dailyStats.dateLabel
                    : statsPeriod === 'weekly'
                      ? weeklyStats.dateRangeLabel
                      : overallStats.dateRangeLabel
                  : 'مرور یادداشت‌های چسبان (1 روز، 3 روز و 1 هفته بعد)'}
              </p>
            </div>
          </div>

          {/* Primary Top-Level Tabs: آمار مطالعه | برنامه دوره */}
          <nav
            role="tablist"
            aria-label="بخش‌های تحلیل عملکرد"
            className="flex items-center gap-1.5 p-1.5 bg-neutral-100/90 rounded-2xl w-full sm:w-auto"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'stats'}
              onClick={() => setActiveTab('stats')}
              className={`flex-1 sm:flex-initial flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 cursor-pointer ios-spring-btn focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/25 ${
                activeTab === 'stats'
                  ? 'bg-neutral-900 text-white shadow-sm'
                  : 'text-neutral-600 hover:text-neutral-950 hover:bg-white/80'
              }`}
            >
              <BarChart2 className="w-4 h-4 shrink-0" />
              <span>آمار مطالعه</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'plan'}
              onClick={() => {
                setHasVisitedPlan(true);
                startTransition(() => setActiveTab('plan'));
              }}
              className={`flex-1 sm:flex-initial flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 cursor-pointer ios-spring-btn focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/25 ${
                activeTab === 'plan'
                  ? 'bg-neutral-900 text-white shadow-sm'
                  : 'text-neutral-600 hover:text-neutral-950 hover:bg-white/80'
              }`}
            >
              <CalendarCheck className="w-4 h-4 shrink-0" />
              <span>برنامه دوره</span>
            </button>
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 custom-column-scroll">
        <div className="max-w-5xl mx-auto space-y-5">
          <div className={activeTab === 'stats' ? 'space-y-5' : 'hidden'}>
              {/* Clean Daily / Weekly / All Toggle Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 min-h-[42px]">
                <div
                  role="group"
                  aria-label="بازه زمانی آمار مطالعه"
                  className="inline-grid grid-cols-3 items-center gap-1 p-1.5 bg-white rounded-2xl shadow-[0_8px_22px_-4px_rgba(0,0,0,0.09),0_2px_6px_-2px_rgba(0,0,0,0.05)]"
                >
                  <button
                    type="button"
                    aria-pressed={statsPeriod === 'daily'}
                    onClick={() => setStatsPeriod('daily')}
                    className={`w-full px-4 py-1.5 rounded-xl text-xs font-bold text-center whitespace-nowrap cursor-pointer ios-spring-btn ${
                      statsPeriod === 'daily'
                        ? 'bg-neutral-900 text-white shadow-xs'
                        : 'text-neutral-600 hover:text-neutral-950 hover:bg-neutral-100'
                    }`}
                  >
                    روزانه
                  </button>
                  <button
                    type="button"
                    aria-pressed={statsPeriod === 'weekly'}
                    onClick={() => setStatsPeriod('weekly')}
                    className={`w-full px-4 py-1.5 rounded-xl text-xs font-bold text-center whitespace-nowrap cursor-pointer ios-spring-btn ${
                      statsPeriod === 'weekly'
                        ? 'bg-neutral-900 text-white shadow-xs'
                        : 'text-neutral-600 hover:text-neutral-950 hover:bg-neutral-100'
                    }`}
                  >
                    هفتگی
                  </button>
                  <button
                    type="button"
                    aria-pressed={statsPeriod === 'all'}
                    onClick={() => setStatsPeriod('all')}
                    className={`w-full px-4 py-1.5 rounded-xl text-xs font-bold text-center whitespace-nowrap cursor-pointer ios-spring-btn ${
                      statsPeriod === 'all'
                        ? 'bg-neutral-900 text-white shadow-xs'
                        : 'text-neutral-600 hover:text-neutral-950 hover:bg-neutral-100'
                    }`}
                  >
                    کل
                  </button>
                </div>

                {statsPeriod === 'all' && overallStats.sessionCount > 0 && (
                  <button
                    type="button"
                    onClick={handleExportOverallCsv}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-white text-xs font-bold text-neutral-700 hover:text-neutral-950 shadow-[0_8px_22px_-4px_rgba(0,0,0,0.09),0_2px_6px_-2px_rgba(0,0,0,0.05)] cursor-pointer ios-spring-btn"
                  >
                    {exportSuccess ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                        <span className="text-emerald-700">گزارش CSV ذخیره شد</span>
                      </>
                    ) : (
                      <>
                        <Download className="w-3.5 h-3.5" />
                        <span>خروجی گزارش (CSV)</span>
                      </>
                    )}
                  </button>
                )}
              </div>

              {/* DAILY VIEW */}
              {statsPeriod === 'daily' && (
                <div className="space-y-5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 items-stretch">
                    <div className="bg-white rounded-3xl shadow-[0_10px_26px_-4px_rgba(0,0,0,0.09),0_3px_10px_-2px_rgba(0,0,0,0.05)] p-5 flex flex-col justify-between gap-3">
                      <div className="flex items-start justify-between gap-4">
                        <div className="min-w-0">
                          <span className="text-xs font-semibold text-neutral-500 block">
                            کل زمان مطالعه امروز
                          </span>
                          <div className="text-xl sm:text-2xl font-extrabold text-neutral-900 tabular-nums mt-1.5">
                            {formatDurationPersian(dailyStats.totalMinutes)}
                          </div>
                        </div>
                        <div className="w-11 h-11 rounded-2xl bg-neutral-100 text-neutral-800 flex items-center justify-center shrink-0">
                          <Clock className="w-5 h-5" />
                        </div>
                      </div>

                      {/* Capsule Daily Goal Progress Bar */}
                      <div className="space-y-2">
                        <div
                          className="w-full h-3.5 p-0.5 bg-neutral-100 rounded-full shadow-[inset_0_1px_2px_rgba(0,0,0,0.06)] overflow-hidden"
                          role="progressbar"
                          aria-label="پیشرفت هدف مطالعه روزانه"
                          aria-valuenow={dailyGoalPercent}
                          aria-valuemin={0}
                          aria-valuemax={100}
                        >
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${
                              dailyGoalPercent >= 100 ? 'bg-emerald-600' : 'bg-neutral-900'
                            }`}
                            style={{
                              width:
                                dailyStats.totalMinutes > 0
                                  ? `${Math.max(4, dailyGoalPercent)}%`
                                  : '0%',
                            }}
                          />
                        </div>

                        <div className="flex items-center justify-between gap-2 text-[11px] tabular-nums">
                          <span className="text-neutral-500 truncate">
                            {formatDurationPersian(dailyStats.totalMinutes)} از{' '}
                            {formatDurationPersian(dailyGoalMinutes)} هدف روزانه
                          </span>
                          <div className="flex items-center gap-2 shrink-0">
                            <span
                              className={`font-bold ${
                                dailyGoalPercent >= 100
                                  ? 'text-emerald-600'
                                  : 'text-neutral-700'
                              }`}
                            >
                              {dailyGoalPercent}%
                            </span>
                            <button
                              type="button"
                              onClick={() => setIsEditingGoal((prev) => !prev)}
                              className="text-neutral-400 hover:text-neutral-900 font-medium cursor-pointer transition-colors"
                            >
                              {isEditingGoal ? 'بستن' : 'تغییر هدف'}
                            </button>
                          </div>
                        </div>

                        {isEditingGoal && (
                          <div className="pt-1.5 flex flex-wrap items-center gap-1.5">
                            {DAILY_GOAL_PRESETS.map((presetMins) => {
                              const isSelected = dailyGoalMinutes === presetMins;
                              const hrs = presetMins / 60;
                              return (
                                <button
                                  key={presetMins}
                                  type="button"
                                  onClick={() => {
                                    updateDailyGoal(presetMins);
                                    setIsEditingGoal(false);
                                  }}
                                  className={`px-2.5 py-1 rounded-xl text-[11px] font-bold tabular-nums cursor-pointer ios-spring-btn ${
                                    isSelected
                                      ? 'bg-neutral-900 text-white'
                                      : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200'
                                  }`}
                                >
                                  {hrs} ساعت
                                </button>
                              );
                            })}
                            <button
                              type="button"
                              onClick={() => updateDailyGoal(dailyGoalMinutes - 30)}
                              className="px-2 py-1 rounded-xl text-[11px] font-bold bg-neutral-100 text-neutral-600 hover:bg-neutral-200 tabular-nums cursor-pointer"
                              title="30 دقیقه کمتر"
                            >
                              -30د
                            </button>
                            <button
                              type="button"
                              onClick={() => updateDailyGoal(dailyGoalMinutes + 30)}
                              className="px-2 py-1 rounded-xl text-[11px] font-bold bg-neutral-100 text-neutral-600 hover:bg-neutral-200 tabular-nums cursor-pointer"
                              title="30 دقیقه بیشتر"
                            >
                              +30د
                            </button>
                          </div>
                        )}

                        {!isEditingGoal && (
                          <span className="text-[11px] text-neutral-400 block">
                            {dailyStats.sessionCount > 0
                              ? `میانگین هر نشست: ${formatDurationPersian(dailyStats.averageSessionMinutes)}`
                              : 'امروز نشست مطالعه‌ای ثبت نشده است'}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="bg-white rounded-3xl shadow-[0_10px_26px_-4px_rgba(0,0,0,0.09),0_3px_10px_-2px_rgba(0,0,0,0.05)] p-5 flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <span className="text-xs font-semibold text-neutral-500 block">
                          تعداد نشست‌های امروز
                        </span>
                        <div className="text-xl sm:text-2xl font-extrabold text-neutral-900 tabular-nums mt-1.5">
                          {dailyStats.sessionCount} نشست
                        </div>
                        <span className="text-[11px] text-neutral-400 block mt-1.5">
                          فقط نشست‌های مطالعه فایل و مرور
                        </span>
                      </div>
                      <div className="w-11 h-11 rounded-2xl bg-neutral-100 text-neutral-800 flex items-center justify-center shrink-0">
                        <Layers className="w-5 h-5" />
                      </div>
                    </div>

                    <StudyStreakCard
                      streak={studyStreak}
                      className="sm:col-span-2 lg:col-span-1"
                    />
                  </div>

                  <SubjectShareList
                    title="سهم هر درس از زمان مطالعه امروز"
                    items={dailyStats.subjectShares}
                    emptyMessage="با باز کردن و مطالعه فایل‌ها در امروز، سهم هر درس در اینجا نمایش داده می‌شود."
                    onOpenFileAtPage={onOpenFileAtPage}
                  />
                </div>
              )}

              {/* WEEKLY VIEW */}
              {statsPeriod === 'weekly' && (
                <div className="space-y-5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 items-stretch">
                    <div className="bg-white rounded-3xl shadow-[0_10px_26px_-4px_rgba(0,0,0,0.09),0_3px_10px_-2px_rgba(0,0,0,0.05)] p-5 flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <span className="text-xs font-semibold text-neutral-500 block">
                          کل زمان مطالعه 7 روز اخیر
                        </span>
                        <div className="text-xl sm:text-2xl font-extrabold text-neutral-900 tabular-nums mt-1.5">
                          {formatDurationPersian(weeklyStats.totalMinutes)}
                        </div>
                        <span className="text-[11px] text-neutral-400 block mt-1.5 tabular-nums">
                          در {weeklyStats.sessionCount} نشست مطالعه
                        </span>
                      </div>
                      <div className="w-11 h-11 rounded-2xl bg-neutral-100 text-neutral-800 flex items-center justify-center shrink-0">
                        <Clock className="w-5 h-5" />
                      </div>
                    </div>

                    <div className="bg-white rounded-3xl shadow-[0_10px_26px_-4px_rgba(0,0,0,0.09),0_3px_10px_-2px_rgba(0,0,0,0.05)] p-5 flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <span className="text-xs font-semibold text-neutral-500 block">
                          مقایسه با هفته قبل
                        </span>
                        <div className="text-lg sm:text-xl font-extrabold text-neutral-900 tabular-nums mt-1.5 flex items-center gap-1.5">
                          <span>{weeklyStats.comparison.summaryLabel}</span>
                        </div>
                        <span className="text-[11px] text-neutral-400 block mt-1.5 tabular-nums">
                          هفته قبل: {formatDurationPersian(weeklyStats.comparison.previousMinutes)}
                        </span>
                      </div>
                      <div className="w-11 h-11 rounded-2xl bg-neutral-100 text-neutral-800 flex items-center justify-center shrink-0">
                        {weeklyStats.comparison.direction === 'up' ? (
                          <TrendingUp className="w-5 h-5" />
                        ) : weeklyStats.comparison.direction === 'down' ? (
                          <TrendingDown className="w-5 h-5" />
                        ) : (
                          <Minus className="w-5 h-5" />
                        )}
                      </div>
                    </div>

                    <StudyStreakCard
                      streak={studyStreak}
                      className="sm:col-span-2 lg:col-span-1"
                    />
                  </div>

                  <StudyLineChart points={weeklyStats.dailyPoints} />

                  <SubjectShareList
                    title="سهم هر درس در این هفته"
                    items={weeklyStats.subjectShares}
                    emptyMessage="در 7 روز اخیر هنوز نشست مطالعه‌ای برای درس‌ها ثبت نشده است."
                    onOpenFileAtPage={onOpenFileAtPage}
                  />
                </div>
              )}

              {/* ALL-TIME & RECORDS VIEW */}
              {statsPeriod === 'all' && (
                <div className="space-y-5">
                  {/* Top 3-column Summary Cards */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 items-stretch">
                    <div className="bg-white rounded-3xl shadow-[0_10px_26px_-4px_rgba(0,0,0,0.09),0_3px_10px_-2px_rgba(0,0,0,0.05)] p-5 flex flex-col justify-between gap-3">
                      <div className="flex items-start justify-between gap-4">
                        <div className="min-w-0">
                          <span className="text-xs font-semibold text-neutral-500 block">
                            مجموع کل زمان مطالعه
                          </span>
                          <div className="text-xl sm:text-2xl font-extrabold text-neutral-900 tabular-nums mt-1.5">
                            {formatDurationPersian(overallStats.totalMinutes)}
                          </div>
                        </div>
                        <div className="w-11 h-11 rounded-2xl bg-neutral-100 text-neutral-800 flex items-center justify-center shrink-0">
                          <Clock className="w-5 h-5" />
                        </div>
                      </div>
                      <div className="space-y-1 text-[11px] text-neutral-400 tabular-nums">
                        <div className="truncate">
                          {overallStats.sessionCount > 0
                            ? `${overallStats.sessionCount} نشست · ${overallStats.activeDaysCount} روز فعال`
                            : 'هنوز نشست مطالعه‌ای ثبت نشده است'}
                        </div>
                        {overallStats.sessionCount > 0 && (
                          <div className="truncate text-neutral-500">
                            {overallStats.goalMetDaysCount} روز تحقق هدف روزانه
                            {overallStats.totalStickyNotesCount > 0
                              ? ` · ${overallStats.totalStickyNotesCount} یادداشت فعال`
                              : ''}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="bg-white rounded-3xl shadow-[0_10px_26px_-4px_rgba(0,0,0,0.09),0_3px_10px_-2px_rgba(0,0,0,0.05)] p-5 flex flex-col justify-between gap-3">
                      <div className="flex items-start justify-between gap-4">
                        <div className="min-w-0">
                          <span className="text-xs font-semibold text-neutral-500 block">
                            میانگین و پایداری مطالعه
                          </span>
                          <div className="text-xl sm:text-2xl font-extrabold text-neutral-900 tabular-nums mt-1.5">
                            {formatDurationPersian(overallStats.averageDailyMinutes)}
                          </div>
                        </div>
                        <div className="w-11 h-11 rounded-2xl bg-neutral-100 text-neutral-800 flex items-center justify-center shrink-0">
                          <Calendar className="w-5 h-5" />
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <div className="w-full h-2 bg-neutral-100 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-neutral-900 rounded-full transition-all duration-300"
                            style={{
                              width:
                                overallStats.consistencyPercent > 0
                                  ? `${Math.max(4, overallStats.consistencyPercent)}%`
                                  : '0%',
                            }}
                          />
                        </div>
                        <div className="flex items-center justify-between gap-2 text-[11px] text-neutral-400 tabular-nums">
                          <span className="truncate">
                            {overallStats.sessionCount > 0
                              ? `میانگین نشست: ${formatDurationPersian(overallStats.averageSessionMinutes)}`
                              : 'پس از ثبت مطالعه محاسبه می‌شود'}
                          </span>
                          {overallStats.totalSpanDays > 0 && (
                            <span className="shrink-0 font-semibold text-neutral-600">
                              پایداری {overallStats.consistencyPercent}%
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <StudyStreakCard
                      streak={studyStreak}
                      className="sm:col-span-2 lg:col-span-1"
                    />
                  </div>

                  {/* Personal Records Showcase (6 Practical Records) */}
                  <section aria-labelledby="heading-all-records" className="space-y-3">
                    <div className="flex items-baseline justify-between gap-2 px-1">
                      <h2
                        id="heading-all-records"
                        className="text-sm sm:text-base font-extrabold text-neutral-900"
                      >
                        رکوردهای مطالعه
                      </h2>
                      <span className="text-[11px] text-neutral-500">
                        بهترین عملکردهای ثبت‌شده در کل دوره
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 items-stretch">
                      {/* Record 1: Best Single Day */}
                      <div className="bg-white rounded-3xl shadow-[0_10px_26px_-4px_rgba(0,0,0,0.09),0_3px_10px_-2px_rgba(0,0,0,0.05)] p-5 flex flex-col justify-between gap-3">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <span className="text-xs font-semibold text-neutral-500 block">
                              رکورد مطالعه روزانه
                            </span>
                            <div className="text-lg sm:text-xl font-extrabold text-neutral-900 tabular-nums mt-1.5">
                              {overallStats.bestDay
                                ? formatDurationPersian(overallStats.bestDay.minutes)
                                : '0 دقیقه'}
                            </div>
                          </div>
                          <div className="w-10 h-10 rounded-2xl bg-neutral-900 text-white flex items-center justify-center shrink-0">
                            <Trophy className="w-4 h-4" />
                          </div>
                        </div>
                        <span className="text-[11px] text-neutral-400 tabular-nums truncate">
                          {overallStats.bestDay
                            ? `${overallStats.bestDay.weekdayLabel} ${overallStats.bestDay.dateLabel} · ${overallStats.bestDay.sessionCount} نشست`
                            : 'هنوز نشستی ثبت نشده است'}
                        </span>
                      </div>

                      {/* Record 2: Best Single Week */}
                      <div className="bg-white rounded-3xl shadow-[0_10px_26px_-4px_rgba(0,0,0,0.09),0_3px_10px_-2px_rgba(0,0,0,0.05)] p-5 flex flex-col justify-between gap-3">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <span className="text-xs font-semibold text-neutral-500 block">
                              رکورد مطالعه هفتگی
                            </span>
                            <div className="text-lg sm:text-xl font-extrabold text-neutral-900 tabular-nums mt-1.5">
                              {overallStats.bestWeek
                                ? formatDurationPersian(overallStats.bestWeek.minutes)
                                : '0 دقیقه'}
                            </div>
                          </div>
                          <div className="w-10 h-10 rounded-2xl bg-neutral-900 text-white flex items-center justify-center shrink-0">
                            <Award className="w-4 h-4" />
                          </div>
                        </div>
                        <span className="text-[11px] text-neutral-400 tabular-nums truncate">
                          {overallStats.bestWeek
                            ? `${overallStats.bestWeek.rangeLabel} · ${overallStats.bestWeek.activeDays} روز`
                            : 'هنوز هفته‌ای ثبت نشده است'}
                        </span>
                      </div>

                      {/* Record 3: Longest Single Session */}
                      <div className="bg-white rounded-3xl shadow-[0_10px_26px_-4px_rgba(0,0,0,0.09),0_3px_10px_-2px_rgba(0,0,0,0.05)] p-5 flex flex-col justify-between gap-3">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <span className="text-xs font-semibold text-neutral-500 block">
                              طولانی‌ترین نشست
                            </span>
                            <div className="text-lg sm:text-xl font-extrabold text-neutral-900 tabular-nums mt-1.5">
                              {overallStats.longestSession
                                ? formatDurationPersian(overallStats.longestSession.minutes)
                                : '0 دقیقه'}
                            </div>
                          </div>
                          <div className="w-10 h-10 rounded-2xl bg-neutral-900 text-white flex items-center justify-center shrink-0">
                            <Zap className="w-4 h-4" />
                          </div>
                        </div>
                        {overallStats.longestSession ? (
                          overallStats.longestSession.file && onOpenFileAtPage ? (
                            <button
                              type="button"
                              onClick={() =>
                                onOpenFileAtPage(
                                  overallStats.longestSession!.file!,
                                  overallStats.longestSession!.file!.currentPage || 1
                                )
                              }
                              className="text-[11px] text-neutral-500 hover:text-neutral-900 hover:underline tabular-nums truncate text-right cursor-pointer"
                            >
                              {overallStats.longestSession.title} ·{' '}
                              {overallStats.longestSession.dateLabel}
                            </button>
                          ) : (
                            <span className="text-[11px] text-neutral-400 tabular-nums truncate">
                              {overallStats.longestSession.title} ·{' '}
                              {overallStats.longestSession.dateLabel}
                            </span>
                          )
                        ) : (
                          <span className="text-[11px] text-neutral-400">
                            هنوز نشستی ثبت نشده است
                          </span>
                        )}
                      </div>

                      {/* Record 4: Longest Streak */}
                      <div className="bg-white rounded-3xl shadow-[0_10px_26px_-4px_rgba(0,0,0,0.09),0_3px_10px_-2px_rgba(0,0,0,0.05)] p-5 flex flex-col justify-between gap-3">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <span className="text-xs font-semibold text-neutral-500 block">
                              رکورد مطالعه پیاپی
                            </span>
                            <div className="text-lg sm:text-xl font-extrabold text-neutral-900 tabular-nums mt-1.5">
                              {overallStats.longestStreak} روز
                            </div>
                          </div>
                          <div className="w-10 h-10 rounded-2xl bg-neutral-900 text-white flex items-center justify-center shrink-0">
                            <Flame className="w-4 h-4" />
                          </div>
                        </div>
                        <span className="text-[11px] text-neutral-400 tabular-nums truncate">
                          {overallStats.longestStreakRangeLabel || 'هنوز زنجیره‌ای ثبت نشده است'}
                        </span>
                      </div>

                      {/* Record 5: Top Studied Subject */}
                      <div className="bg-white rounded-3xl shadow-[0_10px_26px_-4px_rgba(0,0,0,0.09),0_3px_10px_-2px_rgba(0,0,0,0.05)] p-5 flex flex-col justify-between gap-3">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <span className="text-xs font-semibold text-neutral-500 block">
                              پرمطالعه‌ترین درس
                            </span>
                            <div className="text-lg sm:text-xl font-extrabold text-neutral-900 truncate mt-1.5">
                              {overallStats.topSubject ? (
                                overallStats.topSubject.file && onOpenFileAtPage ? (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onOpenFileAtPage(
                                        overallStats.topSubject!.file!,
                                        overallStats.topSubject!.file!.currentPage || 1
                                      )
                                    }
                                    className="hover:underline text-right truncate max-w-full cursor-pointer"
                                  >
                                    {overallStats.topSubject.title}
                                  </button>
                                ) : (
                                  overallStats.topSubject.title
                                )
                              ) : (
                                '—'
                              )}
                            </div>
                          </div>
                          <div className="w-10 h-10 rounded-2xl bg-neutral-900 text-white flex items-center justify-center shrink-0">
                            <BookOpen className="w-4 h-4" />
                          </div>
                        </div>
                        <span className="text-[11px] text-neutral-400 tabular-nums truncate">
                          {overallStats.topSubject
                            ? `${formatDurationPersian(overallStats.topSubject.minutes)} · ${overallStats.topSubject.sharePercent}% از کل (${overallStats.topSubject.sessionCount} نشست)`
                            : 'هنوز درسی مطالعه نشده است'}
                        </span>
                      </div>

                      {/* Record 6: Most Productive Weekday */}
                      <div className="bg-white rounded-3xl shadow-[0_10px_26px_-4px_rgba(0,0,0,0.09),0_3px_10px_-2px_rgba(0,0,0,0.05)] p-5 flex flex-col justify-between gap-3">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <span className="text-xs font-semibold text-neutral-500 block">
                              پربازده‌ترین روز هفته
                            </span>
                            <div className="text-lg sm:text-xl font-extrabold text-neutral-900 mt-1.5">
                              {overallStats.peakWeekday
                                ? overallStats.peakWeekday.weekdayLabel
                                : '—'}
                            </div>
                          </div>
                          <div className="w-10 h-10 rounded-2xl bg-neutral-900 text-white flex items-center justify-center shrink-0">
                            <Target className="w-4 h-4" />
                          </div>
                        </div>
                        <span className="text-[11px] text-neutral-400 tabular-nums truncate">
                          {overallStats.peakWeekday
                            ? `${formatDurationPersian(overallStats.peakWeekday.minutes)} مجموع · ${overallStats.peakWeekday.sessionCount} نشست`
                            : 'هنوز الگوی هفتگی شکل نگرفته است'}
                        </span>
                      </div>
                    </div>
                  </section>

                  {/* 2-Column Activity Patterns: 12-Week Heatmap & Weekday Distribution */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
                    {/* 12-Week Activity Heatmap */}
                    <section className="bg-white rounded-3xl shadow-[0_12px_30px_-4px_rgba(0,0,0,0.10),0_4px_10px_-2px_rgba(0,0,0,0.06)] p-5 sm:p-6 flex flex-col justify-between gap-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h2 className="text-sm font-bold text-neutral-900">
                            نقشه فعالیت 12 هفته اخیر
                          </h2>
                          <p className="text-[11px] text-neutral-400 mt-0.5 tabular-nums">
                            {selectedHeatmapCell
                              ? `${selectedHeatmapCell.weekdayLabel} ${selectedHeatmapCell.dateLabel} · ${
                                  selectedHeatmapCell.minutes > 0
                                    ? `${formatDurationPersian(selectedHeatmapCell.minutes)} (${selectedHeatmapCell.sessionCount} نشست)`
                                    : 'بدون مطالعه'
                                }`
                              : 'برای مشاهده جزئیات، نشانگر را روی هر روز ببرید'}
                          </p>
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        {['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'].map((weekdayShort, rowIdx) => (
                          <div
                            key={weekdayShort}
                            className="grid grid-cols-[16px_repeat(12,minmax(0,1fr))] items-center gap-1 sm:gap-1.5"
                          >
                            <span className="text-[10px] font-bold text-neutral-400 text-center">
                              {weekdayShort}
                            </span>
                            {overallStats.heatmapWeeks.map((week) => {
                              const cell = week.days[rowIdx];
                              const isSelected = selectedHeatmapCell?.dayKey === cell.dayKey;

                              let levelClass = 'bg-neutral-100';
                              if (cell.isFuture) {
                                levelClass = 'bg-neutral-50 border border-dashed border-neutral-200/80';
                              } else if (cell.level === 1) {
                                levelClass = 'bg-neutral-300';
                              } else if (cell.level === 2) {
                                levelClass = 'bg-neutral-500';
                              } else if (cell.level === 3) {
                                levelClass = 'bg-neutral-700';
                              } else if (cell.level === 4) {
                                levelClass = 'bg-neutral-900';
                              }

                              return (
                                <button
                                  key={cell.dayKey}
                                  type="button"
                                  disabled={cell.isFuture}
                                  onMouseEnter={() => {
                                    if (!cell.isFuture) setSelectedHeatmapCell(cell);
                                  }}
                                  onFocus={() => {
                                    if (!cell.isFuture) setSelectedHeatmapCell(cell);
                                  }}
                                  onClick={() => {
                                    if (!cell.isFuture) {
                                      setSelectedHeatmapCell((prev) =>
                                        prev?.dayKey === cell.dayKey ? null : cell
                                      );
                                    }
                                  }}
                                  title={`${cell.weekdayLabel} ${cell.dateLabel}${
                                    cell.isFuture
                                      ? ' · پیش‌رو'
                                      : cell.minutes > 0
                                        ? ` · ${formatDurationPersian(cell.minutes)} (${cell.sessionCount} نشست)`
                                        : ' · بدون مطالعه'
                                  }`}
                                  aria-label={`${cell.weekdayLabel} ${cell.dateLabel}`}
                                  className={`w-full aspect-square rounded-[5px] transition-all ${levelClass} ${
                                    cell.isFuture ? 'cursor-default' : 'cursor-pointer hover:scale-105'
                                  } ${cell.isToday && !isSelected ? 'ring-1 ring-neutral-900/45' : ''} ${
                                    isSelected ? 'ring-2 ring-neutral-900 ring-offset-1' : ''
                                  }`}
                                />
                              );
                            })}
                          </div>
                        ))}
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-1 text-[11px] text-neutral-400 tabular-nums">
                        <span>
                          {overallStats.heatmapWeeks[0]?.days[0]?.dateLabel
                            ? `از ${overallStats.heatmapWeeks[0].days[0].dateLabel} تا امروز`
                            : '12 هفته گذشته'}
                        </span>
                        <div className="flex items-center gap-1" aria-label="راهنمای شدت مطالعه">
                          <span>کم</span>
                          <span className="w-2.5 h-2.5 rounded-[3px] bg-neutral-100 inline-block" />
                          <span className="w-2.5 h-2.5 rounded-[3px] bg-neutral-300 inline-block" />
                          <span className="w-2.5 h-2.5 rounded-[3px] bg-neutral-500 inline-block" />
                          <span className="w-2.5 h-2.5 rounded-[3px] bg-neutral-700 inline-block" />
                          <span className="w-2.5 h-2.5 rounded-[3px] bg-neutral-900 inline-block" />
                          <span>زیاد</span>
                        </div>
                      </div>
                    </section>

                    {/* Weekday Distribution (Saturday -> Friday) */}
                    <section className="bg-white rounded-3xl shadow-[0_12px_30px_-4px_rgba(0,0,0,0.10),0_4px_10px_-2px_rgba(0,0,0,0.06)] p-5 sm:p-6 flex flex-col justify-between gap-4">
                      <div className="flex items-baseline justify-between gap-2">
                        <h2 className="text-sm font-bold text-neutral-900">
                          الگوی مطالعه در روزهای هفته
                        </h2>
                        <span className="text-[11px] text-neutral-400">
                          مجموع کل از شنبه تا جمعه
                        </span>
                      </div>

                      <div className="space-y-2.5 my-auto">
                        {overallStats.weekdayDistribution.map((day) => (
                          <div
                            key={day.dayIndex}
                            className="grid grid-cols-[64px_1fr_auto] items-center gap-3 text-xs"
                          >
                            <span
                              className={`truncate ${
                                day.isPeak
                                  ? 'font-extrabold text-neutral-900'
                                  : 'font-semibold text-neutral-600'
                              }`}
                            >
                              {day.weekdayLabel}
                            </span>

                            <div className="w-full h-2.5 bg-neutral-100 rounded-full overflow-hidden">
                              <div
                                className={`h-full rounded-full transition-all duration-300 ${
                                  day.isPeak ? 'bg-neutral-900' : 'bg-neutral-500'
                                }`}
                                style={{
                                  width:
                                    day.minutes > 0
                                      ? `${Math.max(4, day.sharePercent)}%`
                                      : '0%',
                                }}
                              />
                            </div>

                            <span
                              className={`tabular-nums text-[11px] text-left min-w-[82px] ${
                                day.isPeak
                                  ? 'font-bold text-neutral-900'
                                  : 'font-medium text-neutral-500'
                              }`}
                            >
                              {day.minutes > 0
                                ? formatDurationPersian(day.minutes)
                                : '0 دقیقه'}
                            </span>
                          </div>
                        ))}
                      </div>
                    </section>
                  </div>

                  {/* 12-Week Weekly Volume Trend */}
                  <OverallWeeklyTrendChart
                    points={overallStats.weeklyTrend}
                    recentFourWeeksMinutes={overallStats.recentFourWeeksMinutes}
                    previousFourWeeksMinutes={overallStats.previousFourWeeksMinutes}
                    fourWeekDeltaPercent={overallStats.fourWeekDeltaPercent}
                  />

                  {/* 2-Column Time-of-Day Peak & Focus Quality / Category Breakdown */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
                    {/* Time of Day Peak Focus */}
                    <section className="bg-white rounded-3xl shadow-[0_12px_30px_-4px_rgba(0,0,0,0.10),0_4px_10px_-2px_rgba(0,0,0,0.06)] p-5 sm:p-6 flex flex-col justify-between gap-4">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <h2 className="text-sm font-bold text-neutral-900">
                            ساعات طلایی تمرکز در شبانه‌روز
                          </h2>
                          <p className="text-[11px] text-neutral-400 mt-0.5 tabular-nums">
                            {overallStats.peakTimeOfDay
                              ? `اوج تمرکز شما: ${overallStats.peakTimeOfDay.label} (${overallStats.peakTimeOfDay.rangeLabel})`
                              : 'توزیع زمان مطالعه بر اساس ساعت شروع نشست'}
                          </p>
                        </div>
                        <div className="w-9 h-9 rounded-2xl bg-neutral-100 text-neutral-800 flex items-center justify-center shrink-0">
                          <Sun className="w-4 h-4" />
                        </div>
                      </div>

                      <div className="space-y-3 my-auto">
                        {overallStats.timeOfDayDistribution.map((slot) => (
                          <div key={slot.key} className="space-y-1">
                            <div className="flex items-center justify-between gap-2 text-xs tabular-nums">
                              <div className="flex items-center gap-2 min-w-0">
                                <span
                                  className={
                                    slot.isPeak
                                      ? 'font-extrabold text-neutral-900'
                                      : 'font-semibold text-neutral-700'
                                  }
                                >
                                  {slot.label}
                                </span>
                                <span className="text-[11px] text-neutral-400">
                                  ({slot.rangeLabel})
                                </span>
                              </div>
                              <div className="text-[11px] shrink-0">
                                <span
                                  className={
                                    slot.isPeak
                                      ? 'font-bold text-neutral-900'
                                      : 'font-medium text-neutral-600'
                                  }
                                >
                                  {slot.minutes > 0
                                    ? formatDurationPersian(slot.minutes)
                                    : '0 دقیقه'}
                                </span>
                                {slot.sessionCount > 0 && (
                                  <span className="text-neutral-400">
                                    {' '}· {slot.sessionCount} نشست
                                  </span>
                                )}
                              </div>
                            </div>
                            <div className="w-full h-2 bg-neutral-100 rounded-full overflow-hidden">
                              <div
                                className={`h-full rounded-full transition-all duration-300 ${
                                  slot.isPeak ? 'bg-neutral-900' : 'bg-neutral-400'
                                }`}
                                style={{
                                  width:
                                    slot.minutes > 0
                                      ? `${Math.max(4, slot.sharePercent)}%`
                                      : '0%',
                                }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    </section>

                    {/* Focus Depth, Reading Coverage & Categories */}
                    <section className="bg-white rounded-3xl shadow-[0_12px_30px_-4px_rgba(0,0,0,0.10),0_4px_10px_-2px_rgba(0,0,0,0.06)] p-5 sm:p-6 flex flex-col justify-between gap-4">
                      <div className="flex items-baseline justify-between gap-2">
                        <h2 className="text-sm font-bold text-neutral-900">
                          کیفیت تمرکز و پوشش دروس
                        </h2>
                        <span className="text-[11px] text-neutral-400 tabular-nums">
                          {overallStats.studiedFilesCount} عنوان مطالعه شده
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-3 tabular-nums">
                        <div className="bg-neutral-100/75 rounded-2xl p-3.5">
                          <span className="text-[11px] text-neutral-500 block">
                            میانه مدت نشست
                          </span>
                          <span className="text-sm font-extrabold text-neutral-900 mt-1 block">
                            {formatDurationPersian(overallStats.medianSessionMinutes)}
                          </span>
                        </div>
                        <div className="bg-neutral-100/75 rounded-2xl p-3.5">
                          <span className="text-[11px] text-neutral-500 block">
                            نشست‌های عمیق (+45د)
                          </span>
                          <span className="text-sm font-extrabold text-neutral-900 mt-1 block">
                            {overallStats.deepSessionsCount} نشست
                            {overallStats.sessionCount > 0 && (
                              <span className="text-[11px] font-medium text-neutral-500 mr-1">
                                ({Math.round((overallStats.deepSessionsCount / overallStats.sessionCount) * 100)}%)
                              </span>
                            )}
                          </span>
                        </div>
                        <div className="bg-neutral-100/75 rounded-2xl p-3.5">
                          <span className="text-[11px] text-neutral-500 block">
                            فایل‌های مطالعه‌شده
                          </span>
                          <span className="text-sm font-extrabold text-neutral-900 mt-1 block">
                            {overallStats.totalLibraryFilesCount > 0
                              ? `${overallStats.studiedFilesCount} از ${overallStats.totalLibraryFilesCount}`
                              : `${overallStats.studiedFilesCount} عنوان`}
                          </span>
                        </div>
                        <div className="bg-neutral-100/75 rounded-2xl p-3.5">
                          <span className="text-[11px] text-neutral-500 block">
                            {overallStats.totalPagesAvailable > 0
                              ? 'پیشرفت کل صفحات'
                              : 'یادداشت‌های چسبان'}
                          </span>
                          <span className="text-sm font-extrabold text-neutral-900 mt-1 block">
                            {overallStats.totalPagesAvailable > 0
                              ? `${overallStats.totalPagesRead} از ${overallStats.totalPagesAvailable}`
                              : `${overallStats.totalStickyNotesCount} یادداشت`}
                          </span>
                        </div>
                      </div>

                      {overallStats.categoryShares.length > 0 && (
                        <div className="space-y-2 pt-1 border-t border-neutral-100">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-semibold text-neutral-500">
                              سهم دسته‌بندی‌ها
                            </span>
                            {selectedCategoryId !== 'all' && (
                              <button
                                type="button"
                                onClick={() => setSelectedCategoryId('all')}
                                className="text-[11px] font-medium text-neutral-500 hover:text-neutral-900 cursor-pointer transition-colors"
                              >
                                نمایش همه
                              </button>
                            )}
                          </div>
                          <div className="space-y-2">
                            {overallStats.categoryShares.slice(0, 4).map((cat) => {
                              const isActiveCat = selectedCategoryId === cat.categoryId;
                              return (
                                <button
                                  key={cat.categoryId}
                                  type="button"
                                  onClick={() =>
                                    setSelectedCategoryId((prev) =>
                                      prev === cat.categoryId ? 'all' : cat.categoryId
                                    )
                                  }
                                  className={`w-full text-right space-y-1 rounded-xl px-2 py-1 -mx-2 transition-colors cursor-pointer ${
                                    isActiveCat ? 'bg-neutral-100' : 'hover:bg-neutral-50'
                                  }`}
                                >
                                  <div className="flex items-center justify-between gap-2 text-[11px] tabular-nums">
                                    <span className="font-bold text-neutral-800 truncate">
                                      {cat.name}
                                    </span>
                                    <span className="text-neutral-500 shrink-0">
                                      {formatDurationPersian(cat.minutes)} · {cat.sharePercent}%
                                    </span>
                                  </div>
                                  <div className="w-full h-1.5 bg-neutral-100 rounded-full overflow-hidden">
                                    <div
                                      className="h-full bg-neutral-900 rounded-full"
                                      style={{
                                        width: `${Math.min(100, Math.max(4, cat.sharePercent))}%`,
                                      }}
                                    />
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </section>
                  </div>

                  <SubjectShareList
                    title="سهم هر درس از کل زمان مطالعه"
                    items={filteredOverallSubjects}
                    totalItemsCount={overallStats.subjectShares.length}
                    searchQuery={subjectQuery}
                    onSearchChange={setSubjectQuery}
                    categoryOptions={overallStats.categoryShares}
                    selectedCategoryId={selectedCategoryId}
                    onCategoryChange={setSelectedCategoryId}
                    sortBy={subjectSortBy}
                    onSortChange={setSubjectSortBy}
                    showDetailedMeta
                    emptyMessage="با ثبت اولین نشست مطالعه، سهم هر درس در کل زمان در اینجا نمایش داده می‌شود."
                    onOpenFileAtPage={onOpenFileAtPage}
                  />
                </div>
              )}
          </div>

          {(hasVisitedPlan || activeTab === 'plan') && (
            <div className={activeTab === 'plan' ? 'block' : 'hidden'}>
              <ReviewPlanTab
                sessions={sessions}
                files={files}
                categories={categories}
                isActive={activeTab === 'plan'}
                onOpenFileAtPage={onOpenFileAtPage}
              />
            </div>
          )}
        </div>
      </main>
    </div>
  );
};
