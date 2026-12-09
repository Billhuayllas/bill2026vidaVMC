import React, { useState, useEffect, useCallback, useRef } from 'react';
import { supabase } from '../lib/supabase';
import { useCongregation } from '../lib/CongregationContext';
import {
    Users,
    Upload,
    Download,
    Search,
    X,
    UserPlus,
    Eye,
    EyeOff,
    Pencil,
    Trash2,
    Check,
    Info,
    Sparkles,
    User,
    Award,
    Clock,
    CheckCircle2,
    XCircle,
    Plus,
    AlertTriangle
} from 'lucide-react';

const managerConfig = [
    { type: 'presidentes', title: 'Presidentes', tableName: 'lista_encargados', singular: 'Presidente', placeholder: 'presidente' },
    { type: 'consejeros', title: 'Consejeros', tableName: 'consejeros', singular: 'Consejero', placeholder: 'consejero' },
    { type: 'oradores', title: 'Oración', tableName: 'oradores', singular: 'Orador', placeholder: 'orador' },
    { type: 'discursantes', title: 'Discursantes (Tesoros/VMT)', tableName: 'discursantes', singular: 'Discursante', placeholder: 'discursante' },
    { type: 'lectores', title: 'Lectores de Biblia', tableName: 'lectores', singular: 'Lector', placeholder: 'lector' },
    { type: 'lectores_libro', title: 'Lectores de Libro', tableName: 'lectores_libro', singular: 'Lector', placeholder: 'lector de libro' },
    { type: 'publicadores', title: 'Publicadores', tableName: 'publicadores', singular: 'Publicador', placeholder: 'publicador' },
    { type: 'maestros_discurso', title: 'Discurso (Maestros)', tableName: 'maestros_discurso', singular: 'Discursante', placeholder: 'discursante' }
];

const getAvatarColor = (name: string) => {
    const colors = ['#ef4444', '#f97316', '#f59e0b', '#10b981', '#14b8a6', '#3b82f6', '#6366f1', '#8b5cf6', '#ec4899'];
    let hash = 0;
    for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
    return colors[Math.abs(hash) % colors.length];
};

const deepReplaceNameInObj = (obj: any, oldName: string, newName: string): any => {
    if (typeof obj === 'string') {
        const parts = obj.split('/').map(p => p.trim());
        const hasChange = parts.some(p => p === oldName);
        if (hasChange) {
            return parts.map(p => p === oldName ? newName : p).join(' / ');
        }
        return obj;
    } else if (Array.isArray(obj)) {
        return obj.map(item => deepReplaceNameInObj(item, oldName, newName));
    } else if (obj !== null && typeof obj === 'object') {
        const newObj: any = {};
        for (const key in obj) {
            newObj[key] = deepReplaceNameInObj(obj[key], oldName, newName);
        }
        return newObj;
    }
    return obj;
};

const parseCSVLine = (line: string) => {
    const result = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
        const char = line[i];
        if (char === '"') {
            if (inQuotes && line[i + 1] === '"') {
                current += '"';
                i++;
            } else {
                inQuotes = !inQuotes;
            }
        } else if (char === ',' && !inQuotes) {
            result.push(current);
            current = '';
        } else {
            current += char;
        }
    }
    result.push(current);
    return result;
};

interface GestionarParticipantesProps {
    isReadOnly?: boolean;
}

