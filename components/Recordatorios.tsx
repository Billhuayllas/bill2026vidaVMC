import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { useCongregation } from '../lib/CongregationContext';
import { Bell, Plus, Trash2, Users, Calendar, AlertTriangle, CheckCircle2, Loader2, X } from 'lucide-react';

type Reminder = {
    id: string;
    event_date: string;
    title: string;
    description: string;
    target_group: string | null;
    created_at: string;
};

interface RecordatoriosProps {
    isReadOnly?: boolean;
}

const Recordatorios: React.FC<RecordatoriosProps> = ({ isReadOnly = false }) => {
    const { currentCongregation } = useCongregation();
    const [reminders, setReminders] = useState<Reminder[]>([]);
    const [accessGroups, setAccessGroups] = useState<string[]>([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [showSqlHelp, setShowSqlHelp] = useState(false);
    const [statusMessage, setStatusMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);
    const [confirmDeleteReminder, setConfirmDeleteReminder] = useState<Reminder | null>(null);

    // Form State
    const [date, setDate] = useState('');
    const [title, setTitle] = useState('');
    const [description, setDescription] = useState('');
    const [targetGroup, setTargetGroup] = useState<string>('all');

    useEffect(() => {
        fetchData();
    }, [currentCongregation]);

    const fetchData = async () => {
        if (!currentCongregation) return;
        setLoading(true);

        const { data: reminderData, error: reminderError } = await supabase
            .from('reminders')
            .select('*')
            .eq('congregation_id', currentCongregation.id)
            .order('event_date', { ascending: true });

        if (reminderError) {
            console.error(reminderError);
            if (reminderError.code === '42P01' || reminderError.message.includes('congregation_id')) {
                setShowSqlHelp(true);
            }
        } else {
            setReminders(reminderData || []);
        }

        const { data: groupData } = await supabase
            .from('access_configs')
            .select('label')
            .eq('congregation_id', currentCongregation.id)
            .order('label');

        if (groupData) {
            const labels = Array.from(new Set(groupData.map((g: any) => g.label))) as string[];
            setAccessGroups(labels);
        }

        setLoading(false);
    };

    const handleCreate = async (e?: React.FormEvent) => {
        if (e) e.preventDefault();
        if (!currentCongregation) return;
        if (!date || !title.trim()) {
            setStatusMessage({ text: 'La fecha y el título son obligatorios.', type: 'error' });
            setTimeout(() => setStatusMessage(null), 3500);
            return;
        }

        setSaving(true);
        const newReminder = {
            event_date: date,
            title: title.trim(),
            description: description.trim(),
            target_group: targetGroup === 'all' ? null : targetGroup,
            congregation_id: currentCongregation.id
        };

        const { error } = await supabase.from('reminders').insert([newReminder]);

        if (error) {
            setStatusMessage({ text: `Error: ${error.message}`, type: 'error' });
        } else {
            setStatusMessage({ text: 'Recordatorio creado correctamente.', type: 'success' });
            setTitle('');
            setDescription('');
            setDate('');
            setTargetGroup('all');
            await fetchData();
        }
        setSaving(false);
        setTimeout(() => setStatusMessage(null), 3500);
    };

    const handleConfirmDelete = async () => {
        if (!confirmDeleteReminder) return;
        const { error } = await supabase.from('reminders').delete().eq('id', confirmDeleteReminder.id);
        if (!error) {
            setStatusMessage({ text: 'Recordatorio eliminado.', type: 'success' });
            setTimeout(() => setStatusMessage(null), 2500);
            await fetchData();
        } else {
            setStatusMessage({ text: `Error al eliminar: ${error.message}`, type: 'error' });
        }
        setConfirmDeleteReminder(null);
    };

    if (isReadOnly) {
        return (
            <div className="max-w-4xl mx-auto px-4 py-12 text-center">
                <div className="ds-card p-8 text-slate-500 dark:text-slate-400">
                    No tiene permisos para gestionar recordatorios.
                </div>
            </div>
        );
    }

    return (
        <div className="w-full max-w-5xl mx-auto px-3 sm:px-6 py-5 sm:py-7 space-y-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800/70 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                        <Bell className="w-5 h-5" />
                    </div>
                    <div>
                        <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white m-0">
                            Gestión de Recordatorios
                        </h1>
                        <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 m-0">
                            Programa avisos y eventos por perfil de acceso o para toda la congregación.
                        </p>
                    </div>
                </div>
            </div>

            {showSqlHelp && (
                <div className="rounded-xl border border-amber-200 dark:border-amber-800/60 bg-amber-50 dark:bg-amber-950/30 p-4 space-y-2">
                    <div className="flex items-center gap-2 text-amber-800 dark:text-amber-300 font-bold text-sm">
                        <AlertTriangle className="w-4 h-4 shrink-0" />
                        Configuración de base de datos requerida
                    </div>
                    <p className="text-xs sm:text-sm text-amber-700 dark:text-amber-300/90 m-0">
                        Falta la columna <code className="font-mono">congregation_id</code> en la tabla <code className="font-mono">reminders</code>.
                    </p>
                    <pre className="bg-slate-900 text-slate-200 p-3 rounded-lg overflow-x-auto text-xs font-mono m-0">
                        {`alter table reminders add column if not exists congregation_id bigint default 1;`}
                    </pre>
                </div>
            )}

            {/* Status Feedback */}
            {statusMessage && (
                <div className={`flex items-center gap-2.5 px-4 py-3 rounded-xl border text-sm font-semibold ${
                    statusMessage.type === 'success'
                        ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800/60 text-emerald-700 dark:text-emerald-300'
                        : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800/60 text-rose-700 dark:text-rose-300'
                }`}>
                    {statusMessage.type === 'success' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertTriangle className="w-4 h-4 shrink-0" />}
                    <span>{statusMessage.text}</span>
                </div>
            )}

            {/* Create Form */}
            <form onSubmit={handleCreate} className="ds-card p-5 sm:p-6 space-y-4">
                <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
                    <h2 className="text-base font-bold text-slate-900 dark:text-white m-0 flex items-center gap-2">
                        <Plus className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                        Nuevo Recordatorio
                    </h2>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div>
                        <label className="ds-label">Fecha</label>
                        <input
                            type="date"
                            value={date}
                            onChange={e => setDate(e.target.value)}
                            className="ds-input"
                        />
                    </div>
                    <div className="sm:col-span-2">
                        <label className="ds-label">Título (ej. Limpieza del Salón)</label>
                        <input
                            type="text"
                            value={title}
                            onChange={e => setTitle(e.target.value)}
                            placeholder="Título del evento o recordatorio"
                            className="ds-input"
                        />
                    </div>
                    <div>
                        <label className="ds-label">Asignado a</label>
                        <select
                            value={targetGroup}
                            onChange={e => setTargetGroup(e.target.value)}
                            className="ds-select"
                        >
                            <option value="all">-- Toda la Congregación --</option>
                            {accessGroups.map(g => (
                                <option key={g} value={g}>{g}</option>
                            ))}
                        </select>
                    </div>
                </div>

                <div>
                    <label className="ds-label">Descripción (opcional)</label>
                    <input
                        type="text"
                        value={description}
                        onChange={e => setDescription(e.target.value)}
                        placeholder="Detalles adicionales, horario o indicaciones..."
                        className="ds-input"
                    />
                </div>

                <div className="flex justify-end pt-1">
                    <button
                        type="submit"
                        disabled={saving}
                        className="ds-btn-primary w-full sm:w-auto"
                    >
                        {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                        <span>{saving ? 'Guardando...' : 'Guardar Recordatorio'}</span>
                    </button>
                </div>
            </form>

            {/* List */}
            {loading ? (
                <div className="ds-card p-10 flex items-center justify-center gap-2 text-sm text-slate-500 dark:text-slate-400">
                    <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
                    <span>Cargando recordatorios...</span>
                </div>
            ) : reminders.length === 0 ? (
                <div className="ds-card p-10 text-center space-y-2 border-dashed">
                    <Bell className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto" />
                    <p className="text-sm font-semibold text-slate-700 dark:text-slate-300 m-0">No hay recordatorios programados</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 m-0">Usa el formulario superior para crear el primer aviso.</p>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {reminders.map(r => {
                        const eventDate = new Date(r.event_date + 'T00:00:00');
                        const today = new Date();
                        today.setHours(0, 0, 0, 0);
                        const isPast = eventDate < today;

                        return (
                            <div
                                key={r.id}
                                className={`ds-card p-5 flex flex-col justify-between gap-3 transition-all ${isPast ? 'opacity-65' : ''}`}
                            >
                                <div className="space-y-2">
                                    <div className="flex items-start justify-between gap-2">
                                        <span className={`inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide ${
                                            isPast ? 'text-slate-400 dark:text-slate-500' : 'text-blue-600 dark:text-blue-400'
                                        }`}>
                                            <Calendar className="w-3.5 h-3.5" />
                                            {eventDate.toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short' })}
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() => setConfirmDeleteReminder(r)}
                                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors"
                                            title="Eliminar recordatorio"
                                        >
                                            <Trash2 className="w-4 h-4" />
                                        </button>
                                    </div>

                                    <h3 className="text-base font-bold text-slate-900 dark:text-white m-0 leading-snug">
                                        {r.title}
                                    </h3>

                                    {r.description && (
                                        <p className="text-sm text-slate-600 dark:text-slate-400 m-0 leading-relaxed">
                                            {r.description}
                                        </p>
                                    )}
                                </div>

                                <div className="pt-2 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between">
                                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 px-2.5 py-1 rounded-lg">
                                        <Users className="w-3.5 h-3.5 text-slate-400" />
                                        {r.target_group ? r.target_group : 'Toda la congregación'}
                                    </span>
                                    {isPast && (
                                        <span className="text-[11px] font-semibold text-slate-400 dark:text-slate-500">Pasado</span>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            {/* Confirm Delete Modal */}
            {confirmDeleteReminder && (
                <div
                    className="fixed inset-0 z-[10005] flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm"
                    onClick={() => setConfirmDeleteReminder(null)}
                >
                    <div
                        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl w-full max-w-sm p-5 space-y-4"
                        onClick={e => e.stopPropagation()}
                    >
                        <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-2.5 text-rose-600 dark:text-rose-400">
                                <AlertTriangle className="w-5 h-5" />
                                <h3 className="text-base font-bold text-slate-900 dark:text-white m-0">Eliminar recordatorio</h3>
                            </div>
                            <button
                                type="button"
                                onClick={() => setConfirmDeleteReminder(null)}
                                className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>
                        <p className="text-sm text-slate-600 dark:text-slate-300 m-0">
                            ¿Seguro que deseas eliminar <strong className="text-slate-900 dark:text-white">{confirmDeleteReminder.title}</strong>?
                        </p>
                        <div className="flex justify-end gap-2">
                            <button
                                type="button"
                                onClick={() => setConfirmDeleteReminder(null)}
                                className="ds-btn-secondary py-2 px-3.5 text-xs"
                            >
                                Cancelar
                            </button>
                            <button
                                type="button"
                                onClick={handleConfirmDelete}
                                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs cursor-pointer transition-colors"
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

export default Recordatorios;
