import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { Group, GroupMember, Publisher } from './types';
import { supabase } from '../../lib/supabase';
import { fetchAllMinistryReports } from '../../lib/supabasePagination';
import { useCongregation } from '../../lib/CongregationContext';
import { isReportAuxiliar, calculateDefaultServiceYear, getAvailableServiceYears } from './utils';
import { BulkCardsModal } from './BulkCardsModal';
import { DocumentPreviewModal, DocumentPreviewVariant } from './DocumentPreviewModal';
import { printHtmlDocument, downloadHtmlAsPdf } from './printUtils';
import { generateCardPagesArray, fetchReportsForServiceYear, S21Config } from './s21CardGenerator';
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
    Sparkles
} from 'lucide-react';

const SYSTEM_FONT_FAMILY = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, Cantarell, 'Fira Sans', 'Droid Sans', 'Helvetica Neue', sans-serif";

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
    onRefresh: () => void;
    onSelectPublisher?: (name: string) => void;
    isReadOnly?: boolean;
}

const GlobalPublishersList: React.FC<GlobalPublishersListProps> = ({ groups, globalMembers, masterPublishers, onRefresh, onSelectPublisher, isReadOnly = false }) => {
    const { currentCongregation } = useCongregation();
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
    const [previewModalData, setPreviewModalData] = useState<{
        isOpen: boolean;
        pages: string[];
        title: string;
        fileName: string;
        layoutLabel?: string;
        variants?: DocumentPreviewVariant[];
        activeVariantId?: string;
    } | null>(null);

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
                    await supabase.from('miembros_grupo').insert([{
                        congregation_id: currentCongregation.id,
                        grupo_id: targetGid,
                        publicador_nombre: cleanName,
                        rol: roleName
                    }]);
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
            onRefresh();
        } catch (err: any) {
            console.error("Error creating group:", err);
            alert("Error al crear el grupo: " + err.message);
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
            onRefresh();
        } catch (err: any) {
            console.error("Error editing group name:", err);
            alert("Error al editar el grupo: " + err.message);
        }
    };

    const handleDeleteGroupInline = async (groupId: number, nameOfGroup: string) => {
        if (!confirm(`¿Estás seguro de que deseas eliminar permanentemente el grupo "${nameOfGroup}"? Los publicadores asignados a este grupo quedarán sin grupo asignado.`)) return;
        try {
            await supabase.from('miembros_grupo').delete().eq('grupo_id', groupId);
            const { error } = await supabase.from('grupos').delete().eq('id', groupId);
            if (error) throw error;
            onRefresh();
        } catch (err: any) {
            console.error("Error deleting group:", err);
            alert("Error al eliminar el grupo: " + err.message);
        }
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
            onRefresh();
        } catch (err: any) {
            console.error("Error editing publisher name:", err);
            alert("Error al editar el nombre: " + err.message);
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
            onRefresh();
        } catch (err: any) {
            console.error("Error editing publisher role:", err);
            alert("Error al guardar el nombramiento o estado: " + err.message);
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
            const code = prompt('Ingrese la contraseña para edición (9803):');
            if (code === '9803') {
                setIsEditMode(true);
            } else if (code !== null) {
                alert('Contraseña incorrecta');
            }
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
        return masterPublishers.map(pub => {
            const memberEntry = globalMembers.find(m => m.publicador_nombre.trim().toLowerCase() === pub.nombre.trim().toLowerCase());
            const currentGroup = memberEntry ? groups.find(g => g.id === memberEntry.grupo_id) : null;
            let currentGroupId: any = currentGroup?.id || (pub.clasificacion_vmt === 'estudiante_vmt' ? 'estudiante_vmt' : 'unassigned');
            const role = memberEntry?.rol || pub.rol || 'Publicador';
            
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
    }, [masterPublishers, globalMembers, groups, searchTerm]);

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

        return { ancianos, siervos, precursoresRegulares, precursoresEspeciales, precursoresAuxiliares, inactivos, noBautizados };
    }, [baseData, allAuxiliaryPublishers]);

    // Contadores por grupo
    const groupCounts = useMemo(() => {
        const counts: Record<string, number> = {
            unassigned: 0,
            estudiante_vmt: 0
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
            if (filterType.startsWith('grupo:')) {
                const targetGid = filterType.replace('grupo:', '');
                return String(item.currentGroupId) === String(targetGid);
            }

            // Filtros de Nombramiento / Rol / Control Interno
            const normName = item.publisher.nombre.trim().toLowerCase();
            const lowerRol = (item.role || '').toLowerCase();

            // Filtro Precursor Auxiliar (general o por mes específico)
            if (filterType === 'precursor auxiliar') {
                return allAuxiliaryPublishers.has(normName) || lowerRol.includes('auxiliar');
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
    }, [baseData, filterType, getPioneerStats, allAuxiliaryPublishers, auxiliaryByMonth]);

    const handleGroupChange = async (publisherId: number, publisherName: string, memberId: number | undefined, newGroupId: string) => {
        setUpdating(publisherName);
        try {
            if (newGroupId === 'unassigned') {
                if (memberId) {
                    await supabase.from('miembros_grupo').delete().eq('id', memberId);
                }
                await supabase.from('publicadores').update({ clasificacion_vmt: null }).eq('id', publisherId);
            } else if (newGroupId === 'estudiante_vmt') {
                if (memberId) {
                    await supabase.from('miembros_grupo').delete().eq('id', memberId);
                }
                await supabase.from('publicadores').update({ 
                    clasificacion_vmt: 'estudiante_vmt'
                }).eq('id', publisherId);
            } else {
                const numGroupId = parseInt(newGroupId, 10);
                const currentPub = masterPublishers.find(p => p.id === publisherId);
                const defaultRole = currentPub?.rol || 'Publicador';

                if (memberId) {
                    // Update existing
                    await supabase.from('miembros_grupo').update({ 
                        grupo_id: numGroupId,
                        rol: defaultRole 
                    }).eq('id', memberId);
                } else {
                    // Insert new
                    await supabase.from('miembros_grupo').insert([{
                        congregation_id: currentCongregation?.id,
                        publicador_nombre: publisherName,
                        grupo_id: numGroupId,
                        rol: defaultRole
                    }]);
                }
                if (currentPub?.clasificacion_vmt === 'estudiante_vmt') {
                    await supabase.from('publicadores').update({ clasificacion_vmt: null }).eq('id', publisherId);
                }
            }
            onRefresh();
        } catch (err) {
            console.error('Error changing group', err);
            alert('Hubo un error al cambiar el grupo.');
        } finally {
            setUpdating(null);
        }
    };

    const handleDeletePublisher = async (publisherId: number, publisherName: string) => {
        if (!confirm(`¿Estás seguro de que deseas eliminar permanentemente a "${publisherName}"?`)) return;
        setUpdating(publisherName);
        try {
            await supabase.from('miembros_grupo').delete().eq('publicador_nombre', publisherName);
            await supabase.from('informes_ministerio').delete().eq('publicador_nombre', publisherName);
            await supabase.from('access_configs').delete().eq('label', publisherName); // Revoke access link if exists
            const { error } = await supabase.from('publicadores').delete().eq('id', publisherId);
            if (error) throw error;
            onRefresh();
        } catch (err) {
            console.error('Error al eliminar publicador', err);
            alert('Hubo un error al eliminar el publicador.');
        } finally {
            setUpdating(null);
        }
    };

    const buildListDocumentData = () => {
        const congName = currentCongregation?.name || 'Congregación';
        
        let title = 'PADRÓN GENERAL DE PUBLICADORES';
        let filterSlug = 'Publicadores';
        if (filterType === 'precursor regular') {
            title = 'PADRÓN OFICIAL DE PRECURSORES REGULARES';
            filterSlug = 'Precursores_Regulares';
        } else if (filterType === 'precursor especial') {
            title = 'PADRÓN OFICIAL DE PRECURSORES ESPECIALES';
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
            title = 'PADRÓN OFICIAL DE PUBLICADORES NO BAUTIZADOS';
            filterSlug = 'No_Bautizados';
        } else if (filterType.startsWith('grupo:')) {
            const gid = filterType.replace('grupo:', '');
            const gName = gid === 'unassigned' ? 'Sin Grupo' : gid === 'estudiante_vmt' ? 'Escuela VMT' : groups.find(g => String(g.id) === gid)?.nombre || 'Grupo';
            title = `PADRÓN DE PUBLICADORES - ${gName.toUpperCase()}`;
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

        const rowsHtml = data.map((row, index) => {
            const groupObj = groups.find(g => g.id === row.currentGroupId);
            const groupName = row.currentGroupId === 'unassigned' ? 'Sin Grupo' : 
                             row.currentGroupId === 'estudiante_vmt' ? 'Escuela VMT' : 
                             groupObj?.nombre || 'Grupo';
            
            const phone = row.publisher.telefono_personal || row.publisher.contacto_emergencia || '--';
            const name = row.publisher.nombre_completo || row.publisher.nombre;
            const pStats = row.pStats;

            return `
                <tr style="border-bottom: 1px solid #e2e8f0; height: 26px; ${index % 2 === 1 ? 'background-color: #f8fafc;' : ''}">
                    <td style="padding: 4px 6px; text-align: center; font-size: 8.5pt; color: #475569; font-weight: bold; border-right: 1px solid #cbd5e1;">${index + 1}</td>
                    <td style="padding: 4px 8px; font-size: 9pt; color: #0f172a; font-weight: bold; border-right: 1px solid #cbd5e1;">${name}</td>
                    <td style="padding: 4px 8px; font-size: 8.5pt; color: #334155; border-right: 1px solid #cbd5e1;">${row.role || 'Publicador'}</td>
                    <td style="padding: 4px 6px; text-align: center; font-size: 8.5pt; color: #334155; border-right: 1px solid #cbd5e1;">${groupName}</td>
                    <td style="padding: 4px 6px; text-align: center; font-size: 8.5pt; color: #475569; border-right: ${isPioneerList ? '1px solid #cbd5e1;' : 'none;'}">${phone}</td>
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

        const tableHtml = `
            <div class="s21-card-page" style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #0f172a; padding: 20px 24px; background: #ffffff; width: 794px; min-height: 1100px; box-sizing: border-box; margin: 0 auto;">
                <!-- Header -->
                <div style="border-bottom: 2px solid #0f172a; padding-bottom: 12px; margin-bottom: 14px; display: flex; justify-content: space-between; align-items: flex-end;">
                    <div>
                        <div style="font-size: 14pt; font-weight: 900; letter-spacing: -0.5px; text-transform: uppercase; color: #0f172a;">${congName}</div>
                        <div style="font-size: 11.5pt; font-weight: bold; color: #4338ca; margin-top: 2px;">${title}</div>
                        <div style="font-size: 8.5pt; color: #64748b; margin-top: 3px;">Año de Servicio ${serviceYear} &bull; Emitido: ${todayStr}</div>
                    </div>
                    <div style="text-align: right;">
                        <div style="display: inline-block; background: #f1f5f9; border: 1px solid #cbd5e1; border-radius: 6px; padding: 4px 10px; font-size: 9.5pt; font-weight: bold; color: #0f172a;">
                            Total: ${data.length} publicadores
                        </div>
                    </div>
                </div>

                ${isPioneerList ? `
                    <!-- Pioneer Summary Banner -->
                    <div style="display: flex; gap: 10px; margin-bottom: 14px;">
                        <div style="flex: 1; background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 6px; padding: 8px 10px; text-align: center;">
                            <div style="font-size: 7.5pt; font-weight: bold; color: #64748b; text-transform: uppercase;">Horas Acumuladas</div>
                            <div style="font-size: 13pt; font-weight: 900; color: #0f172a; margin-top: 2px;">${totalPioneerHours.toFixed(1)} hrs</div>
                        </div>
                        <div style="flex: 1; background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 6px; padding: 8px 10px; text-align: center;">
                            <div style="font-size: 7.5pt; font-weight: bold; color: #166534; text-transform: uppercase;">Cumpliendo Meta</div>
                            <div style="font-size: 13pt; font-weight: 900; color: #15803d; margin-top: 2px;">${onTrackCount} precursores</div>
                        </div>
                        <div style="flex: 1; background: ${deficitCount > 0 ? '#fff1f2' : '#f8fafc'}; border: 1px solid ${deficitCount > 0 ? '#fecdd3' : '#cbd5e1'}; border-radius: 6px; padding: 8px 10px; text-align: center;">
                            <div style="font-size: 7.5pt; font-weight: bold; color: ${deficitCount > 0 ? '#9f1239' : '#64748b'}; text-transform: uppercase;">Con Déficit</div>
                            <div style="font-size: 13pt; font-weight: 900; color: ${deficitCount > 0 ? '#be123c' : '#475569'}; margin-top: 2px;">${deficitCount} precursores</div>
                        </div>
                        ${exemptCount > 0 ? `
                            <div style="flex: 1; background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 6px; padding: 8px 10px; text-align: center;">
                                <div style="font-size: 7.5pt; font-weight: bold; color: #64748b; text-transform: uppercase;">Eximidos</div>
                                <div style="font-size: 13pt; font-weight: 900; color: #475569; margin-top: 2px;">${exemptCount}</div>
                            </div>
                        ` : ''}
                    </div>
                ` : ''}

                <!-- Data Table -->
                <table style="width: 100%; border-collapse: collapse; border: 1.5px solid #0f172a; table-layout: fixed; margin-top: 6px;">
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
                        ${rowsHtml}
                    </tbody>
                    ${isPioneerList ? `
                        <tfoot>
                            <tr style="background-color: #f1f5f9; border-top: 1.5px solid #0f172a; height: 28px;">
                                <td colspan="5" style="padding: 5px 8px; text-align: right; font-weight: 900; font-size: 8.5pt; color: #0f172a; border-right: 1px solid #cbd5e1;">
                                    TOTALES:
                                </td>
                                <td style="padding: 5px 4px; text-align: center; font-weight: 900; font-size: 9pt; color: #0f172a; border-right: 1px solid #cbd5e1;">
                                    ${totalPioneerHours.toFixed(1)}
                                </td>
                                <td style="padding: 5px 4px; text-align: center; font-weight: bold; font-size: 8.5pt; color: #64748b; border-right: 1px solid #cbd5e1;">
                                    ${totalExpectedHours.toFixed(1)}
                                </td>
                                <td style="padding: 5px 4px; text-align: center; font-weight: 900; font-size: 8.5pt; color: ${totalPioneerHours >= totalExpectedHours ? '#059669' : '#dc2626'}; border-right: 1px solid #cbd5e1;">
                                    ${(totalPioneerHours - totalExpectedHours) >= 0 ? `+${(totalPioneerHours - totalExpectedHours).toFixed(1)}` : (totalPioneerHours - totalExpectedHours).toFixed(1)}
                                </td>
                                <td style="padding: 5px 4px; text-align: center; font-size: 8pt; font-weight: bold; color: #475569;">
                                    ${onTrackCount}/${data.length} al día
                                </td>
                            </tr>
                        </tfoot>
                    ` : ''}
                </table>

                <!-- Footer notes -->
                <div style="margin-top: 15px; font-size: 7.5pt; color: #64748b; display: flex; justify-content: space-between; border-top: 1px solid #e2e8f0; padding-top: 8px;">
                    <div>Documento generado para uso interno de la congregación &bull; Registro confidencial</div>
                    <div>Total registros: ${data.length}</div>
                </div>
            </div>
        `;

        const congSlug = congName.replace(/\s+/g, '_');
        const fileName = `Lista_${filterSlug}_${congSlug}_${serviceYear}.pdf`;

        return { tableHtml, fileName, title, serviceYear };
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
            alert('No hay publicadores en el filtro actual para generar tarjetas.');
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
            const { tableHtml, fileName: listFileName, title: listTitle } = buildListDocumentData();

            let filterSlug = 'Publicadores';
            if (filterType === 'precursor regular') filterSlug = 'Precursores_Regulares';
            else if (filterType === 'precursor especial') filterSlug = 'Precursores_Especiales';
            else if (filterType === 'anciano') filterSlug = 'Ancianos';
            else if (filterType === 'siervo') filterSlug = 'Siervos';
            else if (filterType === 'inactivo') filterSlug = 'Inactivos';
            else if (filterType === 'no_bautizado') filterSlug = 'No_Bautizados';
            else if (filterType.startsWith('grupo:')) {
                const gid = filterType.replace('grupo:', '');
                const gName = gid === 'unassigned' ? 'Sin_Grupo' : gid === 'estudiante_vmt' ? 'Escuela_VMT' : groups.find(g => String(g.id) === gid)?.nombre?.replace(/\s+/g, '_') || 'Grupo';
                filterSlug = `Grupo_${gName}`;
            }

            const congSlug = congName.replace(/\s+/g, '_');
            const cardsTitle = `TARJETAS S-21 - ${congName.toUpperCase()}`;
            const cardsFileName = `Tarjetas_S21_${filterSlug}_${congSlug}_${serviceYear}.pdf`;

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
                    label: `Padrón / Lista (${filteredPubs.length})`,
                    icon: 'table',
                    title: listTitle,
                    fileName: listFileName,
                    pages: [tableHtml],
                    layoutLabel: 'Padrón Oficial',
                    subtitle: `Listado oficial de la congregación (${filteredPubs.length} registros)`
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
            alert("Hubo un error al generar la vista previa de las tarjetas S-21.");
        } finally {
            setIsLoadingCardsPreview(false);
        }
    };

    const handlePreviewListPdf = async () => {
        if (!data || data.length === 0) {
            alert('No hay publicadores en el filtro actual para visualizar.');
            return;
        }

        const congName = currentCongregation?.name || 'Congregación';

        const { tableHtml, fileName, title } = buildListDocumentData();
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
            const gName = gid === 'unassigned' ? 'Sin_Grupo' : gid === 'estudiante_vmt' ? 'Escuela_VMT' : groups.find(g => String(g.id) === gid)?.nombre?.replace(/\s+/g, '_') || 'Grupo';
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

        const variants: DocumentPreviewVariant[] = [
            {
                id: 'list',
                label: `Padrón / Lista (${filteredPubs.length})`,
                icon: 'table',
                title,
                fileName,
                pages: [tableHtml],
                layoutLabel: 'Padrón Oficial',
                subtitle: `Listado oficial de la congregación (${filteredPubs.length} registros)`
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
            pages: [tableHtml],
            title,
            fileName,
            layoutLabel: 'Padrón Oficial',
            variants,
            activeVariantId: 'list'
        });
    };

    const handleRegenerateS21Pages = async (customConfig: S21Config): Promise<string[]> => {
        const filteredPubs = data.map(d => d.publisher);
        const reports = await loadReportsIfNeeded(serviceYear);
        return generateCardPagesArray(filteredPubs, reports, globalMembers, '2', serviceYear, customConfig);
    };

    const handleDownloadFilteredListPdf = async () => {
        if (!data || data.length === 0) {
            alert('No hay publicadores en el filtro actual para descargar.');
            return;
        }

        if (isGeneratingPdf) return;
        setIsGeneratingPdf(true);

        try {
            const { tableHtml, fileName } = buildListDocumentData();
            await downloadHtmlAsPdf(tableHtml, fileName);
        } catch (err) {
            console.error("Error saving PDF:", err);
            alert("Hubo un error al generar el archivo PDF. Por favor verifique e intente nuevamente.");
        } finally {
            setIsGeneratingPdf(false);
        }
    };

      return (
        <div 
            className="publicadores-view bg-white dark:bg-slate-900 rounded-xl shadow-md border border-slate-200/90 dark:border-slate-800 border-t-[3px] border-t-[#1e3a8a] max-w-[1150px] mx-auto p-3 sm:p-4.5 transition-all overflow-hidden"
            style={{ fontFamily: SYSTEM_FONT_FAMILY }}
        >
            <style>{`
                .publicadores-view,
                .publicadores-view * {
                    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, Cantarell, 'Fira Sans', 'Droid Sans', 'Helvetica Neue', sans-serif;
                }
                .publicadores-view input,
                .publicadores-view select,
                .publicadores-view button,
                .publicadores-view textarea,
                .publicadores-view optgroup {
                    font-family: inherit !important;
                }
            `}</style>
            <div className="flex flex-col gap-2 mb-2">
                {/* Header title & Main Action Toolbar - Factullama Compact Style */}
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-2 border-b border-slate-200/80 dark:border-slate-800/80">
                    <div className="flex items-center justify-between sm:justify-start gap-2.5">
                        <div className="flex items-center gap-2">
                            <div className="w-7 h-7 rounded-md bg-[#1e3a8a] flex items-center justify-center text-white shadow-xs shrink-0">
                                <Users className="w-4 h-4" strokeWidth={2.2} />
                            </div>
                            <h2 className="text-base sm:text-lg font-bold text-slate-800 dark:text-slate-100 tracking-normal">
                                Publicadores
                            </h2>
                        </div>
                        <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-blue-50 dark:bg-blue-950/50 text-[#1e3a8a] dark:text-blue-300 border border-blue-200 dark:border-blue-800 shadow-2xs">
                            {baseData.length} Total
                        </span>
                    </div>
                    
                    {/* Action buttons toolbar - Compact 32px height (.nf-btn) */}
                    <div className="flex items-center gap-1.5 w-full sm:w-auto flex-wrap">
                        {currentCongregation && (
                            <button
                                onClick={() => {
                                    const shareUrl = `${window.location.origin}${window.location.pathname}?view=publisher_report&congregation_id=${currentCongregation.id}`;
                                    navigator.clipboard.writeText(shareUrl).then(() => {
                                        setCopiedShare(true);
                                        setTimeout(() => setCopiedShare(false), 2500);
                                    }).catch(() => {
                                        alert('Enlace: ' + shareUrl);
                                    });
                                }}
                                className={`nf-btn ${copiedShare ? 'nf-btn-success' : 'nf-btn-primary'} flex-1 sm:flex-initial`}
                                title="Compartir padrón de precursores y fichas S-21"
                            >
                                {copiedShare ? <CheckCircle2 className="w-3.5 h-3.5 text-white shrink-0" /> : <Share2 className="w-3.5 h-3.5 text-white shrink-0" strokeWidth={2.2} />}
                                <span>{copiedShare ? '¡Copiado!' : 'Compartir'}</span>
                            </button>
                        )}

                        {!isReadOnly && (
                            <button
                                onClick={() => {
                                    setNewPubGroupId(groups[0] ? String(groups[0].id) : 'unassigned');
                                    setShowCreatePublisherModal(true);
                                }}
                                className="nf-btn nf-btn-primary flex-1 sm:flex-initial"
                                title="Registrar un nuevo publicador (Bautizado o No Bautizado)"
                            >
                                <UserPlus className="w-3.5 h-3.5 shrink-0" strokeWidth={2.4} />
                                <span>Nuevo Publicador</span>
                            </button>
                        )}

                        {!isReadOnly && (
                            <button
                                onClick={handleToggleEditMode}
                                className={`nf-btn flex-1 sm:flex-initial ${
                                    isEditMode 
                                    ? 'nf-btn-success' 
                                    : 'bg-amber-500 hover:bg-amber-600 text-slate-950 border-amber-600 font-bold'
                                }`}
                                title={isEditMode ? 'Desactivar modo edición' : 'Activar modo edición'}
                            >
                                {isEditMode ? <Unlock className="w-3.5 h-3.5 shrink-0" strokeWidth={2.4} /> : <Lock className="w-3.5 h-3.5 shrink-0" strokeWidth={2.4} />}
                                <span>{isEditMode ? 'Edición Activa' : 'Modo Edición'}</span>
                            </button>
                        )}

                        {isEditMode && (
                            <button
                                onClick={() => setShowGroupModal(true)}
                                className="nf-btn bg-slate-800 text-white hover:bg-slate-900 border-slate-800 flex-1 sm:flex-initial"
                                title="Gestionar Grupos de Predicación"
                            >
                                <Layers className="w-3.5 h-3.5 shrink-0" strokeWidth={2.2} />
                                <span>Grupos</span>
                            </button>
                        )}
                    </div>
                </div>

                {/* STICKY SEARCH & FILTER TOOLBAR - Continuous blue divider #1e3a8a */}
                <div className="sticky top-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md pt-2 pb-2 -mx-3 sm:-mx-4.5 px-3 sm:px-4.5 border-b border-slate-200 dark:border-slate-800 border-t-2 border-t-[#1e3a8a] shadow-xs flex flex-col gap-2">
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end">
                        {/* Search Input */}
                        <div className="sm:col-span-6">
                            <label className="nf-label">Búsqueda de Publicador</label>
                            <div className="relative">
                                <input 
                                    type="text" 
                                    placeholder="Buscar por nombre..." 
                                    value={searchTerm}
                                    onChange={e => setSearchTerm(e.target.value)}
                                    className="nf-input w-full px-2.5 pr-7"
                                />
                                {searchTerm && (
                                    <button
                                        onClick={() => setSearchTerm('')}
                                        className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-0.5 cursor-pointer"
                                    >
                                        <X className="w-3.5 h-3.5" />
                                    </button>
                                )}
                            </div>
                        </div>

                        {/* Service Year Selector */}
                        <div className="sm:col-span-2">
                            <label className="nf-label">Año de Servicio</label>
                            <div className="relative">
                                <select
                                    value={serviceYear}
                                    onChange={(e) => setServiceYear(Number(e.target.value))}
                                    className="nf-input w-full pr-6 cursor-pointer appearance-none font-bold"
                                    title="Seleccionar Año de Servicio"
                                >
                                    {availableServiceYears.map(yr => (
                                        <option key={yr} value={yr}>Año {yr}</option>
                                    ))}
                                </select>
                                <div className="absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                                    <ChevronDown className="w-3.5 h-3.5" strokeWidth={2.2} />
                                </div>
                            </div>
                        </div>

                        {/* Single Unified Filter Dropdown */}
                        <div className="sm:col-span-4">
                            <label className="nf-label">Filtro Unificado</label>
                            <div className="relative">
                                <select
                                    value={filterType}
                                    onChange={(e) => setFilterType(e.target.value)}
                                    className="nf-input w-full pr-6 cursor-pointer appearance-none font-bold"
                                >
                                    <option value="todos">Todos los Publicadores ({baseData.length})</option>
                                    
                                    <optgroup label="── NOMBRAMIENTO / ESTADO ──">
                                        <option value="no_bautizado">Publicadores No Bautizados ({stats.noBautizados})</option>
                                        <option value="anciano">Ancianos ({stats.ancianos})</option>
                                        <option value="siervo">Siervos Ministeriales ({stats.siervos})</option>
                                        <option value="precursor regular">Precursores Regulares ({stats.precursoresRegulares})</option>
                                        <option value="precursor especial">Precursores Especiales ({stats.precursoresEspeciales})</option>
                                        <option value="precursor auxiliar">Precursores Auxiliares (Total año: {stats.precursoresAuxiliares})</option>
                                        <option value="inactivo">Inactivos ({stats.inactivos})</option>
                                    </optgroup>

                                    <optgroup label="── PRECURSORES AUXILIARES POR MES ──">
                                        {serviceYearMonths.map(mKey => {
                                            const c = auxiliaryByMonth[mKey]?.size || 0;
                                            return (
                                                <option key={`auxiliar:${mKey}`} value={`auxiliar:${mKey}`}>
                                                    Precursores Auxiliares - {formatMonthLabel(mKey)} ({c})
                                                </option>
                                            );
                                        })}
                                    </optgroup>

                                    <optgroup label="── GRUPOS DE PREDICACIÓN ──">
                                        {groups.map(g => (
                                            <option key={g.id} value={`grupo:${g.id}`}>
                                                {g.nombre} ({groupCounts[String(g.id)] || 0})
                                            </option>
                                        ))}
                                        <option value="grupo:estudiante_vmt">Escuela VMT ({groupCounts['estudiante_vmt'] || 0})</option>
                                        <option value="grupo:unassigned">Sin Grupo Asignado ({groupCounts['unassigned'] || 0})</option>
                                    </optgroup>
                                </select>
                                <div className="absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                                    <ChevronDown className="w-3.5 h-3.5" strokeWidth={2.2} />
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* OBSERVACIONES Y TOTALES INTEGRADOS - Cuadrícula Horizontal con Divisor Azul Superior #1e3a8a */}
                {(() => {
                    const isFiltered = filterType !== 'todos' || (searchTerm && searchTerm.trim() !== '');
                    return (
                        <div className={`my-1.5 p-2.5 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-md border-t-2 border-t-[#1e3a8a] ${
                            isFiltered ? 'flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5' : 'grid grid-cols-1 lg:grid-cols-12 gap-2.5'
                        }`}>
                            {/* Observaciones y Criterio Activo */}
                            <div className={`${isFiltered ? 'w-full flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2' : 'lg:col-span-5 flex flex-col justify-between'}`}>
                                <div>
                                    <span className="nf-label text-[#1e3a8a] dark:text-blue-400 font-bold">Observaciones & Criterio Activo</span>
                                    <div className="flex items-center gap-1.5 flex-wrap mt-1">
                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold bg-white dark:bg-slate-700 border border-slate-300 dark:border-slate-600 text-slate-800 dark:text-slate-100">
                                            {filterType === 'todos' ? 'Todos los registros' :
                                             filterType === 'precursor regular' ? 'Precursores Regulares' :
                                             filterType === 'precursor especial' ? 'Precursores Especiales' :
                                             filterType === 'precursor auxiliar' ? `Precursores Auxiliares (${stats.precursoresAuxiliares})` :
                                             filterType.startsWith('auxiliar:') ? `Precursores Auxiliares - ${formatMonthLabel(filterType.replace('auxiliar:', ''))} (${auxiliaryByMonth[filterType.replace('auxiliar:', '')]?.size || 0})` :
                                             filterType === 'anciano' ? 'Ancianos' :
                                             filterType === 'siervo' ? 'Siervos Ministeriales' :
                                             filterType === 'inactivo' ? 'Inactivos' :
                                             filterType === 'no_bautizado' ? 'Publicadores No Bautizados' :
                                             filterType === 'grupo:unassigned' ? 'Sin Grupo Asignado' :
                                             filterType === 'grupo:estudiante_vmt' ? 'Escuela VMT' :
                                             filterType.startsWith('grupo:') ? (groups.find(g => String(g.id) === filterType.replace('grupo:', ''))?.nombre || 'Grupo') : 'Filtro Activo'}
                                        </span>
                                        {searchTerm && (
                                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200 border border-amber-200 dark:border-amber-800">
                                                "{searchTerm}"
                                            </span>
                                        )}
                                        <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                                            • Mostrando <strong className="text-slate-800 dark:text-slate-200 font-bold">{data.length}</strong> de <strong className="text-slate-800 dark:text-slate-200 font-bold">{baseData.length}</strong>
                                        </span>
                                    </div>
                                </div>

                                {isFiltered && (
                                    <div className="mt-1 sm:mt-0 flex items-center gap-2">
                                        <button
                                            onClick={() => { setFilterType('todos'); setSearchTerm(''); }}
                                            className="nf-btn nf-btn-sm text-slate-600 dark:text-slate-300 hover:text-rose-600 border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 shadow-2xs"
                                            title="Quitar todos los filtros"
                                        >
                                            <X className="w-3 h-3 text-rose-500" />
                                            <span>Limpiar Filtros</span>
                                        </button>
                                    </div>
                                )}
                            </div>

                            {/* Resumen de Totales (oculto si hay filtros activos) */}
                            {!isFiltered && (
                                <div className="lg:col-span-7 flex flex-col justify-between">
                                    <span className="nf-label text-[#1e3a8a] dark:text-blue-400 font-bold">Resumen de Totales</span>
                                    <div className="grid grid-cols-4 sm:grid-cols-7 gap-1.5 mt-1">
                                        <div className="p-1.5 rounded bg-white dark:bg-slate-700/70 border border-slate-200 dark:border-slate-600 text-center shadow-2xs">
                                            <div className="text-[9px] font-bold uppercase text-slate-500 dark:text-slate-400">Total</div>
                                            <div className="text-sm font-black text-slate-900 dark:text-white leading-tight">{baseData.length}</div>
                                        </div>
                                        <div className="p-1.5 rounded bg-white dark:bg-slate-700/70 border border-slate-200 dark:border-slate-600 text-center shadow-2xs cursor-pointer hover:bg-blue-50 dark:hover:bg-slate-700 transition-colors" onClick={() => setFilterType('anciano')} title="Ver Ancianos">
                                            <div className="text-[9px] font-bold uppercase text-blue-600 dark:text-blue-400">Ancianos</div>
                                            <div className="text-sm font-black text-blue-700 dark:text-blue-300 leading-tight">{stats.ancianos}</div>
                                        </div>
                                        <div className="p-1.5 rounded bg-white dark:bg-slate-700/70 border border-slate-200 dark:border-slate-600 text-center shadow-2xs cursor-pointer hover:bg-indigo-50 dark:hover:bg-slate-700 transition-colors" onClick={() => setFilterType('siervo')} title="Ver Siervos Ministeriales">
                                            <div className="text-[9px] font-bold uppercase text-indigo-600 dark:text-indigo-400">Siervos</div>
                                            <div className="text-sm font-black text-indigo-700 dark:text-indigo-300 leading-tight">{stats.siervos}</div>
                                        </div>
                                        <div className="p-1.5 rounded bg-white dark:bg-slate-700/70 border border-slate-200 dark:border-slate-600 text-center shadow-2xs cursor-pointer hover:bg-amber-50 dark:hover:bg-slate-700 transition-colors" onClick={() => setFilterType('precursor regular')} title="Ver Precursores Regulares">
                                            <div className="text-[9px] font-bold uppercase text-amber-600 dark:text-amber-400">P. Reg</div>
                                            <div className="text-sm font-black text-amber-700 dark:text-amber-300 leading-tight">{stats.precursoresRegulares}</div>
                                        </div>
                                        <div className="p-1.5 rounded bg-white dark:bg-slate-700/70 border border-slate-200 dark:border-slate-600 text-center shadow-2xs cursor-pointer hover:bg-orange-50 dark:hover:bg-slate-700 transition-colors" onClick={() => setFilterType('precursor auxiliar')} title="Ver Precursores Auxiliares">
                                            <div className="text-[9px] font-bold uppercase text-orange-600 dark:text-orange-400">P. Aux</div>
                                            <div className="text-sm font-black text-orange-700 dark:text-orange-300 leading-tight">{stats.precursoresAuxiliares}</div>
                                        </div>
                                        <div className="p-1.5 rounded bg-white dark:bg-slate-700/70 border border-slate-200 dark:border-slate-600 text-center shadow-2xs cursor-pointer hover:bg-emerald-50 dark:hover:bg-slate-700 transition-colors" onClick={() => setFilterType('no_bautizado')} title="Ver No Bautizados">
                                            <div className="text-[9px] font-bold uppercase text-emerald-600 dark:text-emerald-400">No Baut.</div>
                                            <div className="text-sm font-black text-emerald-700 dark:text-emerald-300 leading-tight">{stats.noBautizados}</div>
                                        </div>
                                        <div className="p-1.5 rounded bg-white dark:bg-slate-700/70 border border-slate-200 dark:border-slate-600 text-center shadow-2xs cursor-pointer hover:bg-rose-50 dark:hover:bg-slate-700 transition-colors" onClick={() => setFilterType('inactivo')} title="Ver Inactivos">
                                            <div className="text-[9px] font-bold uppercase text-rose-600 dark:text-rose-400">Inactivos</div>
                                            <div className="text-sm font-black text-rose-700 dark:text-rose-300 leading-tight">{stats.inactivos}</div>
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>
                    );
                })()}

                {/* Month Breakdown Strip for Auxiliary Pioneers */}
                {(filterType === 'precursor auxiliar' || filterType.startsWith('auxiliar:') || stats.precursoresAuxiliares > 0) && (
                    <div className="my-2 p-2 sm:p-2.5 bg-amber-50/90 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 rounded-md flex flex-col gap-1.5">
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                            <div className="flex items-center gap-1.5 text-xs font-bold text-amber-900 dark:text-amber-200">
                                <Award className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                                <span>Precursores Auxiliares por Mes (Año de Servicio {serviceYear})</span>
                                <span className="text-[11px] font-normal text-amber-700 dark:text-amber-300">
                                    • Total con nombramiento auxiliar: <strong>{stats.precursoresAuxiliares}</strong>
                                </span>
                            </div>
                            <button
                                type="button"
                                onClick={() => setFilterType('precursor auxiliar')}
                                className={`px-2.5 py-0.5 rounded text-[11px] font-bold transition-all cursor-pointer ${
                                    filterType === 'precursor auxiliar'
                                        ? 'bg-amber-600 text-white shadow-2xs'
                                        : 'bg-white dark:bg-slate-800 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-700 hover:bg-amber-100'
                                }`}
                            >
                                Ver Todos ({stats.precursoresAuxiliares})
                            </button>
                        </div>

                        {/* Horizontal Scrollable Months Bar */}
                        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 pt-0.5">
                            {serviceYearMonths.map(mKey => {
                                const count = auxiliaryByMonth[mKey]?.size || 0;
                                const isSelected = filterType === `auxiliar:${mKey}`;
                                return (
                                    <button
                                        key={mKey}
                                        type="button"
                                        onClick={() => setFilterType(`auxiliar:${mKey}`)}
                                        className={`px-2 py-1 rounded-md text-xs font-bold shrink-0 transition-all flex items-center gap-1.5 cursor-pointer ${
                                            isSelected
                                                ? 'bg-amber-600 text-white shadow-xs scale-105'
                                                : count > 0
                                                ? 'bg-white dark:bg-slate-800 text-amber-900 dark:text-amber-200 border border-amber-300 dark:border-amber-700 hover:bg-amber-100 dark:hover:bg-slate-700'
                                                : 'bg-white/60 dark:bg-slate-800/50 text-slate-400 dark:text-slate-500 border border-slate-200 dark:border-slate-800 hover:bg-white'
                                        }`}
                                        title={`${formatMonthLabel(mKey)}: ${count} precursores auxiliares`}
                                    >
                                        <span>{formatShortMonthLabel(mKey)}</span>
                                        <span className={`px-1 py-0.2 rounded-full text-[10px] font-black ${
                                            isSelected
                                                ? 'bg-white text-amber-700'
                                                : count > 0
                                                ? 'bg-amber-200 dark:bg-amber-900 text-amber-900 dark:text-amber-200'
                                                : 'bg-slate-100 dark:bg-slate-700 text-slate-400'
                                        }`}>
                                            {count}
                                        </span>
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                )}
            </div>

            {/* DESKTOP TABLE VIEW - Factullama Compact Style */}
            <div className="hidden md:block w-full overflow-hidden mt-2.5 bg-white dark:bg-slate-900 rounded-lg shadow-xs border border-slate-200 dark:border-slate-800 border-t-2 border-t-[#1e3a8a]">
                <table className="w-full min-w-[700px] border-collapse text-sm">
                    <thead>
                        <tr className="bg-slate-100 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                            <th className="py-2 px-3.5 text-left w-[38%] border-r border-slate-200/80 dark:border-slate-800/80">
                                Nombre & Nombramiento
                            </th>
                            <th className="py-2 px-3.5 text-left border-r border-slate-200/80 dark:border-slate-800/80">
                                Información (Precursores)
                            </th>
                            <th className="py-2 px-3.5 text-center w-[22%]">
                                Grupo
                            </th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 bg-white dark:bg-slate-900">
                        {data.map((row, idx) => {
                            const pStats = row.pStats;
                            const role = row.role || 'Publicador';
                            
                            // iOS Role badge styling
                            const getRoleBadge = (r: string) => {
                                const lower = (r || '').toLowerCase();
                                if (lower.includes('no bautizado')) {
                                    return 'bg-teal-50 text-teal-800 border-teal-300 dark:bg-teal-950/40 dark:text-teal-300 dark:border-teal-800/60';
                                }
                                if (lower.includes('anciano')) {
                                    return 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800/60';
                                }
                                if (lower.includes('siervo ministerial')) {
                                    return 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/40 dark:text-indigo-300 dark:border-indigo-800/60';
                                }
                                if (lower.includes('precursor regular')) {
                                    return 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800/60';
                                }
                                if (lower.includes('precursor especial')) {
                                    return 'bg-purple-50 text-purple-800 border-purple-200 dark:bg-purple-950/40 dark:text-purple-300 dark:border-purple-800/60';
                                }
                                if (lower.includes('precursor auxiliar')) {
                                    return 'bg-orange-50 text-orange-800 border-orange-200 dark:bg-orange-950/40 dark:text-orange-300 dark:border-orange-800/60';
                                }
                                if (lower.includes('inactivo')) {
                                    return 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800/60';
                                }
                                return 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700';
                            };
                            
                            return (
                                <tr key={idx} className={`hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors ${updating === row.publisher.nombre ? 'bg-amber-50/60 dark:bg-amber-950/20' : ''}`}>
                                    <td 
                                        className={`py-2 px-3.5 align-middle border-r border-slate-100 dark:border-slate-800/60 ${(!isEditMode && onSelectPublisher) ? 'text-blue-600 cursor-pointer' : 'text-slate-800 dark:text-slate-200 cursor-default'}`}
                                        onClick={() => !isEditMode && onSelectPublisher && onSelectPublisher(row.publisher.nombre)}
                                    >
                                        <div className="flex flex-col gap-1">
                                            <div className="flex items-center gap-2 flex-wrap font-bold text-[13.5px]">
                                                {isEditMode ? (
                                                    editingPubId === row.publisher.id ? (
                                                        <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                                                            <input 
                                                                type="text" 
                                                                value={editingPubValue} 
                                                                onChange={(e) => setEditingPubValue(e.target.value)}
                                                                onKeyDown={(e) => {
                                                                    if (e.key === 'Enter') handleSavePublisherNameCompleto(row.publisher.id, row.publisher.nombre);
                                                                    else if (e.key === 'Escape') setEditingPubId(null);
                                                                }}
                                                                className="px-2.5 py-1 text-xs rounded-lg border border-slate-300 outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 font-semibold text-slate-900 bg-white"
                                                                autoFocus
                                                            />
                                                            <button 
                                                                onClick={() => handleSavePublisherNameCompleto(row.publisher.id, row.publisher.nombre)}
                                                                className="p-1 rounded-md text-emerald-600 hover:bg-emerald-50 transition-colors cursor-pointer"
                                                                title="Guardar nombre"
                                                            >
                                                                <Check className="w-4 h-4" />
                                                            </button>
                                                            <button 
                                                                onClick={() => setEditingPubId(null)}
                                                                className="p-1 rounded-md text-slate-400 hover:bg-slate-100 transition-colors cursor-pointer"
                                                                title="Cancelar"
                                                            >
                                                                <X className="w-4 h-4" />
                                                            </button>
                                                        </div>
                                                    ) : (
                                                        <div className="flex items-center gap-1.5 group">
                                                            <span className="text-slate-900 dark:text-white font-bold">{row.publisher.nombre_completo || row.publisher.nombre}</span>
                                                            <button 
                                                                onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    setEditingPubId(row.publisher.id);
                                                                    setEditingPubValue(row.publisher.nombre_completo || row.publisher.nombre || '');
                                                                }}
                                                                className="p-1 text-blue-600 hover:bg-blue-50 dark:hover:bg-slate-800 rounded-md transition-colors opacity-75 group-hover:opacity-100 cursor-pointer"
                                                                title="Editar Nombre Completo"
                                                            >
                                                                <Edit2 className="w-3 h-3" />
                                                            </button>
                                                        </div>
                                                    )
                                                ) : (
                                                    <span className="text-slate-900 dark:text-slate-100 hover:text-blue-600 transition-colors flex items-center gap-1.5">
                                                        {row.publisher.nombre_completo || row.publisher.nombre}
                                                        {onSelectPublisher && (
                                                            <ExternalLink className="w-3 h-3 text-slate-400 group-hover:text-blue-500" />
                                                        )}
                                                    </span>
                                                )}
                                            </div>
                                            {isEditMode ? (
                                                editingRolePubId === row.publisher.id ? (
                                                    <div className="flex items-center gap-1.5 mt-1" onClick={(e) => e.stopPropagation()}>
                                                        {!isCustomRole ? (
                                                            <select
                                                                value={['Publicador', 'Anciano', 'Siervo ministerial', 'Precursor Regular', 'Precursor Especial', 'Precursor Auxiliar', 'Inactivo'].includes(editingRoleValue) ? editingRoleValue : 'custom_role'}
                                                                onChange={(e) => {
                                                                    const val = e.target.value;
                                                                    if (val === 'custom_role') {
                                                                        setIsCustomRole(true);
                                                                    } else {
                                                                        setEditingRoleValue(val);
                                                                    }
                                                                }}
                                                                className="px-2 py-1 text-[11px] rounded-lg border border-slate-300 outline-none focus:ring-2 focus:ring-blue-500/20 font-semibold text-slate-700 bg-white cursor-pointer"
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
                                                                placeholder="Nombramiento o concepto..."
                                                                onKeyDown={(e) => {
                                                                    if (e.key === 'Enter') handleSavePublisherRole(row, editingRoleValue);
                                                                    else if (e.key === 'Escape') setEditingRolePubId(null);
                                                                }}
                                                                className="px-2 py-1 text-[11px] rounded-lg border border-slate-300 outline-none focus:ring-2 focus:ring-blue-500/20 font-medium text-slate-800 w-32"
                                                                autoFocus
                                                            />
                                                        )}
                                                        <button 
                                                            onClick={() => handleSavePublisherRole(row, editingRoleValue)}
                                                            className="p-1 text-emerald-600 hover:bg-emerald-50 rounded-md transition-colors cursor-pointer"
                                                            title="Guardar nombramiento"
                                                        >
                                                            <Check className="w-3.5 h-3.5" />
                                                        </button>
                                                        {isCustomRole && (
                                                            <button 
                                                                onClick={() => {
                                                                    setIsCustomRole(false);
                                                                    setEditingRoleValue('Publicador');
                                                                }}
                                                                className="p-1 text-slate-400 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
                                                                title="Volver a lista"
                                                            >
                                                                <Layers className="w-3.5 h-3.5" />
                                                            </button>
                                                        )}
                                                        <button 
                                                            onClick={() => setEditingRolePubId(null)}
                                                            className="p-1 text-slate-400 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
                                                            title="Cancelar"
                                                        >
                                                            <X className="w-3.5 h-3.5" />
                                                        </button>
                                                    </div>
                                                ) : (
                                                    <div className="flex items-center gap-1.5 mt-0.5">
                                                        <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md border ${getRoleBadge(row.role || 'Publicador')}`}>
                                                            {row.role || 'Publicador'}
                                                        </span>
                                                        <button 
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                setEditingRolePubId(row.publisher.id);
                                                                setEditingRoleValue(row.role || 'Publicador');
                                                                setIsCustomRole(!['Publicador', 'Anciano', 'Siervo ministerial', 'Precursor Regular', 'Precursor Especial', 'Precursor Auxiliar', 'Inactivo'].includes(row.role || 'Publicador'));
                              }}
                                                            className="p-1 text-blue-500 hover:text-blue-700 hover:bg-blue-50 rounded transition-colors cursor-pointer"
                                                            title="Editar Nombramiento o Estado"
                                                        >
                                                            <Edit2 className="w-2.5 h-2.5" />
                                                        </button>
                                                    </div>
                                                )
                                            ) : (
                                                <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                                                    <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md border ${getRoleBadge(role)}`}>
                                                        {role}
                                                    </span>
                                                    {(() => {
                                                        const auxMonths = publisherAuxMonths[row.publisher.nombre.trim().toLowerCase()] || [];
                                                        if (auxMonths.length === 0) return null;
                                                        return (
                                                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9.5px] font-bold bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60" title={`Meses como auxiliar: ${auxMonths.map(formatShortMonthLabel).join(', ')}`}>
                                                                <span>Aux: {auxMonths.map(formatShortMonthLabel).join(', ')}</span>
                                                            </span>
                                                        );
                                                    })()}
                                                </div>
                                            )}
                                        </div>
                                    </td>
                                    <td className="py-2 px-3.5 text-slate-800 dark:text-slate-200 align-middle border-r border-slate-100 dark:border-slate-800/60">
                                        <div className="flex items-center justify-between gap-4">
                                            <div className="flex text-xs text-slate-600 dark:text-slate-400 font-semibold gap-2 items-center shrink-0">
                                                <div className="w-6 h-6 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-500">
                                                    <Phone className="w-3 h-3" />
                                                </div>
                                                <span>{row.publisher.telefono_personal || row.publisher.contacto_emergencia || '--'}</span>
                                            </div>
                                            
                                            {pStats && (
                                                <div className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-[11px] font-bold border shadow-2xs ${(pStats.diff >= 0 || pStats.isExempt) ? 'bg-emerald-50 text-emerald-800 border-emerald-200/80 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/60' : 'bg-rose-50 text-rose-700 border-rose-200/80 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800/60'}`}>
                                                    <span className="text-[10px] text-slate-500 uppercase tracking-wider hidden sm:inline">HORAS:</span>
                                                    <span className="font-mono text-xs">{pStats.actual.toFixed(1)} {pStats.isExempt ? '' : `/ ${pStats.expected.toFixed(1)}`}</span>
                                                    {pStats.isExempt ? (
                                                        <span className="font-bold text-emerald-600 flex items-center gap-1">Eximido <CheckCircle2 className="w-3 h-3 inline" /></span>
                                                    ) : pStats.diff < 0 ? (
                                                        <span className="font-bold text-rose-600 flex items-center gap-0.5" title={`Faltan ${Math.abs(pStats.diff).toFixed(1)} horas según la meta acumulada actual`}>
                                                            (-{Math.abs(pStats.diff).toFixed(1)}) <ArrowDown className="w-3 h-3 inline stroke-[2.5]" />
                                                        </span>
                                                    ) : (
                                                        <span className="font-bold text-emerald-600 flex items-center gap-0.5">
                                                            ({pStats.diff > 0 ? '+' : ''}{pStats.diff.toFixed(1)}) <ArrowUp className="w-3 h-3 inline stroke-[2.5]" />
                                                        </span>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    </td>
                                    <td className="py-2 px-3.5 align-middle text-center">
                                        <div className="flex gap-2 items-center justify-center">
                                            {isEditMode ? (
                                                <>
                                                    <select 
                                                        value={row.currentGroupId}
                                                        onChange={(e) => handleGroupChange(row.publisher.id, row.publisher.nombre, row.memberId, e.target.value)}
                                                        disabled={updating === row.publisher.nombre}
                                                        className={`px-2.5 py-1 rounded-xl border border-slate-300 dark:border-slate-700 text-xs cursor-pointer focus:ring-2 focus:ring-blue-500/20 font-bold max-w-[145px] sm:max-w-none ${
                                                            row.currentGroupId === 'unassigned' ? 'bg-rose-50 text-rose-800 border-rose-300' : 
                                                            row.currentGroupId === 'estudiante_vmt' ? 'bg-sky-50 text-sky-800 border-sky-300' : 'bg-white text-slate-800'
                                                        }`}
                                                    >
                                                        <option value="unassigned">-- Sin Grupo --</option>
                                                        <option value="estudiante_vmt">-- Escuela VMT --</option>
                                                        {groups.map(g => (
                                                            <option key={g.id} value={g.id}>{g.nombre}</option>
                                                        ))}
                                                    </select>
                                                    <button
                                                        onClick={() => handleDeletePublisher(row.publisher.id, row.publisher.nombre)}
                                                        disabled={updating === row.publisher.nombre}
                                                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-all shrink-0 cursor-pointer"
                                                        style={{ opacity: updating === row.publisher.nombre ? 0.5 : 1 }}
                                                        title="Eliminar publicador"
                                                    >
                                                        <Trash2 className="w-4 h-4" />
                                                    </button>
                                                </>
                                            ) : (
                                                <span className={`px-3 py-1 rounded-full text-xs font-bold border shadow-2xs ${
                                                    row.currentGroupId === 'unassigned' ? 'bg-rose-50 border-rose-200 text-rose-700' : 
                                                    row.currentGroupId === 'estudiante_vmt' ? 'bg-sky-50 border-sky-200 text-sky-700' : 
                                                    'bg-slate-100 border-slate-200/90 text-slate-700 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-300'
                                                }`}>
                                                    {row.currentGroupId === 'unassigned' ? 'Sin Grupo' : 
                                                     row.currentGroupId === 'estudiante_vmt' ? 'Escuela VMT' : 
                                                     groups.find(g => g.id === row.currentGroupId)?.nombre || 'Desconocido'}
                                                </span>
                                            )}
                                        </div>
                                    </td>
                                </tr>
                            );
                        })}
                        {data.length === 0 && (
                            <tr>
                                <td colSpan={3} className="p-8 text-center text-slate-400">
                                    <div className="flex flex-col items-center gap-3">
                                        <Search className="w-8 h-8 text-slate-300 stroke-[1.5]" />
                                        <span className="text-sm font-medium">No se encontraron publicadores con ese criterio.</span>
                                    </div>
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>

            {/* MOBILE CARD VIEW - Factullama Compact Style */}
            <div className="md:hidden mt-3 flex flex-col gap-2.5">
                {data.map((row, idx) => {
                    const pStats = row.pStats;
                    const role = row.role || 'Publicador';
                    const isPioneer = isAnyPioneerRole(role);
                    
                    return (
                        <div key={idx} className={`bg-white dark:bg-slate-900 rounded-xl shadow-xs border border-slate-200 dark:border-slate-800 border-t-3 ${isPioneer ? 'border-t-amber-500' : 'border-t-[#1e3a8a]'} overflow-hidden ${updating === row.publisher.nombre ? 'ring-2 ring-amber-400 bg-amber-50/50' : ''}`}>
                            <div className="p-3 border-b border-slate-100 dark:border-slate-800/80">
                                <div className="flex justify-between items-start gap-2 mb-2">
                                    <div className="flex-1">
                                        <div 
                                            onClick={() => onSelectPublisher && onSelectPublisher(row.publisher.nombre)}
                                            className="flex items-center gap-1.5 flex-wrap font-bold text-sm sm:text-base text-slate-900 dark:text-white cursor-pointer hover:text-blue-600 transition-colors"
                                        >
                                            <span>{row.publisher.nombre_completo || row.publisher.nombre}</span>
                                            <ExternalLink className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                        </div>
                                        <div className="flex items-center gap-1.5 flex-wrap mt-1">
                                            <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md border ${getRoleBadge(role)}`}>
                                                {role}
                                            </span>
                                            {(() => {
                                                const auxMonths = publisherAuxMonths[row.publisher.nombre.trim().toLowerCase()] || [];
                                                if (auxMonths.length === 0) return null;
                                                return (
                                                    <span className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded text-[9px] font-bold bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60">
                                                        <span>Aux: {auxMonths.map(formatShortMonthLabel).join(', ')}</span>
                                                    </span>
                                                );
                                            })()}
                                        </div>
                                    </div>

                                    {/* Phone / Contact Link */}
                                    {(row.publisher.telefono_personal || row.publisher.contacto_emergencia) && (
                                        <a 
                                            href={`tel:${(row.publisher.telefono_personal || row.publisher.contacto_emergencia || '').replace(/\s+/g, '')}`}
                                            className="flex items-center gap-1 text-[11px] font-bold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/60 px-2 py-1 rounded-lg border border-blue-200 dark:border-blue-900 shrink-0"
                                            title="Llamar"
                                        >
                                            <Phone className="w-3 h-3" />
                                            <span>{row.publisher.telefono_personal || row.publisher.contacto_emergencia}</span>
                                        </a>
                                    )}
                                </div>

                                {pStats && (
                                    <div className={`my-2 inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold border ${(pStats.diff >= 0 || pStats.isExempt) ? 'bg-emerald-50 text-emerald-800 border-emerald-200' : 'bg-rose-50 text-rose-700 border-rose-200'}`}>
                                        <span className="text-[10px] text-slate-500 uppercase tracking-wide">HORAS:</span>
                                        <span className="font-mono">{pStats.actual.toFixed(1)} {pStats.isExempt ? '' : `/ ${pStats.expected.toFixed(1)}`}</span>
                                        {pStats.isExempt ? (
                                            <span className="font-bold text-emerald-600 ml-1">Eximido <CheckCircle2 className="w-3 h-3 inline" /></span>
                                        ) : pStats.diff < 0 ? (
                                            <span className="font-bold text-rose-600 ml-1">(-{Math.abs(pStats.diff).toFixed(1)}) <ArrowDown className="w-3 h-3 inline" /></span>
                                        ) : (
                                            <span className="font-bold text-emerald-600 ml-1">({pStats.diff > 0 ? '+' : ''}{pStats.diff.toFixed(1)}) <ArrowUp className="w-3 h-3 inline" /></span>
                                        )}
                                    </div>
                                )}

                                {/* BARRA DE ACCIONES RÁPIDAS MÓVILES: VER FORMULARIO / PONER HORAS / PASAR A PUBLICADOR */}
                                <div className="mt-2.5 pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center gap-1.5 flex-wrap">
                                    {/* 1. Ver Ficha / Formulario */}
                                    <button
                                        type="button"
                                        onClick={() => onSelectPublisher && onSelectPublisher(row.publisher.nombre)}
                                        className="flex-1 min-w-[120px] flex items-center justify-center gap-1.5 px-2.5 py-1.5 bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white rounded-lg text-xs font-bold transition-all shadow-xs cursor-pointer"
                                    >
                                        <FileText className="w-3.5 h-3.5" />
                                        <span>Ver Formulario</span>
                                    </button>

                                    {/* 2. Pasar a Publicador (si está en precursor) */}
                                    {isPioneer ? (
                                        <button
                                            type="button"
                                            disabled={updating === row.publisher.nombre}
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                const targetRole = stripPioneerFromRole(role);
                                                if (window.confirm(`¿Desea cambiar el estado de ${row.publisher.nombre} a "${targetRole}"?`)) {
                                                    handleSavePublisherRole(row, targetRole);
                                                }
                                            }}
                                            className="flex-1 min-w-[130px] flex items-center justify-center gap-1 px-2.5 py-1.5 bg-amber-100 hover:bg-amber-200 text-amber-900 dark:bg-amber-950 dark:hover:bg-amber-900 dark:text-amber-200 border border-amber-300 dark:border-amber-700 rounded-lg text-xs font-bold transition-all cursor-pointer shadow-xs"
                                            title="Pasar a Publicador regular"
                                        >
                                            <RefreshCw className="w-3.5 h-3.5 shrink-0" />
                                            <span>Pasar a Publicador</span>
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
                                            className="flex-1 min-w-[130px] flex items-center justify-center gap-1 px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 dark:bg-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-bold transition-all cursor-pointer shadow-xs"
                                            title="Asignar como Precursor Auxiliar"
                                        >
                                            <Sparkles className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                                            <span>+ Auxiliar</span>
                                        </button>
                                    )}
                                </div>
                            </div>
                            
                            {/* Footer del card con Grupo y Controles de Edición Avanzada */}
                            <div className="p-2.5 bg-slate-50/90 dark:bg-slate-800/50 flex items-center justify-between gap-2">
                                <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider shrink-0">Grupo</span>
                                {isEditMode ? (
                                    <div className="flex items-center gap-1.5 flex-1 justify-end">
                                        <select 
                                            value={row.currentGroupId}
                                            onChange={(e) => handleGroupChange(row.publisher.id, row.publisher.nombre, row.memberId, e.target.value)}
                                            disabled={updating === row.publisher.nombre}
                                            className={`px-2 py-1 rounded-lg border border-slate-300 text-xs cursor-pointer focus:ring-2 focus:ring-blue-500/20 font-bold max-w-[130px] ${
                                                row.currentGroupId === 'unassigned' ? 'bg-rose-50 text-rose-800 border-rose-300' : 
                                                row.currentGroupId === 'estudiante_vmt' ? 'bg-sky-50 text-sky-800 border-sky-300' : 'bg-white text-slate-800'
                                            }`}
                                        >
                                            <option value="unassigned">-- Sin Grupo --</option>
                                            <option value="estudiante_vmt">-- Escuela VMT --</option>
                                            {groups.map(g => (
                                                <option key={g.id} value={g.id}>{g.nombre}</option>
                                            ))}
                                        </select>
                                        <button 
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                const newRole = window.prompt("Editar Nombramiento / Rol:", row.role || 'Publicador');
                                                if (newRole !== null && newRole.trim() !== '') {
                                                    handleSavePublisherRole(row, newRole);
                                                }
                                            }}
                                            className="p-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg transition-colors cursor-pointer"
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
                                            className="p-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                                            title="Eliminar Publicador"
                                        >
                                            <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                    </div>
                                ) : (
                                    <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                                        row.currentGroupId === 'unassigned' ? 'bg-rose-50 border-rose-200 text-rose-700' : 
                                        row.currentGroupId === 'estudiante_vmt' ? 'bg-sky-50 border-sky-200 text-sky-700' : 
                                        'bg-white border-slate-200 text-slate-700 shadow-2xs'
                                    }`}>
                                        {row.currentGroupId === 'unassigned' ? 'Sin Grupo' : 
                                         row.currentGroupId === 'estudiante_vmt' ? 'Escuela VMT' : 
                                         groups.find(g => g.id === row.currentGroupId)?.nombre || 'Desconocido'}
                                    </span>
                                )}
                            </div>
                        </div>
                    );
                })}

                {data.length === 0 && (
                    <div className="p-8 text-center text-slate-400 bg-white rounded-2xl border border-slate-200 shadow-xs">
                        <div className="flex flex-col items-center gap-3">
                            <Search className="w-8 h-8 text-slate-300" />
                            <span className="text-sm font-medium">No se encontraron publicadores con ese criterio.</span>
                        </div>
                    </div>
                )}
            </div>

            {/* BARRA DE ACCIÓN INFERIOR - Factullama Design System (Emisión de Documentos y Totales) */}
            <div className="mt-2.5 pt-2 border-t-2 border-t-[#1e3a8a] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 bg-slate-50 dark:bg-slate-800/60 p-2 rounded-md border border-slate-200 dark:border-slate-700">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
                    <span className="w-2 h-2 rounded-full bg-[#1e3a8a]"></span>
                    <span>Mostrando <strong className="text-slate-900 dark:text-white font-black">{data.length}</strong> de <strong className="text-slate-900 dark:text-white font-black">{baseData.length}</strong> publicadores</span>
                </div>

                <div className="flex items-center gap-1.5 flex-wrap justify-end">
                    {/* Previsualizar Tarjetas S-21 button */}
                    <button
                        onClick={handlePreviewCardsPdf}
                        disabled={isLoadingCardsPreview}
                        className="nf-btn nf-btn-primary"
                        title="Previsualizar tarjetas de registro S-21"
                    >
                        {isLoadingCardsPreview ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                            <Eye className="w-3.5 h-3.5" strokeWidth={2.4} />
                        )}
                        <span>{isLoadingCardsPreview ? 'Generando...' : `Tarjetas S-21 (${data.length})`}</span>
                    </button>

                    {/* Previsualizar Lista button */}
                    <button
                        onClick={handlePreviewListPdf}
                        className="nf-btn nf-btn-primary"
                        title="Previsualizar lista oficial"
                    >
                        <Eye className="w-3.5 h-3.5" strokeWidth={2.4} />
                        <span>Lista ({data.length})</span>
                    </button>

                    {/* Descargar Lista PDF button */}
                    <button
                        onClick={handleDownloadFilteredListPdf}
                        disabled={isGeneratingPdf}
                        className="nf-btn nf-btn-success"
                        title="Descargar lista PDF"
                    >
                        {isGeneratingPdf ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                            <FileText className="w-3.5 h-3.5" strokeWidth={2.4} />
                        )}
                        <span>{isGeneratingPdf ? 'Generando...' : 'Descargar PDF'}</span>
                    </button>

                    {/* Opciones Lote S-21 button */}
                    <button
                        onClick={() => setShowBulkCardsModal(true)}
                        className="nf-btn"
                        title="Opciones avanzadas S-21"
                    >
                        <IdCard className="w-3.5 h-3.5" strokeWidth={2.4} />
                        <span>Opciones S-21</span>
                    </button>
                </div>
            </div>

            {/* INLINE GROUPS MANAGEMENT MODAL */}
            {showGroupModal && (
                <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[2000] flex items-center justify-center p-4">
                    <div className="bg-white rounded-xl shadow-xl w-full max-w-md border border-slate-200 border-t-4 border-t-[#1e3a8a] overflow-hidden flex flex-col p-5 relative">
                        <div className="flex justify-between items-center pb-3 border-b border-slate-100">
                            <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                                <i className="fas fa-layer-group text-indigo-600"></i>
                                <span>Gestionar Grupos</span>
                            </h3>
                            <button 
                                onClick={() => {
                                    setShowGroupModal(false);
                                    setEditingGroupId(null);
                                    setNewGroupName('');
                                }} 
                                className="text-slate-400 hover:text-slate-600 transition-colors cursor-pointer text-xl"
                            >
                                &times;
                            </button>
                        </div>

                        {/* ADD GROUP FORM */}
                        <div className="py-4 border-b border-slate-100">
                            <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Crear Nuevo Grupo</label>
                            <div className="flex gap-2">
                                <input 
                                    type="text" 
                                    placeholder="Nombre del nuevo grupo..." 
                                    value={newGroupName} 
                                    onChange={(e) => setNewGroupName(e.target.value)} 
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter') handleCreateGroupInline();
                                    }}
                                    className="flex-1 p-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400 focus:border-transparent"
                                />
                                <button 
                                    onClick={handleCreateGroupInline}
                                    style={{ backgroundColor: '#4f46e5' }}
                                    className="px-4 py-2 text-white hover:bg-opacity-90 rounded-lg text-sm font-bold flex items-center gap-1 transition-all"
                                >
                                    <i className="fas fa-plus"></i>
                                    <span>Agregar</span>
                                </button>
                            </div>
                        </div>

                        {/* LIST OF GROUPS TO EDIT/DELETE */}
                        <div className="py-4 flex-1 overflow-y-auto max-h-[300px]">
                            <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-3">Grupos Existentes</label>
                            <div className="flex flex-col gap-2">
                                {groups.map((group) => (
                                    <div 
                                        key={group.id} 
                                        className="flex items-center justify-between p-2 rounded-lg border border-slate-100 hover:bg-slate-50 transition-colors"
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
                                                    className="flex-1 p-1 rounded border border-slate-200 text-sm outline-none focus:ring-1 focus:ring-indigo-400"
                                                    autoFocus
                                                />
                                                <button 
                                                    onClick={() => handleEditGroupInline(group.id)}
                                                    className="p-1 text-green-600 hover:text-green-800 transition-colors"
                                                    title="Guardar nombre"
                                                >
                                                    <i className="fas fa-check text-sm"></i>
                                                </button>
                                                <button 
                                                    onClick={() => setEditingGroupId(null)}
                                                    className="p-1 text-slate-400 hover:text-slate-600 transition-colors"
                                                    title="Cancelar"
                                                >
                                                    <i className="fas fa-times text-sm"></i>
                                                </button>
                                            </div>
                                        ) : (
                                            <>
                                                <span className="text-sm font-medium text-slate-700">{group.nombre}</span>
                                                <div className="flex items-center gap-1.5">
                                                    <button 
                                                        onClick={() => {
                                                            setEditingGroupId(group.id);
                                                            setEditingGroupNameValue(group.nombre);
                                                        }}
                                                        className="p-1.5 rounded text-blue-500 hover:bg-blue-50 transition-colors"
                                                        title="Editar nombre de grupo"
                                                    >
                                                        <i className="fas fa-edit text-xs"></i>
                                                    </button>
                                                    <button 
                                                        onClick={() => handleDeleteGroupInline(group.id, group.nombre)}
                                                        className="p-1.5 rounded text-red-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                                                        title="Eliminar grupo"
                                                    >
                                                        <i className="fas fa-trash text-xs"></i>
                                                    </button>
                                                </div>
                                            </>
                                        )}
                                    </div>
                                ))}
                                {groups.length === 0 && (
                                    <div className="text-center py-4 text-xs text-slate-400">
                                        No hay grupos de predicación creados.
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* CLOSE BUTTON */}
                        <div className="pt-3 border-t border-slate-100 flex justify-end">
                            <button 
                                onClick={() => {
                                    setShowGroupModal(false);
                                    setEditingGroupId(null);
                                    setNewGroupName('');
                                }} 
                                className="px-4 py-2 border border-slate-200 rounded-lg text-slate-600 hover:bg-slate-50 transition-all font-semibold text-sm cursor-pointer"
                            >
                                Cerrar
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* CREATE PUBLISHER MODAL */}
            {showCreatePublisherModal && (
                <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[2000] flex items-center justify-center p-3 sm:p-4">
                    <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl w-full max-w-lg border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col relative max-h-[92vh]">
                        {/* Header */}
                        <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center bg-slate-50/60 dark:bg-slate-800/40">
                            <div className="flex items-center gap-2.5">
                                <div className="w-9 h-9 rounded-xl bg-blue-100 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                                    <UserPlus className="w-5 h-5" />
                                </div>
                                <div>
                                    <h3 className="text-base font-bold text-slate-900 dark:text-white">Nuevo Publicador</h3>
                                    <p className="text-xs text-slate-500">Registrar publicador en la congregación</p>
                                </div>
                            </div>
                            <button
                                onClick={() => {
                                    setShowCreatePublisherModal(false);
                                    setCreatePubError(null);
                                }}
                                className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        {/* Form Body */}
                        <form onSubmit={handleCreatePublisher} className="p-4 sm:p-5 overflow-y-auto space-y-4">
                            {createPubError && (
                                <div className="p-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 rounded-xl text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2">
                                    <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                                    <span>{createPubError}</span>
                                </div>
                            )}

                            {/* Internal Control: Bautizado vs No Bautizado */}
                            <div className="p-3.5 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-slate-700/80">
                                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-2">
                                    Control Interno: Condición de Bautismo
                                </label>
                                <div className="grid grid-cols-2 gap-2">
                                    <button
                                        type="button"
                                        onClick={() => setNewPubCondition('bautizado')}
                                        className={`py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 border transition-all cursor-pointer ${
                                            newPubCondition === 'bautizado'
                                                ? 'bg-blue-600 text-white border-blue-700 shadow-2xs'
                                                : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100'
                                        }`}
                                    >
                                        <UserCheck className="w-3.5 h-3.5" />
                                        <span>Bautizado</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setNewPubCondition('no_bautizado')}
                                        className={`py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 border transition-all cursor-pointer ${
                                            newPubCondition === 'no_bautizado'
                                                ? 'bg-emerald-600 text-white border-emerald-700 shadow-2xs'
                                                : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100'
                                        }`}
                                    >
                                        <UserPlus className="w-3.5 h-3.5" />
                                        <span>No Bautizado</span>
                                    </button>
                                </div>
                                <p className="text-[11px] text-slate-500 mt-2">
                                    {newPubCondition === 'no_bautizado'
                                        ? 'Se registrará con la clasificación de Publicador No Bautizado para control interno y filtrado de tarjetas S-21.'
                                        : 'Publicador bautizado regular.'}
                                </p>
                            </div>

                            {/* Names */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                                        Nombre para Informes *
                                    </label>
                                    <input
                                        type="text"
                                        required
                                        placeholder="Ej: Pérez, Juan"
                                        value={newPubName}
                                        onChange={(e) => setNewPubName(e.target.value)}
                                        className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                                    />
                                    <span className="text-[10px] text-slate-400">Identificador en informes y grupos</span>
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                                        Nombre Completo
                                    </label>
                                    <input
                                        type="text"
                                        placeholder="Ej: Juan Carlos Pérez Gómez"
                                        value={newPubFullName}
                                        onChange={(e) => setNewPubFullName(e.target.value)}
                                        className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                                    />
                                    <span className="text-[10px] text-slate-400">Para ficha y tarjeta S-21</span>
                                </div>
                            </div>

                            {/* Gender and Group */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                                        Género
                                    </label>
                                    <select
                                        value={newPubGender}
                                        onChange={(e) => setNewPubGender(e.target.value)}
                                        className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                                    >
                                        <option value="Hombre">Hombre (Varón)</option>
                                        <option value="Mujer">Mujer</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                                        Grupo de Predicación
                                    </label>
                                    <select
                                        value={newPubGroupId}
                                        onChange={(e) => setNewPubGroupId(e.target.value)}
                                        className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                                    >
                                        <option value="unassigned">-- Sin Grupo Asignado --</option>
                                        {groups.map(g => (
                                            <option key={g.id} value={g.id}>{g.nombre}</option>
                                        ))}
                                    </select>
                                </div>
                            </div>

                            {/* Dates */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                                        Fecha de Nacimiento
                                    </label>
                                    <input
                                        type="date"
                                        value={newPubFechaNacimiento}
                                        onChange={(e) => setNewPubFechaNacimiento(e.target.value)}
                                        className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                                    />
                                </div>
                                {newPubCondition === 'bautizado' ? (
                                    <div>
                                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                                            Fecha de Bautismo
                                        </label>
                                        <input
                                            type="date"
                                            value={newPubFechaBautismo}
                                            onChange={(e) => setNewPubFechaBautismo(e.target.value)}
                                            className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                                        />
                                    </div>
                                ) : (
                                    <div className="flex items-center p-3 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-dashed border-slate-200 dark:border-slate-700">
                                        <span className="text-xs text-slate-500 italic">No requiere fecha de bautismo</span>
                                    </div>
                                )}
                            </div>

                            {/* Contact info */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                                        Teléfono
                                    </label>
                                    <input
                                        type="tel"
                                        placeholder="Ej: +54 9 11 1234-5678"
                                        value={newPubTelefono}
                                        onChange={(e) => setNewPubTelefono(e.target.value)}
                                        className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                                        Dirección
                                    </label>
                                    <input
                                        type="text"
                                        placeholder="Calle, número, ciudad"
                                        value={newPubDireccion}
                                        onChange={(e) => setNewPubDireccion(e.target.value)}
                                        className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                                    />
                                </div>
                            </div>

                            {/* Modal Actions */}
                            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2">
                                <button
                                    type="button"
                                    onClick={() => {
                                        setShowCreatePublisherModal(false);
                                        setCreatePubError(null);
                                    }}
                                    className="px-4 py-2 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors cursor-pointer"
                                >
                                    Cancelar
                                </button>
                                <button
                                    type="submit"
                                    disabled={isCreatingPub || !newPubName.trim()}
                                    className="px-5 py-2 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 rounded-xl transition-all shadow-2xs cursor-pointer flex items-center gap-1.5"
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

            <BulkCardsModal
                isOpen={showBulkCardsModal}
                onClose={() => setShowBulkCardsModal(false)}
                groups={groups}
                masterPublishers={masterPublishers}
                globalMembers={globalMembers}
                defaultServiceYear={new Date().getMonth() + 1 >= 9 ? new Date().getFullYear() + 1 : new Date().getFullYear()}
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
                />
            )}
        </div>
    );
};

export default GlobalPublishersList;
