import React, { useState, useMemo, useEffect, useCallback, useRef } from 'react';
import { Group, GroupMember, Publisher } from './types';
import { supabase } from '../../lib/supabase';
import { fetchAllMinistryReports } from '../../lib/supabasePagination';
import { useCongregation } from '../../lib/CongregationContext';
import { isReportAuxiliar, calculateDefaultServiceYear, getAvailableServiceYears } from './utils';
import { BulkCardsModal } from './BulkCardsModal';
import { DocumentPreviewModal, DocumentPreviewVariant } from './DocumentPreviewModal';
import { printHtmlDocument, downloadHtmlAsPdf } from './printUtils';
import { generateCardPagesArray, fetchReportsForServiceYear, S21Config } from './s21CardGenerator';
import {
    exportPublishersCsv,
    buildPublishersWhatsAppSummary,
    buildDirectoryPdfPages,
} from './groupAndPublisherReportUtils';
import html2pdf from 'html2pdf.js';
import { 
    Users, 
    ShieldCheck, 
    Award, 
    Compass, 
    Star, 
    UserX, 
    Search, 
    X, 
    FileText, 
    IdCard, 
    Share2, 
    Lock, 
    Unlock, 
    Layers, 
    Phone, 
    ExternalLink, 
    Edit2, 
    Trash2, 
    Check, 
    Filter, 
    ArrowUp, 
    ArrowDown, 
    Plus, 
    RefreshCw, 
    CheckCircle2, 
    AlertCircle,
    Download,
    Eye,
    ChevronDown,
    Loader2,
    Calendar,
    UserPlus,
    UserCheck,
    Sparkles,
    Shrink,
    Table as TableIcon,
    LayoutList,
    BarChart3,
    Copy,
    Printer,
    Contact,
    ArrowLeftRight
} from 'lucide-react';

const DESKTOP_BREAKPOINT = 768;
const PUB_LAYOUT_DESKTOP_KEY = 'publicadores_layout_desktop';
const PUB_LAYOUT_MOBILE_KEY = 'publicadores_layout_mobile';

const getInitialPublishersLayout = (): 'table' | 'cards' => {
    if (typeof window === 'undefined') return 'table';
    const isDesktop = window.innerWidth >= DESKTOP_BREAKPOINT;
    const key = isDesktop ? PUB_LAYOUT_DESKTOP_KEY : PUB_LAYOUT_MOBILE_KEY;
    const saved = window.localStorage.getItem(key);
    if (saved === 'table' || saved === 'cards') return saved;
    return isDesktop ? 'table' : 'cards';
};


const getRoleBadge = (role: string) => {
    const low = (role || '').toLowerCase();
    if (low.includes('precursor') || low.includes('misionero')) {
        return 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800/60';
    }
    if (low.includes('anciano')) {
        return 'bg-purple-50 text-purple-800 border-purple-200 dark:bg-purple-950/40 dark:text-purple-300 dark:border-purple-800/60';
    }
    if (low.includes('siervo')) {
        return 'bg-blue-50 text-blue-800 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800/60';
    }
    if (low.includes('inactivo')) {
        return 'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800/60';
    }
    return 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700';
};

const formatMonthLabel = (mKey: string) => {
    if (!mKey || !mKey.includes('-')) return mKey;
    const [y, m] = mKey.split('-');
    const monthNames = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
    const idx = parseInt(m, 10) - 1;
    return `${monthNames[idx] || m} ${y}`;
};

const formatShortMonthLabel = (mKey: string) => {
    if (!mKey || !mKey.includes('-')) return mKey;
    const [y, m] = mKey.split('-');
    const shortNames = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
    const idx = parseInt(m, 10) - 1;
    return `${shortNames[idx] || m} '${y.slice(2)}`;
};

interface GlobalPublishersListProps {
    groups: Group[];
    globalMembers: GroupMember[];
    masterPublishers: Publisher[];
    currentMonth?: string;
    onRefresh: () => Promise<void> | void;
    onSelectPublisher?: (name: string) => void;
    isReadOnly?: boolean;
}

