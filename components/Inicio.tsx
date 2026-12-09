
import React, { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { useCongregation } from '../lib/CongregationContext';
import { useProgramData } from '../lib/useProgramData';
import { handleOpenPrintPreview } from './programa/printUtils';
import { 
    Calendar, 
    Printer, 
    BookOpen, 
    Users, 
    BarChart3, 
    Clock, 
    Sparkles, 
    ArrowRight, 
    CheckCircle2, 
    Bell, 
    ShieldCheck, 
    Layers,
    CalendarCheck2,
    Flame,
    Smartphone,
    Download
} from 'lucide-react';

interface InicioProps {
    accessLabel: string | null;
    onNavigate?: (tab: string) => void;
    onOpenInstallModal?: () => void;
    isInstalled?: boolean;
}

type Reminder = {
    id: string;
    event_date: string;
    title: string;
    description: string;
    target_group: string | null;
};

const Inicio: React.FC<InicioProps> = ({ accessLabel, onNavigate, onOpenInstallModal, isInstalled }) => {
    const { currentCongregation } = useCongregation();
    const [weeklyTasks, setWeeklyTasks] = useState<Reminder[]>([]);
    const [generalEvents, setGeneralEvents] = useState<Reminder[]>([]);
    const [loading, setLoading] = useState(true);

    const { programs, loading: loadingPrograms } = useProgramData();

    useEffect(() => {
        // Reset state immediately when congregation changes
        setWeeklyTasks([]);
        setGeneralEvents([]);
        
        const fetchReminders = async () => {
            if (!currentCongregation) return;
            
            setLoading(true);
            const today = new Date();
            // Normalizar today a string YYYY-MM-DD para comparaciones de BD
            const todayStr = today.toISOString().split('T')[0];

            // Calcular inicio (Lunes) y fin (Domingo) de la semana actual
            const currentDay = today.getDay(); // 0 dom, 1 lun...
            const diffToMonday = currentDay === 0 ? -6 : 1 - currentDay;
            
            const mondayDate = new Date(today);
            mondayDate.setDate(today.getDate() + diffToMonday);
            mondayDate.setHours(0,0,0,0);
            const mondayStr = mondayDate.toISOString().split('T')[0];

            const sundayDate = new Date(mondayDate);
            sundayDate.setDate(mondayDate.getDate() + 6);
            sundayDate.setHours(23,59,59,999);
            const sundayStr = sundayDate.toISOString().split('T')[0];
            
            // Query: Traer todo lo futuro o de hoy FILTRADO POR CONGREGACION
            let query = supabase
                .from('reminders')
                .select('*')
                .eq('congregation_id', currentCongregation.id)
                .gte('event_date', todayStr) 
                .order('event_date', { ascending: true });

            const { data, error } = await query;

            if (error) {
                console.error("Error fetching reminders:", error);
            } else if (data) {
                const weekList: Reminder[] = [];
                const generalList: Reminder[] = [];

                data.forEach(r => {
                    const isGlobal = !r.target_group; // Si es null, es para todos
                    const isForMyGroup = accessLabel ? r.target_group === accessLabel : true; // Si soy admin, veo todo
                    
                    // Lógica de separación
                    if (isGlobal) {
                        generalList.push(r);
                    } else if (isForMyGroup) {
                        if (r.event_date >= mondayStr && r.event_date <= sundayStr) {
                            weekList.push(r);
                        } else {
                            generalList.push(r);
                        }
                    }
                });

                setWeeklyTasks(weekList);
                setGeneralEvents(generalList);
            }
            setLoading(false);
        };

        fetchReminders();
    }, [accessLabel, currentCongregation]);

    const getMondayOfCurrentWeek = () => {
        const today = new Date();
        const currentDay = today.getDay();
        const diffToMonday = currentDay === 0 ? -6 : 1 - currentDay;
        const mondayDate = new Date(today);
        mondayDate.setDate(today.getDate() + diffToMonday);
        
        const year = mondayDate.getFullYear();
        const month = String(mondayDate.getMonth() + 1).padStart(2, '0');
        const day = String(mondayDate.getDate()).padStart(2, '0');
        
        return `${year}-${month}-${day}`;
    };

    const currentWeekId = getMondayOfCurrentWeek();
    
    // Find closest program if current week not found
    let targetProgram = programs.find(p => p.week_id === currentWeekId);
    if (!targetProgram && programs.length > 0) {
        const nowTime = new Date().getTime();
        targetProgram = programs.reduce((prev: any, curr: any) => 
            (Math.abs(new Date(curr.week_id).getTime() - nowTime) < Math.abs(new Date(prev.week_id).getTime() - nowTime) ? curr : prev)
        );
    }

    const handlePrint = () => {
        if (!targetProgram) return;
        const monthKey = targetProgram.week_id.substring(0, 7);
        const roomsConfig = currentCongregation?.settings?.enabled_rooms_per_month?.[monthKey] || currentCongregation?.settings?.enabled_rooms || { main: true, aux2: true, aux3: true };
        handleOpenPrintPreview(
            programs, 
            targetProgram.week_id, 
            targetProgram.week_id, 
            targetProgram.week_id, 
            targetProgram.data, 
            roomsConfig
        );
    };

    const formatDate = (dateStr: string) => {
        const dateObj = new Date(dateStr);
        const userTimezoneOffset = dateObj.getTimezoneOffset() * 60000;
        const adjustedDate = new Date(dateObj.getTime() + userTimezoneOffset);
        
        return {
            dayName: adjustedDate.toLocaleDateString('es-ES', { weekday: 'long' }),
            dayNum: adjustedDate.getDate(),
            monthName: adjustedDate.toLocaleDateString('es-ES', { month: 'long' })
        };
    };

    const getGreeting = () => {
        const hour = new Date().getHours();
        if (hour < 12) return 'Buenos días';
        if (hour < 19) return 'Buenas tardes';
        return 'Buenas noches';
    };

    const todayFormatted = new Intl.DateTimeFormat('es-ES', { 
        weekday: 'long', 
        day: 'numeric', 
        month: 'long', 
        year: 'numeric' 
    }).format(new Date());

    const welcomeTitle = accessLabel ? `${getGreeting()}, ${accessLabel}` : `${getGreeting()}, Administrador`;

    const quickModules = [
        {
            title: 'Vida y Ministerio',
            desc: 'Programa semanal, asignaciones y gestión de participantes.',
            icon: BookOpen,
            tab: 'Programa',
            color: 'from-blue-600 to-indigo-600',
            badge: 'Reunión Semanal'
        },
        {
            title: 'Informes de Predicación',
            desc: 'Gestión de grupos, registro mensual y lista de publicadores.',
            icon: Users,
            tab: 'Grupo de Congregación',
            color: 'from-amber-500 to-orange-600',
            badge: 'Servicio'
        },
        {
            title: 'Control de Asistencia',
            desc: 'Registro de asistencia semanal y estadísticas por reunión.',
            icon: BarChart3,
            tab: 'Asistencia',
            color: 'from-emerald-500 to-teal-600',
            badge: 'Métricas'
        },
        {
            title: 'Planificador & Roles',
            desc: 'Planificación de asignaciones para ancianos y siervos.',
            icon: CalendarCheck2,
            tab: 'Planificador',
            color: 'from-purple-600 to-violet-700',
            badge: 'Organización'
        }
    ];

    return (
        <div className="w-full max-w-6xl mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-6">
            
            {/* HERO DASHBOARD HEADER */}
            <div className="rounded-2xl bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900 text-white shadow-md p-6 sm:p-8 border border-slate-800">
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-6">
                    <div className="space-y-1.5">
                        <div className="flex items-center gap-2 text-xs font-medium text-blue-200/90 capitalize">
                            <span>{todayFormatted}</span>
                            <span aria-hidden="true">·</span>
                            <span>{currentCongregation ? currentCongregation.name : 'Panel de Control Teocrático'}</span>
                        </div>
                        
                        <h1 className="text-2xl sm:text-3xl md:text-4xl font-extrabold tracking-tight text-white leading-tight m-0">
                            {welcomeTitle}
                        </h1>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                        {onOpenInstallModal && !isInstalled && (
                            <button
                                onClick={onOpenInstallModal}
                                className="lg:hidden flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold shadow-sm transition-colors cursor-pointer"
                                title="Instalar aplicación móvil"
                            >
                                <Smartphone className="w-4 h-4" />
                                <span>Instalar App</span>
                            </button>
                        )}
                        {onNavigate && (
                            <button
                                onClick={() => onNavigate('Programa')}
                                className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white text-slate-900 hover:bg-slate-100 text-sm font-bold shadow-sm transition-colors cursor-pointer"
                            >
                                <BookOpen className="w-4 h-4 text-blue-600" />
                                <span>Ver Programa</span>
                            </button>
                        )}
                        {targetProgram && (
                            <button
                                onClick={handlePrint}
                                className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-sm font-semibold border border-white/20 transition-colors cursor-pointer"
                            >
                                <Printer className="w-4 h-4 text-white" />
                                <span>Imprimir</span>
                            </button>
                        )}
                    </div>
                </div>
            </div>

            {/* MOBILE-ONLY APP INSTALL PROMPT */}
            {onOpenInstallModal && !isInstalled && (
                <div className="lg:hidden rounded-2xl bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800/60 p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-3.5">
                        <div className="w-11 h-11 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0">
                            <Smartphone className="w-5 h-5" />
                        </div>
                        <div>
                            <div className="text-xs text-blue-600 dark:text-blue-400 font-semibold">
                                Disponible para Android y iPhone
                            </div>
                            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white mt-0.5 m-0">
                                Instala la aplicación en tu teléfono
                            </h3>
                        </div>
                    </div>
                    <button
                        onClick={onOpenInstallModal}
                        className="w-full sm:w-auto py-2 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer shrink-0"
                    >
                        <Download className="w-4 h-4" />
                        <span>Instalar ahora</span>
                    </button>
                </div>
            )}

            {/* KPI STATS ROW */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 tabular-nums">
                <div className="ds-card p-4 sm:p-5">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Programa activo</span>
                        <Calendar className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                    </div>
                    <div className="mt-2 font-bold text-slate-900 dark:text-white text-sm sm:text-base truncate">
                        {targetProgram ? `Semana ${targetProgram.week_id}` : 'Al día'}
                    </div>
                    <div className="text-xs text-emerald-600 dark:text-emerald-400 font-medium flex items-center gap-1 mt-1">
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        <span>Listo para impresión</span>
                    </div>
                </div>

                <div className="ds-card p-4 sm:p-5">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Asignaciones</span>
                        <Clock className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                    </div>
                    <div className="mt-2 font-extrabold text-slate-900 dark:text-white text-2xl font-mono">
                        {weeklyTasks.length}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                        Programadas esta semana
                    </div>
                </div>

                <div className="ds-card p-4 sm:p-5">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Avisos y eventos</span>
                        <Bell className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                    </div>
                    <div className="mt-2 font-extrabold text-slate-900 dark:text-white text-2xl font-mono">
                        {generalEvents.length}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                        Próximas actividades
                    </div>
                </div>

                <div className="ds-card p-4 sm:p-5">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Perfil de acceso</span>
                        <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    </div>
                    <div className="mt-2 font-bold text-slate-900 dark:text-white text-sm sm:text-base truncate">
                        {accessLabel ? accessLabel : 'Administrador'}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                        Sincronizado en la nube
                    </div>
                </div>
            </div>

            {/* SECCIÓN PRINCIPAL: PROGRAMA HERO CARD */}
            {targetProgram && (
                <div className="ds-card p-6 sm:p-7 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                    <div className="space-y-2.5 flex-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-blue-600 dark:text-blue-400">
                            <Calendar className="w-4 h-4 shrink-0" />
                            <span>Programa de la semana actual</span>
                            <span aria-hidden="true" className="text-slate-400">·</span>
                            <span className="text-slate-500 dark:text-slate-400 font-mono">Semana {targetProgram.week_id}</span>
                        </div>

                        <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight leading-snug m-0">
                            {targetProgram.data?.titulo || `Semana del ${targetProgram.week_id}`}
                        </h2>

                        {targetProgram.data?.lecturaBiblica && (
                            <div className="text-sm font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-2">
                                <BookOpen className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                                <span>Lectura bíblica: {targetProgram.data.lecturaBiblica}</span>
                            </div>
                        )}

                        <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-2xl m-0">
                            Consulta la asignación de partes, salas auxiliares, discursos, tesoros y vida cristiana para la reunión de esta semana.
                        </p>
                    </div>

                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
                        {onNavigate && (
                            <button
                                onClick={() => onNavigate('Programa')}
                                className="ds-btn-secondary py-2.5 px-5"
                            >
                                <span>Ver detalles</span>
                                <ArrowRight className="w-4 h-4" />
                            </button>
                        )}
                        
                        <button
                            onClick={handlePrint}
                            className="ds-btn-primary py-2.5 px-5"
                        >
                            <Printer className="w-4 h-4" />
                            <span>Imprimir / PDF</span>
                        </button>
                    </div>
                </div>
            )}

            {/* SECCIÓN DE ACCESOS RÁPIDOS */}
            <div className="space-y-3.5">
                <div className="flex items-center justify-between">
                    <h2 className="text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-2 m-0">
                        <Layers className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                        <span>Módulos de Gestión</span>
                    </h2>
                    <span className="text-xs text-slate-500 dark:text-slate-400 hidden sm:inline">Selecciona un área de trabajo</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    {quickModules.map((mod, idx) => {
                        const IconComp = mod.icon;
                        return (
                            <button
                                key={idx}
                                type="button"
                                onClick={() => onNavigate && onNavigate(mod.tab)}
                                className="group text-left ds-card p-5 hover:border-blue-300 dark:hover:border-blue-700 hover:shadow-md transition-all duration-150 cursor-pointer flex flex-col justify-between"
                            >
                                <div className="space-y-2.5">
                                    <div className="flex items-center justify-between">
                                        <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${mod.color} text-white flex items-center justify-center shadow-sm`}>
                                            <IconComp className="w-5 h-5" />
                                        </div>
                                        <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                                            {mod.badge}
                                        </span>
                                    </div>
                                    <h3 className="font-bold text-slate-900 dark:text-white text-base group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors m-0">
                                        {mod.title}
                                    </h3>
                                    <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed m-0">
                                        {mod.desc}
                                    </p>
                                </div>

                                <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs font-semibold text-blue-600 dark:text-blue-400">
                                    <span>Abrir módulo</span>
                                    <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                                </div>
                            </button>
                        );
                    })}
                </div>
            </div>

            {/* SECCIÓN DE TAREAS Y ASIGNACIONES */}
            {loading ? (
                <div className="text-center py-10 text-slate-500 dark:text-slate-400">
                    <div className="inline-block animate-spin w-6 h-6 border-2 border-blue-600 border-t-transparent rounded-full"></div>
                    <p className="mt-2 text-xs font-medium">Cargando recordatorios...</p>
                </div>
            ) : (
                <div className="space-y-6">
                    {/* TAREAS DE LA SEMANA */}
                    {weeklyTasks.length > 0 && (
                        <div className="space-y-3.5">
                            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-2.5">
                                <h2 className="text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-2 m-0">
                                    <Flame className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                                    <span>Asignaciones de esta semana</span>
                                </h2>
                                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
                                    {weeklyTasks.length} pendiente{weeklyTasks.length > 1 ? 's' : ''}
                                </span>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                {weeklyTasks.map(r => {
                                    const { dayName, dayNum, monthName } = formatDate(r.event_date);
                                    return (
                                        <div 
                                            key={r.id}
                                            className="ds-card p-5 flex flex-col justify-between gap-2.5"
                                        >
                                            <div>
                                                <div className="text-xs font-semibold text-blue-600 dark:text-blue-400 mb-1 capitalize">
                                                    {dayName}, {dayNum} de {monthName}
                                                    {!accessLabel && r.target_group && (
                                                        <>
                                                            <span aria-hidden="true" className="mx-1.5 text-slate-400">·</span>
                                                            <span className="text-slate-500 dark:text-slate-400">{r.target_group}</span>
                                                        </>
                                                    )}
                                                </div>
                                                <h3 className="text-base font-bold text-slate-900 dark:text-white m-0">
                                                    {r.title}
                                                </h3>
                                                {r.description && (
                                                    <p className="mt-1.5 text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed m-0">
                                                        {r.description}
                                                    </p>
                                                )}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    )}

                    {/* ANUNCIOS Y EVENTOS GENERALES */}
                    {generalEvents.length > 0 && (
                        <div className="space-y-3.5">
                            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-2.5">
                                <h2 className="text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-2 m-0">
                                    <Bell className="w-5 h-5 text-amber-500" />
                                    <span>Anuncios y próximos eventos</span>
                                </h2>
                                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
                                    {generalEvents.length} programado{generalEvents.length > 1 ? 's' : ''}
                                </span>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                                {generalEvents.map(r => {
                                    const { dayName, dayNum, monthName } = formatDate(r.event_date);
                                    const isGlobal = !r.target_group;
                                    
                                    return (
                                        <div 
                                            key={r.id}
                                            className="ds-card overflow-hidden flex flex-col"
                                        >
                                            <div className={`px-4 py-2 text-xs font-bold flex items-center justify-between border-b border-slate-200 dark:border-slate-800 ${isGlobal ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300' : 'bg-slate-50 dark:bg-slate-800/70 text-slate-700 dark:text-slate-300'}`}>
                                                <span className="capitalize">{dayNum} de {monthName} ({dayName})</span>
                                                <span className="text-[11px] font-semibold">
                                                    {isGlobal ? 'Global' : r.target_group}
                                                </span>
                                            </div>

                                            <div className="p-4 flex-1 flex flex-col justify-between">
                                                <div>
                                                    <h3 className="font-bold text-slate-900 dark:text-white text-sm sm:text-base m-0">
                                                        {r.title}
                                                    </h3>
                                                    {r.description && (
                                                        <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400 line-clamp-3 m-0">
                                                            {r.description}
                                                        </p>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};

export default Inicio;

