import React, { useState, useEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useCongregation } from '../../lib/CongregationContext';
import { DocumentPreviewModal } from './DocumentPreviewModal';
import { printHtmlDocument, downloadHtmlAsPdf, downloadPdfEntriesAsZip, ZipPdfEntry } from './printUtils';
import {
    generateCardPagesArray,
    generateCardsHtml,
    fetchReportsForServiceYear,
    S21Config,
    getSavedS21Config,
    saveS21Config,
    resetS21Config
} from './s21CardGenerator';
import { S21ConfigDrawer } from './S21ConfigDrawer';
import { calculateDefaultServiceYear, getAvailableServiceYears } from './utils';
import {
    Eye,
    Printer,
    Download,
    Loader2,
    X,
    SlidersHorizontal,
    IdCard,
    AlertCircle,
    Layers,
    FileArchive,
    Check,
    Users,
    ChevronDown,
    ChevronUp,
    Search,
    CheckCircle2
} from 'lucide-react';

interface BulkCardsModalProps {
    isOpen: boolean;
    onClose: () => void;
    groups: any[];
    masterPublishers: any[];
    globalMembers: any[];
    defaultServiceYear?: number;
    initialRoleFilter?: string;
    filteredPublisherNames?: string[];
}

type RoleOptionId =
    | 'anciano'
    | 'siervo'
    | 'precursor regular'
    | 'precursor especial'
    | 'precursor auxiliar'
    | 'publicador'
    | 'no_bautizado'
    | 'inactivo';

type ZipGroupingMode = 'per_publisher' | 'per_group';

const ROLE_OPTIONS: Array<{ id: RoleOptionId; label: string }> = [
    { id: 'anciano', label: 'Ancianos' },
    { id: 'siervo', label: 'Siervos M.' },
    { id: 'precursor regular', label: 'P. Regulares' },
    { id: 'precursor especial', label: 'P. Especiales' },
    { id: 'precursor auxiliar', label: 'P. Auxiliares' },
    { id: 'publicador', label: 'Publicadores' },
    { id: 'no_bautizado', label: 'No Bautizados' },
    { id: 'inactivo', label: 'Inactivos' }
];

