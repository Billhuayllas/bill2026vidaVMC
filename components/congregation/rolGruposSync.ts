import { supabase } from '../../lib/supabase';

export interface GroupRow {
    n: string;
    z: string;
    nombre: string;
    cargo: string;
}

export interface GroupData {
    index: number;
    nombreGrupo: string;
    filas: GroupRow[];
}

export interface RolGruposData {
    titulo: string;
    subtitulo: string;
    fontSize: number;
    grupos: GroupData[];
    pageMargin?: number;
    rowPadding?: number;
    groupGap?: number;
    sinGrupoExtras?: Record<string, { nombre?: string; z?: string; cargo?: string }>;
}

export const normalizeString = (str: string): string => {
    return (str || '')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');
};

export const cleanRole = (roleStr: string): string => {
    if (!roleStr) return '';

    const roles = roleStr.split(',').map((r) => r.trim());
    const outputRoles: string[] = [];

    for (const r of roles) {
        const lowerR = r.toLowerCase();

        if (
            lowerR === 'eximido de meta' ||
            lowerR === 'eximido de metas' ||
            lowerR === 'eximido de horas' ||
            lowerR === 'eximido de hora' ||
            lowerR === 'eximida de meta' ||
            lowerR === 'eximida de metas' ||
            lowerR === 'eximida de horas' ||
            lowerR === 'eximida de hora'
        ) {
            continue;
        }

        if (lowerR === 'publicador' || lowerR === 'pub') {
            outputRoles.push('PUB');
        } else if (lowerR === 'precursor regular' || lowerR === 'p. regular' || lowerR === 'pr') {
            outputRoles.push('PR');
        } else if (lowerR === 'precursor auxiliar' || lowerR === 'p. auxiliar' || lowerR === 'pa') {
            outputRoles.push('PA');
        } else if (lowerR === 'precursor especial' || lowerR === 'p. especial' || lowerR === 'pe') {
            outputRoles.push('PE');
        } else if (lowerR === 'anciano' || lowerR === 'anc') {
            outputRoles.push('ANC');
        } else if (
            lowerR === 'siervo ministerial' ||
            lowerR === 'siervo de ministerio' ||
            lowerR === 'sm' ||
            lowerR === 'siervo'
        ) {
            outputRoles.push('SM');
        } else if (r) {
            const replaced = r
                .replace(/Precursor Regular/gi, 'PR')
                .replace(/P\.\s*Regular/gi, 'PR')
                .replace(/Precursor Auxiliar/gi, 'PA')
                .replace(/P\.\s*Auxiliar/gi, 'PA')
                .replace(/Precursor Especial/gi, 'PE')
                .replace(/P\.\s*Especial/gi, 'PE')
                .replace(/Anciano/gi, 'ANC')
                .replace(/Siervo Ministerial/gi, 'SM')
                .replace(/Siervo ministerial/gi, 'SM');
            outputRoles.push(replaced);
        }
    }

    if (outputRoles.length === 0) return 'PUB';
    return outputRoles.join(', ');
};

export const displayRole = (cargo: string, nombre: string): string => {
    if (!nombre || !nombre.trim()) return '';
    const c = cargo ? cargo.trim() : '';
    if (c === '') return 'PUB';
    if (c.toUpperCase() === 'PUBLICADOR') return 'PUB';
    return c;
};

/**
 * Normalizes a short Rol code (e.g. "ANC/PR", "SM", "PUB") into canonical system role string
 * (e.g. "Anciano, Precursor Regular", "Siervo ministerial", "Publicador").
 */
