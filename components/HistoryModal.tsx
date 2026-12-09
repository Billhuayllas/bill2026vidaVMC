import React, { useState } from 'react';
import { getFridayFromWeekId } from '../lib/utils';
import { Search, X, History } from 'lucide-react';

type HistoryEntry = {
    date: string;
    description: string;
};

type PersonHistory = {
    mostRecent: string;
    assignments: HistoryEntry[];
};

type AssignmentHistory = Map<string, PersonHistory>;

interface HistoryModalProps {
    isOpen: boolean;
    onClose: () => void;
    history: AssignmentHistory;
}

const HistoryModal: React.FC<HistoryModalProps> = ({ isOpen, onClose, history }) => {
    const [searchTerm, setSearchTerm] = useState('');

    if (!isOpen) return null;

    const historyArray = Array.from(history.entries()).map(([name, data]) => ({
        name,
        ...data
    }));

    const filteredHistory = historyArray.filter(person => 
        person.name.toLowerCase().includes(searchTerm.toLowerCase())
    ).sort((a, b) => {
        const dateComparison = a.mostRecent.localeCompare(b.mostRecent);
        if (dateComparison !== 0) return dateComparison;
        return a.name.localeCompare(b.name);
    });

    return (
        <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center z-[10000] p-4"
            onClick={onClose}
        >
            <div
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl w-full max-w-4xl max-h-[88vh] flex flex-col overflow-hidden"
                onClick={e => e.stopPropagation()}
            >
                <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex justify-between items-center bg-slate-50 dark:bg-slate-900">
                    <div className="flex items-center gap-2.5">
                        <History className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                        <h2 className="text-lg font-bold text-slate-900 dark:text-white m-0">Historial de Asignaciones</h2>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                        aria-label="Cerrar"
                    >
                        <X className="w-5 h-5" />
                    </button>
                </div>
                
                <div className="p-4 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                    <div className="relative flex items-center">
                        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 pointer-events-none" />
                        <input
                            type="text"
                            placeholder="Buscar participante..."
                            className="ds-input pl-10 pr-9"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                        {searchTerm && (
                            <button
                                type="button"
                                onClick={() => setSearchTerm('')}
                                className="absolute right-2.5 p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                                aria-label="Limpiar búsqueda"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        )}
                    </div>
                </div>

                <div className="flex-1 overflow-auto p-5 bg-slate-50 dark:bg-slate-950/60">
                    <div className="space-y-4">
                        {filteredHistory.length === 0 ? (
                            <p className="text-center text-sm text-slate-500 dark:text-slate-400 py-10">
                                No se encontraron participantes.
                            </p>
                        ) : (
                            filteredHistory.map(person => (
                                <div key={person.name} className="ds-card overflow-hidden">
                                    <div className="bg-slate-50 dark:bg-slate-800/80 px-4 py-3 border-b border-slate-200 dark:border-slate-700/80 flex flex-wrap justify-between items-center gap-2">
                                        <h3 className="font-bold text-slate-900 dark:text-white text-sm m-0">{person.name}</h3>
                                        <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                                            Última asignación: {person.mostRecent !== '0000-00-00' ? getFridayFromWeekId(person.mostRecent, 'short') : 'Ninguna'}
                                        </span>
                                    </div>
                                    <div>
                                        {person.assignments.length > 0 ? (
                                            <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-800 tabular-nums">
                                                <thead className="bg-white dark:bg-slate-900">
                                                    <tr>
                                                        <th className="px-4 py-2 text-left text-xs font-semibold text-slate-500 dark:text-slate-400 w-32">Fecha</th>
                                                        <th className="px-4 py-2 text-left text-xs font-semibold text-slate-500 dark:text-slate-400">Asignación</th>
                                                    </tr>
                                                </thead>
                                                <tbody className="bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800">
                                                    {person.assignments.map((assignment, idx) => (
                                                        <tr key={idx} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                                                            <td className="px-4 py-2 whitespace-nowrap text-xs sm:text-sm text-slate-900 dark:text-slate-100 font-semibold">
                                                                {getFridayFromWeekId(assignment.date, 'short')}
                                                            </td>
                                                            <td className="px-4 py-2 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                                                                {assignment.description}
                                                            </td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        ) : (
                                            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 p-4 m-0">No hay historial de asignaciones.</p>
                                        )}
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default HistoryModal;
