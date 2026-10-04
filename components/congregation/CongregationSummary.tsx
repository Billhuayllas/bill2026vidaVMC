
import React, { useMemo, useState } from 'react';
import { AggregatedGroupStats, RoleStats, MonthlyChange, PioneerWithoutHours, InactiveCandidate, PublisherWithoutStudies } from './types';
import { formatRoleForChanges } from './utils';
import StatCards from './StatCards';
import { LayoutGrid, Table as TableIcon, ChevronRight, Loader2, Users, AlertTriangle, BookOpen, Search, CheckCircle2, AlertCircle, Download, X, ArrowRight, Filter, Sparkles } from 'lucide-react';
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
    onSelectGroup
}) => {
    const [showChangesModal, setShowChangesModal] = useState(false);
    const [activeModalTab, setActiveModalTab] = useState<'pioneers' | 'changes' | 'inactives' | 'noStudies'>('pioneers');
    const [modalSearchQuery, setModalSearchQuery] = useState('');
    const [modalGroupFilter, setModalGroupFilter] = useState<number | 'all'>('all');
    const [movingPublisher, setMovingPublisher] = useState<string | null>(null);
    const [isMovingAll, setIsMovingAll] = useState(false);
    const [viewLayout, setViewLayout] = useState<'cards' | 'table'>('cards');
    const [searchNoStudies, setSearchNoStudies] = useState('');
    const [filterNoStudiesRole, setFilterNoStudiesRole] = useState<'all' | 'pioneers' | 'publishers'>('all');
    const [filterNoStudiesGroup, setFilterNoStudiesGroup] = useState<number | 'all'>('all');
    const [isExportingPng, setIsExportingPng] = useState(false);

    const handleExportNoStudiesPng = async (targetGroup: number | 'all') => {
        setIsExportingPng(true);
        try {
            const selGroupObj = targetGroup !== 'all' ? activeGroups.find(g => g.groupId === targetGroup) : null;
            await exportNoStudiesToPng({
                month,
                groupId: targetGroup,
                groupName: selGroupObj ? (selGroupObj.groupName || `Grupo ${selGroupObj.groupId}`) : undefined,
                publishers: publishersWithoutStudies || [],
                congregationName: 'Congregación'
            });
        } catch (err) {
            console.error('Error exporting PNG:', err);
        } finally {
            setIsExportingPng(false);
        }
    };

    const filteredCongregationNoStudies = useMemo(() => {
        return (publishersWithoutStudies || []).filter(p => {
            const matchesSearch = !searchNoStudies.trim() || 
                p.publisherName.toLowerCase().includes(searchNoStudies.toLowerCase()) || 
                (p.fullName && p.fullName.toLowerCase().includes(searchNoStudies.toLowerCase()));
            
            if (!matchesSearch) return false;

            if (filterNoStudiesGroup !== 'all' && p.groupId !== filterNoStudiesGroup) {
                return false;
            }

            const isPioneer = p.role.includes('Precursor');
            if (filterNoStudiesRole === 'pioneers') return isPioneer;
            if (filterNoStudiesRole === 'publishers') return !isPioneer;

            return true;
        });
    }, [publishersWithoutStudies, searchNoStudies, filterNoStudiesGroup, filterNoStudiesRole]);

    const pioneersWithoutStudiesCount = useMemo(() => {
        return (publishersWithoutStudies || []).filter(p => p.role.includes('Precursor')).length;
    }, [publishersWithoutStudies]);

    const pubsWithoutStudiesCount = (publishersWithoutStudies || []).length - pioneersWithoutStudiesCount;

    // Separate active groups and inactive group so inactives don't skew reporting stats
    const { activeGroups, inactiveGroup } = useMemo(() => {
        const active: AggregatedGroupStats[] = [];
        let inactive: AggregatedGroupStats | undefined = undefined;

        data.forEach(g => {
            if (/inactiv/i.test(g.groupName)) {
                inactive = g;
            } else {
                active.push(g);
            }
        });

        return { activeGroups: active, inactiveGroup: inactive };
    }, [data]);

    const pendingInactives = useMemo(() => {
        return (inactiveCandidates || []).filter(c => !c.isAlreadyInInactiveGroup);
    }, [inactiveCandidates]);

    const alreadyInactives = useMemo(() => {
        return (inactiveCandidates || []).filter(c => c.isAlreadyInInactiveGroup);
    }, [inactiveCandidates]);

    const filteredModalPioneers = useMemo(() => {
        return (pioneersWithoutHours || []).filter(p => {
            const q = modalSearchQuery.toLowerCase().trim();
            const matchesSearch = !q || 
                (p.publisherName && p.publisherName.toLowerCase().includes(q)) ||
                (p.fullName && p.fullName.toLowerCase().includes(q)) ||
                (p.role && p.role.toLowerCase().includes(q));
            const matchesGroup = modalGroupFilter === 'all' || p.groupId === modalGroupFilter;
            return matchesSearch && matchesGroup;
        });
    }, [pioneersWithoutHours, modalSearchQuery, modalGroupFilter]);

    const filteredModalInactives = useMemo(() => {
        return (pendingInactives || []).filter(p => {
            const q = modalSearchQuery.toLowerCase().trim();
            const matchesSearch = !q || 
                (p.publisherName && p.publisherName.toLowerCase().includes(q)) ||
                (p.fullName && p.fullName.toLowerCase().includes(q)) ||
                (p.groupName && p.groupName.toLowerCase().includes(q));
            return matchesSearch;
        });
    }, [pendingInactives, modalSearchQuery]);
    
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
                pub: { count: 0, hours: 0, studies: 0 }
            }
        };

        // Only active preaching groups count towards grandTotal monthly reports
        activeGroups.forEach(g => {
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

    const renderRoleCell = (stats: RoleStats, color: string, isPA: boolean = false) => {
        return (
            <td style={{ 
                padding: '8px', 
                textAlign: 'center', 
                borderRight: '1px solid var(--border-color)', 
                color: stats.count > 0 ? color : 'var(--text-color-light)'
            }}>
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', fontSize: '0.8rem' }}>
                    <span style={{ fontWeight: '800', fontSize: '0.9rem' }}>{stats.count}</span>
                    {stats.count > 0 && (
                        <span 
                            style={{ 
                                fontSize: '0.75rem', 
                                opacity: 0.85,
                                fontWeight: stats.hours > 0 ? '700' : 'normal',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '3px',
                                marginTop: '2px'
                            }}
                            title={stats.hours > 0 ? `${stats.hours.toLocaleString()}h | ${stats.studies}e` : 'Horas pendientes / Mes futuro'}
                        >
                            {stats.hours > 0 ? `${stats.hours.toLocaleString()}h | ${stats.studies}e` : 'Pendiente'}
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
            <td style={{ 
                padding: '8px', 
                textAlign: 'center', 
                borderRight: '1px solid var(--border-color)', 
                color: totalCount > 0 ? (isTotal ? '#1e3a8a' : '#2563eb') : 'var(--text-color-light)',
                backgroundColor: hasMissingHours ? '#fffbeb' : undefined
            }}>
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', fontSize: '0.8rem' }}>
                    <div style={{ display: 'flex', alignItems: 'baseline', gap: '4px' }}>
                        <span style={{ fontWeight: '800', fontSize: '0.9rem' }}>{pr.count}</span>
                        {pe.count > 0 && (
                            <span style={{ fontSize: '0.7rem', color: isTotal ? '#1e3a8a' : '#7c3aed', fontWeight: 'bold' }}>
                                + {pe.count} Esp
                            </span>
                        )}
                    </div>
                    {totalCount > 0 && (
                        <span 
                            style={{ 
                                fontSize: '0.75rem', 
                                opacity: hasMissingHours ? 1 : 0.8, 
                                marginTop: '2px',
                                color: hasMissingHours ? '#b45309' : undefined,
                                fontWeight: hasMissingHours ? '800' : 'normal',
                                backgroundColor: hasMissingHours ? '#fef3c7' : 'transparent',
                                padding: hasMissingHours ? '2px 6px' : undefined,
                                borderRadius: hasMissingHours ? '6px' : undefined,
                                border: hasMissingHours ? '1px dashed #f59e0b' : undefined,
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '3px'
                            }}
                            title={hasMissingHours ? '¡Alerta! Precursores con 0 horas registradas (mínimo 1h)' : undefined}
                        >
                            {hasMissingHours && '⚠️ '}
                            {totalHours.toLocaleString()}h | {totalStudies}e
                        </span>
                    )}
                </div>
            </td>
        );
    };

    const handleOpenModal = (tab: 'pioneers' | 'changes' | 'inactives' | 'noStudies') => {
        setActiveModalTab(tab);
        setShowChangesModal(true);
    };

    if (loading) {
        return (
            <div className="w-full max-w-full space-y-4 py-8 animate-pulse">
                <div className="text-center space-y-2">
                    <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-300 text-xs font-bold border border-blue-200/50 dark:border-blue-900/50">
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-500" />
                        <span>Calculando totales de la congregación...</span>
                    </div>
                    <div className="h-5 w-40 bg-slate-200 dark:bg-slate-700 rounded-md mx-auto"></div>
                </div>

                {/* Skeleton Stat Cards */}
                <div className="grid grid-cols-3 gap-2 sm:gap-3 w-full">
                    <div className="h-20 sm:h-24 bg-slate-200 dark:bg-slate-800 rounded-xl"></div>
                    <div className="h-20 sm:h-24 bg-slate-200 dark:bg-slate-800 rounded-xl"></div>
                    <div className="h-20 sm:h-24 bg-slate-200 dark:bg-slate-800 rounded-xl"></div>
                </div>

                {/* Skeleton Group Cards */}
                <div className="space-y-3 pt-2">
                    <div className="h-32 bg-slate-100 dark:bg-slate-800/60 rounded-2xl border border-slate-200/60 dark:border-slate-800"></div>
                    <div className="h-32 bg-slate-100 dark:bg-slate-800/60 rounded-2xl border border-slate-200/60 dark:border-slate-800"></div>
                </div>
            </div>
        );
    }

    return (
        <div className="w-full max-w-full overflow-hidden space-y-4 animate-in fade-in duration-200">
            {/* Header Section */}
            <div className="text-center space-y-2">
                <h2 className="m-0 text-slate-900 dark:text-white text-lg sm:text-2xl font-black tracking-tight">Resumen Congregación</h2>
                <div className="text-blue-600 dark:text-blue-400 font-bold text-xs sm:text-sm capitalize tracking-wide">{month}</div>
                
                {/* Monthly Changes & Warnings Button */}
                <div className="flex justify-center items-center gap-2 pt-1 flex-wrap">
                    <button 
                        type="button"
                        onClick={() => handleOpenModal(pendingInactives.length > 0 ? 'inactives' : (pioneersWithoutHours.length > 0 ? 'pioneers' : 'changes'))}
                        className="inline-flex items-center gap-1.5 sm:gap-2 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700/70 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 px-3 py-1.5 sm:px-4 sm:py-2 rounded-xl text-xs sm:text-sm font-bold transition-all shadow-xs cursor-pointer active:scale-95"
                    >
                        <span className="text-amber-500">🔔</span>
                        <span>Avisos y Cambios</span>
                        {pendingInactives.length > 0 && (
                            <span className="bg-rose-600 text-white text-[10px] sm:text-[11px] px-2 py-0.5 rounded-full font-black flex items-center gap-0.5 shadow-xs animate-pulse">
                                ⛔ {pendingInactives.length} inactivos (6m)
                            </span>
                        )}
                        {pioneersWithoutHours.length > 0 && (
                            <span className="bg-amber-500 text-white text-[10px] sm:text-[11px] px-2 py-0.5 rounded-full font-black flex items-center gap-0.5 shadow-xs">
                                ⚠️ {pioneersWithoutHours.length} sin horas
                            </span>
                        )}
                        {monthlyChanges && monthlyChanges.length > 0 && (
                            <span className="bg-blue-600 text-white text-[10px] sm:text-[11px] px-2 py-0.5 rounded-full font-black">
                                {monthlyChanges.length} cambios
                            </span>
                        )}
                        {publishersWithoutStudies && publishersWithoutStudies.length > 0 && (
                            <span className="bg-purple-600 text-white text-[10px] sm:text-[11px] px-2 py-0.5 rounded-full font-black">
                                📖 {publishersWithoutStudies.length} sin estudios
                            </span>
                        )}
                    </button>
                </div>

                {/* Prominent Alert for Publishers Inactive for 6 Consecutive Months */}
                {pendingInactives.length > 0 && (
                    <div className="my-2 mx-auto w-full max-w-full bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800 rounded-2xl p-3 sm:p-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 shadow-xs text-left">
                        <div className="flex items-start gap-3 min-w-0">
                            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-rose-100 dark:bg-rose-900/60 text-rose-600 dark:text-rose-300 flex items-center justify-center text-base sm:text-lg shrink-0 mt-0.5">
                                ⛔
                            </div>
                            <div className="min-w-0">
                                <div className="font-extrabold text-rose-900 dark:text-rose-200 text-xs sm:text-sm">
                                    ¡Aviso de Inactividad! {pendingInactives.length} {pendingInactives.length === 1 ? 'publicador lleva' : 'publicadores llevan'} 6 meses sin participar
                                </div>
                                <div className="text-[11px] sm:text-xs text-rose-700 dark:text-rose-300/80 mt-0.5">
                                    Deben colocarse en el <strong>Grupo de Inactivos</strong> para que a partir del próximo mes ya no informen.
                                </div>
                            </div>
                        </div>
                        <button
                            type="button"
                            onClick={() => handleOpenModal('inactives')}
                            className="px-3 py-1.5 sm:py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs cursor-pointer whitespace-nowrap shadow-xs flex items-center justify-center gap-1.5 shrink-0 transition-colors active:scale-95"
                        >
                            <span>Ver {pendingInactives.length} {pendingInactives.length === 1 ? 'candidato' : 'candidatos'}</span>
                            <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                    </div>
                )}

                {/* Prominent Warning Callout for Pioneers with 0 Hours */}
                {pioneersWithoutHours.length > 0 && (
                    <div className="my-2 mx-auto w-full max-w-full bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 rounded-2xl p-3 sm:p-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 shadow-xs text-left">
                        <div className="flex items-start gap-3 min-w-0">
                            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-amber-100 dark:bg-amber-900/60 text-amber-700 dark:text-amber-300 flex items-center justify-center text-base sm:text-lg shrink-0 mt-0.5">
                                ⚠️
                            </div>
                            <div className="min-w-0">
                                <div className="font-extrabold text-amber-900 dark:text-amber-200 text-xs sm:text-sm">
                                    ¡Atención! {pioneersWithoutHours.length} {pioneersWithoutHours.length === 1 ? 'precursor no ha' : 'precursores no han'} informado horas este mes
                                </div>
                                <div className="text-[11px] sm:text-xs text-amber-700 dark:text-amber-300/80 mt-0.5">
                                    Todo precursor auxiliar o regular debe informar <strong>mínimo 1 hora</strong>.
                                </div>
                            </div>
                        </div>
                        <button
                            type="button"
                            onClick={() => handleOpenModal('pioneers')}
                            className="px-3 py-1.5 sm:py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs cursor-pointer whitespace-nowrap shadow-xs flex items-center justify-center gap-1.5 shrink-0 transition-colors active:scale-95"
                        >
                            <span>Ver {pioneersWithoutHours.length} {pioneersWithoutHours.length === 1 ? 'precursor' : 'precursores'}</span>
                            <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                    </div>
                )}
            </div>

            {/* Grand Total Stat Cards (fitted 3-columns) */}
            <div className="w-full">
                <StatCards stats={grandTotal} />
            </div>

            {/* Layout Controls Bar (Tarjetas / Tabla) */}
            <div className="flex items-center justify-between gap-2 pt-1">
                <div className="text-xs sm:text-sm font-extrabold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                    <Users className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                    <span>Grupos Activos ({activeGroups.length})</span>
                </div>
                
                {/* Segmented Mode Selector */}
                <div className="inline-flex p-0.5 bg-slate-100 dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700">
                    <button
                        type="button"
                        onClick={() => setViewLayout('cards')}
                        className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                            viewLayout === 'cards' 
                                ? 'bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-300 shadow-xs' 
                                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                        }`}
                        title="Vista responsiva adaptada a la pantalla"
                    >
                        <LayoutGrid className="w-3.5 h-3.5" />
                        <span>Tarjetas</span>
                    </button>
                    <button
                        type="button"
                        onClick={() => setViewLayout('table')}
                        className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                            viewLayout === 'table' 
                                ? 'bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-300 shadow-xs' 
                                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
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
                            <div 
                                key={g.groupId} 
                                className="bg-white dark:bg-slate-900 rounded-2xl p-3 sm:p-4 border border-slate-200 dark:border-slate-800 shadow-xs space-y-2.5 w-full transition-all"
                            >
                                {/* Card Header */}
                                <div className="flex items-center justify-between gap-2">
                                    <div className="min-w-0">
                                        <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                                            <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white m-0 truncate">{g.groupName}</h3>
                                            <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full border ${
                                                percentage >= 80 
                                                    ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800' 
                                                    : 'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800'
                                            }`}>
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
                                            className="px-2.5 py-1 text-xs font-bold rounded-lg text-blue-600 dark:text-blue-400 bg-blue-50/80 dark:bg-blue-950/40 hover:bg-blue-100 dark:hover:bg-blue-900/50 border border-blue-200 dark:border-blue-800/60 inline-flex items-center gap-1 transition-all cursor-pointer shrink-0 active:scale-95"
                                            title="Ver detalles de este grupo"
                                        >
                                            <span>Ver</span>
                                            <ChevronRight className="w-3.5 h-3.5" />
                                        </button>
                                    )}
                                </div>

                                {/* 3 Metric Box */}
                                <div className="grid grid-cols-3 gap-1.5 sm:gap-2 bg-slate-50 dark:bg-slate-800/50 p-2 sm:p-2.5 rounded-xl text-center border border-slate-100 dark:border-slate-800">
                                    <div>
                                        <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide">Pubs</div>
                                        <div className="text-sm sm:text-base font-black text-slate-900 dark:text-white">{g.stats.totalMembers}</div>
                                    </div>
                                    <div>
                                        <div className="text-[10px] font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wide">Horas</div>
                                        <div className="text-sm sm:text-base font-black text-blue-700 dark:text-blue-300">{g.stats.hours.toLocaleString()}</div>
                                    </div>
                                    <div>
                                        <div className="text-[10px] font-bold text-purple-600 dark:text-purple-400 uppercase tracking-wide">Estudios</div>
                                        <div className="text-sm sm:text-base font-black text-purple-700 dark:text-purple-300">{g.stats.studies}</div>
                                    </div>
                                </div>

                                {/* Role breakdown rows */}
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 pt-0.5">
                                    {/* PR / PE */}
                                    <div className={`p-2 rounded-xl border text-xs flex items-center justify-between sm:flex-col sm:items-start sm:justify-center ${
                                        prPeMissing 
                                            ? 'bg-amber-50/90 dark:bg-amber-950/40 border-amber-300 dark:border-amber-800' 
                                            : 'bg-slate-50/70 dark:bg-slate-800/40 border-slate-100 dark:border-slate-800'
                                    }`}>
                                        <div className="flex items-center gap-1.5">
                                            <span className="w-2 h-2 rounded-full bg-blue-500 shrink-0"></span>
                                            <span className="font-bold text-slate-700 dark:text-slate-300 text-[11px]">
                                                Precursores Reg./Esp. ({prPeCount})
                                            </span>
                                        </div>
                                        <div className="text-[11px] font-bold text-slate-600 dark:text-slate-400 flex items-center gap-1.5 mt-0.5 sm:mt-1">
                                            {prPeMissing && <span className="text-amber-600 font-black" title="0 horas">⚠️</span>}
                                            <span className="text-blue-700 dark:text-blue-300">{prPeHours.toLocaleString()}h</span>
                                            <span className="text-slate-300 dark:text-slate-600">•</span>
                                            <span className="text-purple-600 dark:text-purple-400">{prPeStudies}e</span>
                                        </div>
                                    </div>

                                    {/* PA */}
                                    <div className={`p-2 rounded-xl border text-xs flex items-center justify-between sm:flex-col sm:items-start sm:justify-center ${
                                        paMissing 
                                            ? 'bg-amber-50/90 dark:bg-amber-950/40 border-amber-300 dark:border-amber-800' 
                                            : 'bg-slate-50/70 dark:bg-slate-800/40 border-slate-100 dark:border-slate-800'
                                    }`}>
                                        <div className="flex items-center gap-1.5">
                                            <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0"></span>
                                            <span className="font-bold text-slate-700 dark:text-slate-300 text-[11px]">
                                                Pre. Auxiliares ({paCount})
                                            </span>
                                        </div>
                                        <div className="text-[11px] font-bold text-slate-600 dark:text-slate-400 flex items-center gap-1.5 mt-0.5 sm:mt-1">
                                            {paMissing && <span className="text-amber-600 font-black" title="0 horas">⚠️</span>}
                                            <span className="text-amber-700 dark:text-amber-300">{paHours.toLocaleString()}h</span>
                                            <span className="text-slate-300 dark:text-slate-600">•</span>
                                            <span className="text-purple-600 dark:text-purple-400">{paStudies}e</span>
                                        </div>
                                    </div>

                                    {/* PUB */}
                                    <div className="p-2 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 text-xs flex items-center justify-between sm:flex-col sm:items-start sm:justify-center">
                                        <div className="flex items-center gap-1.5">
                                            <span className="w-2 h-2 rounded-full bg-slate-400 shrink-0"></span>
                                            <span className="font-bold text-slate-700 dark:text-slate-300 text-[11px]">
                                                Publicadores ({pubCount})
                                            </span>
                                        </div>
                                        <div className="text-[11px] font-bold text-slate-600 dark:text-slate-400 flex items-center gap-1.5 mt-0.5 sm:mt-1">
                                            <span className="text-slate-800 dark:text-slate-200">{pubHours.toLocaleString()}h</span>
                                            <span className="text-slate-300 dark:text-slate-600">•</span>
                                            <span className="text-purple-600 dark:text-purple-400">{pubStudies}e</span>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        );
                    })}

                    {/* Inactive Group Card */}
                    {inactiveGroup && (
                        <div className="bg-rose-50/60 dark:bg-rose-950/20 rounded-2xl p-3 sm:p-4 border border-rose-200 dark:border-rose-900/50 shadow-xs space-y-2 w-full">
                            <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                    <h3 className="text-sm sm:text-base font-black text-rose-950 dark:text-rose-200 m-0">{inactiveGroup.groupName}</h3>
                                    <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-rose-200/70 dark:bg-rose-900/60 text-rose-800 dark:text-rose-200">
                                        Inactivos
                                    </span>
                                </div>
                                {onSelectGroup && (
                                    <button
                                        type="button"
                                        onClick={() => onSelectGroup(inactiveGroup!.groupId)}
                                        className="px-2.5 py-1 text-xs font-bold rounded-lg text-rose-700 dark:text-rose-300 bg-rose-100/80 dark:bg-rose-900/40 hover:bg-rose-200/80 border border-rose-200 dark:border-rose-800/60 inline-flex items-center gap-1 transition-all cursor-pointer shrink-0 active:scale-95"
                                    >
                                        <span>Ver</span>
                                        <ChevronRight className="w-3.5 h-3.5" />
                                    </button>
                                )}
                            </div>
                            <div className="flex items-center justify-between text-xs text-rose-800 dark:text-rose-300/90 pt-0.5">
                                <span>Publicadores inactivos (exentos de informe mensual):</span>
                                <span className="font-black text-sm text-rose-900 dark:text-rose-100">{inactiveGroup.stats.totalMembers}</span>
                            </div>
                        </div>
                    )}

                    {/* Gran Total Bottom Card for Cards View */}
                    <div className="bg-gradient-to-br from-slate-900 to-blue-950 text-white rounded-2xl p-4 sm:p-5 shadow-sm border border-blue-900/60 space-y-3 w-full">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                            <div>
                                <span className="text-[10px] font-extrabold uppercase tracking-widest text-blue-300">Congregación</span>
                                <h3 className="text-base sm:text-lg font-black text-white m-0">GRAN TOTAL (Activos)</h3>
                                {inactiveGroup && (
                                    <p className="text-[11px] text-blue-200/80 mt-0.5">
                                        + {inactiveGroup.stats.totalMembers} inactivos (Total: {grandTotal.totalMembers + inactiveGroup.stats.totalMembers})
                                    </p>
                                )}
                            </div>
                            <div className="grid grid-cols-3 gap-1.5 text-center">
                                <div className="bg-white/10 px-2.5 py-1.5 rounded-xl backdrop-blur-xs">
                                    <div className="text-[9px] font-bold uppercase text-blue-200">Pubs</div>
                                    <div className="text-sm font-black text-white">{grandTotal.totalMembers}</div>
                                </div>
                                <div className="bg-white/10 px-2.5 py-1.5 rounded-xl backdrop-blur-xs">
                                    <div className="text-[9px] font-bold uppercase text-blue-200">Horas</div>
                                    <div className="text-sm font-black text-amber-300">{grandTotal.hours.toLocaleString()}</div>
                                </div>
                                <div className="bg-white/10 px-2.5 py-1.5 rounded-xl backdrop-blur-xs">
                                    <div className="text-[9px] font-bold uppercase text-blue-200">Estudios</div>
                                    <div className="text-sm font-black text-purple-300">{grandTotal.studies}</div>
                                </div>
                            </div>
                        </div>

                        {/* Gran Total Roles Breakdown */}
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 pt-2 border-t border-white/10 text-xs">
                            <div className="bg-white/5 p-2 rounded-lg flex items-center justify-between">
                                <span className="text-blue-300 font-bold">Pre. Reg. y Esp. ({grandTotal.roles.pr.count + grandTotal.roles.pe.count})</span>
                                <span className="font-semibold text-white">
                                    {(grandTotal.roles.pr.hours + grandTotal.roles.pe.hours).toLocaleString()}h | {grandTotal.roles.pr.studies + grandTotal.roles.pe.studies}e
                                </span>
                            </div>
                            <div className="bg-white/5 p-2 rounded-lg flex items-center justify-between">
                                <span className="text-amber-300 font-bold">Pre. Auxiliares ({grandTotal.roles.pa.count})</span>
                                <span className="font-semibold text-white">
                                    {grandTotal.roles.pa.hours.toLocaleString()}h | {grandTotal.roles.pa.studies}e
                                </span>
                            </div>
                            <div className="bg-white/5 p-2 rounded-lg flex items-center justify-between">
                                <span className="text-slate-300 font-bold">Publicadores ({grandTotal.roles.pub.count})</span>
                                <span className="font-semibold text-white">
                                    {grandTotal.roles.pub.hours.toLocaleString()}h | {grandTotal.roles.pub.studies}e
                                </span>
                            </div>
                        </div>
                    </div>
                </div>
            ) : (
                /* Complete Table View */
                <div className="w-full max-w-full space-y-2">
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 py-1.5 px-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-between sm:hidden">
                        <span>Desliza horizontalmente para ver todas las columnas</span>
                        <span className="font-bold text-blue-600">⇄</span>
                    </div>
                    <div className="overflow-x-auto w-full max-w-full rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs" style={{ backgroundColor: 'var(--card-bg-color)' }}>
                        <table className="w-full border-collapse text-xs sm:text-sm min-w-[700px]">
                            <thead>
                                <tr className="bg-slate-50 dark:bg-slate-800 text-slate-500 dark:text-slate-400 uppercase text-[10px] sm:text-xs tracking-wider">
                                    <th className="p-3 text-left font-bold border-b border-r border-slate-200 dark:border-slate-700">Grupo</th>
                                    <th className="p-3 text-center font-bold border-b border-r border-slate-200 dark:border-slate-700 text-blue-600 dark:text-blue-400">Pre. Regulares y Especiales<br/><span className="text-[10px] font-medium opacity-80">(Cant | Hrs | Est)</span></th>
                                    <th className="p-3 text-center font-bold border-b border-r border-slate-200 dark:border-slate-700 text-amber-600 dark:text-amber-400">Pre. Auxiliares<br/><span className="text-[10px] font-medium opacity-80">(Cant | Hrs | Est)</span></th>
                                    <th className="p-3 text-center font-bold border-b border-r border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300">Publicadores<br/><span className="text-[10px] font-medium opacity-80">(Cant | Hrs | Est)</span></th>
                                    <th className="p-3 text-center font-bold border-b border-slate-200 dark:border-slate-700 bg-blue-50/70 dark:bg-blue-950/40 text-[#1e3a8a] dark:text-blue-300">TOTAL GRUPO<br/><span className="text-[10px] font-medium opacity-80">(Pubs | Hrs | Est)</span></th>
                                </tr>
                            </thead>
                            <tbody>
                                {activeGroups.map((g, idx) => (
                                    <tr key={g.groupId} className={`border-b border-slate-200 dark:border-slate-800 ${idx % 2 === 0 ? 'bg-transparent' : 'bg-slate-50/40 dark:bg-slate-800/30'}`}>
                                        <td className="p-3 font-semibold text-slate-900 dark:text-white border-r border-slate-200 dark:border-slate-800">
                                            <div className="flex items-center justify-between gap-2">
                                                <span className="font-bold">{g.groupName}</span>
                                                {onSelectGroup && (
                                                    <button 
                                                        type="button"
                                                        onClick={() => onSelectGroup(g.groupId)} 
                                                        className="text-blue-600 dark:text-blue-400 text-xs font-bold hover:underline cursor-pointer"
                                                        title="Ver este grupo"
                                                    >
                                                        Ver
                                                    </button>
                                                )}
                                            </div>
                                            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mt-0.5">
                                                {Math.round((g.stats.submitted / (g.stats.totalMembers || 1)) * 100)}% informes
                                            </div>
                                        </td>
                                        {renderCombinedPRCell(g.stats.roles.pr, g.stats.roles.pe)}
                                        {renderRoleCell(g.stats.roles.pa, '#f59e0b', true)}
                                        {renderRoleCell(g.stats.roles.pub, 'var(--text-color)')}
                                        <td className="p-3 text-center font-bold bg-blue-50/50 dark:bg-blue-950/30">
                                            <div className="flex flex-col items-center">
                                                <span className="text-sm sm:text-base font-black text-blue-900 dark:text-blue-200">{g.stats.totalMembers} Pubs.</span>
                                                <div className="text-xs text-blue-700 dark:text-blue-300 mt-0.5 flex gap-2 font-bold">
                                                    <span>{g.stats.hours.toLocaleString()}h</span>
                                                    <span className="text-purple-600 dark:text-purple-400">{g.stats.studies}e</span>
                                                </div>
                                            </div>
                                        </td>
                                    </tr>
                                ))}

                                {/* Inactive Publishers Group Row */}
                                {inactiveGroup && (
                                    <tr className="border-b border-slate-200 dark:border-slate-800 bg-rose-50/30 dark:bg-rose-950/20">
                                        <td className="p-3 font-semibold text-slate-900 dark:text-white border-r border-slate-200 dark:border-slate-800">
                                            <div className="flex items-center justify-between gap-2">
                                                <span className="inline-flex items-center gap-1.5">
                                                    <span>{inactiveGroup.groupName}</span>
                                                    <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-rose-100 dark:bg-rose-900/60 text-rose-700 dark:text-rose-300 font-extrabold">Inactivos</span>
                                                </span>
                                                {onSelectGroup && (
                                                    <button 
                                                        type="button"
                                                        onClick={() => onSelectGroup(inactiveGroup!.groupId)} 
                                                        className="text-rose-600 dark:text-rose-400 text-xs font-bold hover:underline cursor-pointer"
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
                                        <td colSpan={3} className="text-center text-slate-400 text-xs italic border-r border-slate-200 dark:border-slate-800 p-3">
                                            Publicadores inactivos (no participan ni informan en el ministerio)
                                        </td>
                                        <td className="p-3 text-center font-bold bg-rose-50/60 dark:bg-rose-950/40">
                                            <div className="flex flex-col items-center">
                                                <span className="text-sm sm:text-base font-black text-rose-700 dark:text-rose-300">{inactiveGroup.stats.totalMembers} Pubs.</span>
                                                <span className="text-xs text-rose-600 dark:text-rose-400 font-bold mt-0.5">Inactivos</span>
                                            </div>
                                        </td>
                                    </tr>
                                )}

                                {/* Grand Total Row */}
                                <tr className="bg-blue-50 dark:bg-blue-950/50 border-t-2 border-blue-200 dark:border-blue-800 font-black">
                                    <td className="p-3 font-black text-[#1e3a8a] dark:text-blue-300 border-r border-blue-200 dark:border-blue-800">
                                        <div className="text-xs sm:text-sm">GRAN TOTAL (Activos)</div>
                                        {inactiveGroup && (
                                            <div className="text-[11px] font-normal text-slate-500 dark:text-slate-400 mt-0.5">
                                                + {inactiveGroup.stats.totalMembers} inactivos (Total: {grandTotal.totalMembers + inactiveGroup.stats.totalMembers})
                                            </div>
                                        )}
                                    </td>
                                    {renderCombinedPRCell(grandTotal.roles.pr, grandTotal.roles.pe, true)}
                                    {renderRoleCell(grandTotal.roles.pa, '#1e3a8a')}
                                    {renderRoleCell(grandTotal.roles.pub, '#1e3a8a')}
                                    <td className="p-3 text-center font-black bg-blue-100/70 dark:bg-blue-900/60 border-l border-blue-200 dark:border-blue-800">
                                        <div className="flex flex-col items-center">
                                            <span className="text-sm sm:text-base text-blue-900 dark:text-blue-100">{grandTotal.totalMembers} Pubs.</span>
                                            <div className="text-xs text-blue-800 dark:text-blue-200 mt-0.5 flex gap-2">
                                                <span>{grandTotal.hours.toLocaleString()}h</span>
                                                <span className="text-purple-700 dark:text-purple-300">{grandTotal.studies}e</span>
                                            </div>
                                        </div>
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* Changes & Pioneer Warnings Modal - Ultra Compact, Non-Invasive & High-Density */}
            {showChangesModal && (
                <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-2xs flex items-center justify-center p-2 sm:p-3 overflow-y-auto">
                    <div className="bg-white dark:bg-slate-900 rounded-2xl w-full max-w-lg max-h-[88vh] flex flex-col shadow-xl border border-slate-200 dark:border-slate-800 overflow-hidden my-auto animate-in fade-in zoom-in-95 duration-150">
                        {/* Compact Header */}
                        <div className="shrink-0 px-3.5 py-2.5 sm:px-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/90 dark:bg-slate-900/90">
                            <div className="flex items-center gap-2">
                                <span className="text-base">🔔</span>
                                <h3 className="font-extrabold text-xs sm:text-sm text-slate-800 dark:text-slate-100">
                                    Avisos y Cambios • <span className="text-blue-600 dark:text-blue-400 capitalize">{month}</span>
                                </h3>
                            </div>
                            <button 
                                onClick={() => {
                                    setShowChangesModal(false);
                                    setModalSearchQuery('');
                                    setModalGroupFilter('all');
                                }}
                                className="w-7 h-7 flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                                title="Cerrar"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        {/* Segmented Compact Navigation Tabs */}
                        <div className="shrink-0 px-2 py-1.5 border-b border-slate-200 dark:border-slate-800 bg-slate-100/60 dark:bg-slate-950/60 overflow-x-auto no-scrollbar flex items-center gap-1">
                            <button
                                type="button"
                                onClick={() => { setActiveModalTab('pioneers'); setModalSearchQuery(''); setModalGroupFilter('all'); }}
                                className={`shrink-0 flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11.5px] font-bold transition-all whitespace-nowrap cursor-pointer ${
                                    activeModalTab === 'pioneers'
                                        ? 'bg-white dark:bg-slate-800 text-amber-700 dark:text-amber-300 border border-amber-300 dark:border-amber-800 shadow-2xs'
                                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                                }`}
                            >
                                <span>⚠️ Precursores</span>
                                <span className={`text-[9.5px] px-1.5 py-0.2 rounded-full font-black ${
                                    pioneersWithoutHours.length > 0
                                        ? 'bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300'
                                        : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-400'
                                }`}>
                                    {pioneersWithoutHours.length}
                                </span>
                            </button>

                            <button
                                type="button"
                                onClick={() => { setActiveModalTab('inactives'); setModalSearchQuery(''); setModalGroupFilter('all'); }}
                                className={`shrink-0 flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11.5px] font-bold transition-all whitespace-nowrap cursor-pointer ${
                                    activeModalTab === 'inactives'
                                        ? 'bg-white dark:bg-slate-800 text-rose-700 dark:text-rose-300 border border-rose-300 dark:border-rose-800 shadow-2xs'
                                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                                }`}
                            >
                                <span>⛔ Inactivos</span>
                                <span className={`text-[9.5px] px-1.5 py-0.2 rounded-full font-black ${
                                    pendingInactives.length > 0
                                        ? 'bg-rose-100 dark:bg-rose-950 text-rose-800 dark:text-rose-300'
                                        : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-400'
                                }`}>
                                    {pendingInactives.length}
                                </span>
                            </button>

                            <button
                                type="button"
                                onClick={() => { setActiveModalTab('changes'); setModalSearchQuery(''); setModalGroupFilter('all'); }}
                                className={`shrink-0 flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11.5px] font-bold transition-all whitespace-nowrap cursor-pointer ${
                                    activeModalTab === 'changes'
                                        ? 'bg-white dark:bg-slate-800 text-blue-700 dark:text-blue-300 border border-blue-300 dark:border-blue-800 shadow-2xs'
                                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                                }`}
                            >
                                <span>🔄 Cambios</span>
                                <span className={`text-[9.5px] px-1.5 py-0.2 rounded-full font-black ${
                                    monthlyChanges.length > 0
                                        ? 'bg-blue-100 dark:bg-blue-950 text-blue-800 dark:text-blue-300'
                                        : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-400'
                                }`}>
                                    {monthlyChanges.length}
                                </span>
                            </button>

                            <button
                                type="button"
                                onClick={() => { setActiveModalTab('noStudies'); setModalSearchQuery(''); setModalGroupFilter('all'); }}
                                className={`shrink-0 flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11.5px] font-bold transition-all whitespace-nowrap cursor-pointer ${
                                    activeModalTab === 'noStudies'
                                        ? 'bg-white dark:bg-slate-800 text-purple-700 dark:text-purple-300 border border-purple-300 dark:border-purple-800 shadow-2xs'
                                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                                }`}
                            >
                                <span>📖 Sin Estudios</span>
                                <span className={`text-[9.5px] px-1.5 py-0.2 rounded-full font-black ${
                                    (publishersWithoutStudies || []).length > 0
                                        ? 'bg-purple-100 dark:bg-purple-950 text-purple-800 dark:text-purple-300'
                                        : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-400'
                                }`}>
                                    {(publishersWithoutStudies || []).length}
                                </span>
                            </button>
                        </div>

                        {/* Modal Body */}
                        <div className="flex-1 overflow-y-auto p-2.5 sm:p-3 space-y-2.5">
                            {/* PIONEERS TAB */}
                            {activeModalTab === 'pioneers' && (
                                <div className="space-y-2">
                                    {/* Ultra-compact Tip Banner */}
                                    <div className="px-2.5 py-1.5 rounded-lg bg-amber-50/80 dark:bg-amber-950/40 border border-amber-200/80 dark:border-amber-800/60 text-[11px] text-amber-900 dark:text-amber-200 flex items-center justify-between gap-2">
                                        <div className="flex items-center gap-1.5">
                                            <span>ℹ️</span>
                                            <span>Los precursores deben tener <strong>mín. 1 hora</strong> o pasar a <strong>Publicador</strong>.</span>
                                        </div>
                                        <span className="font-extrabold text-[10px] text-amber-700 dark:text-amber-400 shrink-0">
                                            {pioneersWithoutHours.length} precursores
                                        </span>
                                    </div>

                                    {/* Quick Search & Group Filter Bar (if more than 3) */}
                                    {pioneersWithoutHours.length > 3 && (
                                        <div className="flex items-center gap-1.5">
                                            <div className="relative flex-1">
                                                <Search className="w-3 h-3 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                                                <input
                                                    type="text"
                                                    value={modalSearchQuery}
                                                    onChange={(e) => setModalSearchQuery(e.target.value)}
                                                    placeholder="Buscar por nombre o rol..."
                                                    className="w-full pl-7 pr-2.5 py-1 text-xs bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-1 focus:ring-amber-500 text-slate-800 dark:text-slate-100 placeholder:text-slate-400"
                                                />
                                            </div>
                                            <select
                                                value={modalGroupFilter}
                                                onChange={(e) => setModalGroupFilter(e.target.value === 'all' ? 'all' : Number(e.target.value))}
                                                className="text-[11px] bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-1 text-slate-800 dark:text-slate-200 font-bold focus:outline-none cursor-pointer shrink-0"
                                            >
                                                <option value="all">Todos ({activeGroups.length})</option>
                                                {activeGroups.map(g => (
                                                    <option key={g.groupId} value={g.groupId}>
                                                        {g.groupName || `G${g.groupId}`}
                                                    </option>
                                                ))}
                                            </select>
                                        </div>
                                    )}

                                    {/* List */}
                                    {(!pioneersWithoutHours || pioneersWithoutHours.length === 0) ? (
                                        <div className="text-center py-6 bg-emerald-50/50 dark:bg-emerald-950/20 rounded-xl border border-dashed border-emerald-300 dark:border-emerald-800/60 text-emerald-800 dark:text-emerald-300 text-xs">
                                            <span className="text-base block mb-0.5">✅</span>
                                            <strong className="block text-xs">¡Todos los precursores tienen horas informadas!</strong>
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

                                                let statusBadgeBg = 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-900';
                                                let statusLabel = 'Sin informe (0h)';
                                                if (p.status === 'cero_horas') {
                                                    statusBadgeBg = 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-900';
                                                    statusLabel = '0 horas';
                                                } else if (p.status === 'no_participo') {
                                                    statusBadgeBg = 'bg-rose-100 text-rose-800 border-rose-300 dark:bg-rose-900 dark:text-rose-200';
                                                    statusLabel = 'No participó (0h)';
                                                }

                                                return (
                                                    <div 
                                                        key={idx}
                                                        className="flex items-center justify-between p-2 rounded-xl bg-white dark:bg-slate-800/90 border border-slate-200/90 dark:border-slate-700/80 hover:border-amber-400 dark:hover:border-amber-600 transition-all shadow-2xs gap-2"
                                                    >
                                                        <div className="flex items-center gap-2 min-w-0 flex-1">
                                                            {/* Status dot */}
                                                            <span className={`w-2 h-2 rounded-full shrink-0 ${p.status === 'cero_horas' ? 'bg-amber-500' : 'bg-rose-500'}`} />
                                                            
                                                            <div className="min-w-0 flex-1">
                                                                <div className="flex items-center gap-1.5 flex-wrap">
                                                                    <span className="font-bold text-xs sm:text-[13px] text-slate-900 dark:text-white truncate">
                                                                        {p.fullName && p.fullName !== p.publisherName ? p.fullName : p.publisherName}
                                                                    </span>
                                                                    <span className={`text-[9px] font-extrabold px-1.5 py-0.2 rounded-md border ${
                                                                        isRegular ? 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-900' :
                                                                        isAuxiliar ? 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-900' :
                                                                        isEspecial ? 'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/60 dark:text-purple-300 dark:border-purple-900' :
                                                                        'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300'
                                                                    }`}>
                                                                        {p.role}
                                                                    </span>
                                                                </div>
                                                                <div className="flex items-center gap-2 text-[10.5px] text-slate-500 dark:text-slate-400 mt-0.5">
                                                                    <span className="font-medium text-slate-600 dark:text-slate-300">📁 {p.groupName}</span>
                                                                    <span>•</span>
                                                                    <span className={`px-1.5 py-0.2 rounded border text-[10px] font-bold ${statusBadgeBg}`}>
                                                                        {statusLabel}
                                                                    </span>
                                                                </div>
                                                            </div>
                                                        </div>

                                                        {onSelectGroup && (
                                                            <button
                                                                type="button"
                                                                onClick={() => {
                                                                    onSelectGroup(p.groupId);
                                                                    setShowChangesModal(false);
                                                                }}
                                                                className="shrink-0 px-2 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 dark:hover:bg-blue-900 border border-blue-200 dark:border-blue-800 text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-colors active:scale-95"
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
                                <div className="space-y-2">
                                    {/* Ultra-compact Tip Banner */}
                                    <div className="px-2.5 py-1.5 rounded-lg bg-rose-50/80 dark:bg-rose-950/40 border border-rose-200/80 dark:border-rose-800/60 text-[11px] text-rose-900 dark:text-rose-200 flex items-center justify-between gap-2">
                                        <div className="flex items-center gap-1.5">
                                            <span>⛔</span>
                                            <span>Llevan <strong>6 meses sin participar</strong>. Al moverlos a Inactivos, ya no informarán.</span>
                                        </div>
                                        {pendingInactives.length > 1 && onMoveAllToInactiveGroup && (
                                            <button
                                                type="button"
                                                onClick={async () => {
                                                    if (window.confirm(`¿Mover a los ${pendingInactives.length} publicadores al grupo de Inactivos?`)) {
                                                        setIsMovingAll(true);
                                                        try {
                                                            await onMoveAllToInactiveGroup(pendingInactives);
                                                        } finally {
                                                            setIsMovingAll(false);
                                                        }
                                                    }
                                                }}
                                                disabled={isMovingAll}
                                                className="shrink-0 px-2 py-0.5 rounded-md bg-rose-600 hover:bg-rose-700 text-white text-[10px] font-bold shadow-2xs cursor-pointer transition-colors"
                                            >
                                                {isMovingAll ? 'Moviendo...' : `Mover todos (${pendingInactives.length})`}
                                            </button>
                                        )}
                                    </div>

                                    {/* List */}
                                    {pendingInactives.length === 0 ? (
                                        <div className="text-center py-6 bg-emerald-50/50 dark:bg-emerald-950/20 rounded-xl border border-dashed border-emerald-300 dark:border-emerald-800/60 text-emerald-800 dark:text-emerald-300 text-xs">
                                            <span className="text-base block mb-0.5">✅</span>
                                            <strong className="block text-xs">¡Sin publicadores pendientes de pasar a Inactivos!</strong>
                                        </div>
                                    ) : (
                                        <div className="space-y-1.5 max-h-[52vh] overflow-y-auto pr-0.5">
                                            {filteredModalInactives.map((cand, idx) => {
                                                const isMovingThis = movingPublisher === cand.publisherName;
                                                return (
                                                    <div 
                                                        key={idx}
                                                        className="p-2 sm:p-2.5 rounded-xl bg-white dark:bg-slate-800/90 border border-rose-200 dark:border-rose-900/60 space-y-1.5 shadow-2xs"
                                                    >
                                                        <div className="flex items-center justify-between gap-2">
                                                            <div className="min-w-0 flex-1">
                                                                <div className="flex items-center gap-1.5 flex-wrap">
                                                                    <span className="font-bold text-xs sm:text-[13px] text-slate-900 dark:text-white truncate">
                                                                        {cand.fullName || cand.publisherName}
                                                                    </span>
                                                                    <span className="text-[9px] font-extrabold px-1.5 py-0.2 rounded-md bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
                                                                        {cand.consecutiveMonths} meses sin predicar
                                                                    </span>
                                                                </div>
                                                                <div className="text-[10.5px] text-slate-500 dark:text-slate-400 mt-0.5">
                                                                    Grupo: <strong>{cand.groupName}</strong> • {cand.role}
                                                                </div>
                                                            </div>

                                                            {onMoveToInactiveGroup && (
                                                                <button
                                                                    type="button"
                                                                    disabled={isMovingThis || isMovingAll}
                                                                    onClick={async () => {
                                                                        if (window.confirm(`¿Colocar a ${cand.fullName || cand.publisherName} en el grupo de Inactivos?`)) {
                                                                            setMovingPublisher(cand.publisherName);
                                                                            try {
                                                                                await onMoveToInactiveGroup(cand.publisherName, cand.memberId);
                                                                            } finally {
                                                                                setMovingPublisher(null);
                                                                            }
                                                                        }
                                                                    }}
                                                                    className="shrink-0 px-2 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold shadow-2xs cursor-pointer transition-colors"
                                                                >
                                                                    {isMovingThis ? 'Moviendo...' : 'Mover'}
                                                                </button>
                                                            )}
                                                        </div>

                                                        {/* Mini History pills */}
                                                        <div className="flex items-center gap-1 flex-wrap pt-0.5">
                                                            {cand.history.map((h, hIdx) => {
                                                                const shortMonth = h.month.length === 7 ? h.month.substring(5) : h.month;
                                                                return (
                                                                    <span 
                                                                        key={hIdx}
                                                                        title={`${h.month}: ${h.reason}`}
                                                                        className={`text-[9px] font-mono font-bold px-1.5 py-0.2 rounded border ${
                                                                            h.participated 
                                                                                ? 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300' 
                                                                                : 'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300'
                                                                        }`}
                                                                    >
                                                                        {shortMonth}: {h.participated ? '✓' : '✗'}
                                                                    </span>
                                                                );
                                                            })}
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    )}

                                    {/* Already Inactive section */}
                                    {alreadyInactives.length > 0 && (
                                        <div className="pt-2 border-t border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400">
                                            <div className="font-bold mb-1 flex items-center gap-1">
                                                <span>📁</span> Ya en Grupo de Inactivos ({alreadyInactives.length})
                                            </div>
                                            <div className="flex flex-wrap gap-1">
                                                {alreadyInactives.map((c, i) => (
                                                    <span key={i} className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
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
                                    {(!monthlyChanges || monthlyChanges.length === 0) ? (
                                        <div className="text-center py-6 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-dashed border-slate-200 dark:border-slate-700 text-slate-500 text-xs">
                                            <span className="text-base block mb-0.5">✨</span>
                                            <span>No se detectaron cambios este mes.</span>
                                        </div>
                                    ) : (
                                        <div className="space-y-1.5 max-h-[52vh] overflow-y-auto pr-0.5">
                                            {monthlyChanges.map((change, idx) => {
                                                let icon = '👤';
                                                let desc = '';
                                                let badgeClass = 'bg-blue-50 text-blue-800 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-900';

                                                if (change.type === 'role') {
                                                    icon = '👤';
                                                    desc = `Rol: ${formatRoleForChanges(change.fromValue || '')} → ${formatRoleForChanges(change.toValue || '')}`;
                                                } else if (change.type === 'group') {
                                                    icon = '👥';
                                                    desc = `Grupo: ${change.fromValue} → ${change.toValue}`;
                                                    badgeClass = 'bg-purple-50 text-purple-800 border-purple-200 dark:bg-purple-950/60 dark:text-purple-300 dark:border-purple-900';
                                                } else if (change.type === 'new') {
                                                    icon = '✨';
                                                    desc = `Nuevo ingreso: ${formatRoleForChanges(change.toValue || 'Publicador')}`;
                                                    badgeClass = 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-900';
                                                } else if (change.type === 'removed') {
                                                    icon = '❌';
                                                    desc = `Sin informe este mes (baja o inactivo)`;
                                                    badgeClass = 'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-900';
                                                }

                                                return (
                                                    <div 
                                                        key={idx}
                                                        className="flex items-center justify-between p-2 rounded-xl bg-white dark:bg-slate-800/90 border border-slate-200/90 dark:border-slate-700/80 shadow-2xs gap-2"
                                                    >
                                                        <div className="flex items-center gap-2 min-w-0 flex-1">
                                                            <span className="text-sm shrink-0">{icon}</span>
                                                            <div className="min-w-0 flex-1">
                                                                <span className="font-bold text-xs sm:text-[13px] text-slate-900 dark:text-white block truncate">
                                                                    {change.publisherName}
                                                                </span>
                                                                <span className="text-[10.5px] text-slate-500 dark:text-slate-400 mt-0.5 block">
                                                                    {desc}
                                                                </span>
                                                            </div>
                                                        </div>
                                                        <span className={`text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded border shrink-0 ${badgeClass}`}>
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
                                <div className="space-y-2">
                                    <div className="flex items-center justify-between gap-2 flex-wrap pb-1">
                                        <div className="text-[11px] text-purple-900 dark:text-purple-200 font-bold">
                                            Total: <strong>{(publishersWithoutStudies || []).length}</strong> sin estudios ({pioneersWithoutStudiesCount} precursores, {pubsWithoutStudiesCount} pubs)
                                        </div>
                                        <button
                                            type="button"
                                            disabled={isExportingPng || (publishersWithoutStudies || []).length === 0}
                                            onClick={() => handleExportNoStudiesPng('all')}
                                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold bg-purple-600 hover:bg-purple-700 text-white shadow-2xs cursor-pointer disabled:opacity-50"
                                        >
                                            {isExportingPng ? <Loader2 className="w-3 h-3 animate-spin" /> : <Download className="w-3 h-3" />}
                                            <span>Exportar PNG</span>
                                        </button>
                                    </div>

                                    {/* Search & Filter */}
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                        <div className="relative flex-1 min-w-[130px]">
                                            <Search className="w-3 h-3 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                                            <input
                                                type="text"
                                                value={searchNoStudies}
                                                onChange={(e) => setSearchNoStudies(e.target.value)}
                                                placeholder="Buscar..."
                                                className="w-full pl-7 pr-2.5 py-1 text-xs bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-1 focus:ring-purple-500 text-slate-800 dark:text-slate-100 placeholder:text-slate-400"
                                            />
                                        </div>
                                        <select
                                            value={filterNoStudiesGroup}
                                            onChange={(e) => setFilterNoStudiesGroup(e.target.value === 'all' ? 'all' : Number(e.target.value))}
                                            className="text-[11px] bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-1 text-slate-800 dark:text-slate-200 font-bold focus:outline-none cursor-pointer"
                                        >
                                            <option value="all">Todos ({activeGroups.length})</option>
                                            {activeGroups.map(g => (
                                                <option key={g.groupId} value={g.groupId}>
                                                    {g.groupName || `G${g.groupId}`}
                                                </option>
                                            ))}
                                        </select>
                                    </div>

                                    {/* List */}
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
                                                        className="flex items-center justify-between p-2 rounded-xl bg-white dark:bg-slate-800/90 border border-slate-200/90 dark:border-slate-700/80 hover:border-purple-300 dark:hover:border-purple-600 transition-all shadow-2xs gap-2"
                                                    >
                                                        <div className="min-w-0 flex-1">
                                                            <div className="flex items-center gap-1.5 flex-wrap">
                                                                <span className="font-bold text-xs sm:text-[13px] text-slate-900 dark:text-white truncate">
                                                                    {p.fullName || p.publisherName}
                                                                </span>
                                                                <span className="text-[9px] font-extrabold px-1.5 py-0.2 rounded bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200">
                                                                    {p.groupName}
                                                                </span>
                                                                {isRegular && (
                                                                    <span className="text-[9px] font-extrabold px-1.5 py-0.2 rounded bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                                                                        PR
                                                                    </span>
                                                                )}
                                                                {isAuxiliar && (
                                                                    <span className="text-[9px] font-extrabold px-1.5 py-0.2 rounded bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                                                                        PA
                                                                    </span>
                                                                )}
                                                                {isSpecial && (
                                                                    <span className="text-[9px] font-extrabold px-1.5 py-0.2 rounded bg-purple-100 text-purple-700 dark:bg-purple-950 dark:text-purple-300">
                                                                        PE
                                                                    </span>
                                                                )}
                                                            </div>
                                                            <div className="text-[10.5px] text-slate-500 dark:text-slate-400 mt-0.5">
                                                                {p.role}
                                                            </div>
                                                        </div>

                                                        <div className="flex items-center gap-1.5 shrink-0">
                                                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300">
                                                                0 estudios
                                                            </span>
                                                            {onSelectGroup && (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => {
                                                                        setShowChangesModal(false);
                                                                        onSelectGroup(p.groupId);
                                                                    }}
                                                                    className="px-2 py-1 rounded-lg bg-purple-50 hover:bg-purple-100 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300 text-[11px] font-bold border border-purple-200 dark:border-purple-800 cursor-pointer"
                                                                >
                                                                    Ir →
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
                        <div className="shrink-0 px-3.5 py-2 border-t border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/80 flex items-center justify-between">
                            <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                                {activeModalTab === 'pioneers' && `${pioneersWithoutHours.length} precursores`}
                                {activeModalTab === 'inactives' && `${pendingInactives.length} pendientes`}
                                {activeModalTab === 'changes' && `${monthlyChanges.length} cambios`}
                                {activeModalTab === 'noStudies' && `${filteredCongregationNoStudies.length} mostrados`}
                            </span>
                            <button 
                                type="button"
                                onClick={() => {
                                    setShowChangesModal(false);
                                    setModalSearchQuery('');
                                    setModalGroupFilter('all');
                                }}
                                className="px-3.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 font-bold text-xs cursor-pointer transition-colors shadow-2xs"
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