const GlobalPublishersList: React.FC<GlobalPublishersListProps> = ({ groups, globalMembers, masterPublishers, currentMonth, onRefresh, onSelectPublisher, isReadOnly = false }) => {
    const { currentCongregation } = useCongregation();
    const hasSacadoGroup = useMemo(() => groups.some(g => /sacad/i.test(g.nombre)), [groups]);
    const [searchTerm, setSearchTerm] = useState('');
    const [updating, setUpdating] = useState<string | null>(null);
    const [serviceYearReports, setServiceYearReports] = useState<any[]>([]);
    const [serviceYear, setServiceYear] = useState<number>(() => calculateDefaultServiceYear());
    const [isEditMode, setIsEditMode] = useState<boolean>(false);
    const [filterType, setFilterType] = useState<string>('todos');
    const [showBulkCardsModal, setShowBulkCardsModal] = useState<boolean>(false);
    const [copiedShare, setCopiedShare] = useState<boolean>(false);
    const [isGeneratingPdf, setIsGeneratingPdf] = useState<boolean>(false);
    const [isLoadingCardsPreview, setIsLoadingCardsPreview] = useState<boolean>(false);
    const [fitToOnePage, setFitToOnePage] = useState<boolean>(true);
    const [viewLayout, setViewLayout] = useState<'table' | 'cards'>(() => getInitialPublishersLayout());
    const [showReportsMenu, setShowReportsMenu] = useState<boolean>(false);
    const reportsMenuRef = useRef<HTMLDivElement>(null);
    const [actionToast, setActionToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
    const [showEditPinModal, setShowEditPinModal] = useState<boolean>(false);
    const [editPinInput, setEditPinInput] = useState<string>('');
    const [editPinError, setEditPinError] = useState<string | null>(null);
    const [confirmModal, setConfirmModal] = useState<{
        title: string;
        message: string;
        confirmLabel: string;
        variant?: 'danger' | 'warning';
        onConfirm: () => Promise<void> | void;
    } | null>(null);
    const [rolePromptTarget, setRolePromptTarget] = useState<{ row: any; value: string } | null>(null);
    const [previewModalData, setPreviewModalData] = useState<{
        isOpen: boolean;
        pages: string[];
        title: string;
        fileName: string;
        layoutLabel?: string;
        variants?: DocumentPreviewVariant[];
        activeVariantId?: string;
    } | null>(null);

    const triggerToast = useCallback((text: string, type: 'success' | 'error' = 'success') => {
        setActionToast({ type, text });
        window.setTimeout(() => {
            setActionToast(prev => (prev && prev.text === text ? null : prev));
        }, 3200);
    }, []);

    const handleChangeViewLayout = useCallback((mode: 'table' | 'cards') => {
        setViewLayout(mode);
        if (typeof window !== 'undefined') {
            const isDesktop = window.innerWidth >= DESKTOP_BREAKPOINT;
            window.localStorage.setItem(isDesktop ? PUB_LAYOUT_DESKTOP_KEY : PUB_LAYOUT_MOBILE_KEY, mode);
        }
    }, []);

    useEffect(() => {
        const handleResize = () => {
            setViewLayout(getInitialPublishersLayout());
        };
        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }, []);

    useEffect(() => {
        const handleOutside = (e: MouseEvent) => {
            if (reportsMenuRef.current && !reportsMenuRef.current.contains(e.target as Node)) {
                setShowReportsMenu(false);
            }
        };
        if (showReportsMenu) document.addEventListener('mousedown', handleOutside);
        return () => document.removeEventListener('mousedown', handleOutside);
    }, [showReportsMenu]);

    const availableServiceYears = useMemo(() => {
        return getAvailableServiceYears(serviceYear, serviceYearReports);
    }, [serviceYear, serviceYearReports]);

    // State for group management
    const [showGroupModal, setShowGroupModal] = useState<boolean>(false);
    const [newGroupName, setNewGroupName] = useState<string>('');
    const [editingGroupId, setEditingGroupId] = useState<number | null>(null);
    const [editingGroupNameValue, setEditingGroupNameValue] = useState<string>('');

    // State for publisher name editing
    const [editingPubId, setEditingPubId] = useState<number | null>(null);
    const [editingPubValue, setEditingPubValue] = useState<string>('');

    // State for publisher role/nombramiento/concept editing
    const [editingRolePubId, setEditingRolePubId] = useState<number | null>(null);
    const [editingRoleValue, setEditingRoleValue] = useState<string>('');
    const [isCustomRole, setIsCustomRole] = useState<boolean>(false);

    // State for creating new publisher (Baptized or Non-baptized)
    const [showCreatePublisherModal, setShowCreatePublisherModal] = useState<boolean>(false);
    const [newPubName, setNewPubName] = useState<string>('');
    const [newPubFullName, setNewPubFullName] = useState<string>('');
    const [newPubGender, setNewPubGender] = useState<string>('Hombre');
    const [newPubGroupId, setNewPubGroupId] = useState<string>('');
    const [newPubCondition, setNewPubCondition] = useState<'bautizado' | 'no_bautizado'>('bautizado');
    const [newPubFechaNacimiento, setNewPubFechaNacimiento] = useState<string>('');
    const [newPubFechaBautismo, setNewPubFechaBautismo] = useState<string>('');
    const [newPubTelefono, setNewPubTelefono] = useState<string>('');
    const [newPubDireccion, setNewPubDireccion] = useState<string>('');
    const [isCreatingPub, setIsCreatingPub] = useState<boolean>(false);
    const [createPubError, setCreatePubError] = useState<string | null>(null);

    const handleCreatePublisher = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!currentCongregation || !newPubName.trim()) return;

        setIsCreatingPub(true);
        setCreatePubError(null);
        try {
            const cleanName = newPubName.trim();
            const isNoBautizado = newPubCondition === 'no_bautizado';

            // Check if name already exists in congregation
            const { data: existingPub } = await supabase
                .from('publicadores')
                .select('id')
                .eq('congregation_id', currentCongregation.id)
                .ilike('nombre', cleanName)
                .maybeSingle();

            if (existingPub) {
                setCreatePubError('Ya existe un publicador con este nombre de registro.');
                setIsCreatingPub(false);
                return;
            }

            const payload: any = {
                nombre: cleanName,
                nombre_completo: newPubFullName.trim() || null,
                congregation_id: currentCongregation.id,
                genero: newPubGender,
                clasificacion_vmt: isNoBautizado ? 'no_bautizado' : null,
                fecha_bautismo: isNoBautizado ? null : (newPubFechaBautismo || null),
                fecha_nacimiento: newPubFechaNacimiento || null,
                telefono_personal: newPubTelefono.trim() || null,
                direccion: newPubDireccion.trim() || null
            };

            const { error: insertErr } = await supabase
                .from('publicadores')
                .insert([payload]);

            if (insertErr) throw insertErr;

            if (newPubGroupId && newPubGroupId !== 'unassigned') {
                const targetGid = parseInt(newPubGroupId, 10);
                if (!isNaN(targetGid)) {
                    const roleName = isNoBautizado ? 'Publicador no bautizado' : 'Publicador';
                    const { error: memErr } = await supabase.from('miembros_grupo').insert([{
                        grupo_id: targetGid,
                        publicador_nombre: cleanName,
                        rol: roleName
                    }]);
                    if (memErr) {
                        if (memErr.message?.includes('rol') || memErr.code === 'PGRST204' || memErr.message?.includes('schema cache')) {
                            const { error: retryErr } = await supabase.from('miembros_grupo').insert([{
                                grupo_id: targetGid,
                                publicador_nombre: cleanName
                            }]);
                            if (retryErr) throw retryErr;
                        } else {
                            throw memErr;
                        }
                    }
                }
            }

            setShowCreatePublisherModal(false);
            setNewPubName('');
            setNewPubFullName('');
            setNewPubGender('Hombre');
            setNewPubGroupId(groups[0] ? String(groups[0].id) : 'unassigned');
            setNewPubCondition('bautizado');
            setNewPubFechaBautismo('');
            setNewPubFechaNacimiento('');
            setNewPubTelefono('');
            setNewPubDireccion('');

            onRefresh();
        } catch (err: any) {
            console.error("Error creating publisher:", err);
            setCreatePubError(err.message || 'Error al registrar el publicador.');
        } finally {
            setIsCreatingPub(false);
        }
    };

    const handleCreateGroupInline = async () => {
        if (!newGroupName.trim() || !currentCongregation) return;
        try {
            const { error } = await supabase.from('grupos').insert([{ 
                nombre: newGroupName.trim(),
                congregation_id: currentCongregation.id
            }]);
            
            if (error) throw error;
            setNewGroupName('');
            triggerToast('Grupo creado correctamente');
            onRefresh();
        } catch (err: any) {
            console.error("Error creating group:", err);
            triggerToast("Error al crear el grupo: " + err.message, 'error');
        }
    };

    const handleEditGroupInline = async (groupId: number) => {
        if (!editingGroupNameValue.trim()) return;
        try {
            const { error } = await supabase.from('grupos')
                .update({ nombre: editingGroupNameValue.trim() })
                .eq('id', groupId);
            
            if (error) throw error;
            setEditingGroupId(null);
            setEditingGroupNameValue('');
            triggerToast('Nombre del grupo actualizado');
            onRefresh();
        } catch (err: any) {
            console.error("Error editing group name:", err);
            triggerToast("Error al editar el grupo: " + err.message, 'error');
        }
    };

    const handleDeleteGroupInline = (groupId: number, nameOfGroup: string) => {
        setConfirmModal({
            title: 'Eliminar grupo',
            message: `¿Estás seguro de que deseas eliminar permanentemente el grupo "${nameOfGroup}"? Los publicadores asignados a este grupo quedarán sin grupo asignado.`,
            confirmLabel: 'Eliminar grupo',
            variant: 'danger',
            onConfirm: async () => {
                try {
                    await supabase.from('miembros_grupo').delete().eq('grupo_id', groupId);
                    const { error } = await supabase.from('grupos').delete().eq('id', groupId);
                    if (error) throw error;
                    triggerToast(`Grupo "${nameOfGroup}" eliminado`);
                    onRefresh();
                } catch (err: any) {
                    console.error("Error deleting group:", err);
                    triggerToast("Error al eliminar el grupo: " + err.message, 'error');
                }
            }
        });
    };

    const handleSavePublisherNameCompleto = async (publisherId: number, originalName: string) => {
        if (!editingPubValue.trim()) return;
        setUpdating(originalName);
        try {
            const { error } = await supabase.from('publicadores')
                .update({ nombre_completo: editingPubValue.trim() })
                .eq('id', publisherId);
            
            if (error) throw error;
            setEditingPubId(null);
            triggerToast('Nombre actualizado correctamente');
            onRefresh();
        } catch (err: any) {
            console.error("Error editing publisher name:", err);
            triggerToast("Error al editar el nombre: " + err.message, 'error');
        } finally {
            setUpdating(null);
        }
    };

    const handleSavePublisherRole = async (row: any, newRol: string) => {
        const cleanRol = newRol.trim();
        setUpdating(row.publisher.nombre);
        try {
            // Update role in 'publicadores' table
            const { error: errorPub } = await supabase.from('publicadores')
                .update({ rol: cleanRol })
                .eq('id', row.publisher.id);
            
            if (errorPub) throw errorPub;

            // Also update role in 'miembros_grupo' table if they are assigned to a group (have entry)
            if (row.memberId) {
                const { error: errorMem } = await supabase.from('miembros_grupo')
                    .update({ rol: cleanRol })
                    .eq('id', row.memberId);
                if (errorMem) throw errorMem;
            } else {
                // If not assigned to a group but matching entry exists, update it
                await supabase.from('miembros_grupo')
                    .update({ rol: cleanRol })
                    .eq('publicador_nombre', row.publisher.nombre);
            }

            setEditingRolePubId(null);
            triggerToast('Nombramiento actualizado');
            onRefresh();
        } catch (err: any) {
            console.error("Error editing publisher role:", err);
            triggerToast("Error al guardar el nombramiento o estado: " + err.message, 'error');
        } finally {
            setUpdating(null);
        }
    };

    const stripPioneerFromRole = (currentRole: string) => {
        let parts = currentRole.split(/[,y]/).map(p => p.trim()).filter(p => p && p !== 'Ninguno');
        parts = parts.filter(p => {
            const low = p.toLowerCase();
            return !low.includes('precursor') && !low.includes('misionero');
        });
        return parts.length > 0 ? parts.join(', ') : 'Publicador';
    };

    const isAnyPioneerRole = (currentRole: string) => {
        const low = (currentRole || '').toLowerCase();
        return low.includes('precursor') || low.includes('misionero');
    };

    const handleToggleEditMode = () => {
        if (isEditMode) {
            setIsEditMode(false);
        } else {
            setEditPinInput('');
            setEditPinError(null);
            setShowEditPinModal(true);
        }
    };

    const handleConfirmEditPin = (e: React.FormEvent) => {
        e.preventDefault();
        if (editPinInput.trim() === '9803') {
            setIsEditMode(true);
            setShowEditPinModal(false);
            setEditPinInput('');
            setEditPinError(null);
            triggerToast('Modo edición activado');
        } else {
            setEditPinError('Contraseña incorrecta');
        }
    };

    useEffect(() => {
        const fetchServiceYearData = async () => {
            if (!currentCongregation) return;
            try {
                const startMonth = `${serviceYear - 1}-09`;
                const endMonth = `${serviceYear}-08`;

                let data = await fetchAllMinistryReports(currentCongregation.id, startMonth, endMonth);

                if ((!data || data.length === 0) && serviceYear > 2020) {
                    const prevYear = serviceYear - 1;
                    const prevStart = `${prevYear - 1}-09`;
                    const prevEnd = `${prevYear}-08`;
                    const prevData = await fetchAllMinistryReports(currentCongregation.id, prevStart, prevEnd);
                    if (prevData && prevData.length > 0) {
                        data = prevData;
                        setServiceYear(prevYear);
                        return;
                    }
                }

                setServiceYearReports(data || []);
            } catch (err) {
                console.error("Error fetching service year reports:", err);
            }
        };

        fetchServiceYearData();
    }, [currentCongregation, serviceYear]);

    const baseData = useMemo(() => {
        return masterPublishers.filter(pub => {
            // If the current filter is 'transferido', only show transferred publishers
            if (filterType === 'transferido') {
                return pub.clasificacion_vmt === 'transferido';
            }
            // By default, exclude transferred publishers so they do not appear in the active publishers list
            return pub.clasificacion_vmt !== 'transferido';
        }).map(pub => {
            const memberEntry = globalMembers.find(m => m.publicador_nombre.trim().toLowerCase() === pub.nombre.trim().toLowerCase());
            const currentGroup = memberEntry ? groups.find(g => g.id === memberEntry.grupo_id) : null;
            let currentGroupId: any = currentGroup?.id || (
                pub.clasificacion_vmt === 'sacado' ? 'sacado' :
                pub.clasificacion_vmt === 'estudiante_vmt' ? 'estudiante_vmt' :
                pub.clasificacion_vmt === 'transferido' ? 'transferido' :
                'unassigned'
            );
            const role = memberEntry?.rol || pub.rol || (pub.clasificacion_vmt === 'transferido' ? 'Transferido' : 'Publicador');
            
            return {
                publisher: pub,
                memberId: memberEntry?.id,
                currentGroupId: currentGroupId,
                role: role
            };
        }).filter(item => {
            const searchable = (item.publisher.nombre + ' ' + (item.publisher.nombre_completo || '')).toLowerCase();
            return searchable.includes(searchTerm.toLowerCase());
        })
          .sort((a, b) => {
              const nameA = a.publisher.nombre_completo || a.publisher.nombre;
              const nameB = b.publisher.nombre_completo || b.publisher.nombre;
              return nameA.localeCompare(nameB);
          });
    }, [masterPublishers, globalMembers, groups, searchTerm, filterType]);

    // Service months for serviceYear (Sept prev year to Aug service year)
    const serviceYearMonths = useMemo(() => {
        const months: string[] = [];
        for (let m = 9; m <= 12; m++) months.push(`${serviceYear - 1}-${m.toString().padStart(2, '0')}`);
        for (let m = 1; m <= 8; m++) months.push(`${serviceYear}-${m.toString().padStart(2, '0')}`);
        // Also include any other months from reports that might be scheduled
        serviceYearReports.forEach(r => {
            if (r.mes && !months.includes(r.mes)) {
                months.push(r.mes);
            }
        });
        return months.sort();
    }, [serviceYear, serviceYearReports]);

    // Map: month -> Set of normalized publisher names who are auxiliary pioneers in that month
    const auxiliaryByMonth = useMemo(() => {
        const map: Record<string, Set<string>> = {};
        serviceYearMonths.forEach(m => {
            map[m] = new Set<string>();
        });

        // 1. From serviceYearReports
        serviceYearReports.forEach(r => {
            if (isReportAuxiliar(r) && r.publicador_nombre && r.mes) {
                const normName = r.publicador_nombre.trim().toLowerCase();
                if (!map[r.mes]) map[r.mes] = new Set<string>();
                map[r.mes].add(normName);
            }
        });

        // 2. From baseData members whose current role has 'Precursor Auxiliar'
        const today = new Date();
        const currentYm = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
        baseData.forEach(row => {
            if ((row.role || '').toLowerCase().includes('auxiliar')) {
                const normName = row.publisher.nombre.trim().toLowerCase();
                if (!map[currentYm]) map[currentYm] = new Set<string>();
                map[currentYm].add(normName);
            }
        });

        return map;
    }, [serviceYearMonths, serviceYearReports, baseData]);

    // Set of all unique publisher names who are auxiliary pioneers at any time in the service year
    const allAuxiliaryPublishers = useMemo(() => {
        const set = new Set<string>();
        Object.keys(auxiliaryByMonth).forEach(mKey => {
            const monthSet = auxiliaryByMonth[mKey];
            if (monthSet) {
                monthSet.forEach((name: string) => set.add(name));
            }
        });
        baseData.forEach(row => {
            if ((row.role || '').toLowerCase().includes('auxiliar')) {
                set.add(row.publisher.nombre.trim().toLowerCase());
            }
        });
        return set;
    }, [auxiliaryByMonth, baseData]);

    // Map of publisher name -> array of month strings where they were auxiliary
    const publisherAuxMonths = useMemo(() => {
        const map: Record<string, string[]> = {};
        Object.keys(auxiliaryByMonth).forEach(mKey => {
            const namesSet = auxiliaryByMonth[mKey];
            if (namesSet) {
                namesSet.forEach((name: string) => {
                    if (!map[name]) map[name] = [];
                    map[name].push(mKey);
                });
            }
        });
        Object.keys(map).forEach(k => map[k].sort());
        return map;
    }, [auxiliaryByMonth]);

    // Current month key within service year
    const currentMonthKey = useMemo(() => {
        const today = new Date();
        const curYm = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
        if (serviceYearMonths.includes(curYm)) {
            return curYm;
        }
        for (let i = serviceYearMonths.length - 1; i >= 0; i--) {
            const m = serviceYearMonths[i];
            if ((auxiliaryByMonth[m]?.size || 0) > 0) return m;
        }
        return serviceYearMonths[0] || curYm;
    }, [serviceYearMonths, auxiliaryByMonth]);

    const currentMonthAuxCount = useMemo(() => {
        return auxiliaryByMonth[currentMonthKey]?.size || 0;
    }, [auxiliaryByMonth, currentMonthKey]);

    // Calcular estadísticas de nombramientos
    const stats = useMemo(() => {
        let ancianos = 0;
        let siervos = 0;
        let precursoresRegulares = 0;
        let precursoresEspeciales = 0;
        let inactivos = 0;
        let noBautizados = 0;
        
        baseData.forEach(row => {
            const lowerRol = (row.role || '').toLowerCase();
            if (lowerRol.includes('anciano')) ancianos++;
            if (lowerRol.includes('siervo ministerial')) siervos++;
            if (lowerRol.includes('precursor regular')) precursoresRegulares++;
            if (lowerRol.includes('precursor especial')) precursoresEspeciales++;
            if (lowerRol.includes('inactivo')) inactivos++;
            if (row.publisher.clasificacion_vmt === 'no_bautizado' || lowerRol.includes('no bautizado')) noBautizados++;
        });

        const precursoresAuxiliares = allAuxiliaryPublishers.size;
        const transferidos = masterPublishers.filter(p => p.clasificacion_vmt === 'transferido').length;

        return { ancianos, siervos, precursoresRegulares, precursoresEspeciales, precursoresAuxiliares, inactivos, noBautizados, transferidos };
    }, [baseData, allAuxiliaryPublishers, masterPublishers]);

    // Contadores por grupo
    const groupCounts = useMemo(() => {
        const counts: Record<string, number> = {
            unassigned: 0,
            estudiante_vmt: 0,
            sacado: 0
        };
        groups.forEach(g => {
            counts[String(g.id)] = 0;
        });
        baseData.forEach(row => {
            const gid = String(row.currentGroupId);
            if (counts[gid] !== undefined) {
                counts[gid]++;
            } else if (gid === 'unassigned') {
                counts.unassigned++;
            } else if (gid === 'estudiante_vmt') {
                counts.estudiante_vmt++;
            } else if (gid === 'sacado') {
                counts.sacado++;
            }
        });
        return counts;
    }, [baseData, groups]);

    const serviceYearReportsByPublisher = useMemo(() => {
        const dict: Record<string, any[]> = {};
        serviceYearReports.forEach(r => {
            const name = (r.publicador_nombre || '').trim().toLowerCase();
            if (!dict[name]) dict[name] = [];
            dict[name].push(r);
        });
        return dict;
    }, [serviceYearReports]);

    // Función para calcular horas del precursor (similar a PublisherCards)
    const getPioneerStats = useCallback((publisherName: string, role: string, startMonthRaw?: string) => {
        const isRegularPioneer = role.includes('Precursor Regular');
        const isSpecialPioneer = role.includes('Precursor Especial');
        const isExempt = role.includes('Eximido de meta');
        
        if (!isRegularPioneer && !isSpecialPioneer) return null;

        const monthlyGoal = isSpecialPioneer ? 130 : 50;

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

        // Current month marker - don't expect hours for future months if current date is within the service year
        const currentDate = new Date();
        const curM = currentDate.getMonth() + 1;
        const curY = currentDate.getFullYear();
        const targetCurrentMonthStr = `${curY}-${curM.toString().padStart(2, '0')}`;
        
        let countOfPioneerMonths = 0;
        let actualPioneerHours = 0;

        const pubReports = serviceYearReportsByPublisher[publisherName.trim().toLowerCase()] || [];

        // Find latest month with data for this publisher
        let latestIndexWithData = -1;
        for (let i = months.length - 1; i >= 0; i--) {
            const monthStr = months[i];
            const r = pubReports.find(x => x.mes === monthStr);
            if (r) { // Any report counts as data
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
            isExempt: isExempt
        };
    }, [serviceYear, serviceYearReportsByPublisher]);

    const data = useMemo(() => {
        const filtered = baseData.filter(item => {
            if (filterType === 'todos') return true;

            // Filtros de Grupo
            if (filterType === 'grupo:unassigned') return item.currentGroupId === 'unassigned';
            if (filterType === 'grupo:estudiante_vmt') return item.currentGroupId === 'estudiante_vmt';
            if (filterType === 'grupo:sacado') return item.currentGroupId === 'sacado';
            if (filterType.startsWith('grupo:')) {
                const targetGid = filterType.replace('grupo:', '');
                return String(item.currentGroupId) === String(targetGid);
            }

            // Filtros de Nombramiento / Rol / Control Interno
            const normName = item.publisher.nombre.trim().toLowerCase();
            const lowerRol = (item.role || '').toLowerCase();

            // Filtro Precursor Auxiliar (precursores del mes actual o mes seleccionado)
            if (filterType === 'precursor auxiliar') {
                return (auxiliaryByMonth[currentMonthKey]?.has(normName) || false) || (lowerRol.includes('auxiliar') && !lowerRol.includes('regular') && !lowerRol.includes('especial'));
            }
            if (filterType.startsWith('auxiliar:')) {
                const targetMonth = filterType.replace('auxiliar:', '');
                return auxiliaryByMonth[targetMonth]?.has(normName) || false;
            }

            if (filterType === 'anciano') return lowerRol.includes('anciano');
            if (filterType === 'siervo') return lowerRol.includes('siervo ministerial');
            if (filterType === 'precursor regular') return lowerRol.includes('precursor regular');
            if (filterType === 'precursor especial') return lowerRol.includes('precursor especial');
            if (filterType === 'inactivo') return lowerRol.includes('inactivo');
            if (filterType === 'no_bautizado') return item.publisher.clasificacion_vmt === 'no_bautizado' || lowerRol.includes('no bautizado');
            if (filterType === 'transferido') return item.publisher.clasificacion_vmt === 'transferido';
            return true;
        }).map(item => ({
            ...item,
            pStats: getPioneerStats(item.publisher.nombre, item.role, item.publisher.inicio_precursor_mes)
        }));

        if (filterType === 'precursor regular' || filterType === 'precursor especial') {
            return filtered.sort((a, b) => {
                const diffA = a.pStats ? (a.pStats.isExempt ? 999999 : a.pStats.diff) : 0;
                const diffB = b.pStats ? (b.pStats.isExempt ? 999999 : b.pStats.diff) : 0;
                return diffA - diffB;
            });
        }
        return filtered;
    }, [baseData, filterType, getPioneerStats, allAuxiliaryPublishers, auxiliaryByMonth, currentMonthKey]);

    const handleGroupChange = async (publisherId: number, publisherName: string, _memberId: number | undefined, newGroupId: string) => {
        setUpdating(publisherName);
        try {
            const cleanName = publisherName.trim();
            const currentPub = masterPublishers.find(p => p.id === publisherId);
            const existingGlobalMem = globalMembers.find(m => m.publicador_nombre.trim().toLowerCase() === cleanName.toLowerCase());
            const congregationGroupIds = groups.map(g => g.id);

            // Months whose {{grupo_id:X}} report tags must stay in sync with the new group assignment
            const now = new Date();
            const currCalYm = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
            const prevCalDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
            const prevCalYm = `${prevCalDate.getFullYear()}-${String(prevCalDate.getMonth() + 1).padStart(2, '0')}`;
            const monthsToSync = Array.from(new Set([currentMonth, prevCalYm, currCalYm].filter((m): m is string => !!m)));

            // Look up actual miembros_grupo rows directly to avoid trusting fallback report IDs
            let existingMemRows: any[] = [];
            if (congregationGroupIds.length > 0) {
                const { data: memRows, error: memFindErr } = await supabase
                    .from('miembros_grupo')
                    .select('*')
                    .in('grupo_id', congregationGroupIds)
                    .ilike('publicador_nombre', cleanName);
                if (memFindErr) throw memFindErr;
                existingMemRows = memRows || [];
            }

            if (newGroupId === 'unassigned' || newGroupId === 'estudiante_vmt' || newGroupId === 'sacado') {
                if (existingMemRows.length > 0) {
                    const memIds = existingMemRows.map(m => m.id);
                    const { error: delErr } = await supabase
                        .from('miembros_grupo')
                        .delete()
                        .in('id', memIds);
                    if (delErr) throw delErr;
                }

                let nextClassif: string | null | undefined = undefined;
                if (newGroupId === 'estudiante_vmt') {
                    nextClassif = 'estudiante_vmt';
                } else if (newGroupId === 'sacado') {
                    nextClassif = 'sacado';
                } else {
                    // Preserve 'no_bautizado'; only clear group-like special classifications
                    if (
                        currentPub?.clasificacion_vmt === 'estudiante_vmt' ||
                        currentPub?.clasificacion_vmt === 'sacado' ||
                        currentPub?.clasificacion_vmt === 'transferido'
                    ) {
                        nextClassif = null;
                    }
                }

                if (nextClassif !== undefined) {
                    const { error: pubErr } = await supabase
                        .from('publicadores')
                        .update({ clasificacion_vmt: nextClassif })
                        .eq('id', publisherId);
                    if (pubErr) throw pubErr;
                }

                // Strip stale {{grupo_id:X}} tags from current/active reports so they don't override unassigned/sacado state
                if (currentCongregation && monthsToSync.length > 0) {
                    const { data: syncReports } = await supabase
                        .from('informes_ministerio')
                        .select('*')
                        .eq('congregation_id', currentCongregation.id)
                        .in('mes', monthsToSync)
                        .ilike('publicador_nombre', cleanName);

                    for (const rep of syncReports || []) {
                        if (rep.notas && /\{\{grupo_id:\d+\}\}/.test(rep.notas)) {
                            const strippedNotas = rep.notas.replace(/\{\{grupo_id:\d+\}\}/g, '').replace(/\s{2,}/g, ' ').trim();
                            const isEmptyPlaceholder =
                                strippedNotas === '' &&
                                Number(rep.horas || 0) === 0 &&
                                Number(rep.horas_especiales || 0) === 0 &&
                                Number(rep.estudios || 0) === 0;

                            if (isEmptyPlaceholder) {
                                await supabase.from('informes_ministerio').delete().eq('id', rep.id);
                            } else {
                                await supabase.from('informes_ministerio').update({ notas: strippedNotas }).eq('id', rep.id);
                            }
                        }
                    }
                }
            } else {
                const numGroupId = parseInt(newGroupId, 10);
                if (isNaN(numGroupId)) {
                    throw new Error('Grupo seleccionado no válido.');
                }

                const preservedRole =
                    existingMemRows[0]?.rol ||
                    existingGlobalMem?.rol ||
                    currentPub?.rol ||
                    (currentPub?.clasificacion_vmt === 'no_bautizado' ? 'Publicador no bautizado' : 'Publicador');

                if (existingMemRows.length > 0) {
                    const primaryMemId = existingMemRows[0].id;
                    const { error: updErr } = await supabase
                        .from('miembros_grupo')
                        .update({ grupo_id: numGroupId, rol: preservedRole })
                        .eq('id', primaryMemId);

                    if (updErr) {
                        if (updErr.message?.includes('rol') || updErr.code === 'PGRST204' || updErr.message?.includes('schema cache')) {
                            const { error: retryUpdErr } = await supabase
                                .from('miembros_grupo')
                                .update({ grupo_id: numGroupId })
                                .eq('id', primaryMemId);
                            if (retryUpdErr) throw retryUpdErr;
                        } else {
                            throw updErr;
                        }
                    }

                    if (existingMemRows.length > 1) {
                        await supabase
                            .from('miembros_grupo')
                            .delete()
                            .in('id', existingMemRows.slice(1).map(m => m.id));
                    }
                } else {
                    const { error: insErr } = await supabase
                        .from('miembros_grupo')
                        .insert([{
                            grupo_id: numGroupId,
                            publicador_nombre: cleanName,
                            rol: preservedRole
                        }]);

                    if (insErr) {
                        if (insErr.message?.includes('rol') || insErr.code === 'PGRST204' || insErr.message?.includes('schema cache')) {
                            const { error: retryInsErr } = await supabase
                                .from('miembros_grupo')
                                .insert([{
                                    grupo_id: numGroupId,
                                    publicador_nombre: cleanName
                                }]);
                            if (retryInsErr) throw retryInsErr;
                        } else {
                            throw insErr;
                        }
                    }
                }

                if (
                    currentPub?.clasificacion_vmt === 'estudiante_vmt' ||
                    currentPub?.clasificacion_vmt === 'sacado' ||
                    currentPub?.clasificacion_vmt === 'transferido'
                ) {
                    const { error: pubErr } = await supabase
                        .from('publicadores')
                        .update({ clasificacion_vmt: null })
                        .eq('id', publisherId);
                    if (pubErr) throw pubErr;
                }

                // Update any existing {{grupo_id:X}} tag in current/active reports so fetchGlobalCongregationData matches new group
                if (currentCongregation && monthsToSync.length > 0) {
                    const { data: syncReports } = await supabase
                        .from('informes_ministerio')
                        .select('*')
                        .eq('congregation_id', currentCongregation.id)
                        .in('mes', monthsToSync)
                        .ilike('publicador_nombre', cleanName);

                    for (const rep of syncReports || []) {
                        if (rep.notas && /\{\{grupo_id:\d+\}\}/.test(rep.notas)) {
                            const nextNotas = rep.notas.replace(/\{\{grupo_id:\d+\}\}/g, `{{grupo_id:${numGroupId}}}`).trim();
                            await supabase.from('informes_ministerio').update({ notas: nextNotas }).eq('id', rep.id);
                        }
                    }
                }
            }

            await onRefresh();
        } catch (err: any) {
            console.error('Error changing group', err);
            triggerToast('Hubo un error al cambiar el grupo: ' + (err?.message || 'Error desconocido'), 'error');
        } finally {
            setUpdating(null);
        }
    };

    const handleDeletePublisher = (publisherId: number, publisherName: string) => {
        setConfirmModal({
            title: 'Eliminar publicador',
            message: `¿Estás seguro de que deseas eliminar permanentemente a "${publisherName}"? Esta acción borrará su historial e informes asociados.`,
            confirmLabel: 'Eliminar',
            variant: 'danger',
            onConfirm: async () => {
                setUpdating(publisherName);
                try {
                    await supabase.from('miembros_grupo').delete().eq('publicador_nombre', publisherName);
                    await supabase.from('informes_ministerio').delete().eq('publicador_nombre', publisherName);
                    await supabase.from('access_configs').delete().eq('label', publisherName);
                    const { error } = await supabase.from('publicadores').delete().eq('id', publisherId);
                    if (error) throw error;
                    triggerToast(`"${publisherName}" eliminado`);
                    onRefresh();
                } catch (err) {
                    console.error('Error al eliminar publicador', err);
                    triggerToast('Hubo un error al eliminar el publicador.', 'error');
                } finally {
                    setUpdating(null);
                }
            }
        });
    };

    const buildListDocumentData = (forceFitToOnePage?: boolean) => {
        const isSinglePage = forceFitToOnePage !== undefined ? forceFitToOnePage : fitToOnePage;
        const congName = currentCongregation?.name || 'Congregación';
        
        let title = 'REPORTE DE PUBLICADORES';
        let filterSlug = 'Publicadores';
        if (filterType === 'precursor regular') {
            title = 'REPORTE DE PRECURSORES REGULARES';
            filterSlug = 'Precursores_Regulares';
        } else if (filterType === 'precursor especial') {
            title = 'REPORTE DE PRECURSORES ESPECIALES';
            filterSlug = 'Precursores_Especiales';
        } else if (filterType === 'anciano') {
            title = 'CUERPO DE ANCIANOS';
            filterSlug = 'Ancianos';
        } else if (filterType === 'siervo') {
            title = 'SIERVOS MINISTERIALES';
            filterSlug = 'Siervos_Ministeriales';
        } else if (filterType === 'inactivo') {
            title = 'REGISTRO DE PUBLICADORES INACTIVOS';
            filterSlug = 'Inactivos';
        } else if (filterType === 'no_bautizado') {
            title = 'REPORTE DE PUBLICADORES NO BAUTIZADOS';
            filterSlug = 'No_Bautizados';
        } else if (filterType === 'transferido') {
            title = 'REGISTRO DE PUBLICADORES TRANSFERIDOS';
            filterSlug = 'Transferidos';
        } else if (filterType.startsWith('grupo:')) {
            const gid = filterType.replace('grupo:', '');
            const gName = gid === 'unassigned' ? 'Sin Grupo' : gid === 'estudiante_vmt' ? 'Escuela VMT' : gid === 'sacado' ? 'Sacado de la congregación' : groups.find(g => String(g.id) === gid)?.nombre || 'Grupo';
            title = `REPORTE DE PUBLICADORES - ${gName.toUpperCase()}`;
            filterSlug = `Grupo_${gName.replace(/\s+/g, '_')}`;
        }

        if (searchTerm) {
            title += ` (Búsqueda: "${searchTerm}")`;
        }

        const isPioneerList = filterType === 'precursor regular' || filterType === 'precursor especial';
        
        let totalPioneerHours = 0;
        let totalExpectedHours = 0;
        let onTrackCount = 0;
        let deficitCount = 0;
        let exemptCount = 0;

        if (isPioneerList) {
            data.forEach(item => {
                if (item.pStats) {
                    totalPioneerHours += item.pStats.actual;
                    totalExpectedHours += item.pStats.expected;
                    if (item.pStats.isExempt) {
                        exemptCount++;
                    } else if (item.pStats.diff >= 0) {
                        onTrackCount++;
                    } else {
                        deficitCount++;
                    }
                }
            });
        }

        const todayStr = new Date().toLocaleDateString('es-ES', { 
            day: '2-digit', 
            month: 'long', 
            year: 'numeric' 
        });

        const totalRows = data.length;
        const congSlug = congName.replace(/\s+/g, '_');
        const fileName = `Lista_${filterSlug}_${congSlug}_${serviceYear}.pdf`;

        // MODO 1: AJUSTAR A 1 HOJA EXACTA
        if (isSinglePage || totalRows <= 24) {
            // Métricas calculadas para encajar 100% en 1123px sin ningún desborde ni corte
            let rowHeightPx = 24;
            let fontSizePt = '8.5pt';
            let nameFontSizePt = '9pt';
            let cellPad = '3px 6px';
            let headerPad = '8px 0 6px 0';
            let headerMargin = '6px';
            let congTitleSize = '13pt';
            let reportTitleSize = '11pt';
            let tableMarginTop = '3px';

            if (totalRows <= 22) {
                rowHeightPx = 26;
                fontSizePt = '9pt';
                nameFontSizePt = '9.5pt';
                cellPad = '4px 6px';
                headerPad = '8px 0 6px 0';
            } else if (totalRows <= 32) {
                rowHeightPx = 21;
                fontSizePt = '8pt';
                nameFontSizePt = '8.5pt';
                cellPad = '2.5px 5px';
                headerPad = '6px 0 4px 0';
                headerMargin = '4px';
                congTitleSize = '12pt';
                reportTitleSize = '10pt';
            } else if (totalRows <= 42) {
                rowHeightPx = 17.5;
                fontSizePt = '7.2pt';
                nameFontSizePt = '7.8pt';
                cellPad = '1.5px 4px';
                headerPad = '4px 0 3px 0';
                headerMargin = '3px';
                congTitleSize = '11.5pt';
                reportTitleSize = '9.5pt';
                tableMarginTop = '2px';
            } else if (totalRows <= 54) {
                rowHeightPx = 14.5;
                fontSizePt = '6.6pt';
                nameFontSizePt = '7.1pt';
                cellPad = '1px 3px';
                headerPad = '3px 0 2px 0';
                headerMargin = '2px';
                congTitleSize = '11pt';
                reportTitleSize = '9pt';
                tableMarginTop = '1px';
            } else {
                // Para listas muy grandes (55 a 75+)
                rowHeightPx = Math.max(11, Math.floor(750 / totalRows));
                fontSizePt = '6pt';
                nameFontSizePt = '6.5pt';
                cellPad = '0.5px 2px';
                headerPad = '2px 0 2px 0';
                headerMargin = '2px';
                congTitleSize = '10.5pt';
                reportTitleSize = '8.5pt';
                tableMarginTop = '1px';
            }

            const rowsHtml = data.map((row, index) => {
                const groupObj = groups.find(g => g.id === row.currentGroupId);
                const groupName = row.currentGroupId === 'unassigned' ? 'Sin Grupo' : 
                                 row.currentGroupId === 'estudiante_vmt' ? 'Escuela VMT' : 
                                 row.currentGroupId === 'sacado' ? 'Sacado de la congregación' :
                                 groupObj?.nombre || 'Grupo';
                
                const phone = row.publisher.telefono_personal || row.publisher.contacto_emergencia || '--';
                const name = row.publisher.nombre_completo || row.publisher.nombre;
                const pStats = row.pStats;

                return `
                    <tr style="border-bottom: 1px solid #e2e8f0; height: ${rowHeightPx}px; max-height: ${rowHeightPx}px; line-height: 1.1; ${index % 2 === 1 ? 'background-color: #f8fafc;' : ''}">
                        <td style="padding: ${cellPad}; text-align: center; font-size: ${fontSizePt}; color: #475569; font-weight: bold; border-right: 1px solid #cbd5e1; width: 28px; line-height: 1.1;">${index + 1}</td>
                        <td style="padding: ${cellPad}; font-size: ${nameFontSizePt}; color: #0f172a; font-weight: bold; border-right: 1px solid #cbd5e1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; line-height: 1.1;" title="${name}">${name}</td>
                        <td style="padding: ${cellPad}; font-size: ${fontSizePt}; color: #334155; border-right: 1px solid #cbd5e1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; line-height: 1.1;" title="${row.role || 'Publicador'}">${row.role || 'Publicador'}</td>
                        <td style="padding: ${cellPad}; text-align: center; font-size: ${fontSizePt}; color: #334155; border-right: 1px solid #cbd5e1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; line-height: 1.1;">${groupName}</td>
                        <td style="padding: ${cellPad}; text-align: center; font-size: ${fontSizePt}; color: #475569; border-right: ${isPioneerList ? '1px solid #cbd5e1;' : 'none;'}; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; line-height: 1.1;">${phone}</td>
                        ${isPioneerList ? `
                            <td style="padding: ${cellPad}; text-align: center; font-size: ${fontSizePt}; font-weight: bold; color: #0f172a; border-right: 1px solid #cbd5e1; line-height: 1.1;">
                                ${pStats ? pStats.actual.toFixed(1) : '--'}
                            </td>
                            <td style="padding: ${cellPad}; text-align: center; font-size: ${fontSizePt}; color: #64748b; border-right: 1px solid #cbd5e1; line-height: 1.1;">
                                ${pStats && !pStats.isExempt ? pStats.expected.toFixed(1) : '--'}
                            </td>
                            <td style="padding: ${cellPad}; text-align: center; font-size: ${fontSizePt}; font-weight: bold; color: ${pStats?.isExempt ? '#059669' : (pStats?.diff || 0) >= 0 ? '#059669' : '#dc2626'}; border-right: 1px solid #cbd5e1; line-height: 1.1;">
                                ${pStats ? (pStats.isExempt ? 'Eximido' : (pStats.diff >= 0 ? `+${pStats.diff.toFixed(1)}` : pStats.diff.toFixed(1))) : '--'}
                            </td>
                            <td style="padding: ${cellPad}; text-align: center; font-size: ${fontSizePt}; font-weight: bold; color: ${pStats?.isExempt ? '#059669' : (pStats?.diff || 0) >= 0 ? '#059669' : '#dc2626'}; line-height: 1.1;">
                                ${pStats ? (pStats.isExempt ? 'Eximido' : (pStats.diff >= 0 ? 'Cumpliendo' : `Faltan ${Math.abs(pStats.diff).toFixed(1)}h`)) : '--'}
                            </td>
                        ` : ''}
                    </tr>
                `;
            }).join('');

            const singlePageHtml = `
                <div class="s21-card-page single-sheet-page" style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #0f172a; padding: 12px 18px; background: #ffffff; width: 794px; height: 1123px; max-height: 1123px; box-sizing: border-box; margin: 0 auto; display: flex; flex-direction: column; justify-content: space-between; overflow: hidden;">
                    <div style="flex: 1; display: flex; flex-direction: column; min-height: 0; overflow: hidden;">
                        <!-- Header -->
                        <div style="border-bottom: 2px solid #0f172a; padding: ${headerPad}; margin-bottom: ${headerMargin}; display: flex; justify-content: space-between; align-items: flex-end; shrink-0;">
                            <div>
                                <div style="font-size: ${congTitleSize}; font-weight: 900; letter-spacing: -0.5px; text-transform: uppercase; color: #0f172a; line-height: 1.1;">${congName}</div>
                                <div style="font-size: ${reportTitleSize}; font-weight: bold; color: #1e3a8a; margin-top: 1px; line-height: 1.15;">${title}</div>
                                <div style="font-size: 7.5pt; color: #64748b; margin-top: 1px;">Año de Servicio ${serviceYear} &bull; Emitido: ${todayStr}</div>
                            </div>
                            <div style="text-align: right;">
                                <div style="display: inline-block; background: #f1f5f9; border: 1px solid #cbd5e1; border-radius: 6px; padding: 2px 7px; font-size: 8pt; font-weight: bold; color: #0f172a;">
                                    Total: ${totalRows} publicadores (1 hoja)
                                </div>
                            </div>
                        </div>

                        ${isPioneerList ? `
                            <!-- Pioneer Summary Banner -->
                            <div style="display: flex; gap: 6px; margin-bottom: 4px; shrink-0;">
                                <div style="flex: 1; background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 5px; padding: 3px 5px; text-align: center;">
                                    <div style="font-size: 6.5pt; font-weight: bold; color: #64748b; text-transform: uppercase;">Horas Acumuladas</div>
                                    <div style="font-size: 9.5pt; font-weight: 900; color: #0f172a; margin-top: 1px;">${totalPioneerHours.toFixed(1)} hrs</div>
                                </div>
                                <div style="flex: 1; background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 5px; padding: 3px 5px; text-align: center;">
                                    <div style="font-size: 6.5pt; font-weight: bold; color: #166534; text-transform: uppercase;">Cumpliendo Meta</div>
                                    <div style="font-size: 9.5pt; font-weight: 900; color: #15803d; margin-top: 1px;">${onTrackCount} precursores</div>
                                </div>
                                <div style="flex: 1; background: ${deficitCount > 0 ? '#fff1f2' : '#f8fafc'}; border: 1px solid ${deficitCount > 0 ? '#fecdd3' : '#cbd5e1'}; border-radius: 5px; padding: 3px 5px; text-align: center;">
                                    <div style="font-size: 6.5pt; font-weight: bold; color: ${deficitCount > 0 ? '#9f1239' : '#64748b'}; text-transform: uppercase;">Con Déficit</div>
                                    <div style="font-size: 9.5pt; font-weight: 900; color: ${deficitCount > 0 ? '#be123c' : '#475569'}; margin-top: 1px;">${deficitCount} precursores</div>
                                </div>
                                ${exemptCount > 0 ? `
                                    <div style="flex: 1; background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 5px; padding: 3px 5px; text-align: center;">
                                        <div style="font-size: 6.5pt; font-weight: bold; color: #64748b; text-transform: uppercase;">Eximidos</div>
                                        <div style="font-size: 9.5pt; font-weight: 900; color: #475569; margin-top: 1px;">${exemptCount}</div>
                                    </div>
                                ` : ''}
                            </div>
                        ` : ''}

                        <!-- Data Table -->
                        <table style="width: 100%; border-collapse: collapse; border: 1.5px solid #0f172a; table-layout: fixed; margin-top: ${tableMarginTop};">
                            <thead>
                                <tr style="background-color: #0f172a; color: #ffffff; height: 24px;">
                                    <th style="padding: 2px 2px; font-size: ${fontSizePt}; font-weight: bold; width: 28px; text-align: center; border-right: 1px solid #334155;">#</th>
                                    <th style="padding: 2px 5px; font-size: ${nameFontSizePt}; font-weight: bold; text-align: left; border-right: 1px solid #334155;">Publicador / Nombre</th>
                                    <th style="padding: 2px 5px; font-size: ${fontSizePt}; font-weight: bold; width: ${isPioneerList ? '105px' : '145px'}; text-align: left; border-right: 1px solid #334155;">Nombramiento</th>
                                    <th style="padding: 2px 4px; font-size: ${fontSizePt}; font-weight: bold; width: ${isPioneerList ? '75px' : '105px'}; text-align: center; border-right: 1px solid #334155;">Grupo</th>
                                    <th style="padding: 2px 4px; font-size: ${fontSizePt}; font-weight: bold; width: ${isPioneerList ? '85px' : '115px'}; text-align: center; border-right: ${isPioneerList ? '1px solid #334155;' : 'none;'}">Teléfono</th>
                                    ${isPioneerList ? `
                                        <th style="padding: 2px 2px; font-size: ${fontSizePt}; font-weight: bold; width: 55px; text-align: center; border-right: 1px solid #334155;">Horas</th>
                                        <th style="padding: 2px 2px; font-size: ${fontSizePt}; font-weight: bold; width: 48px; text-align: center; border-right: 1px solid #334155;">Meta</th>
                                        <th style="padding: 2px 2px; font-size: ${fontSizePt}; font-weight: bold; width: 52px; text-align: center; border-right: 1px solid #334155;">Dif.</th>
                                        <th style="padding: 2px 2px; font-size: ${fontSizePt}; font-weight: bold; width: 80px; text-align: center;">Estado</th>
                                    ` : ''}
                                </tr>
                            </thead>
                            <tbody>
                                ${rowsHtml}
                            </tbody>
                            ${isPioneerList ? `
                                <tfoot>
                                    <tr style="background-color: #f1f5f9; border-top: 1.5px solid #0f172a; height: 22px;">
                                        <td colspan="5" style="padding: 2px 5px; text-align: right; font-weight: 900; font-size: 7.5pt; color: #0f172a; border-right: 1px solid #cbd5e1;">
                                            TOTALES:
                                        </td>
                                        <td style="padding: 2px 2px; text-align: center; font-weight: 900; font-size: 8pt; color: #0f172a; border-right: 1px solid #cbd5e1;">
                                            ${totalPioneerHours.toFixed(1)}
                                        </td>
                                        <td style="padding: 2px 2px; text-align: center; font-weight: bold; font-size: 7.5pt; color: #64748b; border-right: 1px solid #cbd5e1;">
                                            ${totalExpectedHours.toFixed(1)}
                                        </td>
                                        <td style="padding: 2px 2px; text-align: center; font-weight: 900; font-size: 7.5pt; color: ${totalPioneerHours >= totalExpectedHours ? '#059669' : '#dc2626'}; border-right: 1px solid #cbd5e1;">
                                            ${(totalPioneerHours - totalExpectedHours) >= 0 ? `+${(totalPioneerHours - totalExpectedHours).toFixed(1)}` : (totalPioneerHours - totalExpectedHours).toFixed(1)}
                                        </td>
                                        <td style="padding: 2px 2px; text-align: center; font-size: 7pt; font-weight: bold; color: #475569;">
                                            ${onTrackCount}/${totalRows} al día
                                        </td>
                                    </tr>
                                </tfoot>
                            ` : ''}
                        </table>
                    </div>

                    <!-- Footer notes -->
                    <div style="margin-top: 4px; font-size: 6.8pt; color: #64748b; display: flex; justify-content: space-between; border-top: 1px solid #e2e8f0; padding-top: 3px; shrink-0;">
                        <div>Documento generado para uso interno de la congregación &bull; Registro confidencial</div>
                        <div>Total: ${totalRows} publicadores &bull; Hoja única</div>
                    </div>
                </div>
            `;

            return { 
                tableHtml: singlePageHtml, 
                pages: [singlePageHtml], 
                fileName, 
                title, 
                serviceYear, 
                isFitToOnePage: true 
            };
        }

        // MODO 2: MÚLTIPLES PÁGINAS (PAGINACIÓN LIMPIA)
        const pageSize = 26;
        const totalPages = Math.max(1, Math.ceil(totalRows / pageSize));
        const pages: string[] = [];

        for (let p = 0; p < totalPages; p++) {
            const pageData = data.slice(p * pageSize, (p + 1) * pageSize);
            const startIdx = p * pageSize;

            const pageRowsHtml = pageData.map((row, index) => {
                const groupObj = groups.find(g => g.id === row.currentGroupId);
                const groupName = row.currentGroupId === 'unassigned' ? 'Sin Grupo' : 
                                 row.currentGroupId === 'estudiante_vmt' ? 'Escuela VMT' : 
                                 row.currentGroupId === 'sacado' ? 'Sacado de la congregación' :
                                 groupObj?.nombre || 'Grupo';
                
                const phone = row.publisher.telefono_personal || row.publisher.contacto_emergencia || '--';
                const name = row.publisher.nombre_completo || row.publisher.nombre;
                const pStats = row.pStats;

                return `
                    <tr style="border-bottom: 1px solid #e2e8f0; height: 26px; line-height: 1.2; ${index % 2 === 1 ? 'background-color: #f8fafc;' : ''}">
                        <td style="padding: 4px 6px; text-align: center; font-size: 8.5pt; color: #475569; font-weight: bold; border-right: 1px solid #cbd5e1; width: 32px;">${startIdx + index + 1}</td>
                        <td style="padding: 4px 8px; font-size: 9pt; color: #0f172a; font-weight: bold; border-right: 1px solid #cbd5e1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;" title="${name}">${name}</td>
                        <td style="padding: 4px 8px; font-size: 8.5pt; color: #334155; border-right: 1px solid #cbd5e1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;" title="${row.role || 'Publicador'}">${row.role || 'Publicador'}</td>
                        <td style="padding: 4px 6px; text-align: center; font-size: 8.5pt; color: #334155; border-right: 1px solid #cbd5e1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${groupName}</td>
                        <td style="padding: 4px 6px; text-align: center; font-size: 8.5pt; color: #475569; border-right: ${isPioneerList ? '1px solid #cbd5e1;' : 'none;'}; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${phone}</td>
                        ${isPioneerList ? `
                            <td style="padding: 4px 6px; text-align: center; font-size: 9pt; font-weight: bold; color: #0f172a; border-right: 1px solid #cbd5e1;">
                                ${pStats ? pStats.actual.toFixed(1) : '--'}
                            </td>
                            <td style="padding: 4px 6px; text-align: center; font-size: 8.5pt; color: #64748b; border-right: 1px solid #cbd5e1;">
                                ${pStats && !pStats.isExempt ? pStats.expected.toFixed(1) : '--'}
                            </td>
                            <td style="padding: 4px 6px; text-align: center; font-size: 8.5pt; font-weight: bold; color: ${pStats?.isExempt ? '#059669' : (pStats?.diff || 0) >= 0 ? '#059669' : '#dc2626'}; border-right: 1px solid #cbd5e1;">
                                ${pStats ? (pStats.isExempt ? 'Eximido' : (pStats.diff >= 0 ? `+${pStats.diff.toFixed(1)}` : pStats.diff.toFixed(1))) : '--'}
                            </td>
                            <td style="padding: 4px 6px; text-align: center; font-size: 8pt; font-weight: bold; color: ${pStats?.isExempt ? '#059669' : (pStats?.diff || 0) >= 0 ? '#059669' : '#dc2626'};">
                                ${pStats ? (pStats.isExempt ? 'Eximido' : (pStats.diff >= 0 ? 'Cumpliendo' : `Faltan ${Math.abs(pStats.diff).toFixed(1)}h`)) : '--'}
                            </td>
                        ` : ''}
                    </tr>
                `;
            }).join('');

            const pageHtml = `
                <div class="s21-card-page" style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #0f172a; padding: 18px 24px; background: #ffffff; width: 794px; height: 1123px; max-height: 1123px; box-sizing: border-box; margin: 0 auto; display: flex; flex-direction: column; justify-content: space-between; overflow: hidden;">
                    <div style="flex: 1; display: flex; flex-direction: column; min-height: 0;">
                        <!-- Header -->
                        <div style="border-bottom: 2px solid #0f172a; padding-bottom: 10px; margin-bottom: 12px; display: flex; justify-content: space-between; align-items: flex-end; shrink-0;">
                            <div>
                                <div style="font-size: 14pt; font-weight: 900; letter-spacing: -0.5px; text-transform: uppercase; color: #0f172a;">${congName}</div>
                                <div style="font-size: 11.5pt; font-weight: bold; color: #1e3a8a; margin-top: 2px;">${title}</div>
                                <div style="font-size: 8.5pt; color: #64748b; margin-top: 2px;">Año de Servicio ${serviceYear} &bull; Emitido: ${todayStr}</div>
                            </div>
                            <div style="text-align: right;">
                                <div style="display: inline-block; background: #f1f5f9; border: 1px solid #cbd5e1; border-radius: 6px; padding: 4px 10px; font-size: 9pt; font-weight: bold; color: #0f172a;">
                                    Página ${p + 1} de ${totalPages} &bull; Total: ${totalRows}
                                </div>
                            </div>
                        </div>

                        <!-- Data Table -->
                        <table style="width: 100%; border-collapse: collapse; border: 1.5px solid #0f172a; table-layout: fixed; margin-top: 4px;">
                            <thead>
                                <tr style="background-color: #0f172a; color: #ffffff; height: 30px;">
                                    <th style="padding: 5px 4px; font-size: 8pt; font-weight: bold; width: 32px; text-align: center; border-right: 1px solid #334155;">#</th>
                                    <th style="padding: 5px 8px; font-size: 8.5pt; font-weight: bold; text-align: left; border-right: 1px solid #334155;">Publicador / Nombre</th>
                                    <th style="padding: 5px 8px; font-size: 8.5pt; font-weight: bold; width: ${isPioneerList ? '110px' : '150px'}; text-align: left; border-right: 1px solid #334155;">Nombramiento</th>
                                    <th style="padding: 5px 6px; font-size: 8.5pt; font-weight: bold; width: ${isPioneerList ? '90px' : '120px'}; text-align: center; border-right: 1px solid #334155;">Grupo</th>
                                    <th style="padding: 5px 6px; font-size: 8.5pt; font-weight: bold; width: ${isPioneerList ? '95px' : '120px'}; text-align: center; border-right: ${isPioneerList ? '1px solid #334155;' : 'none;'}">Teléfono</th>
                                    ${isPioneerList ? `
                                        <th style="padding: 5px 4px; font-size: 8pt; font-weight: bold; width: 65px; text-align: center; border-right: 1px solid #334155;">Horas</th>
                                        <th style="padding: 5px 4px; font-size: 8pt; font-weight: bold; width: 55px; text-align: center; border-right: 1px solid #334155;">Meta</th>
                                        <th style="padding: 5px 4px; font-size: 8pt; font-weight: bold; width: 60px; text-align: center; border-right: 1px solid #334155;">Dif.</th>
                                        <th style="padding: 5px 4px; font-size: 8pt; font-weight: bold; width: 90px; text-align: center;">Estado</th>
                                    ` : ''}
                                </tr>
                            </thead>
                            <tbody>
                                ${pageRowsHtml}
                            </tbody>
                        </table>
                    </div>

                    <!-- Footer notes -->
                    <div style="margin-top: 10px; font-size: 7.5pt; color: #64748b; display: flex; justify-content: space-between; border-top: 1px solid #e2e8f0; padding-top: 6px; shrink-0;">
                        <div>Documento generado para uso interno de la congregación &bull; Registro confidencial</div>
                        <div>Página ${p + 1} de ${totalPages} &bull; Total: ${totalRows} publicadores</div>
                    </div>
                </div>
            `;

            pages.push(pageHtml);
        }

        return { 
            tableHtml: pages.join(''), 
            pages, 
            fileName, 
            title, 
            serviceYear, 
            isFitToOnePage: false 
        };
    };

    const loadReportsIfNeeded = async (sYear: number) => {
        if (serviceYearReports && serviceYearReports.length > 0) {
            return serviceYearReports;
        }
        try {
            const reports = await fetchReportsForServiceYear(sYear, currentCongregation?.id);
            setServiceYearReports(reports);
            return reports;
        } catch (e) {
            console.error("Error fetching reports for S-21:", e);
            return [];
        }
    };

    const handlePreviewCardsPdf = async () => {
        if (!data || data.length === 0) {
            triggerToast('No hay publicadores en el filtro actual para generar tarjetas.', 'error');
            return;
        }
        if (isLoadingCardsPreview) return;
        setIsLoadingCardsPreview(true);

        try {
            const congName = currentCongregation?.name || 'Congregación';

            const filteredPubs = data.map(d => d.publisher);
            const reports = await loadReportsIfNeeded(serviceYear);

            // Generate S-21 Card Pages (2 in 1 A4)
            const cardPages = generateCardPagesArray(filteredPubs, reports, globalMembers, '2', serviceYear);
            
            // Build list data for variant toggle
            const { tableHtml, fileName: listFileName, title: listTitle, pages: listPages } = buildListDocumentData(fitToOnePage);

            let filterSlug = 'Publicadores';
            if (filterType === 'precursor regular') filterSlug = 'Precursores_Regulares';
            else if (filterType === 'precursor especial') filterSlug = 'Precursores_Especiales';
            else if (filterType === 'anciano') filterSlug = 'Ancianos';
            else if (filterType === 'siervo') filterSlug = 'Siervos';
            else if (filterType === 'inactivo') filterSlug = 'Inactivos';
            else if (filterType === 'no_bautizado') filterSlug = 'No_Bautizados';
            else if (filterType.startsWith('grupo:')) {
                const gid = filterType.replace('grupo:', '');
                const gName = gid === 'unassigned' ? 'Sin_Grupo' : gid === 'estudiante_vmt' ? 'Escuela_VMT' : gid === 'sacado' ? 'Sacado_de_la_Congregacion' : groups.find(g => String(g.id) === gid)?.nombre?.replace(/\s+/g, '_') || 'Grupo';
                filterSlug = `Grupo_${gName}`;
            }

            const congSlug = congName.replace(/\s+/g, '_');
            const cardsTitle = `TARJETAS S-21 - ${congName.toUpperCase()}`;
            const cardsFileName = `Tarjetas_S21_${filterSlug}_${congSlug}_${serviceYear}.pdf`;

            const listLayoutLabel = fitToOnePage ? 'Ajustado a 1 Hoja' : 'Paginado Oficial';
            const listSubtitle = fitToOnePage 
                ? `Listado oficial ajustado a 1 sola hoja (${filteredPubs.length} registros)` 
                : `Listado oficial en ${listPages.length} páginas (${filteredPubs.length} registros)`;

            const variants: DocumentPreviewVariant[] = [
                {
                    id: 'cards',
                    label: `Tarjetas S-21 (${filteredPubs.length})`,
                    icon: 'cards',
                    title: cardsTitle,
                    fileName: cardsFileName,
                    pages: cardPages,
                    layoutLabel: '2 en 1 (A4)',
                    subtitle: `Tarjetas S-21 de Registro de Publicador (${cardPages.length} páginas para ${filteredPubs.length} publicadores)`
                },
                {
                    id: 'list',
                    label: `Lista de Publicadores (${filteredPubs.length})`,
                    icon: 'table',
                    title: listTitle,
                    fileName: listFileName,
                    pages: listPages,
                    layoutLabel: listLayoutLabel,
                    subtitle: listSubtitle
                }
            ];

            setPreviewModalData({
                isOpen: true,
                pages: cardPages,
                title: cardsTitle,
                fileName: cardsFileName,
                layoutLabel: '2 en 1 (A4)',
                variants,
                activeVariantId: 'cards'
            });
        } catch (err) {
            console.error("Error generating cards preview:", err);
            triggerToast("Hubo un error al generar la vista previa de las tarjetas S-21.", 'error');
        } finally {
            setIsLoadingCardsPreview(false);
        }
    };

    const handlePreviewListPdf = async () => {
        if (!data || data.length === 0) {
            triggerToast('No hay publicadores en el filtro actual para visualizar.', 'error');
            return;
        }

        const congName = currentCongregation?.name || 'Congregación';

        const { tableHtml, pages: listPages, fileName, title } = buildListDocumentData(fitToOnePage);
        const filteredPubs = data.map(d => d.publisher);

        let filterSlug = 'Publicadores';
        if (filterType === 'precursor regular') filterSlug = 'Precursores_Regulares';
        else if (filterType === 'precursor especial') filterSlug = 'Precursores_Especiales';
        else if (filterType === 'anciano') filterSlug = 'Ancianos';
        else if (filterType === 'siervo') filterSlug = 'Siervos';
        else if (filterType === 'inactivo') filterSlug = 'Inactivos';
        else if (filterType === 'no_bautizado') filterSlug = 'No_Bautizados';
        else if (filterType.startsWith('grupo:')) {
            const gid = filterType.replace('grupo:', '');
            const gName = gid === 'unassigned' ? 'Sin_Grupo' : gid === 'estudiante_vmt' ? 'Escuela_VMT' : gid === 'sacado' ? 'Sacado_de_la_Congregacion' : groups.find(g => String(g.id) === gid)?.nombre?.replace(/\s+/g, '_') || 'Grupo';
            filterSlug = `Grupo_${gName}`;
        }
        const congSlug = congName.replace(/\s+/g, '_');
        const cardsTitle = `TARJETAS S-21 - ${congName.toUpperCase()}`;
        const cardsFileName = `Tarjetas_S21_${filterSlug}_${congSlug}_${serviceYear}.pdf`;

        // Pre-generate cards if reports are loaded or on the fly
        let cardPages: string[] = [];
        try {
            const reports = await loadReportsIfNeeded(serviceYear);
            cardPages = generateCardPagesArray(filteredPubs, reports, globalMembers, '2', serviceYear);
        } catch (e) {
            console.error("Non-fatal cards pre-generation error", e);
        }

        const listLayoutLabel = fitToOnePage ? 'Ajustado a 1 Hoja' : 'Paginado Oficial';
        const listSubtitle = fitToOnePage 
            ? `Listado oficial ajustado a 1 sola hoja (${filteredPubs.length} registros)` 
            : `Listado oficial en ${listPages.length} páginas (${filteredPubs.length} registros)`;

        const variants: DocumentPreviewVariant[] = [
            {
                id: 'list',
                label: `Lista de Publicadores (${filteredPubs.length})`,
                icon: 'table',
                title,
                fileName,
                pages: listPages,
                layoutLabel: listLayoutLabel,
                subtitle: listSubtitle
            }
        ];

        if (cardPages.length > 0) {
            variants.push({
                id: 'cards',
                label: `Tarjetas S-21 (${filteredPubs.length})`,
                icon: 'cards',
                title: cardsTitle,
                fileName: cardsFileName,
                pages: cardPages,
                layoutLabel: '2 en 1 (A4)',
                subtitle: `Tarjetas S-21 de Registro de Publicador (${cardPages.length} páginas para ${filteredPubs.length} publicadores)`
            });
        }

        setPreviewModalData({
            isOpen: true,
            pages: listPages,
            title,
            fileName,
            layoutLabel: listLayoutLabel,
            variants,
            activeVariantId: 'list'
        });
    };

    const handleToggleListFitToOnePage = (newFit: boolean) => {
        setFitToOnePage(newFit);
        const { pages: listPages } = buildListDocumentData(newFit);
        const listLayoutLabel = newFit ? 'Ajustado a 1 Hoja' : 'Paginado Oficial';
        const listSubtitle = newFit 
            ? `Listado oficial ajustado a 1 sola hoja (${data.length} registros)` 
            : `Listado oficial en ${listPages.length} páginas (${data.length} registros)`;

        setPreviewModalData(prev => {
            if (!prev) return null;
            const updatedVariants = (prev.variants || []).map(v => {
                if (v.id === 'list') {
                    return {
                        ...v,
                        pages: listPages,
                        layoutLabel: listLayoutLabel,
                        subtitle: listSubtitle
                    };
                }
                return v;
            });

            return {
                ...prev,
                pages: prev.activeVariantId === 'list' ? listPages : prev.pages,
                layoutLabel: prev.activeVariantId === 'list' ? listLayoutLabel : prev.layoutLabel,
                variants: updatedVariants
            };
        });
    };

    const handleRegenerateS21Pages = async (customConfig: S21Config): Promise<string[]> => {
        const filteredPubs = data.map(d => d.publisher);
        const reports = await loadReportsIfNeeded(serviceYear);
        return generateCardPagesArray(filteredPubs, reports, globalMembers, '2', serviceYear, customConfig);
    };

    const handleDownloadFilteredListPdf = async () => {
        if (!data || data.length === 0) {
            triggerToast('No hay publicadores en el filtro actual para descargar.', 'error');
            return;
        }

        if (isGeneratingPdf) return;
        setIsGeneratingPdf(true);

        try {
            const { tableHtml, fileName } = buildListDocumentData(fitToOnePage);
            await downloadHtmlAsPdf(tableHtml, fileName);
        } catch (err) {
            console.error("Error saving PDF:", err);
            triggerToast("Hubo un error al generar el archivo PDF. Por favor verifique e intente nuevamente.", 'error');
        } finally {
            setIsGeneratingPdf(false);
        }
    };

    const activeFilterLabel = useMemo(() => {
        if (filterType === 'todos') return 'Todos';
        if (filterType === 'precursor regular') return 'Precursores Regulares';
        if (filterType === 'precursor especial') return 'Precursores Especiales';
        if (filterType === 'precursor auxiliar') return `Precursores Auxiliares (${formatMonthLabel(currentMonthKey)})`;
        if (filterType.startsWith('auxiliar:')) return `Auxiliares (${formatMonthLabel(filterType.replace('auxiliar:', ''))})`;
        if (filterType === 'anciano') return 'Ancianos';
        if (filterType === 'siervo') return 'Siervos Ministeriales';
        if (filterType === 'inactivo') return 'Inactivos';
        if (filterType === 'no_bautizado') return 'No Bautizados';
        if (filterType === 'transferido') return 'Transferidos';
        if (filterType === 'grupo:unassigned') return 'Sin Grupo Asignado';
        if (filterType === 'grupo:estudiante_vmt') return 'Escuela VMT';
        if (filterType === 'grupo:sacado') return 'Sacado de la congregación';
        if (filterType.startsWith('grupo:')) {
            return groups.find(g => String(g.id) === filterType.replace('grupo:', ''))?.nombre || 'Grupo';
        }
        return 'Filtro activo';
    }, [filterType, currentMonthKey, groups]);

    const handleOpenDirectoryPdf = () => {
        setShowReportsMenu(false);
        if (!data || data.length === 0) {
            triggerToast('No hay publicadores en el filtro actual');
            return;
        }
        const congName = currentCongregation?.name || 'Congregación';
        const doc = buildDirectoryPdfPages(congName, activeFilterLabel, data, groups);
        setPreviewModalData({
            isOpen: true,
            pages: doc.pages,
            title: doc.title,
            fileName: doc.fileName,
            layoutLabel: doc.layoutLabel,
        });
    };

    const handleExportPublishersCsvAction = () => {
        setShowReportsMenu(false);
        if (!data || data.length === 0) {
            triggerToast('No hay datos para exportar');
            return;
        }
        const congName = currentCongregation?.name || 'Congregación';
        exportPublishersCsv(congName, activeFilterLabel, data, groups, serviceYear);
        triggerToast(`CSV exportado (${data.length} registros)`);
    };

    const handleCopyWhatsAppAction = async () => {
        setShowReportsMenu(false);
        const congName = currentCongregation?.name || 'Congregación';
        const text = buildPublishersWhatsAppSummary(congName, activeFilterLabel, data, groups, serviceYear);
        try {
            await navigator.clipboard.writeText(text);
            triggerToast('Resumen copiado para WhatsApp');
        } catch {
            triggerToast('No se pudo copiar al portapapeles');
        }
    };

      return (
        <div className="ds-card max-w-[1260px] mx-auto p-3 sm:p-4 transition-all">
            {actionToast && (
                <div className={`mb-2.5 px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-between gap-2 border ${
                    actionToast.type === 'error'
                        ? 'bg-rose-50 dark:bg-rose-950/60 text-rose-800 dark:text-rose-200 border-rose-200 dark:border-rose-800/70'
                        : 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 border-slate-800 dark:border-slate-200'
                }`}>
                    <span className="flex items-center gap-2">
                        {actionToast.type === 'error'
                            ? <AlertCircle className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400 shrink-0" />
                            : <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 dark:text-emerald-600 shrink-0" />
                        }
                        <span>{actionToast.text}</span>
                    </span>
                    <button onClick={() => setActionToast(null)} className="opacity-70 hover:opacity-100 cursor-pointer">
                        <X className="w-3.5 h-3.5" />
                    </button>
                </div>
            )}

            <div className="flex flex-col gap-2.5 mb-2.5">
                {/* Compact Header & Toolbar */}
                <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2 pb-2.5 border-b border-slate-300 dark:border-slate-800/80 min-w-0">
                    <div className="flex flex-wrap items-center justify-between lg:justify-start gap-2 min-w-0">
                        <div className="flex items-center gap-1.5 min-w-0">
                            <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 tracking-tight truncate">
                                Publicadores
                            </h2>
                            <span className="text-xs text-slate-600 dark:text-slate-400 font-mono tabular-nums whitespace-nowrap shrink-0">
                                · {data.length}/{baseData.length}
                            </span>
                        </div>

                        {/* View Switcher on mobile header right */}
                        <div className="inline-flex lg:hidden items-center p-0.5 bg-slate-200 dark:bg-slate-800 rounded-lg border border-slate-300 dark:border-slate-700 shrink-0 max-w-full">
                            <button
                                type="button"
                                onClick={() => handleChangeViewLayout('table')}
                                className={`px-2 py-1 rounded-md text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap ${
                                    viewLayout === 'table'
                                        ? 'bg-slate-900 dark:bg-blue-600 text-white shadow-sm'
                                        : 'text-slate-700 dark:text-slate-400'
                                }`}
                            >
                                <TableIcon className="w-3 h-3 shrink-0" />
                                <span>Tabla</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => handleChangeViewLayout('cards')}
                                className={`px-2 py-1 rounded-md text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap ${
                                    viewLayout === 'cards'
                                        ? 'bg-slate-900 dark:bg-blue-600 text-white shadow-sm'
                                        : 'text-slate-700 dark:text-slate-400'
                                }`}
                            >
                                <LayoutList className="w-3 h-3 shrink-0" />
                                <span>Tarjetas</span>
                            </button>
                        </div>
                    </div>

                    {/* Action buttons toolbar */}
                    <div className="flex items-center gap-1.5 flex-wrap">
                        {/* Desktop Table | Cards Switcher */}
                        <div className="hidden lg:inline-flex items-center p-0.5 bg-slate-200 dark:bg-slate-800 rounded-lg border border-slate-300 dark:border-slate-700 mr-0.5">
                            <button
                                type="button"
                                onClick={() => handleChangeViewLayout('table')}
                                className={`px-2.5 py-1 rounded-md text-xs font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap transition-colors ${
                                    viewLayout === 'table'
                                        ? 'bg-slate-900 dark:bg-blue-600 text-white shadow-sm'
                                        : 'text-slate-700 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white'
                                }`}
                                title="Vista tabla compacta prioritaria para PC"
                            >
                                <TableIcon className="w-3.5 h-3.5" />
                                <span>Tabla</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => handleChangeViewLayout('cards')}
                                className={`px-2.5 py-1 rounded-md text-xs font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap transition-colors ${
                                    viewLayout === 'cards'
                                        ? 'bg-slate-900 dark:bg-blue-600 text-white shadow-sm'
                                        : 'text-slate-700 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white'
                                }`}
                                title="Vista de tarjetas"
                            >
                                <LayoutList className="w-3.5 h-3.5" />
                                <span>Tarjetas</span>
                            </button>
                        </div>

                        {/* Reportes Dropdown */}
                        <div className="relative" ref={reportsMenuRef}>
                            <button
                                type="button"
                                onClick={() => setShowReportsMenu(prev => !prev)}
                                className="h-8 px-3 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/60 dark:hover:bg-blue-900/60 text-blue-800 dark:text-blue-200 border border-blue-200 dark:border-blue-800 whitespace-nowrap shrink-0 cursor-pointer"
                            >
                                <BarChart3 className="w-3.5 h-3.5" />
                                <span>Reportes</span>
                                <ChevronDown className="w-3 h-3 opacity-75" />
                            </button>

                            {showReportsMenu && (
                                <div className="absolute right-0 mt-1.5 w-64 bg-white dark:bg-slate-900 rounded-xl border border-slate-300 dark:border-slate-700 shadow-xl z-50 py-1.5 text-left">
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setShowReportsMenu(false);
                                            handlePreviewListPdf();
                                        }}
                                        className="w-full px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2.5 cursor-pointer"
                                    >
                                        <FileText className="w-4 h-4 text-blue-600 shrink-0" />
                                        <div>
                                            <div className="font-bold">Lista Oficial PDF ({data.length})</div>
                                            <div className="text-[10px] text-slate-500 dark:text-slate-400">{fitToOnePage ? 'Modo 1 Hoja A4 automático' : 'Modo multipágina'}</div>
                                        </div>
                                    </button>

                                    <button
                                        type="button"
                                        onClick={() => {
                                            setShowReportsMenu(false);
                                            handlePreviewCardsPdf();
                                        }}
                                        className="w-full px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2.5 cursor-pointer"
                                    >
                                        <IdCard className="w-4 h-4 text-blue-600 shrink-0" />
                                        <div>
                                            <div className="font-bold">Tarjetas S-21 ({data.length})</div>
                                            <div className="text-[10px] text-slate-500 dark:text-slate-400">Año {serviceYear} · Formato 2 en 1</div>
                                        </div>
                                    </button>

                                    <button
                                        type="button"
                                        onClick={handleOpenDirectoryPdf}
                                        className="w-full px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2.5 cursor-pointer"
                                    >
                                        <Contact className="w-4 h-4 text-emerald-600 shrink-0" />
                                        <div>
                                            <div className="font-bold">Directorio Telefónico PDF</div>
                                            <div className="text-[10px] text-slate-500 dark:text-slate-400">Teléfonos, emergencias y direcciones</div>
                                        </div>
                                    </button>

                                    <button
                                        type="button"
                                        onClick={() => {
                                            setShowReportsMenu(false);
                                            handleDownloadFilteredListPdf();
                                        }}
                                        className="w-full px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2.5 cursor-pointer"
                                    >
                                        <Download className="w-4 h-4 text-rose-600 shrink-0" />
                                        <div>
                                            <div className="font-bold">Descargar Lista PDF Directo</div>
                                            <div className="text-[10px] text-slate-500 dark:text-slate-400">Generar y descargar archivo</div>
                                        </div>
                                    </button>

                                    <div className="my-1 border-t border-slate-100 dark:border-slate-800" />

                                    <button
                                        type="button"
                                        onClick={handleExportPublishersCsvAction}
                                        className="w-full px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2.5 cursor-pointer"
                                    >
                                        <Download className="w-4 h-4 text-emerald-600 shrink-0" />
                                        <div>
                                            <div className="font-bold">Exportar Filtro a CSV / Excel</div>
                                            <div className="text-[10px] text-slate-500 dark:text-slate-400">Incluye horas de precursores y contactos</div>
                                        </div>
                                    </button>

                                    <button
                                        type="button"
                                        onClick={handleCopyWhatsAppAction}
                                        className="w-full px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2.5 cursor-pointer"
                                    >
                                        <Copy className="w-4 h-4 text-sky-600 shrink-0" />
                                        <div>
                                            <div className="font-bold">Copiar Resumen WhatsApp</div>
                                            <div className="text-[10px] text-slate-500 dark:text-slate-400">Distribución y déficit de precursores</div>
                                        </div>
                                    </button>

                                    <div className="my-1 border-t border-slate-100 dark:border-slate-800" />

                                    <button
                                        type="button"
                                        onClick={() => {
                                            setShowReportsMenu(false);
                                            setShowBulkCardsModal(true);
                                        }}
                                        className="w-full px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2.5 cursor-pointer"
                                    >
                                        <Printer className="w-4 h-4 text-slate-500 shrink-0" />
                                        <div>
                                            <div className="font-bold">Configuración Avanzada S-21</div>
                                            <div className="text-[10px] text-slate-500 dark:text-slate-400">Selección por grupo, 1 o 2 tarjetas</div>
                                        </div>
                                    </button>
                                </div>
                            )}
                        </div>

                        {currentCongregation && (
                            <button
                                onClick={() => {
                                    const shareUrl = `${window.location.origin}${window.location.pathname}?view=publisher_report&congregation_id=${currentCongregation.id}`;
                                    navigator.clipboard.writeText(shareUrl).then(() => {
                                        setCopiedShare(true);
                                        triggerToast('Enlace público copiado al portapapeles');
                                        setTimeout(() => setCopiedShare(false), 2500);
                                    }).catch(() => {
                                        triggerToast('No se pudo copiar el enlace', 'error');
                                    });
                                }}
                                className={`h-8 px-3 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 border whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                                    copiedShare
                                        ? 'bg-emerald-600 text-white border-emerald-700'
                                        : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700'
                                }`}
                                title="Compartir lista de precursores y fichas S-21"
                            >
                                {copiedShare ? <CheckCircle2 className="w-3.5 h-3.5 shrink-0" /> : <Share2 className="w-3.5 h-3.5 shrink-0" strokeWidth={2.2} />}
                                <span>{copiedShare ? 'Copiado' : 'Compartir'}</span>
                            </button>
                        )}

                        {!isReadOnly && (
                            <button
                                onClick={() => {
                                    setNewPubGroupId(groups[0] ? String(groups[0].id) : 'unassigned');
                                    setShowCreatePublisherModal(true);
                                }}
                                className="h-8 px-3 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 bg-slate-900 hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                                title="Registrar un nuevo publicador (Bautizado o No Bautizado)"
                            >
                                <UserPlus className="w-3.5 h-3.5 shrink-0" strokeWidth={2.3} />
                                <span>Nuevo</span>
                            </button>
                        )}

                        {!isReadOnly && (
                            <button
                                onClick={handleToggleEditMode}
                                className={`h-8 px-3 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 border whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                                    isEditMode 
                                    ? 'bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-700' 
                                    : 'bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/50 dark:hover:bg-amber-900/50 text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-800'
                                }`}
                                title={isEditMode ? 'Desactivar modo edición' : 'Activar modo edición'}
                            >
                                {isEditMode ? <Unlock className="w-3.5 h-3.5 shrink-0" strokeWidth={2.3} /> : <Lock className="w-3.5 h-3.5 shrink-0" strokeWidth={2.3} />}
                                <span>{isEditMode ? 'Edición Activa' : 'Editar'}</span>
                            </button>
                        )}

                        {isEditMode && (
                            <button
                                onClick={() => setShowGroupModal(true)}
                                className="h-8 px-3 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 bg-slate-800 hover:bg-slate-700 text-white whitespace-nowrap shrink-0 cursor-pointer"
                                title="Gestionar Grupos de Predicación"
                            >
                                <Layers className="w-3.5 h-3.5 shrink-0" strokeWidth={2.2} />
                                <span>Grupos</span>
                            </button>
                        )}
                    </div>
                </div>

                {/* Compact 1-Row Sticky Search & Filter Bar (Clean input without overlapping icons) */}
                <div className="sticky top-0 z-30 bg-slate-200/90 dark:bg-slate-900/95 backdrop-blur-md py-2 -mx-3 sm:-mx-4 px-3 sm:px-4 border-y border-slate-300 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                    <div className="sm:col-span-5 relative">
                        <input 
                            type="text" 
                            placeholder="Buscar publicador por nombre..." 
                            value={searchTerm}
                            onChange={e => setSearchTerm(e.target.value)}
                            className="ds-input h-9 text-xs pr-8"
                        />
                        {searchTerm && (
                            <button
                                onClick={() => setSearchTerm('')}
                                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-0.5 cursor-pointer"
                                title="Limpiar búsqueda"
                            >
                                <X className="w-3.5 h-3.5" />
                            </button>
                        )}
                    </div>

                    <div className="sm:col-span-2 relative">
                        <select
                            value={serviceYear}
                            onChange={(e) => setServiceYear(Number(e.target.value))}
                            className="ds-select h-9 text-xs font-semibold pr-7 cursor-pointer"
                            title="Seleccionar Año de Servicio"
                        >
                            {availableServiceYears.map(yr => (
                                <option key={yr} value={yr}>Año {yr}</option>
                            ))}
                        </select>
                        <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>

                    <div className="sm:col-span-5 relative">
                        <select
                            value={filterType}
                            onChange={(e) => setFilterType(e.target.value)}
                            className="ds-select h-9 text-xs font-semibold pr-7 cursor-pointer"
                        >
                            <option value="todos">Todos los Publicadores ({baseData.length})</option>
                            
                            <optgroup label="Nombramiento / Estado">
                                <option value="no_bautizado">No Bautizados ({stats.noBautizados})</option>
                                <option value="anciano">Ancianos ({stats.ancianos})</option>
                                <option value="siervo">Siervos Ministeriales ({stats.siervos})</option>
                                <option value="precursor regular">Precursores Regulares ({stats.precursoresRegulares})</option>
                                <option value="precursor especial">Precursores Especiales ({stats.precursoresEspeciales})</option>
                                <option value="precursor auxiliar">Precursores Auxiliares del Mes ({currentMonthAuxCount})</option>
                                <option value="inactivo">Inactivos ({stats.inactivos})</option>
                                <option value="transferido">Transferidos ({stats.transferidos})</option>
                            </optgroup>

                            <optgroup label="Grupos de Predicación">
                                {groups.map(g => (
                                    <option key={g.id} value={`grupo:${g.id}`}>
                                        {g.nombre} ({groupCounts[String(g.id)] || 0})
                                    </option>
                                ))}
                                {(!hasSacadoGroup || (groupCounts['sacado'] || 0) > 0) && (
                                    <option value="grupo:sacado">Sacado de la congregación ({groupCounts['sacado'] || 0})</option>
                                )}
                                <option value="grupo:estudiante_vmt">Escuela VMT ({groupCounts['estudiante_vmt'] || 0})</option>
                                <option value="grupo:unassigned">Sin Grupo Asignado ({groupCounts['unassigned'] || 0})</option>
                            </optgroup>
                        </select>
                        <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>
                </div>

                {/* Hairline Clickable KPI Strip (Hidden immediately while typing or filtering) */}
                {(() => {
                    const isSearching = searchTerm.trim() !== '';
                    const isFiltered = filterType !== 'todos' || isSearching;
                    if (isSearching) return null;

                    if (isFiltered) {
                        return (
                            <div className="flex items-center justify-between gap-2 px-2.5 py-1 rounded-md bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs">
                                <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300 truncate">
                                    <span className="font-semibold text-slate-800 dark:text-slate-100">{activeFilterLabel}</span>
                                    <span aria-hidden="true">·</span>
                                    <span className="font-mono tabular-nums">{data.length} de {baseData.length}</span>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => { setFilterType('todos'); setSearchTerm(''); }}
                                    className="text-[11px] font-bold text-rose-600 dark:text-rose-400 hover:underline inline-flex items-center gap-1 shrink-0 cursor-pointer"
                                >
                                    <X className="w-3 h-3" />
                                    <span>Limpiar</span>
                                </button>
                            </div>
                        );
                    }

                    const kpis: Array<{ key: string; label: string; value: number; accent: string }> = [
                        { key: 'todos', label: 'Total', value: baseData.length, accent: 'text-slate-900 dark:text-white' },
                        { key: 'anciano', label: 'Ancianos', value: stats.ancianos, accent: 'text-blue-700 dark:text-blue-400' },
                        { key: 'siervo', label: 'Siervos', value: stats.siervos, accent: 'text-indigo-700 dark:text-indigo-400' },
                        { key: 'precursor regular', label: 'P. Regulares', value: stats.precursoresRegulares, accent: 'text-amber-700 dark:text-amber-400' },
                        { key: 'precursor auxiliar', label: 'P. Auxiliares', value: currentMonthAuxCount, accent: 'text-orange-700 dark:text-orange-400' },
                        { key: 'no_bautizado', label: 'No Baut.', value: stats.noBautizados, accent: 'text-emerald-700 dark:text-emerald-400' },
                        { key: 'inactivo', label: 'Inactivos', value: stats.inactivos, accent: 'text-rose-700 dark:text-rose-400' },
                    ];

                    return (
                        <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 divide-x divide-y md:divide-y-0 divide-slate-300 dark:divide-slate-800 border border-slate-300 dark:border-slate-800 rounded-lg bg-slate-200/80 dark:bg-slate-950/30 overflow-hidden">
                            {kpis.map((k, kIdx) => (
                                <button
                                    key={k.key}
                                    type="button"
                                    onClick={() => setFilterType(k.key)}
                                    className={`min-w-0 px-2.5 py-1.5 text-left transition-colors cursor-pointer hover:bg-white dark:hover:bg-slate-900/70 ${
                                        kIdx === 0 ? 'col-span-2 sm:col-span-1' : ''
                                    }`}
                                >
                                    <div className="text-[10px] font-bold text-slate-600 dark:text-slate-400 truncate">
                                        {k.label}
                                    </div>
                                    <div className={`text-sm font-extrabold font-mono tabular-nums leading-tight ${k.accent}`}>
                                        {k.value}
                                    </div>
                                </button>
                            ))}
                        </div>
                    );
                })()}

                {/* Micro-bar for active auxiliary pioneer months (hidden while typing search) */}
                {!searchTerm.trim() && (filterType === 'precursor auxiliar' || filterType.startsWith('auxiliar:')) && (
                    <div className="px-2.5 py-1.5 bg-amber-50/90 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 rounded-lg flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-1.5 text-xs font-bold text-amber-900 dark:text-amber-200">
                            <Award className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                            <span>Auxiliares: <span className="text-amber-700 dark:text-amber-300 font-semibold">{formatMonthLabel(filterType.startsWith('auxiliar:') ? filterType.replace('auxiliar:', '') : currentMonthKey)}</span></span>
                        </div>
                        {serviceYearMonths.filter(m => (auxiliaryByMonth[m]?.size || 0) > 0).length > 1 && (
                            <div className="flex items-center gap-1 flex-wrap">
                                {serviceYearMonths
                                    .filter(m => (auxiliaryByMonth[m]?.size || 0) > 0)
                                    .map(mKey => {
                                        const count = auxiliaryByMonth[mKey]?.size || 0;
                                        const isSelected = (filterType === 'precursor auxiliar' && mKey === currentMonthKey) || filterType === `auxiliar:${mKey}`;
                                        return (
                                            <button
                                                key={mKey}
                                                type="button"
                                                onClick={() => setFilterType(mKey === currentMonthKey ? 'precursor auxiliar' : `auxiliar:${mKey}`)}
                                                className={`px-2 py-0.5 rounded text-[11px] font-bold transition-colors cursor-pointer ${
                                                    isSelected
                                                        ? 'bg-amber-600 text-white'
                                                        : 'bg-white dark:bg-slate-800 text-amber-900 dark:text-amber-200 border border-amber-300 dark:border-amber-700 hover:bg-amber-100'
                                                }`}
                                            >
                                                {formatShortMonthLabel(mKey)} ({count})
                                            </button>
                                        );
                                    })}
                            </div>
                        )}
                    </div>
                )}
            </div>

            {/* COMPACT FIXED-COLUMN PC TABLE VIEW */}
            {viewLayout === 'table' && (
                <div className="mt-1.5 space-y-1.5 min-w-0">
                    <div className="text-[11px] text-slate-600 dark:text-slate-300 py-1.5 px-3 bg-slate-200/80 dark:bg-slate-800/70 rounded-lg border border-slate-300 dark:border-slate-700 flex items-center justify-between sm:hidden">
                        <span className="font-semibold">Desliza la tabla para ver todas las columnas</span>
                        <ArrowLeftRight className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400 shrink-0" />
                    </div>
                    <div className="ds-table-wrap">
                        <table className="ds-table-fixed min-w-[660px] md:min-w-[840px] text-xs">
                            <colgroup>
                                <col className="w-[34px] md:w-[44px]" />
                                <col className="w-[26%] md:w-[25%]" />
                                <col className="w-[15%] md:w-[16%]" />
                                <col className="w-[23%]" />
                                <col className="w-[18%] md:w-[17%]" />
                                <col className="w-[18%] md:w-[19%]" />
                            </colgroup>
                            <thead>
                                <tr>
                                    <th className="ds-th text-center">#</th>
                                    <th className="ds-th text-left">Publicador</th>
                                    <th className="ds-th text-center">Grupo</th>
                                    <th className="ds-th text-left">Nombramiento</th>
                                    <th className="ds-th text-right">Meta Precursor</th>
                                    <th className="ds-th text-left">Teléfono</th>
                                </tr>
                            </thead>
                        <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800/80">
                            {data.map((row, idx) => {
                                const pStats = row.pStats;
                                const role = row.role || 'Publicador';
                                const auxMonths = publisherAuxMonths[row.publisher.nombre.trim().toLowerCase()] || [];
                                const phoneText = row.publisher.telefono_personal || row.publisher.contacto_emergencia || '—';
                                const roleLower = role.toLowerCase();
                                const roleTextColor =
                                    roleLower.includes('precursor') || roleLower.includes('misionero')
                                        ? 'text-amber-700 dark:text-amber-400'
                                        : roleLower.includes('anciano')
                                        ? 'text-blue-700 dark:text-blue-400'
                                        : roleLower.includes('siervo')
                                        ? 'text-slate-700 dark:text-slate-300'
                                        : roleLower.includes('no bautizado')
                                        ? 'text-teal-700 dark:text-teal-400'
                                        : roleLower.includes('inactivo')
                                        ? 'text-rose-700 dark:text-rose-400'
                                        : 'text-slate-600 dark:text-slate-400';

                                return (
                                    <tr key={row.publisher.id || idx} className={`transition-colors ${updating === row.publisher.nombre ? 'bg-amber-50/80 dark:bg-amber-950/20' : idx % 2 === 1 ? 'bg-slate-100/90 dark:bg-slate-800/25 hover:bg-blue-100/60 dark:hover:bg-slate-800/55' : 'bg-white dark:bg-transparent hover:bg-blue-100/60 dark:hover:bg-slate-800/55'}`}>
                                        <td className="ds-td text-center font-mono tabular-nums text-[11px] text-slate-400 dark:text-slate-500">
                                            {idx + 1}
                                        </td>

                                        {/* Publicador */}
                                        <td
                                            className={`ds-td ${(!isEditMode && onSelectPublisher) ? 'cursor-pointer' : ''}`}
                                            onClick={() => !isEditMode && onSelectPublisher && onSelectPublisher(row.publisher.nombre)}
                                        >
                                            {isEditMode ? (
                                                editingPubId === row.publisher.id ? (
                                                    <div className="flex items-center gap-1 min-w-0" onClick={(e) => e.stopPropagation()}>
                                                        <input 
                                                            type="text" 
                                                            value={editingPubValue} 
                                                            onChange={(e) => setEditingPubValue(e.target.value)}
                                                            onKeyDown={(e) => {
                                                                if (e.key === 'Enter') handleSavePublisherNameCompleto(row.publisher.id, row.publisher.nombre);
                                                                else if (e.key === 'Escape') setEditingPubId(null);
                                                            }}
                                                            className="px-2 py-1 text-xs rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:ring-1 focus:ring-blue-500 font-semibold w-full min-w-0"
                                                            autoFocus
                                                        />
                                                        <button 
                                                            onClick={() => handleSavePublisherNameCompleto(row.publisher.id, row.publisher.nombre)}
                                                            className="p-1 text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 rounded cursor-pointer shrink-0"
                                                            title="Guardar nombre"
                                                        >
                                                            <Check className="w-3.5 h-3.5" />
                                                        </button>
                                                        <button 
                                                            onClick={() => setEditingPubId(null)}
                                                            className="p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded cursor-pointer shrink-0"
                                                            title="Cancelar"
                                                        >
                                                            <X className="w-3.5 h-3.5" />
                                                        </button>
                                                    </div>
                                                ) : (
                                                    <div className="flex items-center justify-between gap-1.5 group min-w-0">
                                                        <span className="font-bold text-slate-900 dark:text-white truncate" title={row.publisher.nombre_completo || row.publisher.nombre}>
                                                            {row.publisher.nombre_completo || row.publisher.nombre}
                                                        </span>
                                                        <button 
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                setEditingPubId(row.publisher.id);
                                                                setEditingPubValue(row.publisher.nombre_completo || row.publisher.nombre || '');
                                                            }}
                                                            className="p-1 text-blue-600 hover:bg-blue-50 dark:hover:bg-slate-800 rounded opacity-70 group-hover:opacity-100 cursor-pointer shrink-0"
                                                            title="Editar Nombre Completo"
                                                        >
                                                            <Edit2 className="w-3 h-3" />
                                                        </button>
                                                    </div>
                                                )
                                            ) : (
                                                <div className="flex items-center gap-1.5 font-bold text-slate-900 dark:text-slate-100 hover:text-blue-700 dark:hover:text-blue-400 transition-colors min-w-0">
                                                    <span className="truncate" title={row.publisher.nombre_completo || row.publisher.nombre}>{row.publisher.nombre_completo || row.publisher.nombre}</span>
                                                    {onSelectPublisher && <ExternalLink className="w-3 h-3 text-slate-400 shrink-0" />}
                                                </div>
                                            )}
                                        </td>

                                        {/* Grupo (Logical classification right after person) */}
                                        <td className="ds-td text-center">
                                            {isEditMode ? (
                                                <div className="flex items-center justify-center gap-1 min-w-0">
                                                    <select 
                                                        value={row.currentGroupId}
                                                        onChange={(e) => handleGroupChange(row.publisher.id, row.publisher.nombre, row.memberId, e.target.value)}
                                                        disabled={updating === row.publisher.nombre}
                                                        className={`px-1.5 py-1 rounded-md border text-[11px] cursor-pointer font-semibold w-full min-w-0 ${
                                                            (row.currentGroupId === 'unassigned' || row.currentGroupId === 'sacado')
                                                                ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-300 border-rose-300 dark:border-rose-800'
                                                                : row.currentGroupId === 'estudiante_vmt'
                                                                ? 'bg-sky-50 dark:bg-sky-950/40 text-sky-800 dark:text-sky-300 border-sky-300 dark:border-sky-800'
                                                                : 'bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 border-slate-300 dark:border-slate-700'
                                                        }`}
                                                    >
                                                        <option value="unassigned">-- Sin Grupo --</option>
                                                        {(!hasSacadoGroup || row.currentGroupId === 'sacado') && (
                                                            <option value="sacado">-- Sacado --</option>
                                                        )}
                                                        <option value="estudiante_vmt">-- Escuela VMT --</option>
                                                        {groups.map(g => (
                                                            <option key={g.id} value={g.id}>{g.nombre}</option>
                                                        ))}
                                                    </select>
                                                    <button
                                                        onClick={() => handleDeletePublisher(row.publisher.id, row.publisher.nombre)}
                                                        disabled={updating === row.publisher.nombre}
                                                        className="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer disabled:opacity-50 shrink-0"
                                                        title="Eliminar publicador"
                                                    >
                                                        <Trash2 className="w-3.5 h-3.5" />
                                                    </button>
                                                </div>
                                            ) : (
                                                <button
                                                    type="button"
                                                    disabled={isReadOnly}
                                                    onClick={() => !isReadOnly && handleToggleEditMode()}
                                                    title={isReadOnly ? undefined : 'Clic para editar grupo'}
                                                    className={`inline-flex items-center justify-center max-w-full px-2 py-0.5 rounded-md text-[11px] font-semibold border transition-colors whitespace-nowrap ${!isReadOnly ? 'cursor-pointer hover:border-blue-400' : 'cursor-default'} ${
                                                        row.currentGroupId === 'transferido' ? 'bg-purple-50 dark:bg-purple-950/50 border-purple-200 dark:border-purple-800 text-purple-700 dark:text-purple-300' :
                                                        row.currentGroupId === 'sacado' ? 'bg-rose-50 dark:bg-rose-950/50 border-rose-300 dark:border-rose-800 text-rose-800 dark:text-rose-300' :
                                                        row.currentGroupId === 'unassigned' ? 'bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300' : 
                                                        row.currentGroupId === 'estudiante_vmt' ? 'bg-sky-50 dark:bg-sky-950/50 border-sky-200 dark:border-sky-800 text-sky-700 dark:text-sky-300' : 
                                                        'bg-slate-200/80 dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-300'
                                                    }`}
                                                >
                                                    <span className="truncate">
                                                        {row.currentGroupId === 'transferido' ? 'Transferido' :
                                                         row.currentGroupId === 'sacado' ? 'Sacado' :
                                                         row.currentGroupId === 'unassigned' ? 'Sin Grupo' : 
                                                         row.currentGroupId === 'estudiante_vmt' ? 'Escuela VMT' : 
                                                         groups.find(g => g.id === row.currentGroupId)?.nombre || 'Grupo'}
                                                    </span>
                                                </button>
                                            )}
                                        </td>

                                        {/* Nombramiento & Aux */}
                                        <td className="ds-td">
                                            {isEditMode ? (
                                                editingRolePubId === row.publisher.id ? (
                                                    <div className="flex items-center gap-1 min-w-0" onClick={(e) => e.stopPropagation()}>
                                                        {!isCustomRole ? (
                                                            <select
                                                                value={['Publicador', 'Publicador no bautizado', 'Anciano', 'Siervo ministerial', 'Precursor Regular', 'Precursor Especial', 'Precursor Auxiliar', 'Inactivo'].includes(editingRoleValue) ? editingRoleValue : 'custom_role'}
                                                                onChange={(e) => {
                                                                    const val = e.target.value;
                                                                    if (val === 'custom_role') setIsCustomRole(true);
                                                                    else setEditingRoleValue(val);
                                                                }}
                                                                className="px-1.5 py-1 text-[11px] rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 font-semibold cursor-pointer w-full min-w-0"
                                                            >
                                                                <option value="Publicador">Publicador</option>
                                                                <option value="Publicador no bautizado">Publicador no bautizado</option>
                                                                <option value="Anciano">Anciano</option>
                                                                <option value="Siervo ministerial">Siervo ministerial</option>
                                                                <option value="Precursor Regular">Precursor Regular</option>
                                                                <option value="Precursor Especial">Precursor Especial</option>
                                                                <option value="Precursor Auxiliar">Precursor Auxiliar</option>
                                                                <option value="Inactivo">Inactivo</option>
                                                                <option value="custom_role">Otro (Escribir...)</option>
                                                            </select>
                                                        ) : (
                                                            <input 
                                                                type="text" 
                                                                value={editingRoleValue} 
                                                                onChange={(e) => setEditingRoleValue(e.target.value)}
                                                                placeholder="Nombramiento..."
                                                                onKeyDown={(e) => {
                                                                    if (e.key === 'Enter') handleSavePublisherRole(row, editingRoleValue);
                                                                    else if (e.key === 'Escape') setEditingRolePubId(null);
                                                                }}
                                                                className="px-1.5 py-1 text-[11px] rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-white w-full min-w-0"
                                                                autoFocus
                                                            />
                                                        )}
                                                        <button 
                                                            onClick={() => handleSavePublisherRole(row, editingRoleValue)}
                                                            className="p-0.5 text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 rounded cursor-pointer shrink-0"
                                                            title="Guardar nombramiento"
                                                        >
                                                            <Check className="w-3.5 h-3.5" />
                                                        </button>
                                                        <button 
                                                            onClick={() => setEditingRolePubId(null)}
                                                            className="p-0.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded cursor-pointer shrink-0"
                                                            title="Cancelar"
                                                        >
                                                            <X className="w-3.5 h-3.5" />
                                                        </button>
                                                    </div>
                                                ) : (
                                                    <div className="flex items-center justify-between gap-1 group min-w-0">
                                                        <span className={`font-semibold text-[11px] truncate ${roleTextColor}`} title={role}>{role}</span>
                                                        <button 
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                setEditingRolePubId(row.publisher.id);
                                                                setEditingRoleValue(role);
                                                                setIsCustomRole(!['Publicador', 'Publicador no bautizado', 'Anciano', 'Siervo ministerial', 'Precursor Regular', 'Precursor Especial', 'Precursor Auxiliar', 'Inactivo'].includes(role));
                                                            }}
                                                            className="p-1 text-blue-600 hover:bg-blue-50 dark:hover:bg-slate-800 rounded opacity-70 group-hover:opacity-100 cursor-pointer shrink-0"
                                                            title="Editar Nombramiento o Estado"
                                                        >
                                                            <Edit2 className="w-3 h-3" />
                                                        </button>
                                                    </div>
                                                )
                                            ) : (
                                                <div className="flex flex-col min-w-0">
                                                    <span className={`font-semibold text-[11.5px] truncate ${roleTextColor}`} title={role}>{role}</span>
                                                    {auxMonths.length > 0 && (
                                                        <span
                                                            className="text-[10px] font-semibold text-amber-700 dark:text-amber-300 truncate"
                                                            title={`Meses como auxiliar: ${auxMonths.map(formatShortMonthLabel).join(', ')}`}
                                                        >
                                                            Aux: {auxMonths.map(formatShortMonthLabel).join(', ')}
                                                        </span>
                                                    )}
                                                </div>
                                            )}
                                        </td>

                                        {/* Meta Precursor */}
                                        <td className="ds-td text-right font-mono tabular-nums whitespace-nowrap">
                                            {pStats ? (
                                                pStats.isExempt ? (
                                                    <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
                                                        {pStats.actual.toFixed(1)}h · Exim.
                                                    </span>
                                                ) : (
                                                    <span className="text-[11px]">
                                                        <strong className="text-slate-900 dark:text-white">{pStats.actual.toFixed(1)}</strong>
                                                        <span className="text-slate-400">/{pStats.expected.toFixed(0)}</span>
                                                        <span className={`ml-1 font-bold ${pStats.diff >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                                                            ({pStats.diff > 0 ? '+' : ''}{pStats.diff.toFixed(1)})
                                                        </span>
                                                    </span>
                                                )
                                            ) : (
                                                <span className="text-slate-300 dark:text-slate-700">—</span>
                                            )}
                                        </td>

                                        {/* Teléfono */}
                                        <td className="ds-td font-mono tabular-nums text-[11px] text-slate-600 dark:text-slate-400 truncate" title={phoneText}>
                                            {phoneText}
                                        </td>
                                    </tr>
                                );
                            })}
                            {data.length === 0 && (
                                <tr>
                                    <td colSpan={6} className="p-8 text-center text-slate-400">
                                        <div className="flex flex-col items-center gap-2">
                                            <Search className="w-7 h-7 text-slate-300 dark:text-slate-600 stroke-[1.5]" />
                                            <span className="text-xs font-medium">No se encontraron publicadores con ese criterio.</span>
                                        </div>
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                    </div>
                </div>
            )}

            {/* CARDS VIEW */}
            {viewLayout === 'cards' && (
                <div className="mt-2 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2 sm:gap-2.5 min-w-0">
                    {data.map((row, idx) => {
                        const pStats = row.pStats;
                        const role = row.role || 'Publicador';
                        const isPioneer = isAnyPioneerRole(role);
                        const auxMonths = publisherAuxMonths[row.publisher.nombre.trim().toLowerCase()] || [];
                        
                        return (
                            <div key={row.publisher.id || idx} className={`ds-card overflow-hidden flex flex-col justify-between min-w-0 ${updating === row.publisher.nombre ? 'ring-2 ring-amber-400 bg-amber-50/50 dark:bg-amber-950/20' : ''}`}>
                                <div className="p-2.5 sm:p-3 border-b border-slate-200/80 dark:border-slate-800 space-y-2 min-w-0">
                                    <div className="flex justify-between items-start gap-2 min-w-0">
                                        <div className="flex-1 min-w-0">
                                            <div 
                                                onClick={() => onSelectPublisher && onSelectPublisher(row.publisher.nombre)}
                                                className="flex items-center gap-1.5 font-bold text-sm text-slate-900 dark:text-white cursor-pointer hover:text-blue-700 dark:hover:text-blue-400 transition-colors min-w-0"
                                            >
                                                <span className="truncate">{row.publisher.nombre_completo || row.publisher.nombre}</span>
                                                <ExternalLink className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                            </div>
                                            <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-400 truncate mt-0.5">
                                                <span>{role}</span>
                                                {auxMonths.length > 0 && (
                                                    <span className="text-amber-700 dark:text-amber-300">
                                                        {' '}· Aux: {auxMonths.map(formatShortMonthLabel).join(', ')}
                                                    </span>
                                                )}
                                            </div>
                                        </div>

                                        {(row.publisher.telefono_personal || row.publisher.contacto_emergencia) && (
                                            <a 
                                                href={`tel:${(row.publisher.telefono_personal || row.publisher.contacto_emergencia || '').replace(/\s+/g, '')}`}
                                                className="flex items-center gap-1 text-[11px] font-mono tabular-nums font-bold text-blue-700 dark:text-blue-300 bg-slate-100 dark:bg-slate-800 px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 shrink-0 max-w-[135px] sm:max-w-none"
                                                title="Llamar"
                                            >
                                                <Phone className="w-3 h-3 shrink-0" />
                                                <span className="truncate">{row.publisher.telefono_personal || row.publisher.contacto_emergencia}</span>
                                            </a>
                                        )}
                                    </div>

                                    {pStats && (
                                        <div className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-mono tabular-nums font-bold border max-w-full ${(pStats.diff >= 0 || pStats.isExempt) ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800' : 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800'}`}>
                                            <span className="truncate">{pStats.actual.toFixed(1)} {pStats.isExempt ? 'h · Eximido' : `/ ${pStats.expected.toFixed(1)}h`}</span>
                                            {!pStats.isExempt && (
                                                <span className="shrink-0">({pStats.diff > 0 ? '+' : ''}{pStats.diff.toFixed(1)})</span>
                                            )}
                                        </div>
                                    )}

                                    <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center gap-1.5 sm:gap-2 min-w-0">
                                        <button
                                            type="button"
                                            onClick={() => onSelectPublisher && onSelectPublisher(row.publisher.nombre)}
                                            className="flex-1 min-w-0 flex items-center justify-center gap-1.5 px-2 sm:px-2.5 py-1.5 bg-slate-900 hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
                                        >
                                            <FileText className="w-3.5 h-3.5 shrink-0" />
                                            <span className="truncate">Ver S-21</span>
                                        </button>

                                        {!isReadOnly && (
                                            isPioneer ? (
                                                <button
                                                    type="button"
                                                    disabled={updating === row.publisher.nombre}
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        const targetRole = stripPioneerFromRole(role);
                                                        setConfirmModal({
                                                            title: 'Pasar a publicador',
                                                            message: `¿Desea cambiar el estado de ${row.publisher.nombre} a "${targetRole}"?`,
                                                            confirmLabel: 'Confirmar cambio',
                                                            variant: 'warning',
                                                            onConfirm: () => handleSavePublisherRole(row, targetRole)
                                                        });
                                                    }}
                                                    className="flex-1 min-w-0 flex items-center justify-center gap-1 px-2 sm:px-2.5 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-900 dark:bg-amber-950/50 dark:hover:bg-amber-900/60 dark:text-amber-200 border border-amber-300 dark:border-amber-700 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
                                                    title="Pasar a Publicador regular"
                                                >
                                                    <RefreshCw className="w-3.5 h-3.5 shrink-0" />
                                                    <span className="truncate">A Publicador</span>
                                                </button>
                                            ) : (
                                                <button
                                                    type="button"
                                                    disabled={updating === row.publisher.nombre}
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        const newRole = role === 'Publicador' ? 'Precursor Auxiliar' : `${role}, Precursor Auxiliar`;
                                                        handleSavePublisherRole(row, newRole);
                                                    }}
                                                    className="flex-1 min-w-0 flex items-center justify-center gap-1 px-2 sm:px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 dark:bg-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
                                                    title="Asignar como Precursor Auxiliar"
                                                >
                                                    <Sparkles className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                                                    <span className="truncate">+ Auxiliar</span>
                                                </button>
                                            )
                                        )}
                                    </div>
                                </div>
                                
                                <div className="px-2.5 py-2 bg-slate-50/90 dark:bg-slate-800/50 flex items-center justify-between gap-2 min-w-0">
                                    <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 shrink-0">Grupo</span>
                                    {isEditMode ? (
                                        <div className="flex items-center gap-1.5 flex-1 justify-end min-w-0">
                                            <select 
                                                value={row.currentGroupId}
                                                onChange={(e) => handleGroupChange(row.publisher.id, row.publisher.nombre, row.memberId, e.target.value)}
                                                disabled={updating === row.publisher.nombre}
                                                className="h-8 py-1 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-xs cursor-pointer font-bold flex-1 min-w-0 max-w-[145px]"
                                            >
                                                <option value="unassigned">-- Sin Grupo --</option>
                                                {(!hasSacadoGroup || row.currentGroupId === 'sacado') && (
                                                    <option value="sacado">-- Sacado de la congregación --</option>
                                                )}
                                                <option value="estudiante_vmt">-- Escuela VMT --</option>
                                                {groups.map(g => (
                                                    <option key={g.id} value={g.id}>{g.nombre}</option>
                                                ))}
                                            </select>
                                            <button 
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    setRolePromptTarget({ row, value: row.role || 'Publicador' });
                                                }}
                                                className="w-8 h-8 p-0 flex items-center justify-center bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg cursor-pointer shrink-0"
                                                title="Editar Rol"
                                            >
                                                <Award className="w-3.5 h-3.5" />
                                            </button>
                                            <button 
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    handleDeletePublisher(row.publisher.id, row.publisher.nombre);
                                                }}
                                                disabled={updating === row.publisher.nombre}
                                                className="w-8 h-8 p-0 flex items-center justify-center bg-rose-600 hover:bg-rose-700 text-white rounded-lg cursor-pointer disabled:opacity-50 shrink-0"
                                                title="Eliminar Publicador"
                                            >
                                                <Trash2 className="w-3.5 h-3.5" />
                                            </button>
                                        </div>
                                    ) : (
                                        <button
                                            type="button"
                                            disabled={isReadOnly}
                                            onClick={() => !isReadOnly && handleToggleEditMode()}
                                            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[11px] font-bold border transition-colors ${!isReadOnly ? 'cursor-pointer hover:border-blue-400' : 'cursor-default'} ${
                                                row.currentGroupId === 'sacado' ? 'bg-rose-50 dark:bg-rose-950/60 border-rose-300 dark:border-rose-800 text-rose-800 dark:text-rose-300' :
                                                row.currentGroupId === 'unassigned' ? 'bg-rose-50 dark:bg-rose-950/60 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300' : 
                                                row.currentGroupId === 'estudiante_vmt' ? 'bg-sky-50 dark:bg-sky-950/60 border-sky-200 dark:border-sky-800 text-sky-700 dark:text-sky-300' : 
                                                'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                                            }`}
                                        >
                                            <span>
                                                {row.currentGroupId === 'sacado' ? 'Sacado de la congregación' :
                                                 row.currentGroupId === 'unassigned' ? 'Sin Grupo' : 
                                                 row.currentGroupId === 'estudiante_vmt' ? 'Escuela VMT' : 
                                                 groups.find(g => g.id === row.currentGroupId)?.nombre || 'Desconocido'}
                                            </span>
                                            {!isReadOnly && <Edit2 className="w-2.5 h-2.5 opacity-60" />}
                                        </button>
                                    )}
                                </div>
                            </div>
                        );
                    })}

                    {data.length === 0 && (
                        <div className="col-span-full p-8 text-center text-slate-400 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800">
                            <div className="flex flex-col items-center gap-2">
                                <Search className="w-7 h-7 text-slate-300 dark:text-slate-600" />
                                <span className="text-xs font-medium">No se encontraron publicadores con ese criterio.</span>
                            </div>
                        </div>
                    )}
                </div>
            )}

            {/* COMPACT BOTTOM DOCUMENT BAR */}
            <div className="mt-2.5 px-3 py-2 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 bg-slate-200/80 dark:bg-slate-800/50 rounded-lg border border-slate-300 dark:border-slate-800">
                <div className="text-xs text-slate-700 dark:text-slate-300 font-mono tabular-nums">
                    Mostrando <strong className="text-slate-900 dark:text-white">{data.length}</strong> de <strong className="text-slate-900 dark:text-white">{baseData.length}</strong> publicadores
                </div>

                <div className="flex items-center gap-1.5 flex-wrap justify-start sm:justify-end">
                    <button
                        onClick={handlePreviewCardsPdf}
                        disabled={isLoadingCardsPreview}
                        className="h-8 px-2.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 bg-[#1e3a8a] hover:bg-blue-900 text-white whitespace-nowrap cursor-pointer disabled:opacity-50"
                        title="Previsualizar tarjetas de registro S-21"
                    >
                        {isLoadingCardsPreview ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Eye className="w-3.5 h-3.5" />}
                        <span>{isLoadingCardsPreview ? 'Generando...' : `Tarjetas S-21 (${data.length})`}</span>
                    </button>

                    <button
                        onClick={handlePreviewListPdf}
                        className="h-8 px-2.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700 whitespace-nowrap cursor-pointer"
                        title="Previsualizar lista oficial"
                    >
                        <FileText className="w-3.5 h-3.5 text-blue-600" />
                        <span>Lista PDF ({data.length})</span>
                    </button>

                    <button
                        onClick={() => handleToggleListFitToOnePage(!fitToOnePage)}
                        className={`h-8 px-2.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 border whitespace-nowrap cursor-pointer ${
                            fitToOnePage 
                                ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-300 dark:border-emerald-700' 
                                : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                        }`}
                        title={fitToOnePage ? "Modo 1 Hoja activo" : "Modo Multipágina"}
                    >
                        <Shrink className="w-3.5 h-3.5" />
                        <span>{fitToOnePage ? '1 Hoja' : 'Multipágina'}</span>
                    </button>

                    <button
                        onClick={handleDownloadFilteredListPdf}
                        disabled={isGeneratingPdf}
                        className="h-8 px-2.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white whitespace-nowrap cursor-pointer disabled:opacity-50"
                        title="Descargar lista PDF"
                    >
                        {isGeneratingPdf ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
                        <span>{isGeneratingPdf ? 'Generando...' : 'Descargar PDF'}</span>
                    </button>

                    <button
                        onClick={() => setShowBulkCardsModal(true)}
                        className="h-8 px-2.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 whitespace-nowrap cursor-pointer"
                        title="Opciones avanzadas S-21: selección múltiple y descarga en ZIP"
                    >
                        <IdCard className="w-3.5 h-3.5" />
                        <span>Opciones S-21</span>
                    </button>
                </div>
            </div>

            {/* INLINE GROUPS MANAGEMENT MODAL */}
            {showGroupModal && (
                <div className="fixed inset-0 bg-slate-950/65 backdrop-blur-sm z-[2000] flex items-center justify-center p-4">
                    <div className="ds-modal-card w-full max-w-md flex flex-col max-h-[88vh]">
                        <div className="px-5 py-3.5 bg-slate-900 dark:bg-slate-950 text-white flex justify-between items-center border-b border-slate-800">
                            <h3 className="text-sm sm:text-base font-extrabold text-white flex items-center gap-2">
                                <Layers className="w-4 h-4 text-blue-300" />
                                <span>Gestionar Grupos</span>
                            </h3>
                            <button 
                                onClick={() => {
                                    setShowGroupModal(false);
                                    setEditingGroupId(null);
                                    setNewGroupName('');
                                }} 
                                className="p-1.5 text-slate-300 hover:text-white rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        <div className="p-5 space-y-4 overflow-y-auto flex-1">
                            {/* ADD GROUP FORM */}
                            <div className="pb-4 border-b border-slate-200 dark:border-slate-800">
                                <label className="ds-label">Crear Nuevo Grupo</label>
                                <div className="flex flex-col sm:flex-row gap-2">
                                    <input 
                                        type="text" 
                                        placeholder="Nombre del nuevo grupo..." 
                                        value={newGroupName} 
                                        onChange={(e) => setNewGroupName(e.target.value)} 
                                        onKeyDown={(e) => {
                                            if (e.key === 'Enter') handleCreateGroupInline();
                                        }}
                                        className="ds-input flex-1 text-sm"
                                    />
                                    <button 
                                        onClick={handleCreateGroupInline}
                                        className="ds-btn-primary text-xs px-4 py-2 shrink-0"
                                    >
                                        <Plus className="w-3.5 h-3.5" />
                                        <span>Agregar</span>
                                    </button>
                                </div>
                            </div>

                            {/* LIST OF GROUPS TO EDIT/DELETE */}
                            <div>
                                <label className="ds-label mb-2">Grupos Existentes ({groups.length})</label>
                                <div className="flex flex-col gap-2">
                                    {groups.map((group) => (
                                        <div 
                                            key={group.id} 
                                            className="flex items-center justify-between p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 hover:bg-slate-100/80 dark:hover:bg-slate-800/70 transition-colors"
                                        >
                                            {editingGroupId === group.id ? (
                                                <div className="flex items-center gap-2 w-full">
                                                    <input 
                                                        type="text" 
                                                        value={editingGroupNameValue} 
                                                        onChange={(e) => setEditingGroupNameValue(e.target.value)} 
                                                        onKeyDown={(e) => {
                                                            if (e.key === 'Enter') handleEditGroupInline(group.id);
                                                            else if (e.key === 'Escape') setEditingGroupId(null);
                                                        }}
                                                        className="ds-input flex-1 py-1 text-sm"
                                                        autoFocus
                                                    />
                                                    <button 
                                                        onClick={() => handleEditGroupInline(group.id)}
                                                        className="p-1.5 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 rounded-lg transition-colors cursor-pointer"
                                                        title="Guardar nombre"
                                                    >
                                                        <Check className="w-4 h-4" />
                                                    </button>
                                                    <button 
                                                        onClick={() => setEditingGroupId(null)}
                                                        className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
                                                        title="Cancelar"
                                                    >
                                                        <X className="w-4 h-4" />
                                                    </button>
                                                </div>
                                            ) : (
                                                <>
                                                    <span className="text-sm font-semibold text-slate-800 dark:text-slate-100 truncate pr-2">{group.nombre}</span>
                                                    <div className="flex items-center gap-1 shrink-0">
                                                        <button 
                                                            onClick={() => {
                                                                setEditingGroupId(group.id);
                                                                setEditingGroupNameValue(group.nombre);
                                                            }}
                                                            className="p-1.5 rounded-lg text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 transition-colors cursor-pointer"
                                                            title="Editar nombre de grupo"
                                                        >
                                                            <Edit2 className="w-3.5 h-3.5" />
                                                        </button>
                                                        <button 
                                                            onClick={() => handleDeleteGroupInline(group.id, group.nombre)}
                                                            className="p-1.5 rounded-lg text-rose-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                                                            title="Eliminar grupo"
                                                        >
                                                            <Trash2 className="w-3.5 h-3.5" />
                                                        </button>
                                                    </div>
                                                </>
                                            )}
                                        </div>
                                    ))}
                                    {groups.length === 0 && (
                                        <div className="text-center py-4 text-xs text-slate-400 dark:text-slate-500">
                                            No hay grupos de predicación creados.
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* CLOSE BUTTON */}
                        <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/90 flex justify-end">
                            <button 
                                onClick={() => {
                                    setShowGroupModal(false);
                                    setEditingGroupId(null);
                                    setNewGroupName('');
                                }} 
                                className="ds-btn-secondary text-xs px-4 py-2"
                            >
                                Cerrar
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* CREATE PUBLISHER MODAL (2 cols PC / 1 col mobile) */}
            {showCreatePublisherModal && (
                <div className="fixed inset-0 bg-slate-950/65 backdrop-blur-sm z-[2000] flex items-center justify-center p-3 sm:p-4">
                    <div className="ds-modal-card w-full max-w-2xl flex flex-col relative max-h-[92vh]">
                        {/* Header */}
                        <div className="px-5 py-4 border-b border-slate-800 flex justify-between items-center bg-slate-900 dark:bg-slate-950 text-white shrink-0">
                            <div className="flex items-center gap-2.5 min-w-0">
                                <div className="w-9 h-9 rounded-xl bg-white/10 border border-white/15 text-blue-300 flex items-center justify-center shrink-0">
                                    <UserPlus className="w-5 h-5" />
                                </div>
                                <div className="min-w-0">
                                    <h3 className="text-base font-extrabold text-white truncate">Nuevo Publicador</h3>
                                    <p className="text-xs text-slate-300 truncate">Registrar publicador en la congregación</p>
                                </div>
                            </div>
                            <button
                                onClick={() => {
                                    setShowCreatePublisherModal(false);
                                    setCreatePubError(null);
                                }}
                                className="p-1.5 text-slate-300 hover:text-white rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        {/* Form Body */}
                        <form onSubmit={handleCreatePublisher} className="p-5 overflow-y-auto space-y-5">
                            {createPubError && (
                                <div className="p-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 rounded-xl text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2">
                                    <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                                    <span>{createPubError}</span>
                                </div>
                            )}

                            {/* Section 1: Condición de Bautismo */}
                            <div>
                                <div className="ds-section-title">Condición de Bautismo</div>
                                <div className="p-3.5 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-slate-200 dark:border-slate-700/80 space-y-2.5">
                                    <div className="ds-form-grid">
                                        <button
                                            type="button"
                                            onClick={() => setNewPubCondition('bautizado')}
                                            className={`py-2.5 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 border transition-all cursor-pointer ${
                                                newPubCondition === 'bautizado'
                                                    ? 'bg-slate-900 dark:bg-blue-600 text-white border-slate-900 dark:border-blue-500 shadow-sm'
                                                    : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                                            }`}
                                        >
                                            <UserCheck className="w-3.5 h-3.5" />
                                            <span>Bautizado</span>
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setNewPubCondition('no_bautizado')}
                                            className={`py-2.5 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 border transition-all cursor-pointer ${
                                                newPubCondition === 'no_bautizado'
                                                    ? 'bg-emerald-700 text-white border-emerald-700 shadow-sm'
                                                    : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                                            }`}
                                        >
                                            <UserPlus className="w-3.5 h-3.5" />
                                            <span>No Bautizado</span>
                                        </button>
                                    </div>
                                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                        {newPubCondition === 'no_bautizado'
                                            ? 'Se registrará con la clasificación de Publicador No Bautizado para control interno y filtrado de tarjetas S-21.'
                                            : 'Publicador bautizado regular.'}
                                    </p>
                                </div>
                            </div>

                            {/* Section 2: Identificación */}
                            <div>
                                <div className="ds-section-title">Identificación</div>
                                <div className="ds-form-grid">
                                    <div>
                                        <label className="ds-label">
                                            Nombre para Informes *
                                        </label>
                                        <input
                                            type="text"
                                            required
                                            placeholder="Ej: Pérez, Juan"
                                            value={newPubName}
                                            onChange={(e) => setNewPubName(e.target.value)}
                                            className="ds-input text-sm"
                                        />
                                        <span className="text-[10.5px] text-slate-400 mt-1 block">Identificador en informes y grupos</span>
                                    </div>
                                    <div>
                                        <label className="ds-label">
                                            Nombre Completo
                                        </label>
                                        <input
                                            type="text"
                                            placeholder="Ej: Juan Carlos Pérez Gómez"
                                            value={newPubFullName}
                                            onChange={(e) => setNewPubFullName(e.target.value)}
                                            className="ds-input text-sm"
                                        />
                                        <span className="text-[10.5px] text-slate-400 mt-1 block">Para ficha y tarjeta S-21</span>
                                    </div>
                                    <div>
                                        <label className="ds-label">Género</label>
                                        <select
                                            value={newPubGender}
                                            onChange={(e) => setNewPubGender(e.target.value)}
                                            className="ds-select text-sm"
                                        >
                                            <option value="Hombre">Hombre (Varón)</option>
                                            <option value="Mujer">Mujer</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label className="ds-label">Grupo de Predicación</label>
                                        <select
                                            value={newPubGroupId}
                                            onChange={(e) => setNewPubGroupId(e.target.value)}
                                            className="ds-select text-sm"
                                        >
                                            <option value="unassigned">-- Sin Grupo Asignado --</option>
                                            {groups.map(g => (
                                                <option key={g.id} value={g.id}>{g.nombre}</option>
                                            ))}
                                        </select>
                                    </div>
                                </div>
                            </div>

                            {/* Section 3: Fechas y Contacto */}
                            <div>
                                <div className="ds-section-title">Fechas y Contacto</div>
                                <div className="ds-form-grid">
                                    <div>
                                        <label className="ds-label">Fecha de Nacimiento</label>
                                        <input
                                            type="date"
                                            value={newPubFechaNacimiento}
                                            onChange={(e) => setNewPubFechaNacimiento(e.target.value)}
                                            className="ds-input text-sm"
                                        />
                                    </div>
                                    {newPubCondition === 'bautizado' ? (
                                        <div>
                                            <label className="ds-label">Fecha de Bautismo</label>
                                            <input
                                                type="date"
                                                value={newPubFechaBautismo}
                                                onChange={(e) => setNewPubFechaBautismo(e.target.value)}
                                                className="ds-input text-sm"
                                            />
                                        </div>
                                    ) : (
                                        <div className="flex items-center p-3 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 self-end min-h-[2.5rem]">
                                            <span className="text-xs text-slate-500 dark:text-slate-400 italic">No requiere fecha de bautismo</span>
                                        </div>
                                    )}
                                    <div>
                                        <label className="ds-label">Teléfono</label>
                                        <input
                                            type="tel"
                                            placeholder="Ej: +54 9 11 1234-5678"
                                            value={newPubTelefono}
                                            onChange={(e) => setNewPubTelefono(e.target.value)}
                                            className="ds-input text-sm"
                                        />
                                    </div>
                                    <div>
                                        <label className="ds-label">Dirección</label>
                                        <input
                                            type="text"
                                            placeholder="Calle, número, ciudad"
                                            value={newPubDireccion}
                                            onChange={(e) => setNewPubDireccion(e.target.value)}
                                            className="ds-input text-sm"
                                        />
                                    </div>
                                </div>
                            </div>

                            {/* Modal Actions */}
                            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2">
                                <button
                                    type="button"
                                    onClick={() => {
                                        setShowCreatePublisherModal(false);
                                        setCreatePubError(null);
                                    }}
                                    className="ds-btn-secondary text-xs px-4 py-2"
                                >
                                    Cancelar
                                </button>
                                <button
                                    type="submit"
                                    disabled={isCreatingPub || !newPubName.trim()}
                                    className="ds-btn-primary text-xs px-5 py-2 disabled:opacity-50"
                                >
                                    {isCreatingPub ? (
                                        <>
                                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                            <span>Guardando...</span>
                                        </>
                                    ) : (
                                        <>
                                            <Check className="w-3.5 h-3.5" />
                                            <span>Guardar Publicador</span>
                                        </>
                                    )}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* EDIT MODE PIN MODAL */}
            {showEditPinModal && (
                <div className="fixed inset-0 bg-slate-950/65 backdrop-blur-sm z-[2100] flex items-center justify-center p-4" onClick={() => setShowEditPinModal(false)}>
                    <div className="ds-modal-card w-full max-w-sm" onClick={e => e.stopPropagation()}>
                        <div className="px-5 py-3.5 bg-slate-900 dark:bg-slate-950 text-white flex items-center justify-between border-b border-slate-800">
                            <div className="flex items-center gap-2">
                                <Lock className="w-4 h-4 text-amber-400" />
                                <h3 className="text-sm font-extrabold text-white">Desbloquear Edición</h3>
                            </div>
                            <button type="button" onClick={() => setShowEditPinModal(false)} className="p-1 text-slate-300 hover:text-white rounded-lg hover:bg-white/10 cursor-pointer">
                                <X className="w-4 h-4" />
                            </button>
                        </div>
                        <form onSubmit={handleConfirmEditPin} className="p-5 space-y-4">
                            <div>
                                <label className="ds-label">Clave de Edición</label>
                                <input
                                    type="password"
                                    inputMode="numeric"
                                    autoFocus
                                    value={editPinInput}
                                    onChange={e => { setEditPinInput(e.target.value); setEditPinError(null); }}
                                    placeholder="Ingrese clave..."
                                    className="ds-input font-mono"
                                />
                                {editPinError && <p className="text-xs text-rose-600 dark:text-rose-400 mt-1.5 font-medium">{editPinError}</p>}
                            </div>
                            <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                                <button type="button" onClick={() => setShowEditPinModal(false)} className="ds-btn-secondary text-xs px-3.5 py-2">
                                    Cancelar
                                </button>
                                <button type="submit" className="ds-btn-primary text-xs px-4 py-2">
                                    Confirmar
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* ROLE EDIT MODAL FOR CARDS */}
            {rolePromptTarget && (
                <div className="fixed inset-0 bg-slate-950/65 backdrop-blur-sm z-[2100] flex items-center justify-center p-4" onClick={() => setRolePromptTarget(null)}>
                    <div className="ds-modal-card w-full max-w-sm" onClick={e => e.stopPropagation()}>
                        <div className="px-5 py-3.5 bg-slate-900 dark:bg-slate-950 text-white flex items-center justify-between border-b border-slate-800">
                            <div className="flex items-center gap-2">
                                <Award className="w-4 h-4 text-emerald-400" />
                                <h3 className="text-sm font-extrabold text-white">Editar Nombramiento</h3>
                            </div>
                            <button type="button" onClick={() => setRolePromptTarget(null)} className="p-1 text-slate-300 hover:text-white rounded-lg hover:bg-white/10 cursor-pointer">
                                <X className="w-4 h-4" />
                            </button>
                        </div>
                        <form
                            onSubmit={e => {
                                e.preventDefault();
                                if (rolePromptTarget.value.trim()) {
                                    handleSavePublisherRole(rolePromptTarget.row, rolePromptTarget.value);
                                    setRolePromptTarget(null);
                                }
                            }}
                            className="p-5 space-y-4"
                        >
                            <div>
                                <label className="ds-label">Nombramiento / Rol</label>
                                <input
                                    type="text"
                                    autoFocus
                                    value={rolePromptTarget.value}
                                    onChange={e => setRolePromptTarget(prev => prev ? { ...prev, value: e.target.value } : null)}
                                    className="ds-input text-sm"
                                />
                            </div>
                            <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                                <button type="button" onClick={() => setRolePromptTarget(null)} className="ds-btn-secondary text-xs px-3.5 py-2">
                                    Cancelar
                                </button>
                                <button type="submit" className="ds-btn-primary text-xs px-4 py-2">
                                    Guardar
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* CONFIRM ACTION MODAL */}
            {confirmModal && (
                <div className="fixed inset-0 bg-slate-950/65 backdrop-blur-sm z-[2100] flex items-center justify-center p-4" onClick={() => setConfirmModal(null)}>
                    <div className="ds-modal-card w-full max-w-sm p-5 space-y-4" onClick={e => e.stopPropagation()}>
                        <div className="flex items-start gap-3">
                            <div className={`p-2 rounded-xl shrink-0 ${confirmModal.variant === 'danger' ? 'bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400' : 'bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400'}`}>
                                <AlertCircle className="w-5 h-5" />
                            </div>
                            <div className="min-w-0">
                                <h3 className="text-sm font-bold text-slate-900 dark:text-white">{confirmModal.title}</h3>
                                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">{confirmModal.message}</p>
                            </div>
                        </div>
                        <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                            <button type="button" onClick={() => setConfirmModal(null)} className="ds-btn-secondary text-xs px-3.5 py-2">
                                Cancelar
                            </button>
                            <button
                                type="button"
                                onClick={async () => {
                                    const fn = confirmModal.onConfirm;
                                    setConfirmModal(null);
                                    await fn();
                                }}
                                className={`px-4 py-2 rounded-lg text-xs font-bold text-white cursor-pointer transition-colors ${confirmModal.variant === 'danger' ? 'bg-rose-600 hover:bg-rose-700' : 'bg-amber-600 hover:bg-amber-700'}`}
                            >
                                {confirmModal.confirmLabel}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            <BulkCardsModal
                isOpen={showBulkCardsModal}
                onClose={() => setShowBulkCardsModal(false)}
                groups={groups}
                masterPublishers={masterPublishers}
                globalMembers={globalMembers}
                defaultServiceYear={serviceYear}
                initialRoleFilter={filterType}
                filteredPublisherNames={data.map(d => d.publisher.nombre)}
            />

            {previewModalData && (
                <DocumentPreviewModal
                    isOpen={previewModalData.isOpen}
                    onClose={() => setPreviewModalData(null)}
                    title={previewModalData.title}
                    fileName={previewModalData.fileName}
                    pagesHtml={previewModalData.pages || []}
                    layoutLabel={previewModalData.layoutLabel}
                    variants={previewModalData.variants}
                    activeVariantId={previewModalData.activeVariantId}
                    isS21={previewModalData.activeVariantId === 'cards' || previewModalData.title.includes('S-21')}
                    onRegeneratePages={handleRegenerateS21Pages}
                    fitToOnePage={fitToOnePage}
                    onToggleFitToOnePage={handleToggleListFitToOnePage}
                />
            )}
        </div>
    );
};

export default GlobalPublishersList;
