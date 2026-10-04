
export const isPioneerRole = (role?: string): boolean => {
    if (!role) return false;
    return role.includes('Precursor Regular') || role.includes('Precursor Auxiliar') || role.includes('Precursor Especial');
};

export const getPioneerMissingHoursStatus = (role?: string, report?: { horas?: any; horas_especiales?: any; participo?: any; notas?: string } | null): 'sin_informe' | 'cero_horas' | 'no_participo' | null => {
    if (!role) return null;
    // Only regular and special pioneers are flagged for missing hours; auxiliary pioneers can be enrolled in advance for future months without hours
    const isRegularOrSpecial = role.includes('Precursor Regular') || role.includes('Precursor Especial');
    if (!isRegularOrSpecial) return null;
    if (!report) return 'sin_informe';

    let h = Number(report.horas || 0);
    let he = Number(report.horas_especiales || 0);
    if ((report.horas_especiales === null || report.horas_especiales === undefined) && report.notas) {
        const matchHe = report.notas.match(/\{\{he:(\d+(\.\d+)?)\}\}/);
        if (matchHe) he = parseFloat(matchHe[1]);
    }
    const totalHours = h + he;

    if (report.participo === false) return 'no_participo';
    if (totalHours < 1) return 'cero_horas';
    return null;
};

export const getAvatarColor = (name: string) => {
    if (!name) return '#9ca3af'; // Fallback color
    const colors = ['#ef4444', '#f97316', '#f59e0b', '#22c55e', '#14b8a6', '#3b82f6', '#6366f1', '#a855f7', '#ec4899'];
    let hash = 0;
    for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
    return colors[Math.abs(hash) % colors.length];
};

export const formatMonth = (dateStr: string) => {
    if (!dateStr) return '';
    try {
        const parts = dateStr.split('-');
        if (parts.length < 2) return dateStr;
        const year = parseInt(parts[0]);
        const month = parseInt(parts[1]);
        if (isNaN(year) || isNaN(month)) return dateStr;
        
        const date = new Date(year, month - 1);
        if (isNaN(date.getTime())) return dateStr;
        
        // Capitalize first letter
        const formatted = date.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' });
        return formatted.charAt(0).toUpperCase() + formatted.slice(1);
    } catch (e) {
        return dateStr;
    }
};

export const cleanNotes = (rawNotes: string): string => {
    return (rawNotes || '')
        .replace(/\{\{locked:(true|false)\}\}/g, '')
        .replace(/\{\{participo:(true|false)\}\}/g, '')
        .replace(/\{\{precursor_auxiliar:(true|false)\}\}/g, '')
        .replace(/\{\{horas_especiales:\d+\}\}/g, '')
        .replace(/\{\{he:\d+\}\}/g, '')
        .replace(/\{\{rol:.*?\}\}/g, '')
        .replace(/\{\{grupo_id:.*?\}\}/g, '')
        .replace(/\{\{.*?\}\}/g, '')
        .trim();
};

export const isReportAuxiliar = (r: any): boolean => {
    if (!r) return false;
    const raw = r.notas || '';
    if (raw.includes('{{precursor_auxiliar:true}}')) return true;
    const matchRol = raw.match(/\{\{rol:(.*?)\}\}/i);
    if (matchRol) {
        const rolVal = matchRol[1].toLowerCase();
        if (rolVal.includes('auxiliar')) return true;
    }
    if (r.rol && typeof r.rol === 'string' && r.rol.toLowerCase().includes('auxiliar')) {
        return true;
    }
    return false;
};

