
import React from 'react';
import CustomSelect from '../CustomSelect';
import { ParticipantLists, AssignmentHistory } from '../../lib/types';

interface AssignmentSelectProps {
    path: string;
    listKey: keyof ParticipantLists;
    value: string;
    onChange: (val: string) => void;
    lists: ParticipantLists;
    history: AssignmentHistory;
    isReadOnly: boolean;
}

interface MobilePartContainerProps {
    title?: string;
    children?: React.ReactNode;
    icon?: React.ReactNode;
}

const MobilePartContainer: React.FC<MobilePartContainerProps> = ({ title, children, icon }) => (
    <div className="ds-card p-3 sm:p-3.5 mb-2.5 transition-all">
        {title && (
            <div className="flex items-center gap-2 text-[0.86rem] font-bold text-slate-800 dark:text-slate-100 mb-2.5 pb-2 border-b border-slate-200 dark:border-slate-800 leading-tight">
                {icon && (
                    <div className="w-6 h-6 rounded-md bg-blue-50 dark:bg-blue-950/50 border border-blue-100 dark:border-blue-900/50 flex items-center justify-center text-blue-600 dark:text-blue-400 shrink-0">
                        {icon}
                    </div>
                )}
                <span className="truncate">{title}</span>
            </div>
        )}
        <div className="flex flex-col gap-2">
            {children}
        </div>
    </div>
);

export const ReadOnlyAssignment = ({ value, label }: { value?: string, label?: string }) => (
    <div className="bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700/80 rounded-lg px-2.5 py-1.5 w-full box-border">
        {label && (
            <div className="text-[0.65rem] uppercase text-slate-500 dark:text-slate-400 font-bold mb-0.5 tracking-wider">
                {label}
            </div>
        )}
        <div className={`text-[0.85rem] font-semibold truncate ${value ? 'text-slate-800 dark:text-slate-100' : 'text-slate-400 dark:text-slate-500'}`}>
            {value || '-'}
        </div>
    </div>
);

export const AssignmentSelect: React.FC<AssignmentSelectProps> = ({ value, onChange, lists, listKey, history, isReadOnly }) => {
    if (isReadOnly) return <ReadOnlyAssignment value={value} />;
    return <CustomSelect options={lists[listKey] || []} value={value} onChange={onChange} historyProvider={history} />;
};

export const MobileAssignmentRow: React.FC<{ label?: string; subLabel?: string; children: React.ReactNode; isSubItem?: boolean }> = ({ label, subLabel, children, isSubItem }) => (
    <div className={`flex flex-col gap-1 ${isSubItem ? 'pl-2 border-l-2 border-slate-200 dark:border-slate-700' : ''}`}>
        {(label || subLabel) && (
            <div className="flex justify-between items-baseline gap-2">
                {label && <div className="text-[0.7rem] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">{label}</div>}
                {subLabel && <div className="text-[0.7rem] text-slate-500 dark:text-slate-400 italic">{subLabel}</div>}
            </div>
        )}
        <div className="w-full">{children}</div>
    </div>
);

export const MobileParticipantPair: React.FC<{ 
    enc: string, ayu: string, 
    onEncChange: (v: string) => void, 
    onAyuChange: (v: string) => void,
    lists: ParticipantLists, history: AssignmentHistory, isReadOnly: boolean 
}> = ({ enc, ayu, onEncChange, onAyuChange, lists, history, isReadOnly }) => {
    if (isReadOnly) {
        return (
            <div className="grid grid-cols-2 gap-1.5">
                <ReadOnlyAssignment value={enc} label="Estudiante" />
                <ReadOnlyAssignment value={ayu} label="Ayudante" />
            </div>
        );
    }
    return (
        <div className="grid grid-cols-2 gap-1.5 bg-slate-50 dark:bg-slate-800/50 p-2 rounded-lg border border-slate-200 dark:border-slate-700/80">
            <div>
                <span className="text-[0.68rem] font-bold text-slate-500 dark:text-slate-400 block mb-1 uppercase tracking-wider">Estudiante</span>
                <CustomSelect options={lists['publicadores'] || []} value={enc} onChange={onEncChange} historyProvider={history} />
            </div>
            <div>
                <span className="text-[0.68rem] font-bold text-slate-500 dark:text-slate-400 block mb-1 uppercase tracking-wider">Ayudante</span>
                <CustomSelect options={lists['publicadores'] || []} value={ayu} onChange={onAyuChange} historyProvider={history} />
            </div>
        </div>
    );
};

export { MobilePartContainer };
