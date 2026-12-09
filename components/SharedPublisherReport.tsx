import React, { useState, useEffect, useMemo, useRef } from 'react';
import { supabase } from '../lib/supabase';
import { fetchAllMinistryReports } from '../lib/supabasePagination';
import { cleanNotes, isReportAuxiliar, calculateDefaultServiceYear } from './congregation/utils';
import { convertToYm } from './congregation/s21CardGenerator';
import { 
  Users, 
  Calendar, 
  Search, 
  ArrowLeft, 
  Phone, 
  CheckCircle2, 
  TrendingDown, 
  TrendingUp, 
  ChevronRight, 
  ChevronLeft, 
  FileText, 
  AlertCircle, 
  Share2, 
  Sliders, 
  Download,
  Info,
  X,
  ArrowLeftRight
} from 'lucide-react';

interface SharedPublisherReportProps {
    congregationId: number;
}

const SharedPublisherReport: React.FC<SharedPublisherReportProps> = ({ congregationId }) => {
    const [loading, setLoading] = useState(true);
    const [errorMsg, setErrorMsg] = useState('');
    const [congregation, setCongregation] = useState<any>(null);
    const [masterPublishers, setMasterPublishers] = useState<any[]>([]);
    const [globalMembers, setGlobalMembers] = useState<any[]>([]);
    const [groups, setGroups] = useState<any[]>([]);
    const [serviceYearReports, setServiceYearReports] = useState<any[]>([]);
    
    // UI state
    const [searchTerm, setSearchTerm] = useState('');
    const [filterType, setFilterType] = useState<string>('todos'); // 'todos', 'precursor regular', 'precursor especial'
    
    // Card Selection
    const [selectedPublisher, setSelectedPublisher] = useState<string>('');
    const [selectedServiceYear, setSelectedServiceYear] = useState<number>(() => calculateDefaultServiceYear());
    const [isCardModalOpen, setIsCardModalOpen] = useState(false);
    const cardRef = useRef<HTMLDivElement>(null);
    const [serviceYears, setServiceYears] = useState<number[]>([]);

    useEffect(() => {
        const baseYear = calculateDefaultServiceYear();
        setServiceYears([baseYear + 1, baseYear, baseYear - 1, baseYear - 2]);
    }, []);

    const fetchAllData = async () => {
        setLoading(true);
        setErrorMsg('');
        try {
            // 1. Fetch Congregation
            const { data: cong, error: congErr } = await supabase
                .from('congregations')
                .select('*')
                .eq('id', congregationId)
                .single();
            if (congErr || !cong) throw new Error('No se pudo encontrar la congregación.');
            setCongregation(cong);

            // 2. Fetch Publicadores
            const { data: pubs, error: pubsErr } = await supabase
                .from('publicadores')
                .select('*')
                .eq('congregation_id', congregationId)
                .order('nombre');
            if (pubsErr) throw pubsErr;
            setMasterPublishers(pubs || []);

            // 3. Fetch Grupos
            const { data: grps, error: grpsErr } = await supabase
                .from('grupos')
                .select('*')
                .eq('congregation_id', congregationId)
                .order('nombre');
            if (grpsErr) throw grpsErr;
            setGroups(grps || []);

            // 4. Fetch Miembros de Grupo
            const { data: membs, error: membsErr } = await supabase
                .from('miembros_grupo')
                .select('*');
            if (membsErr) throw membsErr;

            // Filter members that belong to the groups of this congregation
            const validGroupIds = (grps || []).map(g => g.id);
            const filteredMembs = (membs || []).filter(m => validGroupIds.includes(m.grupo_id));
            setGlobalMembers(filteredMembs);

            // 5. Fetch Service Month Reports
            const serviceYear = calculateDefaultServiceYear();
            const startMonth = `${serviceYear - 1}-09`;
            const endMonth = `${serviceYear}-08`;

            let reps = await fetchAllMinistryReports(congregationId, startMonth, endMonth);
            if ((!reps || reps.length === 0) && serviceYear > 2020) {
                const prevYear = serviceYear - 1;
                const prevStart = `${prevYear - 1}-09`;
                const prevEnd = `${prevYear}-08`;
                const prevReps = await fetchAllMinistryReports(congregationId, prevStart, prevEnd);
                if (prevReps && prevReps.length > 0) {
                    reps = prevReps;
                }
            }
            setServiceYearReports(reps || []);

            // Automatically select first publisher for the Card View if available
            if (pubs && pubs.length > 0) {
                setSelectedPublisher(pubs[0].nombre);
            }
        } catch (err: any) {
            console.error(err);
            setErrorMsg(err.message || 'Error al conectar con la base de datos.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (congregationId) {
            fetchAllData();
        }
    }, [congregationId]);

    // Pioneer Hour Calculation Logic
    const getPioneerStats = (publisherName: string, role: string, startMonthRaw?: string) => {
        const isRegularPioneer = role.toLowerCase().includes('precursor regular');
        const isSpecialPioneer = role.toLowerCase().includes('precursor especial');
        const isExempt = role.toLowerCase().includes('eximido de meta');
        
        if (!isRegularPioneer && !isSpecialPioneer) return null;

        const monthlyGoal = isSpecialPioneer ? 130 : 50;

        // Service year boundaries
        const currentDate = new Date();
        const curM = currentDate.getMonth() + 1;
        const curY = currentDate.getFullYear();
        const serviceYear = selectedServiceYear;

        let startYm = '';
        if (startMonthRaw) {
            const cleanStr = startMonthRaw.trim().toLowerCase();
            if (/^\d{4}-\d{2}$/.test(cleanStr)) {
                startYm = cleanStr;
            } else {
                const parts = cleanStr.split('-');
                if (parts.length === 3 && parts[0].length === 4) {
                    startYm = `${parts[0]}-${parts[1].padStart(2, '0')}`;
                } else {
                    const dma = cleanStr.split('/');
                    if (dma.length === 3 && dma[2].length === 4) {
                        startYm = `${dma[2]}-${dma[1].padStart(2, '0')}`;
                    } else if (dma.length === 2 && dma[1].length === 4) {
                        startYm = `${dma[1]}-${dma[0].padStart(2, '0')}`;
                    }
                }
            }
        }
        
        if (!startYm) {
            startYm = `${serviceYear - 1}-09`; // Fallback to beginning of service year
        }

        // Target months sequence logically
        const months = [];
        for (let m = 9; m <= 12; m++) months.push(`${serviceYear - 1}-${m.toString().padStart(2, '0')}`);
        for (let m = 1; m <= 8; m++) months.push(`${serviceYear}-${m.toString().padStart(2, '0')}`);

        // Current month marker
        const targetCurrentMonthStr = `${curY}-${curM.toString().padStart(2, '0')}`;
        
        let countOfPioneerMonths = 0;
        let actualPioneerHours = 0;

        const pubReports = serviceYearReports.filter(r => r.publicador_name ? r.publicador_name.trim().toLowerCase() === publisherName.trim().toLowerCase() : r.publicador_nombre.trim().toLowerCase() === publisherName.trim().toLowerCase());

        // Find latest month with data for this publisher
        let latestIndexWithData = -1;
        for (let i = months.length - 1; i >= 0; i--) {
            const monthStr = months[i];
            const r = pubReports.find(x => x.mes === monthStr);
            if (r) {
                latestIndexWithData = i;
                break;
            }
        }

        let latestIndex = latestIndexWithData;
        if (latestIndex === -1) {
            for (let i = 0; i < months.length; i++) {
                if (months[i] <= targetCurrentMonthStr) {
                    latestIndex = i;
                }
            }
            if (latestIndex === -1) latestIndex = 11;
        }

        for (let idx = 0; idx <= latestIndex; idx++) {
            const monthStr = months[idx];
            const r = pubReports.find(x => x.mes === monthStr);
            const isAux = isReportAuxiliar(r);
            const isPioneerMonth = monthStr >= startYm && !isAux;

            if (isPioneerMonth) {
                countOfPioneerMonths++;
                if (r) {
                    // Extract special hours if any
                    let he = Number(r.horas_especiales) || 0;
                    if (r.notas) {
                        const matchHe = r.notas.match(/\{\{horas_especiales:(\d+)\}\}/);
                        if (matchHe) he = he || parseInt(matchHe[1], 10);
                        const matchHe2 = r.notas.match(/\{\{he:(\d+)\}\}/);
                        if (matchHe2) he = he || parseInt(matchHe2[1], 10);
                    }
                    actualPioneerHours += (Number(r.horas) || 0) + he;
                }
            }
        }

        const expectedTotalHours = countOfPioneerMonths * monthlyGoal;
        const diff = actualPioneerHours - expectedTotalHours;
        
        return {
            actual: actualPioneerHours,
            expected: expectedTotalHours,
            diff: diff,
            isExempt: isExempt,
            monthlyGoal: monthlyGoal
        };
    };

    // Filter, Sort and Maple Pioneers Report
    const pioneersData = useMemo(() => {
        return masterPublishers.map(pub => {
            const memberEntry = globalMembers.find(m => m.publicador_nombre.trim().toLowerCase() === pub.nombre.trim().toLowerCase());
            return {
                publisher: pub,
                role: memberEntry?.rol || 'Publicador'
            };
        }).filter(item => {
            const lowerRol = (item.role || '').toLowerCase();
            const matchesRole = lowerRol.includes('precursor regular') || lowerRol.includes('precursor especial');
            if (!matchesRole) return false;
            
            if (filterType === 'precursor regular') return lowerRol.includes('precursor regular');
            if (filterType === 'precursor especial') return lowerRol.includes('precursor especial');
            return true;
        }).filter(item => {
            const searchable = (item.publisher.nombre + ' ' + (item.publisher.nombre_completo || '')).toLowerCase();
            return searchable.includes(searchTerm.toLowerCase());
        }).map(item => {
            const stats = getPioneerStats(item.publisher.nombre, item.role, item.publisher.inicio_precursor_mes);
            return {
                ...item,
                stats
            };
        }).sort((a, b) => {
            const statsA = a.stats;
            const statsB = b.stats;
            
            const isExemptA = statsA?.isExempt ? 1 : 0;
            const isExemptB = statsB?.isExempt ? 1 : 0;
            
            // Exempt always go to the bottom
            if (isExemptA !== isExemptB) {
                return isExemptA - isExemptB;
            }
            
            const diffA = statsA ? statsA.diff : 0;
            const diffB = statsB ? statsB.diff : 0;
            return diffA - diffB;
        });
    }, [masterPublishers, globalMembers, serviceYearReports, filterType, searchTerm]);

    // Service Year Months sequence helper for S-21 Card View
    const months = [
        { key: '09', name: 'septiembre' },
        { key: '10', name: 'octubre' },
        { key: '11', name: 'noviembre' },
        { key: '12', name: 'diciembre' },
        { key: '01', name: 'enero' },
        { key: '02', name: 'febrero' },
        { key: '03', name: 'marzo' },
        { key: '04', name: 'abril' },
        { key: '05', name: 'mayo' },
        { key: '06', name: 'junio' },
        { key: '07', name: 'julio' },
        { key: '08', name: 'agosto' },
    ];

    const currentPublisherDetails = useMemo(() => {
        if (!selectedPublisher) return null;
        return masterPublishers.find(p => p.nombre.trim() === selectedPublisher.trim());
    }, [selectedPublisher, masterPublishers]);

    const currentPublisherRole = useMemo(() => {
        if (!selectedPublisher) return 'Publicador';
        const member = globalMembers.find(m => m.publicador_nombre.trim() === selectedPublisher.trim());
        return member?.rol || 'Publicador';
    }, [selectedPublisher, globalMembers]);

    // Calculate age helper
    const calculateAge = (birthDateStr?: string) => {
        if (!birthDateStr) return '---';
        const birth = new Date(birthDateStr);
        if (isNaN(birth.getTime())) return '---';
        const today = new Date();
        let age = today.getFullYear() - birth.getFullYear();
        const monthDiff = today.getMonth() - birth.getMonth();
        if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birth.getDate())) {
            age--;
        }
        return `${age} años`;
    };

    // Calculate baptism years helper
    const calculateBaptismYears = (baptismDateStr?: string) => {
        if (!baptismDateStr) return '---';
        const baptism = new Date(baptismDateStr);
        if (isNaN(baptism.getTime())) return '---';
        const today = new Date();
        let yrs = today.getFullYear() - baptism.getFullYear();
        const mDiff = today.getMonth() - baptism.getMonth();
        if (mDiff < 0 || (mDiff === 0 && today.getDate() < baptism.getDate())) {
            yrs--;
        }
        return `${yrs} años`;
    };

    // Format S-21 specific date
    const formatMonthDisplay = (monthCode: string, year: number) => {
        const monthsList = [
            'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
            'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
        ];
        const monthIndex = parseInt(monthCode, 10) - 1;
        if (monthIndex >= 0 && monthIndex < 12) {
            return `${monthsList[monthIndex]} ${year}`;
        }
        return monthCode;
    };

    const handleExitShared = () => {
        window.location.href = window.location.origin + window.location.pathname;
    };

    if (loading) {
        return (
            <div className="flex flex-col items-center justify-center min-h-screen bg-[#d3deec] dark:bg-slate-950 text-slate-700 dark:text-slate-300 gap-3">
                <div className="w-10 h-10 border-4 border-slate-300 dark:border-slate-800 border-t-blue-600 rounded-full animate-spin"></div>
                <span className="text-sm font-semibold">Cargando reporte compartido...</span>
            </div>
        );
    }

    if (errorMsg) {
        return (
            <div className="flex flex-col items-center justify-center min-h-screen bg-[#d3deec] dark:bg-slate-950 text-slate-800 dark:text-slate-100 p-6 text-center">
                <AlertCircle className="w-14 h-14 text-rose-500 mb-4" />
                <h3 className="text-lg font-bold">Error de Acceso</h3>
                <p className="text-slate-600 dark:text-slate-400 max-w-md mt-2 mb-6 text-sm">{errorMsg}</p>
                <button 
                    onClick={handleExitShared}
                    className="ds-btn-primary px-5 py-2.5"
                >
                    Volver al Inicio
                </button>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-[#d3deec] dark:bg-slate-950 text-slate-800 dark:text-slate-100 pb-12" id="shared_report_box">
            {/* STICKY ACCENT TOP NAV */}
            <header className="sticky top-0 z-30 bg-slate-100/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-300 dark:border-slate-800 px-4 py-3.5 flex items-center justify-between shadow-sm">
                <div className="flex items-center gap-3">
                    <div className="bg-blue-600 p-2 rounded-xl text-white shadow-sm">
                        <Users className="w-5 h-5" />
                    </div>
                    <div>
                        <h1 className="text-base sm:text-lg font-black text-slate-900 dark:text-white tracking-tight flex items-center gap-1.5 leading-tight m-0">
                            {congregation?.name}
                        </h1>
                        <p className="text-[10px] sm:text-xs text-blue-600 dark:text-blue-400 font-bold uppercase tracking-wider m-0">
                            Reporte Compartido de Precursores
                        </p>
                    </div>
                </div>
            </header>

            {/* MAIN CONTAINER */}
            <div className="max-w-6xl mx-auto px-3 sm:px-4 mt-6">
                {/* PIONEER HOURS GAP REPORT PANEL */}
                <div className="ds-card p-5 sm:p-7 space-y-5">
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-4 gap-4">
                        <div>
                            <h3 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white tracking-tight m-0">Corte de Horas de los Precursores</h3>
                            <p className="text-xs text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider mt-0.5 mb-0">Ordenado por urgencia de horas requeridas</p>
                        </div>
                        
                        {/* MINI FILTER CONTROLS */}
                        <div className="flex flex-wrap items-center gap-2">
                            <button 
                                onClick={() => setFilterType('todos')}
                                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all border cursor-pointer ${
                                    filterType === 'todos' 
                                    ? 'bg-blue-600 border-blue-600 text-white shadow-sm' 
                                    : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
                                }`}
                            >
                                Todos
                            </button>
                            <button 
                                onClick={() => setFilterType('precursor regular')}
                                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all border cursor-pointer ${
                                    filterType === 'precursor regular' 
                                    ? 'bg-blue-600 border-blue-600 text-white shadow-sm' 
                                    : 'bg-blue-50/70 dark:bg-blue-950/40 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 hover:bg-blue-100/70 dark:hover:bg-blue-900/40'
                                }`}
                            >
                                Precursor Reg.
                            </button>
                            <button 
                                onClick={() => setFilterType('precursor especial')}
                                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all border cursor-pointer ${
                                    filterType === 'precursor especial' 
                                    ? 'bg-slate-900 dark:bg-blue-600 border-slate-900 dark:border-blue-600 text-white shadow-sm' 
                                    : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                                }`}
                            >
                                Precursor Esp.
                            </button>
                        </div>
                    </div>

                    {/* SEARCH FIELD */}
                    <div className="relative w-full max-w-md">
                        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4 pointer-events-none" />
                        <input 
                            type="text"
                            placeholder="Buscar precursor..."
                            value={searchTerm}
                            onChange={e => setSearchTerm(e.target.value)}
                            className="ds-input pl-10"
                        />
                    </div>

                    {/* TABLA CON COLUMNAS FIJAS Y ESTILO EDITORIAL AZUL PIZARRA */}
                    <div className="mt-4 space-y-1.5 min-w-0">
                        <div className="flex items-center justify-between px-3 py-1.5 bg-slate-200/80 dark:bg-slate-800/70 rounded-lg border border-slate-300 dark:border-slate-700 text-[11px] text-slate-600 dark:text-slate-300 sm:hidden">
                            <span>Desliza la tabla para ver todas las columnas</span>
                            <ArrowLeftRight className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                        </div>
                        <div className="ds-table-wrap">
                            <table className="ds-table-fixed min-w-[600px] md:min-w-[700px]">
                            <colgroup>
                                <col className="w-[28%]" />
                                <col className="w-[12%]" />
                                <col className="w-[15%]" />
                                <col className="w-[15%]" />
                                <col className="w-[15%]" />
                                <col className="w-[15%]" />
                            </colgroup>
                            <thead>
                                <tr>
                                    <th className="ds-th text-left">Nombre</th>
                                    <th className="ds-th text-center">Rol</th>
                                    <th className="ds-th text-right">Hrs. Hechas</th>
                                    <th className="ds-th text-right">Hrs. Falta</th>
                                    <th className="ds-th text-center">Estado</th>
                                    <th className="ds-th text-center">Acción</th>
                                </tr>
                            </thead>
                            <tbody>
                                {pioneersData.map((row, idx) => {
                                    const stats = row.stats;
                                    if (!stats) return null;
                                    const isLate = !stats.isExempt && stats.diff < 0;
                                    const missingHrs = isLate ? Math.abs(stats.diff).toFixed(1) : '0.0';
                                    
                                    return (
                                        <tr key={idx} className={`transition-colors ${idx % 2 === 1 ? 'bg-slate-100/90 dark:bg-slate-800/25 hover:bg-blue-100/60 dark:hover:bg-slate-800/50' : 'bg-white dark:bg-transparent hover:bg-blue-100/60 dark:hover:bg-slate-800/50'}`}>
                                            <td className="ds-td font-bold text-slate-800 dark:text-slate-100 text-xs truncate" title={row.publisher.nombre_completo || row.publisher.nombre}>
                                                {row.publisher.nombre_completo || row.publisher.nombre}
                                            </td>
                                            <td className="ds-td text-center">
                                                <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider border ${row.role.toLowerCase().includes('especial') ? 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700' : 'bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800'}`}>
                                                    {row.role.toLowerCase().includes('especial') ? 'Esp.' : 'Reg.'}
                                                </span>
                                            </td>
                                            <td className="ds-td text-right font-mono tabular-nums font-bold text-slate-800 dark:text-slate-100">
                                                {stats.actual.toFixed(1)}
                                            </td>
                                            <td className={`ds-td text-right font-mono tabular-nums font-bold ${stats.isExempt ? 'text-teal-600 dark:text-teal-400' : isLate ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'}`}>
                                                {stats.isExempt ? 'Exim.' : isLate ? missingHrs : '0.0'}
                                            </td>
                                            <td className="ds-td text-center">
                                                {stats.isExempt ? (
                                                    <span className="inline-flex items-center bg-teal-50 dark:bg-teal-950/50 text-teal-700 dark:text-teal-300 px-2 py-0.5 rounded text-[10px] font-bold border border-teal-200 dark:border-teal-800">Eximido</span>
                                                ) : isLate ? (
                                                    <span className="inline-flex items-center bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 px-2 py-0.5 rounded text-[10px] font-bold border border-rose-200 dark:border-rose-800">Falta</span>
                                                ) : (
                                                    <span className="inline-flex items-center bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 px-2 py-0.5 rounded text-[10px] font-bold border border-emerald-200 dark:border-emerald-800">Al día</span>
                                                )}
                                            </td>
                                            <td className="ds-td text-center">
                                                <button
                                                    onClick={() => {
                                                        setSelectedPublisher(row.publisher.nombre);
                                                        setIsCardModalOpen(true);
                                                    }}
                                                    className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1 text-blue-600 dark:text-blue-400 hover:text-white hover:bg-blue-600 border border-blue-200 dark:border-blue-800 hover:border-blue-600 rounded-md font-bold text-[11px] transition-colors w-full sm:w-auto cursor-pointer whitespace-nowrap"
                                                >
                                                    <FileText className="w-3 h-3" /> Tarjeta
                                                </button>
                                            </td>
                                        </tr>
                                    );
                                })}
                                
                                {pioneersData.length === 0 && (
                                    <tr>
                                        <td colSpan={6} className="p-8 text-center text-slate-400 dark:text-slate-500">
                                            <div className="flex flex-col gap-2 items-center">
                                                <AlertCircle className="w-8 h-8 text-slate-300 dark:text-slate-600" />
                                                <span className="font-semibold text-sm">No se encontraron precursores con los criterios especificados.</span>
                                            </div>
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                        </div>
                    </div>

                </div>
            </div>

            {/* FULLY RESPONSIVE S-21 CARD MODAL DIALOG - ZERO SIDE SCROLLING */}
            {isCardModalOpen && selectedPublisher && currentPublisherDetails && (
                <div className="fixed inset-0 z-[10000] flex items-center justify-center p-3 sm:p-4 bg-slate-950/65 backdrop-blur-sm overflow-y-auto">
                    <div className="ds-modal-card w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden">
                        
                        {/* Modal Header */}
                        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-800 bg-slate-900 dark:bg-slate-950 text-white">
                            <div className="flex items-center gap-2.5">
                                <div className="bg-blue-500/20 border border-blue-400/30 p-2 rounded-lg text-blue-300 shrink-0">
                                    <FileText className="w-4 h-4" />
                                </div>
                                <div className="text-left">
                                    <h3 className="font-extrabold text-white text-sm sm:text-base leading-tight m-0">Ficha Registro S-21</h3>
                                </div>
                            </div>
                            <button
                                onClick={() => setIsCardModalOpen(false)}
                                className="px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-800 text-slate-200 hover:text-white hover:bg-slate-700 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                            >
                                <X className="w-3.5 h-3.5" />
                                <span>Cerrar</span>
                            </button>
                        </div>
                        
                        {/* Modal Scrollable Body */}
                        <div className="p-4 sm:p-6 overflow-y-auto flex-grow space-y-5 bg-white dark:bg-slate-900">
                            
                            {/* Selector controls in Modal */}
                            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-slate-50 dark:bg-slate-800/60 p-4 rounded-xl border border-slate-200 dark:border-slate-700">
                                 <div className="flex flex-col gap-0.5 text-left">
                                      <span className="text-[10px] text-slate-400 dark:text-slate-400 font-bold uppercase tracking-wider">Hermano Seleccionado</span>
                                      <span className="font-extrabold text-slate-900 dark:text-white text-sm sm:text-base">
                                          {currentPublisherDetails.nombre_completo || currentPublisherDetails.nombre}
                                      </span>
                                 </div>
                                 
                                 <div className="flex items-center gap-2">
                                      <label className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider whitespace-nowrap">Año de Servicio:</label>
                                      <select 
                                          value={selectedServiceYear}
                                          onChange={e => setSelectedServiceYear(Number(e.target.value))}
                                          className="ds-select font-bold text-xs py-1.5"
                                      >
                                          {serviceYears.map((y, idx) => (
                                              <option key={idx} value={y}>
                                                  Año {y}
                                              </option>
                                          ))}
                                      </select>
                                 </div>
                            </div>
                            
                            {/* THE S-21 SHEET DISPLAY */}
                            <div className="border border-slate-300 rounded bg-slate-200 p-2 sm:p-4 overflow-auto touch-pan-x touch-pan-y" style={{ WebkitOverflowScrolling: 'touch', maxHeight: '70vh' }}>
                                 <div 
                                     ref={cardRef} 
                                     className="bg-white text-black p-4 sm:p-8 border-2 border-black mx-auto shadow-sm" 
                                     style={{ fontFamily: 'system-ui, -apple-system, sans-serif', width: '100%', minWidth: '320px', maxWidth: '850px', minHeight: '800px' }}
                                 >
                                     <h2 className="text-center text-[11px] sm:text-lg font-black tracking-widest border-b-2 border-black pb-2 uppercase text-slate-900 leading-tight">
                                         REGISTRO DE PUBLICADOR DE LA CONGREGACIÓN
                                     </h2>
                                     
                                     {/* HEADER INFO S-21 FIELDS */}
                                     <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 sm:gap-y-4 text-xs mt-4 pb-4 border-b border-black text-left">
                                         <div className="flex items-center gap-2">
                                             <span className="font-bold whitespace-nowrap text-slate-700">Nombre:</span>
                                             <span className="border-b border-black flex-grow pb-0.5 font-bold px-2 text-slate-900">{currentPublisherDetails.nombre_completo || currentPublisherDetails.nombre}</span>
                                         </div>
                                         <div className="flex items-center gap-2">
                                             <span className="font-bold whitespace-nowrap text-slate-700">Fecha de nacimiento:</span>
                                             <span className="border-b border-black flex-grow pb-0.5 px-2 text-slate-900">{currentPublisherDetails.fecha_nacimiento || '---'}</span>
                                         </div>
                                         <div className="flex items-center gap-2">
                                             <span className="font-bold whitespace-nowrap text-slate-700">Dirección:</span>
                                             <span className="border-b border-black flex-grow pb-0.5 px-2 text-slate-900 text-ellipsis overflow-hidden">{currentPublisherDetails.direccion || '---'}</span>
                                         </div>
                                         <div className="flex items-center gap-2">
                                             <span className="font-bold whitespace-nowrap text-slate-700">Edad:</span>
                                             <span className="border-b border-black flex-grow pb-0.5 px-2 text-slate-900">{calculateAge(currentPublisherDetails.fecha_nacimiento)}</span>
                                         </div>
                                         <div className="flex items-center gap-2">
                                             <span className="font-bold whitespace-nowrap text-slate-700">Teléfono:</span>
                                             <span className="border-b border-black flex-grow pb-0.5 px-2 text-slate-900">{currentPublisherDetails.telefono_personal || 'Sin registrar'}</span>
                                         </div>
                                         <div className="flex items-center gap-2">
                                             <span className="font-bold whitespace-nowrap text-slate-700">Fecha de bautismo:</span>
                                             <span className="border-b border-black flex-grow pb-0.5 px-2 text-slate-900">{currentPublisherDetails.fecha_bautismo || '---'}</span>
                                         </div>
                                     </div>
                                     
                                     {/* PRIVILEGES */}
                                     <div className="flex flex-wrap items-center mt-3 gap-y-2 gap-x-6 text-[11px] font-bold pb-3 border-b-2 border-black bg-slate-50 p-2.5 rounded-lg border border-slate-200">
                                         <div className="flex items-center gap-1.5">
                                             <span className="font-extrabold uppercase text-slate-500">Nombramiento:</span>
                                             <span className="bg-slate-200 text-slate-800 px-2 py-0.5 rounded text-[10px] border border-slate-300 font-extrabold">
                                                 {currentPublisherRole}
                                             </span>
                                         </div>
                                         {currentPublisherDetails.otras_ovejas && (
                                             <div className="flex items-center gap-1 text-slate-600">
                                                 <span>✓ Otras Ovejas</span>
                                             </div>
                                         )}
                                     </div>
                                     
                                     {/* DESKTOP HIGH FIDELITY TABLE (NOW VISIBLE AND COMPACT ON MOBILE) */}
                                     <div className="overflow-x-auto -mx-4 sm:mx-0 px-4 sm:px-0">
                                         <table className="w-full min-w-[500px] mt-4 border-collapse" style={{ border: '1.5px solid #000' }}>
                                             <thead>
                                                 <tr className="bg-slate-100 font-bold" style={{ borderBottom: '1.5px solid #000' }}>
                                                     <th className="p-2 text-left text-xs uppercase" style={{ borderRight: '1.5px solid #000' }}>Año {selectedServiceYear}</th>
                                                     <th className="p-2 text-center text-[10px] uppercase" style={{ borderRight: '1.5px solid #000' }}>Participó</th>
                                                     <th className="p-2 text-center text-[10px] uppercase" style={{ borderRight: '1.5px solid #000' }}>Estudios</th>
                                                     <th className="p-2 text-center text-[10px] uppercase" style={{ borderRight: '1.5px solid #000' }}>Auxiliar o Especial</th>
                                                     <th className="p-2 text-center text-[10px] uppercase w-[60px]" style={{ borderRight: '1.5px solid #000' }}>Horas</th>
                                                     <th className="p-2 text-left text-[10px] uppercase">Notas</th>
                                                 </tr>
                                             </thead>
                                             <tbody>
                                                 {months.map(m => {
                                                     const targetMonthString = m.key === '09' || m.key === '10' || m.key === '11' || m.key === '12' 
                                                         ? `${selectedServiceYear - 1}-${m.key}` 
                                                         : `${selectedServiceYear}-${m.key}`;

                                                     const isRegularPioneer = Boolean(
                                                        currentPublisherRole?.toLowerCase().includes("precursor regular") || 
                                                        (currentPublisherDetails?.inicio_precursor_mes && !currentPublisherRole?.toLowerCase().includes("especial") && !currentPublisherRole?.toLowerCase().includes("misionero"))
                                                    );
                                                    const startPioneerYm = currentPublisherDetails?.inicio_precursor_mes ? convertToYm(currentPublisherDetails.inicio_precursor_mes) : "";
                                                    const isStartRegularPioneerMonth = isRegularPioneer && Boolean(startPioneerYm && targetMonthString === startPioneerYm);

                                                    const r = serviceYearReports.find(report => {
                                                         const matchesMonth = report.mes?.trim() === targetMonthString;
                                                         const matchesName = report.publicador_nombre 
                                                             ? report.publicador_nombre.trim().toLowerCase() === selectedPublisher.trim().toLowerCase()
                                                             : false;
                                                         return matchesMonth && matchesName;
                                                     });

                                                     let participo = true;
                                                     let notes = '';
                                                     let totalHours = '';
                                                     let studies = '';
                                                     let hasAuxPrecursor = false;

                                                     if (r) {
                                                         if (r.participo !== undefined) {
                                                             participo = r.participo;
                                                         } else if (r.notas) {
                                                             const matchPart = r.notas.match(/\{\{participo:(true|false)\}\}/);
                                                             if (matchPart) {
                                                                 participo = matchPart[1] === 'true';
                                                             }
                                                         }

                                                         hasAuxPrecursor = isReportAuxiliar(r);
                                                         let rawNotes = r.notas || '';
                                                         let he = Number(r.horas_especiales) || 0;
                                                         const matchHe = rawNotes.match(/\{\{horas_especiales:(\d+)\}\}/);
                                                         if (matchHe) {
                                                             he = he || parseInt(matchHe[1], 10);
                                                         }
                                                         const matchHe2 = rawNotes.match(/\{\{he:(\d+)\}\}/);
                                                         if (matchHe2) {
                                                             he = he || parseInt(matchHe2[1], 10);
                                                         }
                                                         notes = cleanNotes(rawNotes);
                                                         if (!notes) {
                                                             notes = '-';
                                                         }

                                                         const h = (Number(r.horas) || 0) + he;
                                                         if (h > 0) totalHours = String(h);

                                                         const s = Number(r.estudios) || 0;
                                                         if (s > 0) studies = String(s);
                                                     } else {
                                                         participo = false;
                                                     }

                                                     return (
                                                         <tr key={m.key} style={{ borderBottom: '1px solid #000' }}>
                                                             <td className="py-1.5 px-2 text-left font-bold capitalize bg-slate-50 text-xs" style={{ borderRight: '1.5px solid #000' }}>{m.name}</td>
                                                             <td className="py-1.5 px-2 text-center" style={{ borderRight: '1.5px solid #000' }}>
                                                                 <input type="checkbox" readOnly checked={participo} className="w-3.5 h-3.5 accent-slate-800" />
                                                             </td>
                                                             <td className="py-1.5 px-2 text-center font-extrabold font-mono text-slate-900 text-xs" style={{ borderRight: '1.5px solid #000' }}>
                                                                 {studies}
                                                             </td>
                                                             <td className="py-1.5 px-2 text-center" style={{ borderRight: '1.5px solid #000' }}>
                                                                 <input type="checkbox" readOnly checked={hasAuxPrecursor || currentPublisherRole.toLowerCase().includes('especial')} className="w-3.5 h-3.5 accent-slate-800" />
                                                             </td>
                                                             <td className="py-1.5 px-2 text-center font-extrabold font-mono text-indigo-700 text-xs" style={{ borderRight: '1.5px solid #000' }}>
                                                                 {totalHours}
                                                             </td>
                                                             <td className="py-1.5 px-2 text-left text-[10px] text-slate-600">
                                                                 {notes}
                                                             </td>
                                                         </tr>
                                                     );
                                                 })}
                                             </tbody>
                                         </table>
                                     </div>
                                     
                                     <div className="mt-5 text-[10px] text-slate-400 font-bold font-mono py-1.5 border-t border-black uppercase tracking-wider flex items-center justify-between">
                                         <span>S-21 - Tarjeta Oficial de Registro</span>
                                     </div>
                                 </div>
                            </div>
                        </div>
                        
                        {/* Modal Footer */}
                        <div className="px-6 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/70 flex justify-end">
                            <button
                                onClick={() => setIsCardModalOpen(false)}
                                className="ds-btn-primary px-6 py-2"
                            >
                                Entendido
                            </button>
                        </div>
                    </div>
                </div>
            )}
            
            {/* FOOTER */}
            <footer className="mt-12 text-center text-slate-400 dark:text-slate-500 text-[11px] max-w-md mx-auto px-6 border-t border-slate-200 dark:border-slate-800 pt-6">
                <p className="font-semibold">{congregation?.name} - Sistema VMT</p>
                <p className="mt-0.5">Publicación de horas y tarjetas analíticas optimizada de forma segura.</p>
            </footer>
        </div>
    );
};

export default SharedPublisherReport;
