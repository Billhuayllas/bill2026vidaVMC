
import React, { useState, useMemo, useEffect } from 'react';
import { Calendar, Lock, Unlock, Save, Eye, CheckCircle2, AlertTriangle, Info, ChevronDown, X, Printer, Loader2 } from 'lucide-react';
import { useProgramaLogic } from './programa/useProgramaLogic';
import DesktopProgramView from './programa/DesktopProgramView';
import MobileProgramView from './programa/MobileProgramView';
import { handleOpenPrintPreview } from './programa/printUtils';
import { useCongregation } from '../lib/CongregationContext';

interface ProgramaProps {
    isReadOnly?: boolean;
    isActive?: boolean;
}

// Helper to check for unassigned participants
const getUnassignedList = (data: any, enabledRooms: any) => {
    const unassigned: string[] = [];
    if (!data) return unassigned;

    const rooms = [];
    if (enabledRooms?.aux3) rooms.push({ id: 'aux3', name: 'Sala 3' });
    if (enabledRooms?.aux2) rooms.push({ id: 'aux2', name: 'Sala 2' });
    if (enabledRooms?.main) rooms.push({ id: 'main', name: 'Sala Principal' });

    // 1. Presidentes
    rooms.forEach(r => {
        const val = r.id === 'main' ? data.presidentes?.principal : data.presidentes?.[r.id];
        if (!val || val.trim() === '' || val.trim() === '-- Asignar --') {
            unassigned.push(`Presidente (${r.name})`);
        }
    });

    // 2. Oración inicio (Main only)
    if (enabledRooms?.main) {
        const val = data.oracion?.inicio;
        if (!val || val.trim() === '' || val.trim() === '-- Asignar --') {
            unassigned.push('Oración de Inicio');
        }
    }

    // 3. Tesoros
    if (enabledRooms?.main) {
        // p1
        const p1 = data.tesoros?.p1?.main;
        if (!p1 || p1.trim() === '' || p1.trim() === '-- Asignar --') {
            const title = data.tesoros?.p1?.title || 'Tesoros Parte 1';
            unassigned.push(title);
        }
        // p2
        const p2 = data.tesoros?.p2?.main;
        if (!p2 || p2.trim() === '' || p2.trim() === '-- Asignar --') {
            const title = data.tesoros?.p2?.title || 'Tesoros Parte 2';
            unassigned.push(title);
        }
    }
    // p3 (Lectura de la Biblia) - each enabled room
    rooms.forEach(r => {
        const val = data.tesoros?.p3?.[r.id];
        if (!val || val.trim() === '' || val.trim() === '-- Asignar --') {
            unassigned.push(`Lectura de la Biblia (${r.name})`);
        }
    });

    // 4. Seamos Mejores Maestros (maestros)
    if (data.maestros && Array.isArray(data.maestros)) {
        data.maestros.forEach((part: any, i: number) => {
            const isDiscurso = part.title?.toLowerCase().includes('discurso');
            rooms.forEach(r => {
                const val = part[r.id];
                if (isDiscurso) {
                    if (!val || val.trim() === '' || val.trim() === '-- Asignar --') {
                        unassigned.push(`${part.title || `Maestros Parte ${i + 1}`} (${r.name})`);
                    }
                } else {
                    const [enc, ayu] = (val || '').split('/').map((s: string) => s.trim());
                    const isEncEmpty = !enc || enc === '' || enc === '-- Asignar --';
                    const isAyuEmpty = !ayu || ayu === '' || ayu === '-- Asignar --';
                    if (isEncEmpty) {
                        unassigned.push(`${part.title || `Maestros Parte ${i + 1}`} - Buscar Encargado (${r.name})`);
                    }
                    if (isAyuEmpty) {
                        unassigned.push(`${part.title || `Maestros Parte ${i + 1}`} - Buscar Ayudante (${r.name})`);
                    }
                }
            });
        });
    }

    // 5. Nuestra Vida Cristiana (vidaCristiana)
    if (data.vidaCristiana && Array.isArray(data.vidaCristiana)) {
        data.vidaCristiana.forEach((part: any, i: number) => {
            if (part.hasOwnProperty('discursante')) {
                const val = part.discursante;
                if (!val || val.trim() === '' || val.trim() === '-- Asignar --') {
                    unassigned.push(`${part.titulo || `Vida Cristiana ${i + 1}`} (Discursante)`);
                }
            }
            if (part.hasOwnProperty('conductor')) {
                const val = part.conductor;
                if (!val || val.trim() === '' || val.trim() === '-- Asignar --') {
                    unassigned.push(`${part.titulo || `Vida Cristiana ${i + 1}`} (Conductor)`);
                }
            }
            if (part.hasOwnProperty('lector')) {
                const val = part.lector;
                if (!val || val.trim() === '' || val.trim() === '-- Asignar --') {
                    unassigned.push(`${part.titulo || `Vida Cristiana ${i + 1}`} (Lector)`);
                }
            }
        });
    }

    // 6. Oración Final (Main only)
    if (enabledRooms?.main) {
        const val = data.oracion?.final;
        if (!val || val.trim() === '' || val.trim() === '-- Asignar --') {
            unassigned.push('Oración Final');
        }
    }

    return unassigned;
};

