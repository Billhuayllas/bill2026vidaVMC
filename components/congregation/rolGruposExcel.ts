import ExcelJS from 'exceljs';

export interface ExcelGroupRow {
    n: string;
    z: string;
    nombre: string;
    cargo: string;
}

export interface ExcelGroupData {
    index: number;
    nombreGrupo: string;
    filas: ExcelGroupRow[];
}

export interface ExportRolGruposExcelParams {
    titulo: string;
    subtitulo: string;
    grupos: ExcelGroupData[];
    fontSize: number;
    titleFontSize: number;
    subtitleFontSize: number;
    pageMargin: number;
    rowPadding: number;
    groupGap: number;
}

const displayRoleForExcel = (cargo: string, nombre: string): string => {
    if (!nombre || !nombre.trim()) return '';
    const c = cargo ? cargo.trim() : '';
    if (c === '') return 'PUB';
    if (c.toUpperCase() === 'PUBLICADOR') return 'PUB';
    return c;
};

const getExcelRoleColors = (roleStr: string, nameStr: string): { bgArgb: string; fontArgb: string; bold: boolean } => {
    if (!nameStr || !nameStr.trim()) {
        return { bgArgb: 'FFFFFFFF', fontArgb: 'FF1E293B', bold: false };
    }
    const r = roleStr.trim().toUpperCase();
    if (r === 'ANC' || r.startsWith('ANC/') || r.includes('/ANC') || r.includes('ANC')) {
        return { bgArgb: 'FFEFF6FF', fontArgb: 'FF1E3A8A', bold: true };
    }
    if (r === 'SM' || r.startsWith('SM/') || r.includes('/SM') || r.includes('SM')) {
        return { bgArgb: 'FFF0FDF4', fontArgb: 'FF166534', bold: true };
    }
    if (
        r === 'PR' ||
        r === 'PA' ||
        r === 'PE' ||
        r === 'P.REGULAR' ||
        r === 'P.AUXILIAR' ||
        r === 'P.ESPECIAL' ||
        r.includes('PR') ||
        r.includes('PA') ||
        r.includes('PE')
    ) {
        return { bgArgb: 'FFFDF4FF', fontArgb: 'FF701A75', bold: true };
    }
    if (r === 'PUB' || r === 'PUBLICADOR') {
        return { bgArgb: 'FFFFFFFF', fontArgb: 'FF1E293B', bold: true };
    }
    return { bgArgb: 'FFFFFFFF', fontArgb: 'FF1E293B', bold: false };
};

