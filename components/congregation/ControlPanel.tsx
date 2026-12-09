import React from 'react';
import { Group } from './types';
import { Plus, X, Lock, Unlock, ChevronDown } from 'lucide-react';

interface ControlPanelProps {
    groups: Group[];
    selectedGroupId: number | null;
    onGroupChange: (id: number) => void;
    currentMonth: string;
    onMonthChange: (val: string) => void;
    isCreating: boolean;
    setIsCreating: (v: boolean) => void;
    newGroupName: string;
    setNewGroupName: (v: string) => void;
    onCreateGroup: () => void;
    isReadOnly?: boolean;
    disableGroupSelect?: boolean;
    isMonthLocked?: boolean;
    onToggleLock?: (isLocking: boolean) => void;
}

const ControlPanel: React.FC<ControlPanelProps> = ({ 
    groups, 
    selectedGroupId, 
    onGroupChange, 
    currentMonth, 
    onMonthChange, 
    isCreating, 
    setIsCreating, 
    newGroupName, 
    setNewGroupName, 
    onCreateGroup, 
    isReadOnly = false, 
    disableGroupSelect = false,
    isMonthLocked = false,
    onToggleLock
}) => {
    const selectedGroup = groups.find(g => Number(g.id) === Number(selectedGroupId));

    const monthOptions = React.useMemo(() => {
        const options = [];
        const currentDate = new Date();
        currentDate.setDate(1);
        currentDate.setMonth(currentDate.getMonth() + 2);
        const monthNames = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
        
        for (let i = 0; i < 24; i++) {
            const year = currentDate.getFullYear();
            const month = String(currentDate.getMonth() + 1).padStart(2, '0');
            const value = `${year}-${month}`;
            const label = `${monthNames[currentDate.getMonth()]} ${year}`;
            options.push({ value, label });
            currentDate.setMonth(currentDate.getMonth() - 1);
        }
        
        if (currentMonth && !options.some(o => o.value === currentMonth)) {
            const [y, m] = currentMonth.split('-');
            const monthIdx = parseInt(m, 10) - 1;
            const label = `${monthNames[monthIdx]} ${y}`;
            options.push({ value: currentMonth, label });
            options.sort((a, b) => b.value.localeCompare(a.value));
        }
        
        return options;
    }, [currentMonth]);

    return (
        <div className="flex flex-col gap-2 w-full">
            <div className="grid grid-cols-2 gap-1.5 sm:gap-2.5">
                {/* Group Selector */}
                <div className="flex items-center gap-1 min-w-0">
                    {disableGroupSelect ? (
                        <div className="flex-1 h-8 sm:h-9 px-2.5 rounded-lg flex items-center font-bold text-xs text-slate-800 dark:text-slate-100 bg-amber-50/70 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-800/60 min-w-0">
                            <Lock className="w-3 h-3 text-amber-600 dark:text-amber-400 mr-1.5 shrink-0" />
                            <span className="truncate">{selectedGroup?.nombre || 'Cargando...'}</span>
                        </div>
                    ) : (
                        <div className="relative flex-1 min-w-0">
                            <select 
                                aria-label="Seleccionar grupo"
                                value={selectedGroupId !== null && selectedGroupId !== undefined ? String(selectedGroupId) : ''} 
                                onChange={(e) => onGroupChange(Number(e.target.value))} 
                                className="ds-select w-full h-8 sm:h-9 min-h-8 sm:min-h-9 pl-2 sm:pl-3 pr-6 sm:pr-7 text-xs font-bold cursor-pointer appearance-none truncate"
                            >
                                <option value="" disabled className="bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400">
                                    Grupo...
                                </option>
                                {groups.map(g => (
                                    <option 
                                        key={g.id} 
                                        value={String(g.id)} 
                                        className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 font-semibold"
                                    >
                                        {g.nombre}
                                    </option>
                                ))}
                            </select>
                            <div className="absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                                <ChevronDown className="w-3.5 h-3.5" />
                            </div>
                        </div>
                    )}

                    {!isReadOnly && !disableGroupSelect && (
                        <button 
                            type="button"
                            onClick={() => setIsCreating(!isCreating)} 
                            className="inline-flex items-center justify-center gap-1 h-8 sm:h-9 w-8 sm:w-auto sm:px-2.5 rounded-lg text-[11px] font-bold bg-slate-100 dark:bg-slate-800 text-blue-700 dark:text-blue-300 border border-slate-300 dark:border-slate-700 hover:bg-blue-50 dark:hover:bg-slate-700 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
                            title={isCreating ? 'Cerrar creación de grupo' : 'Crear nuevo grupo'}
                        >
                            {isCreating ? (
                                <X className="w-3.5 h-3.5" />
                            ) : (
                                <>
                                    <Plus className="w-3.5 h-3.5" />
                                    <span className="hidden sm:inline">Nuevo</span>
                                </>
                            )}
                        </button>
                    )}
                </div>

                {/* Month Selector */}
                <div className="flex items-center gap-1 min-w-0">
                    <div className="relative flex-1 min-w-0">
                        <select 
                            aria-label="Seleccionar mes"
                            value={currentMonth || ''} 
                            onChange={(e) => onMonthChange(e.target.value)} 
                            className="ds-select w-full h-8 sm:h-9 min-h-8 sm:min-h-9 pl-2 sm:pl-3 pr-6 sm:pr-7 text-xs font-bold cursor-pointer appearance-none truncate"
                        >
                            {monthOptions.map((m, idx) => (
                                <option 
                                    key={`${m.value}-${idx}`} 
                                    value={m.value} 
                                    className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 font-semibold"
                                >
                                    {m.label}
                                </option>
                            ))}
                        </select>
                        <div className="absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                            <ChevronDown className="w-3.5 h-3.5" />
                        </div>
                    </div>

                    {!isReadOnly && onToggleLock && selectedGroupId && (
                        <button
                            type="button"
                            onClick={() => onToggleLock(!isMonthLocked)}
                            className={`inline-flex items-center justify-center gap-1 h-8 sm:h-9 w-8 sm:w-auto sm:px-2.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer shrink-0 whitespace-nowrap ${
                                isMonthLocked 
                                    ? 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 hover:bg-rose-100' 
                                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-700'
                            }`}
                            title={isMonthLocked ? 'Mes bloqueado (clic para desbloquear)' : 'Mes abierto (clic para bloquear)'}
                        >
                            {isMonthLocked ? (
                                <>
                                    <Lock className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                                    <span className="hidden sm:inline">Bloqueado</span>
                                </>
                            ) : (
                                <>
                                    <Unlock className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                                    <span className="hidden sm:inline">Abierto</span>
                                </>
                            )}
                        </button>
                    )}
                </div>
            </div>

            {/* Create Group Form inline */}
            {isCreating && !isReadOnly && !disableGroupSelect && (
                <div className="p-2.5 bg-slate-50 dark:bg-slate-800/70 rounded-xl border border-slate-300 dark:border-slate-700 flex flex-col sm:flex-row gap-2 items-stretch sm:items-center animate-in fade-in duration-150">
                    <input 
                        autoFocus 
                        type="text" 
                        placeholder="Nombre del nuevo grupo..." 
                        value={newGroupName} 
                        onChange={(e) => setNewGroupName(e.target.value)} 
                        className="ds-input flex-1 h-9 min-h-9 px-3 text-xs" 
                    />
                    <button 
                        type="button"
                        onClick={onCreateGroup} 
                        disabled={!newGroupName.trim()}
                        className="ds-btn-primary h-9 px-4 text-xs font-bold disabled:opacity-50"
                    >
                        Crear Grupo
                    </button>
                </div>
            )}
        </div>
    );
};

export default ControlPanel;
