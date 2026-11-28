import { FileCategory, PomodoroSession, StudyFile, toEnglishDigits } from '../types';
import { normalizeFileName } from './fileStorage';

export interface SubjectShareItem {
  key: string;
  title: string;
  categoryId?: string;
  categoryName?: string;
  minutes: number;
  sessionCount: number;
  sharePercent: number;
  lastStudiedLabel?: string;
  lastStudiedMs?: number;
  file?: StudyFile;
}

export interface DailyStudyStats {
  dateLabel: string;
  totalMinutes: number;
  sessionCount: number;
  averageSessionMinutes: number;
  subjectShares: SubjectShareItem[];
}

export interface WeeklyDayPoint {
  dayKey: string;
  weekdayShort: string;
  weekdayLabel: string;
  dateLabel: string;
  minutes: number;
  sessionCount: number;
  isToday: boolean;
}

export interface WeeklyComparison {
  previousMinutes: number;
  previousSessions: number;
  deltaMinutes: number;
  deltaPercent: number | null;
  direction: 'up' | 'down' | 'flat' | 'insufficient';
  summaryLabel: string;
}

export interface WeeklyStudyStats {
  dateRangeLabel: string;
  totalMinutes: number;
  sessionCount: number;
  dailyPoints: WeeklyDayPoint[];
  subjectShares: SubjectShareItem[];
  comparison: WeeklyComparison;
}

export interface StreakDayStatus {
  dayKey: string;
  weekdayShort: string;
  weekdayLabel: string;
  dateLabel: string;
  studied: boolean;
  isToday: boolean;
  isFuture: boolean;
}

export interface StudyStreakStats {
  currentStreak: number;
  longestStreak: number;
  studiedToday: boolean;
  recentSevenDays: StreakDayStatus[];
}

export interface BestDayRecord {
  dayKey: string;
  weekdayLabel: string;
  dateLabel: string;
  minutes: number;
  sessionCount: number;
}

export interface BestWeekRecord {
  weekKey: string;
  rangeLabel: string;
  minutes: number;
  sessionCount: number;
  activeDays: number;
}

export interface LongestSessionRecord {
  title: string;
  minutes: number;
  dateLabel: string;
  file?: StudyFile;
}

export interface WeeklyTrendPoint {
  weekKey: string;
  shortLabel: string;
  rangeLabel: string;
  minutes: number;
  sessionCount: number;
  activeDays: number;
  isCurrentWeek: boolean;
}

export interface TimeOfDayBucket {
  key: 'morning' | 'afternoon' | 'evening' | 'night';
  label: string;
  rangeLabel: string;
  minutes: number;
  sessionCount: number;
  sharePercent: number;
  isPeak: boolean;
}

export interface CategoryShareItem {
  categoryId: string;
  name: string;
  minutes: number;
  sessionCount: number;
  fileCount: number;
  sharePercent: number;
}

export interface OverallStudyStats {
  dateRangeLabel: string;
  totalMinutes: number;
  sessionCount: number;
  activeDaysCount: number;
  totalSpanDays: number;
  consistencyPercent: number;
  goalMetDaysCount: number;
  totalStickyNotesCount: number;
  averageDailyMinutes: number;
  averageSessionMinutes: number;
  medianSessionMinutes: number;
  deepSessionsCount: number;
  studiedFilesCount: number;
  totalLibraryFilesCount: number;
  totalPagesRead: number;
  totalPagesAvailable: number;
  bestDay: BestDayRecord | null;
  bestWeek: BestWeekRecord | null;
  longestSession: LongestSessionRecord | null;
  topSubject: SubjectShareItem | null;
  peakWeekday: WeekdayDistributionItem | null;
  peakTimeOfDay: TimeOfDayBucket | null;
  weekdayDistribution: WeekdayDistributionItem[];
  timeOfDayDistribution: TimeOfDayBucket[];
  weeklyTrend: WeeklyTrendPoint[];
  recentFourWeeksMinutes: number;
  previousFourWeeksMinutes: number;
  fourWeekDeltaPercent: number | null;
  heatmapWeeks: HeatmapWeekColumn[];
  longestStreak: number;
  longestStreakRangeLabel: string;
  subjectShares: SubjectShareItem[];
  categoryShares: CategoryShareItem[];
}

export interface WeekdayDistributionItem {
  dayIndex: number;
  weekdayLabel: string;
  weekdayShort: string;
  minutes: number;
  sessionCount: number;
  sharePercent: number;
  isPeak: boolean;
}

export interface HeatmapDayCell {
  dayKey: string;
  weekdayLabel: string;
  dateLabel: string;
  minutes: number;
  sessionCount: number;
  level: 0 | 1 | 2 | 3 | 4;
  isToday: boolean;
  isFuture: boolean;
}

export interface HeatmapWeekColumn {
  weekKey: string;
  days: HeatmapDayCell[];
}

const PERSIAN_WEEKDAYS = [
  'یکشنبه',
  'دوشنبه',
  'سه‌شنبه',
  'چهارشنبه',
  'پنج‌شنبه',
  'جمعه',
  'شنبه',
];

const PERSIAN_WEEKDAY_INITIALS = ['ی', 'د', 'س', 'چ', 'پ', 'ج', 'ش'];

