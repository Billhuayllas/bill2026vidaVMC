import React from 'react';
import { Clock, FileText, BookOpen } from 'lucide-react';
import { GroupStats, RoleStats } from './types';

interface StatCardsProps {
    stats: GroupStats;
}

export const RoleCard = ({ label, stats, color, bg }: { label: string, stats: RoleStats, color: string, bg?: string }) => (
    <div 
        className={`rounded-xl p-2.5 sm:p-3 text-center flex flex-col justify-center shadow-sm border transition-all min-h-[72px] ${bg ? 'border-transparent' : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800'}`}
        style={bg ? { backgroundColor: bg } : undefined}
    >
        <div className="text-lg sm:text-xl font-black leading-none mb-1 tabular-nums" style={{ color }}>{stats.count}</div>
        <div className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider mb-1.5 text-slate-500 dark:text-slate-400">{label}</div>
        {stats.count > 0 ? (
            <div className="text-[11px] font-semibold px-2 py-0.5 rounded-md inline-flex items-center gap-1.5 justify-center self-center bg-slate-900/5 dark:bg-white/10 text-slate-700 dark:text-slate-200 tabular-nums">
                <span>{Number(stats.hours).toLocaleString()}h</span>
                <span className="w-px h-2.5 bg-slate-300 dark:bg-slate-600"></span>
                <span>{stats.studies}e</span>
            </div>
        ) : <div className="h-5"></div>}
    </div>
);

const StatCards: React.FC<StatCardsProps> = ({ stats }) => (
    <div className="w-full">
        {/* Row 1: Activity Totals (Main) - Neutral dark slate cards */}
        <div className="grid grid-cols-3 gap-2 sm:gap-3 w-full">
            <div className="bg-slate-800 dark:bg-slate-900 text-slate-100 rounded-xl sm:rounded-2xl p-2.5 sm:p-4 text-center shadow-sm border border-slate-700 dark:border-slate-800 flex flex-col justify-center">
                <div className="text-[10px] sm:text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center justify-center gap-1 truncate">
                    <Clock className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0 text-slate-300" />
                    <span className="truncate">Horas</span>
                </div>
                <div className="text-lg sm:text-2xl font-black leading-tight mt-1 tracking-tight truncate text-white tabular-nums">
                    {stats.hours.toLocaleString()}
                </div>
            </div>

            <div className="bg-slate-800 dark:bg-slate-900 text-slate-100 rounded-xl sm:rounded-2xl p-2.5 sm:p-4 text-center shadow-sm border border-slate-700 dark:border-slate-800 flex flex-col justify-center">
                <div className="text-[10px] sm:text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center justify-center gap-1 truncate">
                    <FileText className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0 text-slate-300" />
                    <span className="truncate">Informes</span>
                </div>
                <div className="text-lg sm:text-2xl font-black leading-tight mt-1 tracking-tight truncate text-white tabular-nums">
                    {stats.submitted}
                    <span className="text-[11px] sm:text-sm text-slate-400 font-bold ml-0.5">/{stats.totalMembers}</span>
                </div>
            </div>

            <div className="bg-slate-800 dark:bg-slate-900 text-slate-100 rounded-xl sm:rounded-2xl p-2.5 sm:p-4 text-center shadow-sm border border-slate-700 dark:border-slate-800 flex flex-col justify-center">
                <div className="text-[10px] sm:text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center justify-center gap-1 truncate">
                    <BookOpen className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0 text-slate-300" />
                    <span className="truncate">Estudios</span>
                </div>
                <div className="text-lg sm:text-2xl font-black leading-tight mt-1 tracking-tight truncate text-white tabular-nums">
                    {stats.studies}
                </div>
                {stats.noStudies !== undefined && stats.totalMembers > 0 && (
                    <div className="text-[10px] sm:text-[11px] font-semibold text-slate-400 mt-0.5 truncate tabular-nums">
                        {stats.noStudies} sin estudios
                    </div>
                )}
            </div>
        </div>
    </div>
);

export default StatCards;
