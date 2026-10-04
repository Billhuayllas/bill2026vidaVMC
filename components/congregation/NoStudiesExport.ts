import html2canvas from 'html2canvas';
import { PublisherWithoutStudies } from './types';

interface ExportNoStudiesOptions {
    month: string;
    groupName?: string;
    groupId?: number | 'all';
    publishers: PublisherWithoutStudies[];
    congregationName?: string;
}

export async function exportNoStudiesToPng(options: ExportNoStudiesOptions): Promise<void> {
    const { month, groupName, groupId, publishers, congregationName = 'Congregación' } = options;
    const isAll = groupId === 'all' || !groupName;

    // Filter publishers if specific group
    const targetPublishers = isAll 
        ? publishers 
        : publishers.filter(p => p.groupId === groupId || p.groupName === groupName);

    const totalCount = targetPublishers.length;
    const pioneersCount = targetPublishers.filter(p => p.role.includes('Precursor')).length;
    const regularPubsCount = totalCount - pioneersCount;

    // Group publishers by group name for organized view
    const groupedMap = new Map<string, PublisherWithoutStudies[]>();
    targetPublishers.forEach(p => {
        const gName = p.groupName || `Grupo ${p.groupId}`;
        if (!groupedMap.has(gName)) {
            groupedMap.set(gName, []);
        }
        groupedMap.get(gName)!.push(p);
    });

    const sortedGroupNames = Array.from(groupedMap.keys()).sort((a, b) => {
        const numA = parseInt(a.replace(/\D/g, ''), 10) || 0;
        const numB = parseInt(b.replace(/\D/g, ''), 10) || 0;
        return numA - numB;
    });

    // Create container
    const container = document.createElement('div');
    container.style.position = 'fixed';
    container.style.left = '-9999px';
    container.style.top = '0';
    container.style.width = '880px';
    container.style.backgroundColor = '#ffffff';
    container.style.color = '#0f172a';
    container.style.fontFamily = 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    container.style.padding = '18px 20px';
    container.style.boxSizing = 'border-box';

    const titleText = isAll 
        ? 'Publicadores y Precursores Sin Estudios Bíblicos' 
        : `Sin Estudios Bíblicos • ${groupName}`;

    // Helper for role pill
    const renderRoleBadge = (role: string) => {
        if (role.includes('Regular')) {
            return '<span style="background: #dbeafe; color: #1e40af; font-size: 9.5px; font-weight: 800; padding: 1.5px 5px; border-radius: 4px; border: 1px solid #bfdbfe;">PR</span>';
        }
        if (role.includes('Auxiliar')) {
            return '<span style="background: #fef3c7; color: #92400e; font-size: 9.5px; font-weight: 800; padding: 1.5px 5px; border-radius: 4px; border: 1px solid #fde68a;">PA</span>';
        }
        if (role.includes('Especial')) {
            return '<span style="background: #f3e8ff; color: #6b21a8; font-size: 9.5px; font-weight: 800; padding: 1.5px 5px; border-radius: 4px; border: 1px solid #ddd6fe;">PE</span>';
        }
        return '<span style="background: #f1f5f9; color: #475569; font-size: 9.5px; font-weight: 700; padding: 1.5px 5px; border-radius: 4px; border: 1px solid #e2e8f0;">Pub</span>';
    };

    // Helper for status badge (strictly NO hours)
    const renderStatusBadge = (status: 'cero_estudios' | 'sin_informe') => {
        if (status === 'cero_estudios') {
            return '<span style="background: #f8fafc; color: #334155; border: 1px solid #cbd5e1; font-size: 9.5px; font-weight: 700; padding: 1.5px 6px; border-radius: 4px; white-space: nowrap;">✓ 0 estudios</span>';
        }
        return '<span style="background: #fff1f2; color: #be123c; border: 1px solid #fecdd3; font-size: 9.5px; font-weight: 700; padding: 1.5px 6px; border-radius: 4px; white-space: nowrap;">⚠ Sin informe</span>';
    };

    let bodyHtml = '';

    if (sortedGroupNames.length === 0) {
        bodyHtml = `
            <div style="text-align: center; padding: 30px 20px; background: #f8fafc; border-radius: 10px; border: 1px dashed #cbd5e1; color: #64748b; font-size: 13px;">
                ¡Excelente! No hay publicadores sin cursos bíblicos registrados en este mes.
            </div>
        `;
    } else if (isAll) {
        // Multi-group: 2-column grid of group cards for ultra-compact 1-sheet fit
        let groupCardsHtml = '';
        sortedGroupNames.forEach(gName => {
            const list = groupedMap.get(gName) || [];
            const gPioneers = list.filter(p => p.role.includes('Precursor')).length;
            const gPubs = list.length - gPioneers;

            let rowsHtml = '';
            list.forEach((pub, idx) => {
                const rowBg = idx % 2 === 0 ? '#ffffff' : '#f8fafc';
                rowsHtml += `
                    <tr style="background-color: ${rowBg}; border-bottom: 1px solid #f1f5f9;">
                        <td style="padding: 3.5px 6px; font-size: 10.5px; color: #94a3b8; font-weight: 600; width: 20px; text-align: center;">${idx + 1}</td>
                        <td style="padding: 3.5px 6px; font-size: 11px; font-weight: 700; color: #1e293b; max-width: 170px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">
                            ${pub.fullName || pub.publisherName}
                        </td>
                        <td style="padding: 3.5px 4px; text-align: center; width: 34px;">
                            ${renderRoleBadge(pub.role)}
                        </td>
                        <td style="padding: 3.5px 6px; text-align: right; width: 80px;">
                            ${renderStatusBadge(pub.status)}
                        </td>
                    </tr>
                `;
            });

            groupCardsHtml += `
                <div style="border: 2px solid #6366f1; border-top: 4px solid #312e81; border-radius: 8px; overflow: hidden; background: #ffffff; break-inside: avoid; box-shadow: 0 1px 3px rgba(0,0,0,0.05);">
                    <div style="background: #1e1b4b; padding: 6px 10px; border-bottom: 3px solid #6366f1; display: flex; justify-content: space-between; align-items: center;">
                        <div style="font-weight: 900; font-size: 12.5px; color: #ffffff; letter-spacing: 0.05em; text-transform: uppercase; display: flex; align-items: center; gap: 6px;">
                            <span style="display: inline-block; width: 7px; height: 7px; border-radius: 2px; background: #a5b4fc;"></span>
                            <span>${gName.toUpperCase()}</span>
                        </div>
                        <div style="font-size: 10px; font-weight: 800; color: #e0e7ff; background: rgba(255, 255, 255, 0.16); padding: 2px 7px; border-radius: 4px; border: 1px solid rgba(255, 255, 255, 0.25);">
                            Total: <strong style="color: #ffffff; font-size: 11px;">${list.length}</strong> (${gPioneers} prec., ${gPubs} pub.)
                        </div>
                    </div>
                    <table style="width: 100%; border-collapse: collapse;">
                        <tbody>
                            ${rowsHtml}
                        </tbody>
                    </table>
                </div>
            `;
        });

        bodyHtml = `
            <div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 10px; align-items: start;">
                ${groupCardsHtml}
            </div>
        `;
    } else {
        // Single group: render 2-column list of publishers inside this group
        const list = targetPublishers;
        const midPoint = Math.ceil(list.length / 2);
        const col1 = list.slice(0, midPoint);
        const col2 = list.slice(midPoint);

        const renderColumn = (colList: PublisherWithoutStudies[], startIndex: number) => {
            let rowsHtml = '';
            colList.forEach((pub, idx) => {
                const actualIndex = startIndex + idx;
                const rowBg = idx % 2 === 0 ? '#ffffff' : '#f8fafc';
                rowsHtml += `
                    <tr style="background-color: ${rowBg}; border-bottom: 1px solid #f1f5f9;">
                        <td style="padding: 4px 8px; font-size: 11px; color: #94a3b8; font-weight: 600; width: 22px; text-align: center;">${actualIndex + 1}</td>
                        <td style="padding: 4px 8px; font-size: 11.5px; font-weight: 700; color: #1e293b;">
                            ${pub.fullName || pub.publisherName}
                        </td>
                        <td style="padding: 4px 6px; text-align: center; width: 40px;">
                            ${renderRoleBadge(pub.role)}
                        </td>
                        <td style="padding: 4px 8px; text-align: right; width: 90px;">
                            ${renderStatusBadge(pub.status)}
                        </td>
                    </tr>
                `;
            });

            return `
                <table style="width: 100%; border-collapse: collapse;">
                    <tbody>
                        ${rowsHtml}
                    </tbody>
                </table>
            `;
        };

        bodyHtml = `
            <div style="border: 2px solid #6366f1; border-top: 4px solid #312e81; border-radius: 8px; overflow: hidden; background: #ffffff; box-shadow: 0 1px 3px rgba(0,0,0,0.05);">
                <div style="background: #1e1b4b; padding: 7px 12px; border-bottom: 3px solid #6366f1; display: flex; justify-content: space-between; align-items: center;">
                    <div style="font-weight: 900; font-size: 13.5px; color: #ffffff; letter-spacing: 0.05em; text-transform: uppercase; display: flex; align-items: center; gap: 6px;">
                        <span style="display: inline-block; width: 7px; height: 7px; border-radius: 2px; background: #a5b4fc;"></span>
                        <span>${(groupName || `GRUPO ${groupId}`).toUpperCase()}</span>
                    </div>
                    <div style="font-size: 10.5px; font-weight: 800; color: #e0e7ff; background: rgba(255, 255, 255, 0.16); padding: 2px 8px; border-radius: 4px; border: 1px solid rgba(255, 255, 255, 0.25);">
                        Total: <strong style="color: #ffffff; font-size: 11.5px;">${list.length}</strong> (${pioneersCount} prec., ${regularPubsCount} pub.)
                    </div>
                </div>
                <div style="display: grid; grid-template-columns: ${list.length > 6 ? 'repeat(2, 1fr)' : '1fr'}; gap: 0px; border-collapse: collapse;">
                    <div style="${list.length > 6 ? 'border-right: 1.5px solid #e2e8f0;' : ''}">
                        ${renderColumn(col1, 0)}
                    </div>
                    ${list.length > 6 ? `<div>${renderColumn(col2, col1.length)}</div>` : ''}
                </div>
            </div>
        `;
    }

    container.innerHTML = `
        <!-- Compact Header -->
        <div style="border-bottom: 2px solid #7c3aed; padding-bottom: 10px; margin-bottom: 10px; display: flex; justify-content: space-between; align-items: center;">
            <div>
                <div style="font-size: 9.5px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.08em; color: #7c3aed;">
                    ${congregationName} • REPORTE RESUMIDO DE ESTUDIOS BÍBLICOS
                </div>
                <div style="font-size: 16px; font-weight: 900; color: #0f172a; line-height: 1.2; margin-top: 1px;">
                    ${titleText}
                </div>
                <div style="font-size: 11px; color: #64748b; font-weight: 600; margin-top: 2px;">
                    Mes: <span style="color: #2563eb; font-weight: 800;">${month}</span>
                </div>
            </div>
            
            <!-- Compact Metrics Pills in Header -->
            <div style="display: flex; align-items: center; gap: 6px;">
                <div style="background: #faf5ff; border: 1px solid #d8b4fe; padding: 4px 10px; border-radius: 8px; text-align: center;">
                    <span style="font-size: 9px; font-weight: 800; color: #7c3aed; text-transform: uppercase; display: block;">Total Sin Estudios</span>
                    <strong style="font-size: 15px; font-weight: 900; color: #581c87; line-height: 1;">${totalCount}</strong>
                </div>
                <div style="background: #eff6ff; border: 1px solid #bfdbfe; padding: 4px 8px; border-radius: 8px; text-align: center;">
                    <span style="font-size: 9px; font-weight: 800; color: #2563eb; text-transform: uppercase; display: block;">Precursores</span>
                    <strong style="font-size: 15px; font-weight: 900; color: #1e3a8a; line-height: 1;">${pioneersCount}</strong>
                </div>
                <div style="background: #f8fafc; border: 1px solid #cbd5e1; padding: 4px 8px; border-radius: 8px; text-align: center;">
                    <span style="font-size: 9px; font-weight: 800; color: #475569; text-transform: uppercase; display: block;">Publicadores</span>
                    <strong style="font-size: 15px; font-weight: 900; color: #0f172a; line-height: 1;">${regularPubsCount}</strong>
                </div>
            </div>
        </div>

        <!-- Body Grid -->
        ${bodyHtml}

        <!-- Compact Footer -->
        <div style="margin-top: 10px; padding-top: 6px; border-top: 1px solid #e2e8f0; display: flex; justify-content: space-between; font-size: 9.5px; color: #94a3b8; font-weight: 600;">
            <span>Reporte exclusivo de cursos bíblicos • Registro de Congregación</span>
            <span>Generado: ${new Date().toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' })}</span>
        </div>
    `;

    document.body.appendChild(container);

    try {
        const canvas = await html2canvas(container, {
            scale: 2,
            useCORS: true,
            backgroundColor: '#ffffff',
            logging: false
        });

        const dataUrl = canvas.toDataURL('image/png');
        const link = document.createElement('a');
        const filename = isAll
            ? `Sin_Estudios_Congregacion_${month}.png`
            : `Sin_Estudios_${(groupName || `Grupo_${groupId}`).replace(/\s+/g, '_')}_${month}.png`;

        link.download = filename;
        link.href = dataUrl;
        link.click();
    } finally {
        if (container.parentNode) {
            container.parentNode.removeChild(container);
        }
    }
}
