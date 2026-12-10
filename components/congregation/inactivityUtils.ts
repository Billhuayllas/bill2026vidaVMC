import { supabase } from '../../lib/supabase';
import { fetchAllRows } from '../../lib/supabasePagination';
import { InactiveCandidate, InactiveMonthDetail } from './types';

export const normalizePersonName = (str: string): string =>
    (str || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/\s+/g, ' ')
        .trim();

export interface ReportParticipationResult {
    participated: boolean;
    reason: string;
    hours: number;
    studies: number;
    hasReport: boolean;
}

/**
 * Evaluates a single `informes_ministerio` row consistently with Mi Grupo (`Entregado / Sí`)
 * and Tarjetas S-21 (`✓`).
 */
export const evaluateReportParticipation = (rep: any): ReportParticipationResult => {
    if (!rep) {
        return {
            participated: false,
            reason: 'Sin informe',
            hours: 0,
            studies: 0,
            hasReport: false,
        };
    }

    const notes: string = rep.notas || '';
    const h = Number(rep.horas || 0);
    let he = Number(rep.horas_especiales || 0);
    if ((rep.horas_especiales === null || rep.horas_especiales === undefined) && notes) {
        const matchHe = notes.match(/\{\{he:(\d+(\.\d+)?)\}\}/);
        if (matchHe) he = parseFloat(matchHe[1]);
    }
    const totalHours = h + he;

    let est = Number(rep.estudios || 0);
    if ((rep.estudios === null || rep.estudios === undefined || est === 0) && notes) {
        const matchEst = notes.match(/\{\{estudios:(\d+)\}\}/);
        if (matchEst) est = parseInt(matchEst[1], 10);
    }

    const explicitFalse = notes.includes('{{participo:false}}') || rep.participo === false;
    const explicitTrue = notes.includes('{{participo:true}}') || rep.participo === true;

    // Numeric activity overrides blank/default flags
    if (totalHours > 0 || est > 0) {
        return {
            participated: true,
            reason: totalHours > 0 ? `${totalHours}h` : `${est} est.`,
            hours: totalHours,
            studies: est,
            hasReport: true,
        };
    }

    if (explicitFalse) {
        const clean = notes.replace(/\{\{.*?\}\}/g, '').trim();
        return {
            participated: false,
            reason: clean ? `No participó (${clean})` : 'No participó',
            hours: 0,
            studies: 0,
            hasReport: true,
        };
    }

    // Consistent with Mi Grupo ("Entregado · Sí") and Tarjetas S-21 ("✓"):
    // Any submitted report row that is NOT explicitly marked participo:false counts as participated.
    if (explicitTrue || rep) {
        return {
            participated: true,
            reason: 'Participó (Sí)',
            hours: 0,
            studies: 0,
            hasReport: true,
        };
    }

    return {
        participated: false,
        reason: '0h',
        hours: 0,
        studies: 0,
        hasReport: true,
    };
};

export const buildLastNMonths = (targetMonth: string, count = 6): string[] => {
    const [currY, currM] = targetMonth.split('-').map(Number);
    if (!currY || !currM) return [];
    const months: string[] = [];
    for (let i = count - 1; i >= 0; i--) {
        const d = new Date(currY, currM - 1 - i, 1);
        months.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
    }
    return months;
};

export interface ComputeInactiveOptions {
    congregationId: number | string;
    targetMonth: string;
    groups: { id: number; nombre: string }[];
    members: { id?: number; grupo_id: number; publicador_nombre: string; rol?: string; created_at?: string | null }[];
    masterPublishers?: { nombre: string; nombre_completo?: string; rol?: string; clasificacion_vmt?: string; created_at?: string | null }[];
}

const extractYm = (dateStr?: string | null): string | undefined => {
    if (!dateStr || typeof dateStr !== 'string' || dateStr.length < 7) return undefined;
    const ym = dateStr.substring(0, 7);
    return /^\d{4}-\d{2}$/.test(ym) ? ym : undefined;
};

/**
 * Fetches paginated `informes_ministerio` rows (bypassing PostgREST's 1,000-row limit)
 * and computes accurate 6-month consecutive non-participation candidates.
 * - Excludes anyone who has already participated in `mes > targetMonth` so viewing
 *   earlier months never falsely marks active publishers as inactive.
 * - Excludes newly added publishers (`created_at > windowStartMonth` without prior report history)
 *   so new publishers ("nuevo ingreso") who will report starting this month are not marked inactive.
 */