export const expandRoleToSystem = (shortOrFullRole: string): string => {
    const raw = (shortOrFullRole || '').trim();
    if (!raw) return 'Publicador';

    const tokens = raw
        .split(/[,/]+/)
        .map((t) => t.trim())
        .filter(Boolean);

    const appointments: string[] = [];
    const serviceRoles: string[] = [];
    const extras: string[] = [];

    for (const token of tokens) {
        const low = normalizeString(token);
        if (low === 'anc' || low === 'anciano') {
            if (!appointments.includes('Anciano')) appointments.push('Anciano');
        } else if (
            low === 'sm' ||
            low === 'siervo ministerial' ||
            low === 'siervo de ministerio' ||
            low === 'siervo'
        ) {
            if (!appointments.includes('Siervo ministerial')) appointments.push('Siervo ministerial');
        } else if (low === 'pe' || low === 'p. especial' || low === 'precursor especial') {
            if (!serviceRoles.includes('Precursor Especial')) serviceRoles.push('Precursor Especial');
        } else if (low === 'pr' || low === 'p. regular' || low === 'precursor regular') {
            if (!serviceRoles.includes('Precursor Regular')) serviceRoles.push('Precursor Regular');
        } else if (low === 'pa' || low === 'p. auxiliar' || low === 'precursor auxiliar') {
            if (!serviceRoles.includes('Precursor Auxiliar')) serviceRoles.push('Precursor Auxiliar');
        } else if (low === 'pub' || low === 'publicador') {
            // Publicador is implied if no other service role
        } else {
            extras.push(token);
        }
    }

    const combined = [...appointments, ...serviceRoles, ...extras];
    if (combined.length === 0) return 'Publicador';
    return combined.join(', ');
};

/**
 * Produces a comparable canonical key for roles so "ANC/PR" and "Anciano, Precursor Regular" match cleanly.
 */
const canonicalRoleSignature = (roleStr: string): string => {
    const expanded = expandRoleToSystem(roleStr);
    const parts = expanded
        .split(',')
        .map((p) => normalizeString(p.trim()))
        .filter((p) => p && !p.includes('eximid'))
        .sort();
    return parts.join('|') || 'publicador';
};

export const extractZoneFromAddress = (addressStr?: string | null): string => {
    if (!addressStr) return '';
    const match = addressStr.match(/\{\{zona:(.*?)\}\}/);
    return match ? match[1].trim() : '';
};

export const replaceZoneInAddress = (addressStr: string | null | undefined, newZone: string): string => {
    const cleanZone = newZone.trim().toUpperCase();
    const base = (addressStr || '').replace(/\{\{zona:.*?\}\}/g, '').trim();
    if (!cleanZone) return base;
    return base ? `{{zona:${cleanZone}}}${base}` : `{{zona:${cleanZone}}}`;
};

export interface SyncGroupMoveItem {
    id: string;
    publisherName: string;
    publisherId?: number;
    memberId?: number;
    fromGroupId: number | null;
    fromGroupName: string;
    toGroupId: number | null;
    toGroupName: string;
    preservedRole: string;
    selected: boolean;
}

export interface SyncZoneUpdateItem {
    id: string;
    publisherName: string;
    publisherId: number;
    oldZone: string;
    newZone: string;
    currentAddress: string;
    selected: boolean;
}

export interface SyncRoleUpdateItem {
    id: string;
    publisherName: string;
    publisherId?: number;
    memberId?: number;
    oldRole: string;
    newRole: string;
    selected: boolean;
}

export interface SyncWarningItem {
    publisherName: string;
    groupName: string;
    reason: string;
}

export interface DbGroupInfo {
    id: number;
    nombre: string;
}

export interface RolToMiGrupoDiff {
    dbGroups: DbGroupInfo[];
    groupMoves: SyncGroupMoveItem[];
    zoneUpdates: SyncZoneUpdateItem[];
    roleUpdates: SyncRoleUpdateItem[];
    warnings: SyncWarningItem[];
    totalRolPublishers: number;
}

const findMatchingDbGroup = (
    rolGroup: GroupData,
    dbGroups: DbGroupInfo[]
): DbGroupInfo | undefined => {
    if (dbGroups.length === 0) return undefined;
    const targetNorm = normalizeString(rolGroup.nombreGrupo).trim();

    // 1. Exact normalized name match
    const exact = dbGroups.find((g) => normalizeString(g.nombre).trim() === targetNorm);
    if (exact) return exact;

    // 2. Match by group number embedded in name (e.g. "Grupo 3" -> "Grupo 03" or "G3")
    const numMatch = targetNorm.match(/\d+/);
    if (numMatch) {
        const numVal = parseInt(numMatch[0], 10);
        const byNum = dbGroups.find((g) => {
            const gMatch = normalizeString(g.nombre).match(/\d+/);
            return gMatch && parseInt(gMatch[0], 10) === numVal;
        });
        if (byNum) return byNum;
    }

    // 3. Fallback by slot position (index 1..6)
    return dbGroups[rolGroup.index - 1];
};

