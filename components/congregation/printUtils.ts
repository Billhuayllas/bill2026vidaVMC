import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import JSZip from 'jszip';

/**
 * Universal print and PDF utilities to guarantee reliable document rendering,
 * avoid blank print previews, and bypass browser popup/iframe restrictions.
 */

export const printHtmlDocument = (htmlContent: string, title: string = 'Documento'): void => {
    // Create an invisible iframe for isolated printing
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    iframe.style.zIndex = '-9999';
    iframe.setAttribute('aria-hidden', 'true');
    document.body.appendChild(iframe);

    const frameDoc = iframe.contentWindow?.document || iframe.contentDocument;
    if (!frameDoc) {
        window.print();
        return;
    }

    frameDoc.open();
    frameDoc.write(`
        <!DOCTYPE html>
        <html lang="es">
        <head>
            <meta charset="utf-8">
            <title>${title}</title>
            <style>
                @page {
                    size: 210mm 297mm portrait;
                    margin: 0;
                }
                @media print {
                    html, body {
                        width: 210mm !important;
                        height: 297mm !important;
                        margin: 0 !important;
                        padding: 0 !important;
                        background: #ffffff !important;
                        -webkit-print-color-adjust: exact !important;
                        print-color-adjust: exact !important;
                        color-adjust: exact !important;
                    }
                    .s21-card-page {
                        page-break-after: always !important;
                        break-after: page !important;
                        page-break-inside: avoid !important;
                        break-inside: avoid !important;
                    }
                    .s21-card-page:last-child {
                        page-break-after: auto !important;
                        break-after: auto !important;
                    }
                    tr {
                        page-break-inside: avoid !important;
                        break-inside: avoid !important;
                    }
                }
                * {
                    box-sizing: border-box;
                    -webkit-print-color-adjust: exact !important;
                    print-color-adjust: exact !important;
                    color-adjust: exact !important;
                }
                html, body {
                    margin: 0;
                    padding: 0;
                    background: #ffffff !important;
                    color: #000000 !important;
                    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
                    -webkit-font-smoothing: antialiased;
                    -moz-osx-font-smoothing: grayscale;
                }
                .s21-card-page {
                    width: 210mm;
                    height: 297mm;
                    box-sizing: border-box;
                    page-break-after: always;
                    break-after: page;
                    page-break-inside: avoid;
                    break-inside: avoid;
                    margin: 0 auto;
                    background: #ffffff;
                    overflow: hidden;
                }
                .s21-card-page:last-child {
                    page-break-after: auto;
                    break-after: auto;
                }
                table {
                    border-collapse: collapse;
                }
            </style>
        </head>
        <body>
            ${htmlContent}
        </body>
        </html>
    `);
    frameDoc.close();

    // Give browser time to parse styles and DOM tree
    setTimeout(() => {
        try {
            iframe.contentWindow?.focus();
            iframe.contentWindow?.print();
        } catch (e) {
            console.error("Print iframe error, fallback to window.print:", e);
            window.print();
        } finally {
            setTimeout(() => {
                if (document.body.contains(iframe)) {
                    document.body.removeChild(iframe);
                }
            }, 4000);
        }
    }, 450);
};

/**
 * Renderiza páginas HTML A4 a un Blob PDF de alta calidad.
 */