const GestionarParticipantes: React.FC<GestionarParticipantesProps> = ({ isReadOnly = false }) => {
    const { currentCongregation, refreshCongregations } = useCongregation();
    const [activeManager, setActiveManager] = useState(managerConfig[0]);
    const [participants, setParticipants] = useState<{ id: number; nombre: string; nombre_completo?: string | null; genero?: string | null; direccion?: string | null; fecha_nacimiento?: string | null; fecha_bautismo?: string | null }[]>([]);
    const [newName, setNewName] = useState('');
    const [status, setStatus] = useState('');
    const [statusType, setStatusType] = useState<'info' | 'error' | 'success'>('info');
    const [loading, setLoading] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const [editingId, setEditingId] = useState<number | null>(null);
    const [editingName, setEditingName] = useState('');
    const editInputRef = useRef<HTMLInputElement>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const [editingGenero, setEditingGenero] = useState<string>('');
    const [newGenero, setNewGenero] = useState<string>('Hombre');
    const [selectedParticipants, setSelectedParticipants] = useState<Set<number>>(new Set());
    const [confirmDelete, setConfirmDelete] = useState<{ id: number; name: string } | null>(null);
    const [hideMenuOpenName, setHideMenuOpenName] = useState<string | null>(null);

    const [groups, setGroups] = useState<{ id: number; nombre: string }[]>([]);
    const [isEnrolledVMT, setIsEnrolledVMT] = useState(false);
    const [isNoBautizado, setIsNoBautizado] = useState(false);
    const [selectedGroupId, setSelectedGroupId] = useState<string>('');
    const [isAddModalOpen, setIsAddModalOpen] = useState(false);
    const [formError, setFormError] = useState('');

    useEffect(() => {
        const fetchGroups = async () => {
            if (!currentCongregation) return;
            const { data, error } = await supabase
                .from('grupos')
                .select('id, nombre')
                .eq('congregation_id', currentCongregation.id)
                .order('nombre');
            if (!error && data) {
                setGroups(data);
            }
        };
        fetchGroups();
    }, [currentCongregation]);

    const loadManagerData = useCallback(async () => {
        if (!currentCongregation) return;
        setLoading(true);
        setStatus('Cargando...');
        setStatusType('info');

        let query: any = supabase
            .from(activeManager.tableName)
            .select(activeManager.type === 'publicadores' ? "id, nombre, nombre_completo, genero, direccion, fecha_nacimiento, fecha_bautismo, clasificacion_vmt" : "id, nombre")
            .eq('congregation_id', currentCongregation.id);

        let { data, error } = await query.order("nombre", { ascending: true });

        if (error) {
            if (activeManager.type === 'publicadores' && error.message.includes('clasificacion_vmt')) {
                const fallbackQuery = supabase.from(activeManager.tableName).select("id, nombre, nombre_completo, genero, direccion, fecha_nacimiento, fecha_bautismo").eq('congregation_id', currentCongregation.id);
                const res = await fallbackQuery.order("nombre", { ascending: true });
                data = res.data;
                error = res.error;
            } else if (activeManager.type === 'publicadores' && error.message.includes('nombre_completo')) {
                const fallbackQuery = supabase.from(activeManager.tableName).select("id, nombre, genero, direccion, fecha_nacimiento, fecha_bautismo").eq('congregation_id', currentCongregation.id);
                const res = await fallbackQuery.order("nombre", { ascending: true });
                data = res.data;
                error = res.error;
            }
        }

        if (error) {
            setStatus('Error al cargar.');
            setStatusType('error');
            console.error(error);
        } else {
            setParticipants(data || []);
            setStatus('');
        }
        setLoading(false);
    }, [activeManager, currentCongregation]);

    useEffect(() => {
        loadManagerData();
        setSearchTerm('');
        setSelectedParticipants(new Set());
    }, [loadManagerData]);

    useEffect(() => {
        if (editingId !== null && editInputRef.current) {
            editInputRef.current.focus();
            editInputRef.current.select();
        }
    }, [editingId]);

    const handleAdd = async () => {
        if (!currentCongregation) return;
        if (!newName.trim()) {
            setFormError('Por favor, ingrese un nombre válido.');
            return;
        }
        setFormError('');
        setStatus('Agregando...');
        setStatusType('info');

        const payload: { nombre: string; genero?: string; congregation_id: number; clasificacion_vmt?: string | null } = {
            nombre: newName.trim(),
            congregation_id: currentCongregation.id
        };
        if (activeManager.type === 'publicadores') {
            payload.genero = newGenero;
            if (isNoBautizado) {
                payload.clasificacion_vmt = 'no_bautizado';
            } else if (isEnrolledVMT) {
                payload.clasificacion_vmt = 'estudiante_vmt';
            } else {
                payload.clasificacion_vmt = null;
            }
        }

        const { error } = await supabase.from(activeManager.tableName).insert(payload);
        if (error) {
            setStatus('Error al agregar.');
            setStatusType('error');
        } else {
            if (activeManager.type === 'publicadores' && selectedGroupId) {
                const numGroupId = parseInt(selectedGroupId, 10);
                if (!isNaN(numGroupId)) {
                    const roleName = isNoBautizado ? 'Publicador no bautizado' : 'Publicador';
                    const { error: groupError } = await supabase.from('miembros_grupo').insert([{
                        publicador_nombre: newName.trim(),
                        grupo_id: numGroupId,
                        rol: roleName
                    }]);
                    if (groupError) {
                        console.error('Error al agregar miembro al grupo:', groupError);
                    }
                }
            }
            setNewName('');
            setIsEnrolledVMT(false);
            setIsNoBautizado(false);
            setSelectedGroupId('');
            setIsAddModalOpen(false);
            await loadManagerData();
            setStatus('¡Participante agregado!');
            setStatusType('success');
            setTimeout(() => setStatus(''), 2500);
        }
    };

    const handleStartEdit = (participant: { id: number; nombre: string; genero?: string | null }) => {
        setSelectedParticipants(new Set());
        setEditingId(participant.id);
        setEditingName(participant.nombre);
        if (activeManager.type === 'publicadores') {
            setEditingGenero(participant.genero || '');
        }
    };

    const handleCancelEdit = () => {
        setEditingId(null);
        setEditingName('');
        setEditingGenero('');
    };

    const handleUpdate = async () => {
        if (!editingId || !editingName.trim()) {
            handleCancelEdit();
            return;
        }
        setStatus('Actualizando...');
        setStatusType('info');
        const nextName = editingName.trim();
        const payload: { nombre: string; genero?: string | null } = { nombre: nextName };
        if (activeManager.type === 'publicadores') {
            payload.genero = editingGenero === '' ? null : editingGenero;
        }

        const participantToEdit = participants.find(p => p.id === editingId);
        const oldName = participantToEdit ? participantToEdit.nombre : '';

        const { error } = await supabase.from(activeManager.tableName).update(payload).eq('id', editingId);

        if (error) {
            setStatus('Error al actualizar.');
            setStatusType('error');
            console.error(error);
        } else {
            if (activeManager.type === 'publicadores' && oldName && oldName !== nextName && currentCongregation) {
                setStatus('Actualizando en otras listas...');
                try {
                    for (const config of managerConfig) {
                        if (config.type === 'publicadores') continue;
                        await supabase
                            .from(config.tableName)
                            .update({ nombre: nextName })
                            .eq('nombre', oldName)
                            .eq('congregation_id', currentCongregation.id);
                    }

                    const { data: programs } = await supabase.from('programas').select('week_id, data').eq('congregation_id', currentCongregation.id);
                    if (programs) {
                        for (const prog of programs) {
                            const newData = deepReplaceNameInObj(prog.data, oldName, nextName);
                            if (JSON.stringify(newData) !== JSON.stringify(prog.data)) {
                                await supabase.from('programas').update({ data: newData }).eq('week_id', prog.week_id).eq('congregation_id', currentCongregation.id);
                            }
                        }
                    }

                    const { data: allGroups } = await supabase.from('grupos').select('id').eq('congregation_id', currentCongregation.id);
                    if (allGroups && allGroups.length > 0) {
                        const groupIds = allGroups.map(g => g.id);
                        await supabase.from('miembros_grupo')
                            .update({ publicador_nombre: nextName })
                            .eq('publicador_nombre', oldName)
                            .in('grupo_id', groupIds);
                    }

                    await supabase.from('informes_ministerio')
                        .update({ publicador_nombre: nextName })
                        .eq('publicador_nombre', oldName)
                        .eq('congregation_id', currentCongregation.id);

                    await supabase.from('visitas_pastoral')
                        .update({ publicador_nombre: nextName })
                        .eq('publicador_nombre', oldName);

                    if (currentCongregation.settings?.hidden_participants?.[oldName]) {
                        const { data: latestC } = await supabase.from('congregations')
                            .select('settings')
                            .eq('id', currentCongregation.id)
                            .single();
                        const baseSettings = latestC?.settings || currentCongregation.settings || {};
                        const newHidden = { ...(baseSettings.hidden_participants || {}) };
                        newHidden[nextName] = newHidden[oldName];
                        delete newHidden[oldName];

                        await supabase.from('congregations').update({
                            settings: {
                                ...baseSettings,
                                hidden_participants: newHidden,
                                attendance: baseSettings.attendance || currentCongregation.settings?.attendance || {}
                            }
                        }).eq('id', currentCongregation.id);
                    }
                } catch (err) {
                    console.error("Cascade update error: ", err);
                }
            }

            setStatus('¡Actualización completada!');
            setStatusType('success');
            handleCancelEdit();
            await loadManagerData();
            setTimeout(() => setStatus(''), 3000);
        }
    };

    const handleDelete = (id: number, name: string) => {
        setConfirmDelete({ id, name });
    };

    const confirmAndDelete = async () => {
        if (!confirmDelete) return;
        setStatus('Eliminando...');
        setStatusType('info');
        const { error } = await supabase.from(activeManager.tableName).delete().eq('id', confirmDelete.id);

        if (error) {
            setStatus('Error al eliminar.');
            setStatusType('error');
            console.error(error);
        } else {
            await loadManagerData();
        }
        setConfirmDelete(null);
    };

    const handleHideParticipant = async (name: string, months: number | null) => {
        if (!currentCongregation || isReadOnly) return;

        setStatus('Actualizando...');
        setStatusType('info');
        try {
            const { data } = await supabase.from('congregations')
                .select('settings')
                .eq('id', currentCongregation.id)
                .single();

            const baseSettings = data?.settings || currentCongregation.settings || {};
            const newSettings = {
                ...baseSettings,
                hidden_participants: { ...(baseSettings.hidden_participants || {}) }
            };

            if (!newSettings.attendance && (baseSettings.attendance || currentCongregation.settings?.attendance)) {
                newSettings.attendance = baseSettings.attendance || currentCongregation.settings?.attendance;
            }

            if (months === null) {
                delete newSettings.hidden_participants[name];
            } else {
                const hideUntil = new Date();
                hideUntil.setMonth(hideUntil.getMonth() + months);
                newSettings.hidden_participants[name] = hideUntil.toISOString();
            }

            const { error } = await supabase.from('congregations').update({ settings: newSettings }).eq('id', currentCongregation.id);
            if (error) {
                setStatus('Error al ocultar.');
                setStatusType('error');
                console.error(error);
            } else {
                setStatus('¡Lista actualizada!');
                setStatusType('success');
                await refreshCongregations();
                setHideMenuOpenName(null);
                setTimeout(() => setStatus(''), 2000);
            }
        } catch (err) {
            console.error(err);
            setStatus('Error al ocultar.');
            setStatusType('error');
        }

        window.location.reload();
    };

    const isHidden = (name: string) => {
        if (!currentCongregation?.settings?.hidden_participants) return false;
        const hideUntilStr = currentCongregation.settings.hidden_participants[name];
        if (!hideUntilStr) return false;

        const hideUntil = new Date(hideUntilStr);
        return hideUntil > new Date();
    };

    const getHiddenText = (name: string) => {
        if (!isHidden(name)) return '';
        const hideUntilStr = currentCongregation!.settings!.hidden_participants![name];
        const date = new Date(hideUntilStr);
        return `Oculto hasta ${date.toLocaleDateString()}`;
    };

    const filteredParticipants = participants.filter(p =>
        p.nombre.toLowerCase().includes(searchTerm.toLowerCase())
    );

    const handleToggleSelect = (id: number) => {
        if (isReadOnly) return;
        setSelectedParticipants(prev => {
            const newSet = new Set(prev);
            if (newSet.has(id)) newSet.delete(id);
            else newSet.add(id);
            return newSet;
        });
    };

    const handleToggleSelectAll = () => {
        if (isReadOnly) return;
        if (selectedParticipants.size === filteredParticipants.length) {
            setSelectedParticipants(new Set());
        } else {
            setSelectedParticipants(new Set(filteredParticipants.map(p => p.id)));
        }
    };

    const handleBulkUpdateGender = async (genero: 'Hombre' | 'Mujer') => {
        if (activeManager.type !== 'publicadores' || selectedParticipants.size === 0) return;
        setStatus(`Actualizando ${selectedParticipants.size} participante(s)...`);
        setStatusType('info');
        const idsToUpdate = Array.from(selectedParticipants);
        const { error } = await supabase.from('publicadores').update({ genero }).in('id', idsToUpdate);
        if (error) {
            setStatus('Error al actualizar en grupo.');
            setStatusType('error');
            console.error(error);
        } else {
            setStatus('¡Actualización completada!');
            setStatusType('success');
            setSelectedParticipants(new Set());
            await loadManagerData();
            setTimeout(() => setStatus(''), 3000);
        }
    };

    const handleExport = () => {
        if (!participants.length) {
            setStatus('No hay datos para exportar.');
            setStatusType('error');
            setTimeout(() => setStatus(''), 3000);
            return;
        }

        let csvContent = "";

        if (activeManager.type === 'publicadores') {
            csvContent += "Nombre,Nombre Completo,Genero,Fecha de Nacimiento,Fecha de Bautismo,Direccion,Lote (UCV),Zona\n";
            participants.forEach(p => {
                const nombre = p.nombre.replace(/"/g, '""');
                const nombre_completo = (p.nombre_completo || '').replace(/"/g, '""');
                const genero = p.genero || '';
                const fecha_nacimiento = p.fecha_nacimiento || '';
                const fecha_bautismo = p.fecha_bautismo || '';

                let rawDir = p.direccion || '';
                let ucvVal = '';
                let zonaVal = '';

                const ucvMatch = rawDir.match(/\{\{ucv:(.*?)\}\}/);
                if (ucvMatch) {
                    ucvVal = ucvMatch[1];
                    rawDir = rawDir.replace(ucvMatch[0], '');
                }
                const zonaMatch = rawDir.match(/\{\{zona:(.*?)\}\}/);
                if (zonaMatch) {
                    zonaVal = zonaMatch[1];
                    rawDir = rawDir.replace(zonaMatch[0], '');
                }

                const direccion = rawDir.trim().replace(/"/g, '""');
                const ucv = ucvVal.trim().replace(/"/g, '""');
                const zona = zonaVal.trim().replace(/"/g, '""');

                csvContent += `"${nombre}","${nombre_completo}","${genero}","${fecha_nacimiento}","${fecha_bautismo}","${direccion}","${ucv}","${zona}"\n`;
            });
        } else {
            csvContent += "Nombre\n";
            participants.forEach(p => {
                const nombre = p.nombre.replace(/"/g, '""');
                csvContent += `"${nombre}"\n`;
            });
        }

        const blob = new Blob([new Uint8Array([0xEF, 0xBB, 0xBF]), csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.setAttribute("href", url);
        link.setAttribute("download", `${activeManager.tableName}_${new Date().toISOString().split('T')[0]}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    };

    const handleImportClick = () => {
        if (fileInputRef.current) fileInputRef.current.click();
    };

    const handleImportFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (!file || !currentCongregation) return;

        setStatus('Importando...');
        setStatusType('info');
        setLoading(true);

        const reader = new FileReader();
        reader.onload = async (e) => {
            try {
                const text = e.target?.result as string;
                const lines = text.split(/\r?\n/).filter(line => line.trim() !== '');
                if (lines.length <= 1) {
                    setStatus('El archivo está vacío o no tiene formato válido.');
                    setStatusType('error');
                    setLoading(false);
                    return;
                }

                let nameIdx = 0;
                let fullNameIdx = -1;
                let genderIdx = 1;
                let birthIdx = 2;
                let baptismIdx = 3;
                let addressIdx = 4;
                let ucvIdx = 5;
                let zonaIdx = 6;

                if (lines[0]) {
                    const headers = parseCSVLine(lines[0]).map(h => h.trim().toLowerCase());
                    const nHead = headers.findIndex(h => h.includes('nombre') || h.includes('name'));
                    if (nHead !== -1) nameIdx = nHead;

                    const fnHead = headers.findIndex(h => h === 'nombre completo' || h === 'nombre_completo' || h.includes('completo'));
                    if (fnHead !== -1) fullNameIdx = fnHead;

                    const gHead = headers.findIndex(h => h.includes('genero') || h.includes('género') || h.includes('gender'));
                    if (gHead !== -1) genderIdx = gHead;

                    const birthHead = headers.findIndex(h => h.includes('nacimiento') || h.includes('birth') || h.includes('fecha_nacimiento'));
                    if (birthHead !== -1) birthIdx = birthHead;

                    const baptismHead = headers.findIndex(h => h.includes('bautismo') || h.includes('baptism') || h.includes('fecha_bautismo'));
                    if (baptismHead !== -1) baptismIdx = baptismHead;

                    const addrHead = headers.findIndex(h => h.includes('direccion') || h.includes('dirección') || h.includes('address'));
                    if (addrHead !== -1) addressIdx = addrHead;

                    const ucvHead = headers.findIndex(h => h.includes('lote') || h.includes('ucv') || h.includes('mza') || h.includes('manzana') || h.includes('block'));
                    if (ucvHead !== -1) ucvIdx = ucvHead;

                    const zHead = headers.findIndex(h => h.includes('zona') || h.includes('zone'));
                    if (zHead !== -1) zonaIdx = zHead;
                }

                const dataToInsert = [];
                for (let i = 1; i < lines.length; i++) {
                    const parsed = parseCSVLine(lines[i]);
                    const nombre = parsed[nameIdx]?.trim();
                    if (!nombre) continue;

                    const payload: any = {
                        nombre,
                        congregation_id: currentCongregation.id
                    };

                    if (activeManager.type === 'publicadores') {
                        if (fullNameIdx !== -1 && parsed[fullNameIdx]) {
                            payload.nombre_completo = parsed[fullNameIdx].trim() || null;
                        }

                        const genero = parsed[genderIdx]?.trim();
                        payload.genero = (genero === 'Hombre' || genero === 'Mujer') ? genero : null;
                        payload.fecha_nacimiento = parsed[birthIdx]?.trim() || null;
                        payload.fecha_bautismo = parsed[baptismIdx]?.trim() || null;

                        const addressStr = parsed[addressIdx]?.trim() || '';
                        const ucvVal = parsed[ucvIdx]?.trim() || '';
                        const zonaVal = parsed[zonaIdx]?.trim() || '';

                        let combinedDir = addressStr;
                        if (ucvVal) combinedDir = `{{ucv:${ucvVal}}}` + combinedDir;
                        if (zonaVal) combinedDir = `{{zona:${zonaVal}}}` + combinedDir;

                        payload.direccion = combinedDir || null;
                    }
                    dataToInsert.push(payload);
                }

                if (dataToInsert.length > 0) {
                    const { data: existingRows, error: fetchErr } = await supabase
                        .from(activeManager.tableName)
                        .select('id, nombre')
                        .eq('congregation_id', currentCongregation.id);

                    if (fetchErr) throw fetchErr;

                    const existingMap = new Map();
                    if (existingRows) {
                        existingRows.forEach(r => {
                            existingMap.set(r.nombre.trim().toLowerCase(), r);
                        });
                    }

                    let insertedCount = 0;
                    let updatedCount = 0;

                    for (const payload of dataToInsert) {
                        const normalizedNombre = payload.nombre.trim().toLowerCase();
                        const existing = existingMap.get(normalizedNombre);

                        if (existing) {
                            const { error: updErr } = await supabase
                                .from(activeManager.tableName)
                                .update(payload)
                                .eq('id', existing.id);
                            if (!updErr) updatedCount++;
                        } else {
                            const { error: insErr } = await supabase
                                .from(activeManager.tableName)
                                .insert([payload]);
                            if (!insErr) insertedCount++;
                        }
                    }

                    setStatus(`¡Importación completada! Registrados: ${insertedCount}, Actualizados: ${updatedCount}.`);
                    setStatusType('success');
                    await loadManagerData();
                    setTimeout(() => setStatus(''), 4000);
                } else {
                    setStatus('No se encontraron datos válidos para importar.');
                    setStatusType('error');
                }
            } catch (err: any) {
                console.error(err);
                setStatus(`Error al procesar el archivo: ${err.message}`);
                setStatusType('error');
            } finally {
                setLoading(false);
                if (fileInputRef.current) fileInputRef.current.value = '';
            }
        };
        reader.readAsText(file);
    };

    return (
        <div id="managers-container" className="w-full max-w-7xl mx-auto px-2 sm:px-6 py-4 sm:py-6 space-y-4">
            {/* Tabs Menu */}
            <div className="sub-nav-menu">
                {managerConfig.map(m => (
                    <button
                        key={m.type}
                        type="button"
                        className={`sub-nav-button ${activeManager.type === m.type ? 'active' : ''}`}
                        onClick={() => setActiveManager(m)}
                    >
                        {m.title}
                    </button>
                ))}
            </div>

            <div className="ds-card p-4 sm:p-6 space-y-4">
                {/* Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
                    <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800/70 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                            <Users className="w-4 h-4" />
                        </div>
                        <div>
                            <h2 className="text-lg font-extrabold text-slate-900 dark:text-white m-0 flex items-center gap-2">
                                <span>Gestionar {activeManager.title}</span>
                                <span className="text-xs font-semibold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 tabular-nums">
                                    {participants.length}
                                </span>
                                {isReadOnly && (
                                    <span className="text-[11px] font-bold bg-rose-600 text-white px-2 py-0.5 rounded">Solo Lectura</span>
                                )}
                            </h2>
                            <p className="text-xs text-slate-500 dark:text-slate-400 m-0 mt-0.5">
                                Agrega, edita, oculta temporalmente o importa participantes en formato CSV.
                            </p>
                        </div>
                    </div>

                    {!isReadOnly && (
                        <div className="flex items-center gap-2 flex-wrap">
                            <input
                                type="file"
                                accept=".csv"
                                className="hidden"
                                ref={fileInputRef}
                                onChange={handleImportFile}
                            />
                            <button
                                type="button"
                                onClick={handleImportClick}
                                className="ds-btn-secondary py-2 px-3 text-xs text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/70 hover:bg-emerald-50 dark:hover:bg-emerald-950/40"
                            >
                                <Upload className="w-3.5 h-3.5" />
                                <span>Importar CSV</span>
                            </button>
                            <button
                                type="button"
                                onClick={handleExport}
                                className="ds-btn-secondary py-2 px-3 text-xs text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800/70 hover:bg-blue-50 dark:hover:bg-blue-950/40"
                            >
                                <Download className="w-3.5 h-3.5" />
                                <span>Exportar CSV</span>
                            </button>
                        </div>
                    )}
                </div>

                {/* Status Alert */}
                {status && (
                    <div className={`px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm font-semibold flex items-center gap-2 ${
                        statusType === 'error'
                            ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800/60 text-rose-700 dark:text-rose-300'
                            : statusType === 'success'
                                ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800/60 text-emerald-700 dark:text-emerald-300'
                                : 'bg-blue-50 dark:bg-blue-950/40 border-blue-200 dark:border-blue-800/60 text-blue-700 dark:text-blue-300'
                    }`}>
                        <Info className="w-4 h-4 shrink-0" />
                        <span>{status}</span>
                    </div>
                )}

                {/* Search + Register */}
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                    <div className="relative flex-1">
                        {!searchTerm && (
                            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        )}
                        <input
                            type="text"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            placeholder={`Buscar en ${activeManager.title}...`}
                            className={`ds-input pr-9 ${searchTerm ? 'pl-3.5' : 'pl-10'}`}
                        />
                        {searchTerm && (
                            <button
                                type="button"
                                onClick={() => setSearchTerm('')}
                                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 cursor-pointer"
                            >
                                <X className="w-3.5 h-3.5" />
                            </button>
                        )}
                    </div>

                    {!isReadOnly && (
                        <button
                            type="button"
                            onClick={() => {
                                setNewName('');
                                setNewGenero('Hombre');
                                setIsEnrolledVMT(false);
                                setIsNoBautizado(false);
                                setSelectedGroupId('');
                                setFormError('');
                                setIsAddModalOpen(true);
                            }}
                            className="ds-btn-primary bg-indigo-600 hover:bg-indigo-700 sm:shrink-0"
                        >
                            <UserPlus className="w-4 h-4" />
                            <span>Registrar {activeManager.placeholder.charAt(0).toUpperCase() + activeManager.placeholder.slice(1)}</span>
                        </button>
                    )}
                </div>

                {/* Bulk Gender Update */}
                {activeManager.type === 'publicadores' && selectedParticipants.size > 0 && !isReadOnly && (
                    <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800/60">
                        <span className="text-xs font-bold text-blue-800 dark:text-blue-300 tabular-nums">
                            {selectedParticipants.size} seleccionado(s)
                        </span>
                        <div className="flex items-center gap-2 flex-wrap">
                            <button
                                type="button"
                                onClick={() => handleBulkUpdateGender('Hombre')}
                                className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer"
                            >
                                Asignar Hombre
                            </button>
                            <button
                                type="button"
                                onClick={() => handleBulkUpdateGender('Mujer')}
                                className="px-3 py-1.5 rounded-lg bg-pink-600 hover:bg-pink-700 text-white text-xs font-bold cursor-pointer"
                            >
                                Asignar Mujer
                            </button>
                            <button
                                type="button"
                                onClick={() => setSelectedParticipants(new Set())}
                                className="ds-btn-secondary py-1.5 px-3 text-xs"
                            >
                                Cancelar
                            </button>
                        </div>
                    </div>
                )}

                {activeManager.type === 'publicadores' && !loading && participants.length > 0 && !isReadOnly && (
                    <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-400 cursor-pointer px-1">
                        <input
                            type="checkbox"
                            className="w-4 h-4 accent-blue-600 rounded"
                            checked={filteredParticipants.length > 0 && selectedParticipants.size === filteredParticipants.length}
                            onChange={handleToggleSelectAll}
                        />
                        <span>Seleccionar Todos</span>
                    </label>
                )}

                {/* Cards Grid */}
                {loading ? (
                    <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">Cargando participantes...</div>
                ) : filteredParticipants.length === 0 ? (
                    <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400 border-2 border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
                        {searchTerm ? 'No se encontraron resultados.' : `No hay ${activeManager.singular.toLowerCase()}s registrados.`}
                    </div>
                ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                        {filteredParticipants.map(p => {
                            const isEditing = editingId === p.id;
                            const isSelected = selectedParticipants.has(p.id);
                            const hiddenStatus = isHidden(p.nombre);

                            return (
                                <div
                                    key={p.id}
                                    className={`relative flex items-center gap-3 p-3 rounded-xl border transition-all ${
                                        isSelected
                                            ? 'bg-blue-50/70 dark:bg-blue-950/40 border-blue-500 ring-1 ring-blue-500'
                                            : 'bg-slate-50/60 dark:bg-slate-800/40 border-slate-200 dark:border-slate-700/80 hover:border-blue-400 dark:hover:border-blue-600'
                                    }`}
                                >
                                    {isEditing && !isReadOnly ? (
                                        <div className="w-full space-y-2">
                                            <input
                                                ref={editInputRef}
                                                type="text"
                                                value={editingName}
                                                onChange={e => setEditingName(e.target.value)}
                                                onKeyDown={e => {
                                                    if (e.key === 'Enter') handleUpdate();
                                                    if (e.key === 'Escape') handleCancelEdit();
                                                }}
                                                className="ds-input py-1.5 text-sm"
                                                placeholder="Nombre"
                                            />
                                            {activeManager.type === 'publicadores' && (
                                                <select
                                                    value={editingGenero}
                                                    onChange={e => setEditingGenero(e.target.value)}
                                                    className="ds-select py-1.5 text-xs"
                                                >
                                                    <option value="">Sin asignar</option>
                                                    <option value="Hombre">Hombre</option>
                                                    <option value="Mujer">Mujer</option>
                                                </select>
                                            )}
                                            <div className="flex justify-end gap-2">
                                                <button
                                                    type="button"
                                                    onClick={handleCancelEdit}
                                                    className="ds-btn-secondary py-1 px-2.5 text-xs"
                                                >
                                                    Cancelar
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={handleUpdate}
                                                    className="ds-btn-primary py-1 px-3 text-xs"
                                                >
                                                    Guardar
                                                </button>
                                            </div>
                                        </div>
                                    ) : (
                                        <>
                                            {activeManager.type === 'publicadores' && !isReadOnly && (
                                                <input
                                                    type="checkbox"
                                                    className="w-4 h-4 accent-blue-600 rounded shrink-0"
                                                    checked={isSelected}
                                                    onChange={() => handleToggleSelect(p.id)}
                                                />
                                            )}
                                            <div
                                                className="w-9 h-9 rounded-xl text-white flex items-center justify-center font-bold text-sm shrink-0 shadow-sm"
                                                style={{ backgroundColor: getAvatarColor(p.nombre) }}
                                            >
                                                {p.nombre.charAt(0).toUpperCase()}
                                            </div>
                                            <div className="flex-1 min-w-0">
                                                <div className="text-sm font-bold text-slate-900 dark:text-white truncate" title={p.nombre}>
                                                    {p.nombre}
                                                </div>
                                                {activeManager.type === 'publicadores' && p.genero && (
                                                    <div className={`text-[11px] font-semibold ${
                                                        p.genero === 'Hombre' ? 'text-blue-600 dark:text-blue-400' : 'text-pink-600 dark:text-pink-400'
                                                    }`}>
                                                        {p.genero}
                                                    </div>
                                                )}
                                                {hiddenStatus && (
                                                    <div className="flex items-center gap-1 text-[11px] font-bold text-rose-600 dark:text-rose-400 mt-0.5">
                                                        <EyeOff className="w-3 h-3" />
                                                        <span>{getHiddenText(p.nombre)}</span>
                                                    </div>
                                                )}
                                            </div>

                                            {!isReadOnly && (
                                                <div className="flex items-center gap-1 shrink-0">
                                                    <div className="relative">
                                                        <button
                                                            type="button"
                                                            onClick={() => setHideMenuOpenName(hideMenuOpenName === p.nombre ? null : p.nombre)}
                                                            title="Ocultar de Listas"
                                                            className="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 flex items-center justify-center cursor-pointer transition-colors"
                                                        >
                                                            {hiddenStatus ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                                                        </button>
                                                        {hideMenuOpenName === p.nombre && (
                                                            <div
                                                                className="absolute right-0 bottom-full mb-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl shadow-lg p-1.5 z-20 min-w-[155px] flex flex-col"
                                                                onMouseLeave={() => setHideMenuOpenName(null)}
                                                            >
                                                                <button
                                                                    type="button"
                                                                    onClick={() => handleHideParticipant(p.nombre, 6)}
                                                                    className="text-left px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
                                                                >
                                                                    Ocultar 6 meses
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => handleHideParticipant(p.nombre, 12)}
                                                                    className="text-left px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
                                                                >
                                                                    Ocultar 12 meses
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => handleHideParticipant(p.nombre, null)}
                                                                    className="text-left px-3 py-1.5 rounded-lg text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
                                                                >
                                                                    Mostrar nuevamente
                                                                </button>
                                                            </div>
                                                        )}
                                                    </div>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleStartEdit(p)}
                                                        title="Editar"
                                                        className="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 flex items-center justify-center cursor-pointer transition-colors"
                                                    >
                                                        <Pencil className="w-3.5 h-3.5" />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleDelete(p.id, p.nombre)}
                                                        title="Eliminar"
                                                        className="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:border-rose-300 dark:hover:border-rose-800 flex items-center justify-center cursor-pointer transition-colors"
                                                    >
                                                        <Trash2 className="w-3.5 h-3.5" />
                                                    </button>
                                                </div>
                                            )}
                                        </>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>

            {/* Modal Registrar Participante */}
            {isAddModalOpen && (
                <div
                    className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 z-[10008]"
                    onClick={() => setIsAddModalOpen(false)}
                >
                    <div
                        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden"
                        onClick={e => e.stopPropagation()}
                    >
                        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900">
                            <div className="flex items-center gap-2.5">
                                <div className="w-8 h-8 rounded-xl bg-indigo-100 dark:bg-indigo-950/80 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                                    <UserPlus className="w-4 h-4" />
                                </div>
                                <div>
                                    <h3 className="text-base font-bold text-slate-900 dark:text-white m-0">
                                        Registrar {activeManager.placeholder.charAt(0).toUpperCase() + activeManager.placeholder.slice(1)}
                                    </h3>
                                    <p className="text-xs text-slate-500 dark:text-slate-400 m-0">
                                        Sección: {activeManager.title}
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setIsAddModalOpen(false)}
                                className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        <div className="p-5 space-y-4">
                            {formError && (
                                <div className="px-3 py-2 rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/60 text-xs font-semibold text-rose-700 dark:text-rose-300 flex items-center gap-2">
                                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                                    <span>{formError}</span>
                                </div>
                            )}

                            <div className="flex justify-end">
                                <button
                                    type="button"
                                    onClick={() => setNewName('Sin participantes')}
                                    className="text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200/80 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 px-2.5 py-1 rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer"
                                >
                                    <Sparkles className="w-3.5 h-3.5 text-indigo-500" />
                                    <span>Usar "Sin participantes"</span>
                                </button>
                            </div>

                            <div>
                                <label className="ds-label">Nombre Completo</label>
                                <div className="relative">
                                    <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                                    <input
                                        type="text"
                                        autoFocus
                                        value={newName}
                                        onChange={(e) => { setNewName(e.target.value); setFormError(''); }}
                                        onKeyDown={(e) => {
                                            if (e.key === 'Enter') handleAdd();
                                        }}
                                        placeholder={`Nombre del nuevo(a) ${activeManager.placeholder}`}
                                        className="ds-input pl-10"
                                    />
                                </div>
                            </div>

                            {activeManager.type === 'publicadores' && (
                                <>
                                    <div>
                                        <label className="ds-label">Género</label>
                                        <div className="grid grid-cols-2 gap-2.5">
                                            <button
                                                type="button"
                                                onClick={() => setNewGenero('Hombre')}
                                                className={`py-2.5 px-3 rounded-xl font-bold text-xs sm:text-sm flex items-center justify-center gap-2 border transition cursor-pointer ${
                                                    newGenero === 'Hombre'
                                                        ? 'bg-blue-50 dark:bg-blue-950/50 border-blue-600 text-blue-700 dark:text-blue-300'
                                                        : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
                                                }`}
                                            >
                                                <span>Hombre</span>
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setNewGenero('Mujer')}
                                                className={`py-2.5 px-3 rounded-xl font-bold text-xs sm:text-sm flex items-center justify-center gap-2 border transition cursor-pointer ${
                                                    newGenero === 'Mujer'
                                                        ? 'bg-pink-50 dark:bg-pink-950/50 border-pink-500 text-pink-700 dark:text-pink-300'
                                                        : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
                                                }`}
                                            >
                                                <span>Mujer</span>
                                            </button>
                                        </div>
                                    </div>

                                    <div>
                                        <label className="ds-label">Condición / Control Interno</label>
                                        <div className="grid grid-cols-2 gap-2.5">
                                            <button
                                                type="button"
                                                onClick={() => setIsNoBautizado(false)}
                                                className={`py-2.5 px-3 rounded-xl font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 border transition cursor-pointer ${
                                                    !isNoBautizado
                                                        ? 'bg-blue-50 dark:bg-blue-950/50 border-blue-600 text-blue-700 dark:text-blue-300'
                                                        : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
                                                }`}
                                            >
                                                <Award className="w-3.5 h-3.5" />
                                                <span>Bautizado</span>
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setIsNoBautizado(true)}
                                                className={`py-2.5 px-3 rounded-xl font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 border transition cursor-pointer ${
                                                    isNoBautizado
                                                        ? 'bg-teal-50 dark:bg-teal-950/50 border-teal-600 text-teal-700 dark:text-teal-300'
                                                        : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
                                                }`}
                                            >
                                                <Clock className="w-3.5 h-3.5" />
                                                <span>No Bautizado</span>
                                            </button>
                                        </div>
                                    </div>

                                    <div>
                                        <label className="ds-label">¿Aprobado(a) para Escuela VMT?</label>
                                        <div className="grid grid-cols-2 gap-2.5">
                                            <button
                                                type="button"
                                                onClick={() => setIsEnrolledVMT(true)}
                                                className={`py-2.5 px-3 rounded-xl font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 border transition cursor-pointer ${
                                                    isEnrolledVMT
                                                        ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-600 text-emerald-700 dark:text-emerald-300'
                                                        : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
                                                }`}
                                            >
                                                <CheckCircle2 className="w-3.5 h-3.5" />
                                                <span>Sí (Aprobado)</span>
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setIsEnrolledVMT(false)}
                                                className={`py-2.5 px-3 rounded-xl font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 border transition cursor-pointer ${
                                                    !isEnrolledVMT
                                                        ? 'bg-slate-100 dark:bg-slate-800 border-slate-500 text-slate-800 dark:text-slate-200'
                                                        : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
                                                }`}
                                            >
                                                <XCircle className="w-3.5 h-3.5" />
                                                <span>No aprobado</span>
                                            </button>
                                        </div>
                                    </div>

                                    <div>
                                        <label className="ds-label">Asignar a Grupo de Predicación</label>
                                        <select
                                            value={selectedGroupId}
                                            onChange={e => setSelectedGroupId(e.target.value)}
                                            className="ds-select"
                                        >
                                            <option value="">-- Sin grupo (Sin asignar) --</option>
                                            {groups.map(g => (
                                                <option key={g.id} value={g.id.toString()}>{g.nombre}</option>
                                            ))}
                                        </select>
                                    </div>
                                </>
                            )}
                        </div>

                        <div className="px-5 py-3.5 bg-slate-50/80 dark:bg-slate-800/40 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2.5">
                            <button
                                type="button"
                                onClick={() => setIsAddModalOpen(false)}
                                className="ds-btn-secondary py-2 px-4 text-xs sm:text-sm"
                            >
                                Cancelar
                            </button>
                            <button
                                type="button"
                                onClick={handleAdd}
                                className="ds-btn-primary bg-indigo-600 hover:bg-indigo-700 text-xs sm:text-sm"
                            >
                                <Plus className="w-4 h-4" />
                                <span>Registrar {activeManager.placeholder.charAt(0).toUpperCase() + activeManager.placeholder.slice(1)}</span>
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Confirm Delete Modal */}
            {confirmDelete && (
                <div
                    className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4 z-[10009]"
                    onClick={() => setConfirmDelete(null)}
                >
                    <div
                        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl w-full max-w-sm p-5 space-y-4 text-center"
                        onClick={e => e.stopPropagation()}
                    >
                        <div className="w-11 h-11 rounded-2xl bg-rose-100 dark:bg-rose-950/70 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto">
                            <Trash2 className="w-5 h-5" />
                        </div>
                        <div className="space-y-1">
                            <h4 className="text-base font-bold text-slate-900 dark:text-white m-0">Confirmar Eliminación</h4>
                            <p className="text-sm text-slate-600 dark:text-slate-300 m-0">
                                ¿Seguro que desea eliminar a <strong className="text-slate-900 dark:text-white">{confirmDelete.name}</strong>?
                            </p>
                        </div>
                        <div className="flex gap-2.5 justify-center pt-1">
                            <button
                                type="button"
                                onClick={() => setConfirmDelete(null)}
                                className="ds-btn-secondary flex-1 py-2 text-xs sm:text-sm"
                            >
                                Cancelar
                            </button>
                            <button
                                type="button"
                                onClick={confirmAndDelete}
                                className="flex-1 py-2 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs sm:text-sm cursor-pointer transition-colors"
                            >
                                Eliminar
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default GestionarParticipantes;
