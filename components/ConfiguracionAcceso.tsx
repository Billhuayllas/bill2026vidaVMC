import React, { useState, useEffect, useRef } from 'react';
import { supabase } from '../lib/supabase';
import { useCongregation } from '../lib/CongregationContext';
import {
    AttendanceAlarmConfig,
    DEFAULT_ALARM_CONFIG,
    DAYS_OF_WEEK,
    playAttendanceAlarmSound,
    requestAppNotificationPermission
} from '../lib/attendanceAlarmService';
import {
    ShieldCheck,
    DoorOpen,
    Bell,
    Volume2,
    Smartphone,
    Save,
    Tag,
    Plus,
    Pencil,
    Trash2,
    KeyRound,
    Eye,
    EyeOff,
    Link2,
    LogIn,
    Lock,
    Check,
    X,
    Loader2,
    AlertCircle,
    CalendarClock,
    Users,
    CheckCircle2
} from 'lucide-react';

export const ALL_TABS = [
    "Inicio",
    "Recordatorios",
    "Programa",
    "Gestionar Participantes",
    "Grupo de Congregación",
    "↳ Mi Grupo",
    "↳ Resumen General",
    "↳ Lista de Publicadores",
    "Rol de Grupos",
    "Filtros Avanzados",
    "Respuestas de Asignaciones",
    "Informes",
    "Asistencia",
    "Planificador",
    "Asignar Anc. y Min.",
    "Copias de Seguridad",
    "Configuración"
];

type TabPermission = {
    name: string;
    access: 'view' | 'edit';
};

type AccessConfig = {
    id: string;
    label: string;
    responsible_name: string;
    visible_tabs: TabPermission[];
    access_token: string;
    restricted_group_id?: number | null;
    created_at: string;
    congregation_id?: number;
};

interface ConfiguracionAccesoProps {
    onSimulate?: (config: any) => void;
    isSuperAdmin?: boolean;
    isReadOnly?: boolean;
}

