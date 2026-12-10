import React, { useMemo, useState, useEffect } from 'react';
import {
  AggregatedGroupStats,
  RoleStats,
  MonthlyChange,
  PioneerWithoutHours,
  InactiveCandidate,
  PublisherWithoutStudies,
} from './types';
import { formatRoleForChanges } from './utils';
import {
  LayoutGrid,
  Table as TableIcon,
  ChevronRight,
  Loader2,
  Users,
  AlertTriangle,
  BookOpen,
  Search,
  CheckCircle2,
  Download,
  X,
  ArrowRight,
  Sparkles,
  Bell,
  Ban,
  RefreshCw,
  Info,
  FolderOpen,
  User,
  XCircle,
  ArrowLeftRight,
} from 'lucide-react';
import { exportNoStudiesToPng } from './NoStudiesExport';

interface CongregationSummaryProps {
  data: AggregatedGroupStats[];
  month: string;
  loading: boolean;
  monthlyChanges?: MonthlyChange[];
  pioneersWithoutHours?: PioneerWithoutHours[];
  inactiveCandidates?: InactiveCandidate[];
  publishersWithoutStudies?: PublisherWithoutStudies[];
  onMoveToInactiveGroup?: (publisherName: string, memberId?: number) => Promise<void>;
  onMoveAllToInactiveGroup?: (candidates: InactiveCandidate[]) => Promise<void>;
  onSelectGroup?: (groupId: number) => void;
}

