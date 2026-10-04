
import React from 'react';
import { Clock, FileText, BookOpen } from 'lucide-react';
import { GroupStats, RoleStats } from './types';

interface StatCardsProps {
    stats: GroupStats;
}

export const RoleCard = ({ label, stats, color, bg }: { label: string, stats: RoleStats, color: string, bg?: string }) => (
    <div 
        className="rounded-xl p-2.5 sm:p-3 text-center flex flex-col justify-center shadow-xs border transition-all"
        style={{ 
            backgroundColor: bg || 'var(--card-bg-color)', 
            borderColor: bg ? 'transparent' : 'var(--border-color)', 
            minHeight: '72px'
        }}
    >
        <div className="text-lg sm:text-xl font-black leading-none mb-1" style={{ color }}>{stats.count}</div>
        <div className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider mb-1.5" style={{ color: 'var(--text-color-light)' }}>{label}</div>
        {stats.count > 0 ? (
            <div className="text-[11px] font-semibold px-2 py-0.5 rounded-md inline-flex items-center gap-1.5 justify-center self-center" style={{ backgroundColor: 'rgba(0,0,0,0.04)', color: 'var(--text-color)' }}>
                <span>{Number(stats.hours).toLocaleString()}h</span>
                <span className="w-px h-2.5 bg-slate-300 dark:bg-slate-600"></span>
                <span>{stats.studies}e</span>
            </div>
        ) : <div className="h-5"></div>}
    </div>
);

const StatCards: React.FC<StatCardsProps> = ({ stats }) => (
    <div className="w-full">
        {/* Row 1: Activity Totals (Main) - Responsive 3-columns fitting perfectly on mobile */}
        <div className="grid grid-cols-3 gap-2 sm:gap-3 w-full">
            <div className="bg-gradient-to-br from-blue-600 to-blue-700 dark:from-blue-600 dark:to-blue-800 rounded-xl p-2.5 sm:p-4 text-white text-center shadow-sm flex flex-col justify-center">
                <div className="text-[10px] sm:text-xs font-bold uppercase tracking-wide opacity-90 flex items-center justify-center gap-1 truncate">
                    <Clock className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                    <span className="truncate">Horas</span>
                </div>
                <div className="text-base sm:text-2xl font-black leading-tight mt-1 tracking-tight truncate">
                    {stats.hours.toLocaleString()}
                </div>
            </div>

            <div className="bg-gradient-to-br from-emerald-600 to-emerald-700 dark:from-emerald-600 dark:to-emerald-800 rounded-xl p-2.5 sm:p-4 text-white text-center shadow-sm flex flex-col justify-center">
                <div className="text-[10px] sm:text-xs font-bold uppercase tracking-wide opacity-90 flex items-center justify-center gap-1 truncate">
                    <FileText className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                    <span className="truncate">Informes</span>
                </div>
                <div className="text-base sm:text-2xl font-black leading-tight mt-1 tracking-tight truncate">
                    {stats.submitted}
                    <span className="text-[11px] sm:text-sm opacity-80 font-bold ml-0.5">/{stats.totalMembers}</span>
                </div>
            </div>

            <div className="bg-gradient-to-br from-purple-600 to-purple-700 dark:from-purple-600 dark:to-purple-800 rounded-xl p-2.5 sm:p-4 text-white text-center shadow-sm flex flex-col justify-center">
                <div className="text-[10px] sm:text-xs font-bold uppercase tracking-wide opacity-90 flex items-center justify-center gap-1 truncate">
                    <BookOpen className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                    <span className="truncate">Estudios</span>
                </div>
                <div className="text-base sm:text-2xl font-black leading-tight mt-1 tracking-tight truncate">
                    {stats.studies}
                </div>
                {stats.noStudies !== undefined && stats.totalMembers > 0 && (
                    <div className="text-[10px] sm:text-[11px] font-semibold opacity-85 mt-0.5 truncate">
                        {stats.noStudies} sin estudios
                    </div>
                )}
            </div>
        </div>
    </div>
);

export default StatCards;