const PERSIAN_SHORT_DATE =
  typeof Intl !== 'undefined'
    ? new Intl.DateTimeFormat('fa-IR-u-nu-latn', { month: 'long', day: 'numeric' })
    : null;

const PERSIAN_SHORT_DATE_WITH_YEAR =
  typeof Intl !== 'undefined'
    ? new Intl.DateTimeFormat('fa-IR-u-nu-latn', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      })
    : null;

const PERSIAN_FULL_DATE =
  typeof Intl !== 'undefined'
    ? new Intl.DateTimeFormat('fa-IR-u-nu-latn', {
        weekday: 'long',
        month: 'long',
        day: 'numeric',
      })
    : null;

export function toEnDigits(value: number | string): string {
  return toEnglishDigits(value);
}

export function formatDurationPersian(totalMinutes: number): string {
  const safe = Math.max(0, Math.round(totalMinutes));
  if (safe === 0) return '0 دقیقه';
  const hours = Math.floor(safe / 60);
  const mins = safe % 60;
  if (hours === 0) return `${mins} دقیقه`;
  if (mins === 0) return `${hours} ساعت`;
  return `${hours} ساعت و ${mins} دقیقه`;
}

export function formatCompactMinutesPersian(totalMinutes: number): string {
  const safe = Math.max(0, Math.round(totalMinutes));
  if (safe === 0) return '0';
  const hours = Math.floor(safe / 60);
  const mins = safe % 60;
  if (hours === 0) return `${mins}د`;
  if (mins === 0) return `${hours}س`;
  return `${hours}س ${mins}د`;
}

export function toLocalDayKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function startOfLocalDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export function cleanLessonTitle(name: string): string {
  const cleaned = (name || '')
    .replace(/\.(pdf|txt|md|json)$/i, '')
    .trim();
  return cleaned || 'مطالعه آزاد';
}

/**
 * Strictly includes ONLY study sessions (file-study / app-usage)
 * and excludes all Pomodoro timer sessions (focus / short-break / long-break).
 */
export function isStudySession(session: PomodoroSession): boolean {
  if (!session || typeof session.durationMinutes !== 'number' || session.durationMinutes <= 0) {
    return false;
  }
  if (session.source === 'pomodoro') return false;
  const t = String(session.type || '').toLowerCase();
  if (t === 'focus' || t === 'short-break' || t === 'long-break') return false;
  return (
    t === 'file-study' ||
    t === 'app-usage' ||
    session.source === 'file' ||
    session.source === 'app'
  );
}

export function getSessionTimestampMs(session: PomodoroSession): number {
  if (typeof session.createdAt === 'number' && Number.isFinite(session.createdAt) && session.createdAt > 0) {
    return session.createdAt;
  }
  if (session.timestamp) {
    const parsed = Date.parse(session.timestamp);
    if (!Number.isNaN(parsed) && parsed > 0) return parsed;
  }
  const idNum = Number(String(session.id || '').replace(/^study-/, ''));
  if (Number.isFinite(idNum) && idNum > 1000000000000) return idNum;
  return 0;
}

function formatShortDate(date: Date): string {
  if (PERSIAN_SHORT_DATE) {
    return toEnglishDigits(PERSIAN_SHORT_DATE.format(date));
  }
  return toEnglishDigits(date.toLocaleDateString('fa-IR-u-nu-latn'));
}

function formatSmartShortDate(date: Date, referenceYear: number): string {
  if (date.getFullYear() !== referenceYear && PERSIAN_SHORT_DATE_WITH_YEAR) {
    return toEnglishDigits(PERSIAN_SHORT_DATE_WITH_YEAR.format(date));
  }
  return formatShortDate(date);
}

function formatFullDate(date: Date): string {
  if (PERSIAN_FULL_DATE) {
    return toEnglishDigits(PERSIAN_FULL_DATE.format(date));
  }
  return toEnglishDigits(date.toLocaleDateString('fa-IR-u-nu-latn'));
}