export interface SinGrupoExtraItem {
    nombre?: string;
    z?: string;
    cargo?: string;
    targetGroup?: 'sin_grupo' | 'inactivos';
}

export async function computeRolToMiGrupoDiff(
    congregationId: number | string,
    rolGrupos: GroupData[],
    sinGrupoExtras?: Record<string, SinGrupoExtraItem>
): Promise<RolToMiGrupoDiff> {
    const { data: dbGroupsRaw, error: grpErr } = await supabase
        .from('grupos')
        .select('id, nombre')
        .eq('congregation_id', congregationId)
        .order('nombre');

    if (grpErr) throw grpErr;
    const dbGroups: DbGroupInfo[] = (dbGroupsRaw || []).map((g: any) => ({
        id: Number(g.id),
        nombre: String(g.nombre || ''),
    }));
    const inactiveDbGroup = dbGroups.find((g) => /inactiv/i.test(g.nombre));
    const sacadoGroupIds = new Set(dbGroups.filter((g) => /sacad/i.test(g.nombre)).map((g) => g.id));

    const groupIds = dbGroups.map((g) => g.id);
    let dbMembers: any[] = [];
    if (groupIds.length > 0) {
        const { data: memData, error: memErr } = await supabase
            .from('miembros_grupo')
            .select('id, grupo_id, publicador_nombre, rol')
            .in('grupo_id', groupIds);
        if (memErr) throw memErr;
        dbMembers = memData || [];
    }

    const { data: dbPublishersRaw, error: pubErr } = await supabase
        .from('publicadores')
        .select('id, nombre, direccion, rol, clasificacion_vmt')
        .eq('congregation_id', congregationId);
    if (pubErr) throw pubErr;
    const dbPublishers: any[] = dbPublishersRaw || [];

    const pubByNormName = new Map<string, any>();
    dbPublishers.forEach((p) => {
        if (p.nombre) {
            pubByNormName.set(normalizeString(p.nombre).trim(), p);
        }
    });

    const memByNormName = new Map<string, any>();
    dbMembers.forEach((m) => {
        if (m.publicador_nombre) {
            memByNormName.set(normalizeString(m.publicador_nombre).trim(), m);
        }
    });

    const groupMoves: SyncGroupMoveItem[] = [];
    const zoneUpdates: SyncZoneUpdateItem[] = [];
    const roleUpdates: SyncRoleUpdateItem[] = [];
    const warnings: SyncWarningItem[] = [];
    const seenPublishers = new Set<string>();
    let totalRolPublishers = 0;

    for (const rolGroup of rolGrupos) {
        const targetDbGroup = findMatchingDbGroup(rolGroup, dbGroups);

        for (const row of rolGroup.filas) {
            const rawName = (row.nombre || '').trim();
            if (!rawName) continue;

            totalRolPublishers++;
            const normName = normalizeString(rawName);

            if (seenPublishers.has(normName)) {
                warnings.push({
                    publisherName: rawName,
                    groupName: rolGroup.nombreGrupo,
                    reason: 'Aparece duplicado en más de un grupo del Rol.',
                });
                continue;
            }
            seenPublishers.add(normName);

            const dbPub = pubByNormName.get(normName);
            const dbMem = memByNormName.get(normName);
            const canonicalName = dbPub?.nombre || dbMem?.publicador_nombre || rawName;

            if (!dbPub && !dbMem) {
                warnings.push({
                    publisherName: rawName,
                    groupName: rolGroup.nombreGrupo,
                    reason: 'No existe en el catálogo oficial de publicadores de Mi Grupo.',
                });
                continue;
            }

            if (!targetDbGroup) {
                warnings.push({
                    publisherName: canonicalName,
                    groupName: rolGroup.nombreGrupo,
                    reason: `No se encontró un grupo equivalente en Mi Grupo para "${rolGroup.nombreGrupo}".`,
                });
                continue;
            }

            // 1. Check Group Transfer
            const currentGroupId: number | null = dbMem ? Number(dbMem.grupo_id) : null;
            if (currentGroupId !== targetDbGroup.id) {
                const currentGroupObj = dbGroups.find((g) => g.id === currentGroupId);
                const rawMemRole = dbMem?.rol || dbPub?.rol || '';
                const isComingFromInactive =
                    (inactiveDbGroup && currentGroupId === inactiveDbGroup.id) ||
                    rawMemRole.toLowerCase().includes('inactivo');
                const preservedRole = isComingFromInactive
                    ? expandRoleToSystem(row.cargo || 'PUB')
                    : rawMemRole || expandRoleToSystem(row.cargo || 'PUB');

                groupMoves.push({
                    id: `move_${normName}`,
                    publisherName: canonicalName,
                    publisherId: dbPub?.id,
                    memberId: dbMem?.id,
                    fromGroupId: currentGroupId,
                    fromGroupName: currentGroupObj ? currentGroupObj.nombre : 'Sin grupo asignado',
                    toGroupId: targetDbGroup.id,
                    toGroupName: targetDbGroup.nombre,
                    preservedRole,
                    selected: true,
                });
            }

            // 2. Check Zone Update (mudanza)
            if (dbPub) {
                const oldZone = extractZoneFromAddress(dbPub.direccion).toUpperCase();
                const newZone = (row.z || '').trim().toUpperCase();
                if (oldZone !== newZone) {
                    zoneUpdates.push({
                        id: `zone_${normName}`,
                        publisherName: canonicalName,
                        publisherId: dbPub.id,
                        oldZone,
                        newZone,
                        currentAddress: dbPub.direccion || '',
                        selected: true,
                    });
                }
            }

            // 3. Check Role Update (optional, pre-selected only if different)
            const currentSystemRole = dbMem?.rol || dbPub?.rol || 'Publicador';
            const rolDraftRole = expandRoleToSystem(row.cargo || 'PUB');
            if (canonicalRoleSignature(currentSystemRole) !== canonicalRoleSignature(rolDraftRole)) {
                roleUpdates.push({
                    id: `role_${normName}`,
                    publisherName: canonicalName,
                    publisherId: dbPub?.id,
                    memberId: dbMem?.id,
                    oldRole: currentSystemRole,
                    newRole: rolDraftRole,
                    selected: false, // Safer default: group & zone changes are pre-selected, role changes are opt-in
                });
            }
        }
    }

    // 4. Detect active Mi Grupo members who were removed from all 6 Rol groups (either to Inactivos or Sin grupo)
    const handledOffSheetInactivos = new Set<string>();
    if (sinGrupoExtras) {
        for (const [normKey, extra] of Object.entries(sinGrupoExtras)) {
            if (!extra || extra.targetGroup !== 'inactivos' || seenPublishers.has(normKey)) continue;
            const dbPub = pubByNormName.get(normKey);
            const dbMem = memByNormName.get(normKey);
            const canonicalName = dbPub?.nombre || dbMem?.publicador_nombre || extra.nombre || normKey;
            const currentGroupId: number | null = dbMem ? Number(dbMem.grupo_id) : null;
            if (inactiveDbGroup && currentGroupId === inactiveDbGroup.id) {
                handledOffSheetInactivos.add(normKey);
                continue;
            }
            const currentGroupObj = dbGroups.find((g) => g.id === currentGroupId);
            handledOffSheetInactivos.add(normKey);
            groupMoves.push({
                id: `inact_${normKey}`,
                publisherName: canonicalName,
                publisherId: dbPub?.id,
                memberId: dbMem?.id,
                fromGroupId: currentGroupId,
                fromGroupName: currentGroupObj ? currentGroupObj.nombre : 'Sin grupo asignado',
                toGroupId: inactiveDbGroup ? inactiveDbGroup.id : -1,
                toGroupName: inactiveDbGroup ? inactiveDbGroup.nombre : 'Inactivos',
                preservedRole: 'Inactivo',
                selected: true,
            });
        }
    }

    // Kept opt-in (selected: false) so accidental omissions never auto-remove people from Mi Grupo.
    for (const dbMem of dbMembers) {
        const memName = (dbMem.publicador_nombre || '').trim();
        if (!memName) continue;
        const normName = normalizeString(memName);
        if (seenPublishers.has(normName) || handledOffSheetInactivos.has(normName)) continue;

        const currGrpId = Number(dbMem.grupo_id);
        if (sacadoGroupIds.has(currGrpId)) continue;
        if (inactiveDbGroup && currGrpId === inactiveDbGroup.id) continue;

        const dbPub = pubByNormName.get(normName);
        if (
            dbPub &&
            (dbPub.clasificacion_vmt === 'sacado' ||
                dbPub.clasificacion_vmt === 'transferido' ||
                dbPub.clasificacion_vmt === 'estudiante_vmt')
        ) {
            continue;
        }

        const currentGroupObj = dbGroups.find((g) => g.id === currGrpId);
        groupMoves.push({
            id: `unassign_${normName}`,
            publisherName: dbPub?.nombre || memName,
            publisherId: dbPub?.id,
            memberId: dbMem.id,
            fromGroupId: currGrpId,
            fromGroupName: currentGroupObj ? currentGroupObj.nombre : 'Grupo actual',
            toGroupId: null,
            toGroupName: 'Sin grupo (sin asignar)',
            preservedRole: dbMem.rol || dbPub?.rol || 'Publicador',
            selected: false,
        });
    }

    // 5. Check draft zone updates saved directly on Sin grupo publishers
    if (sinGrupoExtras) {
        for (const [normKey, extra] of Object.entries(sinGrupoExtras)) {
            if (seenPublishers.has(normKey)) continue;
            const dbPub = pubByNormName.get(normKey);
            if (!dbPub || extra?.z === undefined) continue;
            const oldZone = extractZoneFromAddress(dbPub.direccion).toUpperCase();
            const newZone = (extra.z || '').trim().toUpperCase();
            if (oldZone !== newZone) {
                zoneUpdates.push({
                    id: `zone_${normKey}`,
                    publisherName: dbPub.nombre,
                    publisherId: dbPub.id,
                    oldZone,
                    newZone,
                    currentAddress: dbPub.direccion || '',
                    selected: true,
                });
            }
        }
    }

    return {
        dbGroups,
        groupMoves,
        zoneUpdates,
        roleUpdates,
        warnings,
        totalRolPublishers,
    };
}