const ConfiguracionAcceso: React.FC<ConfiguracionAccesoProps> = ({ onSimulate, isSuperAdmin = false, isReadOnly = false }) => {
    const { currentCongregation, refreshCongregations } = useCongregation();
    const [configs, setConfigs] = useState<AccessConfig[]>([]);
    const [groups, setGroups] = useState<{ id: number; nombre: string }[]>([]);
    const [loading, setLoading] = useState(true);
    const [statusMessage, setStatusMessage] = useState<{ text: string; type: 'success' | 'error' | 'info' } | null>(null);

    // Confirm modal for deleting access or concept
    const [confirmModal, setConfirmModal] = useState<{
        title: string;
        message: string;
        onConfirm: () => Promise<void> | void;
    } | null>(null);

    // Salas
    const [enabledRooms, setEnabledRooms] = useState({ main: true, aux2: true, aux3: true });
    const [loadingSettings, setLoadingSettings] = useState(false);
    const [roomsMonth, setRoomsMonth] = useState('');

    // Alarmas
    const [attendanceAlarms, setAttendanceAlarms] = useState<AttendanceAlarmConfig>(DEFAULT_ALARM_CONFIG);
    const [loadingAlarmSettings, setLoadingAlarmSettings] = useState(false);

    // Formulario Accesos
    const [label, setLabel] = useState('');
    const [responsible, setResponsible] = useState('');
    const [password, setPassword] = useState('');
    const [showPasswordInput, setShowPasswordInput] = useState(false);
    const [restrictedGroupId, setRestrictedGroupId] = useState<string>('');
    const [selectedTabs, setSelectedTabs] = useState<TabPermission[]>([
        { name: "Inicio", access: "view" },
        { name: "Programa", access: "view" }
    ]);
    const [editingId, setEditingId] = useState<string | null>(null);

    // Auto-save
    const [autoSaveStatus, setAutoSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
    const isFirstRun = useRef(true);

    // Modal verificación
    const [verifyConfig, setVerifyConfig] = useState<AccessConfig | null>(null);
    const [verifyInput, setVerifyInput] = useState('');
    const [showVerifyPassword, setShowVerifyPassword] = useState(false);
    const [verifyError, setVerifyError] = useState('');

    // Conceptos
    const [conceptInput, setConceptInput] = useState('');
    const [editingConceptIndex, setEditingConceptIndex] = useState<number | null>(null);
    const [editingConceptValue, setEditingConceptValue] = useState('');
    const [savingConcepts, setSavingConcepts] = useState(false);

    const showNotice = (text: string, type: 'success' | 'error' | 'info' = 'info', duration = 3500) => {
        setStatusMessage({ text, type });
        setTimeout(() => setStatusMessage(null), duration);
    };

    const handleAddConcept = async () => {
        if (!currentCongregation || isReadOnly || !conceptInput.trim()) return;
        const newConcept = conceptInput.trim();
        const settings = currentCongregation.settings || {};
        const currentConcepts = settings.custom_concepts || ['Inactivo', 'No bautizado', 'Otras ovejas', 'Ungido', 'Apoyo'];
        if (currentConcepts.includes(newConcept)) {
            showNotice('El concepto ya existe.', 'error', 3000);
            return;
        }
        setSavingConcepts(true);
        const nextConcepts = [...currentConcepts, newConcept];
        const { error } = await supabase.from('congregations')
            .update({ settings: { ...currentCongregation.settings, custom_concepts: nextConcepts } })
            .eq('id', currentCongregation.id);
        if (!error) {
            showNotice('Concepto agregado correctamente', 'success');
            setConceptInput('');
            await refreshCongregations();
        } else {
            showNotice(`Error: ${error.message}`, 'error');
        }
        setSavingConcepts(false);
    };

    const handleEditConcept = async (index: number) => {
        if (!currentCongregation || isReadOnly || !editingConceptValue.trim()) return;
        const newVal = editingConceptValue.trim();
        const settings = currentCongregation.settings || {};
        const currentConcepts = [...(settings.custom_concepts || ['Inactivo', 'No bautizado', 'Otras ovejas', 'Ungido', 'Apoyo'])];
        const oldVal = currentConcepts[index];
        if (oldVal === newVal) {
            setEditingConceptIndex(null);
            return;
        }
        if (currentConcepts.includes(newVal) && currentConcepts.indexOf(newVal) !== index) {
            showNotice('El concepto ya existe en la lista.', 'error', 3000);
            return;
        }
        setSavingConcepts(true);
        currentConcepts[index] = newVal;

        let renameResult = '';
        try {
            const { data: pubs, error: fetchErr } = await supabase.from('publicadores')
                .select('id, nombre, rol')
                .eq('congregation_id', currentCongregation.id);
            if (!fetchErr && pubs) {
                let count = 0;
                for (const pub of pubs) {
                    if (pub.rol && pub.rol.includes(oldVal)) {
                        const updatedParts = pub.rol.split(',').map((p: string) => {
                            const trimmed = p.trim();
                            return trimmed === oldVal ? newVal : trimmed;
                        });
                        const newRol = updatedParts.filter(Boolean).join(', ');
                        await supabase.from('publicadores').update({ rol: newRol }).eq('id', pub.id);
                        await supabase.from('miembros_grupo').update({ rol: newRol }).eq('publicador_nombre', pub.nombre);
                        count++;
                    }
                }
                if (count > 0) {
                    renameResult = ` (actualizado en ${count} miembros)`;
                }
            }
        } catch (e) {
            console.error("Error migrating roles", e);
        }

        const { error } = await supabase.from('congregations')
            .update({ settings: { ...currentCongregation.settings, custom_concepts: currentConcepts } })
            .eq('id', currentCongregation.id);
        if (!error) {
            showNotice(`Concepto renombrado correctamente${renameResult}`, 'success');
            setEditingConceptIndex(null);
            await refreshCongregations();
        } else {
            showNotice(`Error: ${error.message}`, 'error');
        }
        setSavingConcepts(false);
    };

    const handleDeleteConcept = (index: number) => {
        if (!currentCongregation || isReadOnly) return;
        const settings = currentCongregation.settings || {};
        const currentConcepts = settings.custom_concepts || ['Inactivo', 'No bautizado', 'Otras ovejas', 'Ungido', 'Apoyo'];
        const conceptToDelete = currentConcepts[index];

        setConfirmModal({
            title: 'Eliminar concepto',
            message: `¿Seguro que deseas eliminar el concepto "${conceptToDelete}"? Se quitará de sugerencias y miembros.`,
            onConfirm: async () => {
                setSavingConcepts(true);
                const nextConcepts = currentConcepts.filter((_: string, i: number) => i !== index);
                let cleanResult = '';
                try {
                    const { data: pubs, error: fetchErr } = await supabase.from('publicadores')
                        .select('id, nombre, rol')
                        .eq('congregation_id', currentCongregation.id);
                    if (!fetchErr && pubs) {
                        let count = 0;
                        for (const pub of pubs) {
                            if (pub.rol && pub.rol.includes(conceptToDelete)) {
                                const parts = pub.rol.split(',').map((p: string) => p.trim());
                                const filtered = parts.filter((p: string) => p !== conceptToDelete);
                                let nextRol = filtered.join(', ');
                                if (!nextRol) nextRol = 'Publicador';
                                await supabase.from('publicadores').update({ rol: nextRol }).eq('id', pub.id);
                                await supabase.from('miembros_grupo').update({ rol: nextRol }).eq('publicador_nombre', pub.nombre);
                                count++;
                            }
                        }
                        if (count > 0) cleanResult = ` (removido de ${count} miembros)`;
                    }
                } catch (e) {
                    console.error("Error cleaning roles", e);
                }

                const { error } = await supabase.from('congregations')
                    .update({ settings: { ...currentCongregation.settings, custom_concepts: nextConcepts } })
                    .eq('id', currentCongregation.id);
                if (!error) {
                    showNotice(`Concepto eliminado correctamente${cleanResult}`, 'success');
                    await refreshCongregations();
                } else {
                    showNotice(`Error: ${error.message}`, 'error');
                }
                setSavingConcepts(false);
                setConfirmModal(null);
            }
        });
    };

    useEffect(() => {
        if (currentCongregation) {
            fetchConfigs();
            fetchGroups();
            if (roomsMonth) {
                const perMonth = currentCongregation.settings?.enabled_rooms_per_month?.[roomsMonth];
                setEnabledRooms(perMonth || currentCongregation.settings?.enabled_rooms || { main: true, aux2: true, aux3: true });
            } else if (currentCongregation.settings?.enabled_rooms) {
                setEnabledRooms(currentCongregation.settings.enabled_rooms);
            }

            if (currentCongregation.settings?.attendance_alarms) {
                setAttendanceAlarms({
                    ...DEFAULT_ALARM_CONFIG,
                    ...currentCongregation.settings.attendance_alarms
                });
            }
        }
    }, [currentCongregation, roomsMonth]);

    useEffect(() => {
        if (!editingId || isReadOnly || isFirstRun.current) return;

        const timeoutId = setTimeout(async () => {
            setAutoSaveStatus('saving');

            const payload: any = {
                label: label.trim(),
                responsible_name: responsible.trim(),
                visible_tabs: selectedTabs,
                restricted_group_id: restrictedGroupId ? parseInt(restrictedGroupId) : null,
                congregation_id: currentCongregation?.id
            };

            if (password.trim()) {
                const duplicate = configs.find(c => c.access_token === password.trim() && c.id !== editingId);
                if (duplicate) {
                    setAutoSaveStatus('error');
                    showNotice('Error al guardar: Contraseña duplicada', 'error');
                    return;
                }
                payload.access_token = password.trim();
            }

            const { error } = await supabase
                .from('access_configs')
                .update(payload)
                .eq('id', editingId);

            if (error) {
                console.error("Auto-save error", error);
                setAutoSaveStatus('error');
            } else {
                setAutoSaveStatus('saved');
                fetchConfigs(true);
                setTimeout(() => setAutoSaveStatus('idle'), 2000);
            }
        }, 800);

        return () => clearTimeout(timeoutId);
    }, [label, responsible, password, restrictedGroupId, selectedTabs, editingId, isReadOnly]);

    useEffect(() => {
        isFirstRun.current = true;
        if (editingId) {
            setTimeout(() => { isFirstRun.current = false; }, 500);
        }
    }, [editingId]);

    const fetchGroups = async () => {
        if (!currentCongregation) return;
        const { data } = await supabase.from('grupos')
            .select('id, nombre')
            .eq('congregation_id', currentCongregation.id)
            .order('nombre');
        if (data) setGroups(data);
    };

    const fetchConfigs = async (silent = false) => {
        if (!currentCongregation) return;
        if (!silent) setLoading(true);
        const { data, error } = await supabase.from('access_configs')
            .select('*')
            .eq('congregation_id', currentCongregation.id)
            .order('created_at', { ascending: false });

        if (!error) {
            const normalizedData = (data || []).map(config => ({
                ...config,
                visible_tabs: Array.isArray(config.visible_tabs)
                    ? config.visible_tabs.map((t: any) => typeof t === 'string' ? { name: t, access: 'view' } : t)
                    : []
            }));
            setConfigs(normalizedData);
        }
        if (!silent) setLoading(false);
    };

    const handleCreateAccess = async () => {
        if (!currentCongregation || isReadOnly) return;

        if (!label.trim() || !responsible.trim() || selectedTabs.length === 0) {
            showNotice('Faltan campos obligatorios (Perfil, Responsable y al menos una pestaña).', 'error');
            return;
        }

        let finalPassword = password.trim();
        if (!finalPassword) {
            finalPassword = 'tk_' + Math.random().toString(36).substring(2, 12) + Date.now().toString(36);
        }

        const duplicate = configs.find(c => c.access_token === finalPassword);
        if (duplicate) {
            showNotice('Esta contraseña ya está en uso.', 'error');
            return;
        }

        const payload = {
            label: label.trim(),
            responsible_name: responsible.trim(),
            access_token: finalPassword,
            visible_tabs: selectedTabs,
            restricted_group_id: restrictedGroupId ? parseInt(restrictedGroupId) : null,
            congregation_id: currentCongregation.id
        };

        const { error } = await supabase.from('access_configs').insert([payload]);

        if (error) {
            showNotice(`Error: ${error.message}`, 'error');
        } else {
            showNotice('Acceso creado correctamente', 'success');
            resetForm();
            fetchConfigs();
        }
    };

    const toggleTab = (tabName: string) => {
        if (isReadOnly) return;
        setSelectedTabs(prev => {
            const index = prev.findIndex(t => t.name === tabName);
            let nextAccess: 'view' | 'edit' | 'none' = 'view';

            if (index === -1) nextAccess = 'view';
            else if (prev[index].access === 'view') nextAccess = 'edit';
            else nextAccess = 'none';

            let newTabs = [...prev];
            if (nextAccess === 'none') {
                newTabs = newTabs.filter(t => t.name !== tabName);
            } else if (index === -1) {
                newTabs.push({ name: tabName, access: nextAccess });
            } else {
                newTabs[index] = { ...newTabs[index], access: nextAccess };
            }

            if (tabName === 'Grupo de Congregación') {
                const subTabs = ["↳ Mi Grupo", "↳ Resumen General", "↳ Lista de Publicadores", "Rol de Grupos"];
                subTabs.forEach(sub => {
                    const subIndex = newTabs.findIndex(t => t.name === sub);
                    if (nextAccess === 'none') {
                        newTabs = newTabs.filter(t => t.name !== sub);
                    } else if (subIndex === -1) {
                        newTabs.push({ name: sub, access: nextAccess });
                    } else {
                        newTabs[subIndex] = { ...newTabs[subIndex], access: nextAccess };
                    }
                });
            }

            return newTabs;
        });
    };

    const resetForm = () => {
        setLabel('');
        setResponsible('');
        setPassword('');
        setShowPasswordInput(false);
        setRestrictedGroupId('');
        setSelectedTabs([{ name: "Inicio", access: "view" }, { name: "Programa", access: "view" }]);
        setEditingId(null);
        setAutoSaveStatus('idle');
    };

    const handleEditClick = (config: AccessConfig) => {
        setEditingId(config.id);
        setLabel(config.label);
        setResponsible(config.responsible_name);
        setPassword(config.access_token.startsWith('tk_') ? '' : config.access_token);
        setShowPasswordInput(false);
        setSelectedTabs(config.visible_tabs);
        setRestrictedGroupId(config.restricted_group_id ? String(config.restricted_group_id) : '');
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const handleDelete = (config: AccessConfig) => {
        if (isReadOnly) return;
        setConfirmModal({
            title: 'Eliminar acceso',
            message: `¿Seguro que deseas eliminar el acceso de "${config.label}" (${config.responsible_name})?`,
            onConfirm: async () => {
                const { error } = await supabase.from('access_configs').delete().eq('id', config.id);
                if (!error) {
                    if (editingId === config.id) resetForm();
                    await fetchConfigs();
                    showNotice('Acceso eliminado.', 'success', 2500);
                } else {
                    showNotice(`Error al eliminar: ${error.message}`, 'error');
                }
                setConfirmModal(null);
            }
        });
    };

    const saveGeneralSettings = async () => {
        if (!currentCongregation || isReadOnly) return;
        setLoadingSettings(true);

        try {
            const { data } = await supabase.from('congregations')
                .select('settings')
                .eq('id', currentCongregation.id)
                .single();

            const baseSettings = data?.settings || currentCongregation.settings || {};
            const newSettings = { ...baseSettings };
            if (roomsMonth) {
                newSettings.enabled_rooms_per_month = {
                    ...(newSettings.enabled_rooms_per_month || {}),
                    [roomsMonth]: enabledRooms
                };
            } else {
                newSettings.enabled_rooms = enabledRooms;
            }

            if (!newSettings.attendance && (baseSettings.attendance || currentCongregation.settings?.attendance)) {
                newSettings.attendance = baseSettings.attendance || currentCongregation.settings?.attendance;
            }

            const { error } = await supabase.from('congregations')
                .update({ settings: newSettings })
                .eq('id', currentCongregation.id);

            if (!error) {
                showNotice('Configuración de salas guardada correctamente', 'success');
                await refreshCongregations();
            }
        } catch (e) {
            console.error(e);
            showNotice('Error al guardar salas', 'error');
        } finally {
            setLoadingSettings(false);
        }
    };

    const saveAttendanceAlarmSettings = async () => {
        if (!currentCongregation || isReadOnly) return;
        setLoadingAlarmSettings(true);

        try {
            const { data } = await supabase.from('congregations')
                .select('settings')
                .eq('id', currentCongregation.id)
                .single();

            const baseSettings = data?.settings || currentCongregation.settings || {};
            const newSettings = {
                ...baseSettings,
                attendance_alarms: attendanceAlarms
            };

            if (!newSettings.attendance && (baseSettings.attendance || currentCongregation.settings?.attendance)) {
                newSettings.attendance = baseSettings.attendance || currentCongregation.settings?.attendance;
            }

            const { error } = await supabase.from('congregations')
                .update({ settings: newSettings })
                .eq('id', currentCongregation.id);

            if (!error) {
                showNotice('Configuración de alarmas guardada correctamente', 'success');
                await refreshCongregations();
            } else {
                showNotice(`Error: ${error.message}`, 'error');
            }
        } catch (e: any) {
            showNotice(`Error: ${e?.message || 'Desconocido'}`, 'error');
        } finally {
            setLoadingAlarmSettings(false);
        }
    };

    const handleTestClick = (config: AccessConfig) => {
        setVerifyConfig(config);
        setVerifyInput('');
        setShowVerifyPassword(false);
        setVerifyError('');
    };

    const handleVerifySubmit = () => {
        if (!verifyConfig) return;
        if (verifyInput === verifyConfig.access_token) {
            if (onSimulate) onSimulate(verifyConfig);
            setVerifyConfig(null);
        } else {
            setVerifyError('Contraseña incorrecta');
        }
    };

    const getStatusBadge = () => {
        switch (autoSaveStatus) {
            case 'saving':
                return (
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-600 dark:text-amber-400">
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        Guardando...
                    </span>
                );
            case 'saved':
                return (
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                        <Check className="w-3.5 h-3.5" />
                        Guardado
                    </span>
                );
            case 'error':
                return (
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-600 dark:text-rose-400">
                        <AlertCircle className="w-3.5 h-3.5" />
                        Error al guardar
                    </span>
                );
            default:
                return null;
        }
    };

    return (
        <div className="w-full max-w-5xl mx-auto px-3 sm:px-6 py-5 sm:py-7 space-y-6 box-border">
            {/* Header Card */}
            <div className="ds-card p-5 flex items-start gap-3.5 bg-blue-50/60 dark:bg-blue-950/25 border-blue-200 dark:border-blue-900/60">
                <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                    <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white m-0">
                        {isSuperAdmin ? 'Administrador Global' : `Administración Local: ${currentCongregation?.name || ''}`}
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 m-0 mt-0.5">
                        {isReadOnly
                            ? 'Estás en modo de solo lectura. No puedes crear ni modificar configuraciones o accesos.'
                            : 'Configura salas, alarmas, etiquetas de grupo y llaves de acceso para esta congregación.'}
                    </p>
                </div>
            </div>

            {!isReadOnly && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                    {/* Salas Activas */}
                    <div className="ds-card p-5 flex flex-col justify-between gap-4">
                        <div className="space-y-3">
                            <div className="flex items-center gap-2.5 border-b border-slate-200 dark:border-slate-800 pb-3">
                                <DoorOpen className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                                <h3 className="m-0 text-sm font-bold text-slate-900 dark:text-white">
                                    Salas Activas de la Congregación
                                </h3>
                            </div>

                            <div className="space-y-1.5">
                                <label className="ds-label">Configurar para</label>
                                <div className="flex flex-wrap items-center gap-2">
                                    <input
                                        type="month"
                                        value={roomsMonth}
                                        onChange={(e) => setRoomsMonth(e.target.value)}
                                        className="ds-input max-w-[200px]"
                                    />
                                    {roomsMonth && (
                                        <button
                                            type="button"
                                            onClick={() => setRoomsMonth('')}
                                            className="text-xs font-semibold text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 underline cursor-pointer"
                                        >
                                            Volver a global
                                        </button>
                                    )}
                                </div>
                                <p className="text-xs text-slate-500 dark:text-slate-400 m-0">
                                    {roomsMonth ? 'Configuración específica para este mes.' : 'Configuración global por defecto.'}
                                </p>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                                {Object.entries({ main: "Auditorio Principal", aux2: "Sala 2", aux3: "Sala 3" }).map(([key, roomLabel]) => {
                                    const checked = enabledRooms[key as keyof typeof enabledRooms];
                                    const disabled = key === 'main' || isReadOnly;
                                    return (
                                        <label
                                            key={key}
                                            className={`flex items-center gap-2.5 p-2.5 rounded-xl border text-xs font-semibold transition-colors ${
                                                checked
                                                    ? 'bg-blue-50/70 dark:bg-blue-950/30 border-blue-200 dark:border-blue-800/60 text-slate-900 dark:text-white'
                                                    : 'bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400'
                                            } ${disabled ? 'opacity-80 cursor-not-allowed' : 'cursor-pointer'}`}
                                        >
                                            <input
                                                type="checkbox"
                                                checked={checked}
                                                onChange={e => setEnabledRooms(prev => ({ ...prev, [key]: e.target.checked }))}
                                                disabled={disabled}
                                                className="w-4 h-4 accent-blue-600 rounded"
                                            />
                                            <span>{roomLabel}</span>
                                        </label>
                                    );
                                })}
                            </div>
                        </div>

                        <button
                            type="button"
                            onClick={saveGeneralSettings}
                            disabled={loadingSettings || isReadOnly}
                            className="ds-btn-primary w-full sm:w-auto self-start"
                        >
                            {loadingSettings ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                            <span>Guardar Salas</span>
                        </button>
                    </div>

                    {/* Alarmas de Asistencia */}
                    <div className="ds-card p-5 flex flex-col justify-between gap-4">
                        <div className="space-y-3">
                            <div className="flex items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
                                <div className="flex items-center gap-2.5">
                                    <Bell className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                                    <h3 className="m-0 text-sm font-bold text-slate-900 dark:text-white">
                                        Alarmas de Asistencia
                                    </h3>
                                </div>
                                <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                                    attendanceAlarms.enabled
                                        ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                                        : 'bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300'
                                }`}>
                                    {attendanceAlarms.enabled ? 'Activadas' : 'Desactivadas'}
                                </span>
                            </div>

                            <label
                                htmlFor="enable_attendance_alarms_check"
                                className="flex items-center gap-2.5 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 cursor-pointer"
                            >
                                <input
                                    type="checkbox"
                                    id="enable_attendance_alarms_check"
                                    checked={attendanceAlarms.enabled}
                                    onChange={e => setAttendanceAlarms(prev => ({ ...prev, enabled: e.target.checked }))}
                                    className="w-4 h-4 accent-indigo-600 rounded shrink-0"
                                />
                                <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
                                    Activar recordatorios si falta registrar la asistencia semanal
                                </span>
                            </label>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div className="p-3 rounded-xl bg-slate-50/70 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 space-y-2">
                                    <div className="text-xs font-bold text-indigo-600 dark:text-indigo-400 flex items-center gap-1.5">
                                        <CalendarClock className="w-3.5 h-3.5" />
                                        Entre Semana
                                    </div>
                                    <div>
                                        <label className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block mb-1">Día</label>
                                        <select
                                            value={attendanceAlarms.midweek_day}
                                            onChange={e => setAttendanceAlarms(prev => ({ ...prev, midweek_day: Number(e.target.value) }))}
                                            className="ds-select py-1.5 text-xs"
                                        >
                                            {DAYS_OF_WEEK.map(d => (
                                                <option key={d.value} value={d.value}>{d.label} {d.value === 5 ? '(Predet.)' : ''}</option>
                                            ))}
                                        </select>
                                    </div>
                                    <div>
                                        <label className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block mb-1">Hora</label>
                                        <input
                                            type="time"
                                            value={attendanceAlarms.midweek_time}
                                            onChange={e => setAttendanceAlarms(prev => ({ ...prev, midweek_time: e.target.value }))}
                                            className="ds-input py-1.5 text-xs"
                                        />
                                    </div>
                                </div>

                                <div className="p-3 rounded-xl bg-slate-50/70 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 space-y-2">
                                    <div className="text-xs font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                                        <CalendarClock className="w-3.5 h-3.5" />
                                        Fin de Semana
                                    </div>
                                    <div>
                                        <label className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block mb-1">Día</label>
                                        <select
                                            value={attendanceAlarms.weekend_day}
                                            onChange={e => setAttendanceAlarms(prev => ({ ...prev, weekend_day: Number(e.target.value) }))}
                                            className="ds-select py-1.5 text-xs"
                                        >
                                            {DAYS_OF_WEEK.map(d => (
                                                <option key={d.value} value={d.value}>{d.label} {d.value === 0 ? '(Predet.)' : ''}</option>
                                            ))}
                                        </select>
                                    </div>
                                    <div>
                                        <label className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block mb-1">Hora</label>
                                        <input
                                            type="time"
                                            value={attendanceAlarms.weekend_time}
                                            onChange={e => setAttendanceAlarms(prev => ({ ...prev, weekend_time: e.target.value }))}
                                            className="ds-input py-1.5 text-xs"
                                        />
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 pt-1">
                            <button
                                type="button"
                                onClick={() => playAttendanceAlarmSound()}
                                className="ds-btn-secondary py-2 px-3 text-xs flex-1"
                            >
                                <Volume2 className="w-3.5 h-3.5 text-indigo-500" />
                                <span>Probar Sonido</span>
                            </button>
                            <button
                                type="button"
                                onClick={async () => {
                                    const granted = await requestAppNotificationPermission();
                                    showNotice(granted ? '¡Permiso de notificaciones activado!' : 'Permisos de notificación no habilitados.', granted ? 'success' : 'error');
                                }}
                                className="ds-btn-secondary py-2 px-3 text-xs flex-1"
                            >
                                <Smartphone className="w-3.5 h-3.5 text-indigo-500" />
                                <span>Permiso Dispositivo</span>
                            </button>
                            <button
                                type="button"
                                onClick={saveAttendanceAlarmSettings}
                                disabled={loadingAlarmSettings || isReadOnly}
                                className="ds-btn-primary w-full bg-indigo-600 hover:bg-indigo-700"
                            >
                                {loadingAlarmSettings ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                                <span>Guardar Horarios de Alarmas</span>
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Conceptos y Estados */}
            {!isReadOnly && (
                <div className="ds-card p-5 space-y-4">
                    <div className="border-b border-slate-200 dark:border-slate-800 pb-3">
                        <div className="flex items-center gap-2">
                            <Tag className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                            <h3 className="m-0 text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                                Conceptos y Estados de Grupo
                            </h3>
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 m-0 mt-1">
                            Administra las etiquetas disponibles para clasificar publicadores. Los cambios se reflejan en todos los miembros asignados.
                        </p>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-2.5">
                        <input
                            type="text"
                            value={conceptInput}
                            onChange={e => setConceptInput(e.target.value)}
                            placeholder="Nuevo concepto (ej. No bautizado, Apoyo)..."
                            onKeyDown={e => {
                                if (e.key === 'Enter') {
                                    e.preventDefault();
                                    handleAddConcept();
                                }
                            }}
                            className="ds-input flex-1"
                        />
                        <button
                            type="button"
                            onClick={handleAddConcept}
                            disabled={savingConcepts || !conceptInput.trim()}
                            className="ds-btn-primary bg-purple-600 hover:bg-purple-700 shrink-0"
                        >
                            {savingConcepts ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                            <span>Agregar Concepto</span>
                        </button>
                    </div>

                    <div>
                        <span className="ds-label">Etiquetas activas</span>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                            {(currentCongregation?.settings?.custom_concepts || ['Inactivo', 'No bautizado', 'Otras ovejas', 'Ungido', 'Apoyo']).map((concept: string, index: number) => {
                                const isEditing = editingConceptIndex === index;
                                return (
                                    <div
                                        key={`${concept}-${index}`}
                                        className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80"
                                    >
                                        {isEditing ? (
                                            <div className="flex items-center gap-1.5 flex-1">
                                                <input
                                                    type="text"
                                                    value={editingConceptValue}
                                                    onChange={e => setEditingConceptValue(e.target.value)}
                                                    onKeyDown={e => {
                                                        if (e.key === 'Enter') {
                                                            e.preventDefault();
                                                            handleEditConcept(index);
                                                        } else if (e.key === 'Escape') {
                                                            setEditingConceptIndex(null);
                                                        }
                                                    }}
                                                    autoFocus
                                                    className="ds-input py-1 px-2 text-xs flex-1"
                                                />
                                                <button
                                                    type="button"
                                                    onClick={() => handleEditConcept(index)}
                                                    className="p-1.5 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 cursor-pointer"
                                                    title="Guardar"
                                                >
                                                    <Check className="w-3.5 h-3.5" />
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => setEditingConceptIndex(null)}
                                                    className="p-1.5 rounded-lg bg-slate-500 text-white hover:bg-slate-600 cursor-pointer"
                                                    title="Cancelar"
                                                >
                                                    <X className="w-3.5 h-3.5" />
                                                </button>
                                            </div>
                                        ) : (
                                            <>
                                                <span className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">
                                                    {concept}
                                                </span>
                                                <div className="flex items-center gap-1 shrink-0">
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            setEditingConceptIndex(index);
                                                            setEditingConceptValue(concept);
                                                        }}
                                                        className="p-1.5 rounded-lg text-purple-600 dark:text-purple-400 hover:bg-purple-50 dark:hover:bg-purple-950/60 transition-colors cursor-pointer"
                                                        title="Editar etiqueta"
                                                    >
                                                        <Pencil className="w-3.5 h-3.5" />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleDeleteConcept(index)}
                                                        className="p-1.5 rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/60 transition-colors cursor-pointer"
                                                        title="Eliminar etiqueta"
                                                    >
                                                        <Trash2 className="w-3.5 h-3.5" />
                                                    </button>
                                                </div>
                                            </>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                </div>
            )}

            {/* Formulario Crear / Editar Acceso */}
            {!isReadOnly && (
                <div className={`ds-card p-5 space-y-5 ${editingId ? 'ring-2 ring-blue-500 border-blue-500' : ''}`}>
                    <div className="flex items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
                        <div className="flex items-center gap-2">
                            {editingId ? <Pencil className="w-4 h-4 text-blue-600 dark:text-blue-400" /> : <KeyRound className="w-4 h-4 text-blue-600 dark:text-blue-400" />}
                            <h3 className="m-0 text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                                {editingId ? 'Editar Acceso' : 'Crear Nuevo Acceso'}
                            </h3>
                        </div>
                        {editingId && getStatusBadge()}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                        <div>
                            <label className="ds-label">Nombre del Perfil</label>
                            <input
                                type="text"
                                value={label}
                                onChange={e => setLabel(e.target.value)}
                                placeholder="Ej: Grupo 1, Ancianos..."
                                className="ds-input"
                            />
                        </div>

                        <div>
                            <label className="ds-label">Responsable</label>
                            <input
                                type="text"
                                value={responsible}
                                onChange={e => setResponsible(e.target.value)}
                                placeholder="Ej: Hno. Pérez"
                                className="ds-input"
                            />
                        </div>

                        <div>
                            <label className="ds-label">Contraseña (opcional)</label>
                            <div className="relative">
                                <input
                                    type={showPasswordInput ? "text" : "password"}
                                    value={password}
                                    onChange={e => setPassword(e.target.value)}
                                    placeholder="En blanco = enlace auto"
                                    className="ds-input pr-10 font-mono tracking-wide"
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowPasswordInput(!showPasswordInput)}
                                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                                    tabIndex={-1}
                                    aria-label={showPasswordInput ? 'Ocultar' : 'Mostrar'}
                                >
                                    {showPasswordInput ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                </button>
                            </div>
                        </div>

                        <div>
                            <label className="ds-label">Restringir a Grupo</label>
                            <select
                                value={restrictedGroupId}
                                onChange={e => setRestrictedGroupId(e.target.value)}
                                className="ds-select"
                            >
                                <option value="">-- Sin restricción (Todos) --</option>
                                {groups.map(g => <option key={g.id} value={g.id}>{g.nombre}</option>)}
                            </select>
                        </div>
                    </div>

                    <div className="space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="ds-label m-0">Permisos por pestaña</span>
                            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-2">
                                <span className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400"><Eye className="w-3 h-3" /> Ver</span>
                                <span>→</span>
                                <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400"><Pencil className="w-3 h-3" /> Edición</span>
                                <span>→</span>
                                <span>Sin acceso</span>
                            </span>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                            {ALL_TABS.map(tab => {
                                const perm = selectedTabs.find(t => t.name === tab);
                                const isActive = !!perm;
                                const isEdit = perm?.access === 'edit';

                                return (
                                    <button
                                        key={tab}
                                        type="button"
                                        onClick={() => toggleTab(tab)}
                                        className={`flex items-center justify-between px-3 py-2 rounded-xl border text-xs font-semibold transition-all cursor-pointer text-left ${
                                            isActive
                                                ? isEdit
                                                    ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-500/70 text-emerald-800 dark:text-emerald-300'
                                                    : 'bg-blue-50 dark:bg-blue-950/40 border-blue-500/70 text-blue-800 dark:text-blue-300'
                                                : 'bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-700/80 text-slate-600 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-600'
                                        }`}
                                    >
                                        <span className="truncate">{tab}</span>
                                        <span className="shrink-0 ml-2 inline-flex items-center gap-1 text-[11px] font-bold">
                                            {isActive ? (
                                                isEdit ? <><Pencil className="w-3 h-3" /> Editar</> : <><Eye className="w-3 h-3" /> Ver</>
                                            ) : (
                                                <span className="text-slate-400">—</span>
                                            )}
                                        </span>
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                        {!editingId ? (
                            <button
                                type="button"
                                onClick={handleCreateAccess}
                                className="ds-btn-primary w-full sm:w-auto"
                            >
                                <Plus className="w-4 h-4" />
                                <span>Crear Acceso</span>
                            </button>
                        ) : (
                            <button
                                type="button"
                                onClick={resetForm}
                                className="ds-btn-secondary w-full sm:w-auto"
                            >
                                <Check className="w-4 h-4 text-emerald-600" />
                                <span>Terminar Edición</span>
                            </button>
                        )}
                    </div>
                </div>
            )}

            {/* Listado de Llaves */}
            <div className="space-y-4">
                <div className="flex items-center justify-between">
                    <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white m-0 flex items-center gap-2">
                        <Users className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                        Accesos Generados
                    </h2>
                    <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
                        {configs.length} {configs.length === 1 ? 'perfil' : 'perfiles'}
                    </span>
                </div>

                {loading ? (
                    <div className="ds-card p-8 flex items-center justify-center gap-2 text-sm text-slate-500 dark:text-slate-400">
                        <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
                        <span>Cargando accesos...</span>
                    </div>
                ) : configs.length === 0 ? (
                    <div className="ds-card p-8 text-center border-dashed text-sm text-slate-500 dark:text-slate-400">
                        No hay accesos configurados todavía.
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        {configs.map(config => (
                            <div
                                key={config.id}
                                className={`ds-card p-4 flex flex-col justify-between gap-3 ${
                                    editingId === config.id ? 'ring-2 ring-blue-500 border-blue-500' : ''
                                }`}
                            >
                                <div className="space-y-3">
                                    <div className="flex items-start justify-between gap-2">
                                        <div className="min-w-0">
                                            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white m-0 truncate">
                                                {config.label}
                                            </h3>
                                            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 m-0 mt-0.5 truncate">
                                                {config.responsible_name}
                                            </p>
                                        </div>
                                        {!isReadOnly && (
                                            <div className="flex items-center gap-1 shrink-0">
                                                <button
                                                    type="button"
                                                    onClick={() => handleEditClick(config)}
                                                    className="p-1.5 rounded-lg text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/60 transition-colors cursor-pointer"
                                                    title="Editar acceso"
                                                >
                                                    <Pencil className="w-3.5 h-3.5" />
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => handleDelete(config)}
                                                    className="p-1.5 rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/60 transition-colors cursor-pointer"
                                                    title="Eliminar acceso"
                                                >
                                                    <Trash2 className="w-3.5 h-3.5" />
                                                </button>
                                            </div>
                                        )}
                                    </div>

                                    <div className="p-2.5 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200/80 dark:border-blue-900/60 text-center space-y-1.5">
                                        <div className="text-[10px] font-bold uppercase tracking-wider text-blue-700 dark:text-blue-300">
                                            {config.access_token.startsWith('tk_') ? 'Enlace Directo' : 'Contraseña'}
                                        </div>
                                        {config.access_token.startsWith('tk_') ? (
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    const url = `${window.location.origin}${window.location.pathname}?token=${config.access_token}&congregation_id=${currentCongregation?.id}`;
                                                    navigator.clipboard.writeText(url);
                                                    showNotice('Enlace copiado al portapapeles', 'success', 2000);
                                                }}
                                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer transition-colors"
                                            >
                                                <Link2 className="w-3.5 h-3.5" />
                                                <span>Copiar Enlace</span>
                                            </button>
                                        ) : (
                                            <div className="text-sm font-black font-mono tracking-widest text-slate-900 dark:text-white">
                                                {isSuperAdmin ? config.access_token : '••••••'}
                                            </div>
                                        )}
                                    </div>

                                    <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-800">
                                        <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                                            Pestañas habilitadas ({config.visible_tabs.length})
                                        </div>
                                        <div className="flex flex-wrap gap-1">
                                            {config.visible_tabs.map(t => (
                                                <span
                                                    key={t.name}
                                                    className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-md border ${
                                                        t.access === 'edit'
                                                            ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60'
                                                            : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                                                    }`}
                                                >
                                                    {t.access === 'edit' ? <Pencil className="w-2.5 h-2.5" /> : <Eye className="w-2.5 h-2.5" />}
                                                    <span>{t.name}</span>
                                                </span>
                                            ))}
                                        </div>
                                    </div>
                                </div>

                                <button
                                    type="button"
                                    onClick={() => handleTestClick(config)}
                                    className="ds-btn-primary w-full py-2 text-xs"
                                >
                                    <LogIn className="w-3.5 h-3.5" />
                                    <span>Probar Acceso</span>
                                </button>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {/* Modal Verificación de Contraseña */}
            {verifyConfig && (
                <div
                    className="fixed inset-0 z-[10005] flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm"
                    onClick={() => setVerifyConfig(null)}
                >
                    <div
                        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl w-full max-w-sm p-6 space-y-5"
                        onClick={e => e.stopPropagation()}
                    >
                        <div className="text-center space-y-2">
                            <div className="w-12 h-12 rounded-2xl bg-blue-100 dark:bg-blue-950/80 text-blue-600 dark:text-blue-400 flex items-center justify-center mx-auto">
                                <Lock className="w-6 h-6" />
                            </div>
                            <h3 className="text-lg font-extrabold text-slate-900 dark:text-white m-0">Verificar Acceso</h3>
                            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 m-0">
                                Ingresa la contraseña de <strong className="text-slate-900 dark:text-white">{verifyConfig.label}</strong> para simular su vista.
                            </p>
                        </div>

                        <div className="space-y-2">
                            <div className="relative">
                                <input
                                    type={showVerifyPassword ? "text" : "password"}
                                    autoFocus
                                    value={verifyInput}
                                    onChange={e => { setVerifyInput(e.target.value); setVerifyError(''); }}
                                    onKeyDown={e => e.key === 'Enter' && handleVerifySubmit()}
                                    placeholder="Contraseña del perfil..."
                                    className={`ds-input pr-10 text-center font-mono tracking-widest ${verifyError ? 'border-rose-500 focus:ring-rose-500/20' : ''}`}
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowVerifyPassword(!showVerifyPassword)}
                                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                                >
                                    {showVerifyPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                </button>
                            </div>
                            {verifyError && (
                                <p className="text-xs font-semibold text-rose-600 dark:text-rose-400 text-center m-0">
                                    {verifyError}
                                </p>
                            )}
                        </div>

                        <div className="flex gap-2.5">
                            <button
                                type="button"
                                onClick={() => setVerifyConfig(null)}
                                className="ds-btn-secondary flex-1"
                            >
                                Cancelar
                            </button>
                            <button
                                type="button"
                                onClick={handleVerifySubmit}
                                className="ds-btn-primary flex-1"
                            >
                                Entrar
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Confirmación Modal */}
            {confirmModal && (
                <div
                    className="fixed inset-0 z-[10006] flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm"
                    onClick={() => setConfirmModal(null)}
                >
                    <div
                        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl w-full max-w-sm p-5 space-y-4"
                        onClick={e => e.stopPropagation()}
                    >
                        <div className="flex items-start justify-between gap-2">
                            <h3 className="text-base font-bold text-slate-900 dark:text-white m-0">{confirmModal.title}</h3>
                            <button
                                type="button"
                                onClick={() => setConfirmModal(null)}
                                className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>
                        <p className="text-sm text-slate-600 dark:text-slate-300 m-0">{confirmModal.message}</p>
                        <div className="flex justify-end gap-2">
                            <button
                                type="button"
                                onClick={() => setConfirmModal(null)}
                                className="ds-btn-secondary py-2 px-3.5 text-xs"
                            >
                                Cancelar
                            </button>
                            <button
                                type="button"
                                onClick={confirmModal.onConfirm}
                                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs cursor-pointer transition-colors"
                            >
                                Eliminar
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Floating Notification */}
            {statusMessage && (
                <div className={`fixed bottom-5 left-1/2 -translate-x-1/2 z-[10010] px-4 py-2.5 rounded-xl shadow-lg border flex items-center gap-2 text-xs sm:text-sm font-bold ${
                    statusMessage.type === 'error'
                        ? 'bg-rose-600 text-white border-rose-500'
                        : statusMessage.type === 'success'
                            ? 'bg-emerald-600 text-white border-emerald-500'
                            : 'bg-blue-600 text-white border-blue-500'
                }`}>
                    {statusMessage.type === 'error' ? <AlertCircle className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4" />}
                    <span>{statusMessage.text}</span>
                </div>
            )}
        </div>
    );
};

export default ConfiguracionAcceso;