const sanitizeZipSegment = (raw: string): string => {
    return (raw || 'Sin_Nombre')
        .trim()
        .replace(/[\\/:*?"<>|]/g, '_')
        .replace(/\s+/g, '_');
};

export const BulkCardsModal: React.FC<BulkCardsModalProps> = ({
    isOpen,
    onClose,
    groups,
    masterPublishers,
    globalMembers,
    defaultServiceYear = calculateDefaultServiceYear(),
    initialRoleFilter = 'todos',
    filteredPublisherNames
}) => {
    const { currentCongregation } = useCongregation();

    // Multi-select state
    const [useScreenFilterOnly, setUseScreenFilterOnly] = useState<boolean>(false);
    const [selectedGroupIds, setSelectedGroupIds] = useState<string[]>([]); // empty = Todos los grupos
    const [selectedRoles, setSelectedRoles] = useState<RoleOptionId[]>([]); // empty = Todos los nombramientos
    const [selectedYears, setSelectedYears] = useState<number[]>([defaultServiceYear]);
    const [excludedNames, setExcludedNames] = useState<Set<string>>(new Set());

    // Individual publisher picker UI
    const [showPublisherPicker, setShowPublisherPicker] = useState<boolean>(false);
    const [pickerSearch, setPickerSearch] = useState<string>('');

    // Output formatting & ZIP mode
    const [cardsPerPage, setCardsPerPage] = useState<'2' | '1'>('2');
    const [zipMode, setZipMode] = useState<ZipGroupingMode>('per_publisher');

    // Operation state
    const [isGenerating, setIsGenerating] = useState<boolean>(false);
    const [activeAction, setActiveAction] = useState<'preview' | 'print' | 'pdf' | 'zip' | null>(null);
    const [statusMessage, setStatusMessage] = useState<string>('');
    const [zipProgress, setZipProgress] = useState<{ current: number; total: number; detail: string } | null>(null);
    const [successMessage, setSuccessMessage] = useState<string | null>(null);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);
    const cancelSignalRef = useRef<{ cancelled: boolean }>({ cancelled: false });

    // Design config & preview
    const [showParamDrawer, setShowParamDrawer] = useState<boolean>(false);
    const [s21Config, setS21Config] = useState<S21Config>(() => getSavedS21Config(cardsPerPage === '2'));
    const [previewModalData, setPreviewModalData] = useState<{
        isOpen: boolean;
        pages: string[];
        title: string;
        fileName: string;
        layoutLabel: string;
    } | null>(null);

    useEffect(() => {
        setS21Config(getSavedS21Config(cardsPerPage === '2'));
    }, [cardsPerPage]);

    // Initialize smart defaults from screen context whenever modal opens
    useEffect(() => {
        if (!isOpen) return;

        setErrorMessage(null);
        setSuccessMessage(null);
        setStatusMessage('');
        setZipProgress(null);
        setExcludedNames(new Set());
        setPickerSearch('');
        setShowPublisherPicker(false);

        const targetYear = defaultServiceYear || calculateDefaultServiceYear();
        setSelectedYears([targetYear]);

        const roleIds = ROLE_OPTIONS.map(r => r.id) as string[];
        if (initialRoleFilter && initialRoleFilter.startsWith('grupo:')) {
            const gid = initialRoleFilter.replace('grupo:', '');
            setSelectedGroupIds([gid]);
            setSelectedRoles([]);
            setUseScreenFilterOnly(false);
        } else if (initialRoleFilter && roleIds.includes(initialRoleFilter)) {
            setSelectedRoles([initialRoleFilter as RoleOptionId]);
            setSelectedGroupIds([]);
            setUseScreenFilterOnly(false);
        } else if (filteredPublisherNames && filteredPublisherNames.length > 0 && filteredPublisherNames.length < masterPublishers.length) {
            setSelectedGroupIds([]);
            setSelectedRoles([]);
            setUseScreenFilterOnly(true);
        } else {
            setSelectedGroupIds([]);
            setSelectedRoles([]);
            setUseScreenFilterOnly(false);
        }
    }, [isOpen, initialRoleFilter, filteredPublisherNames, defaultServiceYear, masterPublishers.length]);

    const nonStudents = useMemo(
        () => masterPublishers.filter(p => p.clasificacion_vmt !== 'estudiante_vmt'),
        [masterPublishers]
    );

    const memberMap = useMemo(() => {
        const map = new Map<string, any>();
        globalMembers.forEach(gm => {
            if (gm.publicador_nombre) {
                map.set(gm.publicador_nombre.trim().toLowerCase(), gm);
            }
        });
        return map;
    }, [globalMembers]);

    const groupNameMap = useMemo(() => {
        const map = new Map<string, string>();
        groups.forEach(g => map.set(String(g.id), g.nombre));
        return map;
    }, [groups]);

    const getPublisherGroupKey = (pub: any): string => {
        const memberRow = memberMap.get((pub.nombre || '').trim().toLowerCase());
        if (!memberRow) return 'unassigned';
        const gName = groupNameMap.get(String(memberRow.grupo_id)) || '';
        if (/sacad/i.test(gName)) return 'sacado';
        return String(memberRow.grupo_id);
    };

    const getPublisherGroupLabel = (pub: any): string => {
        const memberRow = memberMap.get((pub.nombre || '').trim().toLowerCase());
        if (!memberRow) return 'Sin Grupo';
        return groupNameMap.get(String(memberRow.grupo_id)) || 'Sin Grupo';
    };

    const matchesRoleId = (pub: any, roleId: RoleOptionId): boolean => {
        const memberRow = memberMap.get((pub.nombre || '').trim().toLowerCase());
        const role = (memberRow?.rol || pub.rol || 'Publicador').toLowerCase();
        const isUnbaptized = pub.clasificacion_vmt === 'no_bautizado' || role.includes('no bautizado');
        const isInactive = role.includes('inactivo');
        const isElder = role.includes('anciano');
        const isMs = role.includes('siervo ministerial') || role.includes('siervo');
        const isReg = role.includes('precursor regular');
        const isEsp = role.includes('precursor especial');
        const isAux = role.includes('precursor auxiliar');

        if (roleId === 'anciano') return isElder;
        if (roleId === 'siervo') return isMs;
        if (roleId === 'precursor regular') return isReg;
        if (roleId === 'precursor especial') return isEsp;
        if (roleId === 'precursor auxiliar') return isAux;
        if (roleId === 'no_bautizado') return isUnbaptized;
        if (roleId === 'inactivo') return isInactive;
        if (roleId === 'publicador') {
            return !isUnbaptized && !isInactive && !isElder && !isMs && !isReg && !isEsp && !isAux;
        }
        return false;
    };

    const roleCounts = useMemo(() => {
        const counts: Record<RoleOptionId, number> = {
            'anciano': 0,
            'siervo': 0,
            'precursor regular': 0,
            'precursor especial': 0,
            'precursor auxiliar': 0,
            'publicador': 0,
            'no_bautizado': 0,
            'inactivo': 0
        };
        nonStudents.forEach(p => {
            ROLE_OPTIONS.forEach(opt => {
                if (matchesRoleId(p, opt.id)) counts[opt.id] += 1;
            });
        });
        return counts;
    }, [nonStudents, memberMap]);

    const groupOptions = useMemo(() => {
        const list: Array<{ id: string; label: string; count: number; isSacado?: boolean }> = [];
        groups.forEach(g => {
            const gid = String(g.id);
            const isSacado = /sacad/i.test(g.nombre || '');
            const count = nonStudents.filter(p => {
                const m = memberMap.get((p.nombre || '').trim().toLowerCase());
                return m && String(m.grupo_id) === gid;
            }).length;
            list.push({ id: gid, label: g.nombre, count, isSacado });
        });
        const unassignedCount = nonStudents.filter(p => !memberMap.has((p.nombre || '').trim().toLowerCase())).length;
        if (unassignedCount > 0) {
            list.push({ id: 'unassigned', label: 'Sin Grupo', count: unassignedCount });
        }
        return list;
    }, [groups, nonStudents, memberMap]);

    // Publishers matching group + role + screen filter
    const matchedPublishers = useMemo(() => {
        if (useScreenFilterOnly && filteredPublisherNames && filteredPublisherNames.length > 0) {
            const screenSet = new Set(filteredPublisherNames.map(n => n.trim().toLowerCase()));
            return nonStudents.filter(p => screenSet.has((p.nombre || '').trim().toLowerCase()));
        }

        return nonStudents.filter(p => {
            if (selectedGroupIds.length > 0) {
                const gKey = getPublisherGroupKey(p);
                const memberRow = memberMap.get((p.nombre || '').trim().toLowerCase());
                const rawGroupId = memberRow ? String(memberRow.grupo_id) : 'unassigned';
                if (!selectedGroupIds.includes(rawGroupId) && !selectedGroupIds.includes(gKey)) {
                    return false;
                }
            }

            if (selectedRoles.length > 0) {
                const matchesAny = selectedRoles.some(rId => matchesRoleId(p, rId));
                if (!matchesAny) return false;
            }

            return true;
        });
    }, [useScreenFilterOnly, filteredPublisherNames, nonStudents, selectedGroupIds, selectedRoles, memberMap, groupNameMap]);

    // Publishers actually selected for output (after individual checkboxes)
    const activeFilteredList = useMemo(() => {
        if (excludedNames.size === 0) return matchedPublishers;
        return matchedPublishers.filter(p => !excludedNames.has((p.nombre || '').trim().toLowerCase()));
    }, [matchedPublishers, excludedNames]);

    const pickerVisiblePublishers = useMemo(() => {
        const q = pickerSearch.trim().toLowerCase();
        if (!q) return matchedPublishers;
        return matchedPublishers.filter(p =>
            (p.nombre_completo || p.nombre || '').toLowerCase().includes(q)
        );
    }, [matchedPublishers, pickerSearch]);

    const availableYears = useMemo(
        () => getAvailableServiceYears(defaultServiceYear),
        [defaultServiceYear]
    );

    if (!isOpen) return null;

    const toggleGroupId = (gid: string) => {
        setUseScreenFilterOnly(false);
        setExcludedNames(new Set());
        setSelectedGroupIds(prev =>
            prev.includes(gid) ? prev.filter(id => id !== gid) : [...prev, gid]
        );
    };

    const toggleRoleId = (roleId: RoleOptionId) => {
        setUseScreenFilterOnly(false);
        setExcludedNames(new Set());
        setSelectedRoles(prev =>
            prev.includes(roleId) ? prev.filter(id => id !== roleId) : [...prev, roleId]
        );
    };

    const toggleYear = (year: number) => {
        setSelectedYears(prev => {
            if (prev.includes(year)) {
                if (prev.length === 1) return prev; // Al menos 1 año debe quedar activo
                return prev.filter(y => y !== year);
            }
            return [...prev, year].sort((a, b) => a - b);
        });
    };

    const togglePublisherIncluded = (name: string) => {
        const key = name.trim().toLowerCase();
        setExcludedNames(prev => {
            const next = new Set(prev);
            if (next.has(key)) next.delete(key);
            else next.add(key);
            return next;
        });
    };

    const selectAllMatched = () => setExcludedNames(new Set());

    const deselectAllMatched = () => {
        const next = new Set<string>();
        matchedPublishers.forEach(p => next.add((p.nombre || '').trim().toLowerCase()));
        setExcludedNames(next);
    };

    const getDocumentInfo = () => {
        const groupSlug = selectedGroupIds.length === 0
            ? 'Todos_Grupos'
            : selectedGroupIds.length === 1
                ? sanitizeZipSegment(groupOptions.find(g => g.id === selectedGroupIds[0])?.label || 'Grupo')
                : `${selectedGroupIds.length}_Grupos`;

        const roleSlug = useScreenFilterOnly
            ? 'Seleccion_Pantalla'
            : selectedRoles.length === 0
                ? 'General'
                : selectedRoles.length === 1
                    ? sanitizeZipSegment(ROLE_OPTIONS.find(r => r.id === selectedRoles[0])?.label || 'Filtro')
                    : `${selectedRoles.length}_Categorias`;

        const sortedYears = [...selectedYears].sort((a, b) => a - b);
        const yearSlug = sortedYears.length === 1 ? String(sortedYears[0]) : `${sortedYears[0]}-${sortedYears[sortedYears.length - 1]}`;
        const layoutSlug = cardsPerPage === '2' ? '2en1' : '1en1';

        const baseSlug = `Tarjetas_S21_${roleSlug}_${groupSlug}_${yearSlug}`;
        const fileName = `${baseSlug}_${layoutSlug}.pdf`;
        const zipFileName = `${baseSlug}.zip`;
        const title = `Tarjetas S-21 (${cardsPerPage === '2' ? 'Formato 2 en 1' : 'Formato Individual'}) - ${sortedYears.join(', ')}`;

        return { groupSlug, roleSlug, yearSlug, layoutSlug, fileName, zipFileName, title };
    };

    const fetchReportsByYearMap = async (): Promise<Record<number, any[]>> => {
        const entries = await Promise.all(
            selectedYears.map(async yr => {
                const rows = await fetchReportsForServiceYear(yr, currentCongregation?.id);
                return [yr, rows || []] as const;
            })
        );
        const map: Record<number, any[]> = {};
        entries.forEach(([yr, rows]) => {
            map[yr] = rows;
        });
        return map;
    };

    const handleRegeneratePreviewPages = async (customConfig: S21Config) => {
        const reportsByYear = await fetchReportsByYearMap();
        const sortedYears = [...selectedYears].sort((a, b) => a - b);
        const pages: string[] = [];
        sortedYears.forEach(yr => {
            pages.push(...generateCardPagesArray(activeFilteredList, reportsByYear[yr] || [], globalMembers, cardsPerPage, yr, customConfig));
        });
        return pages;
    };

    const handleOpenPreview = async () => {
        setErrorMessage(null);
        setSuccessMessage(null);
        if (activeFilteredList.length === 0) {
            setErrorMessage('Selecciona al menos un publicador para previsualizar.');
            return;
        }

        setIsGenerating(true);
        setActiveAction('preview');
        setStatusMessage('Cargando datos para previsualización...');
        try {
            const reportsByYear = await fetchReportsByYearMap();
            const sortedYears = [...selectedYears].sort((a, b) => a - b);
            const pages: string[] = [];
            sortedYears.forEach(yr => {
                pages.push(...generateCardPagesArray(activeFilteredList, reportsByYear[yr] || [], globalMembers, cardsPerPage, yr, s21Config));
            });
            const { fileName, title } = getDocumentInfo();

            setPreviewModalData({
                isOpen: true,
                pages,
                title,
                fileName,
                layoutLabel: cardsPerPage === '2' ? '2 por Hoja A4' : '1 por Hoja A4'
            });
        } catch (err) {
            console.error('Error loading preview:', err);
            setErrorMessage('Error al cargar la vista previa. Intente de nuevo.');
        } finally {
            setIsGenerating(false);
            setActiveAction(null);
            setStatusMessage('');
        }
    };

    const handleGeneratePdf = async () => {
        setErrorMessage(null);
        setSuccessMessage(null);
        if (activeFilteredList.length === 0) {
            setErrorMessage('Selecciona al menos un publicador para generar el PDF.');
            return;
        }

        setIsGenerating(true);
        setActiveAction('pdf');
        setStatusMessage('Obteniendo informes del año de servicio...');

        try {
            const reportsByYear = await fetchReportsByYearMap();
            setStatusMessage('Renderizando páginas PDF de alta calidad...');

            const sortedYears = [...selectedYears].sort((a, b) => a - b);
            const combinedHtml = sortedYears
                .map(yr => generateCardsHtml(activeFilteredList, reportsByYear[yr] || [], globalMembers, cardsPerPage, yr, s21Config))
                .join('');
            const { fileName } = getDocumentInfo();

            await downloadHtmlAsPdf(combinedHtml, fileName, (msg) => setStatusMessage(msg));

            setSuccessMessage(`PDF descargado (${activeFilteredList.length} ${activeFilteredList.length === 1 ? 'tarjeta' : 'tarjetas'}).`);
            setStatusMessage('');
        } catch (err) {
            console.error('Error in bulk card generation:', err);
            setErrorMessage('Ocurrió un error al generar las tarjetas en PDF. Intente nuevamente.');
            setStatusMessage('');
        } finally {
            setIsGenerating(false);
            setActiveAction(null);
        }
    };

    const handleGenerateZip = async () => {
        setErrorMessage(null);
        setSuccessMessage(null);
        if (activeFilteredList.length === 0) {
            setErrorMessage('Selecciona al menos un publicador para descargar en ZIP.');
            return;
        }

        cancelSignalRef.current = { cancelled: false };
        setIsGenerating(true);
        setActiveAction('zip');
        setStatusMessage('Consultando informes para empaquetado ZIP...');
        setZipProgress(null);

        try {
            const reportsByYear = await fetchReportsByYearMap();
            const sortedYears = [...selectedYears].sort((a, b) => a - b);
            const includeYearFolder = sortedYears.length > 1;
            const entries: ZipPdfEntry[] = [];
            const usedPaths = new Set<string>();

            const registerUniquePath = (desiredPath: string): string => {
                if (!usedPaths.has(desiredPath)) {
                    usedPaths.add(desiredPath);
                    return desiredPath;
                }
                const dotIdx = desiredPath.lastIndexOf('.');
                const base = dotIdx >= 0 ? desiredPath.slice(0, dotIdx) : desiredPath;
                const ext = dotIdx >= 0 ? desiredPath.slice(dotIdx) : '';
                let n = 2;
                while (usedPaths.has(`${base}_${n}${ext}`)) n += 1;
                const unique = `${base}_${n}${ext}`;
                usedPaths.add(unique);
                return unique;
            };

            if (zipMode === 'per_publisher') {
                const individualConfig = cardsPerPage === '1' ? s21Config : getSavedS21Config(false);
                sortedYears.forEach(yr => {
                    const reportsData = reportsByYear[yr] || [];
                    activeFilteredList.forEach(pub => {
                        const groupFolder = sanitizeZipSegment(getPublisherGroupLabel(pub));
                        const pubDisplay = pub.nombre_completo || pub.nombre || 'Publicador';
                        const pubFile = `${sanitizeZipSegment(pubDisplay)}_S21_${yr}.pdf`;
                        const pathPrefix = includeYearFolder ? `Año_${yr}/${groupFolder}` : groupFolder;
                        const path = registerUniquePath(`${pathPrefix}/${pubFile}`);
                        const htmlContent = generateCardsHtml([pub], reportsData, globalMembers, '1', yr, individualConfig);

                        entries.push({
                            path,
                            label: `${pubDisplay} (${yr})`,
                            htmlContent
                        });
                    });
                });
            } else {
                // 1 PDF por Grupo seleccionado
                const byGroup = new Map<string, { label: string; pubs: any[] }>();
                activeFilteredList.forEach(pub => {
                    const gLabel = getPublisherGroupLabel(pub);
                    const gKey = getPublisherGroupKey(pub);
                    if (!byGroup.has(gKey)) {
                        byGroup.set(gKey, { label: gLabel, pubs: [] });
                    }
                    byGroup.get(gKey)!.pubs.push(pub);
                });

                sortedYears.forEach(yr => {
                    const reportsData = reportsByYear[yr] || [];
                    Array.from(byGroup.values()).forEach(({ label, pubs }) => {
                        const gSlug = sanitizeZipSegment(label);
                        const fileName = `${gSlug}_S21_${yr}_${cardsPerPage === '2' ? '2en1' : '1en1'}.pdf`;
                        const path = registerUniquePath(includeYearFolder ? `Año_${yr}/${fileName}` : fileName);
                        const htmlContent = generateCardsHtml(pubs, reportsData, globalMembers, cardsPerPage, yr, s21Config);

                        entries.push({
                            path,
                            label: `${label} (${pubs.length} tarj. · ${yr})`,
                            htmlContent
                        });
                    });
                });
            }

            const { zipFileName } = getDocumentInfo();
            setStatusMessage('');
            const completed = await downloadPdfEntriesAsZip(
                entries,
                zipFileName,
                (current, total, detail) => {
                    setZipProgress({ current, total, detail });
                },
                cancelSignalRef.current
            );

            if (completed) {
                setSuccessMessage(`ZIP descargado con ${entries.length} ${entries.length === 1 ? 'archivo PDF' : 'archivos PDF'}.`);
            } else {
                setErrorMessage('Descarga ZIP cancelada por el usuario.');
            }
        } catch (err) {
            console.error('Error generating ZIP:', err);
            setErrorMessage('Ocurrió un error al generar el archivo ZIP. Intente nuevamente.');
        } finally {
            setIsGenerating(false);
            setActiveAction(null);
            setStatusMessage('');
            setZipProgress(null);
        }
    };

    const handlePrintDirect = async () => {
        setErrorMessage(null);
        setSuccessMessage(null);
        if (activeFilteredList.length === 0) {
            setErrorMessage('Selecciona al menos un publicador para imprimir.');
            return;
        }

        setIsGenerating(true);
        setActiveAction('print');
        setStatusMessage('Preparando vista de impresión...');

        try {
            const reportsByYear = await fetchReportsByYearMap();
            const sortedYears = [...selectedYears].sort((a, b) => a - b);
            const combinedHtml = sortedYears
                .map(yr => generateCardsHtml(activeFilteredList, reportsByYear[yr] || [], globalMembers, cardsPerPage, yr, s21Config))
                .join('');
            const { title } = getDocumentInfo();

            printHtmlDocument(combinedHtml, title);

            setTimeout(() => {
                setIsGenerating(false);
                setActiveAction(null);
                setStatusMessage('');
            }, 900);
        } catch (e) {
            console.error('Error direct print:', e);
            setErrorMessage('Ocurrió un error al preparar la impresión.');
            setIsGenerating(false);
            setActiveAction(null);
            setStatusMessage('');
        }
    };

    const handleCancelZip = () => {
        cancelSignalRef.current.cancelled = true;
    };

    const activeCount = activeFilteredList.length;
    const totalCardsCount = activeCount * selectedYears.length;
    const cardsPerSheet = cardsPerPage === '2' ? 2 : 1;
    const totalSheetsCount = Math.ceil(activeCount / cardsPerSheet) * selectedYears.length;

    const modalContent = (
        <div
            className="fixed inset-0 z-[9999] bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-2.5 sm:p-4 overflow-y-auto"
            onClick={() => { if (!isGenerating) onClose(); }}
        >
            <div
                onClick={e => e.stopPropagation()}
                className="ds-modal-card max-w-3xl w-full max-h-[94dvh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200 my-auto"
            >
                {/* Modal Header */}
                <div className="px-4 sm:px-5 py-3.5 bg-slate-900 dark:bg-slate-950 text-white flex items-center justify-between border-b border-slate-800 shrink-0">
                    <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-xl bg-blue-500/20 border border-blue-400/30 flex items-center justify-center text-blue-300 shrink-0">
                            <Layers className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                            <h3 className="font-extrabold text-sm sm:text-base text-white truncate">
                                Opciones y Descarga S-21
                            </h3>
                            <p className="text-[11px] text-slate-300 truncate">
                                Selección múltiple de grupos, nombramientos, años y descarga en PDF o ZIP
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={isGenerating}
                        className="text-slate-400 hover:text-white p-1.5 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-40 shrink-0"
                        aria-label="Cerrar"
                    >
                        <X className="w-4 h-4" />
                    </button>
                </div>

                {/* Modal Scrollable Body */}
                <div className="p-4 sm:p-5 space-y-4 overflow-y-auto flex-1">
                    {errorMessage && (
                        <div className="p-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 rounded-xl text-xs font-semibold text-rose-700 dark:text-rose-300 flex items-center gap-2">
                            <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
                            <span>{errorMessage}</span>
                        </div>
                    )}

                    {successMessage && (
                        <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-xl text-xs font-semibold text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
                            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-500" />
                            <span>{successMessage}</span>
                        </div>
                    )}

                    {/* Quick Switch when opened from a filtered list */}
                    {filteredPublisherNames && filteredPublisherNames.length > 0 && filteredPublisherNames.length < nonStudents.length && (
                        <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                            <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                                Origen de selección:
                            </span>
                            <div className="inline-flex items-center p-0.5 rounded-lg bg-slate-200/70 dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                                <button
                                    type="button"
                                    disabled={isGenerating}
                                    onClick={() => { setUseScreenFilterOnly(false); setExcludedNames(new Set()); }}
                                    className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                                        !useScreenFilterOnly
                                            ? 'bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-300 shadow-sm'
                                            : 'text-slate-600 dark:text-slate-400'
                                    }`}
                                >
                                    Selección múltiple
                                </button>
                                <button
                                    type="button"
                                    disabled={isGenerating}
                                    onClick={() => { setUseScreenFilterOnly(true); setExcludedNames(new Set()); }}
                                    className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                                        useScreenFilterOnly
                                            ? 'bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-300 shadow-sm'
                                            : 'text-slate-600 dark:text-slate-400'
                                    }`}
                                >
                                    Filtro en pantalla ({filteredPublisherNames.length})
                                </button>
                            </div>
                        </div>
                    )}

                    {/* 1 & 2. Multi-select Service Groups & Appointments in 2 balanced columns on PC */}
                    <div className="ds-form-grid">
                        {/* 1. Multi-select Service Groups */}
                        <div className="ds-card p-3.5 space-y-2 bg-slate-50/70 dark:bg-slate-800/35">
                            <div className="flex items-center justify-between gap-2">
                                <label className="ds-label m-0">
                                    Grupos de Servicio (multi-selección)
                                </label>
                                <div className="flex items-center gap-2">
                                    <span className="text-[11px] font-mono tabular-nums font-bold text-blue-600 dark:text-blue-400">
                                        {useScreenFilterOnly
                                            ? 'Pantalla'
                                            : selectedGroupIds.length === 0
                                                ? 'Todos'
                                                : `${selectedGroupIds.length} sel.`}
                                    </span>
                                    {selectedGroupIds.length > 0 && (
                                        <button
                                            type="button"
                                            disabled={isGenerating}
                                            onClick={() => { setSelectedGroupIds([]); setExcludedNames(new Set()); }}
                                            className="text-[11px] font-bold text-slate-500 hover:text-blue-600 dark:text-slate-400 cursor-pointer"
                                        >
                                            Todos
                                        </button>
                                    )}
                                </div>
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                                <button
                                    type="button"
                                    disabled={isGenerating}
                                    onClick={() => { setUseScreenFilterOnly(false); setSelectedGroupIds([]); setExcludedNames(new Set()); }}
                                    className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                                        !useScreenFilterOnly && selectedGroupIds.length === 0
                                            ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                                            : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-blue-400'
                                    }`}
                                >
                                    {!useScreenFilterOnly && selectedGroupIds.length === 0 && <Check className="w-3 h-3" />}
                                    <span>Todos ({nonStudents.length})</span>
                                </button>
                                {groupOptions.map(g => {
                                    const isChecked = !useScreenFilterOnly && selectedGroupIds.includes(g.id);
                                    return (
                                        <button
                                            key={g.id}
                                            type="button"
                                            disabled={isGenerating}
                                            onClick={() => toggleGroupId(g.id)}
                                            className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                                                isChecked
                                                    ? g.isSacado
                                                        ? 'bg-rose-600 text-white border-rose-600 shadow-sm'
                                                        : 'bg-blue-600 text-white border-blue-600 shadow-sm'
                                                    : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-blue-400'
                                            }`}
                                        >
                                            {isChecked && <Check className="w-3 h-3 shrink-0" />}
                                            <span className="truncate max-w-[130px]">{g.label}</span>
                                            <span className={`font-mono tabular-nums text-[10px] ${isChecked ? 'text-blue-100' : 'text-slate-400'}`}>
                                                {g.count}
                                            </span>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        {/* 2. Multi-select Appointments / Roles */}
                        <div className="ds-card p-3.5 space-y-2 bg-slate-50/70 dark:bg-slate-800/35">
                            <div className="flex items-center justify-between gap-2">
                                <label className="ds-label m-0">
                                    Nombramiento / Estado
                                </label>
                                <div className="flex items-center gap-2">
                                    <span className="text-[11px] font-mono tabular-nums font-bold text-blue-600 dark:text-blue-400">
                                        {useScreenFilterOnly
                                            ? 'Pantalla'
                                            : selectedRoles.length === 0
                                                ? 'Todos'
                                                : `${selectedRoles.length} sel.`}
                                    </span>
                                    {selectedRoles.length > 0 && (
                                        <button
                                            type="button"
                                            disabled={isGenerating}
                                            onClick={() => { setSelectedRoles([]); setExcludedNames(new Set()); }}
                                            className="text-[11px] font-bold text-slate-500 hover:text-blue-600 dark:text-slate-400 cursor-pointer"
                                        >
                                            Limpiar
                                        </button>
                                    )}
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-1.5">
                                {ROLE_OPTIONS.map(opt => {
                                    const isChecked = !useScreenFilterOnly && selectedRoles.includes(opt.id);
                                    return (
                                        <button
                                            key={opt.id}
                                            type="button"
                                            disabled={isGenerating}
                                            onClick={() => toggleRoleId(opt.id)}
                                            className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border flex items-center justify-between gap-1.5 transition-colors cursor-pointer ${
                                                isChecked
                                                    ? 'bg-slate-900 dark:bg-blue-600 text-white border-slate-900 dark:border-blue-600 shadow-sm'
                                                    : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-blue-400'
                                            }`}
                                        >
                                            <span className="flex items-center gap-1.5 min-w-0">
                                                <span className={`w-3.5 h-3.5 rounded flex items-center justify-center border shrink-0 ${
                                                    isChecked
                                                        ? 'bg-white/20 border-white/50 text-white'
                                                        : 'border-slate-300 dark:border-slate-600'
                                                }`}>
                                                    {isChecked && <Check className="w-2.5 h-2.5" />}
                                                </span>
                                                <span className="truncate">{opt.label}</span>
                                            </span>
                                            <span className={`font-mono tabular-nums text-[10px] shrink-0 ${isChecked ? 'text-slate-200' : 'text-slate-400'}`}>
                                                {roleCounts[opt.id]}
                                            </span>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    </div>

                    {/* 3. Expandable Individual Publisher Checklist */}
                    <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 overflow-hidden">
                        <button
                            type="button"
                            onClick={() => setShowPublisherPicker(prev => !prev)}
                            className="w-full px-3 py-2 flex items-center justify-between gap-2 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100/70 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                        >
                            <span className="flex items-center gap-2 min-w-0">
                                <Users className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                                <span className="truncate">
                                    Elegir publicadores específicos ({activeCount} de {matchedPublishers.length})
                                </span>
                            </span>
                            {showPublisherPicker ? <ChevronUp className="w-4 h-4 shrink-0" /> : <ChevronDown className="w-4 h-4 shrink-0" />}
                        </button>

                        {showPublisherPicker && (
                            <div className="border-t border-slate-200 dark:border-slate-700 p-2.5 space-y-2 bg-white dark:bg-slate-900">
                                <div className="flex flex-wrap items-center gap-2">
                                    <div className="relative flex-1 min-w-[160px]">
                                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                                        <input
                                            type="text"
                                            value={pickerSearch}
                                            onChange={e => setPickerSearch(e.target.value)}
                                            placeholder="Filtrar nombre..."
                                            className="ds-input h-8 pl-8 pr-7 text-xs"
                                        />
                                        {pickerSearch && (
                                            <button
                                                type="button"
                                                onClick={() => setPickerSearch('')}
                                                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                                            >
                                                <X className="w-3 h-3" />
                                            </button>
                                        )}
                                    </div>
                                    <div className="flex items-center gap-1.5">
                                        <button
                                            type="button"
                                            disabled={isGenerating}
                                            onClick={selectAllMatched}
                                            className="px-2.5 py-1 rounded-md text-[11px] font-bold bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 hover:bg-blue-100 cursor-pointer"
                                        >
                                            Todos
                                        </button>
                                        <button
                                            type="button"
                                            disabled={isGenerating}
                                            onClick={deselectAllMatched}
                                            className="px-2.5 py-1 rounded-md text-[11px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-200 cursor-pointer"
                                        >
                                            Ninguno
                                        </button>
                                    </div>
                                </div>

                                <div className="max-h-44 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg">
                                    {pickerVisiblePublishers.map(pub => {
                                        const key = (pub.nombre || '').trim().toLowerCase();
                                        const isSelected = !excludedNames.has(key);
                                        const gLabel = getPublisherGroupLabel(pub);
                                        return (
                                            <label
                                                key={pub.id || pub.nombre}
                                                className="px-2.5 py-1.5 flex items-center justify-between gap-2 text-xs hover:bg-slate-50 dark:hover:bg-slate-800/60 cursor-pointer select-none"
                                            >
                                                <span className="flex items-center gap-2 min-w-0">
                                                    <input
                                                        type="checkbox"
                                                        checked={isSelected}
                                                        disabled={isGenerating}
                                                        onChange={() => togglePublisherIncluded(pub.nombre)}
                                                        className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                                                    />
                                                    <span className="font-semibold text-slate-800 dark:text-slate-100 truncate">
                                                        {pub.nombre_completo || pub.nombre}
                                                    </span>
                                                </span>
                                                <span className="text-[10px] font-semibold text-slate-400 shrink-0">
                                                    {gLabel}
                                                </span>
                                            </label>
                                        );
                                    })}
                                    {pickerVisiblePublishers.length === 0 && (
                                        <div className="p-4 text-center text-xs text-slate-400">
                                            No hay publicadores que coincidan.
                                        </div>
                                    )}
                                </div>
                            </div>
                        )}
                    </div>

                    {/* 4. Service Years (Multi-select) & PDF Layout */}
                    <div className="ds-form-grid">
                        <div className="ds-card p-3.5 space-y-2 bg-slate-50/70 dark:bg-slate-800/35">
                            <div className="flex items-center justify-between">
                                <label className="ds-label m-0">
                                    Años de Servicio (multi-año)
                                </label>
                                <span className="text-[11px] font-mono tabular-nums font-bold text-slate-500">
                                    {selectedYears.length} {selectedYears.length === 1 ? 'año' : 'años'}
                                </span>
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                                {availableYears.map(yr => {
                                    const active = selectedYears.includes(yr);
                                    return (
                                        <button
                                            key={yr}
                                            type="button"
                                            disabled={isGenerating}
                                            onClick={() => toggleYear(yr)}
                                            className={`px-2.5 py-1.5 rounded-lg text-xs font-mono tabular-nums font-bold border inline-flex items-center gap-1 transition-colors cursor-pointer ${
                                                active
                                                    ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                                                    : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-emerald-400'
                                            }`}
                                        >
                                            {active && <Check className="w-3 h-3" />}
                                            <span>{yr}</span>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        <div className="ds-card p-3.5 space-y-2 bg-slate-50/70 dark:bg-slate-800/35">
                            <label className="ds-label m-0 block">
                                Distribución en Hoja A4
                            </label>
                            <div className="relative">
                                <select
                                    value={cardsPerPage}
                                    onChange={(e) => setCardsPerPage(e.target.value as '2' | '1')}
                                    disabled={isGenerating}
                                    className="ds-select w-full h-9 text-xs font-semibold pr-7"
                                >
                                    <option value="2">2 Tarjetas por Hoja A4 (2 en 1)</option>
                                    <option value="1">1 Tarjeta por Hoja A4</option>
                                </select>
                                <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                            </div>
                        </div>
                    </div>

                    {/* 5. ZIP Organization Mode */}
                    <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-800/45 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                                <FileArchive className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                                <span>Organización dentro del ZIP</span>
                            </span>
                            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                                {zipMode === 'per_publisher' ? 'Carpeta por grupo · PDF individual' : '1 archivo PDF por cada grupo'}
                            </span>
                        </div>
                        <div className="ds-form-grid">
                            <button
                                type="button"
                                disabled={isGenerating}
                                onClick={() => setZipMode('per_publisher')}
                                className={`px-3 py-2 rounded-lg text-xs font-bold border text-left transition-colors cursor-pointer ${
                                    zipMode === 'per_publisher'
                                        ? 'bg-slate-900 dark:bg-blue-600 text-white border-slate-900 dark:border-blue-600 shadow-sm'
                                        : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-blue-400'
                                }`}
                            >
                                <div className="font-bold">1 PDF por Publicador</div>
                                <div className={`text-[10px] font-normal ${zipMode === 'per_publisher' ? 'text-slate-200' : 'text-slate-400'}`}>
                                    Ideal para enviar individualmente
                                </div>
                            </button>
                            <button
                                type="button"
                                disabled={isGenerating}
                                onClick={() => setZipMode('per_group')}
                                className={`px-3 py-2 rounded-lg text-xs font-bold border text-left transition-colors cursor-pointer ${
                                    zipMode === 'per_group'
                                        ? 'bg-slate-900 dark:bg-blue-600 text-white border-slate-900 dark:border-blue-600 shadow-sm'
                                        : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-blue-400'
                                }`}
                            >
                                <div className="font-bold">1 PDF por Grupo</div>
                                <div className={`text-[10px] font-normal ${zipMode === 'per_group' ? 'text-slate-200' : 'text-slate-400'}`}>
                                    Un PDF consolidado por grupo
                                </div>
                            </button>
                        </div>
                    </div>

                    {/* Summary bar */}
                    <div className="flex flex-wrap items-center justify-between gap-2 p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700">
                        <div className="flex items-center gap-2 text-xs font-bold text-slate-600 dark:text-slate-300">
                            <IdCard className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                            <span className="uppercase tracking-wider">Resumen de salida</span>
                        </div>
                        <span className="text-xs font-extrabold font-mono tabular-nums text-blue-700 dark:text-blue-300 bg-white dark:bg-slate-900 px-3 py-1 rounded-lg border border-slate-200 dark:border-slate-700">
                            {totalCardsCount} {totalCardsCount === 1 ? 'Tarjeta' : 'Tarjetas'} · {totalSheetsCount} {totalSheetsCount === 1 ? 'hoja PDF' : 'hojas PDF'}
                        </span>
                    </div>

                    {/* Progress indicators */}
                    {zipProgress && (
                        <div className="p-3 bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 rounded-xl space-y-2">
                            <div className="flex items-center justify-between gap-2 text-xs font-bold text-indigo-800 dark:text-indigo-200">
                                <span className="flex items-center gap-2 truncate">
                                    <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                                    <span className="truncate">{zipProgress.detail}</span>
                                </span>
                                <span className="font-mono tabular-nums shrink-0">
                                    {zipProgress.current}/{zipProgress.total} ({Math.round((zipProgress.current / Math.max(1, zipProgress.total)) * 100)}%)
                                </span>
                            </div>
                            <div className="w-full h-2 bg-indigo-200/70 dark:bg-indigo-900 rounded-full overflow-hidden">
                                <div
                                    className="h-full bg-indigo-600 transition-all duration-200"
                                    style={{ width: `${Math.round((zipProgress.current / Math.max(1, zipProgress.total)) * 100)}%` }}
                                />
                            </div>
                        </div>
                    )}

                    {statusMessage && !zipProgress && (
                        <div className="p-2.5 bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 rounded-xl text-center">
                            <div className="flex items-center justify-center gap-2 text-blue-700 dark:text-blue-300 font-bold text-xs">
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                <span>{statusMessage}</span>
                            </div>
                        </div>
                    )}
                </div>

                {/* Modal Footer */}
                <div className="px-4 sm:px-5 py-3.5 bg-slate-50 dark:bg-slate-800/40 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 shrink-0">
                    <div className="flex items-center gap-2 order-2 sm:order-1">
                        {isGenerating && activeAction === 'zip' ? (
                            <button
                                type="button"
                                onClick={handleCancelZip}
                                className="px-3.5 py-2 bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs rounded-lg transition-colors cursor-pointer"
                            >
                                Detener ZIP
                            </button>
                        ) : (
                            <button
                                type="button"
                                onClick={onClose}
                                disabled={isGenerating}
                                className="ds-btn-secondary px-3.5 py-2 text-xs font-bold"
                            >
                                Cerrar
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={() => setShowParamDrawer(true)}
                            disabled={isGenerating}
                            className="px-3 py-2 bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/50 dark:hover:bg-amber-900/60 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800 font-bold text-xs rounded-lg transition-colors flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                            title="Administrar parámetros de diseño S-21 (alturas, letra y cuadrícula)"
                        >
                            <SlidersHorizontal className="w-3.5 h-3.5" />
                            <span>Parámetros</span>
                        </button>
                    </div>

                    <div className="grid grid-cols-2 sm:flex items-center gap-2 order-1 sm:order-2">
                        <button
                            type="button"
                            onClick={handleOpenPreview}
                            disabled={isGenerating}
                            className="px-3 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-lg transition-colors flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap"
                        >
                            {isGenerating && activeAction === 'preview' ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                                <Eye className="w-3.5 h-3.5" />
                            )}
                            <span>Previsualizar</span>
                        </button>

                        <button
                            type="button"
                            onClick={handlePrintDirect}
                            disabled={isGenerating}
                            className="px-3 py-2 bg-slate-800 hover:bg-slate-900 dark:bg-slate-700 dark:hover:bg-slate-600 text-white font-bold text-xs rounded-lg transition-colors flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap"
                        >
                            <Printer className="w-3.5 h-3.5" />
                            <span>Imprimir</span>
                        </button>

                        <button
                            type="button"
                            onClick={handleGeneratePdf}
                            disabled={isGenerating}
                            className="px-3.5 py-2 bg-rose-600 hover:bg-rose-700 text-white font-extrabold text-xs rounded-lg transition-colors flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap"
                        >
                            {isGenerating && activeAction === 'pdf' ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                                <Download className="w-3.5 h-3.5" />
                            )}
                            <span>Descargar PDF</span>
                        </button>

                        <button
                            type="button"
                            onClick={handleGenerateZip}
                            disabled={isGenerating}
                            className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-xs rounded-lg transition-colors flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap"
                            title="Descargar tarjetas empaquetadas en archivo ZIP"
                        >
                            {isGenerating && activeAction === 'zip' ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                                <FileArchive className="w-3.5 h-3.5" />
                            )}
                            <span>Descargar ZIP</span>
                        </button>
                    </div>
                </div>
            </div>

            {/* Document Preview Modal */}
            {previewModalData && (
                <DocumentPreviewModal
                    isOpen={previewModalData.isOpen}
                    onClose={() => setPreviewModalData(null)}
                    title={previewModalData.title}
                    fileName={previewModalData.fileName}
                    pagesHtml={previewModalData.pages}
                    layoutLabel={previewModalData.layoutLabel}
                    subtitle={`Vista previa de ${totalCardsCount} tarjetas S-21 (${cardsPerPage === '2' ? '2 tarjetas por página A4' : '1 tarjeta por página A4'})`}
                    isS21={true}
                    onRegeneratePages={handleRegeneratePreviewPages}
                />
            )}

            {/* S-21 Parameter Config Drawer */}
            <S21ConfigDrawer
                isOpen={showParamDrawer}
                onClose={() => setShowParamDrawer(false)}
                config={s21Config}
                isTwoInOne={cardsPerPage === '2'}
                onChangeConfig={(newCfg) => {
                    setS21Config(newCfg);
                    saveS21Config(newCfg, cardsPerPage === '2');
                }}
                onResetDefaults={() => {
                    const defaults = resetS21Config(cardsPerPage === '2');
                    setS21Config(defaults);
                }}
            />
        </div>
    );

    if (typeof document === 'undefined') return modalContent;
    return createPortal(modalContent, document.body);
};
