import React, { useState, useEffect, useRef, useMemo } from 'react';
import { createPortal } from 'react-dom';
import {
  Users,
  LayoutDashboard,
  FolderArchive,
  CheckCircle2,
  FileText,
  PieChart,
  Loader2,
  Table as TableIcon,
  LayoutList,
  BarChart3,
  Download,
  Copy,
  Printer,
  ChevronDown,
  Contact,
  Edit2,
  Clock,
  XCircle,
  X,
  Check,
  AlertTriangle,
  Lock,
  Unlock,
  ArrowLeftRight,
} from 'lucide-react';
import { useCongregation } from '../lib/CongregationContext';
import { fetchAllMinistryReports } from '../lib/supabasePagination';
import { useGroupManager } from './congregation/useGroupManager';
import { GroupMember } from './congregation/types';
import { cleanNotes, formatMonth, isReportAuxiliar } from './congregation/utils';
import ControlPanel from './congregation/ControlPanel';
import AddMemberInput from './congregation/AddMemberInput';
import MemberItem from './congregation/MemberItem';
import EditMemberModal from './congregation/EditMemberModal';
import PreviewModal from './congregation/PreviewModal';
import DirectoryModal from './congregation/DirectoryModal';
import SummaryModal from './congregation/SummaryModal';
import CongregationSummary from './congregation/CongregationSummary';
import GlobalDirectory from './congregation/GlobalDirectory';
import GlobalPublishersList from './congregation/GlobalPublishersList';
import PublisherCards from './congregation/PublisherCards';
import { DocumentPreviewModal, DocumentPreviewVariant } from './congregation/DocumentPreviewModal';
import { printHtmlDocument } from './congregation/printUtils';
import {
  AttendanceReportPreset,
  formatMonthLabel,
  getMonthsForPreset,
  getServiceYearFromMonth,
  shiftYearMonth,
} from './congregation/attendanceReportUtils';
import {
  buildGroupMonthPdfPages,
  buildGroupMultiMonthPdfPages,
  buildGroupWhatsAppSummary,
  exportGroupMonthCsv,
  exportGroupRangeCsv,
} from './congregation/groupAndPublisherReportUtils';

const DESKTOP_BREAKPOINT = 768;
const GRUPO_LAYOUT_DESKTOP = 'grupo_layout_desktop';
const GRUPO_LAYOUT_MOBILE = 'grupo_layout_mobile';

const getInitialGroupLayout = (): 'table' | 'cards' => {
  if (typeof window === 'undefined') return 'table';
  const isDesktop = window.innerWidth >= DESKTOP_BREAKPOINT;
  const key = isDesktop ? GRUPO_LAYOUT_DESKTOP : GRUPO_LAYOUT_MOBILE;
  const saved = window.localStorage.getItem(key);
  if (saved === 'table' || saved === 'cards') return saved;
  return isDesktop ? 'table' : 'cards';
};

interface GrupoCongregacionProps {
  isReadOnly?: boolean;
  restrictedGroupId?: number | null;
  navItems?: string[];
  activeTab?: string;
}

