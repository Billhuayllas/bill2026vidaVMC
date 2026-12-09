
import React from 'react';
import { GraduationCap } from 'lucide-react';
import { AssignmentSelect, MobileParticipantPair, MobilePartContainer } from './ProgramShared';
import { ParticipantLists, AssignmentHistory } from '../../lib/types';
import { useCongregation } from '../../lib/CongregationContext';

const MobileSectionMaestros: React.FC<{
    programData: any;
    handleDataChange: (weekId: string, path: string, value: string) => void;
    lists: ParticipantLists;
    history: AssignmentHistory;
    selectedWeek: string;
    isReadOnly: boolean;
}> = ({ programData, handleDataChange, lists, history, selectedWeek, isReadOnly }) => {
    const { currentCongregation } = useCongregation();
    const monthKey = selectedWeek.substring(0, 7);
    const settings = currentCongregation?.settings?.enabled_rooms_per_month?.[monthKey] || currentCongregation?.settings?.enabled_rooms || { main: true, aux2: true, aux3: true };

    const getValue = (path: string) => path.split('.').reduce((o, key) => o?.[key], programData) || '';

    const renderRoom = (partIndex: number, room: string, isDiscurso: boolean) => {
        if (room === 'aux2' && !settings.aux2) return null;
        if (room === 'aux3' && !settings.aux3) return null;
        if (room === 'main' && !settings.main) return null;

        const path = `maestros.${partIndex}.${room}`;
        const assignmentValue = getValue(path);
        const label = room === 'main' ? 'Principal' : (room === 'aux2' ? 'Sala 2' : 'Sala 3');
        const badgeClasses =
            room === 'main'
                ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300 border-blue-200 dark:border-blue-800'
                : room === 'aux2'
                    ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                    : 'bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800';

        return (
            <div className="mb-2 last:mb-0">
                <div className="mb-1">
                    <span className={`inline-block px-2 py-0.5 rounded border text-[0.68rem] font-bold uppercase tracking-wider ${badgeClasses}`}>
                        {label}
                    </span>
                </div>
                {isDiscurso ? (
                    <AssignmentSelect path={path} listKey="maestros_discurso" value={assignmentValue} onChange={val => handleDataChange(selectedWeek, path, val)} lists={lists} history={history} isReadOnly={isReadOnly} />
                ) : (
                    (() => {
                        const [enc, ayu] = assignmentValue.split('/').map((s: string) => s.trim());
                        return (
                            <MobileParticipantPair 
                                enc={enc || ''} 
                                ayu={ayu || ''}
                                onEncChange={(v) => handleDataChange(selectedWeek, path, `${v} / ${ayu || ''}`.trim())}
                                onAyuChange={(v) => handleDataChange(selectedWeek, path, `${enc || ''} / ${v}`.trim())}
                                lists={lists} history={history} isReadOnly={isReadOnly}
                            />
                        );
                    })()
                )}
            </div>
        );
    };

    return (
        <div className="mobile-section-container">
            {(programData.maestros || []).map((part: any, i: number) => {
                const isDiscurso = part.title?.toLowerCase().includes('discurso');
                return (
                    <MobilePartContainer key={i} title={part.title} icon={<GraduationCap className="w-3.5 h-3.5" />}>
                        {renderRoom(i, 'main', isDiscurso)}
                        {renderRoom(i, 'aux2', isDiscurso)}
                        {renderRoom(i, 'aux3', isDiscurso)}
                    </MobilePartContainer>
                );
            })}
        </div>
    );
};

export default MobileSectionMaestros;