const Programa: React.FC<ProgramaProps> = ({ isReadOnly = false, isActive = false }) => {
    const { currentCongregation } = useCongregation();
    const {
        programs,
        lists,
        history,
        loading,
        error,
        selectedWeek,
        setSelectedWeek,
        programData,
        handleDataChange,
        handleSave,
        saveStatus,
        printStartWeek,
        setPrintStartWeek,
        printEndWeek,
        setPrintEndWeek,
        duplicatedParticipants
    } = useProgramaLogic(isReadOnly, isActive);

    const monthKey = selectedWeek ? selectedWeek.substring(0, 7) : '';
    const settings = currentCongregation?.settings?.enabled_rooms_per_month?.[monthKey] || currentCongregation?.settings?.enabled_rooms || { main: true, aux2: true, aux3: true };

    const [showPrintModal, setShowPrintModal] = useState(false);
    const [showMissingAlertModal, setShowMissingAlertModal] = useState(false);
    const [unassignedList, setUnassignedList] = useState<string[]>([]);
    const [isEditMode, setIsEditMode] = useState(false);

    const effectiveIsReadOnly = isReadOnly || !isEditMode;

    const currentWeekUnassigned = useMemo(() => {
        return getUnassignedList(programData, settings);
    }, [programData, settings]);

    const onSaveClick = () => {
        const unassigned = getUnassignedList(programData, settings);
        if (unassigned.length > 0 || duplicatedParticipants.length > 0) {
            setUnassignedList(unassigned);
            setShowMissingAlertModal(true);
        } else {
            handleSave();
        }
    };

    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if ((e.ctrlKey || e.metaKey) && (e.key === 'g' || e.key === 's')) {
                e.preventDefault();
                if (!effectiveIsReadOnly) {
                    onSaveClick();
                }
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [effectiveIsReadOnly, programData, settings, duplicatedParticipants]);

    if (loading) {
        return (
            <div className="p-12 flex flex-col items-center justify-center gap-2 text-slate-500 dark:text-slate-400">
                <Loader2 className="w-6 h-6 animate-spin text-blue-600 dark:text-blue-400" />
                <span className="text-xs font-semibold">Cargando programa...</span>
            </div>
        );
    }
    if (error) {
        return (
            <div className="max-w-lg mx-auto my-8 ds-card p-6 text-center border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/30 text-red-700 dark:text-red-300 text-sm font-semibold">
                Error al cargar: {error}
            </div>
        );
    }

    const handlePrintClick = () => {
        // Ensure defaults are set when opening modal
        if (!printStartWeek) setPrintStartWeek(selectedWeek);
        if (!printEndWeek) setPrintEndWeek(selectedWeek);
        setShowPrintModal(true);
    };

    const confirmPrint = () => {
        handleOpenPrintPreview(programs, printStartWeek, printEndWeek, selectedWeek, programData, settings);
        setShowPrintModal(false);
    };

    const formatWeekLabel = (title: string, w: string) => {
        if (!title) return w;
        let label = title.split('|')[0].trim().toLowerCase();
        label = label.charAt(0).toUpperCase() + label.slice(1);
        const months = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
        months.forEach(m => {
            label = label.replace(new RegExp(m, 'g'), m.charAt(0).toUpperCase() + m.slice(1));
        });
        return label;
    };

    const getFilteredAndGroupedPrograms = () => {
        const now = new Date();
        const currentMonthString = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
        
        const filteredPrograms = programs
            .filter(p => p.week_id >= currentMonthString)
            .sort((a, b) => a.week_id.localeCompare(b.week_id));

        return filteredPrograms;
    };

    const renderGroupedWeekOptions = (progs: any[]) => {
        const renderedGroups: React.ReactNode[] = [];
        let currentMonth = '';
        let currentOptions: React.ReactNode[] = [];

        progs.forEach((p, idx) => {
            const date = new Date(p.week_id + 'T12:00:00');
            const monthStr = date.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' });
            const monthCapitalized = monthStr.charAt(0).toUpperCase() + monthStr.slice(1);
            
            if (monthCapitalized !== currentMonth) {
                if (currentMonth !== '') {
                    renderedGroups.push(
                        <optgroup key={currentMonth} label={currentMonth}>
                            {currentOptions}
                        </optgroup>
                    );
                }
                currentMonth = monthCapitalized;
                currentOptions = [];
            }
            
            currentOptions.push(
                <option key={`prog-sel-${p.week_id}-${idx}`} value={p.week_id}>
                    {formatWeekLabel(p.data?.titulo, p.week_id)}
                </option>
            );
        });

        if (currentMonth !== '') {
            renderedGroups.push(
                <optgroup key={`last-${currentMonth}`} label={currentMonth}>
                    {currentOptions}
                </optgroup>
            );
        }

        return renderedGroups;
    };

    const filteredAndSortedPrograms = getFilteredAndGroupedPrograms();

    return (
        <div className="container mx-auto px-2 sm:px-4 py-2 sm:py-3 max-w-4xl programa-page relative">
            {/* Top Toolbar */}
            <div className="ds-card p-2.5 sm:p-3 mb-2">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0 border border-blue-100 dark:border-blue-900/50">
                            <Calendar className="w-4 h-4" />
                        </div>
                        <div>
                            <h1 className="text-sm sm:text-base font-extrabold text-slate-800 dark:text-slate-100 tracking-tight leading-none">
                                Programa Semanal
                            </h1>
                            <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                                Vida y Ministerio Cristianos
                            </span>
                        </div>
                    </div>

                    <div className="flex items-center gap-1.5 flex-wrap sm:flex-nowrap">
                        <div className="relative flex-1 sm:w-64">
                            <select
                                id="week-selector"
                                value={selectedWeek}
                                onChange={e => setSelectedWeek(e.target.value)}
                                className="ds-select pr-8 text-xs font-semibold py-1.5 truncate cursor-pointer"
                            >
                                {renderGroupedWeekOptions(filteredAndSortedPrograms)}
                            </select>
                            <ChevronDown className="w-3.5 h-3.5 text-slate-400 pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2" />
                        </div>

                        <button
                            onClick={handlePrintClick}
                            className="hidden sm:inline-flex ds-btn-secondary py-1.5 px-2.5 text-xs gap-1.5 shrink-0"
                            title="Vista previa e impresión"
                        >
                            <Eye className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                            <span>Vista Previa</span>
                        </button>

                        {!isReadOnly ? (
                            <button
                                onClick={() => setIsEditMode(!isEditMode)}
                                className={`text-xs font-bold px-2.5 py-1.5 rounded-lg transition-all flex items-center gap-1.5 shrink-0 cursor-pointer ${
                                    isEditMode
                                        ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm'
                                        : 'ds-btn-secondary py-1.5 px-2.5'
                                }`}
                            >
                                {isEditMode ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                                <span>{isEditMode ? 'Edición Activa' : 'Modo Edición'}</span>
                            </button>
                        ) : (
                            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700">
                                Modo Lectura
                            </span>
                        )}

                        {isEditMode && (
                            <button
                                onClick={onSaveClick}
                                disabled={saveStatus?.type === 'loading'}
                                className="ds-btn-primary py-1.5 px-3 text-xs gap-1.5 shrink-0"
                            >
                                <Save className="w-3.5 h-3.5" />
                                <span>Guardar</span>
                            </button>
                        )}
                    </div>
                </div>
            </div>

            {/* Compact Warning/Status Badges */}
            {!effectiveIsReadOnly && programData && (
                <div className="flex flex-col gap-1.5 mb-2">
                    {duplicatedParticipants.length > 0 && (
                        <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-800 text-amber-800 dark:text-amber-300 px-3 py-1.5 rounded-lg text-xs flex items-center gap-2 shadow-sm">
                            <AlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                            <div className="leading-tight">
                                <span className="font-bold">Duplicados: </span>
                                <span>{duplicatedParticipants.join(', ')}</span>
                            </div>
                        </div>
                    )}

                    {currentWeekUnassigned.length > 0 ? (
                        <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-800 text-amber-800 dark:text-amber-300 px-3 py-1.5 rounded-lg text-xs flex items-center gap-2 shadow-sm">
                            <Info className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                            <div className="leading-tight truncate">
                                <span className="font-bold">Faltan ({currentWeekUnassigned.length}): </span>
                                <span>{currentWeekUnassigned.join(', ')}</span>
                            </div>
                        </div>
                    ) : (
                        duplicatedParticipants.length === 0 && (
                            <div className="bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 px-3 py-1.5 rounded-lg text-xs flex items-center gap-2 shadow-sm">
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                                <span className="font-semibold">Todo completo y sin duplicados.</span>
                            </div>
                        )
                    )}
                </div>
            )}

            {saveStatus && (
                <div className={`text-center font-semibold p-2.5 mb-2 rounded-lg text-xs border ${saveStatus.type === 'error' ? 'bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 border-red-200 dark:border-red-800' : saveStatus.type === 'success' ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800' : 'bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800'}`}>
                    {saveStatus.message}
                </div>
            )}
            
            <div className="programa-desktop-view">
                <DesktopProgramView 
                    programData={programData} 
                    handleDataChange={handleDataChange} 
                    lists={lists} 
                    history={history} 
                    selectedWeek={selectedWeek} 
                    isReadOnly={effectiveIsReadOnly} 
                />
            </div>

            <MobileProgramView 
                programData={programData} 
                handleDataChange={handleDataChange} 
                lists={lists} 
                history={history} 
                selectedWeek={selectedWeek} 
                isReadOnly={effectiveIsReadOnly} 
            />
            
             <div className="program-controls-footer">
                 <div className="footer-actions">
                    <button onClick={handlePrintClick} className="button-print cursor-pointer">
                        <Eye className="w-4 h-4" />
                        <span>Vista Previa</span>
                    </button>
                    
                    {!isReadOnly && (
                        <button 
                            onClick={() => setIsEditMode(!isEditMode)} 
                            className={`cursor-pointer border transition-colors ${
                                isEditMode
                                    ? 'bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-700'
                                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-700'
                            }`}
                        >
                            {isEditMode ? <Unlock className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
                            <span>{isEditMode ? 'Editando' : 'Editar'}</span>
                        </button>
                    )}

                    {isEditMode && (
                        <button onClick={onSaveClick} className="button-save cursor-pointer" disabled={saveStatus?.type === 'loading'}>
                            <Save className="w-4 h-4" />
                            <span>Guardar</span>
                        </button>
                    )}
                </div>
            </div>
            
            <div className="program-footer-spacer mobile-only"></div>
            
            {/* Modal de Opciones de Impresión */}
            {showPrintModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
                    <div className="ds-card w-full max-w-md overflow-hidden shadow-2xl">
                        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/70 dark:bg-slate-800/50">
                            <h3 className="text-sm font-bold text-slate-900 dark:text-white m-0">Opciones de Vista Previa</h3>
                            <button
                                onClick={() => setShowPrintModal(false)}
                                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-700 cursor-pointer"
                                aria-label="Cerrar"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                    <label className="ds-label">Desde</label>
                                    <select
                                        value={printStartWeek}
                                        onChange={e => {
                                            const newStart = e.target.value;
                                            setPrintStartWeek(newStart);
                                            if (printEndWeek < newStart) setPrintEndWeek(newStart);
                                        }}
                                        className="ds-select"
                                    >
                                        {programs.map((p, idx) => <option key={`print-opt-start-${p.week_id}-${idx}`} value={p.week_id}>{p.data?.titulo || p.week_id}</option>)}
                                    </select>
                                </div>
                                <div>
                                    <label className="ds-label">Hasta</label>
                                    <select
                                        value={printEndWeek}
                                        onChange={e => setPrintEndWeek(e.target.value)}
                                        className="ds-select"
                                    >
                                        {programs.filter(p => p.week_id >= printStartWeek).map((p, idx) => <option key={`print-opt-end-${p.week_id}-${idx}`} value={p.week_id}>{p.data?.titulo || p.week_id}</option>)}
                                    </select>
                                </div>
                            </div>

                            {!effectiveIsReadOnly && (
                                <div className="border-t border-slate-200 dark:border-slate-800 pt-4 space-y-3">
                                    <div className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                                        Configuración de Visualización
                                    </div>

                                    <div className="bg-blue-50 dark:bg-blue-950/40 p-3 rounded-lg border border-blue-200 dark:border-blue-800/70 text-xs text-blue-900 dark:text-blue-200 flex items-start gap-2">
                                        <Info className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
                                        <div>
                                            <span>Editando opciones para la semana:</span>
                                            <strong className="block text-sm mt-0.5">{programData?.titulo || selectedWeek}</strong>
                                        </div>
                                    </div>

                                    <div>
                                        <label className="ds-label">Marca de agua</label>
                                        <input
                                            type="text"
                                            value={programData?.watermark ?? 'PRELIMINAR'}
                                            onChange={e => handleDataChange(selectedWeek, 'watermark', e.target.value)}
                                            className="ds-input"
                                        />
                                    </div>

                                    <label className="flex items-center gap-2.5 p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 cursor-pointer select-none">
                                        <input
                                            type="checkbox"
                                            checked={programData?.isBlurred ?? false}
                                            onChange={e => handleDataChange(selectedWeek, 'isBlurred', e.target.checked)}
                                            className="w-4 h-4 rounded accent-blue-600 cursor-pointer"
                                        />
                                        <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                                            Difuminar contenido (Privacidad)
                                        </span>
                                    </label>

                                    <button
                                        onClick={onSaveClick}
                                        className="w-full ds-btn-primary justify-center py-2"
                                        disabled={saveStatus?.type === 'loading'}
                                    >
                                        {saveStatus?.type === 'loading' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                                        <span>Guardar Configuración</span>
                                    </button>
                                    {saveStatus && (
                                        <div className={`text-xs text-center font-semibold ${saveStatus.type === 'success' ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}>
                                            {saveStatus.message}
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>

                        <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 flex justify-end gap-2">
                            <button onClick={() => setShowPrintModal(false)} className="ds-btn-secondary">Cancelar</button>
                            <button onClick={confirmPrint} className="ds-btn-primary">
                                <Printer className="w-4 h-4" />
                                <span>Generar</span>
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Modal de Advertencia de Participantes Faltantes */}
            {showMissingAlertModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
                    <div className="ds-card w-full max-w-md overflow-hidden shadow-2xl">
                        <div className="p-5 sm:p-6">
                            <div className="flex items-center gap-3 mb-3">
                                <span className="p-2 bg-amber-100 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 text-amber-600 dark:text-amber-400 rounded-full inline-flex shrink-0">
                                    <AlertTriangle className="w-5 h-5" />
                                </span>
                                <h3 className="text-base font-bold text-slate-900 dark:text-white m-0">Hay observaciones</h3>
                            </div>

                            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed mb-3">
                                Por favor revisa lo siguiente para la semana <strong className="text-slate-900 dark:text-white">{formatWeekLabel(programData?.titulo, selectedWeek)}</strong> antes de guardar:
                            </p>

                            <div className="max-h-48 overflow-y-auto mb-4 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-lg p-3 text-xs text-slate-700 dark:text-slate-300">
                                {unassignedList.length > 0 && (
                                    <>
                                        <strong className="block mb-1.5 text-amber-700 dark:text-amber-400">Falta asignar:</strong>
                                        {unassignedList.map((item, index) => (
                                            <div key={index} className="py-1.5 border-b border-slate-200 dark:border-slate-700/70 last:border-b-0 flex items-start gap-2">
                                                <span className="text-slate-400">-</span>
                                                <span className="flex-1">{item}</span>
                                            </div>
                                        ))}
                                    </>
                                )}

                                {duplicatedParticipants.length > 0 && (
                                    <>
                                        <strong className={`block mb-1.5 text-red-600 dark:text-red-400 ${unassignedList.length > 0 ? 'mt-3' : ''}`}>Participantes asignados varias veces:</strong>
                                        {duplicatedParticipants.map((item, index) => (
                                            <div key={index} className="py-1.5 border-b border-slate-200 dark:border-slate-700/70 last:border-b-0 flex items-start gap-2">
                                                <span className="text-slate-400">-</span>
                                                <span className="flex-1">{item}</span>
                                            </div>
                                        ))}
                                    </>
                                )}
                            </div>

                            <p className="text-xs text-slate-500 dark:text-slate-400 font-medium mb-4">
                                ¿Deseas guardar el programa de todos modos o prefieres completarlo ahora?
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
                                        handleSave();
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

            {/* Spacer for mobile sticky footer */}
            <div className="program-footer-spacer"></div>
        </div>
    );
};

export default Programa;