const GrupoCongregacion: React.FC<GrupoCongregacionProps> = ({
  isReadOnly = false,
  restrictedGroupId,
  navItems = [],
  activeTab,
}) => {
  const { currentCongregation } = useCongregation();
  const {
    groups,
    selectedGroupId,
    setSelectedGroupId,
    createGroup,
    fetchGroups,
    members,
    masterPublishers,
    fetchMasterPublishers,
    fetchMembers,
    addMember,
    deleteMember,
    reports,
    visits,
    currentMonth,
    setCurrentMonth,
    loading,
    statusMessage,
    updateLocalReport,
    removeLocalReport,
    updateLocalVisit,
    saveRow,
    updateMemberRole,
    updatePublisherDetails,
    transferPublisherToCongregation,
    missingColumns,
    globalStats,
    globalMembers,
    fetchGlobalCongregationData,
    loadingGlobal,
    toggleGroupMonthLock,
    monthlyChanges,
    pioneersWithoutHours,
    publishersWithoutStudies,
    inactiveCandidates,
    moveToInactiveGroup,
    moveAllToInactiveGroup,
  } = useGroupManager();

  const handleGlobalRefresh = async () => {
    await Promise.all([
      fetchGlobalCongregationData(),
      fetchGroups(),
      fetchMasterPublishers(),
      fetchMembers(),
    ]);
  };

  // UI Local State
  const [viewMode, setViewMode] = useState<
    'single' | 'global' | 'publishers' | 'directory' | 'cards'
  >('single');
  const [isCardViewOpen, setIsCardViewOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<
    'all' | 'submitted' | 'pending' | 'no_studies'
  >('all');
  const [memberLayout, setMemberLayout] = useState<'table' | 'cards'>(getInitialGroupLayout);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [isCreatingGroup, setIsCreatingGroup] = useState(false);
  const [newGroupName, setNewGroupName] = useState('');
  const [showPreview, setShowPreview] = useState(false);
  const [showDirectory, setShowDirectory] = useState(false);
  const [showSummary, setShowSummary] = useState(false);
  const [editingMember, setEditingMember] = useState<GroupMember | null>(null);
  const [showSqlHelp, setShowSqlHelp] = useState(true);
  const [actionToast, setActionToast] = useState('');
  const [lockModalMode, setLockModalMode] = useState<'lock' | 'unlock' | null>(null);
  const [lockPinInput, setLockPinInput] = useState('');
  const [lockPinError, setLockPinError] = useState('');

  // Reports Menu & Multi-Month Report Center Modal
  const [showReportsMenu, setShowReportsMenu] = useState(false);
  const [showGroupReportsModal, setShowGroupReportsModal] = useState(false);
  const [reportPreset, setReportPreset] = useState<AttendanceReportPreset>('3m');
  const [reportServiceYear, setReportServiceYear] = useState<number>(() => {
    const now = new Date();
    const ym = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    return getServiceYearFromMonth(ym);
  });
  const [reportCalendarYear, setReportCalendarYear] = useState<number>(() =>
    new Date().getFullYear()
  );
  const [customStartMonth, setCustomStartMonth] = useState<string>(() => {
    const now = new Date();
    return shiftYearMonth(
      `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`,
      -3
    );
  });
  const [customEndMonth, setCustomEndMonth] = useState<string>(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  });
  const [multiMonthReports, setMultiMonthReports] = useState<any[]>([]);
  const [loadingMultiReports, setLoadingMultiReports] = useState(false);

  const [docPreview, setDocPreview] = useState<{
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

  const suggestionsRef = useRef<HTMLDivElement>(null);
  const reportsMenuRef = useRef<HTMLDivElement>(null);

  // Sync anchored layout preference across breakpoints
  useEffect(() => {
    const handleResize = () => {
      const isDesktop = window.innerWidth >= DESKTOP_BREAKPOINT;
      const key = isDesktop ? GRUPO_LAYOUT_DESKTOP : GRUPO_LAYOUT_MOBILE;
      const saved = window.localStorage.getItem(key);
      if (saved === 'table' || saved === 'cards') setMemberLayout(saved);
      else setMemberLayout(isDesktop ? 'table' : 'cards');
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const handleSelectMemberLayout = (layout: 'table' | 'cards') => {
    setMemberLayout(layout);
    if (typeof window !== 'undefined') {
      const isDesktop = window.innerWidth >= DESKTOP_BREAKPOINT;
      const key = isDesktop ? GRUPO_LAYOUT_DESKTOP : GRUPO_LAYOUT_MOBILE;
      window.localStorage.setItem(key, layout);
    }
  };

  useEffect(() => {
    if (restrictedGroupId) {
      setSelectedGroupId(restrictedGroupId);
      if (!navItems.some((n) => n.startsWith('↳'))) {
        setViewMode('single');
      }
    }
  }, [restrictedGroupId, setSelectedGroupId, navItems]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (suggestionsRef.current && !suggestionsRef.current.contains(event.target as Node)) {
        setShowSuggestions(false);
      }
      if (reportsMenuRef.current && !reportsMenuRef.current.contains(event.target as Node)) {
        setShowReportsMenu(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const filteredGlobalMembers = useMemo(() => {
    if (!restrictedGroupId) return globalMembers;
    return globalMembers.filter((m) => m.grupo_id === restrictedGroupId);
  }, [globalMembers, restrictedGroupId]);

  const filteredMasterPublishers = useMemo(() => {
    if (!restrictedGroupId) return masterPublishers;
    return masterPublishers.filter((p) =>
      filteredGlobalMembers.some((m) => m.publicador_nombre === p.nombre)
    );
  }, [masterPublishers, filteredGlobalMembers, restrictedGroupId]);

  useEffect(() => {
    if (
      !restrictedGroupId ||
      viewMode === 'global' ||
      viewMode === 'directory' ||
      viewMode === 'publishers' ||
      viewMode === 'cards'
    ) {
      fetchGlobalCongregationData();
    }
    if (viewMode !== 'cards') {
      setIsCardViewOpen(false);
    }
  }, [viewMode, currentMonth, restrictedGroupId, fetchGlobalCongregationData]);

  useEffect(() => {
    if (activeTab === '↳ Mi Grupo') setViewMode('single');
    else if (activeTab === '↳ Resumen General') setViewMode('global');
    else if (activeTab === '↳ Lista de Publicadores') setViewMode('cards');
    else if (activeTab === '↳ Directorio') setViewMode('directory');
    else if (activeTab === '↳ Tarjetas') setViewMode('cards');
  }, [activeTab]);

  const handleCreateGroup = async () => {
    if (isReadOnly || restrictedGroupId) return;
    if (await createGroup(newGroupName)) {
      setIsCreatingGroup(false);
      setNewGroupName('');
    }
  };

  const handleAddMember = (name: string) => {
    if (isReadOnly) return;
    addMember(name);
    setSearchTerm('');
  };

  const handleDeleteMember = (id: number) => {
    if (isReadOnly) return;
    deleteMember(id);
    if (editingMember?.id === id) setEditingMember(null);
  };

  const showTempToast = (msg: string) => {
    setActionToast(msg);
    setTimeout(() => setActionToast(''), 2500);
  };

  const masterMap = useMemo(
    () =>
      new Map(masterPublishers.map((p) => [p.nombre.trim().toLowerCase(), p])),
    [masterPublishers]
  );

  // Filter Logic (Search + Status Pill)
  const filteredMembers = useMemo(() => {
    return members.filter((m) => {
      if (!m.publicador_nombre) return false;
      const pub = masterMap.get(m.publicador_nombre.trim().toLowerCase());
      const fullName = pub?.nombre_completo || '';
      const q = searchTerm.toLowerCase().trim();
      if (
        q &&
        !m.publicador_nombre.toLowerCase().includes(q) &&
        !fullName.toLowerCase().includes(q)
      ) {
        return false;
      }

      const r = reports[m.publicador_nombre];
      if (statusFilter === 'submitted') return r !== undefined;
      if (statusFilter === 'pending') return r === undefined;
      if (statusFilter === 'no_studies') return !r || !r.estudios || Number(r.estudios) === 0;
      return true;
    });
  }, [members, masterMap, searchTerm, statusFilter, reports]);

  const filteredSuggestions = useMemo(
    () =>
      masterPublishers
        .filter(
          (p) =>
            p.nombre.toLowerCase().includes(searchTerm.toLowerCase()) &&
            !members.some((m) => m.publicador_nombre === p.nombre)
        )
        .slice(0, 6),
    [masterPublishers, searchTerm, members]
  );

  const noStudiesCount = useMemo(
    () =>
      members.filter((m) => {
        const r = reports[m.publicador_nombre];
        return !r || !r.estudios || Number(r.estudios) === 0;
      }).length,
    [members, reports]
  );

  const stats = useMemo(() => {
    let totalHours = 0;
    let totalStudies = 0;
    let submittedCount = 0;

    const roleStats = {
      pr: { count: 0, hours: 0, studies: 0 },
      pa: { count: 0, hours: 0, studies: 0 },
      pe: { count: 0, hours: 0, studies: 0 },
      pub: { count: 0, hours: 0, studies: 0 },
    };

    members.forEach((m) => {
      const r = reports[m.publicador_nombre];
      const isAux =
        isReportAuxiliar(r) || (m.rol || '').includes('Precursor Auxiliar');
      let roleKey: 'pr' | 'pa' | 'pe' | 'pub' = 'pub';
      if ((m.rol || '').includes('Precursor Especial')) roleKey = 'pe';
      else if ((m.rol || '').includes('Precursor Regular')) roleKey = 'pr';
      else if (isAux) roleKey = 'pa';

      roleStats[roleKey].count++;

      if (r) {
        submittedCount++;
        const h = (Number(r.horas) || 0) + (Number(r.horas_especiales) || 0);
        const s = Number(r.estudios) || 0;
        totalHours += h;
        totalStudies += s;
        roleStats[roleKey].hours += h;
        roleStats[roleKey].studies += s;
      }
    });

    return {
      hours: totalHours,
      studies: totalStudies,
      submitted: submittedCount,
      totalMembers: members.length,
      noStudies: noStudiesCount,
      roles: roleStats,
    };
  }, [members, reports, noStudiesCount]);

  // Multi-month group report computations
  const activeMonthRef = currentMonth || customEndMonth;
  const groupReportPeriod = useMemo(
    () =>
      getMonthsForPreset(
        reportPreset,
        activeMonthRef,
        reportServiceYear,
        reportCalendarYear,
        customStartMonth,
        customEndMonth
      ),
    [
      reportPreset,
      activeMonthRef,
      reportServiceYear,
      reportCalendarYear,
      customStartMonth,
      customEndMonth,
    ]
  );

  useEffect(() => {
    if (!showGroupReportsModal || !currentCongregation || groupReportPeriod.months.length === 0)
      return;
    let cancelled = false;
    const loadRange = async () => {
      setLoadingMultiReports(true);
      try {
        const sorted = [...groupReportPeriod.months].sort();
        const rows = await fetchAllMinistryReports(
          currentCongregation.id,
          sorted[0],
          sorted[sorted.length - 1]
        );
        if (!cancelled) setMultiMonthReports(rows || []);
      } catch (err) {
        console.error('Error loading multi-month group reports:', err);
      } finally {
        if (!cancelled) setLoadingMultiReports(false);
      }
    };
    loadRange();
    return () => {
      cancelled = true;
    };
  }, [showGroupReportsModal, currentCongregation, groupReportPeriod.months]);

  const multiMonthMemberRows = useMemo(() => {
    const byPubMonth = new Map<string, any>();
    multiMonthReports.forEach((r) => {
      byPubMonth.set(
        `${String(r.publicador_nombre || '').trim().toLowerCase()}__${r.mes}`,
        r
      );
    });

    return members.map((m) => {
      const norm = m.publicador_nombre.trim().toLowerCase();
      const pub = masterMap.get(norm);
      let delivered = 0;
      let hours = 0;
      let studies = 0;

      groupReportPeriod.months.forEach((ym) => {
        const r = byPubMonth.get(`${norm}__${ym}`);
        if (r) {
          delivered++;
          if (r.participo !== false) {
            hours += (Number(r.horas) || 0) + (Number(r.horas_especiales) || 0);
            studies += Number(r.estudios) || 0;
          }
        }
      });

      return {
        member: m,
        displayName: pub?.nombre_completo || m.publicador_nombre,
        delivered,
        hours,
        avgHours: delivered > 0 ? Math.round((hours / delivered) * 10) / 10 : 0,
        studies,
      };
    });
  }, [members, masterMap, multiMonthReports, groupReportPeriod.months]);

  const multiMonthTotals = useMemo(() => {
    const hours = multiMonthMemberRows.reduce((a, r) => a + r.hours, 0);
    const studies = multiMonthMemberRows.reduce((a, r) => a + r.studies, 0);
    const delivered = multiMonthMemberRows.reduce((a, r) => a + r.delivered, 0);
    const expected = members.length * groupReportPeriod.months.length;
    return {
      hours,
      studies,
      delivered,
      pct: expected > 0 ? Math.round((delivered / expected) * 100) : 0,
    };
  }, [multiMonthMemberRows, members.length, groupReportPeriod.months.length]);

  const selectedGroupName =
    groups.find((g) => g.id === selectedGroupId)?.nombre || 'Mi Grupo';
  const congName = currentCongregation?.name || 'Congregación';
  const midPoint = Math.ceil(members.length / 2);
  const isMonthLocked =
    members.length > 0 && members.every((m) => reports[m.publicador_nombre]?.locked);
  const pendingCount = stats.totalMembers - stats.submitted;

  // Report Action Handlers
  const handleOpenMonthA4Pdf = () => {
    setShowReportsMenu(false);
    const doc = buildGroupMonthPdfPages(
      congName,
      selectedGroupName,
      currentMonth,
      members,
      reports,
      stats,
      masterPublishers
    );
    setDocPreview({
      isOpen: true,
      title: doc.title,
      fileName: doc.fileName,
      pagesHtml: doc.pages,
      layoutLabel: doc.layoutLabel,
      subtitle: doc.subtitle,
    });
  };

  const handleOpenMultiMonthPdf = () => {
    const rangeDoc = buildGroupMultiMonthPdfPages(
      congName,
      selectedGroupName,
      groupReportPeriod.title,
      groupReportPeriod.months,
      members,
      multiMonthReports,
      masterPublishers
    );
    const monthDoc = buildGroupMonthPdfPages(
      congName,
      selectedGroupName,
      currentMonth,
      members,
      reports,
      stats,
      masterPublishers
    );
    setDocPreview({
      isOpen: true,
      title: rangeDoc.title,
      fileName: rangeDoc.fileName,
      pagesHtml: rangeDoc.pages,
      layoutLabel: rangeDoc.layoutLabel,
      subtitle: rangeDoc.subtitle,
      variants: [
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
          label: `Mes (${formatMonthLabel(currentMonth, true)})`,
          icon: 'file',
          title: monthDoc.title,
          fileName: monthDoc.fileName,
          pages: monthDoc.pages,
          layoutLabel: monthDoc.layoutLabel,
          subtitle: monthDoc.subtitle,
        },
      ],
      activeVariantId: 'range',
    });
  };

  const handleCopyGroupWhatsApp = async () => {
    setShowReportsMenu(false);
    const txt = buildGroupWhatsAppSummary(
      congName,
      selectedGroupName,
      currentMonth,
      members,
      reports,
      stats,
      masterPublishers
    );
    try {
      await navigator.clipboard.writeText(txt);
      showTempToast('Resumen copiado para WhatsApp');
    } catch {
      showTempToast('No se pudo copiar');
    }
  };

  return (
    <div
      className={`w-full max-w-6xl mx-auto px-3 sm:px-5 ${
        isCardViewOpen ? 'py-1' : 'py-2 sm:py-3'
      } relative transition-all`}
    >
      {/* TOP MODULE SWITCHER - COMPACT HEADER */}
      {!isCardViewOpen && (
        <div className="flex flex-col sm:flex-row items-center justify-between gap-1.5 sm:gap-2 mb-2 pb-1.5 sm:pb-2 border-b border-slate-300 dark:border-slate-800/80">
          <div className="flex items-center gap-2">
            <h1 className="text-sm sm:text-lg font-extrabold text-slate-900 dark:text-slate-100 tracking-tight">
              Grupo y Congregación
            </h1>
            {isReadOnly && (
              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-500/10 text-rose-700 dark:text-rose-400 border border-rose-500/30">
                Solo Lectura
              </span>
            )}
          </div>

          <div className="flex items-center gap-0.5 sm:inline-flex bg-slate-200/90 dark:bg-slate-800/90 p-0.5 rounded-xl border border-slate-300 dark:border-slate-700 w-full sm:w-auto">
            {(navItems.includes('Grupo de Congregación') ||
              navItems.includes('↳ Mi Grupo') ||
              restrictedGroupId) && (
              <button
                onClick={() => setViewMode('single')}
                className={`flex-1 sm:flex-initial flex items-center justify-center gap-1 sm:gap-1.5 px-2 sm:px-3 py-1.5 sm:py-1 rounded-lg text-[11px] sm:text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                  viewMode === 'single'
                    ? 'bg-slate-900 dark:bg-blue-600 text-white shadow-sm'
                    : 'text-slate-700 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white'
                }`}
              >
                <Users className="w-3.5 h-3.5 shrink-0" />
                <span>Mi Grupo</span>
              </button>
            )}
            {(navItems.includes('Grupo de Congregación') ||
              navItems.includes('↳ Resumen General')) &&
              !restrictedGroupId && (
                <button
                  onClick={() => setViewMode('global')}
                  className={`flex-1 sm:flex-initial flex items-center justify-center gap-1 sm:gap-1.5 px-2 sm:px-3 py-1.5 sm:py-1 rounded-lg text-[11px] sm:text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                    viewMode === 'global'
                      ? 'bg-slate-900 dark:bg-blue-600 text-white shadow-sm'
                      : 'text-slate-700 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white'
                  }`}
                >
                  <LayoutDashboard className="w-3.5 h-3.5 shrink-0" />
                  <span>Resumen</span>
                  {inactiveCandidates &&
                    inactiveCandidates.some((c) => !c.isAlreadyInInactiveGroup) && (
                      <span
                        className="font-mono text-[10px] font-extrabold text-rose-500 dark:text-rose-300 shrink-0"
                        title={`${
                          inactiveCandidates.filter((c) => !c.isAlreadyInInactiveGroup)
                            .length
                        } publicadores inactivos (6 meses)`}
                      >
                        ({inactiveCandidates.filter((c) => !c.isAlreadyInInactiveGroup).length})
                      </span>
                    )}
                </button>
              )}

            {(navItems.includes('Grupo de Congregación') ||
              navItems.includes('↳ Lista de Publicadores')) && (
              <button
                onClick={() => setViewMode('cards')}
                className={`flex-1 sm:flex-initial flex items-center justify-center gap-1 sm:gap-1.5 px-2 sm:px-3 py-1.5 sm:py-1 rounded-lg text-[11px] sm:text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                  ['publishers', 'cards'].includes(viewMode)
                    ? 'bg-slate-900 dark:bg-blue-600 text-white shadow-sm'
                    : 'text-slate-700 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white'
                }`}
              >
                <FolderArchive className="w-3.5 h-3.5 shrink-0" />
                <span>Publicadores</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* SQL Migration Help Alert */}
      {missingColumns.length > 0 && showSqlHelp && !isReadOnly && (
        <div className="mb-3 p-3 rounded-xl border border-amber-300 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200">
          <div className="flex justify-between items-center mb-1 font-bold">
            <span>Actualización de base de datos sugerida (SQL Editor en Supabase)</span>
            <button
              onClick={() => setShowSqlHelp(false)}
              className="cursor-pointer hover:opacity-75"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <pre className="p-2 rounded bg-slate-900 text-slate-100 text-[11px] overflow-x-auto">
            {`ALTER TABLE publicadores ADD COLUMN IF NOT EXISTS nombre_completo TEXT, ADD COLUMN IF NOT EXISTS clasificacion_vmt TEXT, ADD COLUMN IF NOT EXISTS inicio_precursor_mes TEXT;`}
          </pre>
        </div>
      )}

      {/* --- VIEW: GLOBAL SUMMARY --- */}
      {viewMode === 'global' && !restrictedGroupId && (
        <CongregationSummary
          data={globalStats}
          month={currentMonth}
          loading={loadingGlobal}
          monthlyChanges={monthlyChanges}
          pioneersWithoutHours={pioneersWithoutHours}
          inactiveCandidates={inactiveCandidates}
          publishersWithoutStudies={publishersWithoutStudies}
          onMoveToInactiveGroup={moveToInactiveGroup}
          onMoveAllToInactiveGroup={moveAllToInactiveGroup}
          onSelectGroup={(groupId) => {
            setSelectedGroupId(groupId);
            setViewMode('single');
          }}
        />
      )}

      {/* --- VIEW: PUBLISHERS LIST --- */}
      {viewMode === 'publishers' && (
        <GlobalPublishersList
          groups={groups}
          globalMembers={filteredGlobalMembers}
          masterPublishers={filteredMasterPublishers}
          currentMonth={currentMonth}
          onRefresh={handleGlobalRefresh}
          isReadOnly={isReadOnly}
        />
      )}

      {/* --- VIEW: DIRECTORY --- */}
      {viewMode === 'directory' && (
        <GlobalDirectory
          groups={groups}
          globalMembers={filteredGlobalMembers}
          masterPublishers={filteredMasterPublishers}
        />
      )}

      {/* --- VIEW: CARDS --- */}
      {viewMode === 'cards' && (
        <PublisherCards
          globalMembers={filteredGlobalMembers}
          masterPublishers={filteredMasterPublishers}
          updatePublisherDetails={updatePublisherDetails}
          updateMemberRole={updateMemberRole}
          transferPublisherToCongregation={transferPublisherToCongregation}
          groups={groups}
          currentMonth={currentMonth}
          onRefresh={handleGlobalRefresh}
          isReadOnly={isReadOnly}
          onCardOpenChange={setIsCardViewOpen}
        />
      )}

      {/* --- VIEW: SINGLE GROUP (COMPACT PC TABLE-FIRST WORKSPACE) --- */}
      {viewMode === 'single' && (
        <>
          {editingMember && (
            <EditMemberModal
              member={editingMember}
              publisherDetails={masterPublishers.find(
                (p) => p.nombre === editingMember.publicador_nombre
              )}
              reportEntry={reports[editingMember.publicador_nombre]}
              visitData={visits[editingMember.publicador_nombre] || { date: '', notes: '' }}
              onClose={() => setEditingMember(null)}
              onReportChange={isReadOnly ? () => {} : updateLocalReport}
              onVisitChange={isReadOnly ? () => {} : updateLocalVisit}
              onUpdateRole={isReadOnly ? () => {} : updateMemberRole}
              onUpdatePublisherDetails={isReadOnly ? () => {} : updatePublisherDetails}
              onSave={isReadOnly ? () => {} : saveRow}
              onDelete={isReadOnly ? () => {} : handleDeleteMember}
              onRemoveReport={isReadOnly ? () => {} : removeLocalReport}
              isReadOnly={isReadOnly}
            />
          )}

          {showPreview && (
            <PreviewModal
              onClose={() => setShowPreview(false)}
              groupName={selectedGroupName}
              month={currentMonth}
              stats={stats}
              col1={members.slice(0, midPoint)}
              col2={members.slice(midPoint)}
              reports={reports}
            />
          )}

          {showDirectory && (
            <DirectoryModal
              onClose={() => setShowDirectory(false)}
              groupName={selectedGroupName}
              col1={members.slice(0, midPoint)}
              col2={members.slice(midPoint)}
              masterPublishers={masterPublishers}
            />
          )}

          {showSummary && (
            <SummaryModal
              onClose={() => setShowSummary(false)}
              members={members}
              reports={reports}
              groupName={selectedGroupName}
              month={currentMonth}
              masterPublishers={masterPublishers}
            />
          )}

          <div className="mi-grupo-view ds-card p-2.5 sm:p-4 space-y-2 sm:space-y-2.5">
            {/* STREAMLINED TOP CONTROLS: GROUP + MONTH + SINGLE-ROW ACTIONS */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2 pb-2 border-b border-slate-300 dark:border-slate-800">
              <div className="flex-1 min-w-0 lg:max-w-lg">
                <ControlPanel
                  groups={groups}
                  selectedGroupId={selectedGroupId}
                  onGroupChange={setSelectedGroupId}
                  currentMonth={currentMonth}
                  onMonthChange={setCurrentMonth}
                  isCreating={isCreatingGroup}
                  setIsCreating={setIsCreatingGroup}
                  newGroupName={newGroupName}
                  setNewGroupName={setNewGroupName}
                  onCreateGroup={handleCreateGroup}
                  isReadOnly={isReadOnly}
                  disableGroupSelect={!!restrictedGroupId}
                  isMonthLocked={isMonthLocked}
                  onToggleLock={(isLocking) => {
                    setLockPinInput('');
                    setLockPinError('');
                    setLockModalMode(isLocking ? 'lock' : 'unlock');
                  }}
                />
              </div>

              {/* Single-Line Actions Toolbar */}
              {selectedGroupId && (
                <div className="flex items-center justify-between lg:justify-end gap-1.5 w-full lg:w-auto min-w-0">
                  <div className="flex items-center bg-slate-200 dark:bg-slate-800 p-0.5 rounded-lg border border-slate-300 dark:border-slate-700 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleSelectMemberLayout('table')}
                      className={`px-2 sm:px-2.5 py-1 rounded-md text-[11px] sm:text-xs font-bold flex items-center gap-1 transition-all cursor-pointer whitespace-nowrap ${
                        memberLayout === 'table'
                          ? 'bg-slate-900 dark:bg-blue-600 text-white shadow-sm'
                          : 'text-slate-700 dark:text-slate-400 hover:text-slate-950 dark:hover:text-slate-200'
                      }`}
                      title="Vista en tabla compacta"
                    >
                      <TableIcon className="w-3.5 h-3.5" />
                      <span>Tabla</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSelectMemberLayout('cards')}
                      className={`px-2 sm:px-2.5 py-1 rounded-md text-[11px] sm:text-xs font-bold flex items-center gap-1 transition-all cursor-pointer whitespace-nowrap ${
                        memberLayout === 'cards'
                          ? 'bg-slate-900 dark:bg-blue-600 text-white shadow-sm'
                          : 'text-slate-700 dark:text-slate-400 hover:text-slate-950 dark:hover:text-slate-200'
                      }`}
                      title="Vista en tarjetas"
                    >
                      <LayoutList className="w-3.5 h-3.5" />
                      <span>Tarjetas</span>
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setShowDirectory(true)}
                      className="h-7 sm:h-8 px-2 sm:px-2.5 rounded-lg text-[11px] sm:text-xs font-bold inline-flex items-center gap-1 bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-700 cursor-pointer whitespace-nowrap"
                    >
                      <Contact className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400" />
                      <span>Directorio</span>
                    </button>

                    {/* Reportes Dropdown (anchored right edge so it fits mobile screens) */}
                    <div className="relative" ref={reportsMenuRef}>
                      <button
                        type="button"
                        onClick={() => setShowReportsMenu((prev) => !prev)}
                        className="h-7 sm:h-8 px-2 sm:px-2.5 rounded-lg text-[11px] sm:text-xs font-bold inline-flex items-center gap-1 bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/60 dark:hover:bg-blue-900/60 text-blue-800 dark:text-blue-200 border border-blue-200 dark:border-blue-800 cursor-pointer whitespace-nowrap"
                      >
                        <BarChart3 className="w-3.5 h-3.5" />
                        <span>Reportes</span>
                        <ChevronDown className="w-3 h-3 opacity-75" />
                      </button>

                      {showReportsMenu && (
                        <div className="absolute right-0 mt-1.5 w-64 bg-white dark:bg-slate-900 rounded-xl border border-slate-300 dark:border-slate-700 shadow-xl z-40 py-1.5 text-left">
                          <button
                            onClick={() => {
                              setShowReportsMenu(false);
                              setShowSummary(true);
                            }}
                            className="w-full px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2.5 cursor-pointer"
                          >
                            <PieChart className="w-4 h-4 text-emerald-600 shrink-0" />
                            <div>
                              <div className="font-bold">Balance del Grupo (Mes)</div>
                              <div className="text-[10px] text-slate-500 dark:text-slate-400">
                                Desglose por precursor y publicador
                              </div>
                            </div>
                          </button>

                          <button
                            onClick={handleOpenMonthA4Pdf}
                            className="w-full px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2.5 cursor-pointer"
                          >
                            <FileText className="w-4 h-4 text-rose-600 shrink-0" />
                            <div>
                              <div className="font-bold">Informe Mensual PDF (A4)</div>
                              <div className="text-[10px] text-slate-500 dark:text-slate-400">
                                Vista previa oficial e impresión
                              </div>
                            </div>
                          </button>

                          <button
                            onClick={() => {
                              setShowReportsMenu(false);
                              setShowPreview(true);
                            }}
                            className="w-full px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2.5 cursor-pointer"
                          >
                            <Printer className="w-4 h-4 text-amber-600 shrink-0" />
                            <div>
                              <div className="font-bold">Vista Rápida / Imagen PNG</div>
                              <div className="text-[10px] text-slate-500 dark:text-slate-400">
                                Ideal para enviar por WhatsApp
                              </div>
                            </div>
                          </button>

                          <button
                            onClick={() => {
                              setShowReportsMenu(false);
                              setShowGroupReportsModal(true);
                            }}
                            className="w-full px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2.5 cursor-pointer"
                          >
                            <BarChart3 className="w-4 h-4 text-blue-600 shrink-0" />
                            <div>
                              <div className="font-bold">Centro Consolidado Multi-Mes</div>
                              <div className="text-[10px] text-slate-500 dark:text-slate-400">
                                3m, 6m, Año de Servicio y rangos
                              </div>
                            </div>
                          </button>

                          <div className="my-1 border-t border-slate-100 dark:border-slate-800" />

                          <button
                            onClick={() => {
                              setShowReportsMenu(false);
                              exportGroupMonthCsv(
                                congName,
                                selectedGroupName,
                                currentMonth,
                                members,
                                reports,
                                masterPublishers
                              );
                              showTempToast('Archivo CSV del grupo descargado');
                            }}
                            className="w-full px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2.5 cursor-pointer"
                          >
                            <Download className="w-4 h-4 text-emerald-600 shrink-0" />
                            <div>
                              <div className="font-bold">Exportar Mes a CSV / Excel</div>
                              <div className="text-[10px] text-slate-500 dark:text-slate-400">
                                Listado completo con horas y cursos
                              </div>
                            </div>
                          </button>

                          <button
                            onClick={handleCopyGroupWhatsApp}
                            className="w-full px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2.5 cursor-pointer"
                          >
                            <Copy className="w-4 h-4 text-sky-600 shrink-0" />
                            <div>
                              <div className="font-bold">Copiar Resumen WhatsApp</div>
                              <div className="text-[10px] text-slate-500 dark:text-slate-400">
                                Totales y lista de pendientes
                              </div>
                            </div>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* SEARCH + TOAST ROW */}
            {selectedGroupId && (
              <div className="flex flex-col sm:flex-row sm:items-center gap-1.5">
                <div className="flex-1 min-w-0" ref={suggestionsRef}>
                  <AddMemberInput
                    searchTerm={searchTerm}
                    onSearchChange={setSearchTerm}
                    showSuggestions={showSuggestions}
                    setShowSuggestions={setShowSuggestions}
                    filteredSuggestions={filteredSuggestions}
                    onAdd={handleAddMember}
                    filteredMembersCount={filteredMembers.length}
                  />
                </div>
                {actionToast && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 px-2.5 py-1 rounded-lg border border-emerald-200 dark:border-emerald-800 whitespace-nowrap shrink-0">
                    <Check className="w-3 h-3" /> {actionToast}
                  </span>
                )}
              </div>
            )}

            {/* COMPACT SINGLE-LINE KPI + SINGLE-LINE FILTER BAR (NO NESTED BOXES) */}
            {selectedGroupId && (
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-1.5 border border-slate-300 dark:border-slate-800 rounded-xl bg-slate-200/75 dark:bg-slate-800/40 px-2 py-1.5 sm:px-3">
                <div className="grid grid-cols-4 divide-x divide-slate-300 dark:divide-slate-700 flex-1 min-w-0">
                  <div className="min-w-0 px-1 sm:px-2.5 flex items-baseline justify-center sm:justify-start gap-1">
                    <span className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">
                      Hrs
                    </span>
                    <span className="text-xs sm:text-sm font-extrabold font-mono tabular-nums text-blue-700 dark:text-blue-300">
                      {stats.hours.toLocaleString()}h
                    </span>
                  </div>
                  <div className="min-w-0 px-1 sm:px-2.5 flex items-baseline justify-center sm:justify-start gap-1">
                    <span className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">
                      Inf.
                    </span>
                    <span className="text-xs sm:text-sm font-extrabold font-mono tabular-nums text-slate-900 dark:text-white">
                      {stats.submitted}/{stats.totalMembers}
                    </span>
                  </div>
                  <div className="min-w-0 px-1 sm:px-2.5 flex items-baseline justify-center sm:justify-start gap-1">
                    <span className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">
                      Est.
                    </span>
                    <span className="text-xs sm:text-sm font-extrabold font-mono tabular-nums text-slate-900 dark:text-white">
                      {stats.studies}
                    </span>
                  </div>
                  <div className="min-w-0 px-1 sm:px-2.5 flex items-baseline justify-center sm:justify-start gap-1">
                    <span className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">
                      Prec.
                    </span>
                    <span className="text-xs sm:text-sm font-extrabold font-mono tabular-nums text-amber-700 dark:text-amber-300">
                      {stats.roles.pr.count + stats.roles.pa.count + stats.roles.pe.count}
                    </span>
                  </div>
                </div>

                {/* Single-Row Filter Tabs */}
                <div className="grid grid-cols-4 sm:flex sm:items-center gap-1 border-t lg:border-t-0 lg:border-l border-slate-300 dark:border-slate-700 pt-1.5 lg:pt-0 lg:pl-3">
                  {(
                    [
                      { id: 'all', shortLabel: `Todos ${members.length}`, label: `Todos (${members.length})` },
                      { id: 'submitted', shortLabel: `Entr. ${stats.submitted}`, label: `Entreg. (${stats.submitted})` },
                      { id: 'pending', shortLabel: `Pend. ${pendingCount}`, label: `Pend. (${pendingCount})` },
                      { id: 'no_studies', shortLabel: `0 Est. ${noStudiesCount}`, label: `0 Est. (${noStudiesCount})` },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setStatusFilter(f.id)}
                      className={`px-1 sm:px-2.5 py-1 rounded-md text-[10.5px] sm:text-[11px] font-bold cursor-pointer transition-colors whitespace-nowrap text-center ${
                        statusFilter === f.id
                          ? 'bg-slate-900 dark:bg-blue-600 text-white shadow-sm'
                          : 'text-slate-700 dark:text-slate-300 hover:bg-slate-200/80 dark:hover:bg-slate-700'
                      }`}
                    >
                      <span className="sm:hidden">{f.shortLabel}</span>
                      <span className="hidden sm:inline">{f.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* MEMBER VIEW: FIXED-COLUMN EDITORIAL TABLE VS MOBILE CARDS */}
            {loading ? (
              <div className="flex flex-col items-center justify-center py-8 gap-2 text-slate-400">
                <Loader2 className="w-5 h-5 animate-spin text-blue-600" />
                <span className="text-xs font-semibold">Cargando publicadores...</span>
              </div>
            ) : memberLayout === 'table' ? (
              <div className="space-y-1.5 min-w-0">
                <div className="text-[11px] text-slate-600 dark:text-slate-300 py-1.5 px-3 bg-slate-200/80 dark:bg-slate-800/70 rounded-lg border border-slate-300 dark:border-slate-700 flex items-center justify-between sm:hidden">
                  <span className="font-semibold">Desliza la tabla para ver todas las columnas</span>
                  <ArrowLeftRight className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400 shrink-0" />
                </div>
                <div className="ds-table-wrap">
                  <table className="ds-table-fixed text-xs min-w-[600px] md:min-w-[720px]">
                    <colgroup>
                      <col className="w-[34px] md:w-[44px]" />
                      <col className="w-[27%]" />
                      <col className="w-[15%] md:w-[14%]" />
                      <col className="w-[11%]" />
                      <col className="w-[10%]" />
                      <col className="w-[23%] md:w-[24%]" />
                      <col className="w-[54px] md:w-[72px]" />
                    </colgroup>
                    <thead>
                      <tr>
                        <th className="ds-th text-center">#</th>
                        <th className="ds-th text-left">Publicador</th>
                        <th className="ds-th text-center">Estado</th>
                        <th className="ds-th text-right">Horas</th>
                        <th className="ds-th text-right">Estudios</th>
                        <th className="ds-th text-left">Notas</th>
                        <th className="ds-th text-center">Acción</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800">
                    {filteredMembers.map((m, idx) => {
                      const pub = masterMap.get(m.publicador_nombre.trim().toLowerCase());
                      const displayName = pub?.nombre_completo || m.publicador_nombre;
                      const r = reports[m.publicador_nombre];
                      const hasReport = r !== undefined;
                      const baseHours = r ? Number(r.horas) || 0 : 0;
                      const specialHours = r ? Number(r.horas_especiales) || 0 : 0;
                      const totalHours = baseHours + specialHours;
                      const studies = r ? Number(r.estudios) || 0 : 0;
                      const isAux =
                        isReportAuxiliar(r) || (m.rol || '').includes('Precursor Auxiliar');
                      const isRegOrEsp =
                        (m.rol || '').includes('Precursor Regular') ||
                        (m.rol || '').includes('Precursor Especial');
                      const missingHoursAlert =
                        isRegOrEsp && (!r || r.participo === false || totalHours < 1);
                      const cleanedNotes = cleanNotes(r?.notas || '');

                      const roleTokens: string[] = [];
                      const rolStr = m.rol || '';
                      if (rolStr.includes('Precursor Especial')) roleTokens.push('Precursor Especial');
                      else if (rolStr.includes('Precursor Regular')) roleTokens.push('Precursor Regular');
                      if (isAux) roleTokens.push('Auxiliar');
                      if (rolStr.includes('Anciano')) roleTokens.push('Anciano');
                      if (rolStr.includes('Siervo')) roleTokens.push('Siervo M.');
                      const roleLine = roleTokens.length > 0 ? roleTokens.join(' · ') : 'Publicador';

                      return (
                        <tr
                          key={m.id}
                          onClick={() => setEditingMember(m)}
                          className={`cursor-pointer transition-colors ${
                            missingHoursAlert
                              ? 'bg-amber-50/75 dark:bg-amber-950/15 hover:bg-amber-100/80 dark:hover:bg-amber-950/30'
                              : idx % 2 === 1
                              ? 'bg-slate-100/90 dark:bg-slate-800/25 hover:bg-blue-100/60 dark:hover:bg-slate-800/55'
                              : 'bg-white dark:bg-transparent hover:bg-blue-100/60 dark:hover:bg-slate-800/55'
                          }`}
                        >
                          <td className="ds-td text-center font-mono tabular-nums text-[11px] text-slate-400">
                            {idx + 1}
                          </td>
                          <td className="ds-td">
                            <div className="flex flex-col min-w-0">
                              <div className="flex items-center gap-1.5 min-w-0">
                                <span
                                  className="font-bold text-slate-900 dark:text-slate-100 truncate"
                                  title={displayName}
                                >
                                  {displayName}
                                </span>
                                {missingHoursAlert && (
                                  <span title="Falta mínimo 1h" className="inline-flex shrink-0">
                                    <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
                                  </span>
                                )}
                              </div>
                              <span
                                className={`text-[10.5px] font-medium truncate ${
                                  roleTokens.some((t) => t.includes('Precursor') || t === 'Auxiliar')
                                    ? 'text-amber-700 dark:text-amber-300'
                                    : 'text-slate-500 dark:text-slate-400'
                                }`}
                              >
                                {roleLine}
                              </span>
                            </div>
                          </td>
                          <td className="ds-td text-center">
                            {!hasReport ? (
                              <span className="inline-flex items-center justify-center gap-1 px-2 py-0.5 rounded-md text-[10.5px] font-bold bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60 whitespace-nowrap">
                                <Clock className="w-3 h-3 shrink-0" /> Pendiente
                              </span>
                            ) : r.participo === false ? (
                              <span className="inline-flex items-center justify-center gap-1 px-2 py-0.5 rounded-md text-[10.5px] font-bold bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800/60 whitespace-nowrap">
                                <XCircle className="w-3 h-3 shrink-0" /> No part.
                              </span>
                            ) : (
                              <span className="inline-flex items-center justify-center gap-1 px-2 py-0.5 rounded-md text-[10.5px] font-bold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60 whitespace-nowrap">
                                <CheckCircle2 className="w-3 h-3 shrink-0" /> Entregado
                              </span>
                            )}
                          </td>
                          <td className="ds-td text-right font-mono tabular-nums font-bold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                            {hasReport && r.participo !== false ? (
                              totalHours > 0 ? (
                                <div className="flex flex-col items-end leading-tight">
                                  <span>{totalHours}h</span>
                                  {specialHours > 0 && (
                                    <span className="text-[9.5px] font-semibold text-blue-600 dark:text-blue-400">
                                      +{specialHours} esp
                                    </span>
                                  )}
                                </div>
                              ) : (
                                <span className="font-sans text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                                  Sí
                                </span>
                              )
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                          </td>
                          <td className="ds-td text-right font-mono tabular-nums font-bold text-blue-700 dark:text-blue-300 whitespace-nowrap">
                            {studies > 0 ? studies : <span className="text-slate-400">—</span>}
                          </td>
                          <td
                            className="ds-td text-left text-[11px] text-slate-600 dark:text-slate-400 truncate"
                            title={cleanedNotes || ''}
                          >
                            {cleanedNotes || <span className="text-slate-400">—</span>}
                          </td>
                          <td className="ds-td text-center">
                            <span className="inline-flex items-center justify-center w-7 h-7 rounded-lg text-slate-500 hover:text-blue-700 dark:hover:text-blue-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors">
                              <Edit2 className="w-3.5 h-3.5" />
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                    {filteredMembers.length === 0 && (
                      <tr>
                        <td
                          colSpan={7}
                          className="py-8 text-center text-xs text-slate-500 dark:text-slate-400 font-medium"
                        >
                          {searchTerm || statusFilter !== 'all'
                            ? 'No hay publicadores que coincidan con el filtro.'
                            : 'No hay publicadores registrados en este grupo.'}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
                </div>
              </div>
            ) : (
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 overflow-hidden bg-white dark:bg-slate-900">
                <div className="flex flex-col divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredMembers.map((m) => {
                    const pub = masterMap.get(m.publicador_nombre.trim().toLowerCase());
                    const enrichedMember = {
                      ...m,
                      publicador_nombre: pub?.nombre_completo || m.publicador_nombre,
                    };
                    return (
                      <MemberItem
                        key={m.id}
                        member={enrichedMember}
                        report={reports[m.publicador_nombre]}
                        onClick={() => setEditingMember(m)}
                      />
                    );
                  })}
                </div>
                {filteredMembers.length === 0 && (
                  <div className="py-6 text-center text-xs text-slate-400">
                    No hay publicadores que coincidan con el criterio.
                  </div>
                )}
              </div>
            )}
          </div>
        </>
      )}

      {/* --- CENTRO CONSOLIDADO MULTI-MES DE GRUPO MODAL --- */}
      {showGroupReportsModal &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[9990] flex items-center justify-center p-2 sm:p-4 bg-slate-950/70 backdrop-blur-sm"
            onClick={() => setShowGroupReportsModal(false)}
          >
            <div
              className="ds-modal-card max-w-4xl w-full max-h-[92vh] flex flex-col"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-4 sm:px-6 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 bg-slate-900 dark:bg-slate-950 text-white">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-white/10 border border-white/15 flex items-center justify-center text-blue-300 shrink-0">
                    <BarChart3 className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-sm sm:text-base font-extrabold text-white truncate">
                      Reportes Consolidados — {selectedGroupName}
                    </h3>
                    <p className="text-xs text-slate-300 truncate">
                      {congName} · {groupReportPeriod.title}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setShowGroupReportsModal(false)}
                  className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Filter Tabs + 2-col PC / 1-col Mobile Period Controls */}
              <div className="px-4 sm:px-6 py-3 border-b border-slate-200 dark:border-slate-800 space-y-3 bg-slate-50/70 dark:bg-slate-900/60">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { id: 'current', label: 'Mes actual' },
                      { id: '3m', label: 'Últimos 3 meses' },
                      { id: '6m', label: 'Últimos 6 meses' },
                      { id: 'service_year', label: 'Año de Servicio' },
                      { id: 'calendar_year', label: 'Año Calendario' },
                      { id: 'custom', label: 'Personalizado' },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      onClick={() => setReportPreset(tab.id)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold border cursor-pointer transition-colors whitespace-nowrap ${
                        reportPreset === tab.id
                          ? 'bg-slate-900 dark:bg-blue-600 text-white border-slate-900 dark:border-blue-600'
                          : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                {reportPreset === 'service_year' && (
                  <div className="ds-form-grid">
                    <div>
                      <label className="ds-label">Seleccionar Año de Servicio</label>
                      <select
                        value={reportServiceYear}
                        onChange={(e) => setReportServiceYear(Number(e.target.value))}
                        className="ds-select h-9 min-h-9 py-1 text-xs font-bold cursor-pointer"
                      >
                        {[0, 1, 2, 3].map((d) => {
                          const yr = new Date().getFullYear() + 1 - d;
                          return (
                            <option key={yr} value={yr}>
                              Año de Servicio {yr} (Sep {yr - 1} – Ago {yr})
                            </option>
                          );
                        })}
                      </select>
                    </div>
                  </div>
                )}

                {reportPreset === 'calendar_year' && (
                  <div className="ds-form-grid">
                    <div>
                      <label className="ds-label">Seleccionar Año Calendario</label>
                      <select
                        value={reportCalendarYear}
                        onChange={(e) => setReportCalendarYear(Number(e.target.value))}
                        className="ds-select h-9 min-h-9 py-1 text-xs font-bold cursor-pointer"
                      >
                        {[0, 1, 2].map((d) => {
                          const yr = new Date().getFullYear() - d;
                          return (
                            <option key={yr} value={yr}>
                              Año {yr} (Ene – Dic)
                            </option>
                          );
                        })}
                      </select>
                    </div>
                  </div>
                )}

                {reportPreset === 'custom' && (
                  <div className="ds-form-grid">
                    <div>
                      <label className="ds-label">Mes Inicial</label>
                      <input
                        type="month"
                        value={customStartMonth}
                        onChange={(e) => setCustomStartMonth(e.target.value)}
                        className="ds-input h-9 min-h-9 py-1 px-3 text-xs"
                      />
                    </div>
                    <div>
                      <label className="ds-label">Mes Final</label>
                      <input
                        type="month"
                        value={customEndMonth}
                        onChange={(e) => setCustomEndMonth(e.target.value)}
                        className="ds-input h-9 min-h-9 py-1 px-3 text-xs"
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
                <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl bg-slate-50/70 dark:bg-slate-800/30">
                  <div className="p-3">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Integrantes
                    </div>
                    <div className="text-xl font-extrabold font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
                      {members.length}
                    </div>
                  </div>
                  <div className="p-3">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Horas Acumuladas
                    </div>
                    <div className="text-xl font-extrabold font-mono tabular-nums text-blue-700 dark:text-blue-300 mt-0.5">
                      {multiMonthTotals.hours.toLocaleString()}h
                    </div>
                  </div>
                  <div className="p-3">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Estudios Bíblicos
                    </div>
                    <div className="text-xl font-extrabold font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
                      {multiMonthTotals.studies}
                    </div>
                  </div>
                  <div className="p-3">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Participación
                    </div>
                    <div className="text-xl font-extrabold font-mono tabular-nums text-emerald-700 dark:text-emerald-300 mt-0.5">
                      {multiMonthTotals.pct}%
                    </div>
                  </div>
                </div>

                {loadingMultiReports ? (
                  <div className="py-10 flex items-center justify-center gap-2 text-xs text-slate-500">
                    <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
                    <span>Cargando historial de informes...</span>
                  </div>
                ) : (
                  <div className="ds-table-wrap">
                    <table className="ds-table-fixed text-xs min-w-[600px]">
                      <colgroup>
                        <col style={{ width: '27%' }} />
                        <col style={{ width: '23%' }} />
                        <col style={{ width: '12%' }} />
                        <col style={{ width: '13%' }} />
                        <col style={{ width: '13%' }} />
                        <col style={{ width: '12%' }} />
                      </colgroup>
                      <thead>
                        <tr>
                          <th className="ds-th text-left">Publicador</th>
                          <th className="ds-th text-left">Nombramiento</th>
                          <th className="ds-th text-center">Meses</th>
                          <th className="ds-th text-right">Total Hrs</th>
                          <th className="ds-th text-right">Prom/Mes</th>
                          <th className="ds-th text-right">Total Est.</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800 font-mono tabular-nums">
                        {multiMonthMemberRows.map((r) => (
                          <tr
                            key={r.member.id}
                            className="hover:bg-slate-50 dark:hover:bg-slate-800/40"
                          >
                            <td className="ds-td text-left font-sans font-bold text-slate-900 dark:text-slate-100 truncate">
                              {r.displayName}
                            </td>
                            <td className="ds-td text-left font-sans text-slate-600 dark:text-slate-400 truncate">
                              {r.member.rol || 'Publicador'}
                            </td>
                            <td className="ds-td text-center font-bold text-slate-700 dark:text-slate-300">
                              {r.delivered}/{groupReportPeriod.months.length}
                            </td>
                            <td className="ds-td text-right font-extrabold text-blue-700 dark:text-blue-300">
                              {r.hours}h
                            </td>
                            <td className="ds-td text-right text-slate-600 dark:text-slate-300">
                              {r.avgHours}h
                            </td>
                            <td className="ds-td text-right font-bold text-slate-900 dark:text-slate-100">
                              {r.studies}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <div className="px-4 sm:px-6 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/90 flex flex-wrap items-center justify-end gap-2">
                <button
                  onClick={() => {
                    exportGroupRangeCsv(
                      congName,
                      selectedGroupName,
                      groupReportPeriod.months,
                      members,
                      multiMonthReports,
                      masterPublishers
                    );
                    showTempToast('Consolidado CSV descargado');
                  }}
                  className="ds-btn-secondary py-2 px-3.5 text-xs cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-emerald-600" />
                  <span>CSV / Excel</span>
                </button>
                <button
                  onClick={() => {
                    const doc = buildGroupMultiMonthPdfPages(
                      congName,
                      selectedGroupName,
                      groupReportPeriod.title,
                      groupReportPeriod.months,
                      members,
                      multiMonthReports,
                      masterPublishers
                    );
                    printHtmlDocument(doc.pages.join(''), doc.title);
                  }}
                  className="ds-btn-secondary py-2 px-3.5 text-xs cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5 text-slate-500" />
                  <span>Imprimir</span>
                </button>
                <button
                  onClick={handleOpenMultiMonthPdf}
                  className="ds-btn-primary py-2 px-4 text-xs cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>Vista Previa / PDF</span>
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* A4 DOCUMENT PREVIEW MODAL FOR GROUP REPORTS */}
      <DocumentPreviewModal
        isOpen={docPreview.isOpen}
        onClose={() => setDocPreview((prev) => ({ ...prev, isOpen: false }))}
        title={docPreview.title}
        fileName={docPreview.fileName}
        pagesHtml={docPreview.pagesHtml}
        layoutLabel={docPreview.layoutLabel}
        subtitle={docPreview.subtitle}
        variants={docPreview.variants}
        activeVariantId={docPreview.activeVariantId}
      />

      {/* LOCK / UNLOCK GROUP MONTH MODAL */}
      {lockModalMode &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[9995] flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm"
            onClick={() => setLockModalMode(null)}
          >
            <div
              className="ds-modal-card w-full max-w-sm p-5 space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center gap-3">
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                    lockModalMode === 'lock'
                      ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 border border-amber-200 dark:border-amber-800'
                      : 'bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-800'
                  }`}
                >
                  {lockModalMode === 'lock' ? (
                    <Lock className="w-5 h-5" />
                  ) : (
                    <Unlock className="w-5 h-5" />
                  )}
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white truncate">
                    {lockModalMode === 'lock'
                      ? 'Cerrar y bloquear mes'
                      : 'Desbloquear mes del grupo'}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    {selectedGroupName} · {currentMonth}
                  </p>
                </div>
              </div>

              {lockModalMode === 'lock' ? (
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  Al bloquear este mes se protegerán los informes guardados contra ediciones accidentales. Podrás desbloquearlo luego con la clave de edición.
                </p>
              ) : (
                <div className="space-y-2">
                  <label className="ds-label">Clave de desbloqueo</label>
                  <input
                    type="password"
                    autoFocus
                    value={lockPinInput}
                    onChange={(e) => {
                      setLockPinInput(e.target.value);
                      setLockPinError('');
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        if (!lockPinInput.trim()) {
                          setLockPinError('Ingresa la clave para continuar.');
                          return;
                        }
                        toggleGroupMonthLock(false, lockPinInput.trim());
                        setLockModalMode(null);
                      }
                    }}
                    placeholder="Ingresa la clave..."
                    className="ds-input font-mono"
                  />
                  {lockPinError && (
                    <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                      {lockPinError}
                    </p>
                  )}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setLockModalMode(null)}
                  className="ds-btn-secondary py-2 px-3.5 text-xs cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (lockModalMode === 'lock') {
                      toggleGroupMonthLock(true);
                      setLockModalMode(null);
                    } else {
                      if (!lockPinInput.trim()) {
                        setLockPinError('Ingresa la clave para continuar.');
                        return;
                      }
                      toggleGroupMonthLock(false, lockPinInput.trim());
                      setLockModalMode(null);
                    }
                  }}
                  className="ds-btn-primary py-2 px-4 text-xs cursor-pointer"
                >
                  {lockModalMode === 'lock' ? 'Bloquear mes' : 'Desbloquear'}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {statusMessage && (
        <div
          className={`fixed bottom-5 left-1/2 -translate-x-1/2 z-[9998] px-4 py-2.5 rounded-xl shadow-xl font-bold text-xs sm:text-sm text-white max-w-sm text-center border ${
            statusMessage.type === 'error'
              ? 'bg-rose-600 border-rose-500'
              : statusMessage.type === 'info'
              ? 'bg-blue-600 border-blue-500'
              : 'bg-emerald-600 border-emerald-500'
          }`}
        >
          {statusMessage.text}
        </div>
      )}
    </div>
  );
};

export default GrupoCongregacion;