export interface ApplySyncResult {
    appliedGroups: number;
    appliedZones: number;
    appliedRoles: number;
    errors: string[];
}

export async function applyRolToMiGrupoChanges(
    congregationId: number | string,
    diff: RolToMiGrupoDiff
): Promise<ApplySyncResult> {
    let appliedGroups = 0;
    let appliedZones = 0;
    let appliedRoles = 0;
    const errors: string[] = [];

    const now = new Date();
    const currCalYm = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const prevCalDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const prevCalYm = `${prevCalDate.getFullYear()}-${String(prevCalDate.getMonth() + 1).padStart(2, '0')}`;
    const monthsToSync = [prevCalYm, currCalYm];
    const allGroupIds = diff.dbGroups.map((g) => g.id);

    // 1. Apply Group Transfers (including moves to Sin grupo when toGroupId === null)
    for (const move of diff.groupMoves.filter((m) => m.selected)) {
        try {
            let existingMemRows: any[] = [];
            if (allGroupIds.length > 0) {
                const { data: memRows, error: memFindErr } = await supabase
                    .from('miembros_grupo')
                    .select('id, grupo_id, rol')
                    .in('grupo_id', allGroupIds)
                    .ilike('publicador_nombre', move.publisherName);
                if (memFindErr) throw memFindErr;
                existingMemRows = memRows || [];
            }

            if (move.toGroupId === null) {
                if (existingMemRows.length > 0) {
                    const { error: delErr } = await supabase
                        .from('miembros_grupo')
                        .delete()
                        .in('id', existingMemRows.map((m) => m.id));
                    if (delErr) throw delErr;
                }

                const { data: syncReports } = await supabase
                    .from('informes_ministerio')
                    .select('id, notas')
                    .eq('congregation_id', congregationId)
                    .in('mes', monthsToSync)
                    .ilike('publicador_nombre', move.publisherName);

                for (const rep of syncReports || []) {
                    if (rep.notas && /\{\{grupo_id:\d+\}\}/.test(rep.notas)) {
                        const nextNotas = rep.notas
                            .replace(/\{\{grupo_id:\d+\}\}/g, '')
                            .trim();
                        await supabase.from('informes_ministerio').update({ notas: nextNotas }).eq('id', rep.id);
                    }
                }

                appliedGroups++;
                continue;
            }

            let resolvedTargetGroupId = move.toGroupId;
            if (resolvedTargetGroupId === -1) {
                const { data: currGroups } = await supabase
                    .from('grupos')
                    .select('id, nombre')
                    .eq('congregation_id', congregationId);
                let inactGrp = (currGroups || []).find((g: any) => /inactiv/i.test(g.nombre));
                if (!inactGrp) {
                    const { data: createdGrp, error: createGrpErr } = await supabase
                        .from('grupos')
                        .insert([{ nombre: 'Inactivos', congregation_id: congregationId }])
                        .select()
                        .single();
                    if (createGrpErr) throw createGrpErr;
                    inactGrp = createdGrp;
                }
                resolvedTargetGroupId = Number(inactGrp.id);
            }

            const isMovingToInactivos =
                move.preservedRole === 'Inactivo' || /inactiv/i.test(move.toGroupName || '');
            const prevMemRol = existingMemRows[0]?.rol || '';
            const wasInactiveRole = prevMemRol.toLowerCase().includes('inactivo');

            if (existingMemRows.length > 0) {
                const primaryMemId = existingMemRows[0].id;
                const updatePayload: any = { grupo_id: resolvedTargetGroupId };
                if (isMovingToInactivos) {
                    updatePayload.rol = 'Inactivo';
                } else if (wasInactiveRole) {
                    updatePayload.rol = move.preservedRole || 'Publicador';
                }

                const { error: updErr } = await supabase
                    .from('miembros_grupo')
                    .update(updatePayload)
                    .eq('id', primaryMemId);
                if (updErr) throw updErr;

                if (existingMemRows.length > 1) {
                    await supabase
                        .from('miembros_grupo')
                        .delete()
                        .in('id', existingMemRows.slice(1).map((m) => m.id));
                }
            } else {
                const { error: insErr } = await supabase
                    .from('miembros_grupo')
                    .insert([
                        {
                            grupo_id: resolvedTargetGroupId,
                            publicador_nombre: move.publisherName,
                            rol: isMovingToInactivos ? 'Inactivo' : move.preservedRole || 'Publicador',
                        },
                    ]);

                if (insErr) {
                    if (
                        insErr.message?.includes('rol') ||
                        insErr.code === 'PGRST204' ||
                        insErr.message?.includes('schema cache')
                    ) {
                        const { error: retryErr } = await supabase
                            .from('miembros_grupo')
                            .insert([
                                {
                                    grupo_id: resolvedTargetGroupId,
                                    publicador_nombre: move.publisherName,
                                },
                            ]);
                        if (retryErr) throw retryErr;
                    } else {
                        throw insErr;
                    }
                }
            }

            if (isMovingToInactivos || wasInactiveRole) {
                const nextPubRol = isMovingToInactivos ? 'Inactivo' : move.preservedRole || 'Publicador';
                if (move.publisherId) {
                    await supabase
                        .from('publicadores')
                        .update({ rol: nextPubRol })
                        .eq('id', move.publisherId);
                } else {
                    await supabase
                        .from('publicadores')
                        .update({ rol: nextPubRol })
                        .eq('congregation_id', congregationId)
                        .ilike('nombre', move.publisherName);
                }
            }

            // Clear special non-group status if moving back into an active group
            if (!isMovingToInactivos && move.publisherId) {
                const { data: pubCheck } = await supabase
                    .from('publicadores')
                    .select('clasificacion_vmt')
                    .eq('id', move.publisherId)
                    .maybeSingle();
                if (
                    pubCheck?.clasificacion_vmt === 'estudiante_vmt' ||
                    pubCheck?.clasificacion_vmt === 'sacado' ||
                    pubCheck?.clasificacion_vmt === 'transferido'
                ) {
                    await supabase
                        .from('publicadores')
                        .update({ clasificacion_vmt: null })
                        .eq('id', move.publisherId);
                }
            }

            // Keep {{grupo_id:X}} tags in active/recent reports synchronized
            const { data: syncReports } = await supabase
                .from('informes_ministerio')
                .select('id, notas')
                .eq('congregation_id', congregationId)
                .in('mes', monthsToSync)
                .ilike('publicador_nombre', move.publisherName);

            for (const rep of syncReports || []) {
                let nextNotas = rep.notas || '';
                let changedNote = false;
                if (/\{\{grupo_id:\d+\}\}/.test(nextNotas)) {
                    nextNotas = nextNotas
                        .replace(/\{\{grupo_id:\d+\}\}/g, `{{grupo_id:${resolvedTargetGroupId}}}`)
                        .trim();
                    changedNote = true;
                }
                if (isMovingToInactivos && /\{\{rol:.*?\}\}/.test(nextNotas)) {
                    nextNotas = nextNotas.replace(/\{\{rol:.*?\}\}/g, '{{rol:Inactivo}}').trim();
                    changedNote = true;
                } else if (wasInactiveRole && !isMovingToInactivos && /\{\{rol:Inactivo\}\}/i.test(nextNotas)) {
                    nextNotas = nextNotas
                        .replace(/\{\{rol:Inactivo\}\}/gi, `{{rol:${move.preservedRole || 'Publicador'}}}`)
                        .trim();
                    changedNote = true;
                }
                if (changedNote) {
                    await supabase.from('informes_ministerio').update({ notas: nextNotas }).eq('id', rep.id);
                }
            }

            appliedGroups++;
        } catch (err: any) {
            errors.push(`Grupo (${move.publisherName}): ${err?.message || 'Error desconocido'}`);
        }
    }

    // 2. Apply Zone Updates (surgical {{zona:X}} replacement inside direccion)
    for (const zUpd of diff.zoneUpdates.filter((z) => z.selected)) {
        try {
            const nextDireccion = replaceZoneInAddress(zUpd.currentAddress, zUpd.newZone);
            const { error: pubUpdErr } = await supabase
                .from('publicadores')
                .update({ direccion: nextDireccion })
                .eq('id', zUpd.publisherId);
            if (pubUpdErr) throw pubUpdErr;
            appliedZones++;
        } catch (err: any) {
            errors.push(`Zona (${zUpd.publisherName}): ${err?.message || 'Error desconocido'}`);
        }
    }

    // 3. Apply Role Updates (if explicitly checked by the user)
    for (const rUpd of diff.roleUpdates.filter((r) => r.selected)) {
        try {
            if (rUpd.publisherId) {
                const { error: pubRoleErr } = await supabase
                    .from('publicadores')
                    .update({ rol: rUpd.newRole })
                    .eq('id', rUpd.publisherId);
                if (pubRoleErr && !pubRoleErr.message?.includes('rol')) throw pubRoleErr;
            }

            if (rUpd.memberId) {
                const { error: memRoleErr } = await supabase
                    .from('miembros_grupo')
                    .update({ rol: rUpd.newRole })
                    .eq('id', rUpd.memberId);
                if (memRoleErr && !memRoleErr.message?.includes('rol')) throw memRoleErr;
            } else if (allGroupIds.length > 0) {
                await supabase
                    .from('miembros_grupo')
                    .update({ rol: rUpd.newRole })
                    .in('grupo_id', allGroupIds)
                    .ilike('publicador_nombre', rUpd.publisherName);
            }

            // Update {{rol:...}} tag in active reports if already present
            const { data: roleReports } = await supabase
                .from('informes_ministerio')
                .select('id, notas')
                .eq('congregation_id', congregationId)
                .in('mes', monthsToSync)
                .ilike('publicador_nombre', rUpd.publisherName);

            for (const rep of roleReports || []) {
                if (rep.notas && /\{\{rol:.*?\}\}/.test(rep.notas)) {
                    const nextNotas = rep.notas
                        .replace(/\{\{rol:.*?\}\}/g, `{{rol:${rUpd.newRole}}}`)
                        .trim();
                    await supabase.from('informes_ministerio').update({ notas: nextNotas }).eq('id', rep.id);
                }
            }

            appliedRoles++;
        } catch (err: any) {
            errors.push(`Designación (${rUpd.publisherName}): ${err?.message || 'Error desconocido'}`);
        }
    }

    return {
        appliedGroups,
        appliedZones,
        appliedRoles,
        errors,
    };
}