function buildSubjectShares(
  studySessions: PomodoroSession[],
  files: StudyFile[],
  categories: FileCategory[],
  totalMinutes: number,
  referenceYear: number = new Date().getFullYear()
): SubjectShareItem[] {
  if (studySessions.length === 0 || totalMinutes <= 0) return [];

  const fileByNormalizedName = new Map<string, StudyFile>();
  for (const f of files) {
    fileByNormalizedName.set(normalizeFileName(f.name), f);
  }

  const categoryById = new Map<string, FileCategory>();
  for (const c of categories) {
    categoryById.set(c.id, c);
  }

  const grouped = new Map<
    string,
    {
      title: string;
      categoryId?: string;
      categoryName?: string;
      minutes: number;
      sessionCount: number;
      lastMs: number;
      file?: StudyFile;
    }
  >();

  for (const s of studySessions) {
    const rawFileName = (s.fileName || '').trim();
    const key = rawFileName ? `file::${normalizeFileName(rawFileName)}` : 'general::study';
    const matchedFile = rawFileName ? fileByNormalizedName.get(normalizeFileName(rawFileName)) : undefined;
    const categoryId = matchedFile?.category || undefined;
    const categoryName = categoryId ? categoryById.get(categoryId)?.name : undefined;
    const title = rawFileName ? cleanLessonTitle(rawFileName) : 'مطالعه آزاد و یادداشت';
    const ms = getSessionTimestampMs(s);

    const existing = grouped.get(key);
    if (existing) {
      existing.minutes += Math.max(0, s.durationMinutes);
      existing.sessionCount += 1;
      if (ms > existing.lastMs) existing.lastMs = ms;
      if (!existing.file && matchedFile) existing.file = matchedFile;
      if (!existing.categoryId && categoryId) existing.categoryId = categoryId;
      if (!existing.categoryName && categoryName) existing.categoryName = categoryName;
    } else {
      grouped.set(key, {
        title,
        categoryId,
        categoryName,
        minutes: Math.max(0, s.durationMinutes),
        sessionCount: 1,
        lastMs: ms,
        file: matchedFile,
      });
    }
  }

  return Array.from(grouped.entries())
    .map(([key, item]) => ({
      key,
      title: item.title,
      categoryId: item.categoryId,
      categoryName: item.categoryName,
      minutes: Math.round(item.minutes),
      sessionCount: item.sessionCount,
      sharePercent: Math.max(1, Math.round((item.minutes / totalMinutes) * 100)),
      lastStudiedLabel:
        item.lastMs > 0 ? formatSmartShortDate(new Date(item.lastMs), referenceYear) : undefined,
      lastStudiedMs: item.lastMs,
      file: item.file,
    }))
    .filter((item) => item.minutes > 0)
    .sort((a, b) => b.minutes - a.minutes || b.sessionCount - a.sessionCount);
}

export function computeDailyStudyStats(
  sessions: PomodoroSession[],
  files: StudyFile[],
  categories: FileCategory[],
  now: Date = new Date()
): DailyStudyStats {
  const todayKey = toLocalDayKey(now);
  const todaySessions = sessions.filter((s) => {
    if (!isStudySession(s)) return false;
    const ms = getSessionTimestampMs(s);
    if (ms <= 0) return false;
    return toLocalDayKey(new Date(ms)) === todayKey;
  });

  const totalMinutes = Math.round(
    todaySessions.reduce((acc, s) => acc + Math.max(0, s.durationMinutes), 0)
  );
  const sessionCount = todaySessions.length;
  const averageSessionMinutes = sessionCount > 0 ? Math.round(totalMinutes / sessionCount) : 0;

  return {
    dateLabel: formatFullDate(now),
    totalMinutes,
    sessionCount,
    averageSessionMinutes,
    subjectShares: buildSubjectShares(todaySessions, files, categories, totalMinutes),
  };
}

export function computeWeeklyStudyStats(
  sessions: PomodoroSession[],
  files: StudyFile[],
  categories: FileCategory[],
  now: Date = new Date()
): WeeklyStudyStats {
  const todayStart = startOfLocalDay(now);
  const y = todayStart.getFullYear();
  const m = todayStart.getMonth();
  const d0 = todayStart.getDate();

  const currentWindowStart = new Date(y, m, d0 - 6);
  const prevWindowStart = new Date(y, m, d0 - 13);
  const tomorrowStart = new Date(y, m, d0 + 1);

  const dayBuckets = new Map<string, { minutes: number; sessionCount: number }>();
  const dailyPoints: WeeklyDayPoint[] = [];

  for (let offset = 6; offset >= 0; offset -= 1) {
    const d = new Date(y, m, d0 - offset);
    const key = toLocalDayKey(d);
    dayBuckets.set(key, { minutes: 0, sessionCount: 0 });
    const weekday = PERSIAN_WEEKDAYS[d.getDay()];
    dailyPoints.push({
      dayKey: key,
      weekdayShort: offset === 0 ? 'امروز' : weekday,
      weekdayLabel: weekday,
      dateLabel: formatShortDate(d),
      minutes: 0,
      sessionCount: 0,
      isToday: offset === 0,
    });
  }

  const currentWeekSessions: PomodoroSession[] = [];
  let previousMinutes = 0;
  let previousSessions = 0;

  const currentStartMs = currentWindowStart.getTime();
  const prevStartMs = prevWindowStart.getTime();
  const tomorrowStartMs = tomorrowStart.getTime();

  for (const s of sessions) {
    if (!isStudySession(s)) continue;
    const ms = getSessionTimestampMs(s);
    if (ms <= 0 || ms >= tomorrowStartMs) continue;

    if (ms >= currentStartMs) {
      currentWeekSessions.push(s);
      const key = toLocalDayKey(new Date(ms));
      const bucket = dayBuckets.get(key);
      if (bucket) {
        bucket.minutes += Math.max(0, s.durationMinutes);
        bucket.sessionCount += 1;
      }
    } else if (ms >= prevStartMs) {
      previousMinutes += Math.max(0, s.durationMinutes);
      previousSessions += 1;
    }
  }

  for (const pt of dailyPoints) {
    const bucket = dayBuckets.get(pt.dayKey);
    if (bucket) {
      pt.minutes = Math.round(bucket.minutes);
      pt.sessionCount = bucket.sessionCount;
    }
  }

  const totalMinutes = Math.round(
    currentWeekSessions.reduce((acc, s) => acc + Math.max(0, s.durationMinutes), 0)
  );
  const sessionCount = currentWeekSessions.length;
  previousMinutes = Math.round(previousMinutes);

  let direction: WeeklyComparison['direction'] = 'insufficient';
  let deltaPercent: number | null = null;
  const deltaMinutes = totalMinutes - previousMinutes;
  let summaryLabel = 'هفته قبل نشستی ثبت نشده است';

  if (previousMinutes > 0) {
    deltaPercent = Math.round((Math.abs(deltaMinutes) / previousMinutes) * 100);
    if (deltaMinutes > 0) {
      direction = 'up';
      summaryLabel = `${deltaPercent}% بیشتر از هفته قبل`;
    } else if (deltaMinutes < 0) {
      direction = 'down';
      summaryLabel = `${deltaPercent}% کمتر از هفته قبل`;
    } else {
      direction = 'flat';
      summaryLabel = 'برابر با هفته قبل';
    }
  } else if (totalMinutes > 0) {
    direction = 'insufficient';
    summaryLabel = 'نخستین هفته دارای نشست مطالعه';
  }

  return {
    dateRangeLabel: `${formatShortDate(currentWindowStart)} تا ${formatShortDate(todayStart)}`,
    totalMinutes,
    sessionCount,
    dailyPoints,
    subjectShares: buildSubjectShares(currentWeekSessions, files, categories, totalMinutes),
    comparison: {
      previousMinutes,
      previousSessions,
      deltaMinutes,
      deltaPercent,
      direction,
      summaryLabel,
    },
  };
}