export const formatRoleForChanges = (role: string): string => {
    if (!role) return 'Publicador';
    const parts = role.split(',').map(p => p.trim());
    
    const isAnciano = parts.includes('Anciano');
    const isSiervo = parts.includes('Siervo ministerial');
    const isAuxiliar = parts.includes('Precursor Auxiliar');
    const isRegular = parts.includes('Precursor Regular');
    const isEspecial = parts.includes('Precursor Especial');
    const isMisionero = parts.includes('Misionero');

    const standard = ['Anciano', 'Siervo ministerial', 'Precursor Auxiliar', 'Precursor Regular', 'Precursor Especial', 'Misionero', 'Publicador'];
    const customs = parts.filter(p => !standard.includes(p));

    let displayRole = '';

    if (isAnciano) {
        if (isAuxiliar) displayRole = 'Auxiliar Anciano';
        else if (isRegular) displayRole = 'Precursor Regular y Anciano';
        else if (isEspecial) displayRole = 'Precursor Especial y Anciano';
        else displayRole = 'Publicador Anciano';
    } else if (isSiervo) {
        if (isAuxiliar) displayRole = 'Auxiliar Siervo Ministerial';
        else if (isRegular) displayRole = 'Precursor Regular y Siervo Ministerial';
        else if (isEspecial) displayRole = 'Precursor Especial y Siervo Ministerial';
        else displayRole = 'Publicador Siervo Ministerial';
    } else {
        if (isAuxiliar) displayRole = 'Precursor Auxiliar';
        else if (isRegular) displayRole = 'Precursor Regular';
        else if (isEspecial) displayRole = 'Precursor Especial';
        else displayRole = 'Publicador';
    }

    if (isMisionero) {
        displayRole += ' (Misionero)';
    }

    if (customs.length > 0) {
        displayRole += ` (${customs.join(', ')})`;
    }

    return displayRole;
};

/**
 * Parses a YYYY-MM month string and returns the corresponding Theocratic Service Year.
 * (Months 09 through 12 belong to service year Y+1, months 01 through 08 belong to service year Y).
 */
export const getServiceYearFromYm = (ym: string): number => {
    if (!ym) return new Date().getFullYear();
    const parts = ym.split('-');
    const y = parseInt(parts[0], 10);
    const m = parseInt(parts[1], 10);
    if (isNaN(y) || isNaN(m)) return new Date().getFullYear();
    return m >= 9 ? y + 1 : y;
};

/**
 * Calculates the appropriate default service year.
 * The JW service year runs from September (month 9) to August (month 8).
 * During September (month 9), congregations compile and close August reports (which belong to currentYear).
 * Reports for September (new year) are collected starting in October (month 10).
 * If reports are provided and the candidate year has no reports, it automatically defaults to the
 * latest year that actually has recorded reports.
 */
export const calculateDefaultServiceYear = (reports?: Array<{ mes?: string }>): number => {
    const now = new Date();
    const curM = now.getMonth() + 1;
    const curY = now.getFullYear();

    // In September (curM === 9), the active compiled data belongs to currentYear (ended in August).
    // Starting in October (curM >= 10), reports for the new service year start arriving.
    let candidateYear = curM >= 10 ? curY + 1 : curY;

    if (reports && reports.length > 0) {
        const yearsWithReports = new Set<number>();
        reports.forEach(r => {
            if (r.mes) {
                yearsWithReports.add(getServiceYearFromYm(r.mes));
            }
        });

        if (yearsWithReports.size > 0) {
            // If the candidate year does not have any recorded reports,
            // fall back to the most recent year with actual data.
            if (!yearsWithReports.has(candidateYear)) {
                return Math.max(...Array.from(yearsWithReports));
            }
        }
    }

    return candidateYear;
};

/**
 * Generates an array of service years for dropdown selection,
 * ensuring all years with data plus adjacent years are included.
 */
export const getAvailableServiceYears = (baseYear?: number, reports?: Array<{ mes?: string }>): number[] => {
    const defaultYear = baseYear || calculateDefaultServiceYear(reports);
    const yearsSet = new Set<number>();

    // Add baseline range
    yearsSet.add(defaultYear + 1);
    yearsSet.add(defaultYear);
    yearsSet.add(defaultYear - 1);
    yearsSet.add(defaultYear - 2);

    // Add any years present in reports
    if (reports && reports.length > 0) {
        reports.forEach(r => {
            if (r.mes) {
                yearsSet.add(getServiceYearFromYm(r.mes));
            }
        });
    }

    return Array.from(yearsSet).sort((a, b) => b - a);
};
