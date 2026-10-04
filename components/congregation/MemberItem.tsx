import React from 'react';
import { GroupMember, MinistryReport } from './types';
import { isPioneerRole, getAvatarColor, isReportAuxiliar } from './utils';
import { 
    CheckCircle2, 
    Clock, 
    AlertTriangle, 
    ChevronRight, 
    BookOpen, 
    XCircle
} from 'lucide-react';

interface MemberItemProps {
    member: GroupMember;
    report: MinistryReport | undefined;
    onClick: () => void;
}

const MemberItem: React.FC<MemberItemProps> = ({ member, report, onClick }) => {
    const hasReport = report !== undefined;
    const name = member.publicador_nombre || 'Desconocido';
    const initial = name.trim().charAt(0).toUpperCase() || '?';
    
    const isAuxiliar = isReportAuxiliar(report) || (member.rol || '').includes('Precursor Auxiliar');
    const isRegularOrSpecialPioneer = (member.rol || '').includes('Precursor Regular') || (member.rol || '').includes('Precursor Especial');
    const isPioneer = isPioneerRole(member.rol) || isAuxiliar;

    // Role Badges
    const getRoleBadges = () => {
        const badges: React.ReactNode[] = [];
        const rolStr = member.rol || '';
        
        if (rolStr.includes('Anciano')) {
            badges.push(
                <span key="anciano" className="px-1 py-0.2 rounded text-[9.5px] font-bold bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800/60">
                    Anciano
                </span>
            );
        }
        if (rolStr.includes('Siervo ministerial')) {
            badges.push(
                <span key="sm" className="px-1 py-0.2 rounded text-[9.5px] font-bold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60">
                    Siervo M.
                </span>
            );
        }
        if (rolStr.includes('Precursor Regular')) {
            badges.push(
                <span key="pr" className="px-1 py-0.2 rounded text-[9.5px] font-bold bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800/60">
                    PR
                </span>
            );
        }
        if (isAuxiliar) {
            badges.push(
                <span key="pa" className="px-1 py-0.2 rounded text-[9.5px] font-bold bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60" title="Precursor Auxiliar este mes">
                    PA
                </span>
            );
        }
        if (rolStr.includes('Precursor Especial')) {
            badges.push(
                <span key="pe" className="px-1 py-0.2 rounded text-[9.5px] font-bold bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800/60">
                    PE
                </span>
            );
        }
        
        // Custom concepts
        const standardParts = ['Anciano', 'Siervo ministerial', 'Precursor Especial', 'Precursor Regular', 'Precursor Auxiliar', 'Misionero', 'Publicador', 'Ninguno'];
        const customParts = rolStr.split(',').map(p => p.trim()).filter(p => p && !standardParts.includes(p));
        
        customParts.forEach((part, index) => {
            badges.push(
                <span key={`custom-${index}`} className="px-1 py-0.2 rounded text-[9.5px] font-bold bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800/60">
                    {part}
                </span>
            );
        });

        if (badges.length === 0) return null;
        return <div className="flex gap-1 flex-wrap items-center">{badges}</div>;
    };

    // Total Hours Calculation
    const totalHours = report ? (Number(report.horas || 0) + Number(report.horas_especiales || 0)) : 0;
    
    // Pioneer missing hours warning (only for regular and special pioneers; auxiliary pioneers can be enrolled in advance for future months without hours)
    const isPioneerMissingHours = isRegularOrSpecialPioneer && (!report || report.participo === false || totalHours < 1);

    return (
        <div 
            onClick={onClick} 
            className={`group px-2.5 sm:px-3.5 py-1.5 sm:py-2 border-b border-slate-100 dark:border-slate-800 hover:bg-blue-50/50 dark:hover:bg-slate-800/60 cursor-pointer transition-all duration-150 flex items-center justify-between gap-2.5 ${
                isPioneerMissingHours ? 'bg-amber-50/30 dark:bg-amber-950/15' : ''
            }`}
        >
            <div className="flex items-center gap-2.5 min-w-0 flex-1">
                {/* Avatar with initial */}
                <div 
                    style={{ backgroundColor: getAvatarColor(name) }}
                    className="w-7 h-7 sm:w-7.5 sm:h-7.5 rounded-full flex items-center justify-center text-white font-bold text-xs shrink-0 shadow-2xs"
                >
                    {initial}
                </div>
                
                {/* Member Info & Badges */}
                <div className="flex flex-col gap-0.5 min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-bold text-slate-800 dark:text-slate-100 text-xs sm:text-[13px] truncate">
                            {name}
                        </span>
                        {getRoleBadges()}
                        {isPioneerMissingHours && (
                            <span 
                                className="inline-flex items-center gap-0.5 px-1 py-0.2 rounded text-[9.5px] font-bold bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 border border-amber-300 dark:border-amber-700/60"
                                title="Un precursor debe informar al menos 1 hora."
                            >
                                <AlertTriangle className="w-2.5 h-2.5 text-amber-500" />
                                <span>Mín. 1h</span>
                            </span>
                        )}
                    </div>

                    {/* Report Status Detail */}
                    <div className="flex items-center gap-1.5 flex-wrap text-[10.5px]">
                        {hasReport ? (
                            <>
                                {report.participo === false ? (
                                    <span className="inline-flex items-center gap-1 text-rose-600 dark:text-rose-400 font-semibold">
                                        <XCircle className="w-3 h-3 text-rose-500" />
                                        <span>{isPioneer ? 'No participó (0 hrs)' : 'No participó'}</span>
                                    </span>
                                ) : isRegularOrSpecialPioneer && totalHours === 0 ? (
                                    <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-400 font-bold bg-amber-50 dark:bg-amber-950/30 px-1 py-0.2 rounded border border-amber-200 dark:border-amber-800/60">
                                        <AlertTriangle className="w-2.5 h-2.5 text-amber-500" />
                                        <span>0 hrs</span>
                                    </span>
                                ) : isAuxiliar && totalHours === 0 ? (
                                    <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-300 font-semibold bg-amber-50 dark:bg-amber-950/40 px-1.5 py-0.5 rounded border border-amber-200 dark:border-amber-800/60">
                                        <CheckCircle2 className="w-2.5 h-2.5 text-amber-500" />
                                        <span>Auxiliar inscrito</span>
                                    </span>
                                ) : (
                                    <div className="flex items-center gap-1.5">
                                        <span className="inline-flex items-center gap-0.5 text-emerald-600 dark:text-emerald-400 font-semibold">
                                            <CheckCircle2 className="w-3 h-3 text-emerald-500" />
                                            <span>Entregado</span>
                                        </span>
                                        <div className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-medium">
                                            {totalHours > 0 ? (
                                                <span className="font-bold">{totalHours}h</span>
                                            ) : (
                                                <span>Participó</span>
                                            )}
                                            {report.estudios && Number(report.estudios) > 0 && (
                                                <>
                                                    <span className="text-slate-300 dark:text-slate-600">•</span>
                                                    <span className="inline-flex items-center gap-0.5 text-slate-600 dark:text-slate-300">
                                                        <BookOpen className="w-2.5 h-2.5 text-indigo-500" />
                                                        <span>{report.estudios} curs.</span>
                                                    </span>
                                                </>
                                            )}
                                        </div>
                                    </div>
                                )}
                            </>
                        ) : (
                            <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400 font-medium">
                                <Clock className="w-2.5 h-2.5 text-amber-500" />
                                <span>Pendiente</span>
                            </span>
                        )}
                    </div>
                </div>
            </div>

            {/* Right arrow for editing */}
            <div className="text-slate-400 group-hover:text-blue-600 dark:group-hover:text-blue-400 group-hover:translate-x-0.5 transition-all shrink-0">
                <ChevronRight className="w-3.5 h-3.5" />
            </div>
        </div>
    );
};

export default MemberItem;
