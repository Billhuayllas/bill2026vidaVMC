import { Group, GroupMember, GroupStats, Publisher, ReportsMap } from './types';
import { cleanNotes, formatMonth, isReportAuxiliar } from './utils';

const MONTH_SHORT_ES = [
  'Ene',
  'Feb',
  'Mar',
  'Abr',
  'May',
  'Jun',
  'Jul',
  'Ago',
  'Sep',
  'Oct',
  'Nov',
  'Dic',
];

const escapeHtml = (value: unknown): string =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const slugify = (val: string): string =>
  (val || 'Congregacion')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');

const formatShortYm = (ym: string): string => {
  const [y, m] = ym.split('-');
  const idx = parseInt(m, 10) - 1;
  return `${MONTH_SHORT_ES[idx] || m} '${(y || '').slice(2)}`;
};

const downloadCsvFile = (filename: string, header: string[], rows: (string | number)[][]) => {
  const csvCell = (val: string | number) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const body = [header, ...rows].map((r) => r.map(csvCell).join(',')).join('\r\n');
  const blob = new Blob(['\uFEFF' + body], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};

// ==========================================
// 1. GROUP REPORTS (MI GRUPO)
// ==========================================

export const exportGroupMonthCsv = (
  congName: string,
  groupName: string,
  monthStr: string,
  members: GroupMember[],
  reports: ReportsMap,
  masterPublishers: Publisher[]
) => {
  const masterMap = new Map(
    masterPublishers.map((p) => [p.nombre.trim().toLowerCase(), p])
  );

  const header = [
    '#',
    'Publicador',
    'Nombre Registro',
    'Nombramiento',
    'Estado Informe',
    'Participó',
    'Horas',
    'Cursos Bíblicos',
    'Notas',
  ];

  const rows = members.map((m, idx) => {
    const pub = masterMap.get(m.publicador_nombre.trim().toLowerCase());
    const r = reports[m.publicador_nombre];
    const hasRep = r !== undefined;
    const hours = r ? (Number(r.horas) || 0) + (Number(r.horas_especiales) || 0) : 0;
    const studies = r ? Number(r.estudios) || 0 : 0;
    const participated = hasRep ? r.participo !== false : false;

    return [
      idx + 1,
      pub?.nombre_completo || m.publicador_nombre,
      m.publicador_nombre,
      m.rol || 'Publicador',
      hasRep ? (participated ? 'Entregado' : 'No participó') : 'Pendiente',
      hasRep ? (participated ? 'Sí' : 'No') : 'Pendiente',
      hours,
      studies,
      cleanNotes(r?.notas || ''),
    ];
  });

  downloadCsvFile(
    `Grupo_${slugify(groupName)}_${monthStr}_${slugify(congName)}.csv`,
    header,
    rows
  );
};

export const exportGroupRangeCsv = (
  congName: string,
  groupName: string,
  months: string[],
  members: GroupMember[],
  rawReports: any[],
  masterPublishers: Publisher[]
) => {
  const masterMap = new Map(
    masterPublishers.map((p) => [p.nombre.trim().toLowerCase(), p])
  );

  const reportByPubAndMonth = new Map<string, any>();
  rawReports.forEach((r) => {
    const key = `${String(r.publicador_nombre || '').trim().toLowerCase()}__${r.mes}`;
    reportByPubAndMonth.set(key, r);
  });

  const header = [
    '#',
    'Publicador',
    'Nombramiento',
    'Meses Entregados',
    'Total Horas',
    'Promedio Horas',
    'Total Cursos',
    ...months.map((m) => `${formatShortYm(m)} (Hrs/Est)`),
  ];

  const rows = members.map((m, idx) => {
    const norm = m.publicador_nombre.trim().toLowerCase();
    const pub = masterMap.get(norm);
    let delivered = 0;
    let totalHours = 0;
    let totalStudies = 0;

    const monthCols = months.map((ym) => {
      const r = reportByPubAndMonth.get(`${norm}__${ym}`);
      if (!r) return 'Pend.';
      delivered++;
      if (r.participo === false) return 'No part.';
      const h = (Number(r.horas) || 0) + (Number(r.horas_especiales) || 0);
      const s = Number(r.estudios) || 0;
      totalHours += h;
      totalStudies += s;
      return `${h > 0 ? `${h}h` : 'Sí'}${s > 0 ? ` / ${s}c` : ''}`;
    });

    return [
      idx + 1,
      pub?.nombre_completo || m.publicador_nombre,
      m.rol || 'Publicador',
      `${delivered}/${months.length}`,
      totalHours,
      delivered > 0 ? Math.round((totalHours / delivered) * 10) / 10 : 0,
      totalStudies,
      ...monthCols,
    ];
  });

  downloadCsvFile(
    `Consolidado_${slugify(groupName)}_${months[0] || ''}_${months[months.length - 1] || ''}.csv`,
    header,
    rows
  );
};

export const buildGroupWhatsAppSummary = (
  congName: string,
  groupName: string,
  monthStr: string,
  members: GroupMember[],
  reports: ReportsMap,
  stats: GroupStats,
  masterPublishers: Publisher[]
): string => {
  const masterMap = new Map(
    masterPublishers.map((p) => [p.nombre.trim().toLowerCase(), p])
  );
  const pendingNames = members
    .filter((m) => reports[m.publicador_nombre] === undefined)
    .map((m) => masterMap.get(m.publicador_nombre.trim().toLowerCase())?.nombre_completo || m.publicador_nombre);

  const lines = [
    `*Informe de Actividad — ${groupName}*`,
    `${congName} · *${formatMonth(monthStr)}*`,
    `\n• Informes entregados: *${stats.submitted}/${stats.totalMembers}*`,
    `• Total Horas: *${stats.hours.toLocaleString()} h*`,
    `• Cursos Bíblicos: *${stats.studies}*`,
    `• Precursores: Esp *${stats.roles.pe.count}* | Reg *${stats.roles.pr.count}* | Aux *${stats.roles.pa.count}*`,
  ];

  if (pendingNames.length > 0) {
    lines.push(`\n*Pendientes por informar (${pendingNames.length}):*`);
    pendingNames.forEach((n) => lines.push(`- ${n}`));
  } else if (members.length > 0) {
    lines.push(`\n✅ Todos los informes del grupo están completos.`);
  }

  return lines.join('\n');
};

export const buildGroupMonthPdfPages = (
  congName: string,
  groupName: string,
  monthStr: string,
  members: GroupMember[],
  reports: ReportsMap,
  stats: GroupStats,
  masterPublishers: Publisher[]
): {
  pages: string[];
  title: string;
  fileName: string;
  layoutLabel: string;
  subtitle: string;
} => {
  const masterMap = new Map(
    masterPublishers.map((p) => [p.nombre.trim().toLowerCase(), p])
  );
  const mid = Math.ceil(members.length / 2);
  const col1 = members.slice(0, mid);
  const col2 = members.slice(mid);

  const renderColTable = (colMembers: GroupMember[], startIndex: number) => {
    const bodyRows = colMembers
      .map((m, idx) => {
        const pub = masterMap.get(m.publicador_nombre.trim().toLowerCase());
        const displayName = pub?.nombre_completo || m.publicador_nombre;
        const r = reports[m.publicador_nombre];
        const hasRep = r !== undefined;
        const h = r ? (Number(r.horas) || 0) + (Number(r.horas_especiales) || 0) : 0;
        const s = r ? Number(r.estudios) || 0 : 0;
        const isAux = isReportAuxiliar(r) || (m.rol || '').includes('Precursor Auxiliar');
        const shortRole = (m.rol || '').includes('Precursor Especial')
          ? 'PE'
          : (m.rol || '').includes('Precursor Regular')
          ? 'PR'
          : isAux
          ? 'PA'
          : (m.rol || '').includes('Anciano')
          ? 'A'
          : (m.rol || '').includes('Siervo')
          ? 'SM'
          : '';

        const statusStr = !hasRep
          ? '<span style="color:#d97706;">Pend.</span>'
          : r.participo === false
          ? '<span style="color:#dc2626;">No</span>'
          : h > 0
          ? `<span style="color:#0f172a;font-weight:800;">${h}h</span>`
          : '<span style="color:#059669;font-weight:800;">Sí</span>';

        return `
          <tr style="border-bottom:1px solid #e2e8f0;${idx % 2 === 1 ? 'background:#f8fafc;' : ''}">
            <td style="padding:4px 5px;font-size:8.5pt;color:#64748b;text-align:center;font-family:ui-monospace,monospace;">${startIndex + idx + 1}</td>
            <td style="padding:4px 6px;font-size:9pt;font-weight:700;color:#0f172a;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:165px;">
              ${escapeHtml(displayName)}
              ${shortRole ? `<span style="margin-left:4px;font-size:7pt;font-weight:800;color:#1e40af;">${shortRole}</span>` : ''}
            </td>
            <td style="padding:4px 4px;font-size:9pt;text-align:center;font-family:ui-monospace,monospace;">${statusStr}</td>
            <td style="padding:4px 4px;font-size:9pt;text-align:center;font-family:ui-monospace,monospace;font-weight:700;color:#334155;">${s > 0 ? s : '—'}</td>
            <td style="padding:4px 5px;font-size:7.5pt;color:#475569;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:95px;">${escapeHtml(cleanNotes(r?.notas || ''))}</td>
          </tr>
        `;
      })
      .join('');

    return `
      <table style="width:100%;border-collapse:collapse;border:1px solid #cbd5e1;">
        <thead>
          <tr style="background:#0f172a;color:#ffffff;">
            <th style="padding:5px 4px;font-size:7.5pt;width:24px;text-align:center;">#</th>
            <th style="padding:5px 6px;font-size:8pt;text-align:left;">Publicador</th>
            <th style="padding:5px 4px;font-size:8pt;width:44px;text-align:center;">Hrs/Part</th>
            <th style="padding:5px 4px;font-size:8pt;width:36px;text-align:center;">Est.</th>
            <th style="padding:5px 5px;font-size:8pt;text-align:left;">Notas</th>
          </tr>
        </thead>
        <tbody>${bodyRows}</tbody>
      </table>
    `;
  };

  const pageHtml = `
    <div class="s21-card-page" style="padding:24px 28px;display:flex;flex-direction:column;justify-content:space-between;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0f172a;">
      <div>
        <div style="display:flex;justify-content:space-between;align-items:flex-end;border-bottom:2px solid #0f172a;padding-bottom:10px;margin-bottom:14px;">
          <div>
            <div style="font-size:9.5pt;font-weight:700;text-transform:uppercase;color:#475569;letter-spacing:0.06em;">${escapeHtml(congName)}</div>
            <h1 style="margin:2px 0 0 0;font-size:17pt;font-weight:800;color:#0f172a;letter-spacing:-0.02em;">INFORME MENSUAL DEL GRUPO · ${escapeHtml(groupName.toUpperCase())}</h1>
          </div>
          <div style="text-align:right;">
            <div style="font-size:13pt;font-weight:800;color:#1e3a8a;text-transform:capitalize;">${escapeHtml(formatMonth(monthStr))}</div>
            <div style="font-size:8pt;color:#64748b;">Emitido: ${new Date().toLocaleDateString('es-ES')}</div>
          </div>
        </div>

        <div style="display:grid;grid-template-columns:repeat(4,1fr);border:1px solid #cbd5e1;border-radius:6px;overflow:hidden;margin-bottom:14px;background:#f8fafc;">
          <div style="padding:8px 10px;border-right:1px solid #cbd5e1;">
            <div style="font-size:7.5pt;font-weight:700;text-transform:uppercase;color:#64748b;">Informes</div>
            <div style="font-size:15pt;font-weight:800;font-family:ui-monospace,monospace;">${stats.submitted}/${stats.totalMembers}</div>
          </div>
          <div style="padding:8px 10px;border-right:1px solid #cbd5e1;background:#eff6ff;">
            <div style="font-size:7.5pt;font-weight:700;text-transform:uppercase;color:#1d4ed8;">Total Horas</div>
            <div style="font-size:15pt;font-weight:800;font-family:ui-monospace,monospace;color:#1e3a8a;">${stats.hours.toLocaleString()}</div>
          </div>
          <div style="padding:8px 10px;border-right:1px solid #cbd5e1;background:#faf5ff;">
            <div style="font-size:7.5pt;font-weight:700;text-transform:uppercase;color:#7e22ce;">Cursos Bíblicos</div>
            <div style="font-size:15pt;font-weight:800;font-family:ui-monospace,monospace;color:#6b21a8;">${stats.studies}</div>
          </div>
          <div style="padding:8px 10px;">
            <div style="font-size:7.5pt;font-weight:700;text-transform:uppercase;color:#64748b;">Precursores</div>
            <div style="font-size:10.5pt;font-weight:800;margin-top:3px;">PR: ${stats.roles.pr.count} · PA: ${stats.roles.pa.count} · PE: ${stats.roles.pe.count}</div>
          </div>
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px;align-items:start;">
          <div>${renderColTable(col1, 0)}</div>
          <div>${col2.length > 0 ? renderColTable(col2, mid) : ''}</div>
        </div>
      </div>

      <div style="border-top:1px solid #e2e8f0;padding-top:8px;display:flex;justify-content:space-between;font-size:8pt;color:#64748b;">
        <span>Informe de Servicio del Grupo · ${escapeHtml(groupName)}</span>
        <span>${escapeHtml(congName)} · ${escapeHtml(formatMonth(monthStr))}</span>
      </div>
    </div>
  `;

  return {
    pages: [pageHtml],
    title: `Informe ${groupName} — ${formatMonth(monthStr)}`,
    fileName: `Informe_${slugify(groupName)}_${monthStr}.pdf`,
    layoutLabel: 'Hoja Única A4',
    subtitle: `${congName} · ${groupName} (${members.length} publicadores)`,
  };
};

export const buildGroupMultiMonthPdfPages = (
  congName: string,
  groupName: string,
  periodTitle: string,
  months: string[],
  members: GroupMember[],
  rawReports: any[],
  masterPublishers: Publisher[]
): {
  pages: string[];
  title: string;
  fileName: string;
  layoutLabel: string;
  subtitle: string;
} => {
  const masterMap = new Map(
    masterPublishers.map((p) => [p.nombre.trim().toLowerCase(), p])
  );
  const reportByPubAndMonth = new Map<string, any>();
  rawReports.forEach((r) => {
    reportByPubAndMonth.set(
      `${String(r.publicador_nombre || '').trim().toLowerCase()}__${r.mes}`,
      r
    );
  });

  let grandHours = 0;
  let grandStudies = 0;
  let grandDelivered = 0;

  const memberRows = members.map((m) => {
    const norm = m.publicador_nombre.trim().toLowerCase();
    const pub = masterMap.get(norm);
    let delivered = 0;
    let hrs = 0;
    let est = 0;
    months.forEach((ym) => {
      const r = reportByPubAndMonth.get(`${norm}__${ym}`);
      if (r) {
        delivered++;
        if (r.participo !== false) {
          hrs += (Number(r.horas) || 0) + (Number(r.horas_especiales) || 0);
          est += Number(r.estudios) || 0;
        }
      }
    });
    grandHours += hrs;
    grandStudies += est;
    grandDelivered += delivered;

    return {
      name: pub?.nombre_completo || m.publicador_nombre,
      role: m.rol || 'Publicador',
      delivered,
      hrs,
      avgHrs: delivered > 0 ? Math.round((hrs / delivered) * 10) / 10 : 0,
      est,
    };
  });

  const CHUNK_SIZE = 24;
  const chunks: typeof memberRows[] = [];
  for (let i = 0; i < memberRows.length; i += CHUNK_SIZE) {
    chunks.push(memberRows.slice(i, i + CHUNK_SIZE));
  }
  if (chunks.length === 0) chunks.push([]);

  const pages = chunks.map((chunk, pIdx) => {
    const rowsHtml = chunk
      .map(
        (r, i) => `
      <tr style="border-bottom:1px solid #e2e8f0;${i % 2 === 1 ? 'background:#f8fafc;' : ''}">
        <td style="padding:6px 8px;text-align:center;font-family:ui-monospace,monospace;font-size:8.5pt;color:#64748b;">${
          pIdx * CHUNK_SIZE + i + 1
        }</td>
        <td style="padding:6px 8px;font-weight:700;font-size:9pt;color:#0f172a;">${escapeHtml(
          r.name
        )}</td>
        <td style="padding:6px 8px;font-size:8.5pt;color:#475569;">${escapeHtml(r.role)}</td>
        <td style="padding:6px 8px;text-align:center;font-family:ui-monospace,monospace;font-size:9pt;font-weight:700;">${
          r.delivered
        }/${months.length}</td>
        <td style="padding:6px 8px;text-align:center;font-family:ui-monospace,monospace;font-size:9pt;font-weight:800;color:#1e3a8a;">${
          r.hrs
        }h</td>
        <td style="padding:6px 8px;text-align:center;font-family:ui-monospace,monospace;font-size:8.5pt;color:#475569;">${
          r.avgHrs
        }h</td>
        <td style="padding:6px 8px;text-align:center;font-family:ui-monospace,monospace;font-size:9pt;font-weight:700;color:#6b21a8;">${
          r.est
        }</td>
      </tr>
    `
      )
      .join('');

    return `
      <div class="s21-card-page" style="padding:28px 34px;display:flex;flex-direction:column;justify-content:space-between;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0f172a;">
        <div>
          <div style="display:flex;justify-content:space-between;align-items:flex-end;border-bottom:2px solid #0f172a;padding-bottom:10px;margin-bottom:16px;">
            <div>
              <div style="font-size:9pt;font-weight:700;text-transform:uppercase;color:#475569;">${escapeHtml(congName)} · ${escapeHtml(groupName)}</div>
              <h1 style="margin:2px 0 0 0;font-size:17pt;font-weight:800;">CONSOLIDADO DE ACTIVIDAD · ${escapeHtml(periodTitle.toUpperCase())}</h1>
            </div>
            <div style="text-align:right;font-size:8.5pt;color:#64748b;">
              <div>${months.length} ${months.length === 1 ? 'mes' : 'meses'}</div>
              <div>Pág. ${pIdx + 1}/${chunks.length}</div>
            </div>
          </div>

          ${
            pIdx === 0
              ? `
            <div style="display:grid;grid-template-columns:repeat(4,1fr);border:1px solid #cbd5e1;border-radius:6px;overflow:hidden;margin-bottom:16px;background:#f8fafc;">
              <div style="padding:10px;border-right:1px solid #cbd5e1;">
                <div style="font-size:7.5pt;font-weight:700;text-transform:uppercase;color:#64748b;">Integrantes</div>
                <div style="font-size:16pt;font-weight:800;font-family:ui-monospace,monospace;">${members.length}</div>
              </div>
              <div style="padding:10px;border-right:1px solid #cbd5e1;background:#eff6ff;">
                <div style="font-size:7.5pt;font-weight:700;text-transform:uppercase;color:#1d4ed8;">Horas Acumuladas</div>
                <div style="font-size:16pt;font-weight:800;font-family:ui-monospace,monospace;color:#1e3a8a;">${grandHours.toLocaleString()}</div>
              </div>
              <div style="padding:10px;border-right:1px solid #cbd5e1;background:#faf5ff;">
                <div style="font-size:7.5pt;font-weight:700;text-transform:uppercase;color:#7e22ce;">Cursos Bíblicos</div>
                <div style="font-size:16pt;font-weight:800;font-family:ui-monospace,monospace;color:#6b21a8;">${grandStudies}</div>
              </div>
              <div style="padding:10px;">
                <div style="font-size:7.5pt;font-weight:700;text-transform:uppercase;color:#64748b;">Informes Recibidos</div>
                <div style="font-size:16pt;font-weight:800;font-family:ui-monospace,monospace;">${grandDelivered}</div>
              </div>
            </div>
          `
              : ''
          }

          <table style="width:100%;border-collapse:collapse;border:1px solid #cbd5e1;">
            <thead>
              <tr style="background:#0f172a;color:#ffffff;">
                <th style="padding:7px 8px;font-size:8pt;width:30px;text-align:center;">#</th>
                <th style="padding:7px 8px;font-size:8.5pt;text-align:left;">Publicador</th>
                <th style="padding:7px 8px;font-size:8.5pt;text-align:left;">Nombramiento</th>
                <th style="padding:7px 8px;font-size:8pt;text-align:center;">Meses Inf.</th>
                <th style="padding:7px 8px;font-size:8pt;text-align:center;">Total Hrs</th>
                <th style="padding:7px 8px;font-size:8pt;text-align:center;">Prom/Mes</th>
                <th style="padding:7px 8px;font-size:8pt;text-align:center;">Total Est.</th>
              </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
          </table>
        </div>

        <div style="border-top:1px solid #e2e8f0;padding-top:8px;display:flex;justify-content:space-between;font-size:8pt;color:#64748b;">
          <span>${escapeHtml(groupName)} · ${escapeHtml(periodTitle)}</span>
          <span>${escapeHtml(congName)} · Pág. ${pIdx + 1}/${chunks.length}</span>
        </div>
      </div>
    `;
  });

  return {
    pages,
    title: `Consolidado ${groupName} — ${periodTitle}`,
    fileName: `Consolidado_${slugify(groupName)}_${months[0] || ''}.pdf`,
    layoutLabel: `${months.length} meses`,
    subtitle: `${congName} · ${groupName} (${members.length} publicadores)`,
  };
};

// ==========================================
// 2. GLOBAL PUBLISHERS LIST REPORTS
// ==========================================

export interface PublisherRowForReport {
  publisher: Publisher;
  currentGroupId: any;
  role: string;
  pStats?: {
    actual: number;
    expected: number;
    diff: number;
    isExempt: boolean;
  } | null;
}

const getGroupDisplayName = (gid: any, groups: Group[]): string => {
  if (gid === 'transferido') return 'Transferido';
  if (gid === 'sacado') return 'Sacado de la congregación';
  if (gid === 'unassigned') return 'Sin Grupo';
  if (gid === 'estudiante_vmt') return 'Escuela VMT';
  return groups.find((g) => String(g.id) === String(gid))?.nombre || 'Grupo';
};

export const exportPublishersCsv = (
  congName: string,
  filterLabel: string,
  rows: PublisherRowForReport[],
  groups: Group[],
  serviceYear: number
) => {
  const header = [
    '#',
    'Nombre Completo',
    'Nombre Registro',
    'Nombramiento',
    'Grupo',
    'Teléfono Personal',
    'Contacto Emergencia',
    'Dirección',
    'Fecha Nacimiento',
    'Fecha Bautismo',
    'Horas Acumuladas',
    'Meta Acumulada',
    'Diferencia',
  ];

  const csvRows = rows.map((row, idx) => [
    idx + 1,
    row.publisher.nombre_completo || row.publisher.nombre,
    row.publisher.nombre,
    row.role || 'Publicador',
    getGroupDisplayName(row.currentGroupId, groups),
    row.publisher.telefono_personal || '',
    row.publisher.contacto_emergencia || '',
    row.publisher.direccion || '',
    row.publisher.fecha_nacimiento || '',
    row.publisher.fecha_bautismo || '',
    row.pStats ? row.pStats.actual.toFixed(1) : '',
    row.pStats && !row.pStats.isExempt ? row.pStats.expected.toFixed(1) : '',
    row.pStats
      ? row.pStats.isExempt
        ? 'Eximido'
        : row.pStats.diff.toFixed(1)
      : '',
  ]);

  downloadCsvFile(
    `Publicadores_${slugify(filterLabel)}_${slugify(congName)}_${serviceYear}.csv`,
    header,
    csvRows
  );
};

export const buildPublishersWhatsAppSummary = (
  congName: string,
  filterLabel: string,
  rows: PublisherRowForReport[],
  groups: Group[],
  serviceYear: number
): string => {
  const byGroup = new Map<string, number>();
  rows.forEach((r) => {
    const gName = getGroupDisplayName(r.currentGroupId, groups);
    byGroup.set(gName, (byGroup.get(gName) || 0) + 1);
  });

  const pioneerRows = rows.filter((r) => !!r.pStats);
  const lines = [
    `*Listado de Publicadores — ${congName}*`,
    `Filtro: *${filterLabel}* · Año de Servicio ${serviceYear}`,
    `Total en lista: *${rows.length}*`,
  ];

  if (byGroup.size > 1) {
    lines.push(`\n*Distribución por grupo:*`);
    Array.from(byGroup.entries()).forEach(([g, c]) => {
      lines.push(`• ${g}: ${c}`);
    });
  }

  if (pioneerRows.length > 0) {
    const deficit = pioneerRows.filter(
      (r) => r.pStats && !r.pStats.isExempt && r.pStats.diff < 0
    );
    const onTrack = pioneerRows.length - deficit.length;
    lines.push(`\n*Estado Precursores:* ${onTrack} al día · ${deficit.length} con déficit`);
    if (deficit.length > 0) {
      deficit.slice(0, 15).forEach((r) => {
        const name = r.publisher.nombre_completo || r.publisher.nombre;
        lines.push(
          `  - ${name}: ${r.pStats!.actual.toFixed(1)}/${r.pStats!.expected.toFixed(1)}h (${r.pStats!.diff.toFixed(1)}h)`
        );
      });
    }
  }

  return lines.join('\n');
};

export const buildDirectoryPdfPages = (
  congName: string,
  filterLabel: string,
  rows: PublisherRowForReport[],
  groups: Group[]
): {
  pages: string[];
  title: string;
  fileName: string;
  layoutLabel: string;
  subtitle: string;
} => {
  const CHUNK_SIZE = 32;
  const chunks: PublisherRowForReport[][] = [];
  for (let i = 0; i < rows.length; i += CHUNK_SIZE) {
    chunks.push(rows.slice(i, i + CHUNK_SIZE));
  }
  if (chunks.length === 0) chunks.push([]);

  const pages = chunks.map((chunk, pIdx) => {
    const rowsHtml = chunk
      .map((row, idx) => {
        const name = row.publisher.nombre_completo || row.publisher.nombre;
        const tel = row.publisher.telefono_personal || '—';
        const emerg = row.publisher.contacto_emergencia || '—';
        const dir = row.publisher.direccion || '—';
        const grp = getGroupDisplayName(row.currentGroupId, groups);

        return `
          <tr style="border-bottom:1px solid #e2e8f0;${idx % 2 === 1 ? 'background:#f8fafc;' : ''}">
            <td style="padding:5px 6px;text-align:center;font-family:ui-monospace,monospace;font-size:8pt;color:#64748b;">${pIdx * CHUNK_SIZE + idx + 1}</td>
            <td style="padding:5px 8px;font-weight:700;font-size:8.5pt;color:#0f172a;">${escapeHtml(name)}</td>
            <td style="padding:5px 6px;font-size:8pt;color:#334155;">${escapeHtml(grp)}</td>
            <td style="padding:5px 6px;font-family:ui-monospace,monospace;font-size:8.5pt;color:#0f172a;">${escapeHtml(tel)}</td>
            <td style="padding:5px 6px;font-size:8pt;color:#475569;">${escapeHtml(emerg)}</td>
            <td style="padding:5px 6px;font-size:7.5pt;color:#475569;max-width:170px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(dir)}</td>
          </tr>
        `;
      })
      .join('');

    return `
      <div class="s21-card-page" style="padding:24px 28px;display:flex;flex-direction:column;justify-content:space-between;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0f172a;">
        <div>
          <div style="display:flex;justify-content:space-between;align-items:flex-end;border-bottom:2px solid #0f172a;padding-bottom:8px;margin-bottom:12px;">
            <div>
              <div style="font-size:9pt;font-weight:700;text-transform:uppercase;color:#475569;">${escapeHtml(congName)}</div>
              <h1 style="margin:2px 0 0 0;font-size:16pt;font-weight:800;">DIRECTORIO TELEFÓNICO Y EMERGENCIAS · ${escapeHtml(filterLabel.toUpperCase())}</h1>
            </div>
            <div style="text-align:right;font-size:8pt;color:#64748b;">
              <div>${rows.length} registros</div>
              <div>Pág. ${pIdx + 1}/${chunks.length}</div>
            </div>
          </div>

          <table style="width:100%;border-collapse:collapse;border:1px solid #cbd5e1;">
            <thead>
              <tr style="background:#0f172a;color:#ffffff;">
                <th style="padding:6px;font-size:8pt;width:28px;text-align:center;">#</th>
                <th style="padding:6px 8px;font-size:8pt;text-align:left;">Publicador</th>
                <th style="padding:6px;font-size:8pt;text-align:left;width:85px;">Grupo</th>
                <th style="padding:6px;font-size:8pt;text-align:left;width:100px;">Teléfono</th>
                <th style="padding:6px;font-size:8pt;text-align:left;width:125px;">Emergencia</th>
                <th style="padding:6px;font-size:8pt;text-align:left;">Dirección</th>
              </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
          </table>
        </div>

        <div style="border-top:1px solid #e2e8f0;padding-top:8px;display:flex;justify-content:space-between;font-size:8pt;color:#64748b;">
          <span>Directorio Confidencial de Congregación</span>
          <span>${escapeHtml(congName)} · Pág. ${pIdx + 1}/${chunks.length}</span>
        </div>
      </div>
    `;
  });

  return {
    pages,
    title: `Directorio — ${filterLabel}`,
    fileName: `Directorio_${slugify(filterLabel)}_${slugify(congName)}.pdf`,
    layoutLabel: `${pages.length} ${pages.length === 1 ? 'hoja' : 'hojas'}`,
    subtitle: `${congName} · ${rows.length} publicadores`,
  };
};
