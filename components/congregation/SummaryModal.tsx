
import React, { useMemo, useState } from 'react';
import { GroupMember, ReportsMap, Publisher } from './types';
import { BookOpen, Search, ChevronDown, ChevronUp, AlertCircle, CheckCircle2, Download, Loader2 } from 'lucide-react';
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
            className="fixed inset-0 bg-black/60 backdrop-blur-xs z-[99999] flex items-center justify-center p-2 sm:p-4 animate-in fade-in duration-150"
            onClick={onClose}
        >
            <div 
                onClick={e => e.stopPropagation()} 
                className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 rounded-2xl w-full max-w-[520px] max-h-[92vh] overflow-hidden shadow-2xl border border-slate-200 dark:border-slate-800 flex flex-col"
            >
                {/* Header */}
                <div className="bg-[#1e3a8a] dark:bg-slate-800/95 p-3.5 sm:p-4 text-white flex justify-between items-start border-b border-blue-900/30 dark:border-slate-700 shrink-0">
                    <div className="min-w-0 pr-2">
                        <h2 className="m-0 text-base sm:text-lg font-extrabold truncate flex items-center gap-2">
                            <span>Resumen Total</span>
                        </h2>
                        <p className="m-0 text-xs sm:text-sm opacity-90 truncate mt-0.5">{groupName} • {month}</p>
                    </div>
                    <button 
                        onClick={onClose} 
                        className="bg-white/20 hover:bg-white/30 text-white w-7 h-7 rounded-full cursor-pointer flex items-center justify-center text-lg leading-none shrink-0 transition-colors"
                        aria-label="Cerrar"
                    >
                        &times;
                    </button>
                </div>

                {/* Body */}
                <div className="p-3 sm:p-4 overflow-y-auto space-y-3.5 flex-1">
                    {/* Category Activity Table */}
                    <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 overflow-hidden bg-slate-50/50 dark:bg-slate-800/30">
                        <table className="w-full border-collapse text-xs sm:text-sm">
                            <thead>
                                <tr className="bg-slate-100/80 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-700">
                                    <th className="text-left px-3 py-2 text-slate-600 dark:text-slate-300 text-[10px] sm:text-xs font-bold uppercase tracking-wider">Categoría</th>
                                    <th className="text-center px-2 py-2 text-slate-600 dark:text-slate-300 text-[10px] sm:text-xs font-bold uppercase tracking-wider">Cant.</th>
                                    <th className="text-center px-2 py-2 text-slate-600 dark:text-slate-300 text-[10px] sm:text-xs font-bold uppercase tracking-wider">Horas</th>
                                    <th className="text-center px-2 py-2 text-slate-600 dark:text-slate-300 text-[10px] sm:text-xs font-bold uppercase tracking-wider">Est.</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                                {summary.rows.map(([role, stats]) => (
                                    <tr key={role} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                                        <td className="px-3 py-2 font-semibold" style={{ color: stats.color }}>{role}</td>
                                        <td className="text-center px-2 py-2 font-bold text-slate-900 dark:text-white">{stats.count}</td>
                                        <td className="text-center px-2 py-2 font-bold text-slate-900 dark:text-white">{stats.hours.toLocaleString()}</td>
                                        <td className="text-center px-2 py-2 font-bold text-slate-900 dark:text-white">{stats.studies}</td>
                                    </tr>
                                ))}
                                
                                {/* Totals Row */}
                                <tr className="border-t-2 border-slate-300 dark:border-slate-700 bg-blue-50/80 dark:bg-blue-950/50 font-black">
                                    <td className="px-3 py-2.5 font-black text-xs sm:text-sm text-slate-900 dark:text-white">TOTALES</td>
                                    <td className="text-center px-2 py-2.5 font-black text-xs sm:text-sm text-slate-900 dark:text-white">{summary.totals.count}</td>
                                    <td className="text-center px-2 py-2.5 font-black text-xs sm:text-sm text-blue-600 dark:text-blue-400">{summary.totals.hours.toLocaleString()}</td>
                                    <td className="text-center px-2 py-2.5 font-black text-xs sm:text-sm text-purple-600 dark:text-purple-400">{summary.totals.studies}</td>
                                </tr>
                            </tbody>
                        </table>
                    </div>

                    {/* Section: Publishers without Bible Studies */}
                    <div className="rounded-xl border border-purple-200 dark:border-purple-900/60 bg-purple-50/40 dark:bg-purple-950/20 overflow-hidden shadow-xs">
                        {/* Header & Toggle */}
                        <div 
                            onClick={() => setShowNoStudiesList(prev => !prev)}
                            className="p-3 flex items-center justify-between gap-2 cursor-pointer hover:bg-purple-100/40 dark:hover:bg-purple-900/30 transition-colors select-none"
                        >
                            <div className="flex items-center gap-2 min-w-0">
                                <div className="w-7 h-7 rounded-lg bg-purple-100 dark:bg-purple-900/70 text-purple-700 dark:text-purple-300 flex items-center justify-center shrink-0">
                                    <BookOpen className="w-4 h-4" />
                                </div>
                                <div className="min-w-0">
                                    <div className="text-xs sm:text-sm font-extrabold text-purple-950 dark:text-purple-200 flex items-center gap-1.5 flex-wrap">
                                        <span>Sin Estudios Bíblicos</span>
                                        <span className="bg-purple-200/80 dark:bg-purple-900/80 text-purple-800 dark:text-purple-200 text-[11px] font-black px-2 py-0.2 rounded-full">
                                            {publishersWithoutStudies.length} de {members.length}
                                        </span>
                                    </div>
                                    <div className="text-[11px] text-purple-700 dark:text-purple-300/80 mt-0.5">
                                        {Math.round((publishersWithoutStudies.length / (members.length || 1)) * 100)}% de los publicadores de este grupo
                                    </div>
                                </div>
                            </div>
                            <div className="flex items-center gap-2 text-purple-700 dark:text-purple-300 shrink-0">
                                {publishersWithoutStudies.length > 0 && (
                                    <button
                                        type="button"
                                        disabled={isExportingPng}
                                        onClick={handleExportPng}
                                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-extrabold bg-purple-600 hover:bg-purple-700 text-white shadow-2xs transition-colors cursor-pointer disabled:opacity-50"
                                        title="Descargar lista de este grupo en imagen PNG"
                                    >
                                        {isExportingPng ? (
                                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                        ) : (
                                            <Download className="w-3.5 h-3.5" />
                                        )}
                                        <span>Descargar PNG</span>
                                    </button>
                                )}
                                <span className="text-xs font-bold hidden sm:inline">{showNoStudiesList ? 'Ocultar' : 'Ver detalle'}</span>
                                {showNoStudiesList ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                            </div>
                        </div>

                        {/* Collapsible Detail Content */}
                        {showNoStudiesList && (
                            <div className="border-t border-purple-200/70 dark:border-purple-900/50 p-3 bg-white dark:bg-slate-900 space-y-2.5">
                                {/* Search and Filter Tabs */}
                                <div className="flex flex-col sm:flex-row gap-2 items-stretch sm:items-center justify-between">
                                    {/* Role Filters */}
                                    <div className="flex items-center gap-1 p-0.5 bg-slate-100 dark:bg-slate-800 rounded-lg text-[11px] font-bold">
                                        <button
                                            type="button"
                                            onClick={() => setFilterRole('all')}
                                            className={`px-2 py-1 rounded-md transition-all cursor-pointer ${
                                                filterRole === 'all'
                                                    ? 'bg-white dark:bg-slate-700 text-purple-700 dark:text-purple-300 shadow-2xs font-extrabold'
                                                    : 'text-slate-600 dark:text-slate-400'
                                            }`}
                                        >
                                            Todos ({publishersWithoutStudies.length})
                                        </button>
                                        {pioneersWithoutCount > 0 && (
                                            <button
                                                type="button"
                                                onClick={() => setFilterRole('pioneers')}
                                                className={`px-2 py-1 rounded-md transition-all cursor-pointer ${
                                                    filterRole === 'pioneers'
                                                        ? 'bg-white dark:bg-slate-700 text-blue-700 dark:text-blue-300 shadow-2xs font-extrabold'
                                                        : 'text-slate-600 dark:text-slate-400'
                                                }`}
                                            >
                                                Precursores ({pioneersWithoutCount})
                                            </button>
                                        )}
                                        <button
                                            type="button"
                                            onClick={() => setFilterRole('publishers')}
                                            className={`px-2 py-1 rounded-md transition-all cursor-pointer ${
                                                filterRole === 'publishers'
                                                    ? 'bg-white dark:bg-slate-700 text-slate-800 dark:text-slate-200 shadow-2xs font-extrabold'
                                                    : 'text-slate-600 dark:text-slate-400'
                                            }`}
                                        >
                                            Pubs ({pubsWithoutCount})
                                        </button>
                                    </div>

                                    {/* Quick Search */}
                                    {publishersWithoutStudies.length > 4 && (
                                        <div className="relative min-w-[140px]">
                                            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                                            <input
                                                type="text"
                                                value={searchNoStudies}
                                                onChange={(e) => setSearchNoStudies(e.target.value)}
                                                placeholder="Buscar publicador..."
                                                className="w-full pl-8 pr-2.5 py-1 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-200 focus:outline-hidden focus:ring-1 focus:ring-purple-500"
                                            />
                                        </div>
                                    )}
                                </div>

                                {/* List of Publishers */}
                                <div className="max-h-[220px] overflow-y-auto space-y-1.5 pr-0.5 divide-y divide-slate-100 dark:divide-slate-800">
                                    {filteredNoStudies.length > 0 ? (
                                        filteredNoStudies.map((pub) => {
                                            const roleColor = pub.role.includes('Precursor Regular') 
                                                ? 'bg-blue-100 text-blue-800 dark:bg-blue-900/60 dark:text-blue-200'
                                                : pub.role.includes('Precursor Auxiliar')
                                                ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/60 dark:text-amber-200'
                                                : pub.role.includes('Precursor Especial')
                                                ? 'bg-purple-100 text-purple-800 dark:bg-purple-900/60 dark:text-purple-200'
                                                : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300';

                                            return (
                                                <div 
                                                    key={pub.id}
                                                    className="pt-1.5 first:pt-0 flex items-center justify-between gap-2 text-xs"
                                                >
                                                    <div className="min-w-0 flex items-center gap-1.5">
                                                        <span className="font-semibold text-slate-800 dark:text-slate-100 truncate">
                                                            {pub.name}
                                                        </span>
                                                        <span className={`text-[10px] font-extrabold px-1.5 py-0.2 rounded-md shrink-0 ${roleColor}`}>
                                                            {pub.role.includes('Regular') ? 'PR' : pub.role.includes('Auxiliar') ? 'PA' : pub.role.includes('Especial') ? 'PE' : 'Pub'}
                                                        </span>
                                                    </div>

                                                    <div className="flex items-center gap-1.5 shrink-0 text-[11px]">
                                                        {pub.hasReport ? (
                                                            <span className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300 font-bold bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-md">
                                                                <CheckCircle2 className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                                                                <span>0 estudios</span>
                                                            </span>
                                                        ) : (
                                                            <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-300 font-bold bg-amber-50 dark:bg-amber-950/50 border border-amber-200/70 dark:border-amber-900 px-2 py-0.5 rounded-md">
                                                                <AlertCircle className="w-3 h-3 text-amber-500" />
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
                <div className="p-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/80 flex items-center justify-between shrink-0">
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                        Total {summary.totals.count} integrantes en {groupName}
                    </span>
                    <button 
                        onClick={onClose} 
                        className="px-5 py-1.5 bg-[#1e3a8a] hover:bg-blue-900 text-white rounded-lg text-xs sm:text-sm font-bold cursor-pointer transition-colors shadow-xs active:scale-95"
                    >
                        Cerrar
                    </button>
                </div>
            </div>
        </div>
    );
};

export default SummaryModal;
