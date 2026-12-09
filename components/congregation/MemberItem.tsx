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

    // Editorial Role Line (zero pill sandwiches)
    const getRoleLabel = () => {
        const parts: string[] = [];
        const rolStr = member.rol || '';

        if (rolStr.includes('Precursor Especial')) parts.push('Precursor Especial');
        else if (rolStr.includes('Precursor Regular')) parts.push('Precursor Regular');
        if (isAuxiliar) parts.push('Auxiliar');
        if (rolStr.includes('Anciano')) parts.push('Anciano');
        if (rolStr.includes('Siervo ministerial')) parts.push('Siervo M.');

        const standardParts = ['Anciano', 'Siervo ministerial', 'Precursor Especial', 'Precursor Regular', 'Precursor Auxiliar', 'Misionero', 'Publicador', 'Ninguno'];
        const customParts = rolStr.split(',').map(p => p.trim()).filter(p => p && !standardParts.includes(p));
        parts.push(...customParts);

        return parts.length > 0 ? parts.join(' · ') : 'Publicador';
    };

    const totalHours = report ? (Number(report.horas || 0) + Number(report.horas_especiales || 0)) : 0;
    const isPioneerMissingHours = isRegularOrSpecialPioneer && (!report || report.participo === false || totalHours < 1);
    const cleanedNotes = report?.notas ? report.notas.replace(/\[AUXILIAR\]/gi, '').trim() : '';

    return (
        <div
            onClick={onClick}
            className={`group px-2.5 sm:px-3 py-2 sm:py-2.5 hover:bg-slate-100 dark:hover:bg-slate-800/50 cursor-pointer transition-colors space-y-1.5 min-w-0 ${
                isPioneerMissingHours ? 'bg-amber-50/70 dark:bg-amber-950/15' : ''
            }`}
        >
            {/* Row 1: Identity + Single Crisp Operational Status */}
            <div className="flex items-center justify-between gap-2.5 min-w-0">
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <div
                        style={{ backgroundColor: getAvatarColor(name) }}
                        className="w-8 h-8 rounded-full flex items-center justify-center text-white font-bold text-xs shrink-0"
                    >
                        {initial}
                    </div>
                    <div className="flex flex-col min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 min-w-0">
                            <span className="font-bold text-slate-900 dark:text-slate-100 text-[13px] truncate">
                                {name}
                            </span>
                            {isPioneerMissingHours && (
                                <span
                                    className="inline-flex items-center gap-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-400 shrink-0 whitespace-nowrap"
                                    title="Un precursor debe informar al menos 1 hora."
                                >
                                    <AlertTriangle className="w-3 h-3 text-amber-500" />
                                </span>
                            )}
                        </div>
                        <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
                            {getRoleLabel()}
                        </span>
                    </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                    {!hasReport ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10.5px] font-bold bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800/70 whitespace-nowrap">
                            <Clock className="w-2.5 h-2.5" />
                            <span>Pendiente</span>
                        </span>
                    ) : report.participo === false ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10.5px] font-bold bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800/70 whitespace-nowrap">
                            <XCircle className="w-2.5 h-2.5" />
                            <span>No part.</span>
                        </span>
                    ) : isRegularOrSpecialPioneer && totalHours === 0 ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10.5px] font-bold bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800/70 whitespace-nowrap">
                            <AlertTriangle className="w-2.5 h-2.5" />
                            <span>Mín. 1h</span>
                        </span>
                    ) : isAuxiliar && totalHours === 0 ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10.5px] font-bold bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800/70 whitespace-nowrap">
                            <CheckCircle2 className="w-2.5 h-2.5" />
                            <span>Inscrito</span>
                        </span>
                    ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10.5px] font-bold bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/70 whitespace-nowrap">
                            <CheckCircle2 className="w-2.5 h-2.5" />
                            <span>Entregado</span>
                        </span>
                    )}
                    <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors" />
                </div>
            </div>

            {/* Row 2: 3-Column Non-Overlapping Metrics Strip */}
            <div className="grid grid-cols-3 divide-x divide-slate-300 dark:divide-slate-800 rounded-lg border border-slate-300 dark:border-slate-800 bg-slate-200/70 dark:bg-slate-800/40 py-1.5 text-[11px]">
                <div className="px-2 min-w-0 flex items-center justify-between gap-1">
                    <span className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400 truncate">
                        Hrs
                    </span>
                    <span className="font-mono tabular-nums font-bold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                        {hasReport && report.participo !== false
                            ? totalHours > 0
                                ? `${totalHours}h`
                                : isPioneer
                                ? '0h'
                                : 'Sí'
                            : '—'}
                    </span>
                </div>
                <div className="px-2 min-w-0 flex items-center justify-between gap-1">
                    <span className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400 inline-flex items-center gap-0.5 truncate">
                        <BookOpen className="w-2.5 h-2.5 text-blue-600 dark:text-blue-400 shrink-0" />
                        <span className="truncate">Est.</span>
                    </span>
                    <span className="font-mono tabular-nums font-bold text-blue-700 dark:text-blue-300 whitespace-nowrap">
                        {report && Number(report.estudios || 0) > 0 ? report.estudios : '—'}
                    </span>
                </div>
                <div className="px-2 min-w-0 flex items-center gap-1">
                    <span className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400 shrink-0">
                        Nota
                    </span>
                    <span className="text-[10.5px] text-slate-600 dark:text-slate-300 truncate ml-auto">
                        {cleanedNotes || '—'}
                    </span>
                </div>
            </div>
        </div>
    );
};

export default MemberItem;