export const renderHtmlPagesToPdfBlob = async (
    htmlContent: string,
    onProgress?: (msg: string) => void
): Promise<Blob> => {
    if (onProgress) onProgress('Preparando páginas para renderizado...');

    const doc = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
        compress: true
    });

    // Contenedor temporal aislado montado en el DOM con visibilidad controlada
    const container = document.createElement('div');
    container.style.position = 'fixed';
    container.style.left = '0';
    container.style.top = '0';
    container.style.width = '794px';
    container.style.minHeight = '1123px';
    container.style.backgroundColor = '#ffffff';
    container.style.color = '#000000';
    container.style.zIndex = '-99999';
    container.style.opacity = '1';
    container.style.pointerEvents = 'none';

    const printStyles = `
        * {
            box-sizing: border-box;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
        }
        body {
            margin: 0;
            padding: 0;
            background: #ffffff;
            color: #000000;
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
            -webkit-font-smoothing: antialiased;
            -moz-osx-font-smoothing: grayscale;
        }
        .s21-card-page {
            width: 794px;
            height: 1123px;
            max-height: 1123px;
            background: #ffffff;
            color: #000000;
            box-sizing: border-box;
            overflow: hidden;
            margin: 0 auto;
        }
    `;

    const styleEl = document.createElement('style');
    styleEl.innerHTML = printStyles;
    container.appendChild(styleEl);

    const tempWrapper = document.createElement('div');
    tempWrapper.innerHTML = htmlContent;

    // Obtenemos las páginas individuales (ya sea .s21-card-page o contenedores de página)
    let pageElements = Array.from(tempWrapper.querySelectorAll('.s21-card-page')) as HTMLElement[];
    if (pageElements.length === 0) {
        pageElements = Array.from(tempWrapper.children) as HTMLElement[];
    }
    if (pageElements.length === 0) {
        pageElements = [tempWrapper];
    }

    document.body.appendChild(container);

    try {
        const totalPages = pageElements.length;

        for (let i = 0; i < totalPages; i++) {
            if (onProgress) onProgress(`Generando página ${i + 1} de ${totalPages}...`);

            const currentPg = pageElements[i].cloneNode(true) as HTMLElement;
            currentPg.style.width = '794px';
            currentPg.style.minHeight = '1123px';
            currentPg.style.height = 'auto';
            currentPg.style.maxHeight = 'none';
            currentPg.style.backgroundColor = '#ffffff';
            currentPg.style.overflow = 'visible';

            while (container.childNodes.length > 1) {
                container.removeChild(container.lastChild!);
            }
            container.appendChild(currentPg);

            await new Promise(resolve => setTimeout(resolve, 60));

            const naturalHeight = Math.max(1123, currentPg.scrollHeight || currentPg.offsetHeight);

            let targetRenderElement: HTMLElement = currentPg;
            const targetRenderHeight = 1123;

            if (naturalHeight > 1123) {
                const autoScale = Math.min(1, 1115 / naturalHeight);
                const wrapper = document.createElement('div');
                wrapper.style.width = '794px';
                wrapper.style.height = '1123px';
                wrapper.style.maxHeight = '1123px';
                wrapper.style.overflow = 'hidden';
                wrapper.style.backgroundColor = '#ffffff';
                wrapper.style.position = 'relative';

                currentPg.style.transform = `scale(${autoScale})`;
                currentPg.style.transformOrigin = 'top center';
                currentPg.style.width = '794px';

                while (container.childNodes.length > 1) {
                    container.removeChild(container.lastChild!);
                }
                wrapper.appendChild(currentPg);
                container.appendChild(wrapper);
                targetRenderElement = wrapper;
            } else {
                currentPg.style.height = '1123px';
                currentPg.style.maxHeight = '1123px';
            }

            const canvas = await html2canvas(targetRenderElement, {
                scale: 2.5,
                useCORS: true,
                backgroundColor: '#ffffff',
                logging: false,
                width: 794,
                height: targetRenderHeight,
                windowWidth: 794,
                windowHeight: targetRenderHeight
            });

            const imgData = canvas.toDataURL('image/jpeg', 0.98);

            if (i > 0) {
                doc.addPage('a4', 'portrait');
            }

            doc.addImage(imgData, 'JPEG', 0, 0, 210, 297, undefined, 'FAST');
        }

        return doc.output('blob');
    } finally {
        if (document.body.contains(container)) {
            document.body.removeChild(container);
        }
    }
};

const triggerBlobDownload = (blob: Blob, fileName: string): void => {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 4000);
};

/**
 * Genera y descarga el archivo PDF de alta resolución usando jsPDF y html2canvas.
 * Garantiza que ninguna página salga en blanco y captura exactamente las dimensiones A4.
 */
export const downloadHtmlAsPdf = async (
    htmlContent: string, 
    fileName: string,
    onProgress?: (msg: string) => void
): Promise<void> => {
    const pdfBlob = await renderHtmlPagesToPdfBlob(htmlContent, onProgress);
    if (onProgress) onProgress('Finalizando y guardando PDF...');
    triggerBlobDownload(pdfBlob, fileName);
};

export interface ZipPdfEntry {
    path: string;
    label: string;
    htmlContent: string;
}

/**
 * Genera múltiples PDFs y los empaqueta en un archivo ZIP descargable.
 */
export const downloadPdfEntriesAsZip = async (
    entries: ZipPdfEntry[],
    zipFileName: string,
    onProgress?: (current: number, total: number, detail: string) => void,
    cancelSignal?: { cancelled: boolean }
): Promise<boolean> => {
    const zip = new JSZip();
    const total = entries.length;

    for (let i = 0; i < total; i++) {
        if (cancelSignal?.cancelled) {
            return false;
        }
        const entry = entries[i];
        onProgress?.(i + 1, total, entry.label);
        const pdfBlob = await renderHtmlPagesToPdfBlob(entry.htmlContent);
        if (cancelSignal?.cancelled) {
            return false;
        }
        zip.file(entry.path, pdfBlob);
    }

    if (cancelSignal?.cancelled) {
        return false;
    }

    onProgress?.(total, total, 'Comprimiendo archivo ZIP...');
    const zipBlob = await zip.generateAsync({
        type: 'blob',
        compression: 'DEFLATE',
        compressionOptions: { level: 6 }
    });

    triggerBlobDownload(zipBlob, zipFileName);
    return true;
};
