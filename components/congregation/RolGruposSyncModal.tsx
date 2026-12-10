import React from 'react';
import {
    X,
    Check,
    AlertTriangle,
    ArrowRight,
    RefreshCw,
    Users,
    MapPin,
    Award,
    CheckCircle2,
    Loader2,
} from 'lucide-react';
import { RolToMiGrupoDiff } from './rolGruposSync';

interface RolGruposSyncModalProps {
    isOpen: boolean;
    isLoading: boolean;
    isApplying: boolean;
    loadError: string | null;
    diff: RolToMiGrupoDiff | null;
    onClose: () => void;
    onRefreshDiff: () => void;
    onToggleItem: (category: 'groupMoves' | 'zoneUpdates' | 'roleUpdates', id: string) => void;
    onToggleCategoryAll: (
        category: 'groupMoves' | 'zoneUpdates' | 'roleUpdates',
        checked: boolean
    ) => void;
    onApply: () => void;
}

const RolGruposSyncModal: React.FC<RolGruposSyncModalProps> = ({
    isOpen,
    isLoading,
    isApplying,
    loadError,
    diff,
    onClose,
    onRefreshDiff,
    onToggleItem,
    onToggleCategoryAll,
    onApply,
}) => {
    if (!isOpen) return null;

    const selectedGroupCount = diff ? diff.groupMoves.filter((m) => m.selected).length : 0;
    const selectedZoneCount = diff ? diff.zoneUpdates.filter((z) => z.selected).length : 0;
    const selectedRoleCount = diff ? diff.roleUpdates.filter((r) => r.selected).length : 0;
    const totalSelected = selectedGroupCount + selectedZoneCount + selectedRoleCount;
    const totalDetected = diff
        ? diff.groupMoves.length + diff.zoneUpdates.length + diff.roleUpdates.length
        : 0;

    return (
        <div
            className="fixed inset-0 z-[10030] print-hidden flex items-center justify-center bg-slate-950/65 backdrop-blur-sm p-2 sm:p-4"
            onClick={() => !isApplying && onClose()}
        >
            <div
                className="ds-card w-full max-w-3xl max-h-[92dvh] sm:max-h-[88vh] flex flex-col overflow-hidden shadow-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
                onClick={(e) => e.stopPropagation()}
            >
                {/* Header */}
                <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex items-center justify-between gap-3 shrink-0">
                    <div className="min-w-0">
                        <h3 className="m-0 text-sm sm:text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2 truncate">
                            <ArrowRight className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                            <span>Sincronizar Rol de Grupos hacia Mi Grupo</span>
                        </h3>
                        <p className="m-0 text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                            Revisa y aprueba los cambios del borrador antes de aplicarlos al sistema oficial.
                        </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                        <button
                            type="button"
                            onClick={onRefreshDiff}
                            disabled={isLoading || isApplying}
                            className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap"
                            title="Volver a comparar con Mi Grupo"
                        >
                            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
                            <span className="hidden sm:inline">Actualizar</span>
                        </button>
                        <button
                            type="button"
                            onClick={onClose}
                            disabled={isApplying}
                            className="w-8 h-8 p-0 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-500 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white flex items-center justify-center cursor-pointer disabled:opacity-50"
                            aria-label="Cerrar"
                        >
                            <X className="w-4 h-4" />
                        </button>
                    </div>
                </div>

                {/* Summary Strip */}
                {!isLoading && !loadError && diff && (
                    <div className="px-4 sm:px-5 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-wrap items-center justify-between gap-2 text-xs shrink-0">
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-slate-600 dark:text-slate-300">
                            <span className="font-semibold">
                                Publicadores en Rol:{' '}
                                <strong className="font-mono tabular-nums text-slate-900 dark:text-white">
                                    {diff.totalRolPublishers}
                                </strong>
                            </span>
                            <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
                            <span className="font-semibold text-blue-700 dark:text-blue-400">
                                Traslados de grupo:{' '}
                                <strong className="font-mono tabular-nums">{diff.groupMoves.length}</strong>
                            </span>
                            <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
                            <span className="font-semibold text-amber-700 dark:text-amber-400">
                                Cambios de zona:{' '}
                                <strong className="font-mono tabular-nums">{diff.zoneUpdates.length}</strong>
                            </span>
                            <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
                            <span className="font-semibold text-slate-600 dark:text-slate-400">
                                Designaciones:{' '}
                                <strong className="font-mono tabular-nums">{diff.roleUpdates.length}</strong>
                            </span>
                        </div>
                        {diff.warnings.length > 0 && (
                            <span className="text-[11px] font-semibold text-rose-600 dark:text-rose-400 inline-flex items-center gap-1">
                                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                                <span className="font-mono tabular-nums">{diff.warnings.length}</span> avisos
                            </span>
                        )}
                    </div>
                )}

                {/* Body */}
                <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5 bg-slate-50/70 dark:bg-slate-950/60">
                    {isLoading ? (
                        <div className="py-12 flex flex-col items-center justify-center gap-2.5 text-slate-500 dark:text-slate-400">
                            <Loader2 className="w-6 h-6 animate-spin text-blue-600 dark:text-blue-400" />
                            <span className="text-xs sm:text-sm font-semibold">
                                Comparando borrador de Rol de Grupos con Mi Grupo...
                            </span>
                        </div>
                    ) : loadError ? (
                        <div className="p-4 rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200 text-xs sm:text-sm flex items-start gap-2.5">
                            <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
                            <div>
                                <div className="font-bold">No se pudo comparar con Mi Grupo</div>
                                <p className="mt-1 mb-0 opacity-90">{loadError}</p>
                            </div>
                        </div>
                    ) : diff && totalDetected === 0 && diff.warnings.length === 0 ? (
                        <div className="py-10 px-4 text-center space-y-2">
                            <div className="w-11 h-11 rounded-full bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
                                <CheckCircle2 className="w-6 h-6" />
                            </div>
                            <h4 className="m-0 text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                                Todo está al día con Mi Grupo
                            </h4>
                            <p className="m-0 text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                                No se detectaron traslados de grupo, cambios de zona ni cambios de designación pendientes respecto a la base de datos oficial.
                            </p>
                        </div>
                    ) : diff ? (
                        <>
                            {/* 1. Group Transfers */}
                            {diff.groupMoves.length > 0 && (
                                <section className="space-y-2">
                                    <div className="flex items-center justify-between gap-2 pb-1 border-b border-slate-200 dark:border-slate-800">
                                        <h4 className="m-0 text-xs sm:text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                                            <Users className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                                            <span>
                                                Traslados de Grupo ({selectedGroupCount}/{diff.groupMoves.length})
                                            </span>
                                        </h4>
                                        <div className="flex items-center gap-2 text-[11px]">
                                            <button
                                                type="button"
                                                onClick={() => onToggleCategoryAll('groupMoves', true)}
                                                className="font-semibold text-blue-600 dark:text-blue-400 hover:underline bg-transparent border-0 p-0 cursor-pointer"
                                            >
                                                Marcar todos
                                            </button>
                                            <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">/</span>
                                            <button
                                                type="button"
                                                onClick={() => onToggleCategoryAll('groupMoves', false)}
                                                className="font-semibold text-slate-500 dark:text-slate-400 hover:underline bg-transparent border-0 p-0 cursor-pointer"
                                            >
                                                Ninguno
                                            </button>
                                        </div>
                                    </div>

                                    <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
                                        {diff.groupMoves.map((item) => (
                                            <label
                                                key={item.id}
                                                className="flex items-center justify-between gap-3 px-3.5 py-2.5 hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer transition-colors"
                                            >
                                                <div className="flex items-center gap-3 min-w-0">
                                                    <input
                                                        type="checkbox"
                                                        checked={item.selected}
                                                        onChange={() => onToggleItem('groupMoves', item.id)}
                                                        className="w-4 h-4 rounded accent-blue-600 cursor-pointer shrink-0"
                                                    />
                                                    <span className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">
                                                        {item.publisherName}
                                                    </span>
                                                </div>
                                                <div className="flex items-center gap-1.5 text-xs shrink-0">
                                                    <span className="text-slate-500 dark:text-slate-400 font-medium">
                                                        {item.fromGroupName}
                                                    </span>
                                                    <ArrowRight className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                                                    <span className="font-bold text-blue-700 dark:text-blue-300">
                                                        {item.toGroupName}
                                                    </span>
                                                </div>
                                            </label>
                                        ))}
                                    </div>
                                </section>
                            )}

                            {/* 2. Zone Updates */}
                            {diff.zoneUpdates.length > 0 && (
                                <section className="space-y-2">
                                    <div className="flex items-center justify-between gap-2 pb-1 border-b border-slate-200 dark:border-slate-800">
                                        <h4 className="m-0 text-xs sm:text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                                            <MapPin className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                                            <span>
                                                Cambios de Zona por Mudanza ({selectedZoneCount}/{diff.zoneUpdates.length})
                                            </span>
                                        </h4>
                                        <div className="flex items-center gap-2 text-[11px]">
                                            <button
                                                type="button"
                                                onClick={() => onToggleCategoryAll('zoneUpdates', true)}
                                                className="font-semibold text-blue-600 dark:text-blue-400 hover:underline bg-transparent border-0 p-0 cursor-pointer"
                                            >
                                                Marcar todos
                                            </button>
                                            <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">/</span>
                                            <button
                                                type="button"
                                                onClick={() => onToggleCategoryAll('zoneUpdates', false)}
                                                className="font-semibold text-slate-500 dark:text-slate-400 hover:underline bg-transparent border-0 p-0 cursor-pointer"
                                            >
                                                Ninguno
                                            </button>
                                        </div>
                                    </div>

                                    <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
                                        {diff.zoneUpdates.map((item) => (
                                            <label
                                                key={item.id}
                                                className="flex items-center justify-between gap-3 px-3.5 py-2.5 hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer transition-colors"
                                            >
                                                <div className="flex items-center gap-3 min-w-0">
                                                    <input
                                                        type="checkbox"
                                                        checked={item.selected}
                                                        onChange={() => onToggleItem('zoneUpdates', item.id)}
                                                        className="w-4 h-4 rounded accent-blue-600 cursor-pointer shrink-0"
                                                    />
                                                    <span className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">
                                                        {item.publisherName}
                                                    </span>
                                                </div>
                                                <div className="flex items-center gap-1.5 text-xs font-mono shrink-0">
                                                    <span className="text-slate-500 dark:text-slate-400">
                                                        {item.oldZone ? `Zona ${item.oldZone}` : 'Sin zona'}
                                                    </span>
                                                    <ArrowRight className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                                                    <span className="font-bold text-amber-700 dark:text-amber-300">
                                                        {item.newZone ? `Zona ${item.newZone}` : 'Sin zona'}
                                                    </span>
                                                </div>
                                            </label>
                                        ))}
                                    </div>
                                </section>
                            )}

                            {/* 3. Role Updates (Opt-in) */}
                            {diff.roleUpdates.length > 0 && (
                                <section className="space-y-2">
                                    <div className="flex items-center justify-between gap-2 pb-1 border-b border-slate-200 dark:border-slate-800">
                                        <div>
                                            <h4 className="m-0 text-xs sm:text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                                                <Award className="w-4 h-4 text-purple-600 dark:text-purple-400 shrink-0" />
                                                <span>
                                                    Cambios de Designación ({selectedRoleCount}/{diff.roleUpdates.length})
                                                </span>
                                            </h4>
                                            <p className="m-0 text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                                                Opcionales: márcalos solo si también deseas actualizar nombramientos en Mi Grupo.
                                            </p>
                                        </div>
                                        <div className="flex items-center gap-2 text-[11px] shrink-0">
                                            <button
                                                type="button"
                                                onClick={() => onToggleCategoryAll('roleUpdates', true)}
                                                className="font-semibold text-blue-600 dark:text-blue-400 hover:underline bg-transparent border-0 p-0 cursor-pointer"
                                            >
                                                Marcar todos
                                            </button>
                                            <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">/</span>
                                            <button
                                                type="button"
                                                onClick={() => onToggleCategoryAll('roleUpdates', false)}
                                                className="font-semibold text-slate-500 dark:text-slate-400 hover:underline bg-transparent border-0 p-0 cursor-pointer"
                                            >
                                                Ninguno
                                            </button>
                                        </div>
                                    </div>

                                    <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
                                        {diff.roleUpdates.map((item) => (
                                            <label
                                                key={item.id}
                                                className="flex items-center justify-between gap-3 px-3.5 py-2.5 hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer transition-colors"
                                            >
                                                <div className="flex items-center gap-3 min-w-0">
                                                    <input
                                                        type="checkbox"
                                                        checked={item.selected}
                                                        onChange={() => onToggleItem('roleUpdates', item.id)}
                                                        className="w-4 h-4 rounded accent-blue-600 cursor-pointer shrink-0"
                                                    />
                                                    <span className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">
                                                        {item.publisherName}
                                                    </span>
                                                </div>
                                                <div className="flex items-center gap-1.5 text-xs shrink-0">
                                                    <span className="text-slate-500 dark:text-slate-400 truncate max-w-[140px]">
                                                        {item.oldRole}
                                                    </span>
                                                    <ArrowRight className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400 shrink-0" />
                                                    <span className="font-bold text-purple-700 dark:text-purple-300 truncate max-w-[160px]">
                                                        {item.newRole}
                                                    </span>
                                                </div>
                                            </label>
                                        ))}
                                    </div>
                                </section>
                            )}

                            {/* 4. Warnings */}
                            {diff.warnings.length > 0 && (
                                <section className="space-y-2">
                                    <div className="pb-1 border-b border-rose-200 dark:border-rose-900/60">
                                        <h4 className="m-0 text-xs sm:text-sm font-bold text-rose-700 dark:text-rose-400 flex items-center gap-2">
                                            <AlertTriangle className="w-4 h-4 shrink-0" />
                                            <span>Observaciones sin sincronización automática ({diff.warnings.length})</span>
                                        </h4>
                                    </div>
                                    <div className="divide-y divide-rose-100 dark:divide-rose-950/60 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/50 dark:bg-rose-950/20 overflow-hidden">
                                        {diff.warnings.map((w, idx) => (
                                            <div key={idx} className="px-3.5 py-2 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                                                <span className="font-bold text-slate-900 dark:text-white">
                                                    {w.publisherName}{' '}
                                                    <span className="font-normal text-slate-500 dark:text-slate-400">
                                                        · {w.groupName}
                                                    </span>
                                                </span>
                                                <span className="text-rose-700 dark:text-rose-300 font-medium">
                                                    {w.reason}
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                </section>
                            )}
                        </>
                    ) : null}
                </div>

                {/* Footer */}
                <div className="px-4 sm:px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 shrink-0">
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                        {totalSelected > 0 ? (
                            <span>
                                Listo para aplicar{' '}
                                <strong className="font-mono tabular-nums text-slate-900 dark:text-white">
                                    {totalSelected}
                                </strong>{' '}
                                {totalSelected === 1 ? 'cambio aprobado' : 'cambios aprobados'} a Mi Grupo.
                            </span>
                        ) : (
                            <span>Ningún cambio marcado para aplicar.</span>
                        )}
                    </div>
                    <div className="flex items-center justify-end gap-2">
                        <button
                            type="button"
                            onClick={onClose}
                            disabled={isApplying}
                            className="ds-btn-secondary h-9 px-3.5 text-xs font-semibold cursor-pointer disabled:opacity-50 whitespace-nowrap"
                        >
                            Cancelar
                        </button>
                        <button
                            type="button"
                            onClick={onApply}
                            disabled={isLoading || isApplying || !!loadError || totalSelected === 0}
                            className="ds-btn-primary h-9 px-4 text-xs font-bold cursor-pointer disabled:opacity-50 inline-flex items-center gap-1.5 whitespace-nowrap"
                        >
                            {isApplying ? (
                                <>
                                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                    <span>Aplicando a Mi Grupo...</span>
                                </>
                            ) : (
                                <>
                                    <Check className="w-3.5 h-3.5" />
                                    <span>Aplicar cambios aprobados ({totalSelected})</span>
                                </>
                            )}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default RolGruposSyncModal;
