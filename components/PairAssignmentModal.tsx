import React, { useState, useEffect } from 'react';
import CustomSelect from './CustomSelect';
import { Users, X, ArrowUpDown, RotateCcw } from 'lucide-react';

interface PairAssignmentModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSave: (encargado: string, ayudante: string) => void;
    initialEncargado: string;
    initialAyudante: string;
    options: any[];
    historyProvider: any;
    title?: string;
    tableName?: string;
    onParticipantUpdated?: () => void;
}

const PairAssignmentModal: React.FC<PairAssignmentModalProps> = ({
    isOpen, onClose, onSave, initialEncargado, initialAyudante, options, historyProvider, title = "Asignar Participantes", tableName, onParticipantUpdated
}) => {
    const [encargado, setEncargado] = useState(initialEncargado);
    const [ayudante, setAyudante] = useState(initialAyudante);

    useEffect(() => {
        if (isOpen) {
            setEncargado(initialEncargado);
            setAyudante(initialAyudante);
        }
    }, [isOpen, initialEncargado, initialAyudante]);

    if (!isOpen) return null;

    const handleSwap = () => {
        const temp = encargado;
        setEncargado(ayudante);
        setAyudante(temp);
    };

    const handleClear = () => {
        setEncargado('');
        setAyudante('');
    };

    return (
        <div
            className="fixed inset-0 z-[10000] flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm"
            onClick={onClose}
        >
            <div
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-md shadow-2xl overflow-hidden text-slate-900 dark:text-slate-100"
                onClick={e => e.stopPropagation()}
                role="dialog"
                aria-modal="true"
                aria-label={title}
            >
                <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/70 dark:bg-slate-900">
                    <div className="flex items-center gap-2.5 min-w-0">
                        <Users className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                        <h3 className="m-0 text-base font-bold text-slate-900 dark:text-white truncate">{title}</h3>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                        aria-label="Cerrar"
                    >
                        <X className="w-4 h-4" />
                    </button>
                </div>
                
                <div className="p-5 space-y-4">
                    <div>
                        <label className="ds-label">Encargado</label>
                        <CustomSelect 
                            options={options} 
                            value={encargado} 
                            onChange={setEncargado} 
                            historyProvider={historyProvider} 
                            tableName={tableName}
                            onParticipantUpdated={onParticipantUpdated}
                        />
                    </div>

                    <div className="flex items-center justify-end gap-2">
                        {(encargado || ayudante) && (
                            <button
                                type="button"
                                onClick={handleSwap}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 transition-colors cursor-pointer"
                            >
                                <ArrowUpDown className="w-3.5 h-3.5" />
                                <span>Intercambiar roles</span>
                            </button>
                        )}
                        {(encargado || ayudante) && (
                            <button
                                type="button"
                                onClick={handleClear}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                            >
                                <RotateCcw className="w-3.5 h-3.5" />
                                <span>Limpiar</span>
                            </button>
                        )}
                    </div>

                    <div>
                        <label className="ds-label">Ayudante</label>
                        <CustomSelect 
                            options={options} 
                            value={ayudante} 
                            onChange={setAyudante} 
                            historyProvider={historyProvider} 
                            tableName={tableName}
                            onParticipantUpdated={onParticipantUpdated}
                        />
                    </div>
                </div>

                <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/80 flex gap-2.5">
                    <button 
                        type="button"
                        onClick={onClose}
                        className="ds-btn-secondary flex-1 py-2.5 text-sm"
                    >
                        Cancelar
                    </button>
                    <button 
                        type="button"
                        onClick={() => {
                            onSave(encargado, ayudante);
                            onClose();
                        }}
                        className="ds-btn-primary flex-1 py-2.5 text-sm"
                    >
                        Guardar
                    </button>
                </div>
            </div>
        </div>
    );
};

export default PairAssignmentModal;
