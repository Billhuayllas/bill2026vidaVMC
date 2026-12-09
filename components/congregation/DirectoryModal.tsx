import React, { useState, useEffect, useRef } from 'react';
import {
  Users,
  X,
  CheckCircle2,
  AlertTriangle,
  FileDown,
  Printer,
  Share2,
  Loader2,
  ChevronUp,
  ChevronDown,
  Lightbulb,
} from 'lucide-react';
import DirectoryTemplate from './DirectoryTemplate';
import { GroupMember, Publisher } from './types';

declare const html2pdf: any;

interface DirectoryModalProps {
  onClose: () => void;
  groupName: string;
  col1: GroupMember[];
  col2: GroupMember[];
  masterPublishers: Publisher[];
}

const DirectoryModal: React.FC<DirectoryModalProps> = ({
  onClose,
  groupName,
  col1,
  col2,
  masterPublishers,
}) => {
  const [isProcessing, setIsProcessing] = useState(false);
  const [scale, setScale] = useState(1);
  const [contentHeight, setContentHeight] = useState(0);
  const [generatedFile, setGeneratedFile] = useState<File | null>(null);
  const [notice, setNotice] = useState<{ type: 'info' | 'error'; text: string } | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);

  // Dynamic rendering settings
  const [layoutMode, setLayoutMode] = useState<'table' | 'cards'>('table');
  const [monthsCount, setMonthsCount] = useState<number>(0);
  const [orientation, setOrientation] = useState<'portrait' | 'landscape'>('landscape');
  const [compactness, setCompactness] = useState<'ultra' | 'compact' | 'normal'>('compact');
  const [localMembers, setLocalMembers] = useState<GroupMember[]>([]);

  const showNotice = (type: 'info' | 'error', text: string) => {
    setNotice({ type, text });
    setTimeout(() => setNotice(null), 4000);
  };

  // Order initial list by ANC (Ancianos) -> SM (Siervos Ministeriales) -> rest, then alphabetically
  useEffect(() => {
    const combined = [...col1, ...col2];
    const sorted = [...combined].sort((a, b) => {
      const getRolePriority = (roleStr: string) => {
        if (!roleStr) return 3;
        const r = roleStr.toLowerCase();
        if (r.includes('anciano') || r.includes('anc')) return 1;
        if (r.includes('siervo ministerial') || r.includes('sm') || r.includes('siervo')) return 2;
        return 3;
      };
      const p1 = getRolePriority(a.rol || '');
      const p2 = getRolePriority(b.rol || '');
      if (p1 !== p2) return p1 - p2;
      return (a.publicador_nombre || '').localeCompare(b.publicador_nombre || '');
    });
    setLocalMembers(sorted);
  }, [col1, col2]);

  // Handle manual line repositioning
  const handleMoveRowUp = (index: number) => {
    if (index <= 0) return;
    setLocalMembers((prev) => {
      const copy = [...prev];
      const temp = copy[index - 1];
      copy[index - 1] = copy[index];
      copy[index] = temp;
      return copy;
    });
    setGeneratedFile(null);
  };

  const handleMoveRowDown = (index: number) => {
    if (index >= localMembers.length - 1) return;
    setLocalMembers((prev) => {
      const copy = [...prev];
      const temp = copy[index + 1];
      copy[index + 1] = copy[index];
      copy[index] = temp;
      return copy;
    });
    setGeneratedFile(null);
  };

  // Calculate scale on mount, resize, or setting changes to fit screen preview
  useEffect(() => {
    const calculateScale = () => {
      if (scrollContainerRef.current && contentRef.current) {
        const containerWidth = scrollContainerRef.current.clientWidth;
        const availableWidth = containerWidth - 32;
        const contentWidth = orientation === 'portrait' ? 794 : 1123;
        const newScale = Math.min(1, availableWidth / contentWidth);
        setScale(newScale);
        setContentHeight(contentRef.current.offsetHeight);
      }
    };

    const timer = setTimeout(calculateScale, 100);
    window.addEventListener('resize', calculateScale);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('resize', calculateScale);
    };
  }, [orientation, contentHeight, localMembers.length, layoutMode, compactness, monthsCount]);

  const handleDownloadPDF = () => {
    setIsProcessing(true);
    const element = document.getElementById('directory-preview-content');
    if (!element) {
      setIsProcessing(false);
      return;
    }

    const clone = element.cloneNode(true) as HTMLElement;
    const container = document.createElement('div');
    container.style.position = 'absolute';
    container.style.left = '-9999px';
    container.style.top = '0';
    const targetWidth = orientation === 'portrait' ? '794px' : '1123px';
    container.style.width = targetWidth;

    const pageLimit = orientation === 'portrait' ? 1123 : 794;
    if (contentHeight <= pageLimit + 20) {
      clone.style.height = `${pageLimit}px`;
      clone.style.overflow = 'hidden';
    }

    container.appendChild(clone);
    document.body.appendChild(container);

    const opt = {
      margin: 0,
      filename: `Grupo_Predicacion_${groupName.replace(/\s+/g, '_')}.pdf`,
      image: { type: 'jpeg', quality: 1.0 },
      html2canvas: {
        scale: 3,
        useCORS: true,
        letterRendering: true,
        windowWidth: orientation === 'portrait' ? 794 : 1123,
        width: orientation === 'portrait' ? 794 : 1123,
        height: contentHeight <= pageLimit + 20 ? pageLimit : contentHeight,
      },
      jsPDF: { unit: 'mm', format: 'a4', orientation: orientation, compress: true },
    };

    html2pdf()
      .from(clone)
      .set(opt)
      .save()
      .then(() => {
        document.body.removeChild(container);
        setIsProcessing(false);
      })
      .catch((err: any) => {
        console.error('PDF generation failed:', err);
        document.body.removeChild(container);
        setIsProcessing(false);
      });
  };

  const handleShare = async () => {
    if (generatedFile) {
      if (navigator.canShare && navigator.canShare({ files: [generatedFile] })) {
        try {
          await navigator.share({
            files: [generatedFile],
            title: `Grupo de Predicación ${groupName}`,
            text: `Grupo de Predicación - ${groupName}`,
          });
        } catch (error) {
          console.error('Error sharing:', error);
        }
      } else {
        showNotice(
          'info',
          'Tu navegador no permite compartir archivos directamente. Usa "Descargar PDF".'
        );
      }
      return;
    }

    setIsProcessing(true);
    const element = document.getElementById('directory-preview-content');
    if (!element) {
      setIsProcessing(false);
      return;
    }

    const clone = element.cloneNode(true) as HTMLElement;
    const container = document.createElement('div');
    container.style.position = 'absolute';
    container.style.left = '-9999px';
    container.style.top = '0';
    const targetWidth = orientation === 'portrait' ? '794px' : '1123px';
    container.style.width = targetWidth;

    const pageLimit = orientation === 'portrait' ? 1123 : 794;
    if (contentHeight <= pageLimit + 20) {
      clone.style.height = `${pageLimit}px`;
      clone.style.overflow = 'hidden';
    }

    container.appendChild(clone);
    document.body.appendChild(container);

    const opt = {
      margin: 0,
      filename: `Grupo_Predicacion_${groupName.replace(/\s+/g, '_')}.pdf`,
      image: { type: 'jpeg', quality: 1.0 },
      html2canvas: {
        scale: 3,
        useCORS: true,
        letterRendering: true,
        windowWidth: orientation === 'portrait' ? 794 : 1123,
        width: orientation === 'portrait' ? 794 : 1123,
        height: contentHeight <= pageLimit + 20 ? pageLimit : contentHeight,
      },
      jsPDF: { unit: 'mm', format: 'a4', orientation: orientation, compress: true },
    };

    try {
      const pdf = await html2pdf().from(clone).set(opt).outputPdf('blob');
      const file = new File([pdf], `Grupo_Predicacion_${groupName.replace(/\s+/g, '_')}.pdf`, {
        type: 'application/pdf',
      });
      setGeneratedFile(file);
      document.body.removeChild(container);

      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: `Grupo de Predicación ${groupName}`,
          text: `Grupo de Predicación - ${groupName}`,
        });
      } else {
        showNotice(
          'info',
          'PDF generado correctamente. Usa "Descargar PDF" para guardarlo en este dispositivo.'
        );
      }
    } catch (error) {
      console.error('Error generating/sharing PDF:', error);
      document.body.removeChild(container);
      showNotice('error', 'No se pudo generar el PDF para compartir.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handlePrint = () => {
    const element = document.getElementById('directory-preview-content');
    if (!element) return;

    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);

    const styleText = `
      @page {
        size: A4 ${orientation};
        margin: 0;
      }
      body {
        margin: 0;
        padding: 0;
        background-color: white;
      }
      * {
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
      }
      #directory-preview-content {
        box-shadow: none !important;
        border: none !important;
        margin: 0 !important;
        transform: none !important;
      }
      [data-html2canvas-ignore="true"] {
        display: none !important;
      }
    `;

    const iframeDoc = iframe.contentWindow?.document || iframe.contentDocument;
    if (iframeDoc) {
      iframeDoc.write('<html><head><title>Imprimir Registro - ' + groupName + '</title>');
      iframeDoc.write(
        '<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css">'
      );
      iframeDoc.write('<style>' + styleText + '</style>');
      iframeDoc.write('</head><body>');
      iframeDoc.write(element.outerHTML);
      iframeDoc.write('</body></html>');
      iframeDoc.close();

      setTimeout(() => {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
        setTimeout(() => {
          if (iframe.parentNode) document.body.removeChild(iframe);
        }, 1000);
      }, 600);
    }
  };

  const pageLimitPx = orientation === 'portrait' ? 1123 : 794;
  const occupancyPct = contentHeight > 0 ? Math.round((contentHeight / pageLimitPx) * 100) : 0;
  const fitsSinglePage = contentHeight > 0 && contentHeight <= pageLimitPx + 15;

  return (
    <div className="fixed inset-0 z-[9999] flex flex-col bg-slate-950/75 backdrop-blur-sm">
      <div
        className={`ds-modal-card mx-auto mt-2 sm:mt-4 w-full flex-1 flex flex-col overflow-hidden rounded-t-2xl transition-all ${
          orientation === 'portrait' ? 'max-w-[860px]' : 'max-w-[1180px]'
        }`}
      >
        {/* Modal Header */}
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-800 bg-slate-900 dark:bg-slate-950 text-white flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-blue-500/20 border border-blue-400/30 flex items-center justify-center text-blue-300 shrink-0">
              <Users className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="m-0 text-sm sm:text-base font-extrabold text-white truncate">
                Directorio — {groupName}
              </h2>
              <p className="text-[11px] text-slate-300 truncate">
                Configuración A4, orden de filas y exportación PDF
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg border border-slate-700 bg-slate-800 text-slate-300 hover:text-white hover:bg-slate-700 flex items-center justify-center transition-colors cursor-pointer shrink-0"
            aria-label="Cerrar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Settings Toolbar */}
        <div className="px-4 sm:px-5 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70 flex flex-col lg:flex-row lg:items-end justify-between gap-3 shrink-0">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 flex-1">
            <div>
              <label className="ds-label">Diseño</label>
              <select
                value={layoutMode}
                onChange={(e) => {
                  const val = e.target.value as 'table' | 'cards';
                  setLayoutMode(val);
                  if (val === 'cards') {
                    setMonthsCount(0);
                    setOrientation('portrait');
                  } else {
                    setOrientation('landscape');
                  }
                  setGeneratedFile(null);
                }}
                className="ds-select h-9 py-1 text-xs font-semibold cursor-pointer"
              >
                <option value="table">Tabla Compacta (&quot;Rol de Grupos&quot;)</option>
                <option value="cards">Tarjetas Detalladas</option>
              </select>
            </div>

            {layoutMode === 'table' && (
              <div>
                <label className="ds-label">
                  Meses Futuros
                </label>
                <select
                  value={monthsCount}
                  onChange={(e) => {
                    const count = Number(e.target.value);
                    setMonthsCount(count);
                    if (count > 0) {
                      setOrientation('landscape');
                    }
                    setGeneratedFile(null);
                  }}
                  className="ds-select h-9 py-1 text-xs font-semibold cursor-pointer"
                >
                  <option value={0}>Ninguno</option>
                  <option value={1}>1 Mes Futuro</option>
                  <option value={2}>2 Meses Futuros</option>
                  <option value={3}>3 Meses Futuros</option>
                  <option value={4}>4 Meses Futuros</option>
                  <option value={5}>5 Meses Futuros</option>
                  <option value={6}>6 Meses Futuros</option>
                </select>
              </div>
            )}

            <div>
              <label className="ds-label">Orientación</label>
              <select
                value={orientation}
                onChange={(e) => {
                  setOrientation(e.target.value as 'portrait' | 'landscape');
                  setGeneratedFile(null);
                }}
                className="ds-select h-9 py-1 text-xs font-semibold cursor-pointer"
              >
                <option value="portrait">Vertical (A4 Portrait)</option>
                <option value="landscape">Horizontal (A4 Landscape)</option>
              </select>
            </div>

            <div>
              <label className="ds-label">
                Tamaño de Letra
              </label>
              <select
                value={compactness}
                onChange={(e) => {
                  setCompactness(e.target.value as 'ultra' | 'compact' | 'normal');
                  setGeneratedFile(null);
                }}
                className="ds-select h-9 py-1 text-xs font-semibold cursor-pointer"
              >
                <option value="ultra">Súper Compacto (1 hoja)</option>
                <option value="compact">Compacto</option>
                <option value="normal">Normal</option>
              </select>
            </div>
          </div>

          <div className="hidden lg:flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400 pb-2 whitespace-nowrap shrink-0">
            <Lightbulb className="w-3.5 h-3.5 text-amber-500 shrink-0" />
            <span>Reordena filas con</span>
            <ChevronUp className="w-3.5 h-3.5" />
            <ChevronDown className="w-3.5 h-3.5" />
          </div>
        </div>

        {/* Notice Banner */}
        {notice && (
          <div
            className={`mx-4 mt-3 px-3.5 py-2 rounded-xl border text-xs font-semibold flex items-center justify-between gap-2 ${
              notice.type === 'error'
                ? 'bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
                : 'bg-blue-50 dark:bg-blue-950/50 border-blue-200 dark:border-blue-800 text-blue-800 dark:text-blue-200'
            }`}
          >
            <span>{notice.text}</span>
            <button
              type="button"
              onClick={() => setNotice(null)}
              className="text-current opacity-70 hover:opacity-100 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Scrollable Preview Content */}
        <div
          ref={scrollContainerRef}
          className="flex-1 overflow-auto flex flex-col items-center p-3 sm:p-5"
        >
          {/* Visual Page Fit Status Alert */}
          <div
            className={`w-full mb-3.5 ${
              orientation === 'portrait' ? 'max-w-[794px]' : 'max-w-[1123px]'
            }`}
          >
            {contentHeight > 0 &&
              (fitsSinglePage ? (
                <div className="px-3.5 py-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/70 text-emerald-800 dark:text-emerald-200 flex items-center justify-between gap-3 text-xs font-semibold">
                  <span className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span>
                      Encaja en 1 hoja A4 ({occupancyPct}% de ocupación).
                    </span>
                  </span>
                  <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-200 shrink-0">
                    1 Página
                  </span>
                </div>
              ) : (
                <div className="px-3.5 py-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 text-amber-900 dark:text-amber-200 flex flex-col gap-1 text-xs font-semibold">
                  <div className="flex items-center justify-between gap-3">
                    <span className="flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                      <span>
                        El contenido excede 1 hoja A4 ({occupancyPct}% de ocupación).
                      </span>
                    </span>
                    <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded-md bg-amber-600 text-white shrink-0">
                      Multi-Páginas
                    </span>
                  </div>
                  <span className="text-[11px] font-medium pl-6 text-amber-800/90 dark:text-amber-300/90">
                    Tip: Selecciona &ldquo;Súper Compacto (1 hoja)&rdquo; o reduce los meses futuros para ajustarlo a una página.
                  </span>
                </div>
              ))}
          </div>

          <div
            style={{ height: contentHeight > 0 ? `${contentHeight * scale}px` : 'auto' }}
            className="w-full flex justify-center transition-all mt-2 mb-10"
          >
            <div
              ref={contentRef}
              style={{
                transform: `scale(${scale})`,
                transformOrigin: 'top center',
              }}
              className="bg-white text-slate-900 shadow-2xl relative"
            >
              <DirectoryTemplate
                elementId="directory-preview-content"
                groupName={groupName}
                col1={col1}
                col2={col2}
                masterPublishers={masterPublishers}
                layoutMode={layoutMode}
                monthsCount={monthsCount}
                orientation={orientation}
                compactness={compactness}
                localMembersList={localMembers}
                onMoveUp={handleMoveRowUp}
                onMoveDown={handleMoveRowDown}
              />

              {/* Page Limit Indicator of A4 height */}
              {contentHeight > pageLimitPx + 15 && (
                <div
                  style={{ top: `${pageLimitPx}px` }}
                  className="absolute left-0 right-0 border-t-2 border-dashed border-rose-500 z-50 pointer-events-none flex justify-center"
                  data-html2canvas-ignore="true"
                >
                  <span className="-translate-y-1/2 bg-rose-600 text-white text-[10px] font-extrabold px-2.5 py-0.5 rounded-md shadow-md tracking-wide uppercase">
                    Límite de Página 1 (A4)
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-4 py-3 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex items-center justify-center gap-2.5 sm:gap-3 shrink-0 pb-[max(12px,env(safe-area-inset-bottom))]">
          <button
            type="button"
            onClick={handleDownloadPDF}
            disabled={isProcessing}
            className="ds-btn-secondary flex-1 max-w-[190px] border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 cursor-pointer"
          >
            {isProcessing ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <FileDown className="w-4 h-4 text-rose-500" />
            )}
            <span>Descargar PDF</span>
          </button>

          <button
            type="button"
            onClick={handlePrint}
            disabled={isProcessing}
            className="ds-btn-secondary flex-1 max-w-[190px] cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>Imprimir</span>
          </button>

          <button
            type="button"
            onClick={handleShare}
            disabled={isProcessing}
            className="ds-btn-primary flex-1 max-w-[190px] cursor-pointer"
          >
            {isProcessing ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Share2 className="w-4 h-4" />
            )}
            <span>Compartir</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default DirectoryModal;
