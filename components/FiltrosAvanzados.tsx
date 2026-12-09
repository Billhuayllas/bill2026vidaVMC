
import React, { useState, useEffect, useMemo } from 'react';
import { CheckCircle2, XCircle, HelpCircle, Search, FileText, Share2, CalendarCheck, Loader2, Check, X } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { getFridayFromWeekId } from '../lib/utils';
import { useCongregation } from '../lib/CongregationContext';

declare const html2pdf: any;

type AssignmentStatus = 'pending' | 'accepted' | 'rejected';
type Assignment = { date: string; room: string; subRole: string | null; status: AssignmentStatus; partner: string | null; };
type PersonAssignment = { date: string; room: string; subRole: string | null; role: string; status: AssignmentStatus; partner: string | null; };
type AssignmentsByRole = { [role: string]: { [person: string]: Assignment[] } };
type AssignmentsByPerson = { [person: string]: PersonAssignment[] };

const getDeepValue = (obj: any, path: string) => {
    if (!path) return undefined;
    return path.split('.').reduce((o, key) => (o && o[key] !== undefined) ? o[key] : undefined, obj);
}

const FiltrosAvanzados: React.FC = () => {
    const { currentCongregation } = useCongregation();
    const [assignmentsByRole, setAssignmentsByRole] = useState<AssignmentsByRole>({});
    const [assignmentsByPerson, setAssignmentsByPerson] = useState<AssignmentsByPerson>({});
    const [allParticipants, setAllParticipants] = useState<string[]>([]);
    
    // Search State
    const [searchTerm, setSearchTerm] = useState<string>('');

    const [loading, setLoading] = useState(true);
    const [isDownloading, setIsDownloading] = useState(false);
    const [toastMsg, setToastMsg] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

    const showToast = (text: string, type: 'success' | 'error' = 'success') => {
        setToastMsg({ text, type });
        setTimeout(() => setToastMsg(null), 3500);
    };

    // Calculate current week Monday for filtering
    const currentWeekStart = useMemo(() => {
        const now = new Date();
        const day = now.getDay();
        const diff = now.getDate() - day + (day === 0 ? -6 : 1); // Adjust when day is sunday
        const monday = new Date(now.setDate(diff));
        return monday.toISOString().split('T')[0];
    }, []);

    useEffect(() => {
        const fetchAndProcessData = async () => {
            if (!currentCongregation) return;
            setLoading(true);
            
            const { data: programs, error } = await supabase
                .from("programas")
                .select("week_id, data")
                .eq('congregation_id', currentCongregation.id)
                .order("week_id", { ascending: false });
                
            const { data: publishers } = await supabase
                .from("publicadores")
                .select("nombre")
                .eq('congregation_id', currentCongregation.id);
            
            if (error || !programs) {
                console.error("Error fetching programs", error);
                setLoading(false);
                return;
            }

            const collectedAssignmentsByRole: AssignmentsByRole = {};
            const addAssignment = (role: string, person: string | null | undefined, week_id: string, room: string, jsonPath: string, programData: any) => {
                if (!person || !person.trim()) return;
                const people = person.split("/").map(p => p.trim()).filter(Boolean);
                
                people.forEach((p, index) => {
                    const subRole = people.length > 1 ? (index === 0 ? "E" : "A") : null;
                    const partner = people.length > 1 ? people[1 - index] : null;

                    let status: AssignmentStatus = 'pending';
                    const statusPath = jsonPath + '_status';
                    const statusObj = getDeepValue(programData, statusPath);
                    if (statusObj && statusObj[p]) {
                        status = statusObj[p];
                    }

                    if (!collectedAssignmentsByRole[role]) collectedAssignmentsByRole[role] = {};
                    if (!collectedAssignmentsByRole[role][p]) collectedAssignmentsByRole[role][p] = [];
                    if (!collectedAssignmentsByRole[role][p].some(a => a.date === week_id && a.room === room)) {
                        collectedAssignmentsByRole[role][p].push({ date: week_id, room, subRole, status, partner });
                    }
                });
            };

            programs.forEach(prog => {
                const { week_id, data } = prog;
                if (!data) return;

                addAssignment("Presidente", data.presidentes?.principal, week_id, "main", "presidentes.principal", data);
                addAssignment("Consejero", data.presidentes?.aux2, week_id, "aux2", "presidentes.aux2", data);
                addAssignment("Consejero", data.presidentes?.aux3, week_id, "aux3", "presidentes.aux3", data);
                addAssignment("Oración Inicio", data.oracion?.inicio, week_id, "main", "oracion.inicio", data);
                addAssignment("Oración Final", data.oracion?.final, week_id, "main", "oracion.final", data);
                addAssignment("Discurso (Tesoros)", data.tesoros?.p1?.main, week_id, "main", "tesoros.p1.main", data);
                addAssignment("Perlas Escondidas", data.tesoros?.p2?.main, week_id, "main", "tesoros.p2.main", data);
                addAssignment("Lectura de la Biblia", data.tesoros?.p3?.main, week_id, "main", "tesoros.p3.main", data);
                addAssignment("Lectura de la Biblia", data.tesoros?.p3?.aux2, week_id, "aux2", "tesoros.p3.aux2", data);
                addAssignment("Lectura de la Biblia", data.tesoros?.p3?.aux3, week_id, "aux3", "tesoros.p3.aux3", data);
                (data.maestros || []).forEach((m: any, i: number) => {
                    const role = (m.title || '').toLowerCase().includes("discurso") ? "Discurso (Maestros)" : "Demostración (Maestros)";
                    addAssignment(role, m.main, week_id, "main", `maestros.${i}.main`, data);
                    addAssignment(role, m.aux2, week_id, "aux2", `maestros.${i}.aux2`, data);
                    addAssignment(role, m.aux3, week_id, "aux3", `maestros.${i}.aux3`, data);
                });
                (data.vidaCristiana || []).forEach((vc: any, i: number) => {
                    if (vc.hasOwnProperty("conductor")) {
                        addAssignment("Libro de Congregación", vc.conductor, week_id, "main", `vidaCristiana.${i}.conductor`, data);
                        if (vc.lector) {
                            addAssignment("Lector del Libro", vc.lector, week_id, "main", `vidaCristiana.${i}.lector`, data);
                        }
                    }
                    if (vc.hasOwnProperty("discursante")) {
                        if ((vc.titulo || '').toLowerCase().includes('necesidades')) {
                            addAssignment("Necesidades de Cong.", vc.discursante, week_id, "main", `vidaCristiana.${i}.discursante`, data);
                        } else {
                            addAssignment("Discurso Vida Cr.", vc.discursante, week_id, "main", `vidaCristiana.${i}.discursante`, data);
                        }
                    }
                });
            });
            
            setAssignmentsByRole(collectedAssignmentsByRole);

            const collectedAssignmentsByPerson: AssignmentsByPerson = {};
            Object.entries(collectedAssignmentsByRole).forEach(([role, persons]) => {
                Object.entries(persons).forEach(([personName, assignments]) => {
                    if (!collectedAssignmentsByPerson[personName]) {
                        collectedAssignmentsByPerson[personName] = [];
                    }
                    assignments.forEach(assignment => {
                        collectedAssignmentsByPerson[personName].push({ ...assignment, role });
                    });
                });
            });
            Object.values(collectedAssignmentsByPerson).forEach(assignments => {
                assignments.sort((a, b) => a.date.localeCompare(b.date));
            });
            setAssignmentsByPerson(collectedAssignmentsByPerson);

            const publisherNames = publishers ? publishers.map(p => p.nombre) : [];
            const assignmentNames = Object.keys(collectedAssignmentsByPerson);
            const allNames = [...new Set([...publisherNames, ...assignmentNames])].sort();
            setAllParticipants(allNames);
            
            setLoading(false);
        };

        fetchAndProcessData();
    }, [currentCongregation]);

    const handleDownloadPDF = () => {
        if (typeof html2pdf === 'undefined') {
            showToast('La función de descarga no está disponible. Por favor, recargue la página.', 'error');
            return;
        }
        const element = document.getElementById('future-agenda-container');
        if (!element) return;
        setIsDownloading(true);
        const opt = { margin: 0.5, filename: 'agenda_futura_vmt.pdf', image: { type: 'jpeg', quality: 1.0 }, html2canvas: { scale: 5, useCORS: true }, jsPDF: { unit: 'in', format: 'letter', orientation: 'portrait' } };
        html2pdf().from(element).set(opt).save().then(() => setIsDownloading(false)).catch(() => setIsDownloading(false));
    };

    const handleSendLink = async (participantName: string) => {
        const encodedName = encodeURIComponent(participantName);
        const url = `${window.location.origin}${window.location.pathname}?view=assignments&participant=${encodedName}`;
        try {
            if (navigator.share) {
                await navigator.share({
                    title: 'Tus Asignaciones VMT',
                    text: `Hola ${participantName}, por favor revisa y confirma tus asignaciones aquí:`,
                    url: url,
                });
            } else {
                await navigator.clipboard.writeText(url);
                showToast(`Enlace copiado al portapapeles para ${participantName}.`, 'success');
            }
        } catch (error) {
            console.error('Error al compartir el enlace:', error);
            showToast('No se pudo compartir o copiar el enlace.', 'error');
        }
    };

    const StatusIcon: React.FC<{status: AssignmentStatus}> = ({ status }) => {
        switch (status) {
            case 'accepted':
                return <span title="Aceptada" className="inline-flex text-emerald-500"><CheckCircle2 className="w-4 h-4" /></span>;
            case 'rejected':
                return <span title="Rechazada" className="inline-flex text-rose-500"><XCircle className="w-4 h-4" /></span>;
            default:
                return <span title="Pendiente" className="inline-flex text-slate-400 dark:text-slate-500"><HelpCircle className="w-4 h-4" /></span>;
        }
    };

    const roomMapFull: { [key: string]: string } = { main: "Principal", aux2: "Sala 2", aux3: "Sala 3" };

    // --- LOGIC TO FILTER PARTICIPANTS WITH FUTURE ASSIGNMENTS ---
    const participantsWithFutureAssignments = useMemo(() => {
        return allParticipants
            .filter(person => {
                if (searchTerm && !person.toLowerCase().includes(searchTerm.toLowerCase())) {
                    return false;
                }
                const assignments = assignmentsByPerson[person] || [];
                return assignments.some(a => a.date >= currentWeekStart);
            });
    }, [allParticipants, assignmentsByPerson, currentWeekStart, searchTerm]);

    // Helper component for future assignments agenda
    const FutureAssignmentList: React.FC<{ assignments: PersonAssignment[] }> = ({ assignments }) => {
        const futureAssignments = assignments.filter(a => a.date >= currentWeekStart);
        
        if (futureAssignments.length === 0) return null;

        return (
            <div className="flex flex-col divide-y divide-slate-200 dark:divide-slate-800">
                {futureAssignments.map((a, idx) => (
                    <div key={idx} className="flex items-center px-4 py-2.5 bg-white dark:bg-slate-900">
                        <div className="w-16 text-center mr-3 shrink-0">
                            <div className="font-extrabold font-mono tabular-nums text-xs text-slate-800 dark:text-slate-100 leading-tight">
                                {getFridayFromWeekId(a.date, 'short')}
                            </div>
                            <div className="mt-1 flex justify-center">
                                <StatusIcon status={a.status} />
                            </div>
                        </div>
                        <div className="flex-1 min-w-0">
                            <div className="font-semibold text-slate-800 dark:text-slate-100 text-sm truncate">{a.role}</div>
                            <div className="flex flex-wrap gap-1.5 items-center mt-1">
                                <span className={`text-[11px] font-bold px-2 py-0.5 rounded text-white ${
                                    a.room === 'main' ? 'bg-blue-600' : a.room === 'aux2' ? 'bg-emerald-600' : 'bg-amber-600'
                                }`}>
                                    {roomMapFull[a.room]}
                                </span>
                                {a.subRole && (
                                    <span className="text-[11px] px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-semibold text-slate-600 dark:text-slate-300">
                                        {a.subRole === 'E' ? 'Encargado' : 'Ayudante'}
                                    </span>
                                )}
                            </div>
                        </div>
                    </div>
                ))}
            </div>
        );
    };

    return (
        <div id="filters-container" className="container mx-auto px-3 sm:px-4 py-6 max-w-6xl">
            {toastMsg && (
                <div className={`fixed bottom-4 right-4 z-50 px-4 py-2.5 rounded-xl shadow-lg border text-xs font-bold flex items-center gap-2 ${
                    toastMsg.type === 'error'
                        ? 'bg-red-50 dark:bg-red-950/90 text-red-700 dark:text-red-200 border-red-200 dark:border-red-800'
                        : 'bg-emerald-50 dark:bg-emerald-950/90 text-emerald-700 dark:text-emerald-200 border-emerald-200 dark:border-emerald-800'
                }`}>
                    {toastMsg.type === 'error' ? <XCircle className="w-4 h-4 shrink-0" /> : <Check className="w-4 h-4 shrink-0" />}
                    <span>{toastMsg.text}</span>
                    <button onClick={() => setToastMsg(null)} className="ml-1 opacity-70 hover:opacity-100 cursor-pointer">
                        <X className="w-3.5 h-3.5" />
                    </button>
                </div>
            )}

            <div className="ds-card p-4 sm:p-5 mb-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                    <div>
                        <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white tracking-tight m-0">Agenda Futura</h2>
                        <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5 mb-0">
                            Mostrando asignaciones desde la semana actual en adelante.
                        </p>
                    </div>
                    {participantsWithFutureAssignments.length > 0 && (
                        <button
                            onClick={handleDownloadPDF}
                            disabled={isDownloading}
                            className="ds-btn-secondary shrink-0"
                        >
                            {isDownloading ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileText className="w-4 h-4 text-rose-600 dark:text-rose-400" />}
                            <span>{isDownloading ? 'Generando...' : 'Descargar PDF'}</span>
                        </button>
                    )}
                </div>

                <div className="relative">
                    <Search className="w-4 h-4 text-slate-400 pointer-events-none absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                        type="text"
                        placeholder="Buscar participante..."
                        value={searchTerm}
                        onChange={e => setSearchTerm(e.target.value)}
                        className="ds-input pl-9"
                    />
                </div>
            </div>
            
            {loading ? (
                <div className="p-12 flex flex-col items-center justify-center gap-2 text-slate-500 dark:text-slate-400">
                    <Loader2 className="w-6 h-6 animate-spin text-blue-600 dark:text-blue-400" />
                    <span className="text-xs font-semibold">Cargando agenda...</span>
                </div>
            ) : participantsWithFutureAssignments.length > 0 ? (
                <div id="future-agenda-container" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {participantsWithFutureAssignments.map(person => (
                        <div key={person} className="ds-card overflow-hidden">
                            <div className="px-4 py-3 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 flex justify-between items-center gap-2">
                                <span className="font-extrabold text-sm text-slate-900 dark:text-white truncate">{person}</span>
                                <button
                                    onClick={() => handleSendLink(person)}
                                    className="w-8 h-8 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-slate-800 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                                    title="Compartir enlace de asignaciones"
                                >
                                    <Share2 className="w-3.5 h-3.5" />
                                </button>
                            </div>
                            <FutureAssignmentList assignments={assignmentsByPerson[person] || []} />
                        </div>
                    ))}
                </div>
            ) : (
                <div className="ds-card p-10 text-center border-dashed flex flex-col items-center justify-center gap-2">
                    <CalendarCheck className="w-8 h-8 text-slate-400 dark:text-slate-500" />
                    <p className="text-sm text-slate-500 dark:text-slate-400 font-medium m-0">
                        {searchTerm ? 'No se encontraron participantes con ese nombre.' : 'No hay asignaciones futuras pendientes.'}
                    </p>
                </div>
            )}
        </div>
    );
};

export default FiltrosAvanzados;