export async function exportRolGruposToExcel({
    titulo,
    subtitulo,
    grupos,
    fontSize,
    titleFontSize,
    subtitleFontSize,
    pageMargin,
    rowPadding,
    groupGap,
}: ExportRolGruposExcelParams): Promise<void> {
    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'Gestor VMC';
    workbook.created = new Date();

    const marginInches = Math.max(0.15, Math.min(0.85, pageMargin / 25.4));
    const baseDataFontSize = Math.max(8, Math.min(13, Number((fontSize * 0.92).toFixed(1))));
    const computedRowHeight = Math.max(14, Math.min(24, Number((11.5 + rowPadding * 1.45).toFixed(1))));
    const computedGapHeight = Math.max(8, Math.min(22, Number((groupGap * 0.95).toFixed(1))));

    // =========================================================================
    // HOJA 1: ROL VISUAL (3x2 CUADROS CON ESTILOS COMPLETOS A4)
    // =========================================================================
    const sheet = workbook.addWorksheet('Rol de Grupos', {
        views: [{ showGridLines: false }],
        pageSetup: {
            paperSize: 9, // A4
            orientation: 'portrait',
            fitToPage: true,
            fitToWidth: 1,
            fitToHeight: 1,
            horizontalCentered: true,
            verticalCentered: false,
            margins: {
                left: marginInches,
                right: marginInches,
                top: marginInches,
                bottom: marginInches,
                header: 0.1,
                footer: 0.1,
            },
        },
    });

    // 14 columns: [G1/G4: 1..4] [Spacer: 5] [G2/G5: 6..9] [Spacer: 10] [G3/G6: 11..14]
    sheet.columns = [
        { width: 4.3 },  // A: Nº
        { width: 4.5 },  // B: Z
        { width: 22.5 }, // C: Nombre
        { width: 10.5 }, // D: Desig.
        { width: 1.8 },  // E: Separador
        { width: 4.3 },  // F: Nº
        { width: 4.5 },  // G: Z
        { width: 22.5 }, // H: Nombre
        { width: 10.5 }, // I: Desig.
        { width: 1.8 },  // J: Separador
        { width: 4.3 },  // K: Nº
        { width: 4.5 },  // L: Z
        { width: 22.5 }, // M: Nombre
        { width: 10.5 }, // N: Desig.
    ];

    // Row 1: Título
    sheet.mergeCells(1, 1, 1, 14);
    const titleCell = sheet.getCell(1, 1);
    titleCell.value = (titulo || 'Rol de Grupos de Predicación').toUpperCase();
    titleCell.font = {
        name: 'Calibri',
        size: Math.max(12, Math.min(20, Math.round(titleFontSize * 0.88))),
        bold: true,
        color: { argb: 'FF1E3A8A' },
    };
    titleCell.alignment = { horizontal: 'center', vertical: 'middle' };
    titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFFFFF' } };
    sheet.getRow(1).height = 24;

    // Row 2: Subtítulo + línea inferior azul
    sheet.mergeCells(2, 1, 2, 14);
    const subtitleCell = sheet.getCell(2, 1);
    subtitleCell.value = (subtitulo || '').toUpperCase();
    subtitleCell.font = {
        name: 'Calibri',
        size: Math.max(8.5, Math.min(14, Math.round(subtitleFontSize * 0.9))),
        bold: true,
        color: { argb: 'FF475569' },
    };
    subtitleCell.alignment = { horizontal: 'center', vertical: 'middle' };
    for (let col = 1; col <= 14; col++) {
        const c = sheet.getCell(2, col);
        c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFFFFF' } };
        c.border = {
            bottom: { style: 'medium', color: { argb: 'FF1E3A8A' } },
        };
    }
    sheet.getRow(2).height = 17;

    // Row 3: Espacio debajo del título
    sheet.getRow(3).height = 8;

    const frameBorderColor = { argb: 'FF1E3A8A' };
    const innerBorderColor = { argb: 'FF94A3B8' };

    const writeGroupBlock = (groupIndices: number[], startRow: number): number => {
        const blockGroups = groupIndices.map(
            (idx) => grupos.find((g) => g.index === idx) || { index: idx, nombreGrupo: `Grupo ${idx}`, filas: [] }
        );
        const maxRows = Math.max(1, ...blockGroups.map((g) => g.filas.length));

        const colOffsets = [1, 6, 11];

        // 1. Banner de cada grupo
        sheet.getRow(startRow).height = 19;
        blockGroups.forEach((grp, idxInBlock) => {
            const cStart = colOffsets[idxInBlock];
            sheet.mergeCells(startRow, cStart, startRow, cStart + 3);
            for (let offset = 0; offset < 4; offset++) {
                const cell = sheet.getCell(startRow, cStart + offset);
                if (offset === 0) {
                    cell.value = (grp.nombreGrupo || `Grupo ${grp.index}`).toUpperCase();
                }
                cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E3A8A' } };
                cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
                cell.alignment = { horizontal: 'center', vertical: 'middle' };
                cell.border = {
                    top: { style: 'medium', color: frameBorderColor },
                    bottom: { style: 'thin', color: frameBorderColor },
                    left: offset === 0 ? { style: 'medium', color: frameBorderColor } : undefined,
                    right: offset === 3 ? { style: 'medium', color: frameBorderColor } : undefined,
                };
            }
        });

        // 2. Cabecera de columnas (Nº, Z, Nombre, Desig.)
        const headerRowIdx = startRow + 1;
        sheet.getRow(headerRowIdx).height = 16;
        const headers = ['Nº', 'Z', 'Nombre', 'Desig.'];
        blockGroups.forEach((_, idxInBlock) => {
            const cStart = colOffsets[idxInBlock];
            headers.forEach((label, colOffset) => {
                const cell = sheet.getCell(headerRowIdx, cStart + colOffset);
                cell.value = label;
                cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F5F9' } };
                cell.font = { name: 'Calibri', size: 8.5, bold: true, color: { argb: 'FF334155' } };
                cell.alignment = {
                    horizontal: colOffset === 2 ? 'left' : 'center',
                    vertical: 'middle',
                    indent: colOffset === 2 ? 1 : 0,
                };
                cell.border = {
                    top: { style: 'thin', color: innerBorderColor },
                    bottom: { style: 'thin', color: innerBorderColor },
                    left: {
                        style: colOffset === 0 ? 'medium' : 'thin',
                        color: colOffset === 0 ? frameBorderColor : innerBorderColor,
                    },
                    right: {
                        style: colOffset === 3 ? 'medium' : 'thin',
                        color: colOffset === 3 ? frameBorderColor : innerBorderColor,
                    },
                };
            });
        });

        // 3. Filas de datos
        for (let rIdx = 0; rIdx < maxRows; rIdx++) {
            const excelRowIdx = startRow + 2 + rIdx;
            const isLastRow = rIdx === maxRows - 1;
            sheet.getRow(excelRowIdx).height = computedRowHeight;

            blockGroups.forEach((grp, idxInBlock) => {
                const cStart = colOffsets[idxInBlock];
                const row = grp.filas[rIdx] || { n: String(rIdx + 1), z: '', nombre: '', cargo: '' };
                const roleLabel = displayRoleForExcel(row.cargo, row.nombre);
                const roleColors = getExcelRoleColors(roleLabel, row.nombre);

                // Nº
                const cellN = sheet.getCell(excelRowIdx, cStart);
                cellN.value = row.n || '';
                cellN.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFFFFF' } };
                cellN.font = { name: 'Calibri', size: baseDataFontSize, bold: true, color: { argb: 'FF64748B' } };
                cellN.alignment = { horizontal: 'center', vertical: 'middle' };
                cellN.border = {
                    top: { style: 'thin', color: innerBorderColor },
                    bottom: { style: isLastRow ? 'medium' : 'thin', color: isLastRow ? frameBorderColor : innerBorderColor },
                    left: { style: 'medium', color: frameBorderColor },
                    right: { style: 'thin', color: innerBorderColor },
                };

                // Z
                const cellZ = sheet.getCell(excelRowIdx, cStart + 1);
                cellZ.value = row.z || '';
                cellZ.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFFFFF' } };
                cellZ.font = { name: 'Calibri', size: baseDataFontSize, bold: true, color: { argb: 'FF1E293B' } };
                cellZ.alignment = { horizontal: 'center', vertical: 'middle' };
                cellZ.border = {
                    top: { style: 'thin', color: innerBorderColor },
                    bottom: { style: isLastRow ? 'medium' : 'thin', color: isLastRow ? frameBorderColor : innerBorderColor },
                    left: { style: 'thin', color: innerBorderColor },
                    right: { style: 'thin', color: innerBorderColor },
                };

                // Nombre
                const cellNombre = sheet.getCell(excelRowIdx, cStart + 2);
                cellNombre.value = row.nombre || '';
                cellNombre.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFFFFF' } };
                cellNombre.font = { name: 'Calibri', size: baseDataFontSize, bold: false, color: { argb: 'FF1E293B' } };
                cellNombre.alignment = { horizontal: 'left', vertical: 'middle', indent: 1, wrapText: true };
                cellNombre.border = {
                    top: { style: 'thin', color: innerBorderColor },
                    bottom: { style: isLastRow ? 'medium' : 'thin', color: isLastRow ? frameBorderColor : innerBorderColor },
                    left: { style: 'thin', color: innerBorderColor },
                    right: { style: 'thin', color: innerBorderColor },
                };

                // Desig.
                const cellDesig = sheet.getCell(excelRowIdx, cStart + 3);
                cellDesig.value = roleLabel;
                cellDesig.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: roleColors.bgArgb } };
                cellDesig.font = {
                    name: 'Calibri',
                    size: Math.max(7.5, baseDataFontSize - 0.5),
                    bold: roleColors.bold,
                    color: { argb: roleColors.fontArgb },
                };
                cellDesig.alignment = { horizontal: 'center', vertical: 'middle' };
                cellDesig.border = {
                    top: { style: 'thin', color: innerBorderColor },
                    bottom: { style: isLastRow ? 'medium' : 'thin', color: isLastRow ? frameBorderColor : innerBorderColor },
                    left: { style: 'thin', color: innerBorderColor },
                    right: { style: 'medium', color: frameBorderColor },
                };
            });
        }

        return startRow + 2 + maxRows;
    };

    const nextRowAfterBlock1 = writeGroupBlock([1, 2, 3], 4);
    sheet.getRow(nextRowAfterBlock1).height = computedGapHeight;
    writeGroupBlock([4, 5, 6], nextRowAfterBlock1 + 1);

    // =========================================================================
    // HOJA 2: LISTA FILTRABLE (CON AUTOFILTRO Y ESTILOS PARA ORDENAR/CAMBIAR)
    // =========================================================================
    const listSheet = workbook.addWorksheet('Lista por Filtros', {
        views: [{ state: 'frozen', ySplit: 1 }],
        pageSetup: {
            paperSize: 9,
            orientation: 'portrait',
            fitToPage: true,
            fitToWidth: 1,
            fitToHeight: 0,
        },
    });

    listSheet.columns = [
        { header: 'Grupo', key: 'grupo', width: 16 },
        { header: 'Nº', key: 'n', width: 7 },
        { header: 'Zona', key: 'z', width: 8 },
        { header: 'Nombre', key: 'nombre', width: 32 },
        { header: 'Designación', key: 'cargo', width: 16 },
    ];

    const listHeaderRow = listSheet.getRow(1);
    listHeaderRow.height = 22;
    listHeaderRow.eachCell((cell) => {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E3A8A' } };
        cell.font = { name: 'Calibri', size: 10.5, bold: true, color: { argb: 'FFFFFFFF' } };
        cell.alignment = { horizontal: 'center', vertical: 'middle' };
        cell.border = {
            top: { style: 'thin', color: frameBorderColor },
            bottom: { style: 'medium', color: frameBorderColor },
            left: { style: 'thin', color: { argb: 'FF3B82F6' } },
            right: { style: 'thin', color: { argb: 'FF3B82F6' } },
        };
    });

    let listRowIdx = 2;
    grupos.forEach((grp) => {
        grp.filas.forEach((row) => {
            if (!row.nombre || !row.nombre.trim()) return;
            const roleLabel = displayRoleForExcel(row.cargo, row.nombre);
            const roleColors = getExcelRoleColors(roleLabel, row.nombre);
            const isAlt = listRowIdx % 2 === 1;
            const rowBg = isAlt ? 'FFF8FAFC' : 'FFFFFFFF';

            const excelRow = listSheet.getRow(listRowIdx);
            excelRow.height = 19;
            excelRow.values = [grp.nombreGrupo, row.n, row.z, row.nombre, roleLabel];

            for (let c = 1; c <= 5; c++) {
                const cell = excelRow.getCell(c);
                const isDesig = c === 5;
                cell.fill = {
                    type: 'pattern',
                    pattern: 'solid',
                    fgColor: { argb: isDesig ? roleColors.bgArgb : rowBg },
                };
                cell.font = {
                    name: 'Calibri',
                    size: 10,
                    bold: isDesig ? roleColors.bold : c === 1 || c === 2,
                    color: { argb: isDesig ? roleColors.fontArgb : 'FF1E293B' },
                };
                cell.alignment = {
                    horizontal: c === 4 ? 'left' : 'center',
                    vertical: 'middle',
                    indent: c === 4 ? 1 : 0,
                };
                cell.border = {
                    top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
                    bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } },
                    left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
                    right: { style: 'thin', color: { argb: 'FFCBD5E1' } },
                };
            }

            listRowIdx++;
        });
    });

    listSheet.autoFilter = {
        from: 'A1',
        to: `E${Math.max(1, listRowIdx - 1)}`,
    };

    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const safeTitle = (titulo || 'Rol_de_Grupos').trim().replace(/\s+/g, '_');
    const safeSub = (subtitulo || 'Congregacion').trim().replace(/\s+/g, '_');
    link.href = url;
    link.download = `${safeTitle}_${safeSub}.xlsx`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}
