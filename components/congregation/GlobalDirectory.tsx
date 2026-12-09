import React, { useState, useMemo } from 'react';
import {
  FileText,
  FileSpreadsheet,
  Image as ImageIcon,
  Printer,
  Loader2,
  Users,
} from 'lucide-react';
import { Group, GroupMember, Publisher } from './types';
import GlobalDirectoryTemplate from './GlobalDirectoryTemplate';

declare const html2pdf: any;
declare const html2canvas: any;

interface GlobalDirectoryProps {
  groups: Group[];
  globalMembers: GroupMember[];
  masterPublishers: Publisher[];
}

const GlobalDirectory: React.FC<GlobalDirectoryProps> = ({
  groups,
  globalMembers,
  masterPublishers,
}) => {
  const [isProcessing, setIsProcessing] = useState(false);
  const [compactView, setCompactView] = useState(true);
  const [showAddresses, setShowAddresses] = useState(false);

  // Group members by Group
  const { groupGroups, unassigned } = useMemo(() => {
    const groupMap: {
      [groupId: number]: {
        group: Group;
        entries: { member: GroupMember; publisher: Publisher }[];
      };
    } = {};
    const unassignedList: { member: GroupMember; publisher: Publisher }[] = [];

    globalMembers.forEach((member) => {
      const pub = masterPublishers.find(
        (p) => p.nombre.trim().toLowerCase() === member.publicador_nombre.trim().toLowerCase()
      );
      if (!pub) return;

      const grp = groups.find((g) => g.id === member.grupo_id);
      const entry = { member, publisher: pub };

      if (grp) {
        if (!groupMap[grp.id]) {
          groupMap[grp.id] = { group: grp, entries: [] };
        }
        groupMap[grp.id].entries.push(entry);
      } else {
        unassignedList.push(entry);
      }
    });

    for (const gId in groupMap) {
      groupMap[gId].entries.sort((a, b) =>
        a.member.publicador_nombre.localeCompare(b.member.publicador_nombre)
      );
    }
    unassignedList.sort((a, b) =>
      a.member.publicador_nombre.localeCompare(b.member.publicador_nombre)
    );

    const sortedGroups = Object.values(groupMap).sort((a, b) =>
      a.group.nombre.localeCompare(b.group.nombre, 'es', { numeric: true })
    );

    return {
      groupGroups: sortedGroups,
      unassigned: unassignedList,
    };
  }, [globalMembers, masterPublishers, groups]);

  const handleDownloadPDF = () => {
    setIsProcessing(true);
    const element = document.getElementById('global-directory-content');
    if (!element) {
      setIsProcessing(false);
      return;
    }

    const clone = element.cloneNode(true) as HTMLElement;
    const container = document.createElement('div');
    container.style.position = 'absolute';
    container.style.left = '-9999px';
    container.style.top = '0';
    container.style.width = '794px';
    container.appendChild(clone);
    document.body.appendChild(container);

    const opt = {
      margin: 10,
      filename: 'Directorio_Agrupado_Grupos.pdf',
      image: { type: 'jpeg', quality: 1.0 },
      html2canvas: { scale: 2, useCORS: true, letterRendering: true, windowWidth: 794 },
      jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait', compress: true },
    };

    html2pdf()
      .from(clone)
      .set(opt)
      .save()
      .then(() => {
        document.body.removeChild(container);
        setIsProcessing(false);
      })
      .catch(() => {
        document.body.removeChild(container);
        setIsProcessing(false);
      });
  };

  const handleDownloadPNG = async () => {
    setIsProcessing(true);
    const element = document.getElementById('global-directory-content');
    if (!element) {
      setIsProcessing(false);
      return;
    }

    try {
      const canvas = await html2canvas(element, { scale: 2, useCORS: true });
      const dataUrl = canvas.toDataURL('image/png');

      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = 'Directorio_Grupos.png';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (err) {
      console.error('PNG Error', err);
    } finally {
      setIsProcessing(false);
    }
  };

  const handlePrint = () => {
    const element = document.getElementById('global-directory-content');
    if (!element) return;

    setIsProcessing(true);
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);

    const iframeDoc = iframe.contentWindow?.document || iframe.contentDocument;
    if (iframeDoc) {
      iframeDoc.write(`
        <html>
          <head>
            <title>Imprimir Directorio</title>
            <style>
              @media print {
                @page { size: auto; margin: 10mm; }
                body { -webkit-print-color-adjust: exact; print-color-adjust: exact; margin: 0; padding: 0; background: white; }
              }
            </style>
            <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.0.0/css/all.min.css" />
          </head>
          <body>
            ${element.outerHTML}
          </body>
        </html>
      `);
      iframeDoc.close();
      setTimeout(() => {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
        setIsProcessing(false);
        setTimeout(() => {
          if (iframe.parentNode) document.body.removeChild(iframe);
        }, 1000);
      }, 500);
    } else {
      setIsProcessing(false);
    }
  };

  const handleDownloadExcel = () => {
    import('xlsx')
      .then((XLSX) => {
        const wb = XLSX.utils.book_new();
        const data: any[] = [];

        data.push(['Grupo', 'Nombre', 'Rol', 'Dirección', 'Teléfono', 'Emergencia']);

        groupGroups.forEach((groupDesc) => {
          groupDesc.entries.forEach((entry) => {
            const pub = entry.publisher;
            let dirStr = pub.direccion || '';
            const zonaMatch = dirStr.match(/\{\{zona:(.*?)\}\}/);
            if (zonaMatch) dirStr = dirStr.replace(zonaMatch[0], '');
            const ucvMatch = dirStr.match(/\{\{ucv:(.*?)\}\}/);
            let tagPrefix = '';
            if (ucvMatch) {
              tagPrefix = `(UCV ${ucvMatch[1]}) `;
              dirStr = dirStr.replace(ucvMatch[0], '');
            }
            dirStr = dirStr.trim();
            const finalDir = tagPrefix + dirStr;

            data.push([
              groupDesc.group.nombre,
              pub.nombre,
              entry.member.rol || 'Publicador',
              finalDir,
              pub.telefono_personal || '',
              pub.contacto_emergencia || '',
            ]);
          });
        });

        unassigned.forEach((entry) => {
          const pub = entry.publisher;
          let dirStr = pub.direccion || '';
          const ucvMatch = dirStr.match(/\{\{ucv:(.*?)\}\}/);
          let tagPrefix = '';
          if (ucvMatch) {
            tagPrefix = `(UCV ${ucvMatch[1]}) `;
            dirStr = dirStr.replace(ucvMatch[0], '');
          }
          dirStr = dirStr.trim();
          const finalDir = tagPrefix + dirStr;

          data.push([
            'Sin Grupo',
            pub.nombre,
            entry.member.rol || 'Publicador',
            finalDir,
            pub.telefono_personal || '',
            pub.contacto_emergencia || '',
          ]);
        });

        const ws = XLSX.utils.aoa_to_sheet(data);
        XLSX.utils.book_append_sheet(wb, ws, 'Directorio');
        XLSX.writeFile(wb, 'Directorio_Grupos.xlsx');
      })
      .catch((err) => {
        console.error('Error cargando xlsx', err);
      });
  };

  if (groupGroups.length === 0 && unassigned.length === 0) {
    return (
      <div className="ds-card p-10 text-center text-sm text-slate-500 dark:text-slate-400">
        No hay datos para mostrar en el directorio.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Control Toolbar */}
      <div className="ds-card p-3 sm:p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-3">
          <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300 shrink-0">
            <Users className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            <span>Opciones de Directorio</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <label className="inline-flex items-center gap-2 cursor-pointer px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-xs font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap">
              <input
                type="checkbox"
                checked={compactView}
                onChange={(e) => setCompactView(e.target.checked)}
                className="w-4 h-4 accent-blue-600 rounded cursor-pointer"
              />
              <span>Vista Compacta (2 Columnas)</span>
            </label>

            <label className="inline-flex items-center gap-2 cursor-pointer px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-xs font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap">
              <input
                type="checkbox"
                checked={showAddresses}
                onChange={(e) => setShowAddresses(e.target.checked)}
                className="w-4 h-4 accent-blue-600 rounded cursor-pointer"
              />
              <span>Mostrar Direcciones</span>
            </label>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 shrink-0">
          <button
            type="button"
            onClick={handleDownloadPDF}
            disabled={isProcessing}
            className="ds-btn-secondary py-2 px-3 text-xs cursor-pointer"
          >
            {isProcessing ? (
              <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
            ) : (
              <FileText className="w-4 h-4 text-rose-500" />
            )}
            <span>PDF</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadExcel}
            disabled={isProcessing}
            className="ds-btn-secondary py-2 px-3 text-xs cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span>Excel</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadPNG}
            disabled={isProcessing}
            className="ds-btn-secondary py-2 px-3 text-xs cursor-pointer"
          >
            {isProcessing ? (
              <Loader2 className="w-4 h-4 animate-spin text-teal-600" />
            ) : (
              <ImageIcon className="w-4 h-4 text-teal-600 dark:text-teal-400" />
            )}
            <span>PNG</span>
          </button>

          <button
            type="button"
            onClick={handlePrint}
            disabled={isProcessing}
            className="ds-btn-primary py-2 px-3.5 text-xs cursor-pointer"
          >
            {isProcessing ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Printer className="w-4 h-4" />
            )}
            <span>Imprimir</span>
          </button>
        </div>
      </div>

      {/* Physical A4 Paper Preview */}
      <div className="w-full overflow-x-auto flex justify-center pb-8">
        <div className="w-[794px] bg-white text-slate-900 shadow-lg border border-slate-200 dark:border-slate-700 p-5 rounded-lg">
          <GlobalDirectoryTemplate
            elementId="global-directory-content"
            groupGroups={groupGroups}
            unassigned={unassigned}
            compact={compactView}
            showAddresses={showAddresses}
          />
        </div>
      </div>
    </div>
  );
};

export default GlobalDirectory;