export function computeStudyStreak(
  sessions: PomodoroSession[],
  now: Date = new Date()
): StudyStreakStats {
  const studiedDays = new Set<string>();

  for (const s of sessions) {
    if (!isStudySession(s)) continue;
    const ms = getSessionTimestampMs(s);
    if (ms <= 0) continue;
    studiedDays.add(toLocalDayKey(new Date(ms)));
  }

  const todayStart = startOfLocalDay(now);
  const y = todayStart.getFullYear();
  const m = todayStart.getMonth();
  const d0 = todayStart.getDate();

  const todayKey = toLocalDayKey(todayStart);
  const studiedToday = studiedDays.has(todayKey);

  const daysSinceSaturday = (todayStart.getDay() + 1) % 7;
  const recentSevenDays: StreakDayStatus[] = [];
  for (let i = 0; i < 7; i += 1) {
    const d = new Date(y, m, d0 - daysSinceSaturday + i);
    const dayKey = toLocalDayKey(d);
    const dayIndex = d.getDay();
    recentSevenDays.push({
      dayKey,
      weekdayShort: PERSIAN_WEEKDAY_INITIALS[dayIndex],
      weekdayLabel: PERSIAN_WEEKDAYS[dayIndex],
      dateLabel: formatShortDate(d),
      studied: studiedDays.has(dayKey),
      isToday: i === daysSinceSaturday,
      isFuture: i > daysSinceSaturday,
    });
  }

  let longestStreak = 0;
  if (studiedDays.size > 0) {
    const sortedDayMs = Array.from(studiedDays)
      .map((key) => {
        const [yy, mm, dd] = key.split('-').map(Number);
        return new Date(yy, mm - 1, dd).getTime();
      })
      .sort((a, b) => a - b);

    let run = 1;
    longestStreak = 1;
    const ONE_DAY_MS = 24 * 60 * 60 * 1000;
    for (let i = 1; i < sortedDayMs.length; i += 1) {
      const diffDays = Math.round((sortedDayMs[i] - sortedDayMs[i - 1]) / ONE_DAY_MS);
      if (diffDays === 1) {
        run += 1;
        if (run > longestStreak) longestStreak = run;
      } else if (diffDays > 1) {
        run = 1;
      }
    }
  }

  const yesterdayKey = toLocalDayKey(new Date(y, m, d0 - 1));
  if (!studiedToday && !studiedDays.has(yesterdayKey)) {
    return { currentStreak: 0, longestStreak, studiedToday: false, recentSevenDays };
  }

  let offset = studiedToday ? 0 : 1;
  let currentStreak = 0;

  while (studiedDays.has(toLocalDayKey(new Date(y, m, d0 - offset)))) {
    currentStreak += 1;
    offset += 1;
  }

  return {
    currentStreak,
    longestStreak: Math.max(longestStreak, currentStreak),
    studiedToday,
    recentSevenDays,
  };
}

const PERSIAN_WEEKDAY_ORDER = [6, 0, 1, 2, 3, 4, 5]; // شنبه تا جمعه

function buildEmptyHeatmapWeeks(now: Date): HeatmapWeekColumn[] {
  const todayStart = startOfLocalDay(now);
  const y = todayStart.getFullYear();
  const m = todayStart.getMonth();
  const d0 = todayStart.getDate();
  const daysSinceSaturday = (todayStart.getDay() + 1) % 7;
  const currentWeekSat = new Date(y, m, d0 - daysSinceSaturday);
  const firstWeekSat = new Date(
    currentWeekSat.getFullYear(),
    currentWeekSat.getMonth(),
    currentWeekSat.getDate() - 11 * 7
  );
  const todayKey = toLocalDayKey(todayStart);
  const todayMs = todayStart.getTime();
  const referenceYear = now.getFullYear();

  const weeks: HeatmapWeekColumn[] = [];
  for (let w = 0; w < 12; w += 1) {
    const weekStart = new Date(
      firstWeekSat.getFullYear(),
      firstWeekSat.getMonth(),
      firstWeekSat.getDate() + w * 7
    );
    const days: HeatmapDayCell[] = [];
    for (let i = 0; i < 7; i += 1) {
      const d = new Date(
        weekStart.getFullYear(),
        weekStart.getMonth(),
        weekStart.getDate() + i
      );
      const dayKey = toLocalDayKey(d);
      days.push({
        dayKey,
        weekdayLabel: PERSIAN_WEEKDAYS[d.getDay()],
        dateLabel: formatSmartShortDate(d, referenceYear),
        minutes: 0,
        sessionCount: 0,
        level: 0,
        isToday: dayKey === todayKey,
        isFuture: d.getTime() > todayMs,
      });
    }
    weeks.push({ weekKey: toLocalDayKey(weekStart), days });
  }
  return weeks;
}

