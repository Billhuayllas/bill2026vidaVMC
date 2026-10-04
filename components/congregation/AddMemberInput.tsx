import React from 'react';
import { Publisher } from './types';
import { getAvatarColor } from './utils';
import { X, UserPlus, Plus } from 'lucide-react';

interface AddMemberInputProps {
    searchTerm: string;
    onSearchChange: (v: string) => void;
    showSuggestions: boolean;
    filteredSuggestions: Publisher[];
    onAdd: (name: string) => void;
    setShowSuggestions: (v: boolean) => void;
    filteredMembersCount: number;
}

const AddMemberInput: React.FC<AddMemberInputProps> = ({ 
    searchTerm, 
    onSearchChange, 
    showSuggestions, 
    filteredSuggestions, 
    onAdd, 
    setShowSuggestions, 
    filteredMembersCount 
}) => {
    const shouldShowSuggestions = showSuggestions && searchTerm && filteredSuggestions.length > 0 && filteredMembersCount === 0;

    return (
        <div className="relative w-full">
            <div className="flex items-center justify-between mb-1">
                <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-300">
                    Buscar en el grupo
                </label>
            </div>
            <div className="relative flex items-center">
                <input 
                    type="text" 
                    value={searchTerm} 
                    onChange={(e) => { 
                        onSearchChange(e.target.value); 
                        setShowSuggestions(true); 
                    }} 
                    placeholder="Buscar publicador por nombre..." 
                    className="w-full h-8 px-2.5 pr-7 rounded-md text-xs bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-400 outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500 transition-all font-medium shadow-2xs"
                />
                {searchTerm && (
                    <button
                        type="button"
                        onClick={() => onSearchChange('')}
                        className="absolute right-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-0.5 cursor-pointer"
                        title="Limpiar búsqueda"
                    >
                        <X className="w-3.5 h-3.5" />
                    </button>
                )}
            </div>

            {shouldShowSuggestions && (
                <div className="absolute top-[calc(100%+4px)] left-0 right-0 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg shadow-xl z-50 overflow-hidden flex flex-col divide-y divide-slate-100 dark:divide-slate-800 animate-in fade-in slide-in-from-top-1 duration-150">
                    <div className="px-2.5 py-1.5 bg-slate-50 dark:bg-slate-800 text-[10px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider flex items-center gap-1.5 border-b border-slate-200 dark:border-slate-800">
                        <UserPlus className="w-3 h-3 text-blue-600 dark:text-blue-400" />
                        <span>Publicadores de la congregación (Agregar)</span>
                    </div>
                    <div className="max-h-52 overflow-y-auto">
                        {filteredSuggestions.map(p => (
                            <div 
                                key={p.id} 
                                onClick={() => { 
                                    onAdd(p.nombre); 
                                    setShowSuggestions(false); 
                                }} 
                                className="px-2.5 py-2 hover:bg-blue-50/50 dark:hover:bg-slate-800/80 cursor-pointer flex items-center justify-between gap-2 transition-colors"
                            >
                                <div className="flex items-center gap-2 min-w-0">
                                    <div 
                                        style={{ backgroundColor: getAvatarColor(p.nombre) }} 
                                        className="w-6 h-6 rounded-full flex items-center justify-center text-white font-bold text-[10px] shrink-0"
                                    >
                                        {p.nombre.charAt(0)}
                                    </div>
                                    <div className="flex flex-col min-w-0">
                                        <span className="font-bold text-slate-800 dark:text-slate-100 text-xs truncate">
                                            {p.nombre_completo || p.nombre}
                                        </span>
                                        {p.rol && (
                                            <span className="text-[10px] text-slate-400 dark:text-slate-400 truncate">
                                                {p.rol}
                                            </span>
                                        )}
                                    </div>
                                </div>
                                <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800/70 px-1.5 py-0.5 rounded shrink-0">
                                    <Plus className="w-2.5 h-2.5" /> Añadir
                                </span>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
};

export default AddMemberInput;
