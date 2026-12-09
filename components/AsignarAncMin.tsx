
import React from 'react';
import { Calendar, Lock, Unlock, Save, Loader2 } from 'lucide-react';
import CustomSelect from './CustomSelect';
import { getFridayFromWeekId } from '../lib/utils';
import { useProgramData } from '../lib/useProgramData';
import { useProgramEditor } from '../lib/useProgramEditor';
import { useCongregation } from '../lib/CongregationContext';

interface AsignarAncMinProps {
    isReadOnly?: boolean;
}

const AsignarAncMin: React.FC<AsignarAncMinProps> = ({ isReadOnly = false }) => {
    const { currentCongregation } = useCongregation();
    const programDataSource = useProgramData();
    const {
        loading,
        error,
        programs,
        lists,
        history: assignmentHistory
    } = programDataSource;
    
    const {
        selectedMonth,
        handleMonthChange,
        availableMonths,
        changes,
        handleAssignmentChange,
        handleSaveChanges,
        saveStatus,
        getProgramValue,
    } = useProgramEditor(programDataSource);

    const settings = currentCongregation?.settings?.enabled_rooms_per_month?.[selectedMonth] || currentCongregation?.settings?.enabled_rooms || { main: true, aux2: true, aux3: true };

    const programsForMonth = programs.filter(p => p.week_id.startsWith(selectedMonth));
    
    const assignmentMeta: { [key: string]: { list: keyof typeof lists, label: string } } = {
        'presidentes.principal': { list: 'presidentes', label: 'Presidente' },
        'presidentes.aux2': { list: 'consejeros', label: 'Consejero Sala 2' },
        'presidentes.aux3': { list: 'consejeros', label: 'Consejero Sala 3' },
        'tesoros.p1.main': { list: 'discursantes', label: 'Tesoros (10 min)' },
        'tesoros.p2.main': { list: 'discursantes', label: 'Perlas Escondidas' },
        'discursoVidaCr': { list: 'discursantes', label: 'Discurso Vida Cr.' },
        'necesidadesCong': { list: 'discursantes', label: 'Necesidades' },
        'libroCongregacion': { list: 'discursantes', label: 'Estudio del Libro' },
    };

    const [isEditMode, setIsEditMode] = React.useState(false);
    const effectiveIsReadOnly = isReadOnly || !isEditMode;

    React.useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if ((e.ctrlKey || e.metaKey) && (e.key === 'g' || e.key === 's')) {
                e.preventDefault();
                if (!effectiveIsReadOnly && Object.keys(changes).length > 0 && saveStatus?.type !== 'loading') {
                    handleSaveChanges();
                }
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [effectiveIsReadOnly, changes, saveStatus]);

    const renderAssignment = (weekId: string, path: string | null, listKey: string) => {
        if (!path) return <span className="not-applicable text-xs text-slate-400 dark:text-slate-500 italic">No aplica esta semana</span>;
        const value = getProgramValue(weekId, path) || '';
        if (effectiveIsReadOnly) {
            return <div className="font-semibold py-2 text-slate-800 dark:text-slate-100 text-xs sm:text-sm">{value || '-'}</div>;
        }
        return (
            <CustomSelect 
                options={lists[listKey] || []} 
                value={value} 
                onChange={val => handleAssignmentChange(weekId, path, val)} 
                historyProvider={assignmentHistory} 
            />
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
        <div className="w-full max-w-7xl mx-auto px-3 sm:px-6 py-4 sm:py-6 asignar-anc-min-page">
            <div className="ds-card p-4 mb-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white tracking-tight m-0">
                        Asignaciones: Ancianos y S. Ministeriales
                    </h1>
                    <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5 mb-0">
                        Programa mensual para presidentes, consejeros, discursantes y conductores.
                    </p>
                </div>

                <div className="controls-container flex flex-wrap items-center gap-2 w-full sm:w-auto">
                    <div className="month-selector-wrapper flex items-center gap-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-1.5 flex-1 sm:flex-initial">
                        <Calendar className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                        <select 
                            id="month-selector" 
                            value={selectedMonth} 
                            onChange={handleMonthChange}
                            className="bg-transparent text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-100 outline-none cursor-pointer flex-1 capitalize"
                        >
                            {availableMonths.map((key, idx) => {
                                const [year, month] = key.split('-');
                                const date = new Date(Number(year), Number(month) - 1);
                                return <option key={`anc-month-${key}-${idx}`} value={key} className="text-slate-800 dark:text-slate-200 bg-white dark:bg-slate-800">{date.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' })}</option>
                            })}
                        </select>
                    </div>

                    {isReadOnly ? (
                        <span className="text-xs font-bold bg-rose-600 text-white px-2.5 py-1.5 rounded-lg">Solo Lectura</span>
                    ) : (
                        <button
                            onClick={() => setIsEditMode(!isEditMode)}
                            className={`text-xs font-bold px-3 py-2 rounded-lg border flex items-center gap-1.5 transition-all cursor-pointer ${
                                isEditMode 
                                    ? 'bg-emerald-600 hover:bg-emerald-700 border-emerald-700 text-white shadow-sm' 
                                    : 'ds-btn-secondary'
                            }`}
                        >
                            {isEditMode ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                            <span>{isEditMode ? 'Edición Activa' : 'Modo Edición'}</span>
                        </button>
                    )}

                    {!effectiveIsReadOnly && (
                        <button 
                            onClick={handleSaveChanges} 
                            disabled={Object.keys(changes).length === 0 || saveStatus?.type === 'loading'}
                            className="ds-btn-primary"
                        >
                            {saveStatus?.type === 'loading' ? (
                                <><Loader2 className="w-3.5 h-3.5 animate-spin" /><span>Guardando...</span></>
                            ) : (
                                <><Save className="w-3.5 h-3.5" /><span>Guardar Cambios</span></>
                            )}
                        </button>
                    )}
                </div>
            </div>

            {saveStatus && saveStatus.type !== 'loading' && (
                <div className={`mb-4 p-3 rounded-xl text-xs sm:text-sm font-semibold border ${
                    saveStatus.type === 'error'
                        ? 'bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 border-red-200 dark:border-red-800'
                        : 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                }`}>
                    {saveStatus.message}
                </div>
            )}
            
            <div className="assignments-content">
                {/* --- MOBILE VIEW: RESPONSIVE CARDS PER WEEK --- */}
                <div className="block lg:hidden space-y-4">
                    {programsForMonth.map((prog, idx) => {
                        const vidaCristiana = getProgramValue(prog.week_id, 'vidaCristiana') || [];
                        const discursoPart = vidaCristiana.find((p: any) => p.hasOwnProperty('discursante') && !p.titulo?.toLowerCase().includes('necesidades'));
                        const discursoPath = discursoPart ? `vidaCristiana.${vidaCristiana.indexOf(discursoPart)}.discursante` : null;

                        const necesidadesPart = vidaCristiana.find((p: any) => p.titulo?.toLowerCase().includes('necesidades'));
                        const necesidadesPath = necesidadesPart ? `vidaCristiana.${vidaCristiana.indexOf(necesidadesPart)}.discursante` : null;

                        const libroPart = vidaCristiana.find((p: any) => p.hasOwnProperty('conductor'));
                        const libroPath = libroPart ? `vidaCristiana.${vidaCristiana.indexOf(libroPart)}.conductor` : null;

                        return (
                            <div key={`mob-anc-${prog.week_id}-${idx}`} className="ds-card p-4 space-y-3">
                                <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-2.5">
                                    <div className="flex items-center gap-2">
                                        <Calendar className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                                        <h3 className="font-bold text-sm text-slate-800 dark:text-white m-0">
                                            {getFridayFromWeekId(prog.week_id, 'long')}
                                        </h3>
                                    </div>
                                    {!effectiveIsReadOnly && (
                                        <button
                                            onClick={handleSaveChanges}
                                            disabled={Object.keys(changes).length === 0 || saveStatus?.type === 'loading'}
                                            className={`text-[11px] font-bold px-2.5 py-1 rounded-lg flex items-center gap-1 transition cursor-pointer ${
                                                Object.keys(changes).length === 0
                                                    ? 'bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500 cursor-default'
                                                    : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm'
                                            }`}
                                        >
                                            <Save className="w-3 h-3" />
                                            <span>Guardar</span>
                                        </button>
                                    )}
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                                    <div className="bg-slate-50 dark:bg-slate-800/50 p-2.5 rounded-xl border border-slate-100 dark:border-slate-800">
                                        <span className="font-bold text-indigo-600 dark:text-indigo-400 block mb-1">Presidente:</span>
                                        {renderAssignment(prog.week_id, 'presidentes.principal', 'presidentes')}
                                    </div>

                                    {settings.aux2 && (
                                        <div className="bg-slate-50 dark:bg-slate-800/50 p-2.5 rounded-xl border border-slate-100 dark:border-slate-800">
                                            <span className="font-bold text-indigo-600 dark:text-indigo-400 block mb-1">Consejero Sala 2:</span>
                                            {renderAssignment(prog.week_id, 'presidentes.aux2', 'consejeros')}
                                        </div>
                                    )}

                                    {settings.aux3 && (
                                        <div className="bg-slate-50 dark:bg-slate-800/50 p-2.5 rounded-xl border border-slate-100 dark:border-slate-800">
                                            <span className="font-bold text-indigo-600 dark:text-indigo-400 block mb-1">Consejero Sala 3:</span>
                                            {renderAssignment(prog.week_id, 'presidentes.aux3', 'consejeros')}
                                        </div>
                                    )}

                                    <div className="bg-slate-50 dark:bg-slate-800/50 p-2.5 rounded-xl border border-slate-100 dark:border-slate-800">
                                        <span className="font-bold text-slate-700 dark:text-slate-300 block mb-1">Tesoros (Punto 1):</span>
                                        {renderAssignment(prog.week_id, 'tesoros.p1.main', 'discursantes')}
                                    </div>

                                    <div className="bg-slate-50 dark:bg-slate-800/50 p-2.5 rounded-xl border border-slate-100 dark:border-slate-800">
                                        <span className="font-bold text-slate-700 dark:text-slate-300 block mb-1">Perlas Escondidas:</span>
                                        {renderAssignment(prog.week_id, 'tesoros.p2.main', 'discursantes')}
                                    </div>

                                    <div className="bg-slate-50 dark:bg-slate-800/50 p-2.5 rounded-xl border border-slate-100 dark:border-slate-800">
                                        <span className="font-bold text-slate-700 dark:text-slate-300 block mb-1">Discurso Vida Cr.:</span>
                                        {renderAssignment(prog.week_id, discursoPath, 'discursantes')}
                                    </div>

                                    <div className="bg-slate-50 dark:bg-slate-800/50 p-2.5 rounded-xl border border-slate-100 dark:border-slate-800">
                                        <span className="font-bold text-slate-700 dark:text-slate-300 block mb-1">Necesidades Cong.:</span>
                                        {renderAssignment(prog.week_id, necesidadesPath, 'discursantes')}
                                    </div>

                                    <div className="bg-slate-50 dark:bg-slate-800/50 p-2.5 rounded-xl border border-slate-100 dark:border-slate-800">
                                        <span className="font-bold text-slate-700 dark:text-slate-300 block mb-1">Estudio del Libro:</span>
                                        {renderAssignment(prog.week_id, libroPath, 'discursantes')}
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>

                {/* --- DESKTOP VIEW: FULL TABLE --- */}
                <div className="hidden lg:block assignment-main-view">
                     <div className="assignment-table-container overflow-x-auto ds-card">
                        <table className="assignment-table w-full">
                            <thead>
                                <tr>
                                    <th>Fecha (Viernes)</th>
                                    <th>Presidente</th>
                                    {settings.aux2 && <th>Sala Auxiliar 2</th>}
                                    {settings.aux3 && <th>Sala Auxiliar 3</th>}
                                    <th>Tesoros-Punto 1</th>
                                    <th>Perlas Escondidas</th>
                                    <th>Discurso Vida Cr.</th>
                                    <th>Necesidades de Cong.</th>
                                    <th>Libro de Congregación</th>
                                </tr>
                            </thead>
                            <tbody>
                                {programsForMonth.map((prog, idx) => {
                                    const vidaCristiana = getProgramValue(prog.week_id, 'vidaCristiana') || [];
                        
                                    const discursoPart = vidaCristiana.find((p: any) => p.hasOwnProperty('discursante') && !p.titulo?.toLowerCase().includes('necesidades'));
                                    const discursoPath = discursoPart ? `vidaCristiana.${vidaCristiana.indexOf(discursoPart)}.discursante` : null;

                                    const necesidadesPart = vidaCristiana.find((p: any) => p.titulo?.toLowerCase().includes('necesidades'));
                                    const necesidadesPath = necesidadesPart ? `vidaCristiana.${vidaCristiana.indexOf(necesidadesPart)}.discursante` : null;

                                    const libroPart = vidaCristiana.find((p: any) => p.hasOwnProperty('conductor'));
                                    const libroPath = libroPart ? `vidaCristiana.${vidaCristiana.indexOf(libroPart)}.conductor` : null;

                                    return (
                                        <tr key={`${prog.week_id}-${idx}`}>
                                            <td>
                                                <div className="flex items-center justify-between gap-2">
                                                    <span className="font-bold font-mono tabular-nums text-slate-800 dark:text-slate-100">{getFridayFromWeekId(prog.week_id, 'short')}</span>
                                                    {!effectiveIsReadOnly && (
                                                        <button
                                                            onClick={handleSaveChanges}
                                                            disabled={Object.keys(changes).length === 0 || saveStatus?.type === 'loading'}
                                                            className={`px-2 py-1 rounded-md text-xs font-bold flex items-center gap-1 transition-all ${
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
                                            <td>{renderAssignment(prog.week_id, 'presidentes.principal', 'presidentes')}</td>
                                            {settings.aux2 && <td>{renderAssignment(prog.week_id, 'presidentes.aux2', 'consejeros')}</td>}
                                            {settings.aux3 && <td>{renderAssignment(prog.week_id, 'presidentes.aux3', 'consejeros')}</td>}
                                            <td>{renderAssignment(prog.week_id, 'tesoros.p1.main', 'discursantes')}</td>
                                            <td>{renderAssignment(prog.week_id, 'tesoros.p2.main', 'discursantes')}</td>
                                            <td>{renderAssignment(prog.week_id, discursoPath, 'discursantes')}</td>
                                            <td>{renderAssignment(prog.week_id, necesidadesPath, 'discursantes')}</td>
                                            <td>{renderAssignment(prog.week_id, libroPath, 'discursantes')}</td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default AsignarAncMin;
