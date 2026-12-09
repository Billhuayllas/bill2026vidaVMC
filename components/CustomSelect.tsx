import React, { useState, useEffect, useRef, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { getFridayFromWeekId } from '../lib/utils';
import { supabase } from '../lib/supabase';
import { useCongregation } from '../lib/CongregationContext';
import { Search, X, ChevronDown, Check, Users, Trash2, Keyboard, Clock } from 'lucide-react';

type Option = {
    id?: number;
    nombre: string;
    genero?: string;
};

type HistoryEntry = {
    date: string;
    description: string;
};

type PersonHistory = {
    mostRecent: string;
    assignments: HistoryEntry[];
};

type AssignmentHistory = Map<string, PersonHistory>;

interface CustomSelectProps {
    options: Option[];
    value: string;
    onChange: (value: string) => void;
    historyProvider?: AssignmentHistory;
    tableName?: string;
    onParticipantUpdated?: () => void;
}

const CustomSelect: React.FC<CustomSelectProps> = ({ options, value, onChange, historyProvider, tableName, onParticipantUpdated }) => {
    const { currentCongregation } = useCongregation();
    const [isOpen, setIsOpen] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const [genderFilter, setGenderFilter] = useState<'Todos' | 'Hombre' | 'Mujer'>(
        (localStorage.getItem('customSelectGenderFilter') as 'Todos' | 'Hombre' | 'Mujer') || 'Todos'
    );
    const [highlightedIndex, setHighlightedIndex] = useState(-1);
    const [contextMenu, setContextMenu] = useState<{ x: number, y: number, option: Option } | null>(null);
    const [isMultiSelectMode, setIsMultiSelectMode] = useState(false);
    const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
    const searchInputRef = useRef<HTMLInputElement>(null);
    const listRef = useRef<HTMLUListElement>(null);

    const [confirmDelete, setConfirmDelete] = useState<Option | null>(null);

    useEffect(() => {
        localStorage.setItem('customSelectGenderFilter', genderFilter);
    }, [genderFilter]);

    const sortedOptions = useMemo(() => {
        if (!historyProvider) {
            return [...options].sort((a, b) => a.nombre.localeCompare(b.nombre));
        }
        return [...options].sort((a, b) => {
            const historyA = historyProvider.get(a.nombre);
            const dateA = historyA ? historyA.mostRecent : '0000-00-00';
            const historyB = historyProvider.get(b.nombre);
            const dateB = historyB ? historyB.mostRecent : '0000-00-00';
            
            const dateComparison = dateA.localeCompare(dateB);
            if (dateComparison !== 0) {
                return dateComparison; // oldest first
            }
            return a.nombre.localeCompare(b.nombre);
        });
    }, [options, historyProvider]);
    
    const filteredOptions = useMemo(() => {
        let filtered = sortedOptions;
        
        if (genderFilter !== 'Todos') {
            filtered = filtered.filter(opt => opt.genero === genderFilter);
        }
        
        if (searchTerm) {
            filtered = filtered.filter(opt => opt.nombre.toLowerCase().includes(searchTerm.toLowerCase()));
        }
        
        return filtered;
    }, [sortedOptions, searchTerm, genderFilter]);

    const allOptionsWithPlaceholder = useMemo(() => [{ nombre: '-- Asignar --' }, ...filteredOptions], [filteredOptions]);

    useEffect(() => {
        if (isOpen) {
            setHighlightedIndex(0); 
            setTimeout(() => searchInputRef.current?.focus(), 50);
        } else {
            setSearchTerm('');
            setContextMenu(null);
            setIsMultiSelectMode(false);
            setSelectedIds(new Set());
        }
    }, [isOpen]);

    useEffect(() => {
        if (highlightedIndex < 0 || !listRef.current) return;
        const optionElement = listRef.current.querySelector(`li:nth-child(${highlightedIndex + 1})`) as HTMLLIElement;
        if (optionElement) {
            optionElement.scrollIntoView({ block: 'nearest' });
        }
    }, [highlightedIndex]);

    const handleKeyDown = (e: React.KeyboardEvent) => {
        switch (e.key) {
            case 'Escape':
                e.stopPropagation();
                setIsOpen(false);
                break;
            case 'Enter':
                e.preventDefault();
                e.stopPropagation();
                if (highlightedIndex >= 0 && highlightedIndex < allOptionsWithPlaceholder.length) {
                    selectOption(allOptionsWithPlaceholder[highlightedIndex]);
                }
                break;
            case 'ArrowDown':
                e.preventDefault();
                e.stopPropagation();
                setHighlightedIndex(prev => (prev + 1) % allOptionsWithPlaceholder.length);
                break;
            case 'ArrowUp':
                e.preventDefault();
                e.stopPropagation();
                setHighlightedIndex(prev => (prev - 1 + allOptionsWithPlaceholder.length) % allOptionsWithPlaceholder.length);
                break;
        }
    };
    
    const selectOption = (option: { nombre: string }) => {
        const newValue = option.nombre === '-- Asignar --' ? '' : option.nombre;
        onChange(newValue);
        setIsOpen(false);
    };

    const handleContextMenu = (e: React.MouseEvent, option: Option) => {
        if (option.nombre === '-- Asignar --' || !tableName) return;
        e.preventDefault();
        console.log("Context menu opened for:", option);
        setContextMenu({ x: e.clientX, y: e.clientY, option });
    };

    const handleUpdateGender = async (option: Option, newGender: string) => {
        if (!tableName || !option.id) return;
        const { error } = await supabase.from(tableName).update({ genero: newGender }).eq('id', option.id);
        if (!error) {
            if (onParticipantUpdated) onParticipantUpdated();
        }
        setContextMenu(null);
    };

    const handleDeleteParticipant = (option: Option) => {
        if (!tableName || !option.id) return;
        setConfirmDelete(option);
        setContextMenu(null);
    };

    const confirmAndDelete = async () => {
        if (!tableName || !confirmDelete?.id) return;
        const { error } = await supabase.from(tableName).delete().eq('id', confirmDelete.id);
        if (!error) {
            if (onParticipantUpdated) onParticipantUpdated();
        } else {
            console.error("Error deleting participant:", error);
        }
        setConfirmDelete(null);
    };


    const modalContent = isOpen ? (
        <div
            className="fixed inset-0 z-[10005] flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm"
            onClick={() => setIsOpen(false)}
        >
            <div
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl w-full max-w-lg max-h-[85vh] flex flex-col overflow-hidden text-slate-900 dark:text-slate-100"
                onClick={e => { e.stopPropagation(); setContextMenu(null); }}
                role="dialog"
                aria-modal="true"
                aria-label="Seleccionar Participante"
            >
                <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/70 dark:bg-slate-900">
                    <div className="flex items-center gap-2.5">
                        <Users className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                        <h3 className="m-0 text-base font-bold text-slate-900 dark:text-white">
                            Seleccionar Participante
                        </h3>
                    </div>
                    <button
                        type="button"
                        onClick={() => setIsOpen(false)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                        aria-label="Cerrar"
                    >
                        <X className="w-4 h-4" />
                    </button>
                </div>
                
                <div className="p-4 border-b border-slate-200 dark:border-slate-800 space-y-3 bg-white dark:bg-slate-900">
                    <div className="relative flex items-center">
                        <Search className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
                        <input
                            ref={searchInputRef}
                            type="text"
                            placeholder="Buscar participante por nombre..."
                            value={searchTerm}
                            onChange={e => setSearchTerm(e.target.value)}
                            onKeyDown={handleKeyDown}
                            className="ds-input pl-9 pr-9 h-10"
                        />
                        {searchTerm && (
                            <button
                                type="button"
                                onClick={() => setSearchTerm('')}
                                className="absolute right-2.5 p-1 rounded-md text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                                aria-label="Limpiar búsqueda"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        )}
                    </div>
                    
                    <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700/80">
                        {(['Todos', 'Hombre', 'Mujer'] as const).map(filterOption => {
                            const active = genderFilter === filterOption;
                            const label = filterOption === 'Todos' ? 'Todos' : filterOption === 'Hombre' ? 'Hombres' : 'Mujeres';
                            return (
                                <button
                                    key={filterOption}
                                    type="button"
                                    onClick={() => setGenderFilter(filterOption)}
                                    className={`py-1.5 px-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                                        active
                                            ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-sm font-bold'
                                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                                    }`}
                                >
                                    {label}
                                </button>
                            );
                        })}
                    </div>
                </div>
                
                <ul
                    ref={listRef}
                    className="flex-1 overflow-y-auto p-0 m-0 list-none divide-y divide-slate-100 dark:divide-slate-800/80 bg-white dark:bg-slate-900"
                >
                    {searchTerm && !filteredOptions.some(o => o.nombre.toLowerCase() === searchTerm.toLowerCase()) && (
                        <li
                            onClick={() => {
                                onChange(searchTerm.trim());
                                setIsOpen(false);
                            }}
                            className={`px-4 py-3 cursor-pointer flex items-center justify-between gap-3 transition-colors ${
                                highlightedIndex === -1 ? 'bg-blue-50 dark:bg-blue-950/40' : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'
                            }`}
                        >
                            <div className="flex items-center gap-2.5 min-w-0 text-blue-600 dark:text-blue-400 font-semibold text-sm">
                                <Keyboard className="w-4 h-4 shrink-0" />
                                <span className="truncate">Usar manual: "{searchTerm}"</span>
                            </div>
                            {tableName && currentCongregation && (
                                <button
                                    type="button"
                                    onClick={async (e) => {
                                        e.stopPropagation();
                                        const { error } = await supabase.from(tableName).insert([{ 
                                            nombre: searchTerm.trim(), 
                                            congregation_id: currentCongregation.id 
                                        }]);
                                        if (!error) {
                                            if (onParticipantUpdated) onParticipantUpdated();
                                            onChange(searchTerm.trim());
                                            setIsOpen(false);
                                        }
                                    }}
                                    className="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shrink-0 cursor-pointer"
                                >
                                    Registrar
                                </button>
                            )}
                        </li>
                    )}

                    {allOptionsWithPlaceholder.map((opt, index) => {
                        const isPlaceholder = opt.nombre === '-- Asignar --';
                        const history = isPlaceholder ? null : historyProvider?.get(opt.nombre);
                        const lastAssignment = history?.assignments?.[0];
                        const historyText = lastAssignment ? `Última: ${getFridayFromWeekId(lastAssignment.date, 'short')} · ${lastAssignment.description}` : '';
                        const isSelectedMulti = isMultiSelectMode && opt.id && selectedIds.has(opt.id);
                        const isCurrentValue = !isPlaceholder && value === opt.nombre;

                        return (
                            <li
                                key={isPlaceholder ? 'placeholder' : `${opt.id || opt.nombre}-${index}`}
                                onClick={() => {
                                    if (isMultiSelectMode && !isPlaceholder && opt.id) {
                                        setSelectedIds(prev => {
                                            const newSet = new Set(prev);
                                            if (newSet.has(opt.id!)) newSet.delete(opt.id!);
                                            else newSet.add(opt.id!);
                                            return newSet;
                                        });
                                    } else if (!isMultiSelectMode) {
                                        selectOption(opt);
                                    }
                                }}
                                onContextMenu={(e) => handleContextMenu(e, opt as Option)}
                                onMouseEnter={() => setHighlightedIndex(index)}
                                className={`px-4 py-3 cursor-pointer transition-colors flex items-center justify-between gap-3 ${
                                    isSelectedMulti
                                        ? 'bg-indigo-50 dark:bg-indigo-950/50'
                                        : highlightedIndex === index
                                        ? 'bg-blue-50/80 dark:bg-blue-950/30'
                                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                                }`}
                            >
                                <div className="flex items-center gap-3 min-w-0">
                                    {isMultiSelectMode && !isPlaceholder && (
                                        <input
                                            type="checkbox"
                                            checked={opt.id ? selectedIds.has(opt.id) : false}
                                            readOnly
                                            className="w-4 h-4 rounded accent-blue-600 shrink-0"
                                        />
                                    )}
                                    <div className="min-w-0">
                                        <span className={`block text-sm truncate ${isPlaceholder ? 'text-slate-500 dark:text-slate-400 font-semibold italic' : 'font-semibold text-slate-900 dark:text-slate-100'}`}>
                                            {opt.nombre}
                                        </span>
                                        {historyText && (
                                            <span className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                                                <Clock className="w-3 h-3 shrink-0 text-slate-400" />
                                                <span className="truncate">{historyText}</span>
                                            </span>
                                        )}
                                    </div>
                                </div>
                                {isCurrentValue && <Check className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />}
                            </li>
                        );
                    })}
                </ul>
                
                {contextMenu && (
                    <div 
                        onClick={e => e.stopPropagation()}
                        style={{ top: `${contextMenu.y}px`, left: `${contextMenu.x}px` }}
                        className="fixed z-[10006] min-w-[210px] py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl text-slate-800 dark:text-slate-100"
                    >
                        <div className="px-3.5 py-2 border-b border-slate-200 dark:border-slate-800 font-bold text-xs text-slate-500 dark:text-slate-400 truncate">
                            {contextMenu.option.nombre}
                        </div>
                        {tableName === 'publicadores' && (
                            <>
                                <button 
                                    type="button"
                                    onClick={() => handleUpdateGender(contextMenu.option, 'Hombre')}
                                    className="w-full px-3.5 py-2 text-left text-xs sm:text-sm font-medium hover:bg-blue-50 dark:hover:bg-blue-950/40 flex items-center gap-2 cursor-pointer"
                                >
                                    <Check className={`w-3.5 h-3.5 ${contextMenu.option.genero === 'Hombre' ? 'text-blue-600 opacity-100' : 'opacity-0'}`} />
                                    <span>Cambiar a Hombre</span>
                                </button>
                                <button 
                                    type="button"
                                    onClick={() => handleUpdateGender(contextMenu.option, 'Mujer')}
                                    className="w-full px-3.5 py-2 text-left text-xs sm:text-sm font-medium hover:bg-blue-50 dark:hover:bg-blue-950/40 flex items-center gap-2 cursor-pointer"
                                >
                                    <Check className={`w-3.5 h-3.5 ${contextMenu.option.genero === 'Mujer' ? 'text-pink-600 opacity-100' : 'opacity-0'}`} />
                                    <span>Cambiar a Mujer</span>
                                </button>
                                <button 
                                    type="button"
                                    onClick={() => {
                                        setIsMultiSelectMode(true);
                                        setSelectedIds(new Set(contextMenu.option.id ? [contextMenu.option.id] : []));
                                        setContextMenu(null);
                                    }}
                                    className="w-full px-3.5 py-2 text-left text-xs sm:text-sm font-medium hover:bg-blue-50 dark:hover:bg-blue-950/40 flex items-center gap-2 cursor-pointer"
                                >
                                    <Users className="w-3.5 h-3.5 text-slate-400" />
                                    <span>Seleccionar varios...</span>
                                </button>
                                <div className="h-px bg-slate-200 dark:bg-slate-800 my-1" />
                            </>
                        )}
                        <button 
                            type="button"
                            onClick={() => handleDeleteParticipant(contextMenu.option)}
                            className="w-full px-3.5 py-2 text-left text-xs sm:text-sm font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center gap-2 cursor-pointer"
                        >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Dar de baja por inactividad</span>
                        </button>
                    </div>
                )}
                
                {isMultiSelectMode && (
                    <div className="p-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 flex flex-wrap gap-2">
                        <button 
                            type="button"
                            onClick={async () => {
                                if (selectedIds.size === 0) return;
                                const { error } = await supabase.from(tableName!).update({ genero: 'Mujer' }).in('id', Array.from(selectedIds));
                                if (!error && onParticipantUpdated) onParticipantUpdated();
                                setIsMultiSelectMode(false);
                                setSelectedIds(new Set());
                            }}
                            className="flex-1 py-2 px-3 rounded-xl bg-pink-600 hover:bg-pink-700 text-white text-xs font-bold cursor-pointer"
                        >
                            Convertir a Mujeres
                        </button>
                        <button 
                            type="button"
                            onClick={async () => {
                                if (selectedIds.size === 0) return;
                                const { error } = await supabase.from(tableName!).update({ genero: 'Hombre' }).in('id', Array.from(selectedIds));
                                if (!error && onParticipantUpdated) onParticipantUpdated();
                                setIsMultiSelectMode(false);
                                setSelectedIds(new Set());
                            }}
                            className="flex-1 py-2 px-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer"
                        >
                            Convertir a Hombres
                        </button>
                        <button 
                            type="button"
                            onClick={() => {
                                setIsMultiSelectMode(false);
                                setSelectedIds(new Set());
                            }}
                            className="ds-btn-secondary py-2 px-3 text-xs"
                        >
                            Cancelar
                        </button>
                    </div>
                )}

                {confirmDelete && (
                    <div
                        className="fixed inset-0 z-[10007] flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm"
                        onClick={(e) => { e.stopPropagation(); setConfirmDelete(null); }}
                    >
                        <div
                            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 rounded-2xl max-w-sm w-full text-center shadow-2xl space-y-4"
                            onClick={e => e.stopPropagation()}
                        >
                            <h4 className="m-0 text-base font-bold text-slate-900 dark:text-white">Confirmar baja</h4>
                            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 m-0">
                                ¿Seguro que desea dar de baja por inactividad a <strong className="text-slate-900 dark:text-white">{confirmDelete.nombre}</strong>?
                            </p>
                            <div className="flex gap-2.5 pt-1">
                                <button 
                                    type="button"
                                    onClick={() => setConfirmDelete(null)}
                                    className="ds-btn-secondary flex-1 py-2 text-xs"
                                >
                                    Cancelar
                                </button>
                                <button 
                                    type="button"
                                    onClick={confirmAndDelete}
                                    className="flex-1 py-2 px-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
                                >
                                    Dar de baja
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    ) : null;

    return (
        <div className={`custom-select-container ${isOpen ? 'open' : ''}`} onKeyDown={handleKeyDown}>
            <button
                type="button"
                className="w-full min-h-[34px] px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800/90 hover:bg-white dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-blue-500 dark:hover:border-blue-400 text-slate-800 dark:text-slate-100 text-xs sm:text-sm font-medium flex items-center justify-between gap-2 transition-colors cursor-pointer text-left"
                onClick={() => setIsOpen(true)}
                aria-haspopup="dialog"
                aria-expanded={isOpen}
            >
                <span className={`truncate ${!value ? 'text-slate-400 dark:text-slate-500' : 'text-slate-900 dark:text-slate-100 font-semibold'}`}>
                    {value || '-- Asignar --'}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            </button>
            {isOpen && createPortal(modalContent, document.body)}
        </div>
    );
};

export default CustomSelect;
