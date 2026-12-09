
import React, { useState, useEffect, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { getFridayFromWeekId, getStartOfWeek } from '../lib/utils';
import { Check, X, MapPin, Calendar, RefreshCw, CheckCircle2 } from 'lucide-react';

type AssignmentStatus = 'pending' | 'accepted' | 'rejected';

type Assignment = {
  id: string;
  weekId: string;
  date: string;
  role: string;
  room: string;
  subRole: string | null;
  jsonPath: string;
  statusPath: string;
  currentStatus: AssignmentStatus;
};

const getDeepValue = (obj: any, path: string) => {
    if (!path) return undefined;
    return path.split('.').reduce((o, key) => (o && o[key] !== undefined) ? o[key] : undefined, obj);
}

const setDeepValue = (obj: any, path: string, value: any) => {
    const keys = path.split('.');
    let current = obj;
    for (let i = 0; i < keys.length - 1; i++) {
        const key = keys[i];
        const nextKeyIsNumber = !isNaN(parseInt(keys[i+1], 10));
        if (!current[key]) {
            current[key] = nextKeyIsNumber ? [] : {};
        }
        current = current[key];
    }
    current[keys[keys.length - 1]] = value;
    return obj;
};


const AcceptAssignments: React.FC<{ participant: string }> = ({ participant }) => {
    const [assignments, setAssignments] = useState<Assignment[]>([]);
    const [loading, setLoading] = useState(true);
    const [statuses, setStatuses] = useState<Record<string, 'accepted' | 'rejected'>>({});
    const [saveStatus, setSaveStatus] = useState<{ message: string, type: 'success' | 'error' | 'loading' } | null>(null);

    const parseAssignments = useCallback((programs: any[]) => {
        const collectedAssignments: Assignment[] = [];
        const startOfThisWeek = getStartOfWeek(new Date());
        const futurePrograms = programs.filter(p => new Date(p.week_id) >= startOfThisWeek);

        futurePrograms.forEach(prog => {
            const { week_id, data } = prog;
            if (!data) return;

            const checkAndAdd = (role: string, assignmentStr: string | null | undefined, room: string, jsonPath: string) => {
                if (!assignmentStr || !assignmentStr.includes(participant)) return;
                
                const people = assignmentStr.split("/").map(p => p.trim());
                const personIndex = people.findIndex(p => p === participant);
                if (personIndex === -1) return;

                const subRole = people.length > 1 ? (personIndex === 0 ? "E" : "A") : null;
                const statusPath = jsonPath + '_status';
                const statusObj = getDeepValue(data, statusPath);
                const currentStatus = (statusObj && statusObj[participant]) ? statusObj[participant] : 'pending';
                const id = `${week_id}-${jsonPath}-${participant}`;
                
                collectedAssignments.push({
                    id,
                    weekId: week_id,
                    date: getFridayFromWeekId(week_id, 'long'),
                    role,
                    room,
                    subRole,
                    jsonPath,
                    statusPath,
                    currentStatus
                });
            };

            checkAndAdd("Presidente", data.presidentes?.principal, "Principal", "presidentes.principal");
            checkAndAdd("Consejero", data.presidentes?.aux2, "Sala 2", "presidentes.aux2");
            checkAndAdd("Consejero", data.presidentes?.aux3, "Sala 3", "presidentes.aux3");
            checkAndAdd("Oración Inicio", data.oracion?.inicio, "Principal", "oracion.inicio");
            checkAndAdd("Oración Final", data.oracion?.final, "Principal", "oracion.final");
            if (data.tesoros) {
                checkAndAdd(data.tesoros.p1?.title || "Discurso (Tesoros)", data.tesoros.p1?.main, "Principal", "tesoros.p1.main");
                checkAndAdd(data.tesoros.p2?.title || "Perlas Escondidas", data.tesoros.p2?.main, "Principal", "tesoros.p2.main");
                if (data.tesoros.p3) {
                    checkAndAdd("Lectura de la Biblia", data.tesoros.p3.main, "Principal", "tesoros.p3.main");
                    checkAndAdd("Lectura de la Biblia", data.tesoros.p3.aux2, "Sala 2", "tesoros.p3.aux2");
                    checkAndAdd("Lectura de la Biblia", data.tesoros.p3.aux3, "Sala 3", "tesoros.p3.aux3");
                }
            }
            (data.maestros || []).forEach((m: any, i: number) => {
                const role = m.title || (m.title.toLowerCase().includes("discurso") ? "Discurso (Maestros)" : "Demostración (Maestros)");
                checkAndAdd(role, m.main, "Principal", `maestros.${i}.main`);
                checkAndAdd(role, m.aux2, "Sala 2", `maestros.${i}.aux2`);
                checkAndAdd(role, m.aux3, "Sala 3", `maestros.${i}.aux3`);
            });
            (data.vidaCristiana || []).forEach((vc: any, i: number) => {
                if (vc.hasOwnProperty("conductor")) checkAndAdd("Libro de Congregación", vc.conductor, "Principal", `vidaCristiana.${i}.conductor`);
                if (vc.lector) checkAndAdd("Lector del Libro", vc.lector, "Principal", `vidaCristiana.${i}.lector`);
                if (vc.hasOwnProperty("discursante")) {
                    const role = vc.titulo || (vc.titulo?.toLowerCase().includes('necesidades') ? "Necesidades de Cong." : "Discurso Vida Cr.");
                    checkAndAdd(role, vc.discursante, "Principal", `vidaCristiana.${i}.discursante`);
                }
            });
        });
        
        collectedAssignments.sort((a,b) => a.weekId.localeCompare(b.weekId));
        setAssignments(collectedAssignments);
    }, [participant]);

    useEffect(() => {
        const fetchData = async () => {
            setLoading(true);
            const { data, error } = await supabase.from("programas").select("week_id, data").order("week_id");
            if (error || !data) {
                console.error("Error fetching assignments for participant", error);
            } else {
                parseAssignments(data);
            }
            setLoading(false);
        };
        fetchData();
    }, [parseAssignments]);

    const handleStatusChange = (assignmentId: string, newStatus: 'accepted' | 'rejected') => {
        setStatuses(prev => ({ ...prev, [assignmentId]: newStatus }));
    };

    const handleSaveChanges = async () => {
        setSaveStatus({ message: 'Guardando...', type: 'loading' });
        const updatesByWeek: Record<string, any> = {};

        for (const assignmentId of Object.keys(statuses)) {
            const assignment = assignments.find(a => a.id === assignmentId);
            if (!assignment) continue;
            
            const { weekId, statusPath } = assignment;
            if (!updatesByWeek[weekId]) {
                const { data: program, error } = await supabase.from('programas').select('data').eq('week_id', weekId).single();
                if (error || !program) {
                    setSaveStatus({ message: `Error al obtener datos para la semana ${weekId}.`, type: 'error' });
                    return;
                }
                updatesByWeek[weekId] = JSON.parse(JSON.stringify(program.data));
            }
            
            const newStatusValue = statuses[assignmentId];
            let statusObj = getDeepValue(updatesByWeek[weekId], statusPath) || {};
            statusObj[participant] = newStatusValue;
            setDeepValue(updatesByWeek[weekId], statusPath, statusObj);
        }
      
        const updatePromises = Object.keys(updatesByWeek).map(weekId => 
            supabase.from('programas').update({ data: updatesByWeek[weekId] }).eq('week_id', weekId)
        );

        try {
            const results = await Promise.all(updatePromises);
            const dbError = results.find(res => res.error);
            if (dbError) throw dbError.error;

            setSaveStatus({ message: '¡Respuestas guardadas con éxito!', type: 'success' });
            setStatuses({});
            // Refetch assignments to show updated status
            const { data, error } = await supabase.from("programas").select("week_id, data").order("week_id");
            if (!error && data) {
                 parseAssignments(data);
            }
        } catch(err: any) {
            setSaveStatus({ message: `Error al guardar: ${err.message}`, type: 'error' });
        }
    };
    
    return (
        <div className="max-w-5xl mx-auto px-4 py-6 sm:py-10 pb-28 space-y-6">
            <header className="text-center space-y-1.5">
                <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 m-0">
                    Confirmación de asignaciones
                </p>
                <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight m-0">
                    {participant}
                </h1>
            </header>
            
            {loading && (
                <div className="text-center py-12 text-slate-500 dark:text-slate-400 flex flex-col items-center gap-2">
                    <RefreshCw className="w-6 h-6 animate-spin text-blue-600" />
                    <span className="text-sm font-medium">Cargando asignaciones...</span>
                </div>
            )}

            {!loading && assignments.length === 0 && (
                <div className="ds-card p-10 text-center text-slate-500 dark:text-slate-400 text-sm font-medium">
                    No tienes asignaciones futuras pendientes.
                </div>
            )}
            
            {!loading && assignments.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {assignments.map(assign => {
                        const userResponse = statuses[assign.id];
                        const finalStatus = userResponse || assign.currentStatus;
                        
                        const statusLabel = finalStatus === 'accepted' ? 'Aceptada' : finalStatus === 'rejected' ? 'Rechazada' : 'Pendiente';
                        const statusColor = finalStatus === 'accepted'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : finalStatus === 'rejected'
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-slate-500 dark:text-slate-400';

                        return (
                            <div key={assign.id} className="ds-card flex flex-col justify-between overflow-hidden">
                                <div className="px-4 py-3 bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
                                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-200 capitalize tabular-nums">
                                        <Calendar className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                                        {assign.date}
                                    </span>
                                    <span className={`text-xs font-bold ${statusColor}`}>
                                        {statusLabel}
                                    </span>
                                </div>

                                <div className="p-4 flex-1 space-y-2.5">
                                    <h3 className="text-base font-bold text-slate-900 dark:text-white leading-snug m-0">
                                        {assign.role}
                                    </h3>
                                    <div className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 px-2.5 py-1.5 rounded-lg">
                                        <MapPin className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                                        <span>{assign.room}</span>
                                        {assign.subRole && (
                                            <>
                                                <span aria-hidden="true">·</span>
                                                <span>{assign.subRole === 'E' ? 'Encargado' : 'Ayudante'}</span>
                                            </>
                                        )}
                                    </div>
                                </div>

                                <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 flex gap-2">
                                    <button 
                                        type="button"
                                        onClick={() => handleStatusChange(assign.id, 'accepted')} 
                                        className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                                            userResponse === 'accepted'
                                                ? 'bg-emerald-600 text-white shadow-sm'
                                                : 'bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 dark:hover:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60'
                                        }`}
                                    >
                                        <Check className="w-3.5 h-3.5" />
                                        <span>Aceptar</span>
                                    </button>
                                    <button 
                                        type="button"
                                        onClick={() => handleStatusChange(assign.id, 'rejected')}
                                        className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                                            userResponse === 'rejected'
                                                ? 'bg-rose-600 text-white shadow-sm'
                                                : 'bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-950/70 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800/60'
                                        }`}
                                    >
                                        <X className="w-3.5 h-3.5" />
                                        <span>Rechazar</span>
                                    </button>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
            
            {Object.keys(statuses).length > 0 && (
                <footer className="fixed bottom-0 left-0 right-0 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 px-4 py-3 z-40 shadow-lg">
                    <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-end gap-3">
                        {saveStatus && (
                            <div className={`text-xs sm:text-sm font-semibold flex items-center gap-1.5 ${
                                saveStatus.type === 'success' ? 'text-emerald-600 dark:text-emerald-400' : saveStatus.type === 'error' ? 'text-rose-600 dark:text-rose-400' : 'text-slate-600 dark:text-slate-300'
                            }`}>
                                {saveStatus.type === 'success' && <CheckCircle2 className="w-4 h-4" />}
                                <span>{saveStatus.message}</span>
                            </div>
                        )}
                        <button
                            type="button"
                            onClick={handleSaveChanges}
                            className="ds-btn-primary px-6 py-2.5"
                            disabled={saveStatus?.type === 'loading'}
                        >
                            {saveStatus?.type === 'loading' ? (
                                <>
                                    <RefreshCw className="w-4 h-4 animate-spin" />
                                    <span>Guardando...</span>
                                </>
                            ) : (
                                <span>Guardar respuestas ({Object.keys(statuses).length})</span>
                            )}
                        </button>
                    </div>
                </footer>
            )}
        </div>
    );
};

export default AcceptAssignments;
