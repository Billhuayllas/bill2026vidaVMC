import React, { useState, useEffect, useMemo } from 'react';
import { Save, AlertTriangle, Lock, Unlock, Download, Loader2, ChevronDown } from 'lucide-react';
import CustomSelect from './CustomSelect';
import PairAssignmentModal from './PairAssignmentModal';
import { getFridayFromWeekId, getShortDate } from '../lib/utils';
import { useProgramData } from '../lib/useProgramData';
import { useProgramEditor } from '../lib/useProgramEditor';
import { useCongregation } from '../lib/CongregationContext';
import { exportCompleteBackup } from '../lib/backupUtils';

const roomMap: { [key: string]: string } = {
    main: 'Principal',
    aux2: 'Sala 2',
    aux3: 'Sala 3'
};

const MobilePlanificadorView: React.FC<{
    monthlyPrograms: any[];
    getProgramValue: (weekId: string, path: string) => any;
    handleAssignmentChange: (weekId: string, path: string, value: string) => void;
    lists: any;
    history: any;
    isReadOnly: boolean;
    enabledRooms: { main: boolean; aux2: boolean; aux3: boolean };
    openPairModal: (weekId: string, path: string, enc: string, ayu: string, title: string) => void;
    refetch: () => void;
}> = ({ monthlyPrograms, getProgramValue, handleAssignmentChange, lists, history, isReadOnly, enabledRooms, openPairModal, refetch }) => {
    const [activeMobileTab, setActiveMobileTab] = useState('smm');

    const RenderField = ({ value, onChange }: { value: string, onChange: (val: string) => void }) => {
        if (isReadOnly) return <span className="font-medium text-slate-800 dark:text-slate-100">{value || '-'}</span>;
        return <CustomSelect options={lists['publicadores'] || []} value={value} onChange={onChange} historyProvider={history} />;
    };

    const activeRoomKeys = (['main', 'aux2', 'aux3'] as const).filter(key => enabledRooms[key]);

    const renderSMMTab = () => (
        <div className="planificador-mobile-content">
            {monthlyPrograms.map(prog => (
                <div key={`${prog.week_id}-smm`} className="planificador-mobile-card">
                    <div className="planificador-mobile-card__header">{getFridayFromWeekId(prog.week_id, 'long')}</div>
                    <div className="planificador-mobile-card__body">
                        {(getProgramValue(prog.week_id, 'maestros') || []).map((part: any, i: number) => {
                            const isDiscurso = part.title?.toLowerCase().includes('discurso');
                            return (
                                <div className="planificador-mobile-card__group" key={`smm-mob-${i}`}>
                                    <h4 className="planificador-mobile-card__group-title">{part.title}</h4>
                                    {activeRoomKeys.map(room => {
                                        const assignmentValue = getProgramValue(prog.week_id, `maestros.${i}.${room}`) || '';
                                        const [enc, ayu] = assignmentValue.split('/').map((s: string) => s.trim());
                                        return (
                                            <div className="planificador-mobile-card__room" key={room}>
                                                <div className="planificador-mobile-card__room-label">{roomMap[room]}</div>
                                                {isDiscurso ? (
                                                    isReadOnly ? <span className="font-medium text-slate-800 dark:text-slate-100">{assignmentValue || '-'}</span> :
                                                    <CustomSelect options={lists['maestros_discurso'] || []} value={assignmentValue} onChange={val => handleAssignmentChange(prog.week_id, `maestros.${i}.${room}`, val)} historyProvider={history} tableName="maestros_discurso" onParticipantUpdated={refetch} />
                                                ) : (
                                                    <div className="planificador-mobile-card__pair">
                                                        {isReadOnly ? (
                                                            <>
                                                                <div className="participant-entry">
                                                                    <span className="participant-label">E:</span>
                                                                    <span className="font-medium text-slate-800 dark:text-slate-100">{enc || '-'}</span>
                                                                </div>
                                                                <div className="participant-entry">
                                                                    <span className="participant-label">A:</span>
                                                                    <span className="font-medium text-slate-800 dark:text-slate-100">{ayu || '-'}</span>
                                                                </div>
                                                            </>
                                                        ) : (
                                                            <button
                                                                type="button"
                                                                onClick={() => openPairModal(prog.week_id, `maestros.${i}.${room}`, enc || '', ayu || '', `${part.title} - ${roomMap[room]}`)}
                                                                className="w-full p-2 text-left bg-slate-50 dark:bg-slate-800/70 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg cursor-pointer flex flex-col gap-1 transition-colors"
                                                            >
                                                                <div className="participant-entry flex items-center gap-1.5 text-xs">
                                                                    <span className="font-bold text-slate-500 dark:text-slate-400">E:</span>
                                                                    <span className={enc ? 'font-medium text-slate-800 dark:text-slate-100' : 'text-slate-400 dark:text-slate-500'}>{enc || 'Asignar Encargado...'}</span>
                                                                </div>
                                                                <div className="participant-entry flex items-center gap-1.5 text-xs">
                                                                    <span className="font-bold text-slate-500 dark:text-slate-400">A:</span>
                                                                    <span className={ayu ? 'font-medium text-slate-800 dark:text-slate-100' : 'text-slate-400 dark:text-slate-500'}>{ayu || 'Asignar Ayudante...'}</span>
                                                                </div>
                                                            </button>
                                                        )}
                                                    </div>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                            );
                        })}
                    </div>
                </div>
            ))}
        </div>
    );

    const renderLecturaBibliaTab = () => (
        <div className="planificador-mobile-content">
            {monthlyPrograms.map(prog => (
                 <div key={`${prog.week_id}-lectura`} className="planificador-mobile-card">
                    <div className="planificador-mobile-card__header">{getFridayFromWeekId(prog.week_id, 'long')}</div>
                    <div className="planificador-mobile-card__body">
                         {activeRoomKeys.map(room => (
                             <div className="planificador-mobile-card__row" key={room}>
                                 <label>{roomMap[room]}</label>
                                 {isReadOnly ? <span>{getProgramValue(prog.week_id, `tesoros.p3.${room}`) || '-'}</span> :
                                 <CustomSelect options={lists['lectores'] || []} value={getProgramValue(prog.week_id, `tesoros.p3.${room}`) || ''} onChange={val => handleAssignmentChange(prog.week_id, `tesoros.p3.${room}`, val)} historyProvider={history} tableName="lectores" onParticipantUpdated={refetch} />}
                             </div>
                         ))}
                    </div>
                </div>
            ))}
        </div>
    );

    const renderLibroLectorTab = () => (
         <div className="planificador-mobile-content">
            {monthlyPrograms.map(prog => {
                const vidaCristiana = getProgramValue(prog.week_id, 'vidaCristiana') || [];
                const libroPartIndex = vidaCristiana.findIndex((p: any) => p.hasOwnProperty('lector'));
                
                return (
                     <div key={`${prog.week_id}-libro`} className="planificador-mobile-card">
                        <div className="planificador-mobile-card__header">{getFridayFromWeekId(prog.week_id, 'long')}</div>
                        <div className="planificador-mobile-card__body">
                            {libroPartIndex === -1 ? (
                                <span className="not-applicable">N/A</span>
                            ) : (
                                 <div className="planificador-mobile-card__row">
                                     <label>Lector Asignado</label>
                                     {isReadOnly ? <span>{getProgramValue(prog.week_id, `vidaCristiana.${libroPartIndex}.lector`) || '-'}</span> :
                                     <CustomSelect options={lists['lectores_libro'] || []} value={getProgramValue(prog.week_id, `vidaCristiana.${libroPartIndex}.lector`) || ''} onChange={val => handleAssignmentChange(prog.week_id, `vidaCristiana.${libroPartIndex}.lector`, val)} historyProvider={history} tableName="lectores_libro" onParticipantUpdated={refetch} />}
                                 </div>
                            )}
                        </div>
                    </div>
                );
            })}
        </div>
    );
    
    return (
        <div className="planificador-mobile-view">
            <nav className="mobile-tabs-nav">
                <button onClick={() => setActiveMobileTab('smm')} className={activeMobileTab === 'smm' ? 'active' : ''}>Maestros</button>
                <button onClick={() => setActiveMobileTab('biblia')} className={activeMobileTab === 'biblia' ? 'active' : ''}>Lectura</button>
                <button onClick={() => setActiveMobileTab('libro')} className={activeMobileTab === 'libro' ? 'active' : ''}>Libro</button>
            </nav>
            <div className="mobile-tabs-content">
                {activeMobileTab === 'smm' && renderSMMTab()}
                {activeMobileTab === 'biblia' && renderLecturaBibliaTab()}
                {activeMobileTab === 'libro' && renderLibroLectorTab()}
            </div>
        </div>
    );
};

// Helper to check for unassigned participants in the Monthly Planner view
const getPlannerUnassignedList = (
    monthlyPrograms: any[], 
    getProgramValue: (weekId: string, path: string) => any, 
    settings: any
) => {
    const unassigned: { weekId: string; label: string; item: string }[] = [];
    const rooms = (['main', 'aux2', 'aux3'] as const).filter(key => settings[key]);

    const getWeekLabel = (weekId: string, data: any) => {
        let label = '';
        if (data?.titulo) {
            label = data.titulo.split('|')[0].trim();
        } else {
            const d = new Date(weekId + 'T12:00:00');
            const monthNames = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
            label = `Semana del ${d.getDate()} de ${monthNames[d.getMonth()]}`;
        }
        return label;
    };

    const isPlaceholder = (val: string) => {
        const lower = (val || '').trim().toLowerCase();
        return lower === '' || lower === '-- asignar --' || lower === 'sin participantes' || lower === 'sin participante' || lower === 'vacio' || lower === 'vacío';
    };

    monthlyPrograms.forEach(prog => {
        const weekData = prog.data;
        const weekLabel = getWeekLabel(prog.week_id, weekData);

        // 1. Maestros (SMM)
        const maestros = getProgramValue(prog.week_id, 'maestros') || [];
        maestros.forEach((part: any, i: number) => {
            const isDiscurso = part.title?.toLowerCase().includes('discurso');
            rooms.forEach(room => {
                const roomLabel = room === 'main' ? 'Ppal' : (room === 'aux2' ? 'S2' : 'S3');
                const path = `maestros.${i}.${room}`;
                const val = getProgramValue(prog.week_id, path) || '';
                
                if (isDiscurso) {
                    if (isPlaceholder(val)) {
                        unassigned.push({
                            weekId: prog.week_id,
                            label: weekLabel,
                            item: `${part.title || `Maestros Parte ${i+1}`} (${roomLabel})`
                        });
                    }
                } else {
                    const [enc, ayu] = val.split('/').map((s: string) => s.trim());
                    const isEncEmpty = isPlaceholder(enc);
                    const isAyuEmpty = isPlaceholder(ayu);

                    if (isEncEmpty) {
                        unassigned.push({
                            weekId: prog.week_id,
                            label: weekLabel,
                            item: `${part.title || `Parte ${i+1}`} - Encargado (${roomLabel})`
                        });
                    }
                    if (isAyuEmpty) {
                        unassigned.push({
                            weekId: prog.week_id,
                            label: weekLabel,
                            item: `${part.title || `Parte ${i+1}`} - Ayudante (${roomLabel})`
                        });
                    }
                }
            });
        });

        // 2. Lectura de la Biblia (Tesoros p3)
        rooms.forEach(room => {
            const roomLabel = room === 'main' ? 'Ppal' : (room === 'aux2' ? 'S2' : 'S3');
            const path = `tesoros.p3.${room}`;
            const val = getProgramValue(prog.week_id, path) || '';
            if (isPlaceholder(val)) {
                unassigned.push({
                    weekId: prog.week_id,
                    label: weekLabel,
                    item: `Lectura de la Biblia (${roomLabel})`
                });
            }
        });

        // 3. Lector del Libro (Estudio bíblico)
        const vidaCristiana = getProgramValue(prog.week_id, 'vidaCristiana') || [];
        const libroPartIndex = vidaCristiana.findIndex((p: any) => p.hasOwnProperty('lector'));
        if (libroPartIndex !== -1) {
            const path = `vidaCristiana.${libroPartIndex}.lector`;
            const val = getProgramValue(prog.week_id, path) || '';
            if (isPlaceholder(val)) {
                unassigned.push({
                    weekId: prog.week_id,
                    label: weekLabel,
                    item: `Estudio Bíblico - Lector`
                });
            }
        }
    });

    return unassigned;
};

interface PlanificadorProps {
    isReadOnly?: boolean;
    isActive?: boolean;
}

const Planificador: React.FC<PlanificadorProps> = ({ isReadOnly = false, isActive = false }) => {
    const { currentCongregation } = useCongregation();
    const programDataSource = useProgramData();
    const { loading, error, programs, lists, history, refetch } = programDataSource;

    useEffect(() => {
        if (isActive) {
            refetch();
        }
    }, [isActive, refetch]);

    const {
        selectedMonth,
        handleMonthChange,
        availableMonths,
        changes,
        handleAssignmentChange,
        handleSaveChanges,
        saveStatus,
        getProgramValue,
        handleBackup
    } = useProgramEditor(programDataSource);

    const settings = currentCongregation?.settings?.enabled_rooms_per_month?.[selectedMonth] || currentCongregation?.settings?.enabled_rooms || { main: true, aux2: true, aux3: true };
    const activeRoomKeys = (['main', 'aux2', 'aux3'] as const).filter(key => settings[key]);

    const [activeTab, setActiveTab] = useState('smm');
    const [showMissingAlertModal, setShowMissingAlertModal] = useState(false);
    const [unassignedList, setUnassignedList] = useState<{ weekId: string; label: string; item: string }[]>([]);
    const [isEditMode, setIsEditMode] = useState(false);

    const effectiveIsReadOnly = isReadOnly || !isEditMode;

    const monthlyPrograms = programs.filter(p => p.week_id.startsWith(selectedMonth)).sort((a, b) => a.week_id.localeCompare(b.week_id));

    const onSaveClick = () => {
        const unassigned = getPlannerUnassignedList(monthlyPrograms, getProgramValue, settings);
        if (unassigned.length > 0) {
            setUnassignedList(unassigned);
            setShowMissingAlertModal(true);
        } else {
            handleSaveChanges();
        }
    };

    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if ((e.ctrlKey || e.metaKey) && (e.key === 'g' || e.key === 's')) {
                e.preventDefault();
                if (!effectiveIsReadOnly && Object.keys(changes).length > 0) {
                    onSaveClick();
                }
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [effectiveIsReadOnly, changes, monthlyPrograms, getProgramValue, settings]);

    
    const [pairModalState, setPairModalState] = useState<{
        isOpen: boolean;
        weekId: string;
        path: string;
        encargado: string;
        ayudante: string;
        title: string;
    }>({ isOpen: false, weekId: '', path: '', encargado: '', ayudante: '', title: '' });

    const openPairModal = (weekId: string, path: string, enc: string, ayu: string, title: string) => {
        setPairModalState({
            isOpen: true,
            weekId,
            path,
            encargado: enc,
            ayudante: ayu,
            title
        });
    };

    const handlePairSave = (encargado: string, ayudante: string) => {
        const newValue = `${encargado || ''} / ${ayudante || ''}`.trim();
        // If both are empty, we might want to just save empty string instead of " / "
        const finalValue = (encargado || ayudante) ? newValue : '';
        handleAssignmentChange(pairModalState.weekId, pairModalState.path, finalValue);
    };

    const currentMonthUnassigned = useMemo(() => {
        return getPlannerUnassignedList(monthlyPrograms, getProgramValue, settings);
    }, [monthlyPrograms, getProgramValue, settings]);

    const renderSMMTab = () => (
        <div className="planificador-table-container">
            <table className="planificador-table smm-table">
                <thead>
                    <tr>
                        <th>Asignación</th>
                        {activeRoomKeys.map(key => <th key={key}>{roomMap[key]}</th>)}
                    </tr>
                </thead>
                 <tbody>
                    {monthlyPrograms.map((prog, idx) => (
                        <React.Fragment key={`${prog.week_id}-${idx}`}>
                            <tr className="week-separator-row">
                                <td colSpan={1 + activeRoomKeys.length} className="bg-slate-100 dark:bg-slate-800/80 p-2.5">
                                    <div className="flex items-center justify-center relative">
                                        <span className="font-bold uppercase text-xs sm:text-sm text-slate-800 dark:text-slate-100 tracking-wide">
                                            {getFridayFromWeekId(prog.week_id, 'long')}
                                        </span>
                                        {!effectiveIsReadOnly && (
                                            <button
                                                onClick={onSaveClick}
                                                disabled={Object.keys(changes).length === 0 || saveStatus?.type === 'loading'}
                                                className={`absolute right-2 px-3 py-1 rounded-md text-xs font-bold flex items-center gap-1.5 transition-all ${
                                                    Object.keys(changes).length === 0
                                                        ? 'bg-slate-200/80 dark:bg-slate-700 text-slate-400 dark:text-slate-500 cursor-default'
                                                        : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm cursor-pointer'
                                                }`}
                                                title="Guardar Cambios (Ctrl+G)"
                                            >
                                                <Save className="w-3.5 h-3.5" />
                                                <span>Guardar</span>
                                            </button>
                                        )}
                                    </div>
                                </td>
                            </tr>
                            {(getProgramValue(prog.week_id, 'maestros') || []).map((part: any, i: number) => {
                                const isDiscurso = part.title?.toLowerCase().includes('discurso');
                                return (
                                    <tr key={`smm-desk-${i}`}>
                                        <td className="assignment-title-cell">{part.title}</td>
                                        {activeRoomKeys.map(room => {
                                            const assignmentValue = getProgramValue(prog.week_id, `maestros.${i}.${room}`) || '';
                                            const [enc, ayu] = assignmentValue.split('/').map((s:string) => s.trim());
                                            
                                            if (effectiveIsReadOnly) {
                                                return (
                                                    <td key={room}>
                                                        {isDiscurso ? <span>{assignmentValue || '-'}</span> : 
                                                            <div className="participant-pair">
                                                                <div className="participant-entry"><span className="participant-label">E:</span><span>{enc || '-'}</span></div>
                                                                <div className="participant-entry"><span className="participant-label">A:</span><span>{ayu || '-'}</span></div>
                                                            </div>
                                                        }
                                                    </td>
                                                )
                                            }

                                            return (
                                                <td key={room}>
                                                    {isDiscurso ? (
                                                        <CustomSelect options={lists['maestros_discurso'] || []} value={assignmentValue} onChange={val => handleAssignmentChange(prog.week_id, `maestros.${i}.${room}`, val)} historyProvider={history} tableName="maestros_discurso" onParticipantUpdated={programDataSource.refetch} />
                                                    ) : (
                                                        <button
                                                            type="button"
                                                            onClick={() => openPairModal(prog.week_id, `maestros.${i}.${room}`, enc || '', ayu || '', `${part.title} - ${roomMap[room]}`)}
                                                            className="w-full p-2 text-left bg-slate-50 dark:bg-slate-800/70 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg cursor-pointer flex flex-col gap-1 transition-colors"
                                                        >
                                                            <div className="participant-entry flex items-center gap-1.5 text-xs">
                                                                <span className="font-bold text-slate-500 dark:text-slate-400">E:</span>
                                                                <span className={enc ? 'font-medium text-slate-800 dark:text-slate-100' : 'text-slate-400 dark:text-slate-500'}>{enc || 'Asignar...'}</span>
                                                            </div>
                                                            <div className="participant-entry flex items-center gap-1.5 text-xs">
                                                                <span className="font-bold text-slate-500 dark:text-slate-400">A:</span>
                                                                <span className={ayu ? 'font-medium text-slate-800 dark:text-slate-100' : 'text-slate-400 dark:text-slate-500'}>{ayu || 'Asignar...'}</span>
                                                            </div>
                                                        </button>
                                                    )}
                                                </td>
                                            )
                                        })}
                                    </tr>
                                )
                            })}
                        </React.Fragment>
                    ))}
                </tbody>
            </table>
        </div>
    );
    
    const renderLecturaBibliaTab = () => (
        <div className="planificador-table-container">
            <table className="planificador-table">
                <thead>
                    <tr>
                        <th>FECHA</th>
                        {activeRoomKeys.map(key => <th key={key}>{roomMap[key]}</th>)}
                    </tr>
                </thead>
                <tbody>
                    {monthlyPrograms.map((prog, idx) => (
                        <tr key={`${prog.week_id}-${idx}`}>
                            <td>
                                <div className="flex items-center justify-between gap-2">
                                    <span className="font-bold text-slate-800 dark:text-slate-100">{getFridayFromWeekId(prog.week_id, 'long')}</span>
                                    {!effectiveIsReadOnly && (
                                        <button
                                            onClick={onSaveClick}
                                            disabled={Object.keys(changes).length === 0 || saveStatus?.type === 'loading'}
                                            className={`px-2.5 py-1 rounded-md text-xs font-bold flex items-center gap-1 transition-all ${
                                                Object.keys(changes).length === 0
                                                    ? 'bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500 cursor-default'
                                                    : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm cursor-pointer'
                                            }`}
                                            title="Guardar Cambios (Ctrl+G)"
                                        >
                                            <Save className="w-3 h-3" />
                                            <span>Guardar</span>
                                        </button>
                                    )}
                                </div>
                            </td>
                            {activeRoomKeys.map(room => (
                                <td key={room}>
                                    {effectiveIsReadOnly ? 
                                        (getProgramValue(prog.week_id, `tesoros.p3.${room}`) || '-') : 
                                        <CustomSelect options={lists['lectores'] || []} value={getProgramValue(prog.week_id, `tesoros.p3.${room}`) || ''} onChange={val => handleAssignmentChange(prog.week_id, `tesoros.p3.${room}`, val)} historyProvider={history} tableName="lectores" onParticipantUpdated={programDataSource.refetch} />
                                    }
                                </td>
                            ))}
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );

    const renderLibroLectorTab = () => {
        return (
            <div className="planificador-table-container">
                <table className="planificador-table">
                    <thead>
                        <tr>
                            <th>FECHA</th>
                            <th>LECTOR ASIGNADO</th>
                        </tr>
                    </thead>
                    <tbody>
                        {monthlyPrograms.map((prog, idx) => {
                            const vidaCristiana = getProgramValue(prog.week_id, 'vidaCristiana') || [];
                            const libroPartIndex = vidaCristiana.findIndex((p: any) => p.hasOwnProperty('lector'));

                            if (libroPartIndex === -1) {
                                return (
                                    <tr key={`${prog.week_id}-${idx}`}>
                                        <td>
                                            <div className="flex items-center justify-between gap-2">
                                                <span className="font-bold text-slate-800 dark:text-slate-100">{getFridayFromWeekId(prog.week_id, 'long')}</span>
                                                {!effectiveIsReadOnly && (
                                                    <button
                                                        onClick={onSaveClick}
                                                        disabled={Object.keys(changes).length === 0 || saveStatus?.type === 'loading'}
                                                        className={`px-2.5 py-1 rounded-md text-xs font-bold flex items-center gap-1 transition-all ${
                                                            Object.keys(changes).length === 0
                                                                ? 'bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500 cursor-default'
                                                                : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm cursor-pointer'
                                                        }`}
                                                        title="Guardar Cambios (Ctrl+G)"
                                                    >
                                                        <Save className="w-3 h-3" />
                                                        <span>Guardar</span>
                                                    </button>
                                                )}
                                            </div>
                                        </td>
                                        <td><span className="not-applicable text-slate-400 dark:text-slate-500 italic">N/A</span></td>
                                    </tr>
                                );
                            }
                            
                            const path = `vidaCristiana.${libroPartIndex}.lector`;
                            const currentValue = getProgramValue(prog.week_id, path) || '';

                            return (
                                <tr key={`${prog.week_id}-${idx}`}>
                                    <td>
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="font-bold text-slate-800 dark:text-slate-100">{getFridayFromWeekId(prog.week_id, 'long')}</span>
                                            {!effectiveIsReadOnly && (
                                                <button
                                                    onClick={onSaveClick}
                                                    disabled={Object.keys(changes).length === 0 || saveStatus?.type === 'loading'}
                                                    className={`px-2.5 py-1 rounded-md text-xs font-bold flex items-center gap-1 transition-all ${
                                                        Object.keys(changes).length === 0
                                                            ? 'bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500 cursor-default'
                                                            : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm cursor-pointer'
                                                    }`}
                                                    title="Guardar Cambios (Ctrl+G)"
                                                >
                                                    <Save className="w-3 h-3" />
                                                    <span>Guardar</span>
                                                </button>
                                            )}
                                        </div>
                                    </td>
                                    <td>
                                        {effectiveIsReadOnly ? 
                                            <span>{currentValue || '-'}</span> : 
                                            <CustomSelect options={lists['lectores_libro'] || []} value={currentValue} onChange={val => handleAssignmentChange(prog.week_id, path, val)} historyProvider={history} tableName="lectores_libro" onParticipantUpdated={programDataSource.refetch} />
                                        }
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>
        );
    };

    if (loading) {
        return (
            <div className="p-12 flex flex-col items-center justify-center gap-2 text-slate-500 dark:text-slate-400">
                <Loader2 className="w-6 h-6 animate-spin text-blue-600 dark:text-blue-400" />
                <span className="text-xs font-semibold">Cargando datos...</span>
            </div>
        );
    }
    if (error) {
        return (
            <div className="max-w-lg mx-auto my-8 ds-card p-6 text-center border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/30 text-red-700 dark:text-red-300 text-sm font-semibold">
                Error: {error}
            </div>
        );
    }

    return (
        <div className="container mx-auto px-3 sm:px-4 py-5 sm:py-8 planificador-page">
            {saveStatus && (
                <div className={`text-center font-semibold p-3 mb-4 rounded-xl text-xs sm:text-sm border ${
                    saveStatus.type === 'error' ? 'bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 border-red-200 dark:border-red-800' : 
                    saveStatus.type === 'success' ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800' : 'bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800'
                 }`}>{saveStatus.message}</div>
            )}

            {currentMonthUnassigned.length > 0 && !effectiveIsReadOnly && (
                <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-200 p-3.5 mb-5 rounded-xl shadow-sm flex items-start gap-3">
                    <AlertTriangle className="w-4 h-4 mt-0.5 text-amber-600 dark:text-amber-400 shrink-0" />
                    <div>
                        <p className="font-bold text-xs sm:text-sm">Asignaciones pendientes en el mes</p>
                        <p className="text-xs text-amber-800 dark:text-amber-300 mt-0.5">
                            Faltan asignar participantes en {currentMonthUnassigned.length === 1 ? '1 sección' : `${currentMonthUnassigned.length} secciones`} de este mes.
                        </p>
                    </div>
                </div>
            )}
            
            <div className="ds-card p-3.5 sm:p-4 mb-5 flex flex-col md:flex-row md:items-center justify-between gap-3">
                <h1 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white tracking-tight m-0">
                    Planificador
                </h1>
                <div className="flex flex-wrap items-center gap-2">
                    <div className="relative">
                        <select
                            id="month-selector"
                            value={selectedMonth}
                            onChange={handleMonthChange}
                            className="ds-select pr-8 text-xs sm:text-sm font-semibold capitalize cursor-pointer"
                        >
                            {availableMonths.map((month, idx) => {
                                const [year, monthNum] = month.split('-');
                                const date = new Date(Number(year), Number(monthNum) - 1);
                                return <option key={`plan-month-${month}-${idx}`} value={month}>{date.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' })}</option>
                            })}
                        </select>
                        <ChevronDown className="w-4 h-4 text-slate-400 pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2" />
                    </div>
                    {isReadOnly ? (
                        <span className="text-xs font-bold bg-rose-600 text-white px-2.5 py-1.5 rounded-lg">Solo Lectura</span>
                    ) : (
                        <button
                            onClick={() => setIsEditMode(!isEditMode)}
                            className={`text-xs font-bold px-3 py-2 rounded-lg border inline-flex items-center gap-1.5 transition-all cursor-pointer ${
                                isEditMode
                                    ? 'bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-700 shadow-sm'
                                    : 'ds-btn-secondary'
                            }`}
                        >
                            {isEditMode ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                            <span>{isEditMode ? 'Edición Activa' : 'Modo Edición'}</span>
                        </button>
                    )}
                    {!effectiveIsReadOnly && (
                        <>
                            <button
                                onClick={handleBackup}
                                className="ds-btn-secondary text-emerald-700 dark:text-emerald-400"
                            >
                                <Download className="w-3.5 h-3.5" />
                                <span>Respaldar</span>
                            </button>
                            <button
                                id="save-changes-btn"
                                onClick={onSaveClick}
                                disabled={Object.keys(changes).length === 0}
                                className="ds-btn-primary"
                            >
                                <Save className="w-3.5 h-3.5" />
                                <span>Guardar Cambios</span>
                            </button>
                        </>
                    )}
                </div>
            </div>

            <div className="planificador-desktop-view">
                <div className="planificador-main-view">
                    <div className="tabs-navigation">
                        <button onClick={() => setActiveTab('smm')} className={`tab-link ${activeTab === 'smm' ? 'active' : ''}`}>Seamos Mejores Maestros</button>
                        <button onClick={() => setActiveTab('biblia')} className={`tab-link ${activeTab === 'biblia' ? 'active' : ''}`}>Lectura Biblia</button>
                        <button onClick={() => setActiveTab('libro')} className={`tab-link ${activeTab === 'libro' ? 'active' : ''}`}>Libro (Lector)</button>
                    </div>

                    <div className="tabs-content-area">
                        {activeTab === 'smm' && renderSMMTab()}
                        {activeTab === 'biblia' && renderLecturaBibliaTab()}
                        {activeTab === 'libro' && renderLibroLectorTab()}
                    </div>
                </div>
            </div>

            <MobilePlanificadorView 
                monthlyPrograms={monthlyPrograms}
                getProgramValue={getProgramValue}
                handleAssignmentChange={handleAssignmentChange}
                lists={lists}
                history={history}
                isReadOnly={effectiveIsReadOnly}
                enabledRooms={settings}
                openPairModal={openPairModal}
                refetch={refetch}
            />

            {/* Mobile Sticky Footer */}
            {!isReadOnly && (
                <div className="program-controls-footer mobile-only">
                    <div className="footer-actions">
                        <button 
                            onClick={() => setIsEditMode(!isEditMode)} 
                            className={`flex-1 text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer border transition-colors ${
                                isEditMode
                                    ? 'bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-700'
                                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700'
                            }`}
                        >
                            {isEditMode ? <Unlock className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
                            <span>{isEditMode ? 'Edición Activa' : 'Activar Edición'}</span>
                        </button>
                        {isEditMode && (
                            <button 
                                onClick={onSaveClick} 
                                className="button-save flex-1 flex items-center justify-center gap-1.5 cursor-pointer"
                                disabled={Object.keys(changes).length === 0 || saveStatus?.type === 'loading'}
                            >
                                <Save className="w-4 h-4" />
                                <span>Guardar ({Object.keys(changes).length})</span>
                            </button>
                        )}
                    </div>
                </div>
            )}
            
            <div className="program-footer-spacer mobile-only"></div>
            
            <PairAssignmentModal 
                isOpen={pairModalState.isOpen}
                onClose={() => setPairModalState(prev => ({ ...prev, isOpen: false }))}
                onSave={handlePairSave}
                initialEncargado={pairModalState.encargado}
                initialAyudante={pairModalState.ayudante}
                options={lists['publicadores'] || []}
                historyProvider={history}
                title={pairModalState.title}
                tableName="publicadores"
                onParticipantUpdated={programDataSource.refetch}
            />

            {/* Modal de Advertencia de Participantes Faltantes en el Planificador */}
            {showMissingAlertModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
                    <div className="ds-card w-full max-w-lg overflow-hidden shadow-2xl">
                        <div className="p-5 sm:p-6">
                            <div className="flex items-center gap-3 mb-3">
                                <span className="p-2 bg-amber-100 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 text-amber-600 dark:text-amber-400 rounded-full inline-flex shrink-0">
                                    <AlertTriangle className="w-5 h-5" />
                                </span>
                                <h3 className="text-base font-bold text-slate-900 dark:text-white m-0">Asignaciones sin rellenar en el mes</h3>
                            </div>

                            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed mb-3">
                                Las siguientes asignaciones para el mes seleccionado aún no tienen un participante asignado:
                            </p>

                            <div className="max-h-60 overflow-y-auto mb-4 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-lg p-3 text-xs text-slate-700 dark:text-slate-300 divide-y divide-slate-200 dark:divide-slate-700/70">
                                {unassignedList.map((item, index) => (
                                    <div key={index} className="py-2 first:pt-0 last:pb-0 flex flex-col gap-0.5">
                                        <span className="font-bold text-slate-900 dark:text-white">{item.label}</span>
                                        <span className="text-slate-600 dark:text-slate-400">{item.item}</span>
                                    </div>
                                ))}
                            </div>

                            <p className="text-xs text-slate-500 dark:text-slate-400 font-medium mb-4">
                                ¿Deseas guardar los cambios de todos modos o prefieres completarlos ahora?
                            </p>

                            <div className="flex gap-2 justify-end flex-wrap">
                                <button
                                    onClick={() => setShowMissingAlertModal(false)}
                                    className="ds-btn-secondary"
                                >
                                    Completar ahora
                                </button>
                                <button
                                    onClick={() => {
                                        setShowMissingAlertModal(false);
                                        handleSaveChanges();
                                    }}
                                    className="px-4 py-2 text-xs font-bold text-white bg-amber-600 hover:bg-amber-700 rounded-lg shadow-sm transition-colors cursor-pointer"
                                >
                                    Guardar de todos modos
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default Planificador;
