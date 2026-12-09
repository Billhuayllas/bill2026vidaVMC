import React from 'react';
import { FileText, PieChart, Contact, Loader2 } from 'lucide-react';

interface ActionButtonsProps {
    onSharePDF: () => void;
    onShowDirectory: () => void;
    onShowSummary: () => void;
    isSharing: boolean;
}

const ActionButtons: React.FC<ActionButtonsProps> = ({ onSharePDF, onShowDirectory, onShowSummary, isSharing }) => (
    <div className="flex items-center gap-1.5 w-full sm:w-auto">
        <button 
            type="button"
            onClick={onSharePDF} 
            disabled={isSharing} 
            className="flex-1 sm:flex-initial h-8 px-2.5 rounded-lg text-[11px] font-bold inline-flex items-center justify-center gap-1.5 bg-rose-50/90 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-900/50 border border-rose-200 dark:border-rose-800/60 transition-all active:scale-95 disabled:opacity-50 cursor-pointer shadow-sm"
            title="Generar vista previa y reporte en PDF"
        >
            {isSharing ? <Loader2 className="w-3.5 h-3.5 animate-spin text-rose-500 shrink-0" /> : <FileText className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400 shrink-0" />}
            <span className="truncate">PDF (A4)</span>
        </button>
        <button 
            type="button"
            onClick={onShowSummary} 
            className="flex-1 sm:flex-initial h-8 px-2.5 rounded-lg text-[11px] font-bold inline-flex items-center justify-center gap-1.5 bg-emerald-50/90 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 border border-emerald-200 dark:border-emerald-800/60 transition-all active:scale-95 cursor-pointer shadow-sm"
            title="Ver resumen y balance de actividad del grupo"
        >
            <PieChart className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span className="truncate">Resumen</span>
        </button>
        <button 
            type="button"
            onClick={onShowDirectory} 
            className="flex-1 sm:flex-initial h-8 px-2.5 rounded-lg text-[11px] font-bold inline-flex items-center justify-center gap-1.5 bg-blue-50/90 dark:bg-blue-950/40 text-[#1e3a8a] dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/50 border border-blue-200 dark:border-blue-800/60 transition-all active:scale-95 cursor-pointer shadow-sm"
            title="Directorio telefónico y contactos de emergencia"
        >
            <Contact className="w-3.5 h-3.5 text-[#1e3a8a] dark:text-blue-400 shrink-0" />
            <span className="truncate">Directorio</span>
        </button>
    </div>
);

export default ActionButtons;
