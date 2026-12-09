
import React, { useMemo, useState } from 'react';
import { GroupMember, ReportsMap, Publisher } from './types';
import { BookOpen, Search, ChevronDown, ChevronUp, AlertCircle, CheckCircle2, Download, Loader2, X } from 'lucide-react';
import { exportNoStudiesToPng } from './NoStudiesExport';
import { isReportAuxiliar } from './utils';

interface SummaryModalProps {
    onClose: () => void;
    members: GroupMember[];
    reports: ReportsMap;
    groupName: string;
    month: string;
    masterPublishers?: Publisher[];
}

const SummaryModal: React.FC<SummaryModalProps> = ({ 
    onClose, 
    members, 
    reports, 
    groupName, 
    month,
    masterPublishers = []
}) => {
    const [showNoStudiesList, setShowNoStudiesList] = useState(true);
    const [searchNoStudies, setSearchNoStudies] = useState('');
    const [filterRole, setFilterRole] = useState<'all' | 'pioneers' | 'publishers'>('all');
    const [isExportingPng, setIsExportingPng] = useState(false);

    const handleExportPng = async (e: React.MouseEvent) => {
        e.stopPropagation();
        setIsExportingPng(true);
        try {
            const formattedPubs = publishersWithoutStudies.map(p => ({
                groupId: 0,
                groupName,
                publisherName: p.name,
                fullName: p.fullName,
                role: p.role,
                status: p.hasReport ? ('cero_estudios' as const) : ('sin_informe' as const),
                hours: p.hours,
                studies: p.studies
            }));

            await exportNoStudiesToPng({
                month,
                groupId: 0,
                groupName,
                publishers: formattedPubs,
                congregationName: 'Congregación'
            });
        } catch (err) {
            console.error('Error exporting PNG:', err);
        } finally {
            setIsExportingPng(false);
        }
    };

    const masterMap = useMemo(() => {
        const map = new Map<string, string>();
        masterPublishers.forEach(p => {
            if (p.nombre) {
                map.set(p.nombre.trim().toLowerCase(), p.nombre_completo || p.nombre);
            }
        });
        return map;
    }, [masterPublishers]);
    
    const summary = useMemo(() => {
        const data = {
            'Precursor Especial': { count: 0, hours: 0, studies: 0, color: '#7c3aed', bg: '#f3e8ff' },
            'Precursor Regular': { count: 0, hours: 0, studies: 0, color: '#2563eb', bg: '#dbeafe' },
            'Precursor Auxiliar': { count: 0, hours: 0, studies: 0, color: '#d97706', bg: '#fef3c7' },
            'Publicador': { count: 0, hours: 0, studies: 0, color: '#4b5563', bg: '#f3f4f6' },
        };

        let totalPubs = 0;
        let totalHours = 0;
        let totalStudies = 0;

        members.forEach(m => {
            let role = m.rol || 'Publicador';
            const r = reports[m.publicador_nombre];
            const isAux = isReportAuxiliar(r) || role.includes('Precursor Auxiliar');

            let matchedRole = 'Publicador';
            if (role.includes('Precursor Especial')) matchedRole = 'Precursor Especial';
            else if (role.includes('Precursor Regular')) matchedRole = 'Precursor Regular';
            else if (isAux) matchedRole = 'Precursor Auxiliar';
            
            // Increment count for this role
            if (data[matchedRole]) {
                data[matchedRole].count++;
                totalPubs++;

                if (r) {
                    let h = (Number(r.horas) || 0) + (Number(r.horas_especiales) || 0);
                    if ((r.horas_especiales === null || r.horas_especiales === undefined) && r.notas) {
                        const matchHe = r.notas.match(/\{\{he:(\d+(\.\d+)?)\}\}/);
                        if (matchHe) h += parseFloat(matchHe[1]);
                    }
                    let s = Number(r.estudios) || 0;
                    if ((r.estudios === null || r.estudios === undefined) && r.notas) {
                        const matchEst = r.notas.match(/\{\{estudios:(\d+)\}\}/);
                        if (matchEst) s = parseInt(matchEst[1], 10);
                    }
                    
                    data[matchedRole].hours += h;
                    data[matchedRole].studies += s;
                    
                    totalHours += h;
                    totalStudies += s;
                }
            }
        });

        // Filter out roles with 0 publishers to keep the table clean, but always keep Publicador if empty for structure
        const rows = Object.entries(data).filter(([_, stats]) => stats.count > 0 || _ === 'Publicador');

        return { rows, totals: { count: totalPubs, hours: totalHours, studies: totalStudies } };
    }, [members, reports]);

    // Calculate publishers without Bible studies (estudios === 0 or no report)
    const publishersWithoutStudies = useMemo(() => {
        return members
            .map(m => {
                const r = reports[m.publicador_nombre];
                let studies = 0;
                let hours = 0;
                let hasReport = false;

                if (r) {
                    hours = (Number(r.horas) || 0) + (Number(r.horas_especiales) || 0);
                    if ((r.horas_especiales === null || r.horas_especiales === undefined) && r.notas) {
                        const matchHe = r.notas.match(/\{\{he:(\d+(\.\d+)?)\}\}/);
                        if (matchHe) hours += parseFloat(matchHe[1]);
                    }
                    if (r.estudios !== null && r.estudios !== undefined && r.estudios !== '') {
                        studies = Number(r.estudios) || 0;
                    } else if (r.notas) {
                        const matchEst = r.notas.match(/\{\{estudios:(\d+)\}\}/);
                        if (matchEst) studies = parseInt(matchEst[1], 10);
                    }

                    if (
                        r.participo === true || 
                        hours > 0 || 
                        studies > 0 || 
                        r.notas?.includes('{{participo:true}}') ||
                        (r.horas !== '' && r.horas !== undefined)
                    ) {
                        hasReport = true;
                    }
                }

                const role = m.rol || 'Publicador';
                const isPioneer = role.includes('Precursor');
                const fullName = masterMap.get(m.publicador_nombre.trim().toLowerCase()) || m.publicador_nombre;

                return {
                    id: m.id,
                    name: m.publicador_nombre,
                    fullName,
                    role,
                    isPioneer,
                    studies,
                    hours,
                    hasReport,
                    withoutStudies: studies === 0
                };
            })
            .filter(p => p.withoutStudies)
            .sort((a, b) => a.name.localeCompare(b.name));
    }, [members, reports, masterMap]);

    // Filtered list by search & role tab
    const filteredNoStudies = useMemo(() => {
        return publishersWithoutStudies.filter(p => {
            const matchesSearch = !searchNoStudies.trim() || 
                p.name.toLowerCase().includes(searchNoStudies.toLowerCase()) || 
                p.fullName.toLowerCase().includes(searchNoStudies.toLowerCase());
            
            if (!matchesSearch) return false;

            if (filterRole === 'pioneers') return p.isPioneer;
            if (filterRole === 'publishers') return !p.isPioneer;
            return true;
        });
    }, [publishersWithoutStudies, searchNoStudies, filterRole]);

    const pioneersWithoutCount = publishersWithoutStudies.filter(p => p.isPioneer).length;
    const pubsWithoutCount = publishersWithoutStudies.filter(p => !p.isPioneer).length;

    return (
        <div 
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm z-[99999] flex items-center justify-center p-2 sm:p-4 animate-in fade-in duration-150"
            onClick={onClose}
        >
            <div 
                onClick={e => e.stopPropagation()} 
                className="ds-modal-card w-full max-w-[560px] max-h-[92vh] flex flex-col"
            >
                {/* Header */}
                <div className="bg-slate-900 dark:bg-slate-950 px-4 py-3.5 text-white flex justify-between items-start border-b border-slate-800 shrink-0">
                    <div className="min-w-0 pr-2">
                        <h2 className="m-0 text-base sm:text-lg font-extrabold truncate">
                            Resumen Total
                        </h2>
                        <p className="m-0 text-xs text-slate-300 truncate mt-0.5">{groupName} · {month}</p>
                    </div>
                    <button 
                        type="button"
                        onClick={onClose} 
                        className="bg-white/10 hover:bg-white/20 text-slate-200 hover:text-white w-8 h-8 rounded-lg cursor-pointer flex items-center justify-center shrink-0 transition-colors"
                        aria-label="Cerrar"
                    >
                        <X className="w-4 h-4" />
                    </button>
                </div>

                {/* Body */}
                <div className="p-4 overflow-y-auto space-y-4 flex-1">
                    {/* Fixed 4-Column Activity Table */}
                    <div className="ds-table-wrap">
                        <table className="ds-table-fixed text-xs sm:text-sm">
                            <colgroup>
                                <col style={{ width: '46%' }} />
                                <col style={{ width: '18%' }} />
                                <col style={{ width: '18%' }} />
                                <col style={{ width: '18%' }} />
                            </colgroup>
                            <thead>
                                <tr>
                                    <th className="ds-th text-left">Categoría</th>
                                    <th className="ds-th text-right">Cant.</th>
                                    <th className="ds-th text-right">Horas</th>
                                    <th className="ds-th text-right">Est.</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800">
                                {summary.rows.map(([role, stats]) => (
                                    <tr key={role} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                                        <td className="ds-td font-bold truncate" style={{ color: stats.color }}>{role}</td>
                                        <td className="ds-td text-right font-bold font-mono tabular-nums text-slate-900 dark:text-white">{stats.count}</td>
                                        <td className="ds-td text-right font-bold font-mono tabular-nums text-slate-900 dark:text-white">{stats.hours.toLocaleString()}</td>
                                        <td className="ds-td text-right font-bold font-mono tabular-nums text-blue-700 dark:text-blue-300">{stats.studies}</td>
                                    </tr>
                                ))}
                                
                                {/* Totals Row */}
                                <tr className="bg-slate-900 dark:bg-slate-950 text-white font-extrabold border-t-2 border-slate-700">
                                    <td className="ds-td font-extrabold text-xs sm:text-sm text-white border-slate-800">TOTALES</td>
                                    <td className="ds-td text-right font-extrabold font-mono tabular-nums text-xs sm:text-sm text-white border-slate-800">{summary.totals.count}</td>
                                    <td className="ds-td text-right font-extrabold font-mono tabular-nums text-xs sm:text-sm text-amber-300 border-slate-800">{summary.totals.hours.toLocaleString()}</td>
                                    <td className="ds-td text-right font-extrabold font-mono tabular-nums text-xs sm:text-sm text-blue-300 border-slate-800">{summary.totals.studies}</td>
                                </tr>
                            </tbody>
                        </table>
                    </div>

                    {/* Section: Publishers without Bible Studies */}
                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 overflow-hidden">
                        {/* Header & Toggle */}
                        <div 
                            onClick={() => setShowNoStudiesList(prev => !prev)}
                            className="p-3 flex items-center justify-between gap-2 cursor-pointer hover:bg-slate-100/70 dark:hover:bg-slate-800/60 transition-colors select-none"
                        >
                            <div className="flex items-center gap-2.5 min-w-0">
                                <div className="w-8 h-8 rounded-lg bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-blue-300 flex items-center justify-center shrink-0">
                                    <BookOpen className="w-4 h-4" />
                                </div>
                                <div className="min-w-0">
                                    <div className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2 flex-wrap">
                                        <span>Sin Estudios Bíblicos</span>
                                        <span className="font-mono tabular-nums text-[11px] font-bold text-slate-600 dark:text-slate-300">
                                            ({publishersWithoutStudies.length}/{members.length})
                                        </span>
                                    </div>
                                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                                        {Math.round((publishersWithoutStudies.length / (members.length || 1)) * 100)}% de los publicadores de este grupo
                                    </div>
                                </div>
                            </div>
                            <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300 shrink-0">
                                {publishersWithoutStudies.length > 0 && (
                                    <button
                                        type="button"
                                        disabled={isExportingPng}
                                        onClick={handleExportPng}
                                        className="ds-btn-primary py-1.5 px-2.5 text-xs cursor-pointer disabled:opacity-50"
                                        title="Descargar lista de este grupo en imagen PNG"
                                    >
                                        {isExportingPng ? (
                                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                        ) : (
                                            <Download className="w-3.5 h-3.5" />
                                        )}
                                        <span>PNG</span>
                                    </button>
                                )}
                                {showNoStudiesList ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                            </div>
                        </div>

                        {/* Collapsible Detail Content */}
                        {showNoStudiesList && (
                            <div className="border-t border-slate-200 dark:border-slate-800 p-3 bg-white dark:bg-slate-900 space-y-2.5">
                                {/* Search and Filter Tabs */}
                                <div className="ds-form-grid items-center">
                                    {/* Role Filters */}
                                    <div className="flex items-center gap-1 p-0.5 bg-slate-100 dark:bg-slate-800 rounded-lg text-[11px] font-bold">
                                        <button
                                            type="button"
                                            onClick={() => setFilterRole('all')}
                                            className={`flex-1 px-2 py-1 rounded-md transition-all cursor-pointer whitespace-nowrap ${
                                                filterRole === 'all'
                                                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm font-extrabold'
                                                    : 'text-slate-600 dark:text-slate-400'
                                            }`}
                                        >
                                            Todos ({publishersWithoutStudies.length})
                                        </button>
                                        {pioneersWithoutCount > 0 && (
                                            <button
                                                type="button"
                                                onClick={() => setFilterRole('pioneers')}
                                                className={`flex-1 px-2 py-1 rounded-md transition-all cursor-pointer whitespace-nowrap ${
                                                    filterRole === 'pioneers'
                                                        ? 'bg-white dark:bg-slate-700 text-blue-700 dark:text-blue-300 shadow-sm font-extrabold'
                                                        : 'text-slate-600 dark:text-slate-400'
                                                }`}
                                            >
                                                Prec. ({pioneersWithoutCount})
                                            </button>
                                        )}
                                        <button
                                            type="button"
                                            onClick={() => setFilterRole('publishers')}
                                            className={`flex-1 px-2 py-1 rounded-md transition-all cursor-pointer whitespace-nowrap ${
                                                filterRole === 'publishers'
                                                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm font-extrabold'
                                                    : 'text-slate-600 dark:text-slate-400'
                                            }`}
                                        >
                                            Pubs ({pubsWithoutCount})
                                        </button>
                                    </div>

                                    {/* Quick Search */}
                                    {publishersWithoutStudies.length > 4 && (
                                        <div className="relative">
                                            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                                            <input
                                                type="text"
                                                value={searchNoStudies}
                                                onChange={(e) => setSearchNoStudies(e.target.value)}
                                                placeholder="Buscar publicador..."
                                                className="ds-input h-8 min-h-8 w-full pl-8 pr-2.5 py-1 text-xs"
                                            />
                                        </div>
                                    )}
                                </div>

                                {/* Structured 2-block List */}
                                <div className="max-h-[220px] overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 pr-0.5">
                                    {filteredNoStudies.length > 0 ? (
                                        filteredNoStudies.map((pub) => {
                                            const roleLabel = pub.role.includes('Regular')
                                                ? 'Precursor Regular'
                                                : pub.role.includes('Auxiliar')
                                                ? 'Precursor Auxiliar'
                                                : pub.role.includes('Especial')
                                                ? 'Precursor Especial'
                                                : 'Publicador';

                                            return (
                                                <div 
                                                    key={pub.id}
                                                    className="py-2 first:pt-0.5 last:pb-0.5 flex items-center justify-between gap-2.5 text-xs min-w-0"
                                                >
                                                    <div className="min-w-0 flex-1">
                                                        <div className="font-bold text-slate-900 dark:text-slate-100 truncate">
                                                            {pub.fullName}
                                                        </div>
                                                        <div className="text-[10.5px] font-medium text-slate-500 dark:text-slate-400 truncate">
                                                            {roleLabel}
                                                        </div>
                                                    </div>

                                                    <div className="shrink-0 text-[11px] whitespace-nowrap">
                                                        {pub.hasReport ? (
                                                            <span className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300 font-bold bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-md tabular-nums">
                                                                <CheckCircle2 className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0" />
                                                                <span>0 estudios</span>
                                                            </span>
                                                        ) : (
                                                            <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-300 font-bold bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-900 px-2 py-0.5 rounded-md">
                                                                <AlertCircle className="w-3 h-3 text-amber-500 shrink-0" />
                                                                <span>Sin informe</span>
                                                            </span>
                                                        )}
                                                    </div>
                                                </div>
                                            );
                                        })
                                    ) : (
                                        <div className="py-4 text-center text-xs text-slate-400">
                                            {searchNoStudies 
                                                ? `No hay coincidencias con "${searchNoStudies}"`
                                                : 'Todos los publicadores de esta categoría tienen cursos bíblicos.'
                                            }
                                        </div>
                                    )}
                                </div>
                            </div>
                        )}
                    </div>
                </div>

                {/* Footer Actions */}
                <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/90 flex items-center justify-between shrink-0">
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium tabular-nums">
                        Total {summary.totals.count} integrantes en {groupName}
                    </span>
                    <button 
                        type="button"
                        onClick={onClose} 
                        className="ds-btn-primary px-5 py-1.5 text-xs sm:text-sm font-bold"
                    >
                        Cerrar
                    </button>
                </div>
            </div>
        </div>
    );
};

export default SummaryModal;
