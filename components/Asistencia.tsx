import React, { useState, useEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import { supabase } from '../lib/supabase';
import { useCongregation } from '../lib/CongregationContext';
import {
  Save,
  Calendar,
  Users,
  ChevronLeft,
  ChevronRight,
  Bell,
  BellRing,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Edit3,
  ChevronDown,
  ChevronUp,
  Volume2,
  Smartphone,
  FileText,
  Download,
  BarChart3,
  Copy,
  Printer,
  Table as TableIcon,
  LayoutList,
  X,
  Check,
  Sparkles,
  Info,
  ArrowLeftRight,
} from 'lucide-react';
import {
  AttendanceAlarmConfig,
  DEFAULT_ALARM_CONFIG,
  getMonthWeeksInfo,
  checkAttendanceAlarmStatus,
  playAttendanceAlarmSound,
  requestAppNotificationPermission,
  DAYS_OF_WEEK,
} from '../lib/attendanceAlarmService';
import { DocumentPreviewModal, DocumentPreviewVariant } from './congregation/DocumentPreviewModal';
import { printHtmlDocument } from './congregation/printUtils';
import {
  AttendanceReportPreset,
  MonthWeeksMap,
  WEEK_KEYS,
  cleanAttendanceNumeric,
  parseAttendanceMonthWeeks,
  shiftYearMonth,
  formatMonthLabel,
  getServiceYearFromMonth,
  getMonthsForPreset,
  computeMonthAttendanceSummary,
  buildAttendanceMonthPdfPages,
  buildAttendanceRangePdfPages,
  exportAttendanceCsv,
  buildAttendanceTextSummary,
} from './congregation/attendanceReportUtils';

interface AsistenciaProps {
  isReadOnly?: boolean;
  onNavigateToConfig?: () => void;
}

export interface MonthlyAttendance {
  weeks: MonthWeeksMap;
}

const DESKTOP_BREAKPOINT = 768;
const LAYOUT_STORAGE_DESKTOP = 'asistencia_layout_desktop';
const LAYOUT_STORAGE_MOBILE = 'asistencia_layout_mobile';

const getInitialLayout = (): 'cards' | 'table' => {
  if (typeof window === 'undefined') return 'table';
  const isDesktop = window.innerWidth >= DESKTOP_BREAKPOINT;
  const key = isDesktop ? LAYOUT_STORAGE_DESKTOP : LAYOUT_STORAGE_MOBILE;
  const saved = window.localStorage.getItem(key);
  if (saved === 'table' || saved === 'cards') return saved;
  return isDesktop ? 'table' : 'cards';
};

const Asistencia: React.FC<AsistenciaProps> = ({ isReadOnly = false }) => {
  const { currentCongregation, refreshCongregations } = useCongregation();
  const currentDate = new Date();
  const defaultMonthStr = `${currentDate.getFullYear()}-${String(
    currentDate.getMonth() + 1
  ).padStart(2, '0')}`;

  const [selectedMonthStr, setSelectedMonthStr] = useState<string>(defaultMonthStr);
  const [allAttendanceMap, setAllAttendanceMap] = useState<Record<string, any>>(
    () => currentCongregation?.settings?.attendance || {}
  );
  const [attendanceData, setAttendanceData] = useState<MonthlyAttendance>({
    weeks: parseAttendanceMonthWeeks(null),
  });

  const [loading, setLoading] = useState(false);
  const [saveStatus, setSaveStatus] = useState<string>('');
  const [actionToast, setActionToast] = useState<string>('');
  const [viewLayout, setViewLayout] = useState<'cards' | 'table'>(getInitialLayout);
  const [expandedWeeks, setExpandedWeeks] = useState<Record<string, boolean>>({});

  // Reports dropdown & Center Modal
  const [showReportsMenu, setShowReportsMenu] = useState(false);
  const [showReportsModal, setShowReportsModal] = useState(false);
  const [reportPreset, setReportPreset] = useState<AttendanceReportPreset>('6m');
  const [reportServiceYear, setReportServiceYear] = useState<number>(() =>
    getServiceYearFromMonth(defaultMonthStr)
  );
  const [reportCalendarYear, setReportCalendarYear] = useState<number>(() =>
    currentDate.getFullYear()
  );
  const [customStartMonth, setCustomStartMonth] = useState<string>(() =>
    shiftYearMonth(defaultMonthStr, -5)
  );
  const [customEndMonth, setCustomEndMonth] = useState<string>(defaultMonthStr);
  const reportsMenuRef = useRef<HTMLDivElement>(null);

  // DocumentPreviewModal state
  const [previewConfig, setPreviewConfig] = useState<{
    isOpen: boolean;
    title: string;
    fileName: string;
    pagesHtml: string[];
    layoutLabel?: string;
    subtitle?: string;
    variants?: DocumentPreviewVariant[];
    activeVariantId?: string;
  }>({
    isOpen: false,
    title: '',
    fileName: '',
    pagesHtml: [],
  });

  // Alarm settings modal state
  const [showAlarmModal, setShowAlarmModal] = useState(false);
  const [alarmConfig, setAlarmConfig] = useState<AttendanceAlarmConfig>(DEFAULT_ALARM_CONFIG);
  const [savingAlarms, setSavingAlarms] = useState(false);
  const [alarmSaveSuccess, setAlarmSaveSuccess] = useState(false);
  const [notifFeedback, setNotifFeedback] = useState<string>('');

  // Input refs for keyboard spreadsheet navigation in table view
  const cellRefs = useRef<Record<string, HTMLInputElement | null>>({});

  // Keep layout synced & anchored per device breakpoint
  useEffect(() => {
    const handleResize = () => {
      const isDesktop = window.innerWidth >= DESKTOP_BREAKPOINT;
      const key = isDesktop ? LAYOUT_STORAGE_DESKTOP : LAYOUT_STORAGE_MOBILE;
      const saved = window.localStorage.getItem(key);
      if (saved === 'table' || saved === 'cards') {
        setViewLayout(saved);
      } else {
        setViewLayout(isDesktop ? 'table' : 'cards');
      }
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const handleSelectViewLayout = (layout: 'cards' | 'table') => {
    setViewLayout(layout);
    if (typeof window !== 'undefined') {
      const isDesktop = window.innerWidth >= DESKTOP_BREAKPOINT;
      const key = isDesktop ? LAYOUT_STORAGE_DESKTOP : LAYOUT_STORAGE_MOBILE;
      window.localStorage.setItem(key, layout);
    }
  };

  // Close reports dropdown on outside click
  useEffect(() => {
    if (!showReportsMenu) return;
    const onDocClick = (e: MouseEvent) => {
      if (reportsMenuRef.current && !reportsMenuRef.current.contains(e.target as Node)) {
        setShowReportsMenu(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [showReportsMenu]);

  // Load Congregation Attendance and Alarm Settings
  useEffect(() => {
    if (!currentCongregation) return;

    const localSettings = currentCongregation.settings || {};
    const localAttendance = localSettings.attendance || {};
    setAllAttendanceMap(localAttendance);
    setAttendanceData({ weeks: parseAttendanceMonthWeeks(localAttendance[selectedMonthStr]) });
    setSaveStatus('');

    if (localSettings.attendance_alarms) {
      setAlarmConfig({
        ...DEFAULT_ALARM_CONFIG,
        ...localSettings.attendance_alarms,
      });
    }

    let isMounted = true;
    const fetchFreshSettings = async () => {
      try {
        const { data } = await supabase
          .from('congregations')
          .select('settings')
          .eq('id', currentCongregation.id)
          .single();

        if (!isMounted || !data?.settings) return;
        const freshAttendance = data.settings.attendance || {};
        setAllAttendanceMap(freshAttendance);
        setAttendanceData({ weeks: parseAttendanceMonthWeeks(freshAttendance[selectedMonthStr]) });

        if (data.settings.attendance_alarms) {
          setAlarmConfig({
            ...DEFAULT_ALARM_CONFIG,
            ...data.settings.attendance_alarms,
          });
        }
      } catch (err) {
        console.error('Error fetching fresh attendance:', err);
      }
    };

    fetchFreshSettings();

    return () => {
      isMounted = false;
    };
  }, [currentCongregation?.id, selectedMonthStr]);

  // Merge currently edited month into a live attendance dictionary for instant reports/previews
  const effectiveAttendanceMap = useMemo(
    () => ({
      ...allAttendanceMap,
      [selectedMonthStr]: attendanceData.weeks,
    }),
    [allAttendanceMap, selectedMonthStr, attendanceData.weeks]
  );

  const weeksInfo = useMemo(
    () => getMonthWeeksInfo(selectedMonthStr, attendanceData.weeks),
    [selectedMonthStr, attendanceData.weeks]
  );

  const alarmStatus = useMemo(
    () => checkAttendanceAlarmStatus(alarmConfig, effectiveAttendanceMap),
    [alarmConfig, effectiveAttendanceMap]
  );

  // Month stats & previous-month comparison
  const monthSummary = useMemo(
    () => computeMonthAttendanceSummary(selectedMonthStr, attendanceData.weeks),
    [selectedMonthStr, attendanceData.weeks]
  );

  const prevMonthStr = useMemo(() => shiftYearMonth(selectedMonthStr, -1), [selectedMonthStr]);
  const prevMonthSummary = useMemo(
    () => computeMonthAttendanceSummary(prevMonthStr, effectiveAttendanceMap[prevMonthStr]),
    [prevMonthStr, effectiveAttendanceMap]
  );

  const midweekDelta =
    monthSummary.midweek.promedio > 0 && prevMonthSummary.midweek.promedio > 0
      ? monthSummary.midweek.promedio - prevMonthSummary.midweek.promedio
      : null;

  const weekendDelta =
    monthSummary.weekend.promedio > 0 && prevMonthSummary.weekend.promedio > 0
      ? monthSummary.weekend.promedio - prevMonthSummary.weekend.promedio
      : null;

  const pendingWeeksCount = weeksInfo.filter((w) => !w.isComplete && !w.isFuture).length;
  const activeMonthDisplay = formatMonthLabel(selectedMonthStr, false);

  const showTempToast = (msg: string) => {
    setActionToast(msg);
    setTimeout(() => setActionToast(''), 2600);
  };

  // Month Navigation
  const handleMonthChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.value) setSelectedMonthStr(e.target.value);
  };

  const handlePrevMonth = () => setSelectedMonthStr((prev) => shiftYearMonth(prev, -1));
  const handleNextMonth = () => setSelectedMonthStr((prev) => shiftYearMonth(prev, 1));

  const handleInputChange = (
    week: keyof MonthWeeksMap,
    type: 'midweek' | 'weekend',
    value: string
  ) => {
    if (isReadOnly) return;
    const sanitized = cleanAttendanceNumeric(value);
    setAttendanceData((prev) => ({
      ...prev,
      weeks: {
        ...prev.weeks,
        [week]: {
          ...prev.weeks[week],
          [type]: sanitized,
        },
      },
    }));
    setSaveStatus('con-cambios');
  };

  // Spreadsheet-style keyboard navigation across 2 rows x 5 weeks
  const handleTableKeyDown = (
    e: React.KeyboardEvent<HTMLInputElement>,
    rowType: 'midweek' | 'weekend',
    weekIdx: number
  ) => {
    let nextRow = rowType;
    let nextIdx = weekIdx;

    if (e.key === 'ArrowRight' || e.key === 'Enter') {
      if (e.key === 'Enter') e.preventDefault();
      if (weekIdx < 4) {
        nextIdx = weekIdx + 1;
      } else if (rowType === 'midweek') {
        nextRow = 'weekend';
        nextIdx = 0;
      } else {
        return;
      }
    } else if (e.key === 'ArrowLeft') {
      if (weekIdx > 0) {
        nextIdx = weekIdx - 1;
      } else {
        return;
      }
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (rowType === 'midweek') nextRow = 'weekend';
      else return;
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (rowType === 'weekend') nextRow = 'midweek';
      else return;
    } else {
      return;
    }

    const targetKey = `${nextRow}-week${nextIdx + 1}`;
    const targetInput = cellRefs.current[targetKey];
    if (targetInput) {
      targetInput.focus();
      targetInput.select();
    }
  };

  const toggleWeekExpansion = (weekKey: string) => {
    setExpandedWeeks((prev) => ({
      ...prev,
      [weekKey]: prev[weekKey] === undefined ? true : !prev[weekKey],
    }));
  };

  const saveAttendance = async () => {
    if (!currentCongregation || isReadOnly) return;
    setLoading(true);
    setSaveStatus('guardando');

    try {
      const { data: latestRow } = await supabase
        .from('congregations')
        .select('settings')
        .eq('id', currentCongregation.id)
        .single();

      const currentSettings = latestRow?.settings || currentCongregation.settings || {};
      const currentAttendance = currentSettings.attendance || {};
      const cleanedMonthWeeks = parseAttendanceMonthWeeks(attendanceData.weeks);

      const updatedAttendance = {
        ...currentAttendance,
        [selectedMonthStr]: cleanedMonthWeeks,
      };

      const { error } = await supabase
        .from('congregations')
        .update({
          settings: {
            ...currentSettings,
            attendance: updatedAttendance,
          },
        })
        .eq('id', currentCongregation.id);

      if (error) {
        console.error(error);
        setSaveStatus('error');
      } else {
        setAllAttendanceMap(updatedAttendance);
        await refreshCongregations();
        setSaveStatus('guardado');
        setTimeout(() => setSaveStatus(''), 2800);
      }
    } catch (e) {
      console.error(e);
      setSaveStatus('error');
    } finally {
      setLoading(false);
    }
  };

  const saveAlarmSettings = async () => {
    if (!currentCongregation || isReadOnly) return;
    setSavingAlarms(true);

    try {
      const { data: latestRow } = await supabase
        .from('congregations')
        .select('settings')
        .eq('id', currentCongregation.id)
        .single();

      const currentSettings = latestRow?.settings || currentCongregation.settings || {};
      const { error } = await supabase
        .from('congregations')
        .update({
          settings: {
            ...currentSettings,
            attendance_alarms: alarmConfig,
          },
        })
        .eq('id', currentCongregation.id);

      if (!error) {
        await refreshCongregations();
        setAlarmSaveSuccess(true);
        setTimeout(() => {
          setAlarmSaveSuccess(false);
          setShowAlarmModal(false);
        }, 1200);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setSavingAlarms(false);
    }
  };

  // --- REPORT COMPUTATIONS ---
  const reportPeriod = useMemo(
    () =>
      getMonthsForPreset(
        reportPreset,
        selectedMonthStr,
        reportServiceYear,
        reportCalendarYear,
        customStartMonth,
        customEndMonth
      ),
    [
      reportPreset,
      selectedMonthStr,
      reportServiceYear,
      reportCalendarYear,
      customStartMonth,
      customEndMonth,
    ]
  );

  const reportSummaries = useMemo(
    () =>
      reportPeriod.months.map((m) =>
        computeMonthAttendanceSummary(m, effectiveAttendanceMap[m])
      ),
    [reportPeriod.months, effectiveAttendanceMap]
  );

  const reportAggregate = useMemo(() => {
    const midTotal = reportSummaries.reduce((acc, s) => acc + s.midweek.total, 0);
    const midCount = reportSummaries.reduce((acc, s) => acc + s.midweek.count, 0);
    const wkTotal = reportSummaries.reduce((acc, s) => acc + s.weekend.total, 0);
    const wkCount = reportSummaries.reduce((acc, s) => acc + s.weekend.count, 0);
    const maxVal = reportSummaries.reduce(
      (m, s) => Math.max(m, s.midweek.promedio, s.weekend.promedio),
      0
    );
    const peakMonth = reportSummaries.reduce<typeof reportSummaries[number] | null>(
      (best, curr) => {
        if (!curr.weekend.promedio) return best;
        if (!best || curr.weekend.promedio > best.weekend.promedio) return curr;
        return best;
      },
      null
    );

    return {
      midAvg: midCount > 0 ? Math.round(midTotal / midCount) : 0,
      wkAvg: wkCount > 0 ? Math.round(wkTotal / wkCount) : 0,
      totalMeetings: midCount + wkCount,
      maxChartVal: Math.max(maxVal, 1),
      peakMonth,
    };
  }, [reportSummaries]);

  const availableServiceYears = useMemo(() => {
    const base = getServiceYearFromMonth(defaultMonthStr);
    const years = new Set<number>([base - 2, base - 1, base, base + 1]);
    Object.keys(effectiveAttendanceMap).forEach((ym) => {
      years.add(getServiceYearFromMonth(ym));
    });
    return Array.from(years).sort((a, b) => b - a);
  }, [defaultMonthStr, effectiveAttendanceMap]);

  const availableCalendarYears = useMemo(() => {
    const base = currentDate.getFullYear();
    const years = new Set<number>([base - 2, base - 1, base, base + 1]);
    Object.keys(effectiveAttendanceMap).forEach((ym) => {
      const y = parseInt(ym.split('-')[0], 10);
      if (!isNaN(y)) years.add(y);
    });
    return Array.from(years).sort((a, b) => b - a);
  }, [currentDate, effectiveAttendanceMap]);

  // --- REPORT ACTIONS ---
  const handleOpenMonthPdfPreview = () => {
    setShowReportsMenu(false);
    const congName = currentCongregation?.name || 'Congregación';
    const monthly = buildAttendanceMonthPdfPages(
      congName,
      selectedMonthStr,
      attendanceData.weeks,
      effectiveAttendanceMap
    );
    const quarterly = buildAttendanceRangePdfPages(
      congName,
      `Últimos 3 Meses (hasta ${formatMonthLabel(selectedMonthStr, true)})`,
      [
        shiftYearMonth(selectedMonthStr, -2),
        shiftYearMonth(selectedMonthStr, -1),
        selectedMonthStr,
      ],
      effectiveAttendanceMap
    );

    const variants: DocumentPreviewVariant[] = [
      {
        id: 'month',
        label: 'Mes S-3-S',
        icon: 'file',
        title: monthly.title,
        fileName: monthly.fileName,
        pages: monthly.pages,
        layoutLabel: monthly.layoutLabel,
        subtitle: monthly.subtitle,
      },
      {
        id: '3m',
        label: 'Trimestre (3m)',
        icon: 'table',
        title: quarterly.title,
        fileName: quarterly.fileName,
        pages: quarterly.pages,
        layoutLabel: quarterly.layoutLabel,
        subtitle: quarterly.subtitle,
      },
    ];

    setPreviewConfig({
      isOpen: true,
      title: monthly.title,
      fileName: monthly.fileName,
      pagesHtml: monthly.pages,
      layoutLabel: monthly.layoutLabel,
      subtitle: monthly.subtitle,
      variants,
      activeVariantId: 'month',
    });
  };

  const handleOpenRangePdfPreview = () => {
    const congName = currentCongregation?.name || 'Congregación';
    const rangeDoc = buildAttendanceRangePdfPages(
      congName,
      reportPeriod.title,
      reportPeriod.months,
      effectiveAttendanceMap
    );
    const monthDoc = buildAttendanceMonthPdfPages(
      congName,
      selectedMonthStr,
      attendanceData.weeks,
      effectiveAttendanceMap
    );

    const variants: DocumentPreviewVariant[] = [
      {
        id: 'range',
        label: 'Consolidado',
        icon: 'table',
        title: rangeDoc.title,
        fileName: rangeDoc.fileName,
        pages: rangeDoc.pages,
        layoutLabel: rangeDoc.layoutLabel,
        subtitle: rangeDoc.subtitle,
      },
      {
        id: 'month',
        label: `Mes (${formatMonthLabel(selectedMonthStr, true)})`,
        icon: 'file',
        title: monthDoc.title,
        fileName: monthDoc.fileName,
        pages: monthDoc.pages,
        layoutLabel: monthDoc.layoutLabel,
        subtitle: monthDoc.subtitle,
      },
    ];

    setPreviewConfig({
      isOpen: true,
      title: rangeDoc.title,
      fileName: rangeDoc.fileName,
      pagesHtml: rangeDoc.pages,
      layoutLabel: rangeDoc.layoutLabel,
      subtitle: rangeDoc.subtitle,
      variants,
      activeVariantId: 'range',
    });
  };

  const handlePrintRangeDirect = () => {
    const congName = currentCongregation?.name || 'Congregación';
    const doc = buildAttendanceRangePdfPages(
      congName,
      reportPeriod.title,
      reportPeriod.months,
      effectiveAttendanceMap
    );
    printHtmlDocument(doc.pages.join(''), doc.title);
  };

  const handleExportCsv = (monthsToExport: string[], label: string) => {
    setShowReportsMenu(false);
    exportAttendanceCsv(
      currentCongregation?.name || 'Congregación',
      label,
      monthsToExport,
      effectiveAttendanceMap
    );
    showTempToast('Archivo CSV descargado');
  };

  const handleCopySummary = async (monthsToCopy: string[], label: string) => {
    setShowReportsMenu(false);
    const text = buildAttendanceTextSummary(
      currentCongregation?.name || 'Congregación',
      label,
      monthsToCopy,
      effectiveAttendanceMap
    );
    try {
      await navigator.clipboard.writeText(text);
      showTempToast('Resumen copiado para WhatsApp');
    } catch {
      showTempToast('No se pudo copiar al portapapeles');
    }
  };

  return (
    <div
      className="max-w-5xl mx-auto px-3 sm:px-5 py-2 sm:py-3 animate-fade-in"
      id="asistencia_container"
    >
      {/* COMPACT ALARM BAR (ONLY WHEN DUE) */}
      {alarmStatus.hasAlarm && (
        <div className="mb-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-3.5 py-2 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-100">
          <div className="flex items-center gap-2 min-w-0">
            <BellRing className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
            <p className="text-xs font-semibold truncate">{alarmStatus.message}</p>
          </div>
          <button
            onClick={() => {
              playAttendanceAlarmSound();
              const currentWk = weeksInfo.find((w) => w.isCurrent);
              if (currentWk) {
                setExpandedWeeks((prev) => ({ ...prev, [currentWk.key]: true }));
                const targetInput =
                  cellRefs.current[
                    `${
                      alarmStatus.targetMeeting === 'weekend' ? 'weekend' : 'midweek'
                    }-${currentWk.key}`
                  ];
                if (targetInput) {
                  targetInput.focus();
                  targetInput.select();
                }
              }
            }}
            className="px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shrink-0 cursor-pointer flex items-center justify-center gap-1 transition-colors"
          >
            <Sparkles className="w-3 h-3" />
            Registrar ahora
          </button>
        </div>
      )}

      {/* MAIN COMPACT WORKSPACE SURFACE */}
      <div className="ds-card p-3 sm:p-4 space-y-2.5">
        {/* ROW 1: UNIFIED COMPACT HEADER & TOOLBAR */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 pb-2.5 border-b border-slate-300 dark:border-slate-800">
          {/* Brand Title + Congregation inline */}
          <div className="flex items-center justify-between gap-2 min-w-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-slate-800 dark:bg-blue-600 text-white flex items-center justify-center shrink-0">
                <Users className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white tracking-tight">
                    Registro de Asistencia
                  </h2>
                  <span className="text-[11px] font-mono font-bold text-slate-600 dark:text-slate-400">
                    S-3-S
                  </span>
                  {pendingWeeksCount > 0 && (
                    <span className="text-[11px] font-semibold text-amber-700 dark:text-amber-400">
                      · {pendingWeeksCount} sem. pendiente{pendingWeeksCount > 1 ? 's' : ''}
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 truncate">
                  {currentCongregation?.name || 'Cargando congregación...'}
                </p>
              </div>
            </div>
          </div>

          {/* Right Toolbar Controls: Period Switcher + View Switcher + Reportes + Alarmas */}
          <div className="flex flex-wrap items-center justify-between lg:justify-end gap-1.5 sm:gap-2">
            {/* Compact Month Navigator */}
            <div className="flex items-center bg-slate-200 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-lg p-0.5">
              <button
                onClick={handlePrevMonth}
                className="p-1.5 text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700 rounded-md transition-colors cursor-pointer"
                title="Mes anterior"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>

              <div className="relative px-2 py-0.5 min-w-[110px] sm:min-w-[128px] text-center">
                <input
                  type="month"
                  value={selectedMonthStr}
                  onChange={handleMonthChange}
                  className="opacity-0 absolute inset-0 cursor-pointer w-full h-full"
                  id="month-hidden-picker"
                />
                <label
                  htmlFor="month-hidden-picker"
                  className="cursor-pointer flex items-center justify-center gap-1.5 text-xs font-bold text-slate-900 dark:text-slate-100 select-none"
                >
                  <Calendar className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400 shrink-0" />
                  <span className="whitespace-nowrap">{activeMonthDisplay}</span>
                </label>
              </div>

              <button
                onClick={handleNextMonth}
                className="p-1.5 text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700 rounded-md transition-colors cursor-pointer"
                title="Siguiente mes"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Anchored View Switcher (Tabla S-3-S priority on PC) */}
            <div className="flex items-center bg-slate-200 dark:bg-slate-800 p-0.5 rounded-lg border border-slate-300 dark:border-slate-700">
              <button
                onClick={() => handleSelectViewLayout('table')}
                className={`px-2.5 py-1 rounded-md text-xs font-bold flex items-center gap-1 transition-all cursor-pointer whitespace-nowrap ${
                  viewLayout === 'table'
                    ? 'bg-slate-900 dark:bg-blue-600 text-white shadow-sm'
                    : 'text-slate-700 dark:text-slate-400 hover:text-slate-950 dark:hover:text-slate-200'
                }`}
                title="Vista en cuadrícula S-3-S (Recomendada para PC)"
              >
                <TableIcon className="w-3.5 h-3.5" />
                <span>Tabla</span>
              </button>
              <button
                onClick={() => handleSelectViewLayout('cards')}
                className={`px-2.5 py-1 rounded-md text-xs font-bold flex items-center gap-1 transition-all cursor-pointer whitespace-nowrap ${
                  viewLayout === 'cards'
                    ? 'bg-slate-900 dark:bg-blue-600 text-white shadow-sm'
                    : 'text-slate-700 dark:text-slate-400 hover:text-slate-950 dark:hover:text-slate-200'
                }`}
                title="Vista en tarjetas semanales"
              >
                <LayoutList className="w-3.5 h-3.5" />
                <span>Tarjetas</span>
              </button>
            </div>

            {/* Reportes Dropdown Button */}
            <div className="relative" ref={reportsMenuRef}>
              <button
                onClick={() => setShowReportsMenu((prev) => !prev)}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/60 dark:hover:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
                title="Reportes PDF, análisis multi-mes, CSV y resumen"
              >
                <BarChart3 className="w-3.5 h-3.5" />
                <span>Reportes</span>
                <ChevronDown className="w-3 h-3 opacity-75" />
              </button>

              {showReportsMenu && (
                <div className="absolute right-0 mt-1.5 w-64 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 shadow-xl z-40 py-1.5 text-left">
                  <button
                    onClick={handleOpenMonthPdfPreview}
                    className="w-full px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2.5 cursor-pointer"
                  >
                    <FileText className="w-4 h-4 text-rose-500 shrink-0" />
                    <div>
                      <div className="font-bold">Hoja Mensual S-3-S (PDF)</div>
                      <div className="text-[10px] text-slate-400">
                        Vista previa e impresión A4 de {activeMonthDisplay}
                      </div>
                    </div>
                  </button>

                  <button
                    onClick={() => {
                      setShowReportsMenu(false);
                      setShowReportsModal(true);
                    }}
                    className="w-full px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2.5 cursor-pointer"
                  >
                    <BarChart3 className="w-4 h-4 text-indigo-500 shrink-0" />
                    <div>
                      <div className="font-bold">Centro de Reportes y Anual</div>
                      <div className="text-[10px] text-slate-400">
                        Comparativas 3m, 6m, Año de Servicio y rangos
                      </div>
                    </div>
                  </button>

                  <div className="my-1 border-t border-slate-100 dark:border-slate-800" />

                  <button
                    onClick={() =>
                      handleExportCsv([selectedMonthStr], `Mes ${activeMonthDisplay}`)
                    }
                    className="w-full px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2.5 cursor-pointer"
                  >
                    <Download className="w-4 h-4 text-emerald-600 shrink-0" />
                    <div>
                      <div className="font-bold">Exportar Mes a CSV / Excel</div>
                      <div className="text-[10px] text-slate-400">
                        Tabla semanal lista para hoja de cálculo
                      </div>
                    </div>
                  </button>

                  <button
                    onClick={() =>
                      handleCopySummary([selectedMonthStr], activeMonthDisplay)
                    }
                    className="w-full px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2.5 cursor-pointer"
                  >
                    <Copy className="w-4 h-4 text-sky-500 shrink-0" />
                    <div>
                      <div className="font-bold">Copiar Resumen WhatsApp</div>
                      <div className="text-[10px] text-slate-400">
                        Totales y promedios de {activeMonthDisplay}
                      </div>
                    </div>
                  </button>
                </div>
              )}
            </div>

            {/* Alarmas Button */}
            <button
              onClick={() => setShowAlarmModal(true)}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                alarmConfig.enabled
                  ? 'bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                  : 'bg-white hover:bg-slate-50 dark:bg-slate-900 dark:hover:bg-slate-800 text-slate-400 dark:text-slate-500 border-slate-200 dark:border-slate-800'
              }`}
              title="Configurar alarmas y recordatorios"
            >
              <Bell
                className={`w-3.5 h-3.5 ${
                  alarmConfig.enabled ? 'text-indigo-500' : 'text-slate-400'
                }`}
              />
              <span className="hidden sm:inline">Alarmas</span>
            </button>
          </div>
        </div>

        {/* ROW 2: HAIRLINE COMPACT KPI STRIP (NO NESTED CARDS) */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-slate-300 dark:bg-slate-800 border border-slate-300 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="px-2.5 sm:px-3.5 py-2 flex items-center justify-between gap-2 bg-slate-200/75 dark:bg-slate-900/70 min-w-0">
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 truncate">
                Total Entre Semana
              </p>
              <p className="text-[10px] text-slate-500 dark:text-slate-500 truncate">
                {monthSummary.midweek.count} {monthSummary.midweek.count === 1 ? 'reunión' : 'reuniones'}
              </p>
            </div>
            <span className="text-base sm:text-xl font-extrabold font-mono tabular-nums text-slate-900 dark:text-slate-100 shrink-0">
              {monthSummary.midweek.total > 0 ? monthSummary.midweek.total : '—'}
            </span>
          </div>

          <div className="px-2.5 sm:px-3.5 py-2 flex items-center justify-between gap-2 bg-blue-100/70 dark:bg-indigo-950/30 min-w-0">
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-wider text-blue-800 dark:text-indigo-400 truncate">
                Promedio E.S.
              </p>
              <p className="text-[10px] font-medium text-slate-600 dark:text-slate-400 font-mono tabular-nums truncate">
                {midweekDelta !== null
                  ? `${midweekDelta >= 0 ? '+' : ''}${midweekDelta} vs mes ant.`
                  : 'Mensual'}
              </p>
            </div>
            <span className="text-base sm:text-xl font-extrabold font-mono tabular-nums text-blue-800 dark:text-indigo-300 shrink-0">
              {monthSummary.midweek.promedio > 0 ? monthSummary.midweek.promedio : '—'}
            </span>
          </div>

          <div className="px-2.5 sm:px-3.5 py-2 flex items-center justify-between gap-2 bg-slate-200/75 dark:bg-slate-900/70 min-w-0">
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 truncate">
                Total Fin de Semana
              </p>
              <p className="text-[10px] text-slate-500 dark:text-slate-500 truncate">
                {monthSummary.weekend.count} {monthSummary.weekend.count === 1 ? 'reunión' : 'reuniones'}
              </p>
            </div>
            <span className="text-base sm:text-xl font-extrabold font-mono tabular-nums text-slate-900 dark:text-slate-100 shrink-0">
              {monthSummary.weekend.total > 0 ? monthSummary.weekend.total : '—'}
            </span>
          </div>

          <div className="px-2.5 sm:px-3.5 py-2 flex items-center justify-between gap-2 bg-emerald-100/75 dark:bg-emerald-950/30 min-w-0">
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-400 truncate">
                Promedio F.S.
              </p>
              <p className="text-[10px] font-medium text-slate-600 dark:text-slate-400 font-mono tabular-nums truncate">
                {weekendDelta !== null
                  ? `${weekendDelta >= 0 ? '+' : ''}${weekendDelta} vs mes ant.`
                  : 'Mensual'}
              </p>
            </div>
            <span className="text-base sm:text-xl font-extrabold font-mono tabular-nums text-emerald-800 dark:text-emerald-300 shrink-0">
              {monthSummary.weekend.promedio > 0 ? monthSummary.weekend.promedio : '—'}
            </span>
          </div>
        </div>

        {/* ROW 3A: COMPACT PC-FIRST S-3-S TABLE */}
        {viewLayout === 'table' && (
          <div className="space-y-1.5 min-w-0">
            <div className="flex items-center justify-between px-3 py-1.5 bg-slate-200/80 dark:bg-slate-800/70 rounded-lg border border-slate-300 dark:border-slate-700 text-[11px] text-slate-600 dark:text-slate-300 sm:hidden">
              <span>Desliza la tabla para ver todas las columnas</span>
              <ArrowLeftRight className="w-3.5 h-3.5 text-blue-600 shrink-0" />
            </div>
            <div className="ds-table-wrap">
              <table className="ds-table-fixed text-center min-w-[580px] md:min-w-[640px]">
                <thead>
                  <tr>
                    <th className="ds-th text-left w-[23%]">
                      Reunión
                    </th>
                    {weeksInfo.map((wk) => {
                      const noDays = wk.dateRangeStr === 'Sin días';
                      return (
                        <th
                          key={wk.key}
                          className={`ds-th text-center w-[11%] ${
                            wk.isCurrent
                              ? '!bg-blue-900 dark:!bg-indigo-950/80 border-b-2 border-b-blue-400'
                              : ''
                          }`}
                        >
                          <div
                            className={`text-[11px] font-extrabold uppercase tracking-tight ${
                              wk.isCurrent
                                ? 'text-sky-200'
                                : 'text-slate-100'
                            }`}
                          >
                            Sem 0{wk.index}
                          </div>
                          <div className="text-[10px] font-medium text-slate-300/80 whitespace-nowrap normal-case">
                            {noDays ? '—' : wk.dateRangeStr.replace(' - ', '-')}
                          </div>
                        </th>
                      );
                    })}
                    <th className="ds-th text-center w-[11%] bg-slate-900 dark:bg-slate-950 text-white">
                      Total
                    </th>
                    <th className="ds-th text-center w-[11%] text-sky-300">
                      Prom.
                    </th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {/* ENTRE SEMANA ROW */}
                  <tr>
                    <td className="px-2 sm:px-3 py-2 text-left bg-slate-50/40 dark:bg-slate-800/20 border-r border-slate-200 dark:border-slate-800">
                      <div className="text-[11px] sm:text-xs font-extrabold text-slate-800 dark:text-white leading-tight">
                        Reunión de Entre Semana
                      </div>
                      <div className="text-[10px] font-medium text-indigo-600 dark:text-indigo-400">
                        Vida y Ministerio Cristianos
                      </div>
                    </td>
                    {weeksInfo.map((wk, idx) => {
                      const noDays = wk.dateRangeStr === 'Sin días';
                      return (
                        <td
                          key={wk.key}
                          className={`p-0 border-r border-slate-200 dark:border-slate-800 focus-within:bg-indigo-50/40 dark:focus-within:bg-indigo-950/30 ${
                            noDays ? 'bg-slate-50/60 dark:bg-slate-800/40' : ''
                          }`}
                        >
                          <input
                            ref={(el) => {
                              cellRefs.current[`midweek-${wk.key}`] = el;
                            }}
                            type="text"
                            inputMode="numeric"
                            pattern="[0-9]*"
                            placeholder={noDays ? '—' : '0'}
                            value={attendanceData.weeks[wk.key].midweek}
                            onChange={(e) => handleInputChange(wk.key, 'midweek', e.target.value)}
                            onKeyDown={(e) => handleTableKeyDown(e, 'midweek', idx)}
                            readOnly={isReadOnly || noDays}
                            disabled={noDays}
                            className="w-full h-9 sm:h-11 border-none text-center text-sm sm:text-base font-bold font-mono tabular-nums text-indigo-700 dark:text-indigo-300 bg-transparent outline-none select-all placeholder:text-slate-300 dark:placeholder:text-slate-600 disabled:cursor-not-allowed"
                          />
                        </td>
                      );
                    })}
                    <td className="px-1.5 sm:px-2 py-2 bg-slate-50 dark:bg-slate-800/50 border-r border-slate-200 dark:border-slate-800 text-sm sm:text-base font-extrabold font-mono tabular-nums text-slate-800 dark:text-slate-100">
                      {monthSummary.midweek.total > 0 ? monthSummary.midweek.total : '—'}
                    </td>
                    <td className="px-1.5 sm:px-2 py-2 bg-indigo-50/30 dark:bg-indigo-950/20 text-sm sm:text-base font-extrabold font-mono tabular-nums text-indigo-700 dark:text-indigo-300">
                      {monthSummary.midweek.promedio > 0 ? monthSummary.midweek.promedio : '—'}
                    </td>
                  </tr>

                  {/* FIN DE SEMANA ROW */}
                  <tr>
                    <td className="px-2 sm:px-3 py-2 text-left bg-slate-50/40 dark:bg-slate-800/20 border-r border-slate-200 dark:border-slate-800">
                      <div className="text-[11px] sm:text-xs font-extrabold text-slate-800 dark:text-white leading-tight">
                        Reunión de Fin de Semana
                      </div>
                      <div className="text-[10px] font-medium text-emerald-600 dark:text-emerald-400">
                        Discurso y Estudio de La Atalaya
                      </div>
                    </td>
                    {weeksInfo.map((wk, idx) => {
                      const noDays = wk.dateRangeStr === 'Sin días';
                      return (
                        <td
                          key={wk.key}
                          className={`p-0 border-r border-slate-200 dark:border-slate-800 focus-within:bg-emerald-50/40 dark:focus-within:bg-emerald-950/30 ${
                            noDays ? 'bg-slate-50/60 dark:bg-slate-800/40' : ''
                          }`}
                        >
                          <input
                            ref={(el) => {
                              cellRefs.current[`weekend-${wk.key}`] = el;
                            }}
                            type="text"
                            inputMode="numeric"
                            pattern="[0-9]*"
                            placeholder={noDays ? '—' : '0'}
                            value={attendanceData.weeks[wk.key].weekend}
                            onChange={(e) => handleInputChange(wk.key, 'weekend', e.target.value)}
                            onKeyDown={(e) => handleTableKeyDown(e, 'weekend', idx)}
                            readOnly={isReadOnly || noDays}
                            disabled={noDays}
                            className="w-full h-9 sm:h-11 border-none text-center text-sm sm:text-base font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-300 bg-transparent outline-none select-all placeholder:text-slate-300 dark:placeholder:text-slate-600 disabled:cursor-not-allowed"
                          />
                        </td>
                      );
                    })}
                    <td className="px-1.5 sm:px-2 py-2 bg-slate-50 dark:bg-slate-800/50 border-r border-slate-200 dark:border-slate-800 text-sm sm:text-base font-extrabold font-mono tabular-nums text-slate-800 dark:text-slate-100">
                      {monthSummary.weekend.total > 0 ? monthSummary.weekend.total : '—'}
                    </td>
                    <td className="px-1.5 sm:px-2 py-2 bg-emerald-50/30 dark:bg-emerald-950/20 text-sm sm:text-base font-extrabold font-mono tabular-nums text-emerald-700 dark:text-emerald-300">
                      {monthSummary.weekend.promedio > 0 ? monthSummary.weekend.promedio : '—'}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ROW 3B: SMART WEEKLY CARDS (MOBILE / OPTIONAL TOGGLE) */}
        {viewLayout === 'cards' && (
          <div className="space-y-2">
            {weeksInfo.map((week) => {
              const isWeekComplete = week.isComplete;
              const isUserExplicitlyExpanded = expandedWeeks[week.key];
              const isExpanded =
                isUserExplicitlyExpanded !== undefined
                  ? isUserExplicitlyExpanded
                  : !isWeekComplete || week.isCurrent;

              const midVal = attendanceData.weeks[week.key].midweek;
              const weekVal = attendanceData.weeks[week.key].weekend;

              return (
                <div
                  key={week.key}
                  className={`rounded-xl border transition-colors ${
                    week.isCurrent
                      ? 'bg-indigo-50/30 dark:bg-indigo-950/20 border-indigo-300 dark:border-indigo-800'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <div
                    onClick={() => toggleWeekExpansion(week.key)}
                    className="px-3 py-2.5 flex items-center justify-between gap-2 cursor-pointer select-none hover:bg-slate-50 dark:hover:bg-slate-800/40 rounded-xl"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`w-7 h-7 rounded-lg flex items-center justify-center font-extrabold text-xs shrink-0 font-mono ${
                          isWeekComplete
                            ? 'bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300'
                            : week.isCurrent
                            ? 'bg-indigo-100 dark:bg-indigo-900/50 text-indigo-700 dark:text-indigo-300'
                            : 'bg-amber-100 dark:bg-amber-900/50 text-amber-700 dark:text-amber-300'
                        }`}
                      >
                        {week.index}
                      </div>

                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-bold text-xs sm:text-sm text-slate-800 dark:text-white">
                            {week.label}
                          </span>
                          <span className="text-xs text-slate-400">({week.dateRangeStr})</span>
                          {week.isCurrent && (
                            <span className="text-[10px] font-extrabold text-indigo-600 dark:text-indigo-400 uppercase">
                              · Actual
                            </span>
                          )}
                        </div>

                        {isWeekComplete && !isExpanded && (
                          <div className="flex items-center gap-3 text-xs mt-0.5 text-slate-600 dark:text-slate-300 font-mono tabular-nums">
                            <span>
                              E.S.:{' '}
                              <strong className="text-indigo-600 dark:text-indigo-400">
                                {midVal}
                              </strong>
                            </span>
                            <span>
                              F.S.:{' '}
                              <strong className="text-emerald-600 dark:text-emerald-400">
                                {weekVal}
                              </strong>
                            </span>
                            <span className="text-emerald-600 dark:text-emerald-400 font-sans font-semibold flex items-center gap-0.5 text-[11px]">
                              <CheckCircle2 className="w-3 h-3" /> Completo
                            </span>
                          </div>
                        )}

                        {!isWeekComplete && !isExpanded && (
                          <div className="flex items-center gap-1 text-[11px] text-amber-600 dark:text-amber-400 font-semibold mt-0.5">
                            <AlertTriangle className="w-3 h-3" /> Pendiente
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0 text-slate-400">
                      {isWeekComplete && !isExpanded && <Edit3 className="w-3.5 h-3.5 text-indigo-500" />}
                      {isExpanded ? (
                        <ChevronUp className="w-4 h-4" />
                      ) : (
                        <ChevronDown className="w-4 h-4" />
                      )}
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="px-3 pb-3 pt-2 border-t border-slate-100 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div className="flex items-center justify-between gap-3 p-2.5 rounded-lg border border-indigo-200/70 dark:border-indigo-900/50 bg-indigo-50/20 dark:bg-slate-800/60">
                        <div>
                          <span className="text-[10px] font-bold uppercase text-indigo-500 block">
                            Entre Semana
                          </span>
                          <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                            Reunión semanal
                          </span>
                        </div>
                        <input
                          type="text"
                          inputMode="numeric"
                          pattern="[0-9]*"
                          placeholder="0"
                          value={midVal}
                          onChange={(e) => handleInputChange(week.key, 'midweek', e.target.value)}
                          readOnly={isReadOnly}
                          className="w-24 h-10 px-2 border border-indigo-200 dark:border-indigo-800 focus:border-indigo-500 rounded-lg text-center text-lg font-extrabold font-mono tabular-nums text-indigo-700 dark:text-indigo-300 bg-white dark:bg-slate-900 outline-none"
                        />
                      </div>

                      <div className="flex items-center justify-between gap-3 p-2.5 rounded-lg border border-emerald-200/70 dark:border-emerald-900/50 bg-emerald-50/20 dark:bg-slate-800/60">
                        <div>
                          <span className="text-[10px] font-bold uppercase text-emerald-600 block">
                            Fin de Semana
                          </span>
                          <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                            Reunión pública
                          </span>
                        </div>
                        <input
                          type="text"
                          inputMode="numeric"
                          pattern="[0-9]*"
                          placeholder="0"
                          value={weekVal}
                          onChange={(e) => handleInputChange(week.key, 'weekend', e.target.value)}
                          readOnly={isReadOnly}
                          className="w-24 h-10 px-2 border border-emerald-200 dark:border-emerald-800 focus:border-emerald-500 rounded-lg text-center text-lg font-extrabold font-mono tabular-nums text-emerald-700 dark:text-emerald-300 bg-white dark:bg-slate-900 outline-none"
                        />
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* ROW 4: COMPACT FOOTER WITH INLINE S-3-S NOTE, PDF SHORTCUT & SAVE BUTTON */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-2.5 border-t border-slate-200/80 dark:border-slate-800">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            {saveStatus === 'con-cambios' ? (
              <span className="inline-flex items-center gap-1.5 text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 px-2.5 py-1 rounded-lg text-xs font-bold">
                Cambios sin guardar
              </span>
            ) : saveStatus === 'guardado' ? (
              <span className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 px-2.5 py-1 rounded-lg text-xs font-bold">
                <Check className="w-3.5 h-3.5" /> Guardado con éxito
              </span>
            ) : saveStatus === 'error' ? (
              <span className="inline-flex items-center gap-1.5 text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 px-2.5 py-1 rounded-lg text-xs font-bold">
                Error al guardar
              </span>
            ) : actionToast ? (
              <span className="inline-flex items-center gap-1.5 text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-200 dark:border-indigo-800 px-2.5 py-1 rounded-lg text-xs font-bold">
                <Check className="w-3.5 h-3.5" /> {actionToast}
              </span>
            ) : (
              <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5 leading-snug">
                <Info className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                <span>
                  <strong>S-3-S:</strong> Contar la asistencia a mitad de cada reunión e incluir conectados virtuales.
                </span>
              </p>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0 justify-end">
            <button
              type="button"
              onClick={handleOpenMonthPdfPreview}
              className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
              title="Vista previa PDF e impresión del mes actual"
            >
              <FileText className="w-3.5 h-3.5 text-rose-500" />
              <span>PDF Mes</span>
            </button>

            {!isReadOnly && (
              <button
                onClick={saveAttendance}
                disabled={loading || !currentCongregation}
                className={`px-4 py-2 rounded-lg font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 border transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                  saveStatus === 'con-cambios'
                    ? 'bg-indigo-600 hover:bg-indigo-700 text-white border-indigo-600'
                    : 'bg-slate-900 hover:bg-slate-800 dark:bg-indigo-600 dark:hover:bg-indigo-500 text-white border-slate-900 dark:border-indigo-600'
                }`}
                id="btn_guardar_asistencia"
              >
                <Save className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                <span>{loading ? 'Guardando...' : 'Guardar informe'}</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* --- CENTRO DE REPORTES Y ANÁLISIS MULTI-MES MODAL --- */}
      {showReportsModal &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[9990] flex items-center justify-center p-2 sm:p-4 bg-slate-950/70 backdrop-blur-sm"
            onClick={() => setShowReportsModal(false)}
          >
            <div
              className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl max-w-4xl w-full max-h-[92vh] flex flex-col overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Modal Header */}
              <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 bg-slate-50/70 dark:bg-slate-900">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-900 flex items-center justify-center text-indigo-600 dark:text-indigo-400 shrink-0">
                    <BarChart3 className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white truncate">
                      Centro de Reportes de Asistencia
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {currentCongregation?.name || 'Congregación'} · {reportPeriod.title}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setShowReportsModal(false)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  aria-label="Cerrar"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Filter Tabs & Subcontrols */}
              <div className="px-4 sm:px-5 py-3 border-b border-slate-200 dark:border-slate-800 space-y-2.5 bg-white dark:bg-slate-900">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { id: 'current', label: 'Mes actual' },
                      { id: '3m', label: 'Últimos 3 meses' },
                      { id: '6m', label: 'Últimos 6 meses' },
                      { id: 'service_year', label: 'Año de Servicio' },
                      { id: 'calendar_year', label: 'Año Calendario' },
                      { id: 'custom', label: 'Rango personalizado' },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      onClick={() => setReportPreset(tab.id)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer border ${
                        reportPreset === tab.id
                          ? 'bg-indigo-600 text-white border-indigo-600'
                          : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                {reportPreset === 'service_year' && (
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <label className="ds-label m-0 text-xs">
                      Año de Servicio:
                    </label>
                    <select
                      value={reportServiceYear}
                      onChange={(e) => setReportServiceYear(Number(e.target.value))}
                      className="ds-select w-auto min-h-8 py-1 text-xs font-bold cursor-pointer"
                    >
                      {availableServiceYears.map((y) => (
                        <option key={y} value={y}>
                          Año de Servicio {y} (Sep {y - 1} – Ago {y})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {reportPreset === 'calendar_year' && (
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <label className="ds-label m-0 text-xs">
                      Año Calendario:
                    </label>
                    <select
                      value={reportCalendarYear}
                      onChange={(e) => setReportCalendarYear(Number(e.target.value))}
                      className="ds-select w-auto min-h-8 py-1 text-xs font-bold cursor-pointer"
                    >
                      {availableCalendarYears.map((y) => (
                        <option key={y} value={y}>
                          Año {y} (Ene – Dic)
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {reportPreset === 'custom' && (
                  <div className="flex flex-wrap items-center gap-3 text-xs">
                    <label className="flex items-center gap-1.5 font-bold text-slate-600 dark:text-slate-300">
                      <span>Desde:</span>
                      <input
                        type="month"
                        value={customStartMonth}
                        onChange={(e) => setCustomStartMonth(e.target.value)}
                        className="ds-input w-auto min-h-8 py-1 px-2.5 text-xs font-semibold"
                      />
                    </label>
                    <label className="flex items-center gap-1.5 font-bold text-slate-600 dark:text-slate-300">
                      <span>Hasta:</span>
                      <input
                        type="month"
                        value={customEndMonth}
                        onChange={(e) => setCustomEndMonth(e.target.value)}
                        className="ds-input w-auto min-h-8 py-1 px-2.5 text-xs font-semibold"
                      />
                    </label>
                  </div>
                )}
              </div>

              {/* Scrollable Analytics + Monthly Table */}
              <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
                {/* 4 KPI Summary */}
                <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl bg-slate-50/50 dark:bg-slate-800/30">
                  <div className="p-3">
                    <div className="text-[10px] font-bold uppercase text-indigo-600 dark:text-indigo-400">
                      Prom. Entre Semana
                    </div>
                    <div className="text-xl font-extrabold font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
                      {reportAggregate.midAvg > 0 ? reportAggregate.midAvg : '—'}
                    </div>
                  </div>
                  <div className="p-3">
                    <div className="text-[10px] font-bold uppercase text-emerald-600 dark:text-emerald-400">
                      Prom. Fin de Semana
                    </div>
                    <div className="text-xl font-extrabold font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
                      {reportAggregate.wkAvg > 0 ? reportAggregate.wkAvg : '—'}
                    </div>
                  </div>
                  <div className="p-3">
                    <div className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">
                      Reuniones Registradas
                    </div>
                    <div className="text-xl font-extrabold font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
                      {reportAggregate.totalMeetings}
                    </div>
                  </div>
                  <div className="p-3">
                    <div className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">
                      Pico Fin de Semana
                    </div>
                    <div className="text-xl font-extrabold font-mono tabular-nums text-slate-900 dark:text-white mt-0.5 flex items-baseline gap-1.5">
                      <span>
                        {reportAggregate.peakMonth
                          ? reportAggregate.peakMonth.weekend.promedio
                          : '—'}
                      </span>
                      {reportAggregate.peakMonth && (
                        <span className="text-[11px] font-sans font-semibold text-slate-400">
                          ({reportAggregate.peakMonth.shortLabel})
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Comparative Horizontal Bar Chart */}
                <div className="border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 space-y-2.5 bg-white dark:bg-slate-900">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold text-slate-800 dark:text-slate-100">
                      Comparativa de Promedios por Mes
                    </span>
                    <div className="flex items-center gap-3 text-[11px] font-semibold">
                      <span className="flex items-center gap-1 text-indigo-600 dark:text-indigo-400">
                        <span className="w-2.5 h-2.5 rounded-sm bg-indigo-500 inline-block" />
                        Entre Semana
                      </span>
                      <span className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                        <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500 inline-block" />
                        Fin de Semana
                      </span>
                    </div>
                  </div>

                  <div className="space-y-2">
                    {reportSummaries.map((s) => {
                      const midPct = Math.round(
                        (s.midweek.promedio / reportAggregate.maxChartVal) * 100
                      );
                      const wkPct = Math.round(
                        (s.weekend.promedio / reportAggregate.maxChartVal) * 100
                      );

                      return (
                        <div
                          key={s.monthStr}
                          className="grid grid-cols-[88px_1fr_76px] items-center gap-2.5 text-xs"
                        >
                          <span className="font-semibold text-slate-600 dark:text-slate-300 truncate">
                            {s.shortLabel}
                          </span>
                          <div className="space-y-1">
                            <div className="h-2 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                              <div
                                className="h-full bg-indigo-500 rounded-full transition-all"
                                style={{ width: `${midPct}%` }}
                              />
                            </div>
                            <div className="h-2 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                              <div
                                className="h-full bg-emerald-500 rounded-full transition-all"
                                style={{ width: `${wkPct}%` }}
                              />
                            </div>
                          </div>
                          <div className="text-right font-mono tabular-nums text-[11px] font-bold">
                            <span className="text-indigo-600 dark:text-indigo-400">
                              {s.midweek.promedio || '—'}
                            </span>
                            <span className="text-slate-300 dark:text-slate-600 mx-1">/</span>
                            <span className="text-emerald-600 dark:text-emerald-400">
                              {s.weekend.promedio || '—'}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Detailed Breakdown Table */}
                <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-xl">
                  <table className="w-full text-xs border-collapse text-center min-w-[560px]">
                    <thead>
                      <tr className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 text-[10px] font-extrabold uppercase text-slate-500 dark:text-slate-400">
                        <th className="px-3 py-2 text-left">Mes</th>
                        <th className="px-2 py-2">Reun. E.S.</th>
                        <th className="px-2 py-2">Total E.S.</th>
                        <th className="px-2 py-2 text-indigo-600 dark:text-indigo-400">
                          Prom. E.S.
                        </th>
                        <th className="px-2 py-2">Reun. F.S.</th>
                        <th className="px-2 py-2">Total F.S.</th>
                        <th className="px-2 py-2 text-emerald-600 dark:text-emerald-400">
                          Prom. F.S.
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono tabular-nums">
                      {reportSummaries.map((s) => (
                        <tr
                          key={s.monthStr}
                          onClick={() => {
                            setSelectedMonthStr(s.monthStr);
                            setShowReportsModal(false);
                          }}
                          className="hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer transition-colors"
                          title="Clic para editar este mes"
                        >
                          <td className="px-3 py-2 text-left font-sans font-bold text-slate-800 dark:text-slate-100">
                            {s.label}
                          </td>
                          <td className="px-2 py-2 text-slate-500">
                            {s.midweek.count > 0 ? s.midweek.count : '—'}
                          </td>
                          <td className="px-2 py-2 text-slate-700 dark:text-slate-300">
                            {s.midweek.total > 0 ? s.midweek.total : '—'}
                          </td>
                          <td className="px-2 py-2 font-extrabold text-indigo-700 dark:text-indigo-300">
                            {s.midweek.promedio > 0 ? s.midweek.promedio : '—'}
                          </td>
                          <td className="px-2 py-2 text-slate-500">
                            {s.weekend.count > 0 ? s.weekend.count : '—'}
                          </td>
                          <td className="px-2 py-2 text-slate-700 dark:text-slate-300">
                            {s.weekend.total > 0 ? s.weekend.total : '—'}
                          </td>
                          <td className="px-2 py-2 font-extrabold text-emerald-700 dark:text-emerald-300">
                            {s.weekend.promedio > 0 ? s.weekend.promedio : '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Reports Modal Footer */}
              <div className="px-4 sm:px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  Tip: Haz clic en cualquier mes de la tabla para abrirlo y editarlo.
                </span>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={() => handleCopySummary(reportPeriod.months, reportPeriod.title)}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5 text-sky-500" />
                    <span>Copiar</span>
                  </button>

                  <button
                    onClick={() => handleExportCsv(reportPeriod.months, reportPeriod.title)}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5 text-emerald-600" />
                    <span>CSV / Excel</span>
                  </button>

                  <button
                    onClick={handlePrintRangeDirect}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5 text-slate-500" />
                    <span>Imprimir</span>
                  </button>

                  <button
                    onClick={handleOpenRangePdfPreview}
                    className="px-3.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer shadow-sm"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>Vista Previa / PDF</span>
                  </button>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* --- ALARM & REMINDERS CONFIGURATION MODAL --- */}
      {showAlarmModal &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[9990] flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm"
            onClick={() => setShowAlarmModal(false)}
          >
            <div
              className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl max-w-lg w-full overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="bg-indigo-600 text-white px-5 py-4 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-xl bg-white/15 border border-white/20">
                    <BellRing className="w-4 h-4 text-white" />
                  </div>
                  <div>
                    <h3 className="font-extrabold text-sm sm:text-base">Alarmas y Recordatorios</h3>
                    <p className="text-xs text-indigo-100">
                      Recordatorios semanales para Android, iOS y Web
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setShowAlarmModal(false)}
                  className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 space-y-3.5 max-h-[75vh] overflow-y-auto">
                <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                  <div>
                    <span className="text-sm font-bold text-slate-800 dark:text-white block">
                      Activar alarmas de asistencia
                    </span>
                    <span className="text-xs text-slate-400">
                      Muestra aviso si falta registrar la semana actual
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={alarmConfig.enabled}
                    onChange={(e) =>
                      setAlarmConfig((prev) => ({ ...prev, enabled: e.target.checked }))
                    }
                    className="w-5 h-5 accent-indigo-600 rounded cursor-pointer"
                  />
                </div>

                <div className="p-3.5 rounded-xl bg-indigo-50/50 dark:bg-indigo-950/30 border border-indigo-100 dark:border-indigo-900/50 space-y-2.5">
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                    <span className="text-xs font-bold uppercase text-indigo-700 dark:text-indigo-300">
                      Recordatorio Entre Semana
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="ds-label text-[11px] mb-1">
                        Día
                      </label>
                      <select
                        value={alarmConfig.midweek_day}
                        onChange={(e) =>
                          setAlarmConfig((prev) => ({
                            ...prev,
                            midweek_day: Number(e.target.value),
                          }))
                        }
                        className="ds-select min-h-8 py-1.5 text-xs font-bold cursor-pointer"
                      >
                        {DAYS_OF_WEEK.map((d) => (
                          <option key={d.value} value={d.value}>
                            {d.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="ds-label text-[11px] mb-1">
                        Hora
                      </label>
                      <input
                        type="time"
                        value={alarmConfig.midweek_time}
                        onChange={(e) =>
                          setAlarmConfig((prev) => ({ ...prev, midweek_time: e.target.value }))
                        }
                        className="ds-input min-h-8 py-1.5 text-xs font-bold"
                      />
                    </div>
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-emerald-50/50 dark:bg-emerald-950/30 border border-emerald-100 dark:border-emerald-900/50 space-y-2.5">
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    <span className="text-xs font-bold uppercase text-emerald-700 dark:text-emerald-300">
                      Recordatorio Fin de Semana
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="ds-label text-[11px] mb-1">
                        Día
                      </label>
                      <select
                        value={alarmConfig.weekend_day}
                        onChange={(e) =>
                          setAlarmConfig((prev) => ({
                            ...prev,
                            weekend_day: Number(e.target.value),
                          }))
                        }
                        className="ds-select min-h-8 py-1.5 text-xs font-bold cursor-pointer"
                      >
                        {DAYS_OF_WEEK.map((d) => (
                          <option key={d.value} value={d.value}>
                            {d.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="ds-label text-[11px] mb-1">
                        Hora
                      </label>
                      <input
                        type="time"
                        value={alarmConfig.weekend_time}
                        onChange={(e) =>
                          setAlarmConfig((prev) => ({ ...prev, weekend_time: e.target.value }))
                        }
                        className="ds-input min-h-8 py-1.5 text-xs font-bold"
                      />
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 gap-2">
                  <button
                    type="button"
                    onClick={() => playAttendanceAlarmSound()}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 text-slate-700 dark:text-slate-200 text-xs font-bold transition-colors cursor-pointer"
                  >
                    <Volume2 className="w-3.5 h-3.5 text-indigo-500" />
                    Probar Sonido
                  </button>

                  <button
                    type="button"
                    onClick={async () => {
                      const granted = await requestAppNotificationPermission();
                      setNotifFeedback(
                        granted
                          ? 'Permiso de notificaciones activado en este dispositivo.'
                          : 'El navegador bloqueó o no admite notificaciones.'
                      );
                    }}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950 dark:hover:bg-indigo-900 text-indigo-700 dark:text-indigo-300 text-xs font-bold transition-colors cursor-pointer"
                  >
                    <Smartphone className="w-3.5 h-3.5" />
                    Permisos Dispositivo
                  </button>
                </div>

                {notifFeedback && (
                  <p className="text-xs font-semibold text-indigo-600 dark:text-indigo-300 px-1">
                    {notifFeedback}
                  </p>
                )}
              </div>

              <div className="px-5 py-3 bg-slate-50 dark:bg-slate-800/80 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAlarmModal(false)}
                  className="px-3.5 py-1.5 rounded-lg text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={saveAlarmSettings}
                  disabled={savingAlarms || isReadOnly}
                  className="px-4 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {savingAlarms
                    ? 'Guardando...'
                    : alarmSaveSuccess
                    ? '¡Guardado!'
                    : 'Guardar Horarios'}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* OFFICIAL PDF PREVIEW MODAL */}
      <DocumentPreviewModal
        isOpen={previewConfig.isOpen}
        onClose={() => setPreviewConfig((prev) => ({ ...prev, isOpen: false }))}
        title={previewConfig.title}
        fileName={previewConfig.fileName}
        pagesHtml={previewConfig.pagesHtml}
        layoutLabel={previewConfig.layoutLabel}
        subtitle={previewConfig.subtitle}
        variants={previewConfig.variants}
        activeVariantId={previewConfig.activeVariantId}
      />
    </div>
  );
};

export default Asistencia;