export function computeOverallStudyStats(
  sessions: PomodoroSession[],
  files: StudyFile[],
  categories: FileCategory[],
  dailyGoalMinutes: number = 240,
  now: Date = new Date()
): OverallStudyStats {
  const referenceYear = now.getFullYear();
  const totalStickyNotesCount = files.reduce(
    (acc, f) => acc + (f.stickyNotes?.length || 0),
    0
  );
  let totalPagesRead = 0;
  let totalPagesAvailable = 0;
  for (const f of files) {
    if (typeof f.pageCount === 'number' && f.pageCount > 0) {
      totalPagesAvailable += f.pageCount;
      const cur = typeof f.currentPage === 'number' && f.currentPage > 0 ? f.currentPage : 0;
      totalPagesRead += Math.min(f.pageCount, cur);
    }
  }

  const validSessions: { session: PomodoroSession; ms: number; date: Date; dayKey: string }[] = [];

  for (const s of sessions) {
    if (!isStudySession(s)) continue;
    const ms = getSessionTimestampMs(s);
    if (ms <= 0) continue;
    const d = new Date(ms);
    validSessions.push({
      session: s,
      ms,
      date: d,
      dayKey: toLocalDayKey(d),
    });
  }

  const emptyWeekdayDist: WeekdayDistributionItem[] = PERSIAN_WEEKDAY_ORDER.map((dayIndex) => ({
    dayIndex,
    weekdayLabel: PERSIAN_WEEKDAYS[dayIndex],
    weekdayShort: PERSIAN_WEEKDAY_INITIALS[dayIndex],
    minutes: 0,
    sessionCount: 0,
    sharePercent: 0,
    isPeak: false,
  }));

  const emptyTimeOfDayDist: TimeOfDayBucket[] = [
    { key: 'morning', label: 'صبح', rangeLabel: '6 تا 12', minutes: 0, sessionCount: 0, sharePercent: 0, isPeak: false },
    { key: 'afternoon', label: 'ظهر و عصر', rangeLabel: '12 تا 18', minutes: 0, sessionCount: 0, sharePercent: 0, isPeak: false },
    { key: 'evening', label: 'شب', rangeLabel: '18 تا 24', minutes: 0, sessionCount: 0, sharePercent: 0, isPeak: false },
    { key: 'night', label: 'بامداد', rangeLabel: '0 تا 6', minutes: 0, sessionCount: 0, sharePercent: 0, isPeak: false },
  ];

  const emptyHeatmapWeeks = buildEmptyHeatmapWeeks(now);
  const emptyWeeklyTrend: WeeklyTrendPoint[] = emptyHeatmapWeeks.map((w, idx) => {
    const startDay = w.days[0];
    const endDay = w.days[6];
    return {
      weekKey: w.weekKey,
      shortLabel: startDay?.dateLabel || '',
      rangeLabel: startDay && endDay ? `${startDay.dateLabel} تا ${endDay.dateLabel}` : '',
      minutes: 0,
      sessionCount: 0,
      activeDays: 0,
      isCurrentWeek: idx === emptyHeatmapWeeks.length - 1,
    };
  });

  if (validSessions.length === 0) {
    return {
      dateRangeLabel: 'آمار و رکوردهای کل دوره مطالعه',
      totalMinutes: 0,
      sessionCount: 0,
      activeDaysCount: 0,
      totalSpanDays: 0,
      consistencyPercent: 0,
      goalMetDaysCount: 0,
      totalStickyNotesCount,
      averageDailyMinutes: 0,
      averageSessionMinutes: 0,
      medianSessionMinutes: 0,
      deepSessionsCount: 0,
      studiedFilesCount: 0,
      totalLibraryFilesCount: files.length,
      totalPagesRead,
      totalPagesAvailable,
      bestDay: null,
      bestWeek: null,
      longestSession: null,
      topSubject: null,
      peakWeekday: null,
      peakTimeOfDay: null,
      weekdayDistribution: emptyWeekdayDist,
      timeOfDayDistribution: emptyTimeOfDayDist,
      weeklyTrend: emptyWeeklyTrend,
      recentFourWeeksMinutes: 0,
      previousFourWeeksMinutes: 0,
      fourWeekDeltaPercent: null,
      heatmapWeeks: emptyHeatmapWeeks,
      longestStreak: 0,
      longestStreakRangeLabel: '',
      subjectShares: [],
      categoryShares: [],
    };
  }

  const fileByNormalizedName = new Map<string, StudyFile>();
  for (const f of files) {
    fileByNormalizedName.set(normalizeFileName(f.name), f);
  }

  const dayMap = new Map<
    string,
    { date: Date; minutes: number; sessionCount: number }
  >();
  const weekMap = new Map<
    string,
    { weekStart: Date; weekEnd: Date; minutes: number; sessionCount: number; days: Set<string> }
  >();
  const weekdayMap = new Map<number, { minutes: number; sessionCount: number }>();
  for (const idx of PERSIAN_WEEKDAY_ORDER) {
    weekdayMap.set(idx, { minutes: 0, sessionCount: 0 });
  }
  const timeOfDayMap = new Map<TimeOfDayBucket['key'], { minutes: number; sessionCount: number }>([
    ['morning', { minutes: 0, sessionCount: 0 }],
    ['afternoon', { minutes: 0, sessionCount: 0 }],
    ['evening', { minutes: 0, sessionCount: 0 }],
    ['night', { minutes: 0, sessionCount: 0 }],
  ]);

  let totalRawMinutes = 0;
  let earliestMs = Infinity;
  let deepSessionsCount = 0;
  const sessionDurations: number[] = [];
  let longestItem: { session: PomodoroSession; date: Date; minutes: number } | null = null;

  for (const entry of validSessions) {
    const mins = Math.max(0, entry.session.durationMinutes);
    totalRawMinutes += mins;
    sessionDurations.push(mins);
    if (mins >= 45) deepSessionsCount += 1;
    if (entry.ms < earliestMs) earliestMs = entry.ms;

    if (!longestItem || mins > longestItem.minutes) {
      longestItem = { session: entry.session, date: entry.date, minutes: mins };
    }

    const hour = entry.date.getHours();
    const todKey: TimeOfDayBucket['key'] =
      hour >= 6 && hour < 12
        ? 'morning'
        : hour >= 12 && hour < 18
          ? 'afternoon'
          : hour >= 18
            ? 'evening'
            : 'night';
    const todBucket = timeOfDayMap.get(todKey);
    if (todBucket) {
      todBucket.minutes += mins;
      todBucket.sessionCount += 1;
    }

    const dayIndex = entry.date.getDay();
    const wBucket = weekdayMap.get(dayIndex);
    if (wBucket) {
      wBucket.minutes += mins;
      wBucket.sessionCount += 1;
    }

    const dayStart = startOfLocalDay(entry.date);
    const existingDay = dayMap.get(entry.dayKey);
    if (existingDay) {
      existingDay.minutes += mins;
      existingDay.sessionCount += 1;
    } else {
      dayMap.set(entry.dayKey, {
        date: dayStart,
        minutes: mins,
        sessionCount: 1,
      });
    }

    // Group into Saturday-to-Friday Persian calendar week
    const daysSinceSaturday = (dayStart.getDay() + 1) % 7;
    const weekStart = new Date(
      dayStart.getFullYear(),
      dayStart.getMonth(),
      dayStart.getDate() - daysSinceSaturday
    );
    const weekKey = toLocalDayKey(weekStart);
    const existingWeek = weekMap.get(weekKey);
    if (existingWeek) {
      existingWeek.minutes += mins;
      existingWeek.sessionCount += 1;
      existingWeek.days.add(entry.dayKey);
    } else {
      const weekEnd = new Date(
        weekStart.getFullYear(),
        weekStart.getMonth(),
        weekStart.getDate() + 6
      );
      weekMap.set(weekKey, {
        weekStart,
        weekEnd,
        minutes: mins,
        sessionCount: 1,
        days: new Set([entry.dayKey]),
      });
    }
  }

  sessionDurations.sort((a, b) => a - b);
  const midIdx = Math.floor(sessionDurations.length / 2);
  const medianSessionMinutes =
    sessionDurations.length === 0
      ? 0
      : sessionDurations.length % 2 === 1
        ? Math.round(sessionDurations[midIdx])
        : Math.round((sessionDurations[midIdx - 1] + sessionDurations[midIdx]) / 2);

  const totalMinutes = Math.round(totalRawMinutes);
  const sessionCount = validSessions.length;
  const activeDaysCount = dayMap.size;
  const averageDailyMinutes = activeDaysCount > 0 ? Math.round(totalMinutes / activeDaysCount) : 0;
  const averageSessionMinutes = sessionCount > 0 ? Math.round(totalMinutes / sessionCount) : 0;

  const firstDayStart = startOfLocalDay(new Date(earliestMs));
  const todayStart = startOfLocalDay(now);
  const ONE_DAY_MS = 24 * 60 * 60 * 1000;
  const totalSpanDays = Math.max(
    1,
    Math.round((todayStart.getTime() - firstDayStart.getTime()) / ONE_DAY_MS) + 1
  );
  const consistencyPercent = Math.min(
    100,
    Math.round((activeDaysCount / totalSpanDays) * 100)
  );

  let bestDay: BestDayRecord | null = null;
  let goalMetDaysCount = 0;
  const safeGoal = Math.max(15, dailyGoalMinutes);

  for (const [dayKey, day] of dayMap.entries()) {
    const rounded = Math.round(day.minutes);
    if (rounded >= safeGoal) {
      goalMetDaysCount += 1;
    }
    if (
      !bestDay ||
      rounded > bestDay.minutes ||
      (rounded === bestDay.minutes && dayKey > bestDay.dayKey)
    ) {
      bestDay = {
        dayKey,
        weekdayLabel: PERSIAN_WEEKDAYS[day.date.getDay()],
        dateLabel: formatSmartShortDate(day.date, referenceYear),
        minutes: rounded,
        sessionCount: day.sessionCount,
      };
    }
  }

  let bestWeek: BestWeekRecord | null = null;
  for (const [weekKey, week] of weekMap.entries()) {
    const rounded = Math.round(week.minutes);
    if (
      !bestWeek ||
      rounded > bestWeek.minutes ||
      (rounded === bestWeek.minutes && weekKey > bestWeek.weekKey)
    ) {
      bestWeek = {
        weekKey,
        rangeLabel: `${formatSmartShortDate(week.weekStart, referenceYear)} تا ${formatSmartShortDate(week.weekEnd, referenceYear)}`,
        minutes: rounded,
        sessionCount: week.sessionCount,
        activeDays: week.days.size,
      };
    }
  }

  let longestSession: LongestSessionRecord | null = null;
  if (longestItem && Math.round(longestItem.minutes) > 0) {
    const rawFileName = (longestItem.session.fileName || '').trim();
    const matchedFile = rawFileName
      ? fileByNormalizedName.get(normalizeFileName(rawFileName))
      : undefined;
    longestSession = {
      title: rawFileName ? cleanLessonTitle(rawFileName) : 'مطالعه آزاد و یادداشت',
      minutes: Math.round(longestItem.minutes),
      dateLabel: formatSmartShortDate(longestItem.date, referenceYear),
      file: matchedFile,
    };
  }

  // Weekday distribution (Saturday..Friday)
  let maxWeekdayMinutes = 0;
  let peakDayIndex = -1;
  for (const idx of PERSIAN_WEEKDAY_ORDER) {
    const mins = Math.round(weekdayMap.get(idx)?.minutes || 0);
    if (mins > maxWeekdayMinutes) {
      maxWeekdayMinutes = mins;
      peakDayIndex = idx;
    }
  }

  const weekdayDistribution: WeekdayDistributionItem[] = PERSIAN_WEEKDAY_ORDER.map((dayIndex) => {
    const bucket = weekdayMap.get(dayIndex)!;
    const mins = Math.round(bucket.minutes);
    return {
      dayIndex,
      weekdayLabel: PERSIAN_WEEKDAYS[dayIndex],
      weekdayShort: PERSIAN_WEEKDAY_INITIALS[dayIndex],
      minutes: mins,
      sessionCount: bucket.sessionCount,
      sharePercent: maxWeekdayMinutes > 0 ? Math.round((mins / maxWeekdayMinutes) * 100) : 0,
      isPeak: maxWeekdayMinutes > 0 && dayIndex === peakDayIndex,
    };
  });

  const peakWeekday =
    weekdayDistribution.find((d) => d.isPeak) || null;

  // Time-of-day distribution
  const todDefs: { key: TimeOfDayBucket['key']; label: string; rangeLabel: string }[] = [
    { key: 'morning', label: 'صبح', rangeLabel: '6 تا 12' },
    { key: 'afternoon', label: 'ظهر و عصر', rangeLabel: '12 تا 18' },
    { key: 'evening', label: 'شب', rangeLabel: '18 تا 24' },
    { key: 'night', label: 'بامداد', rangeLabel: '0 تا 6' },
  ];
  let maxTodMinutes = 0;
  let peakTodKey: TimeOfDayBucket['key'] | null = null;
  for (const def of todDefs) {
    const mins = Math.round(timeOfDayMap.get(def.key)?.minutes || 0);
    if (mins > maxTodMinutes) {
      maxTodMinutes = mins;
      peakTodKey = def.key;
    }
  }
  const timeOfDayDistribution: TimeOfDayBucket[] = todDefs.map((def) => {
    const bucket = timeOfDayMap.get(def.key)!;
    const mins = Math.round(bucket.minutes);
    return {
      key: def.key,
      label: def.label,
      rangeLabel: def.rangeLabel,
      minutes: mins,
      sessionCount: bucket.sessionCount,
      sharePercent: maxTodMinutes > 0 ? Math.round((mins / maxTodMinutes) * 100) : 0,
      isPeak: maxTodMinutes > 0 && def.key === peakTodKey,
    };
  });
  const peakTimeOfDay = timeOfDayDistribution.find((t) => t.isPeak) || null;

  // 12-week activity heatmap + 12-week volume trend
  const heatmapWeeks = buildEmptyHeatmapWeeks(now);
  const scaleRef = Math.max(60, bestDay?.minutes || safeGoal, safeGoal);
  const weeklyTrend: WeeklyTrendPoint[] = [];

  for (let wIdx = 0; wIdx < heatmapWeeks.length; wIdx += 1) {
    const week = heatmapWeeks[wIdx];
    let weekMins = 0;
    let weekSessions = 0;
    let weekActiveDays = 0;

    for (const cell of week.days) {
      if (cell.isFuture) continue;
      const dayEntry = dayMap.get(cell.dayKey);
      if (dayEntry) {
        const mins = Math.round(dayEntry.minutes);
        cell.minutes = mins;
        cell.sessionCount = dayEntry.sessionCount;
        weekMins += mins;
        weekSessions += dayEntry.sessionCount;
        if (mins > 0) {
          weekActiveDays += 1;
          const ratio = mins / scaleRef;
          if (ratio >= 0.75) cell.level = 4;
          else if (ratio >= 0.45) cell.level = 3;
          else if (ratio >= 0.2) cell.level = 2;
          else cell.level = 1;
        }
      }
    }

    const startDay = week.days[0];
    const endDay = week.days[6];
    weeklyTrend.push({
      weekKey: week.weekKey,
      shortLabel: startDay?.dateLabel || '',
      rangeLabel: startDay && endDay ? `${startDay.dateLabel} تا ${endDay.dateLabel}` : '',
      minutes: weekMins,
      sessionCount: weekSessions,
      activeDays: weekActiveDays,
      isCurrentWeek: wIdx === heatmapWeeks.length - 1,
    });
  }

  const recentFourWeeksMinutes = weeklyTrend
    .slice(8, 12)
    .reduce((acc, w) => acc + w.minutes, 0);
  const previousFourWeeksMinutes = weeklyTrend
    .slice(4, 8)
    .reduce((acc, w) => acc + w.minutes, 0);
  const fourWeekDeltaPercent =
    previousFourWeeksMinutes > 0
      ? Math.round(
          ((recentFourWeeksMinutes - previousFourWeeksMinutes) / previousFourWeeksMinutes) * 100
        )
      : null;

  // Compute longest streak with exact start/end date range
  const sortedDays = Array.from(dayMap.entries())
    .map(([key, val]) => ({ key, ms: val.date.getTime(), date: val.date }))
    .sort((a, b) => a.ms - b.ms);

  let longestStreak = 0;
  let longestStreakRangeLabel = '';
  if (sortedDays.length > 0) {
    let run = 1;
    let runStart = sortedDays[0].date;
    let bestStart = sortedDays[0].date;
    let bestEnd = sortedDays[0].date;
    longestStreak = 1;

    for (let i = 1; i < sortedDays.length; i += 1) {
      const diffDays = Math.round((sortedDays[i].ms - sortedDays[i - 1].ms) / ONE_DAY_MS);
      if (diffDays === 1) {
        run += 1;
        if (run >= longestStreak) {
          longestStreak = run;
          bestStart = runStart;
          bestEnd = sortedDays[i].date;
        }
      } else if (diffDays > 1) {
        run = 1;
        runStart = sortedDays[i].date;
      }
    }

    longestStreakRangeLabel =
      longestStreak === 1
        ? formatSmartShortDate(bestStart, referenceYear)
        : `از ${formatSmartShortDate(bestStart, referenceYear)} تا ${formatSmartShortDate(bestEnd, referenceYear)}`;
  }

  const subjectShares = buildSubjectShares(
    validSessions.map((v) => v.session),
    files,
    categories,
    totalMinutes,
    referenceYear
  );
  const topSubject = subjectShares.length > 0 ? subjectShares[0] : null;

  // Group subjects by category
  const catMap = new Map<
    string,
    { name: string; minutes: number; sessionCount: number; fileCount: number }
  >();
  for (const subj of subjectShares) {
    const catId = subj.categoryId || '__uncategorized__';
    const catName = subj.categoryName || 'سایر / بدون دسته‌بندی';
    const existing = catMap.get(catId);
    if (existing) {
      existing.minutes += subj.minutes;
      existing.sessionCount += subj.sessionCount;
      existing.fileCount += 1;
    } else {
      catMap.set(catId, {
        name: catName,
        minutes: subj.minutes,
        sessionCount: subj.sessionCount,
        fileCount: 1,
      });
    }
  }
  const categoryShares: CategoryShareItem[] = Array.from(catMap.entries())
    .map(([categoryId, item]) => ({
      categoryId,
      name: item.name,
      minutes: item.minutes,
      sessionCount: item.sessionCount,
      fileCount: item.fileCount,
      sharePercent: totalMinutes > 0 ? Math.max(1, Math.round((item.minutes / totalMinutes) * 100)) : 0,
    }))
    .sort((a, b) => b.minutes - a.minutes);

  const dateRangeLabel = `از ${formatSmartShortDate(firstDayStart, referenceYear)} تا امروز · ${activeDaysCount} روز فعال`;

  return {
    dateRangeLabel,
    totalMinutes,
    sessionCount,
    activeDaysCount,
    totalSpanDays,
    consistencyPercent,
    goalMetDaysCount,
    totalStickyNotesCount,
    averageDailyMinutes,
    averageSessionMinutes,
    medianSessionMinutes,
    deepSessionsCount,
    studiedFilesCount: subjectShares.filter((s) => Boolean(s.file)).length,
    totalLibraryFilesCount: files.length,
    totalPagesRead,
    totalPagesAvailable,
    bestDay,
    bestWeek,
    longestSession,
    topSubject,
    peakWeekday,
    peakTimeOfDay,
    weekdayDistribution,
    timeOfDayDistribution,
    weeklyTrend,
    recentFourWeeksMinutes,
    previousFourWeeksMinutes,
    fourWeekDeltaPercent,
    heatmapWeeks,
    longestStreak,
    longestStreakRangeLabel,
    subjectShares,
    categoryShares,
  };
}