export async function computeInactiveCandidates({
    congregationId,
    targetMonth,
    groups,
    members,
    masterPublishers = [],
}: ComputeInactiveOptions): Promise<InactiveCandidate[]> {
    if (!congregationId || !targetMonth || members.length === 0) return [];

    const last6Months = buildLastNMonths(targetMonth, 6);
    if (last6Months.length === 0) return [];
    const windowStartMonth = last6Months[0];

    // Check if the congregation has report tracking on or before windowStartMonth
    let hasCongregationBaseline = true;
    try {
        const { data: baselineRep } = await supabase
            .from('informes_ministerio')
            .select('id')
            .eq('congregation_id', congregationId)
            .lte('mes', windowStartMonth)
            .limit(1);
        hasCongregationBaseline = !!(baselineRep && baselineRep.length > 0);
    } catch {
        hasCongregationBaseline = true;
    }

    // Paginated fetch for ALL reports >= windowStartMonth (covers last6Months + any newer months)
    const histReports = await fetchAllRows(async (start, end) => {
        return await supabase
            .from('informes_ministerio')
            .select('id, mes, publicador_nombre, horas, horas_especiales, estudios, notas')
            .eq('congregation_id', congregationId)
            .gte('mes', windowStartMonth)
            .order('id', { ascending: true })
            .range(start, end);
    });

    // Build alias map between nombre and nombre_completo so reports stored under either name match
    const masterDisplayMap = new Map<string, string>();
    const aliasToCanonical = new Map<string, string>();
    const pubCreatedYmMap = new Map<string, string>();
    const canonicalToAllNames = new Map<string, string[]>();

    (masterPublishers || []).forEach((mp) => {
        if (!mp.nombre) return;
        const normMain = normalizePersonName(mp.nombre);
        masterDisplayMap.set(normMain, mp.nombre_completo || mp.nombre);
        aliasToCanonical.set(normMain, normMain);
        const namesList = [mp.nombre];
        if (mp.nombre_completo) {
            const normFull = normalizePersonName(mp.nombre_completo);
            if (normFull && !aliasToCanonical.has(normFull)) {
                aliasToCanonical.set(normFull, normMain);
            }
            if (mp.nombre_completo !== mp.nombre) namesList.push(mp.nombre_completo);
        }
        canonicalToAllNames.set(normMain, namesList);

        const pubYm = extractYm(mp.created_at);
        if (pubYm && !pubCreatedYmMap.has(normMain)) {
            pubCreatedYmMap.set(normMain, pubYm);
        }
    });

    // Map (canonicalNormName_YYYY-MM) -> best report (preferring participated if duplicate rows exist)
    const histMap = new Map<string, any>();
    const latestActiveMonthByName = new Map<string, string>();
    const earliestReportInWindowByName = new Map<string, string>();

    (histReports || []).forEach((r: any) => {
        if (!r.publicador_nombre || !r.mes) return;
        const rawNorm = normalizePersonName(r.publicador_nombre);
        const canonicalKey = aliasToCanonical.get(rawNorm) || rawNorm;
        const mapKey = `${canonicalKey}_${r.mes}`;

        const prevEarliest = earliestReportInWindowByName.get(canonicalKey);
        if (!prevEarliest || r.mes < prevEarliest) {
            earliestReportInWindowByName.set(canonicalKey, r.mes);
        }

        const evalCurr = evaluateReportParticipation(r);
        const existing = histMap.get(mapKey);
        if (!existing) {
            histMap.set(mapKey, r);
        } else {
            const evalPrev = evaluateReportParticipation(existing);
            if (
                (evalCurr.participated && !evalPrev.participated) ||
                evalCurr.hours > evalPrev.hours ||
                evalCurr.studies > evalPrev.studies
            ) {
                histMap.set(mapKey, r);
            }
        }

        if (evalCurr.participated) {
            const prevBestMonth = latestActiveMonthByName.get(canonicalKey);
            if (!prevBestMonth || r.mes > prevBestMonth) {
                latestActiveMonthByName.set(canonicalKey, r.mes);
            }
        }
    });

    interface PendingCandidateCheck {
        candidate: InactiveCandidate;
        nameKey: string;
        recentJoinYm: string;
        lookupNames: string[];
    }

    const inactivesList: InactiveCandidate[] = [];
    const pendingPreWindowChecks: PendingCandidateCheck[] = [];
    const seenCanonical = new Set<string>();

    members.forEach((m) => {
        if (!m.publicador_nombre) return;
        const rawNorm = normalizePersonName(m.publicador_nombre);
        const nameKey = aliasToCanonical.get(rawNorm) || rawNorm;
        if (seenCanonical.has(nameKey)) return;
        seenCanonical.add(nameKey);

        const grp = groups.find((g) => g.id === m.grupo_id);
        if (grp && /sacad/i.test(grp.nombre)) return;

        const groupName = grp ? grp.nombre : `Grupo ${m.grupo_id}`;
        const isAlreadyInInactiveGroup =
            /inactiv/i.test(groupName) || (m.rol || '').toLowerCase().includes('inactivo');

        // Active-group members cannot have 6 tracked inactive months if the congregation has < 6 months of reports
        if (!isAlreadyInInactiveGroup && !hasCongregationBaseline) {
            return;
        }

        // If they already resumed preaching in a month AFTER targetMonth, do not flag them as pending inactive
        const newestActive = latestActiveMonthByName.get(nameKey);
        if (!isAlreadyInInactiveGroup && newestActive && newestActive > targetMonth) {
            return;
        }

        const memCreatedYm = extractYm(m.created_at);
        const pubCreatedYm = pubCreatedYmMap.get(nameKey);
        const recentJoinYm =
            pubCreatedYm && pubCreatedYm > windowStartMonth
                ? pubCreatedYm
                : memCreatedYm && memCreatedYm > windowStartMonth
                ? memCreatedYm
                : undefined;

        const history: InactiveMonthDetail[] = [];
        for (let i = 0; i < last6Months.length; i++) {
            const ym = last6Months[i];
            const rep = histMap.get(`${nameKey}_${ym}`);
            const evalRes = evaluateReportParticipation(rep);
            history.push({
                month: ym,
                participated: evalRes.participated,
                reason: evalRes.reason,
                hours: evalRes.hours,
                studies: evalRes.studies,
                hasReport: evalRes.hasReport,
            });
        }

        let consecutiveCount = 0;
        for (let i = history.length - 1; i >= 0; i--) {
            if (!history[i].participated) {
                consecutiveCount++;
            } else {
                break;
            }
        }

        if (consecutiveCount >= 6) {
            const candidate: InactiveCandidate = {
                publisherName: m.publicador_nombre,
                fullName: masterDisplayMap.get(nameKey) || m.publicador_nombre,
                memberId: m.id,
                groupId: m.grupo_id,
                groupName,
                role: m.rol || 'Publicador',
                consecutiveMonths: consecutiveCount,
                history,
                isAlreadyInInactiveGroup,
            };

            if (!isAlreadyInInactiveGroup && recentJoinYm) {
                const earliestInWindow = earliestReportInWindowByName.get(nameKey);
                if (earliestInWindow && earliestInWindow < recentJoinYm) {
                    // Had reports before recentJoinYm (e.g. group transfer recreated row), keep candidate
                    inactivesList.push(candidate);
                } else {
                    const aliases = canonicalToAllNames.get(nameKey) || [];
                    const lookupNames = Array.from(new Set([m.publicador_nombre, ...aliases].filter(Boolean)));
                    pendingPreWindowChecks.push({
                        candidate,
                        nameKey,
                        recentJoinYm,
                        lookupNames,
                    });
                }
            } else {
                inactivesList.push(candidate);
            }
        }
    });

    // For active-group candidates added recently (> windowStartMonth), verify whether they have ANY older report
    // before windowStartMonth. If not, they are genuinely new publishers ("nuevo ingreso") and are excluded.
    if (pendingPreWindowChecks.length > 0) {
        try {
            const allLookupNames = Array.from(
                new Set(pendingPreWindowChecks.flatMap((p) => p.lookupNames))
            );
            const { data: preWindowReps } = await supabase
                .from('informes_ministerio')
                .select('publicador_nombre, mes')
                .eq('congregation_id', congregationId)
                .lt('mes', windowStartMonth)
                .in('publicador_nombre', allLookupNames);

            const preWindowByCanonical = new Map<string, string>();
            (preWindowReps || []).forEach((r: any) => {
                if (!r.publicador_nombre || !r.mes) return;
                const rawNorm = normalizePersonName(r.publicador_nombre);
                const cKey = aliasToCanonical.get(rawNorm) || rawNorm;
                if (!preWindowByCanonical.has(cKey)) {
                    preWindowByCanonical.set(cKey, r.mes);
                }
            });

            pendingPreWindowChecks.forEach(({ candidate, nameKey }) => {
                if (preWindowByCanonical.has(nameKey)) {
                    inactivesList.push(candidate);
                }
            });
        } catch (err) {
            console.warn('Could not verify pre-window reports for recently added members:', err);
        }
    }

    return inactivesList;
}

/**
 * Determines the latest reporting month in the congregation (up to current calendar month)
 * for contexts like Rol de Grupos that do not have an explicit month picker.
 */
export async function resolveLatestReportingMonth(congregationId: number | string): Promise<string> {
    const now = new Date();
    const prevDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const fallbackPrev = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, '0')}`;
    const maxCapMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

    try {
        const { data } = await supabase
            .from('informes_ministerio')
            .select('mes')
            .eq('congregation_id', congregationId)
            .lte('mes', maxCapMonth)
            .order('mes', { ascending: false })
            .limit(1);

        if (data && data.length > 0 && typeof data[0].mes === 'string' && /^\d{4}-\d{2}$/.test(data[0].mes)) {
            return data[0].mes;
        }
    } catch (err) {
        console.warn('Could not resolve latest reporting month:', err);
    }

    return fallbackPrev;
}
