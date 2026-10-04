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
        <div className="flex flex-col gap-1.5 w-full">
            <div className="grid grid-cols-2 gap-2">
                {/* Group Selector */}
                <div className="flex flex-col min-w-0">
                    <div className="flex items-center justify-between h-4 mb-1">
                        <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-300 truncate">
                            Grupo
                        </label>
                        {!isReadOnly && !disableGroupSelect && (
                            <button 
                                type="button"
                                onClick={() => setIsCreating(!isCreating)} 
                                className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded text-[10px] font-bold bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-300 border border-blue-200 dark:border-blue-800 hover:bg-blue-100 dark:hover:bg-blue-900/50 transition-colors cursor-pointer shrink-0"
                                title="Crear nuevo grupo"
                            >
                                {isCreating ? (
                                    <>
                                        <X className="w-2.5 h-2.5" />
                                        <span>Cerrar</span>
                                    </>
                                ) : (
                                    <>
                                        <Plus className="w-2.5 h-2.5" />
                                        <span>+ Nuevo</span>
                                    </>
                                )}
                            </button>
                        )}
                    </div>

                    {disableGroupSelect ? (
                        <div className="h-8 px-2.5 rounded-md flex items-center font-bold text-xs text-slate-800 dark:text-slate-100 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 truncate">
                            <Lock className="w-3 h-3 text-amber-600 dark:text-amber-400 mr-1.5 shrink-0" />
                            <span className="truncate">{selectedGroup?.nombre || 'Cargando...'}</span>
                        </div>
                    ) : (
                        <div className="relative">
                            <select 
                                value={selectedGroupId !== null && selectedGroupId !== undefined ? String(selectedGroupId) : ''} 
                                onChange={(e) => onGroupChange(Number(e.target.value))} 
                                className="group-month-select w-full h-8 pl-2.5 pr-7 py-0 rounded-md text-xs font-bold cursor-pointer appearance-none truncate bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-600 text-slate-900 dark:text-white outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500 shadow-2xs"
                                style={{
                                    paddingTop: 0,
                                    paddingBottom: 0,
                                    lineHeight: '30px',
                                    height: '32px'
                                }}
                            >
                                <option value="" disabled className="bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400">
                                    Seleccionar grupo...
                                </option>
                                {groups.map(g => (
                                    <option 
                                        key={g.id} 
                                        value={String(g.id)} 
                                        className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 font-semibold"
                                        style={{ backgroundColor: '#0f172a', color: '#ffffff' }}
                                    >
                                        {g.nombre}
                                    </option>
                                ))}
                            </select>
                            <div className="absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400 dark:text-slate-300">
                                <ChevronDown className="w-3.5 h-3.5" />
                            </div>
                        </div>
                    )}
                </div>

                {/* Month Selector */}
                <div className="flex flex-col min-w-0">
                    <div className="flex items-center justify-between h-4 mb-1">
                        <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-300 truncate">
                            Mes
                        </label>
                        {!isReadOnly && onToggleLock && selectedGroupId && (
                            <button
                                type="button"
                                onClick={() => onToggleLock(!isMonthLocked)}
                                className={`inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded text-[10px] font-bold transition-colors cursor-pointer shrink-0 ${
                                    isMonthLocked 
                                        ? 'bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-300 border border-rose-200 dark:border-rose-800 hover:bg-rose-100' 
                                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-700'
                                }`}
                                title={isMonthLocked ? "Desbloquear mes" : "Bloquear mes"}
                            >
                                {isMonthLocked ? (
                                    <>
                                        <Lock className="w-2.5 h-2.5 text-rose-500 shrink-0" />
                                        <span>Bloqueado</span>
                                    </>
                                ) : (
                                    <>
                                        <Unlock className="w-2.5 h-2.5 text-emerald-500 shrink-0" />
                                        <span>Abierto</span>
                                    </>
                                )}
                            </button>
                        )}
                    </div>
                    
                    <div className="relative">
                        <select 
                            value={currentMonth || ''} 
                            onChange={(e) => onMonthChange(e.target.value)} 
                            className="group-month-select w-full h-8 pl-2.5 pr-7 py-0 rounded-md text-xs font-bold cursor-pointer appearance-none truncate bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-600 text-slate-900 dark:text-white outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500 shadow-2xs"
                            style={{
                                paddingTop: 0,
                                paddingBottom: 0,
                                lineHeight: '30px',
                                height: '32px'
                            }}
                        >
                            {monthOptions.map((m, idx) => (
                                <option 
                                    key={`${m.value}-${idx}`} 
                                    value={m.value} 
                                    className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 font-semibold"
                                    style={{ backgroundColor: '#0f172a', color: '#ffffff' }}
                                >
                                    {m.label}
                                </option>
                            ))}
                        </select>
                        <div className="absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400 dark:text-slate-300">
                            <ChevronDown className="w-3.5 h-3.5" />
                        </div>
                    </div>
                </div>
            </div>

            {/* Create Group Form inline */}
            {isCreating && !isReadOnly && !disableGroupSelect && (
                <div className="p-2 bg-blue-50 dark:bg-blue-950/50 rounded-md border border-blue-200 dark:border-blue-800 flex gap-1.5 items-center animate-in fade-in duration-150">
                    <input 
                        autoFocus 
                        type="text" 
                        placeholder="Nombre del nuevo grupo..." 
                        value={newGroupName} 
                        onChange={(e) => setNewGroupName(e.target.value)} 
                        className="flex-1 h-7.5 px-2.5 rounded text-xs bg-white dark:bg-slate-900 border border-blue-300 dark:border-blue-700 text-slate-900 dark:text-white outline-none focus:ring-1 focus:ring-blue-500" 
                    />
                    <button 
                        type="button"
                        onClick={onCreateGroup} 
                        disabled={!newGroupName.trim()}
                        className="h-7.5 px-2.5 rounded text-xs font-bold bg-[#1e3a8a] hover:bg-blue-900 text-white disabled:opacity-50 transition-colors cursor-pointer"
                    >
                        Crear
                    </button>
                </div>
            )}
        </div>
    );
};

export default ControlPanel;