const CongregationSummary: React.FC<CongregationSummaryProps> = ({
  data,
  month,
  loading,
  monthlyChanges = [],
  pioneersWithoutHours = [],
  inactiveCandidates = [],
  publishersWithoutStudies = [],
  onMoveToInactiveGroup,
  onMoveAllToInactiveGroup,
  onSelectGroup,
}) => {
  const [showChangesModal, setShowChangesModal] = useState(false);
  const [activeModalTab, setActiveModalTab] = useState<
    'pioneers' | 'changes' | 'inactives' | 'noStudies'
  >('pioneers');
  const [modalSearchQuery, setModalSearchQuery] = useState('');
  const [modalGroupFilter, setModalGroupFilter] = useState<number | 'all'>('all');
  const [movingPublisher, setMovingPublisher] = useState<string | null>(null);
  const [confirmMovePublisher, setConfirmMovePublisher] = useState<string | null>(null);
  const [confirmMoveAll, setConfirmMoveAll] = useState(false);
  const [isMovingAll, setIsMovingAll] = useState(false);

  const [viewLayout, setViewLayout] = useState<'cards' | 'table'>(() => {
    if (typeof window === 'undefined') return 'table';
    const isDesktop = window.innerWidth >= 768;
    const storageKey = isDesktop
      ? 'congregation_summary_layout_desktop'
      : 'congregation_summary_layout_mobile';
    const saved = localStorage.getItem(storageKey);
    if (saved === 'cards' || saved === 'table') return saved;
    return isDesktop ? 'table' : 'cards';
  });

  const handleChangeViewLayout = (layout: 'cards' | 'table') => {
    setViewLayout(layout);
    if (typeof window !== 'undefined') {
      const isDesktop = window.innerWidth >= 768;
      const storageKey = isDesktop
        ? 'congregation_summary_layout_desktop'
        : 'congregation_summary_layout_mobile';
      localStorage.setItem(storageKey, layout);
    }
  };

  useEffect(() => {
    const handleResize = () => {
      const isDesktop = window.innerWidth >= 768;
      const storageKey = isDesktop
        ? 'congregation_summary_layout_desktop'
        : 'congregation_summary_layout_mobile';
      const saved = localStorage.getItem(storageKey);
      if (saved === 'cards' || saved === 'table') {
        setViewLayout(saved);
      } else {
        setViewLayout(isDesktop ? 'table' : 'cards');
      }
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const [searchNoStudies, setSearchNoStudies] = useState('');
  const [filterNoStudiesRole] = useState<'all' | 'pioneers' | 'publishers'>('all');
  const [filterNoStudiesGroup, setFilterNoStudiesGroup] = useState<number | 'all'>('all');
  const [isExportingPng, setIsExportingPng] = useState(false);

  const handleExportNoStudiesPng = async (targetGroup: number | 'all') => {
    setIsExportingPng(true);
    try {
      const selGroupObj =
        targetGroup !== 'all' ? activeGroups.find((g) => g.groupId === targetGroup) : null;
      await exportNoStudiesToPng({
        month,
        groupId: targetGroup,
        groupName: selGroupObj ? selGroupObj.groupName || `Grupo ${selGroupObj.groupId}` : undefined,
        publishers: publishersWithoutStudies || [],
        congregationName: 'Congregación',
      });
    } catch (err) {
      console.error('Error exporting PNG:', err);
    } finally {
      setIsExportingPng(false);
    }
  };

  const filteredCongregationNoStudies = useMemo(() => {
    return (publishersWithoutStudies || []).filter((p) => {
      const matchesSearch =
        !searchNoStudies.trim() ||
        p.publisherName.toLowerCase().includes(searchNoStudies.toLowerCase()) ||
        (p.fullName && p.fullName.toLowerCase().includes(searchNoStudies.toLowerCase()));

      if (!matchesSearch) return false;
      if (filterNoStudiesGroup !== 'all' && p.groupId !== filterNoStudiesGroup) return false;

      const isPioneer = p.role.includes('Precursor');
      if (filterNoStudiesRole === 'pioneers') return isPioneer;
      if (filterNoStudiesRole === 'publishers') return !isPioneer;

      return true;
    });
  }, [publishersWithoutStudies, searchNoStudies, filterNoStudiesGroup, filterNoStudiesRole]);

  const pioneersWithoutStudiesCount = useMemo(() => {
    return (publishersWithoutStudies || []).filter((p) => p.role.includes('Precursor')).length;
  }, [publishersWithoutStudies]);

  const pubsWithoutStudiesCount =
    (publishersWithoutStudies || []).length - pioneersWithoutStudiesCount;

  // Separate active groups and inactive group so inactives don't skew reporting stats
  // Also completely exclude "Sacado de la congregación" groups from summary and totals
  const { activeGroups, inactiveGroup } = useMemo(() => {
    const active: AggregatedGroupStats[] = [];
    let inactive: AggregatedGroupStats | undefined = undefined;

    data.forEach((g) => {
      if (/sacad/i.test(g.groupName)) {
        return;
      }
      if (/inactiv/i.test(g.groupName)) {
        inactive = g;
      } else {
        active.push(g);
      }
    });

    return { activeGroups: active, inactiveGroup: inactive };
  }, [data]);

  const pendingInactives = useMemo(() => {
    return (inactiveCandidates || []).filter((c) => !c.isAlreadyInInactiveGroup);
  }, [inactiveCandidates]);

  const alreadyInactives = useMemo(() => {
    return (inactiveCandidates || []).filter((c) => c.isAlreadyInInactiveGroup);
  }, [inactiveCandidates]);

  const filteredModalPioneers = useMemo(() => {
    return (pioneersWithoutHours || []).filter((p) => {
      const q = modalSearchQuery.toLowerCase().trim();
      const matchesSearch =
        !q ||
        (p.publisherName && p.publisherName.toLowerCase().includes(q)) ||
        (p.fullName && p.fullName.toLowerCase().includes(q)) ||
        (p.role && p.role.toLowerCase().includes(q));
      const matchesGroup = modalGroupFilter === 'all' || p.groupId === modalGroupFilter;
      return matchesSearch && matchesGroup;
    });
  }, [pioneersWithoutHours, modalSearchQuery, modalGroupFilter]);

  const filteredModalInactives = useMemo(() => {
    return (pendingInactives || []).filter((p) => {
      const q = modalSearchQuery.toLowerCase().trim();
      const matchesSearch =
        !q ||
        (p.publisherName && p.publisherName.toLowerCase().includes(q)) ||
        (p.fullName && p.fullName.toLowerCase().includes(q)) ||
        (p.groupName && p.groupName.toLowerCase().includes(q));
      const matchesGroup = modalGroupFilter === 'all' || p.groupId === modalGroupFilter;
      return matchesSearch && matchesGroup;
    });
  }, [pendingInactives, modalSearchQuery, modalGroupFilter]);

  const grandTotal = useMemo(() => {
    const total = {
      hours: 0,
      studies: 0,
      submitted: 0,
      totalMembers: 0,
      noStudies: 0,
      roles: {
        pr: { count: 0, hours: 0, studies: 0 },
        pa: { count: 0, hours: 0, studies: 0 },
        pe: { count: 0, hours: 0, studies: 0 },
        pub: { count: 0, hours: 0, studies: 0 },
      },
    };

    activeGroups.forEach((g) => {
      total.hours += g.stats.hours;
      total.studies += g.stats.studies;
      total.submitted += g.stats.submitted;
      total.totalMembers += g.stats.totalMembers;
      total.noStudies += g.stats.noStudies;

      total.roles.pr.count += g.stats.roles.pr.count;
      total.roles.pr.hours += g.stats.roles.pr.hours;
      total.roles.pr.studies += g.stats.roles.pr.studies;

      total.roles.pa.count += g.stats.roles.pa.count;
      total.roles.pa.hours += g.stats.roles.pa.hours;
      total.roles.pa.studies += g.stats.roles.pa.studies;

      total.roles.pe.count += g.stats.roles.pe.count;
      total.roles.pe.hours += g.stats.roles.pe.hours;
      total.roles.pe.studies += g.stats.roles.pe.studies;

      total.roles.pub.count += g.stats.roles.pub.count;
      total.roles.pub.hours += g.stats.roles.pub.hours;
      total.roles.pub.studies += g.stats.roles.pub.studies;
    });

    return total;
  }, [activeGroups]);

  const renderRoleCell = (
    stats: RoleStats,
    toneClass: string,
    isPA: boolean = false,
    isTotal: boolean = false
  ) => {
    const hasMissingHours = isPA && !isTotal && stats.count > 0 && stats.hours === 0;
    return (
      <td
        className={`ds-td text-center ${
          hasMissingHours ? 'bg-amber-50/70 dark:bg-amber-950/30' : ''
        } ${
          isTotal
            ? 'text-white'
            : stats.count > 0
            ? toneClass
            : 'text-slate-400 dark:text-slate-500'
        }`}
      >
        <div className="flex flex-col items-center text-xs">
          <span className="font-mono tabular-nums font-extrabold text-sm">{stats.count}</span>
          {stats.count > 0 && (
            <span
              className={`font-mono tabular-nums inline-flex items-center gap-1 mt-0.5 text-[11px] whitespace-nowrap ${
                hasMissingHours
                  ? 'px-1.5 py-0.5 rounded border border-dashed border-amber-400 dark:border-amber-600 bg-amber-100/80 dark:bg-amber-900/40 text-amber-800 dark:text-amber-200 font-bold'
                  : isTotal
                  ? 'text-slate-200 font-semibold'
                  : stats.hours > 0 || stats.studies > 0
                  ? 'font-bold opacity-90'
                  : 'opacity-80'
              }`}
              title={
                hasMissingHours
                  ? 'Alerta: Precursores auxiliares con 0 horas registradas (mínimo 1h)'
                  : `${stats.hours.toLocaleString()}h | ${stats.studies} estudios bíblicos`
              }
            >
              {hasMissingHours && <AlertTriangle className="w-3 h-3 shrink-0" />}
              <span>{stats.hours.toLocaleString()}h</span>
              <span className="opacity-40">|</span>
              <span
                className={
                  isTotal
                    ? 'text-blue-300'
                    : !hasMissingHours
                    ? 'text-blue-700 dark:text-blue-300'
                    : ''
                }
              >
                {stats.studies}e
              </span>
            </span>
          )}
        </div>
      </td>
    );
  };

  const renderCombinedPRCell = (pr: RoleStats, pe: RoleStats, isTotal: boolean = false) => {
    const totalCount = pr.count + pe.count;
    const totalHours = pr.hours + pe.hours;
    const totalStudies = pr.studies + pe.studies;
    const hasMissingHours = !isTotal && totalCount > 0 && totalHours === 0;

    return (
      <td
        className={`ds-td text-center ${
          hasMissingHours ? 'bg-amber-50/70 dark:bg-amber-950/30' : ''
        } ${
          isTotal
            ? 'text-white'
            : totalCount > 0
            ? 'text-blue-700 dark:text-blue-300'
            : 'text-slate-400 dark:text-slate-500'
        }`}
      >
        <div className="flex flex-col items-center text-xs">
          <div className="flex items-baseline gap-1 font-mono tabular-nums whitespace-nowrap">
            <span className="font-extrabold text-sm">{pr.count}</span>
            {pe.count > 0 && (
              <span
                className={`text-[11px] font-bold ${
                  isTotal
                    ? 'text-blue-300'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                +{pe.count} Esp
              </span>
            )}
          </div>
          {totalCount > 0 && (
            <span
              className={`font-mono tabular-nums inline-flex items-center gap-1 mt-0.5 text-[11px] whitespace-nowrap ${
                hasMissingHours
                  ? 'px-1.5 py-0.5 rounded border border-dashed border-amber-400 dark:border-amber-600 bg-amber-100/80 dark:bg-amber-900/40 text-amber-800 dark:text-amber-200 font-bold'
                  : isTotal
                  ? 'text-slate-200 font-semibold'
                  : 'opacity-85 font-semibold'
              }`}
              title={
                hasMissingHours
                  ? 'Alerta: Precursores con 0 horas registradas (mínimo 1h)'
                  : `${totalHours.toLocaleString()}h | ${totalStudies} estudios bíblicos`
              }
            >
              {hasMissingHours && <AlertTriangle className="w-3 h-3 shrink-0" />}
              <span>{totalHours.toLocaleString()}h</span>
              <span className="opacity-40">|</span>
              <span
                className={
                  isTotal
                    ? 'text-blue-300'
                    : !hasMissingHours
                    ? 'text-blue-700 dark:text-blue-300'
                    : ''
                }
              >
                {totalStudies}e
              </span>
            </span>
          )}
        </div>
      </td>
    );
  };

  const handleOpenModal = (tab: 'pioneers' | 'changes' | 'inactives' | 'noStudies') => {
    setActiveModalTab(tab);
    setConfirmMoveAll(false);
    setConfirmMovePublisher(null);
    setShowChangesModal(true);
  };

  if (loading) {
    return (
      <div className="w-full max-w-full space-y-4 py-8 animate-pulse">
        <div className="text-center space-y-2">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-300 text-xs font-bold border border-blue-200/50 dark:border-blue-900/50">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-500" />
            <span>Calculando totales de la congregación...</span>
          </div>
          <div className="h-5 w-40 bg-slate-200 dark:bg-slate-700 rounded-md mx-auto"></div>
        </div>

        <div className="grid grid-cols-3 gap-2 sm:gap-3 w-full">
          <div className="h-20 sm:h-24 bg-slate-200 dark:bg-slate-800 rounded-xl"></div>
          <div className="h-20 sm:h-24 bg-slate-200 dark:bg-slate-800 rounded-xl"></div>
          <div className="h-20 sm:h-24 bg-slate-200 dark:bg-slate-800 rounded-xl"></div>
        </div>

        <div className="space-y-3 pt-2">
          <div className="h-32 bg-slate-100 dark:bg-slate-800/60 rounded-2xl border border-slate-200/60 dark:border-slate-800"></div>
          <div className="h-32 bg-slate-100 dark:bg-slate-800/60 rounded-2xl border border-slate-200/60 dark:border-slate-800"></div>
        </div>
      </div>
    );
  }

  const noticeSummaryParts: string[] = [];
  if (pendingInactives.length > 0) noticeSummaryParts.push(`${pendingInactives.length} inactivos`);
  if (pioneersWithoutHours.length > 0)
    noticeSummaryParts.push(`${pioneersWithoutHours.length} sin horas`);
  if (monthlyChanges.length > 0) noticeSummaryParts.push(`${monthlyChanges.length} cambios`);
  if (publishersWithoutStudies.length > 0)
    noticeSummaryParts.push(`${publishersWithoutStudies.length} sin estudios`);

  return (
    <div className="w-full max-w-full overflow-hidden space-y-4">
      {/* Header Section */}
      <div className="text-center space-y-2">
        <h2 className="m-0 text-slate-900 dark:text-white text-lg sm:text-2xl font-extrabold tracking-tight">
          Resumen Congregación
        </h2>
        <div className="text-blue-600 dark:text-blue-400 font-bold text-xs sm:text-sm capitalize tracking-wide">
          {month}
        </div>

        {/* Monthly Changes & Warnings Trigger */}
        <div className="flex justify-center items-center gap-2 pt-1 flex-wrap">
          <button
            type="button"
            onClick={() =>
              handleOpenModal(
                pendingInactives.length > 0
                  ? 'inactives'
                  : pioneersWithoutHours.length > 0
                  ? 'pioneers'
                  : 'changes'
              )
            }
            className="ds-btn-secondary py-2 px-4 text-xs sm:text-sm cursor-pointer"
          >
            <Bell className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
            <span>Avisos y Cambios</span>
            {noticeSummaryParts.length > 0 && (
              <span className="font-mono text-[11px] font-bold text-slate-500 dark:text-slate-400 border-l border-slate-300 dark:border-slate-600 pl-2">
                {noticeSummaryParts.join(' · ')}
              </span>
            )}
          </button>
        </div>

        {/* Prominent Alert for Publishers Inactive for 6 Consecutive Months */}
        {pendingInactives.length > 0 && (
          <div className="my-2 mx-auto w-full ds-card p-3 sm:p-4 border-rose-200 dark:border-rose-900/60 bg-rose-50/50 dark:bg-rose-950/20 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 text-left">
            <div className="flex items-start gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-rose-100 dark:bg-rose-950 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800 flex items-center justify-center shrink-0 mt-0.5">
                <Ban className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="font-extrabold text-slate-900 dark:text-slate-100 text-xs sm:text-sm">
                  Aviso de inactividad: {pendingInactives.length}{' '}
                  {pendingInactives.length === 1 ? 'publicador lleva' : 'publicadores llevan'} 6
                  meses sin participar
                </div>
                <div className="text-[11px] sm:text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                  Deben colocarse en el <strong>Grupo de Inactivos</strong> para que a partir del
                  próximo mes ya no informen.
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => handleOpenModal('inactives')}
              className="ds-btn-secondary bg-rose-600 hover:bg-rose-700 text-white border-rose-600 text-xs px-3.5 py-2 cursor-pointer shrink-0"
            >
              <span>
                Ver {pendingInactives.length}{' '}
                {pendingInactives.length === 1 ? 'candidato' : 'candidatos'}
              </span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Prominent Warning Callout for Pioneers with 0 Hours */}
        {pioneersWithoutHours.length > 0 && (
          <div className="my-2 mx-auto w-full ds-card p-3 sm:p-4 border-amber-200 dark:border-amber-900/60 bg-amber-50/50 dark:bg-amber-950/20 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 text-left">
            <div className="flex items-start gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-amber-100 dark:bg-amber-950 text-amber-600 dark:text-amber-400 border border-amber-200 dark:border-amber-800 flex items-center justify-center shrink-0 mt-0.5">
                <AlertTriangle className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="font-extrabold text-slate-900 dark:text-slate-100 text-xs sm:text-sm">
                  {pioneersWithoutHours.length}{' '}
                  {pioneersWithoutHours.length === 1
                    ? 'precursor no ha informado horas'
                    : 'precursores no han informado horas'}{' '}
                  este mes
                </div>
                <div className="text-[11px] sm:text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                  Todo precursor auxiliar o regular debe informar <strong>mínimo 1 hora</strong>.
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => handleOpenModal('pioneers')}
              className="ds-btn-secondary bg-amber-600 hover:bg-amber-700 text-white border-amber-600 text-xs px-3.5 py-2 cursor-pointer shrink-0"
            >
              <span>
                Ver {pioneersWithoutHours.length}{' '}
                {pioneersWithoutHours.length === 1 ? 'precursor' : 'precursores'}
              </span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Layout Controls Bar (Tarjetas / Tabla) */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 min-w-0">
        <div className="text-xs sm:text-sm font-extrabold text-slate-800 dark:text-slate-200 flex items-center gap-1.5 min-w-0">
          <Users className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
          <span className="truncate">Grupos Activos ({activeGroups.length})</span>
        </div>

        {/* Segmented Mode Selector */}
        <div className="inline-flex p-0.5 bg-slate-200 dark:bg-slate-800 rounded-xl border border-slate-300 dark:border-slate-700 shrink-0 max-w-full">
          <button
            type="button"
            onClick={() => handleChangeViewLayout('cards')}
            className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
              viewLayout === 'cards'
                ? 'bg-slate-900 dark:bg-blue-600 text-white shadow-sm'
                : 'text-slate-700 dark:text-slate-400 hover:text-slate-950 dark:hover:text-slate-200'
            }`}
            title="Vista en tarjetas adaptada a pantalla pequeña"
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            <span>Tarjetas</span>
          </button>
          <button
            type="button"
            onClick={() => handleChangeViewLayout('table')}
            className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
              viewLayout === 'table'
                ? 'bg-slate-900 dark:bg-blue-600 text-white shadow-sm'
                : 'text-slate-700 dark:text-slate-400 hover:text-slate-950 dark:hover:text-slate-200'
            }`}
            title="Vista en tabla con todas las columnas"
          >
            <TableIcon className="w-3.5 h-3.5" />
            <span>Tabla</span>
          </button>
        </div>
      </div>

      {/* VIEW CONTENT: Responsive Cards or Full Table */}
      {viewLayout === 'cards' ? (
        <div className="space-y-3 w-full">
          {activeGroups.map((g) => {
            const prPeCount = g.stats.roles.pr.count + g.stats.roles.pe.count;
            const prPeHours = g.stats.roles.pr.hours + g.stats.roles.pe.hours;
            const prPeStudies = g.stats.roles.pr.studies + g.stats.roles.pe.studies;
            const prPeMissing = prPeCount > 0 && prPeHours === 0;

            const paCount = g.stats.roles.pa.count;
            const paHours = g.stats.roles.pa.hours;
            const paStudies = g.stats.roles.pa.studies;
            const paMissing = paCount > 0 && paHours === 0;

            const pubCount = g.stats.roles.pub.count;
            const pubHours = g.stats.roles.pub.hours;
            const pubStudies = g.stats.roles.pub.studies;

            const percentage = Math.round((g.stats.submitted / (g.stats.totalMembers || 1)) * 100);

            return (
              <div key={g.groupId} className="ds-card p-3 sm:p-4 space-y-2.5 w-full">
                {/* Card Header */}
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white m-0 truncate">
                        {g.groupName}
                      </h3>
                      <span
                        className={`text-[10.5px] font-mono tabular-nums font-bold px-2 py-0.5 rounded-md border ${
                          percentage >= 80
                            ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                            : 'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800'
                        }`}
                      >
                        {percentage}% informes
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {g.stats.submitted} de {g.stats.totalMembers} publicadores han informado
                    </div>
                  </div>

                  {onSelectGroup && (
                    <button
                      type="button"
                      onClick={() => onSelectGroup(g.groupId)}
                      className="px-2.5 py-1 text-xs font-bold rounded-lg text-blue-600 dark:text-blue-400 bg-blue-50/80 dark:bg-blue-950/40 hover:bg-blue-100 dark:hover:bg-blue-900/50 border border-blue-200 dark:border-blue-800/60 inline-flex items-center gap-1 transition-colors cursor-pointer shrink-0"
                      title="Ver detalles de este grupo"
                    >
                      <span>Ver</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {/* 3 Metric Strip */}
                <div className="grid grid-cols-3 divide-x divide-slate-300 dark:divide-slate-700 bg-slate-200/75 dark:bg-slate-800/50 p-2 sm:p-2.5 rounded-xl text-center border border-slate-300 dark:border-slate-800">
                  <div>
                    <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide">
                      Pubs
                    </div>
                    <div className="text-sm sm:text-base font-extrabold font-mono tabular-nums text-slate-900 dark:text-white">
                      {g.stats.totalMembers}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wide">
                      Horas
                    </div>
                    <div className="text-sm sm:text-base font-extrabold font-mono tabular-nums text-blue-700 dark:text-blue-300">
                      {g.stats.hours.toLocaleString()}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] font-bold text-purple-600 dark:text-purple-400 uppercase tracking-wide">
                      Estudios
                    </div>
                    <div className="text-sm sm:text-base font-extrabold font-mono tabular-nums text-purple-700 dark:text-purple-300">
                      {g.stats.studies}
                    </div>
                  </div>
                </div>

                {/* Role breakdown rows */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 pt-0.5">
                  {/* PR / PE */}
                  <div
                    className={`p-2 rounded-xl border text-xs flex items-center justify-between sm:flex-col sm:items-start sm:justify-center ${
                      prPeMissing
                        ? 'bg-amber-50/90 dark:bg-amber-950/40 border-amber-300 dark:border-amber-800'
                        : 'bg-slate-200/70 dark:bg-slate-800/40 border-slate-300 dark:border-slate-800'
                    }`}
                  >
                    <span className="font-bold text-blue-700 dark:text-blue-300 text-[11px]">
                      Precursores Reg./Esp. ({prPeCount})
                    </span>
                    <div className="text-[11px] font-bold font-mono tabular-nums text-slate-600 dark:text-slate-400 flex items-center gap-1.5 mt-0.5 sm:mt-1">
                      {prPeMissing && (
                        <AlertTriangle
                          className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400"
                          title="0 horas"
                        />
                      )}
                      <span className="text-blue-700 dark:text-blue-300">
                        {prPeHours.toLocaleString()}h
                      </span>
                      <span className="text-slate-400 dark:text-slate-600">|</span>
                      <span className="text-purple-700 dark:text-purple-400">{prPeStudies}e</span>
                    </div>
                  </div>

                  {/* PA */}
                  <div
                    className={`p-2 rounded-xl border text-xs flex items-center justify-between sm:flex-col sm:items-start sm:justify-center ${
                      paMissing
                        ? 'bg-amber-50/90 dark:bg-amber-950/40 border-amber-300 dark:border-amber-800'
                        : 'bg-slate-200/70 dark:bg-slate-800/40 border-slate-300 dark:border-slate-800'
                    }`}
                  >
                    <span className="font-bold text-amber-700 dark:text-amber-300 text-[11px]">
                      Pre. Auxiliares ({paCount})
                    </span>
                    <div className="text-[11px] font-bold font-mono tabular-nums text-slate-600 dark:text-slate-400 flex items-center gap-1.5 mt-0.5 sm:mt-1">
                      {paMissing && (
                        <AlertTriangle
                          className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400"
                          title="0 horas"
                        />
                      )}
                      <span className="text-amber-700 dark:text-amber-300">
                        {paHours.toLocaleString()}h
                      </span>
                      <span className="text-slate-400 dark:text-slate-600">|</span>
                      <span className="text-purple-700 dark:text-purple-400">{paStudies}e</span>
                    </div>
                  </div>

                  {/* PUB */}
                  <div className="p-2 rounded-xl border border-slate-300 dark:border-slate-800 bg-slate-200/70 dark:bg-slate-800/40 text-xs flex items-center justify-between sm:flex-col sm:items-start sm:justify-center">
                    <span className="font-bold text-slate-700 dark:text-slate-300 text-[11px]">
                      Publicadores ({pubCount})
                    </span>
                    <div className="text-[11px] font-bold font-mono tabular-nums text-slate-600 dark:text-slate-400 flex items-center gap-1.5 mt-0.5 sm:mt-1">
                      <span className="text-slate-800 dark:text-slate-200">
                        {pubHours.toLocaleString()}h
                      </span>
                      <span className="text-slate-300 dark:text-slate-600">|</span>
                      <span className="text-purple-600 dark:text-purple-400">{pubStudies}e</span>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}

          {/* Inactive Group Card */}
          {inactiveGroup && (
            <div className="ds-card bg-rose-50/60 dark:bg-rose-950/20 p-3 sm:p-4 border-rose-200 dark:border-rose-900/50 space-y-2 w-full">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <h3 className="text-sm sm:text-base font-extrabold text-rose-950 dark:text-rose-200 m-0">
                    {inactiveGroup.groupName}
                  </h3>
                  <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-md bg-rose-200/70 dark:bg-rose-900/60 text-rose-800 dark:text-rose-200">
                    Inactivos
                  </span>
                </div>
                {onSelectGroup && (
                  <button
                    type="button"
                    onClick={() => onSelectGroup(inactiveGroup.groupId)}
                    className="px-2.5 py-1 text-xs font-bold rounded-lg text-rose-700 dark:text-rose-300 bg-rose-100/80 dark:bg-rose-900/40 hover:bg-rose-200/80 border border-rose-200 dark:border-rose-800/60 inline-flex items-center gap-1 transition-colors cursor-pointer shrink-0"
                  >
                    <span>Ver</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <div className="flex items-center justify-between text-xs text-rose-800 dark:text-rose-300/90 pt-0.5">
                <span>Publicadores inactivos (exentos de informe mensual):</span>
                <span className="font-extrabold font-mono tabular-nums text-sm text-rose-900 dark:text-rose-100">
                  {inactiveGroup.stats.totalMembers}
                </span>
              </div>
            </div>
          )}

          {/* Gran Total Bottom Card for Cards View */}
          <div className="bg-slate-900 text-white rounded-2xl p-4 sm:p-5 shadow-md border border-slate-800 space-y-3 w-full">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <span className="text-[10px] font-extrabold uppercase tracking-widest text-blue-300">
                  Congregación
                </span>
                <h3 className="text-base sm:text-lg font-extrabold text-white m-0">
                  GRAN TOTAL (Activos)
                </h3>
                {inactiveGroup && (
                  <p className="text-[11px] text-slate-300 mt-0.5 font-mono tabular-nums">
                    + {inactiveGroup.stats.totalMembers} inactivos (Total:{' '}
                    {grandTotal.totalMembers + inactiveGroup.stats.totalMembers})
                  </p>
                )}
              </div>
              <div className="grid grid-cols-3 gap-1.5 text-center font-mono tabular-nums">
                <div className="bg-white/10 px-2.5 py-1.5 rounded-xl backdrop-blur-sm">
                  <div className="text-[9px] font-sans font-bold uppercase text-blue-200">Pubs</div>
                  <div className="text-sm font-extrabold text-white">{grandTotal.totalMembers}</div>
                </div>
                <div className="bg-white/10 px-2.5 py-1.5 rounded-xl backdrop-blur-sm">
                  <div className="text-[9px] font-sans font-bold uppercase text-blue-200">Horas</div>
                  <div className="text-sm font-extrabold text-amber-300">
                    {grandTotal.hours.toLocaleString()}
                  </div>
                </div>
                <div className="bg-white/10 px-2.5 py-1.5 rounded-xl backdrop-blur-sm">
                  <div className="text-[9px] font-sans font-bold uppercase text-blue-200">
                    Estudios
                  </div>
                  <div className="text-sm font-extrabold text-purple-300">
                    {grandTotal.studies}
                  </div>
                </div>
              </div>
            </div>

            {/* Gran Total Roles Breakdown */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 pt-2 border-t border-white/10 text-xs">
              <div className="bg-white/5 p-2 rounded-lg flex items-center justify-between">
                <span className="text-blue-300 font-bold">
                  Pre. Reg. y Esp. ({grandTotal.roles.pr.count + grandTotal.roles.pe.count})
                </span>
                <span className="font-mono tabular-nums font-semibold text-white">
                  {(grandTotal.roles.pr.hours + grandTotal.roles.pe.hours).toLocaleString()}h |{' '}
                  {grandTotal.roles.pr.studies + grandTotal.roles.pe.studies}e
                </span>
              </div>
              <div className="bg-white/5 p-2 rounded-lg flex items-center justify-between">
                <span className="text-amber-300 font-bold">
                  Pre. Auxiliares ({grandTotal.roles.pa.count})
                </span>
                <span className="font-mono tabular-nums font-semibold text-white">
                  {grandTotal.roles.pa.hours.toLocaleString()}h | {grandTotal.roles.pa.studies}e
                </span>
              </div>
              <div className="bg-white/5 p-2 rounded-lg flex items-center justify-between">
                <span className="text-slate-300 font-bold">
                  Publicadores ({grandTotal.roles.pub.count})
                </span>
                <span className="font-mono tabular-nums font-semibold text-white">
                  {grandTotal.roles.pub.hours.toLocaleString()}h | {grandTotal.roles.pub.studies}e
                </span>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* Complete Table View */
        <div className="w-full max-w-full space-y-1.5 min-w-0">
          <div className="flex items-center justify-between px-3 py-1.5 bg-slate-200/80 dark:bg-slate-800/70 rounded-lg border border-slate-300 dark:border-slate-700 text-[11px] text-slate-600 dark:text-slate-300 sm:hidden">
            <span>Desliza la tabla para ver todas las columnas</span>
            <ArrowLeftRight className="w-3.5 h-3.5 text-blue-600 shrink-0" />
          </div>

          <div className="ds-table-wrap">
            <table className="ds-table-fixed text-xs sm:text-sm min-w-[640px] md:min-w-[740px]">
              <colgroup>
                <col style={{ width: '22%' }} />
                <col style={{ width: '21%' }} />
                <col style={{ width: '18%' }} />
                <col style={{ width: '18%' }} />
                <col style={{ width: '21%' }} />
              </colgroup>
              <thead>
                <tr>
                  <th className="ds-th text-left">Grupo</th>
                  <th className="ds-th text-center text-sky-300">
                    <div>Pre. Reg. / Esp.</div>
                    <div className="text-[9.5px] font-medium opacity-80 normal-case">(Cant · Hrs | Est)</div>
                  </th>
                  <th className="ds-th text-center text-amber-300">
                    <div>Pre. Auxiliares</div>
                    <div className="text-[9.5px] font-medium opacity-80 normal-case">(Cant · Hrs | Est)</div>
                  </th>
                  <th className="ds-th text-center">
                    <div>Publicadores</div>
                    <div className="text-[9.5px] font-medium opacity-80 normal-case">(Cant · Hrs | Est)</div>
                  </th>
                  <th className="ds-th text-center bg-slate-900 dark:bg-slate-950 text-white">
                    <div>Total Grupo</div>
                    <div className="text-[9.5px] font-medium opacity-80 normal-case">(Pubs · Hrs · Est)</div>
                  </th>
                </tr>
              </thead>
              <tbody>
                {activeGroups.map((g, idx) => (
                  <tr
                    key={g.groupId}
                    className={`transition-colors ${
                      idx % 2 === 0 ? 'bg-white dark:bg-transparent hover:bg-blue-100/50 dark:hover:bg-slate-800/40' : 'bg-slate-100/90 dark:bg-slate-800/20 hover:bg-blue-100/50 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <td className="ds-td font-semibold text-slate-900 dark:text-white">
                      <div className="flex items-center justify-between gap-2 min-w-0">
                        <span className="font-bold truncate" title={g.groupName}>{g.groupName}</span>
                        {onSelectGroup && (
                          <button
                            type="button"
                            onClick={() => onSelectGroup(g.groupId)}
                            className="text-blue-700 dark:text-blue-400 text-xs font-bold hover:underline cursor-pointer shrink-0"
                            title="Ver este grupo"
                          >
                            Ver
                          </button>
                        )}
                      </div>
                      <div className="text-[11px] font-mono tabular-nums font-medium text-slate-600 dark:text-slate-400 mt-0.5">
                        {Math.round((g.stats.submitted / (g.stats.totalMembers || 1)) * 100)}% informes ({g.stats.submitted}/{g.stats.totalMembers})
                      </div>
                    </td>
                    {renderCombinedPRCell(g.stats.roles.pr, g.stats.roles.pe)}
                    {renderRoleCell(
                      g.stats.roles.pa,
                      'text-amber-700 dark:text-amber-300',
                      true
                    )}
                    {renderRoleCell(g.stats.roles.pub, 'text-slate-800 dark:text-slate-200')}
                    <td className="ds-td text-center font-bold bg-slate-200/70 dark:bg-slate-800/35">
                      <div className="flex flex-col items-center font-mono tabular-nums">
                        <span className="text-sm font-extrabold text-slate-900 dark:text-white whitespace-nowrap">
                          {g.stats.totalMembers} Pubs.
                        </span>
                        <div className="text-xs mt-0.5 flex items-center gap-1.5 font-bold whitespace-nowrap">
                          <span className="text-blue-700 dark:text-blue-300">{g.stats.hours.toLocaleString()}h</span>
                          <span className="text-slate-300 dark:text-slate-600">|</span>
                          <span className="text-purple-700 dark:text-purple-300">
                            {g.stats.studies}e
                          </span>
                        </div>
                      </div>
                    </td>
                  </tr>
                ))}

                {/* Inactive Publishers Group Row */}
                {inactiveGroup && (
                  <tr className="bg-rose-50/30 dark:bg-rose-950/20">
                    <td className="ds-td font-semibold text-slate-900 dark:text-white">
                      <div className="flex items-center justify-between gap-2 min-w-0">
                        <span className="inline-flex items-center gap-1.5 min-w-0">
                          <span className="truncate">{inactiveGroup.groupName}</span>
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-rose-100 dark:bg-rose-900/60 text-rose-700 dark:text-rose-300 font-bold shrink-0">
                            Inactivos
                          </span>
                        </span>
                        {onSelectGroup && (
                          <button
                            type="button"
                            onClick={() => onSelectGroup(inactiveGroup.groupId)}
                            className="text-rose-600 dark:text-rose-400 text-xs font-bold hover:underline cursor-pointer shrink-0"
                            title="Ver publicadores inactivos"
                          >
                            Ver
                          </button>
                        )}
                      </div>
                      <div className="text-[11px] font-medium text-slate-400 mt-0.5">
                        Exentos de informe mensual
                      </div>
                    </td>
                    <td
                      colSpan={3}
                      className="ds-td text-center text-slate-500 dark:text-slate-400 text-xs italic"
                    >
                      Publicadores inactivos (no participan ni informan en el ministerio)
                    </td>
                    <td className="ds-td text-center font-bold bg-rose-50/60 dark:bg-rose-950/40">
                      <div className="flex flex-col items-center font-mono tabular-nums">
                        <span className="text-sm font-extrabold text-rose-700 dark:text-rose-300 whitespace-nowrap">
                          {inactiveGroup.stats.totalMembers} Pubs.
                        </span>
                        <span className="text-[11px] font-sans text-rose-600 dark:text-rose-400 font-bold mt-0.5">
                          Inactivos
                        </span>
                      </div>
                    </td>
                  </tr>
                )}

                {/* Unified Sober Slate Grand Total Row (matches cards view) */}
                <tr className="bg-slate-900 dark:bg-slate-950 text-white font-extrabold border-t-2 border-slate-700">
                  <td className="ds-td font-extrabold text-white border-slate-800">
                    <div className="text-xs sm:text-sm tracking-tight">GRAN TOTAL (Activos)</div>
                    {inactiveGroup && (
                      <div className="text-[11px] font-mono tabular-nums font-normal text-slate-300 mt-0.5">
                        + {inactiveGroup.stats.totalMembers} inactivos (Total:{' '}
                        {grandTotal.totalMembers + inactiveGroup.stats.totalMembers})
                      </div>
                    )}
                  </td>
                  {renderCombinedPRCell(grandTotal.roles.pr, grandTotal.roles.pe, true)}
                  {renderRoleCell(
                    grandTotal.roles.pa,
                    'text-white',
                    true,
                    true
                  )}
                  {renderRoleCell(
                    grandTotal.roles.pub,
                    'text-white',
                    false,
                    true
                  )}
                  <td className="ds-td text-center font-extrabold bg-slate-800/90 text-white border-l border-slate-700">
                    <div className="flex flex-col items-center font-mono tabular-nums">
                      <span className="text-sm sm:text-base text-white whitespace-nowrap">
                        {grandTotal.totalMembers} Pubs.
                      </span>
                      <div className="text-xs mt-0.5 flex items-center gap-1.5 whitespace-nowrap">
                        <span className="text-amber-300">{grandTotal.hours.toLocaleString()}h</span>
                        <span className="text-slate-500">|</span>
                        <span className="text-blue-300">
                          {grandTotal.studies}e
                        </span>
                      </div>
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Changes & Pioneer Warnings Modal */}
      {showChangesModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4 overflow-y-auto"
          onClick={() => {
            setShowChangesModal(false);
            setModalSearchQuery('');
            setModalGroupFilter('all');
          }}
        >
          <div
            className="ds-modal-card w-full max-w-xl max-h-[88vh] flex flex-col my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Sober Slate Header */}
            <div className="shrink-0 px-4 sm:px-5 py-3.5 border-b border-slate-800 flex items-center justify-between bg-slate-900 dark:bg-slate-950 text-white">
              <div className="flex items-center gap-2 min-w-0">
                <Bell className="w-4 h-4 text-blue-300 shrink-0" />
                <h3 className="font-extrabold text-xs sm:text-sm text-white m-0 truncate">
                  Avisos y Cambios ·{' '}
                  <span className="text-blue-300 capitalize">{month}</span>
                </h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowChangesModal(false);
                  setModalSearchQuery('');
                  setModalGroupFilter('all');
                }}
                className="w-7 h-7 flex items-center justify-center rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
                title="Cerrar"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Segmented Navigation Tabs */}
            <div className="shrink-0 px-2.5 py-2 border-b border-slate-200 dark:border-slate-800 bg-slate-100/60 dark:bg-slate-950/60 overflow-x-auto flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  setActiveModalTab('pioneers');
                  setModalSearchQuery('');
                  setModalGroupFilter('all');
                }}
                className={`shrink-0 flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                  activeModalTab === 'pioneers'
                    ? 'bg-white dark:bg-slate-800 text-amber-700 dark:text-amber-300 border border-amber-300 dark:border-amber-800 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>Precursores</span>
                <span className="font-mono text-[10px] opacity-80">
                  ({pioneersWithoutHours.length})
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveModalTab('inactives');
                  setModalSearchQuery('');
                  setModalGroupFilter('all');
                }}
                className={`shrink-0 flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                  activeModalTab === 'inactives'
                    ? 'bg-white dark:bg-slate-800 text-rose-700 dark:text-rose-300 border border-rose-300 dark:border-rose-800 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <Ban className="w-3.5 h-3.5" />
                <span>Inactivos</span>
                <span className="font-mono text-[10px] opacity-80">
                  ({pendingInactives.length})
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveModalTab('changes');
                  setModalSearchQuery('');
                  setModalGroupFilter('all');
                }}
                className={`shrink-0 flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                  activeModalTab === 'changes'
                    ? 'bg-white dark:bg-slate-800 text-blue-700 dark:text-blue-300 border border-blue-300 dark:border-blue-800 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Cambios</span>
                <span className="font-mono text-[10px] opacity-80">({monthlyChanges.length})</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveModalTab('noStudies');
                  setModalSearchQuery('');
                  setModalGroupFilter('all');
                }}
                className={`shrink-0 flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                  activeModalTab === 'noStudies'
                    ? 'bg-white dark:bg-slate-800 text-purple-700 dark:text-purple-300 border border-purple-300 dark:border-purple-800 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>Sin Estudios</span>
                <span className="font-mono text-[10px] opacity-80">
                  ({(publishersWithoutStudies || []).length})
                </span>
              </button>
            </div>

            {/* Modal Body */}
            <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
              {/* PIONEERS TAB */}
              {activeModalTab === 'pioneers' && (
                <div className="space-y-2.5">
                  <div className="px-3 py-2 rounded-xl bg-amber-50/80 dark:bg-amber-950/40 border border-amber-200/80 dark:border-amber-800/60 text-xs text-amber-900 dark:text-amber-200 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Info className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                      <span>
                        Los precursores deben tener <strong>mín. 1 hora</strong> o pasar a{' '}
                        <strong>Publicador</strong>.
                      </span>
                    </div>
                    <span className="font-mono font-bold text-[11px] text-amber-700 dark:text-amber-400 shrink-0">
                      {pioneersWithoutHours.length}
                    </span>
                  </div>

                  {pioneersWithoutHours.length > 3 && (
                    <div className="flex items-center gap-2">
                      <div className="relative flex-1">
                        <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                        <input
                          type="text"
                          value={modalSearchQuery}
                          onChange={(e) => setModalSearchQuery(e.target.value)}
                          placeholder="Buscar por nombre o rol..."
                          className="ds-input min-h-8 py-1.5 pl-8 pr-2.5 text-xs"
                        />
                      </div>
                      <select
                        value={modalGroupFilter}
                        onChange={(e) =>
                          setModalGroupFilter(
                            e.target.value === 'all' ? 'all' : Number(e.target.value)
                          )
                        }
                        className="ds-select w-auto min-h-8 py-1.5 text-xs font-bold cursor-pointer shrink-0"
                      >
                        <option value="all">Todos ({activeGroups.length})</option>
                        {activeGroups.map((g) => (
                          <option key={g.groupId} value={g.groupId}>
                            {g.groupName || `G${g.groupId}`}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {!pioneersWithoutHours || pioneersWithoutHours.length === 0 ? (
                    <div className="text-center py-6 bg-emerald-50/50 dark:bg-emerald-950/20 rounded-xl border border-dashed border-emerald-300 dark:border-emerald-800/60 text-emerald-800 dark:text-emerald-300 text-xs flex flex-col items-center gap-1.5">
                      <CheckCircle2 className="w-5 h-5" />
                      <strong>Todos los precursores tienen horas informadas.</strong>
                    </div>
                  ) : filteredModalPioneers.length === 0 ? (
                    <div className="text-center py-5 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-dashed border-slate-200 dark:border-slate-700 text-slate-500 text-xs">
                      No se encontraron resultados para los filtros.
                    </div>
                  ) : (
                    <div className="space-y-1.5 max-h-[52vh] overflow-y-auto pr-0.5">
                      {filteredModalPioneers.map((p, idx) => {
                        const isRegular = p.role.includes('Regular');
                        const isAuxiliar = p.role.includes('Auxiliar');
                        const isEspecial = p.role.includes('Especial');

                        let statusBadgeBg =
                          'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-900';
                        let statusLabel = 'Sin informe (0h)';
                        if (p.status === 'cero_horas') {
                          statusBadgeBg =
                            'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-900';
                          statusLabel = '0 horas';
                        } else if (p.status === 'no_participo') {
                          statusBadgeBg =
                            'bg-rose-100 text-rose-800 border-rose-300 dark:bg-rose-900 dark:text-rose-200';
                          statusLabel = 'No participó (0h)';
                        }

                        return (
                          <div
                            key={idx}
                            className="flex items-center justify-between p-2.5 rounded-xl bg-white dark:bg-slate-800/90 border border-slate-200/90 dark:border-slate-700/80 hover:border-amber-400 dark:hover:border-amber-600 transition-colors shadow-sm gap-2"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="font-bold text-xs sm:text-[13px] text-slate-900 dark:text-white truncate">
                                  {p.fullName && p.fullName !== p.publisherName
                                    ? p.fullName
                                    : p.publisherName}
                                </span>
                                <span
                                  className={`text-[9.5px] font-bold px-1.5 py-0.5 rounded-md border ${
                                    isRegular
                                      ? 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-900'
                                      : isAuxiliar
                                      ? 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-900'
                                      : isEspecial
                                      ? 'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/60 dark:text-purple-300 dark:border-purple-900'
                                      : 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300'
                                  }`}
                                >
                                  {p.role}
                                </span>
                              </div>
                              <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                                <span className="font-medium text-slate-600 dark:text-slate-300 inline-flex items-center gap-1">
                                  <FolderOpen className="w-3 h-3" />
                                  {p.groupName}
                                </span>
                                <span>·</span>
                                <span
                                  className={`px-1.5 py-0.5 rounded border text-[10px] font-bold ${statusBadgeBg}`}
                                >
                                  {statusLabel}
                                </span>
                              </div>
                            </div>

                            {onSelectGroup && (
                              <button
                                type="button"
                                onClick={() => {
                                  onSelectGroup(p.groupId);
                                  setShowChangesModal(false);
                                }}
                                className="shrink-0 px-2.5 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 dark:hover:bg-blue-900 border border-blue-200 dark:border-blue-800 text-xs font-bold flex items-center gap-1 cursor-pointer transition-colors"
                                title="Ir al grupo para editar horas o rol"
                              >
                                <span>Ir</span>
                                <ArrowRight className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* INACTIVES TAB */}
              {activeModalTab === 'inactives' && (
                <div className="space-y-2.5">
                  <div className="px-3 py-2 rounded-xl bg-rose-50/80 dark:bg-rose-950/40 border border-rose-200/80 dark:border-rose-800/60 text-xs text-rose-900 dark:text-rose-200 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Ban className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
                        <span>
                          Llevan <strong>6 meses sin participar</strong> hasta <strong>{month}</strong>. Al moverlos a Inactivos,
                          ya no informarán.
                        </span>
                      </div>
                      {pendingInactives.length > 1 &&
                        onMoveAllToInactiveGroup &&
                        !confirmMoveAll && (
                          <button
                            type="button"
                            onClick={() => setConfirmMoveAll(true)}
                            disabled={isMovingAll}
                            className="shrink-0 px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold shadow-sm cursor-pointer transition-colors"
                          >
                            Mover todos ({pendingInactives.length})
                          </button>
                        )}
                    </div>

                    {confirmMoveAll && onMoveAllToInactiveGroup && (
                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-rose-200 dark:border-rose-800/70">
                        <span className="font-semibold">
                          ¿Confirmar mover los {pendingInactives.length} publicadores a Inactivos?
                        </span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => setConfirmMoveAll(false)}
                            disabled={isMovingAll}
                            className="px-2 py-1 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-[11px] font-bold cursor-pointer"
                          >
                            Cancelar
                          </button>
                          <button
                            type="button"
                            disabled={isMovingAll}
                            onClick={async () => {
                              setIsMovingAll(true);
                              try {
                                await onMoveAllToInactiveGroup(pendingInactives);
                                setConfirmMoveAll(false);
                              } finally {
                                setIsMovingAll(false);
                              }
                            }}
                            className="px-2.5 py-1 rounded-md bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold cursor-pointer"
                          >
                            {isMovingAll ? 'Moviendo...' : 'Sí, mover todos'}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  {pendingInactives.length > 2 && (
                    <div className="flex items-center gap-2">
                      <div className="relative flex-1">
                        <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                        <input
                          type="text"
                          value={modalSearchQuery}
                          onChange={(e) => setModalSearchQuery(e.target.value)}
                          placeholder="Buscar por nombre o grupo..."
                          className="ds-input min-h-8 py-1.5 pl-8 pr-2.5 text-xs"
                        />
                      </div>
                      <select
                        value={modalGroupFilter}
                        onChange={(e) =>
                          setModalGroupFilter(
                            e.target.value === 'all' ? 'all' : Number(e.target.value)
                          )
                        }
                        className="ds-select w-auto min-h-8 py-1.5 text-xs font-bold cursor-pointer shrink-0"
                      >
                        <option value="all">Todos ({activeGroups.length})</option>
                        {activeGroups.map((g) => (
                          <option key={g.groupId} value={g.groupId}>
                            {g.groupName || `G${g.groupId}`}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {pendingInactives.length === 0 ? (
                    <div className="text-center py-6 bg-emerald-50/50 dark:bg-emerald-950/20 rounded-xl border border-dashed border-emerald-300 dark:border-emerald-800/60 text-emerald-800 dark:text-emerald-300 text-xs flex flex-col items-center gap-1.5">
                      <CheckCircle2 className="w-5 h-5" />
                      <strong>Sin publicadores pendientes de pasar a Inactivos.</strong>
                    </div>
                  ) : filteredModalInactives.length === 0 ? (
                    <div className="text-center py-5 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-dashed border-slate-200 dark:border-slate-700 text-slate-500 text-xs">
                      No se encontraron resultados para los filtros.
                    </div>
                  ) : (
                    <div className="space-y-1.5 max-h-[52vh] overflow-y-auto pr-0.5">
                      {filteredModalInactives.map((cand, idx) => {
                        const isMovingThis = movingPublisher === cand.publisherName;
                        const isConfirming = confirmMovePublisher === cand.publisherName;
                        return (
                          <div
                            key={idx}
                            className="p-2.5 rounded-xl bg-white dark:bg-slate-800/90 border border-rose-200 dark:border-rose-900/60 space-y-2 shadow-sm"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className="font-bold text-xs sm:text-[13px] text-slate-900 dark:text-white truncate">
                                    {cand.fullName || cand.publisherName}
                                  </span>
                                  <span className="text-[9.5px] font-bold px-1.5 py-0.5 rounded-md bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300 border border-rose-200 dark:border-rose-800 font-mono">
                                    {cand.consecutiveMonths} meses sin predicar
                                  </span>
                                </div>
                                <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                                  Grupo: <strong>{cand.groupName}</strong> · {cand.role}
                                </div>
                              </div>

                              <div className="flex items-center gap-1.5 shrink-0">
                                {onSelectGroup && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onSelectGroup(cand.groupId);
                                      setShowChangesModal(false);
                                    }}
                                    className="px-2 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 dark:hover:bg-blue-900 border border-blue-200 dark:border-blue-800 text-xs font-bold flex items-center gap-1 cursor-pointer transition-colors"
                                    title="Ir al grupo para revisar o registrar informe"
                                  >
                                    <span>Ir</span>
                                    <ArrowRight className="w-3 h-3" />
                                  </button>
                                )}
                                {onMoveToInactiveGroup && !isConfirming && (
                                  <button
                                    type="button"
                                    disabled={isMovingThis || isMovingAll}
                                    onClick={() => setConfirmMovePublisher(cand.publisherName)}
                                    className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-sm cursor-pointer transition-colors"
                                  >
                                    {isMovingThis ? 'Moviendo...' : 'Mover'}
                                  </button>
                                )}
                              </div>
                            </div>

                            {isConfirming && onMoveToInactiveGroup && (
                              <div className="flex items-center justify-between gap-2 pt-2 border-t border-rose-100 dark:border-rose-900/50 text-[11px]">
                                <span className="font-semibold text-rose-800 dark:text-rose-200">
                                  ¿Colocar en Inactivos?
                                </span>
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => setConfirmMovePublisher(null)}
                                    disabled={isMovingThis}
                                    className="px-2 py-1 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold cursor-pointer"
                                  >
                                    No
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isMovingThis}
                                    onClick={async () => {
                                      setMovingPublisher(cand.publisherName);
                                      try {
                                        await onMoveToInactiveGroup(
                                          cand.publisherName,
                                          cand.memberId
                                        );
                                        setConfirmMovePublisher(null);
                                      } finally {
                                        setMovingPublisher(null);
                                      }
                                    }}
                                    className="px-2.5 py-1 rounded-md bg-rose-600 hover:bg-rose-700 text-white font-bold cursor-pointer"
                                  >
                                    {isMovingThis ? 'Moviendo...' : 'Sí, mover'}
                                  </button>
                                </div>
                              </div>
                            )}

                            {/* Mini History strip */}
                            <div className="flex items-center gap-1 flex-wrap pt-0.5">
                              {cand.history.map((h, hIdx) => {
                                const shortMonth =
                                  h.month.length === 7 ? `${h.month.substring(2, 4)}-${h.month.substring(5)}` : h.month;
                                return (
                                  <span
                                    key={hIdx}
                                    title={`${h.month}: ${h.reason}`}
                                    className={`text-[9.5px] font-mono font-bold px-1.5 py-0.5 rounded border ${
                                      h.participated
                                        ? 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300'
                                        : 'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300'
                                    }`}
                                  >
                                    {shortMonth}: {h.participated ? 'OK' : 'NO'}
                                  </span>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {alreadyInactives.length > 0 && (
                    <div className="pt-2 border-t border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400">
                      <div className="font-bold mb-1.5 flex items-center gap-1.5">
                        <FolderOpen className="w-3.5 h-3.5" />
                        <span>Ya en Grupo de Inactivos ({alreadyInactives.length})</span>
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {alreadyInactives.map((c, i) => (
                          <span
                            key={i}
                            className="text-[10.5px] px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700"
                          >
                            {c.fullName || c.publisherName}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* CHANGES TAB */}
              {activeModalTab === 'changes' && (
                <div className="space-y-2">
                  {!monthlyChanges || monthlyChanges.length === 0 ? (
                    <div className="text-center py-6 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-dashed border-slate-200 dark:border-slate-700 text-slate-500 text-xs flex flex-col items-center gap-1.5">
                      <Sparkles className="w-5 h-5 text-blue-500" />
                      <span>No se detectaron cambios este mes.</span>
                    </div>
                  ) : (
                    <div className="space-y-1.5 max-h-[52vh] overflow-y-auto pr-0.5">
                      {monthlyChanges.map((change, idx) => {
                        let IconComp = User;
                        let iconColor = 'text-blue-600 dark:text-blue-400';
                        let desc = '';
                        let badgeClass =
                          'bg-blue-50 text-blue-800 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-900';

                        if (change.type === 'role') {
                          IconComp = User;
                          iconColor = 'text-blue-600 dark:text-blue-400';
                          desc = `Rol: ${formatRoleForChanges(
                            change.fromValue || ''
                          )} → ${formatRoleForChanges(change.toValue || '')}`;
                        } else if (change.type === 'group') {
                          IconComp = Users;
                          iconColor = 'text-purple-600 dark:text-purple-400';
                          desc = `Grupo: ${change.fromValue} → ${change.toValue}`;
                          badgeClass =
                            'bg-purple-50 text-purple-800 border-purple-200 dark:bg-purple-950/60 dark:text-purple-300 dark:border-purple-900';
                        } else if (change.type === 'new') {
                          IconComp = Sparkles;
                          iconColor = 'text-emerald-600 dark:text-emerald-400';
                          desc = `Nuevo ingreso: ${formatRoleForChanges(
                            change.toValue || 'Publicador'
                          )}`;
                          badgeClass =
                            'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-900';
                        } else if (change.type === 'removed') {
                          IconComp = XCircle;
                          iconColor = 'text-rose-600 dark:text-rose-400';
                          desc = 'Sin informe este mes (baja o inactivo)';
                          badgeClass =
                            'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-900';
                        }

                        return (
                          <div
                            key={idx}
                            className="flex items-center justify-between p-2.5 rounded-xl bg-white dark:bg-slate-800/90 border border-slate-200/90 dark:border-slate-700/80 shadow-sm gap-2"
                          >
                            <div className="flex items-center gap-2.5 min-w-0 flex-1">
                              <IconComp className={`w-4 h-4 shrink-0 ${iconColor}`} />
                              <div className="min-w-0 flex-1">
                                <span className="font-bold text-xs sm:text-[13px] text-slate-900 dark:text-white block truncate">
                                  {change.publisherName}
                                </span>
                                <span className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 block">
                                  {desc}
                                </span>
                              </div>
                            </div>
                            <span
                              className={`text-[9.5px] font-extrabold uppercase px-1.5 py-0.5 rounded border shrink-0 ${badgeClass}`}
                            >
                              {change.type}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* NO STUDIES TAB */}
              {activeModalTab === 'noStudies' && (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2 flex-wrap pb-1">
                    <div className="text-xs text-purple-900 dark:text-purple-200 font-bold">
                      Total: <strong>{(publishersWithoutStudies || []).length}</strong> sin estudios (
                      {pioneersWithoutStudiesCount} precursores, {pubsWithoutStudiesCount} pubs)
                    </div>
                    <button
                      type="button"
                      disabled={isExportingPng || (publishersWithoutStudies || []).length === 0}
                      onClick={() => handleExportNoStudiesPng('all')}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold bg-purple-600 hover:bg-purple-700 text-white shadow-sm cursor-pointer disabled:opacity-50"
                    >
                      {isExportingPng ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Download className="w-3.5 h-3.5" />
                      )}
                      <span>Exportar PNG</span>
                    </button>
                  </div>

                  {/* Search & Filter */}
                  <div className="flex items-center gap-2 flex-wrap">
                    <div className="relative flex-1 min-w-[140px]">
                      <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                      <input
                        type="text"
                        value={searchNoStudies}
                        onChange={(e) => setSearchNoStudies(e.target.value)}
                        placeholder="Buscar..."
                        className="ds-input min-h-8 py-1.5 pl-8 pr-2.5 text-xs"
                      />
                    </div>
                    <select
                      value={filterNoStudiesGroup}
                      onChange={(e) =>
                        setFilterNoStudiesGroup(
                          e.target.value === 'all' ? 'all' : Number(e.target.value)
                        )
                      }
                      className="ds-select w-auto min-h-8 py-1.5 text-xs font-bold cursor-pointer"
                    >
                      <option value="all">Todos ({activeGroups.length})</option>
                      {activeGroups.map((g) => (
                        <option key={g.groupId} value={g.groupId}>
                          {g.groupName || `G${g.groupId}`}
                        </option>
                      ))}
                    </select>
                  </div>

                  {filteredCongregationNoStudies.length === 0 ? (
                    <div className="text-center py-6 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-dashed border-slate-200 dark:border-slate-700 text-slate-500 text-xs">
                      No hay publicadores que coincidan con la búsqueda.
                    </div>
                  ) : (
                    <div className="space-y-1.5 max-h-[50vh] overflow-y-auto pr-0.5">
                      {filteredCongregationNoStudies.map((p, idx) => {
                        const isAuxiliar = p.role.includes('Auxiliar');
                        const isRegular = p.role.includes('Regular');
                        const isSpecial = p.role.includes('Especial');

                        return (
                          <div
                            key={`${p.groupId}-${p.publisherName}-${idx}`}
                            className="flex items-center justify-between p-2.5 rounded-xl bg-white dark:bg-slate-800/90 border border-slate-200/90 dark:border-slate-700/80 hover:border-purple-300 dark:hover:border-purple-600 transition-colors shadow-sm gap-2"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="font-bold text-xs sm:text-[13px] text-slate-900 dark:text-white truncate">
                                  {p.fullName || p.publisherName}
                                </span>
                                <span className="text-[9.5px] font-bold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200">
                                  {p.groupName}
                                </span>
                                {isRegular && (
                                  <span className="text-[9.5px] font-bold px-1.5 py-0.5 rounded bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                                    PR
                                  </span>
                                )}
                                {isAuxiliar && (
                                  <span className="text-[9.5px] font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                                    PA
                                  </span>
                                )}
                                {isSpecial && (
                                  <span className="text-[9.5px] font-bold px-1.5 py-0.5 rounded bg-purple-100 text-purple-700 dark:bg-purple-950 dark:text-purple-300">
                                    PE
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                                {p.role}
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              <span className="text-[10.5px] font-mono font-bold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300">
                                0 est.
                              </span>
                              {onSelectGroup && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setShowChangesModal(false);
                                    onSelectGroup(p.groupId);
                                  }}
                                  className="px-2 py-1 rounded-lg bg-purple-50 hover:bg-purple-100 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300 text-xs font-bold border border-purple-200 dark:border-purple-800 cursor-pointer flex items-center gap-1"
                                >
                                  <span>Ir</span>
                                  <ArrowRight className="w-3 h-3" />
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Compact Modal Footer */}
            <div className="shrink-0 px-4 py-2.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/80 flex items-center justify-between">
              <span className="text-xs text-slate-500 dark:text-slate-400 font-medium font-mono tabular-nums">
                {activeModalTab === 'pioneers' && `${pioneersWithoutHours.length} precursores`}
                {activeModalTab === 'inactives' && `${pendingInactives.length} pendientes`}
                {activeModalTab === 'changes' && `${monthlyChanges.length} cambios`}
                {activeModalTab === 'noStudies' &&
                  `${filteredCongregationNoStudies.length} mostrados`}
              </span>
              <button
                type="button"
                onClick={() => {
                  setShowChangesModal(false);
                  setModalSearchQuery('');
                  setModalGroupFilter('all');
                }}
                className="ds-btn-secondary py-1.5 px-3.5 text-xs cursor-pointer"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default CongregationSummary;
