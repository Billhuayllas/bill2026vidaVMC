
import React, { useState, useEffect, useRef } from 'react';
import PrintTemplate from './PrintTemplate';
import { GroupMember, ReportsMap, GroupStats } from './types';
import { X, Loader2, FileText, Share2, Send } from 'lucide-react';

declare const html2pdf: any;
declare const html2canvas: any;

interface PreviewModalProps {
    onClose: () => void;
    groupName: string;
    month: string;
    stats: GroupStats;
    col1: GroupMember[];
    col2: GroupMember[];
    reports: ReportsMap;
}

const PreviewModal: React.FC<PreviewModalProps> = ({ onClose, groupName, month, stats, col1, col2, reports }) => {
    const [isProcessing, setIsProcessing] = useState(false);
    const [scale, setScale] = useState(1);
    const [contentHeight, setContentHeight] = useState(0);
    const [generatedFile, setGeneratedFile] = useState<File | null>(null);
    const [noticeMsg, setNoticeMsg] = useState<string | null>(null);
    const scrollContainerRef = useRef<HTMLDivElement>(null);
    const contentRef = useRef<HTMLDivElement>(null);

    // Calculate scale on mount and resize to fit mobile screens
    useEffect(() => {
        const calculateScale = () => {
            if (scrollContainerRef.current && contentRef.current) {
                // A4 width in px (approx at 96 DPI is 794px for 210mm)
                // We add some margin (e.g. 16px on each side = 32px total)
                const containerWidth = scrollContainerRef.current.clientWidth;
                const availableWidth = containerWidth - 32; 
                const contentWidth = 794; 
                
                // If screen is smaller than content, scale down. Max scale 1.
                const newScale = Math.min(1, availableWidth / contentWidth);
                setScale(newScale);
                
                // Capture height to adjust wrapper and prevent huge whitespace below transformed element
                setContentHeight(contentRef.current.offsetHeight);
            }
        };

        // Initial calculation with a small delay to ensure DOM render
        setTimeout(calculateScale, 100);
        
        window.addEventListener('resize', calculateScale);
        return () => window.removeEventListener('resize', calculateScale);
    }, []);

    const handleDownloadPDF = () => {
        setIsProcessing(true);
        const element = document.getElementById('print-preview-content');
        if (!element) return;

        // Clone to ensure we capture full size without scaling transforms affecting PDF
        const clone = element.cloneNode(true) as HTMLElement;
        const container = document.createElement('div');
        container.style.position = 'absolute';
        container.style.left = '-9999px';
        container.style.top = '0';
        container.style.width = '794px'; // Ensure A4 width context
        container.appendChild(clone);
        document.body.appendChild(container);

        const opt = { 
            margin: 0, 
            filename: `Informe_${groupName.replace(/\s+/g, '_')}_${month}.pdf`, 
            image: { type: 'jpeg', quality: 1.0 }, 
            html2canvas: { scale: 3, useCORS: true, letterRendering: true, windowWidth: 794 }, 
            jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait', compress: true } 
        };
        
        html2pdf().from(clone).set(opt).save()
            .then(() => {
                document.body.removeChild(container);
                setIsProcessing(false);
            })
            .catch(() => {
                document.body.removeChild(container);
                setIsProcessing(false);
            });
    };

    const handleShareWhatsApp = async () => {
        // 1. If file is already generated, share immediately (User Gesture guaranteed here)
        if (generatedFile) {
            if (navigator.canShare && navigator.canShare({ files: [generatedFile] })) {
                try {
                    await navigator.share({
                        files: [generatedFile],
                        title: `Informe ${groupName}`,
                        text: `Resumen de actividad - ${month}`
                    });
                } catch (error) {
                    console.error("Error sharing:", error);
                }
            } else {
                const link = document.createElement('a');
                link.download = generatedFile.name;
                link.href = URL.createObjectURL(generatedFile);
                link.click();
            }
            return;
        }

        // 2. Otherwise, generate the file
        setIsProcessing(true);
        setNoticeMsg(null);
        const element = document.getElementById('print-preview-content');
        if (!element || typeof html2canvas === 'undefined') {
            setNoticeMsg('Las librerías de exportación aún no han terminado de cargar.');
            setIsProcessing(false);
            return;
        }

        try {
            const clone = element.cloneNode(true) as HTMLElement;
            const container = document.createElement('div');
            
            container.style.position = 'fixed';
            container.style.left = '-9999px';
            container.style.top = '0';
            container.style.width = '794px';
            container.style.zIndex = '-1000';
            container.style.backgroundColor = '#ffffff';
            
            container.appendChild(clone);
            document.body.appendChild(container);

            const canvas = await html2canvas(clone, { 
                scale: 3, 
                useCORS: true,
                backgroundColor: '#ffffff',
                logging: false,
                windowWidth: 794 // Increased for better rendering of desktop-like layout
            });

            document.body.removeChild(container);

            const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'));

            if (!blob) {
                setIsProcessing(false);
                return;
            }

            const file = new File([blob], `Informe_${month}.png`, { type: 'image/png' });
            setGeneratedFile(file);
            setIsProcessing(false);

            // 3. Try to share immediately. 
            if (navigator.canShare && navigator.canShare({ files: [file] })) {
                try {
                    await navigator.share({
                        files: [file],
                        title: `Informe ${groupName}`,
                        text: `Resumen de actividad - ${month}`
                    });
                } catch (error) {
                    console.log("Auto-share attempt finished.");
                }
            } else {
                const link = document.createElement('a');
                link.download = file.name;
                link.href = URL.createObjectURL(file);
                link.click();
                setNoticeMsg('Tu dispositivo no soporta compartir directamente. Se descargó la imagen.');
            }

        } catch (error) {
            console.error("Error generating image:", error);
            setIsProcessing(false);
        }
    };

    return (
        <div
            className="fixed inset-0 z-[10000] flex justify-center items-end sm:items-center bg-slate-950/65 backdrop-blur-sm sm:p-4 animate-in fade-in duration-150"
            onClick={onClose}
        >
            {/* Modal Sheet */}
            <div 
                onClick={(e) => e.stopPropagation()} 
                className="w-full h-[92dvh] sm:h-[90vh] max-w-2xl bg-slate-100 dark:bg-slate-950 rounded-t-2xl sm:rounded-2xl flex flex-col overflow-hidden shadow-2xl border border-slate-200 dark:border-slate-800"
            >
                {/* Header */}
                <div className="px-4 py-3 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex justify-between items-center shrink-0">
                    <div className="w-8" />
                    <div className="text-center min-w-0">
                        <h2 className="m-0 text-sm sm:text-base font-extrabold text-slate-900 dark:text-white truncate">Vista Previa</h2>
                        <p className="m-0 text-[11px] text-slate-500 dark:text-slate-400 truncate">{groupName} · {month}</p>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 flex items-center justify-center cursor-pointer transition-colors"
                        title="Cerrar vista previa"
                    >
                        <X className="w-4 h-4" />
                    </button>
                </div>

                {noticeMsg && (
                    <div className="px-4 py-2 bg-amber-50 dark:bg-amber-950/50 border-b border-amber-200 dark:border-amber-800 text-xs font-semibold text-amber-800 dark:text-amber-200 text-center">
                        {noticeMsg}
                    </div>
                )}

                {/* Scrollable Content */}
                <div ref={scrollContainerRef} className="flex-1 overflow-y-auto overflow-x-hidden flex flex-col items-center py-5">
                    {/* Document Container - Stays white A4 paper */}
                    <div
                        className="w-full flex justify-center mt-2 mb-10 transition-[height] duration-200"
                        style={{ height: contentHeight > 0 ? `${contentHeight * scale}px` : 'auto' }}
                    >
                        <div
                            ref={contentRef}
                            className="bg-white text-slate-900 shadow-2xl origin-top"
                            style={{ transform: `scale(${scale})` }}
                        >
                            <PrintTemplate 
                                elementId="print-preview-content"
                                groupName={groupName} 
                                month={month} 
                                stats={stats} 
                                col1={col1} 
                                col2={col2} 
                                reports={reports} 
                            />
                        </div>
                    </div>
                </div>

                {/* Toolbar */}
                <div className="px-4 py-3 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex gap-3 justify-center shrink-0">
                    <button 
                        type="button"
                        onClick={handleDownloadPDF} 
                        disabled={isProcessing}
                        className="flex-1 h-10 rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-900/50 text-rose-700 dark:text-rose-300 font-bold text-xs sm:text-sm cursor-pointer flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
                    >
                        {isProcessing ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileText className="w-4 h-4" />}
                        <span>PDF</span>
                    </button>
                    <button 
                        type="button"
                        onClick={handleShareWhatsApp} 
                        disabled={isProcessing}
                        className="flex-1 h-10 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs sm:text-sm cursor-pointer flex items-center justify-center gap-2 shadow-sm transition-colors disabled:opacity-50"
                    >
                        {isProcessing 
                            ? <><Loader2 className="w-4 h-4 animate-spin" /> <span>Generando...</span></>
                            : generatedFile 
                                ? <><Send className="w-4 h-4" /> <span>Enviar</span></>
                                : <><Share2 className="w-4 h-4" /> <span>Compartir Imagen</span></>
                        }
                    </button>
                </div>
            </div>
        </div>
    );
};

export default PreviewModal;
