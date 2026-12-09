import { getMonthWeeksInfo } from '../../lib/attendanceAlarmService';

export interface WeekAttendanceValue {
  midweek: string;
  weekend: string;
}

export interface MonthWeeksMap {
  week1: WeekAttendanceValue;
  week2: WeekAttendanceValue;
  week3: WeekAttendanceValue;
  week4: WeekAttendanceValue;
  week5: WeekAttendanceValue;
}

export interface MeetingStats {
  total: number;
  promedio: number;
  count: number;
  max: number;
  min: number;
}

export interface MonthAttendanceSummary {
  monthStr: string;
  label: string;
  shortLabel: string;
  weeks: MonthWeeksMap;
  midweek: MeetingStats;
  weekend: MeetingStats;
  hasData: boolean;
}

export type AttendanceReportPreset =
  | 'current'
  | '3m'
  | '6m'
  | 'service_year'
  | 'calendar_year'
  | 'custom';

export const MONTH_NAMES_ES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
];

export const MONTH_SHORT_ES = [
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

export const WEEK_KEYS: (keyof MonthWeeksMap)[] = [
  'week1',
  'week2',
  'week3',
  'week4',
  'week5',
];

export const cleanAttendanceNumeric = (val: unknown): string => {
  if (val === null || val === undefined) return '';
  return String(val).trim().replace(/[^\d]/g, '');
};

export const parseAttendanceMonthWeeks = (monthData: any): MonthWeeksMap => {
  const raw = monthData || {};
  return {
    week1: {
      midweek: cleanAttendanceNumeric(raw.week1?.midweek),
      weekend: cleanAttendanceNumeric(raw.week1?.weekend),
    },
    week2: {
      midweek: cleanAttendanceNumeric(raw.week2?.midweek),
      weekend: cleanAttendanceNumeric(raw.week2?.weekend),
    },
    week3: {
      midweek: cleanAttendanceNumeric(raw.week3?.midweek),
      weekend: cleanAttendanceNumeric(raw.week3?.weekend),
    },
    week4: {
      midweek: cleanAttendanceNumeric(raw.week4?.midweek),
      weekend: cleanAttendanceNumeric(raw.week4?.weekend),
    },
    week5: {
      midweek: cleanAttendanceNumeric(raw.week5?.midweek),
      weekend: cleanAttendanceNumeric(raw.week5?.weekend),
    },
  };
};

export const shiftYearMonth = (yearMonthStr: string, deltaMonths: number): string => {
  const [yStr, mStr] = yearMonthStr.split('-');
  const year = parseInt(yStr, 10);
  const month = parseInt(mStr, 10);
  if (isNaN(year) || isNaN(month)) return yearMonthStr;
  const d = new Date(year, month - 1 + deltaMonths, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

export const formatMonthLabel = (yearMonthStr: string, short = false): string => {
  const [yStr, mStr] = yearMonthStr.split('-');
  const m = parseInt(mStr, 10);
  if (isNaN(m) || m < 1 || m > 12) return yearMonthStr;
  const list = short ? MONTH_SHORT_ES : MONTH_NAMES_ES;
  return `${list[m - 1]} ${yStr}`;
};

export const getServiceYearFromMonth = (yearMonthStr: string): number => {
  const [yStr, mStr] = yearMonthStr.split('-');
  const y = parseInt(yStr, 10);
  const m = parseInt(mStr, 10);
  if (isNaN(y) || isNaN(m)) return new Date().getFullYear();
  return m >= 9 ? y + 1 : y;
};

export const getMonthsRange = (startStr: string, endStr: string): string[] => {
  if (!startStr || !endStr) return [];
  const start = startStr <= endStr ? startStr : endStr;
  const end = startStr <= endStr ? endStr : startStr;
  const result: string[] = [];
  let cursor = start;
  let guard = 0;
  while (cursor <= end && guard < 48) {
    result.push(cursor);
    cursor = shiftYearMonth(cursor, 1);
    guard++;
  }
  return result;
};

export const getMonthsForPreset = (
  preset: AttendanceReportPreset,
  selectedMonthStr: string,
  serviceYear: number,
  calendarYear: number,
  customStart: string,
  customEnd: string
): { months: string[]; title: string } => {
  switch (preset) {
    case 'current':
      return {
        months: [selectedMonthStr],
        title: `Informe Mensual · ${formatMonthLabel(selectedMonthStr)}`,
      };
    case '3m':
      return {
        months: [
          shiftYearMonth(selectedMonthStr, -2),
          shiftYearMonth(selectedMonthStr, -1),
          selectedMonthStr,
        ],
        title: `Últimos 3 Meses (hasta ${formatMonthLabel(selectedMonthStr, true)})`,
      };
    case '6m':
      return {
        months: Array.from({ length: 6 }, (_, i) =>
          shiftYearMonth(selectedMonthStr, i - 5)
        ),
        title: `Últimos 6 Meses (hasta ${formatMonthLabel(selectedMonthStr, true)})`,
      };
    case 'service_year': {
      const startYear = serviceYear - 1;
      const months: string[] = [];
      for (let m = 9; m <= 12; m++) {
        months.push(`${startYear}-${String(m).padStart(2, '0')}`);
      }
      for (let m = 1; m <= 8; m++) {
        months.push(`${serviceYear}-${String(m).padStart(2, '0')}`);
      }
      return {
        months,
        title: `Año de Servicio ${serviceYear} (Sep ${startYear} - Ago ${serviceYear})`,
      };
    }
    case 'calendar_year': {
      const months = Array.from({ length: 12 }, (_, i) =>
        `${calendarYear}-${String(i + 1).padStart(2, '0')}`
      );
      return {
        months,
        title: `Año Calendario ${calendarYear}`,
      };
    }
    case 'custom': {
      const months = getMonthsRange(customStart, customEnd);
      const safeMonths = months.length > 0 ? months : [selectedMonthStr];
      return {
        months: safeMonths,
        title: `Rango ${formatMonthLabel(safeMonths[0], true)} – ${formatMonthLabel(
          safeMonths[safeMonths.length - 1],
          true
        )}`,
      };
    }
  }
};

export const computeMonthAttendanceSummary = (
  monthStr: string,
  monthData: any
): MonthAttendanceSummary => {
  const weeks = parseAttendanceMonthWeeks(monthData);

  const calc = (type: 'midweek' | 'weekend'): MeetingStats => {
    let total = 0;
    let count = 0;
    let max = 0;
    let min = Number.MAX_SAFE_INTEGER;

    WEEK_KEYS.forEach((wk) => {
      const raw = weeks[wk][type];
      if (raw !== '') {
        const num = parseInt(raw, 10);
        if (!isNaN(num) && num > 0) {
          total += num;
          count++;
          if (num > max) max = num;
          if (num < min) min = num;
        }
      }
    });

    return {
      total,
      count,
      promedio: count > 0 ? Math.round(total / count) : 0,
      max,
      min: count > 0 ? min : 0,
    };
  };

  const midweek = calc('midweek');
  const weekend = calc('weekend');

  return {
    monthStr,
    label: formatMonthLabel(monthStr, false),
    shortLabel: formatMonthLabel(monthStr, true),
    weeks,
    midweek,
    weekend,
    hasData: midweek.count > 0 || weekend.count > 0,
  };
};

const escapeHtml = (value: string): string =>
  String(value || '')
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

export const buildAttendanceMonthPdfPages = (
  congName: string,
  monthStr: string,
  monthWeeks: MonthWeeksMap,
  allAttendance?: Record<string, any>
): {
  pages: string[];
  title: string;
  fileName: string;
  layoutLabel: string;
  subtitle: string;
} => {
  const summary = computeMonthAttendanceSummary(monthStr, monthWeeks);
  const weeksInfo = getMonthWeeksInfo(monthStr, monthWeeks);
  const prevMonthStr = shiftYearMonth(monthStr, -1);
  const prevSummary = allAttendance
    ? computeMonthAttendanceSummary(prevMonthStr, allAttendance[prevMonthStr])
    : null;

  const formatDelta = (curr: number, prev?: number): string => {
    if (!curr || !prev) return 'Sin referencia anterior';
    const diff = curr - prev;
    if (diff === 0) return `Igual a ${formatMonthLabel(prevMonthStr, true)}`;
    const sign = diff > 0 ? '+' : '';
    return `${sign}${diff} vs ${formatMonthLabel(prevMonthStr, true)}`;
  };

  const weekRowsHtml = weeksInfo
    .map((wk) => {
      const mVal = monthWeeks[wk.key].midweek;
      const wVal = monthWeeks[wk.key].weekend;
      const mNum = mVal ? parseInt(mVal, 10) : 0;
      const wNum = wVal ? parseInt(wVal, 10) : 0;
      const validDays = wk.dateRangeStr !== 'Sin días';
      const weekAvg =
        mNum > 0 && wNum > 0
          ? Math.round((mNum + wNum) / 2)
          : mNum > 0
          ? mNum
          : wNum > 0
          ? wNum
          : 0;

      return `
        <tr>
          <td style="padding: 12px 14px; border-bottom: 1px solid #e2e8f0; text-align: left;">
            <div style="font-weight: 700; color: #0f172a; font-size: 13px;">${escapeHtml(wk.label)}</div>
            <div style="font-size: 11px; color: #64748b; margin-top: 2px;">${escapeHtml(wk.dateRangeStr)}</div>
          </td>
          <td style="padding: 12px 14px; border-bottom: 1px solid #e2e8f0; text-align: center; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 16px; font-weight: 700; color: ${mNum > 0 ? '#1e3a8a' : '#94a3b8'};">
            ${validDays ? (mNum > 0 ? mNum : '—') : 'N/A'}
          </td>
          <td style="padding: 12px 14px; border-bottom: 1px solid #e2e8f0; text-align: center; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 16px; font-weight: 700; color: ${wNum > 0 ? '#065f46' : '#94a3b8'};">
            ${validDays ? (wNum > 0 ? wNum : '—') : 'N/A'}
          </td>
          <td style="padding: 12px 14px; border-bottom: 1px solid #e2e8f0; text-align: center; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 14px; font-weight: 600; color: #334155;">
            ${weekAvg > 0 ? weekAvg : '—'}
          </td>
        </tr>
      `;
    })
    .join('');

  const pageHtml = `
    <div class="s21-card-page" style="padding: 36px 42px; display: flex; flex-direction: column; justify-content: space-between; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #0f172a;">
      <div>
        <div style="display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #0f172a; padding-bottom: 14px; margin-bottom: 22px;">
          <div>
            <div style="font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: #475569;">
              Formulario S-3-S · Control de Asistencia
            </div>
            <h1 style="margin: 4px 0 0 0; font-size: 22px; font-weight: 800; letter-spacing: -0.02em; color: #0f172a;">
              REGISTRO DE ASISTENCIA A LAS REUNIONES
            </h1>
            <div style="margin-top: 6px; font-size: 13px; color: #334155;">
              <strong>Congregación:</strong> ${escapeHtml(congName || 'Sin nombre')}
            </div>
          </div>
          <div style="text-align: right;">
            <div style="font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; color: #64748b;">
              Periodo
            </div>
            <div style="font-size: 18px; font-weight: 800; color: #1e3a8a; margin-top: 2px;">
              ${escapeHtml(summary.label)}
            </div>
            <div style="font-size: 10px; color: #64748b; margin-top: 4px;">
              Emitido el ${new Date().toLocaleDateString('es-ES')}
            </div>
          </div>
        </div>

        <div style="display: grid; grid-template-columns: repeat(4, 1fr); border: 1px solid #cbd5e1; border-radius: 8px; overflow: hidden; margin-bottom: 24px; background: #f8fafc;">
          <div style="padding: 14px 12px; border-right: 1px solid #cbd5e1;">
            <div style="font-size: 10px; font-weight: 700; text-transform: uppercase; color: #64748b; letter-spacing: 0.04em;">Total Entre Semana</div>
            <div style="font-size: 24px; font-weight: 800; font-family: ui-monospace, monospace; color: #0f172a; margin-top: 4px;">
              ${summary.midweek.total > 0 ? summary.midweek.total : '—'}
            </div>
            <div style="font-size: 10px; color: #64748b; margin-top: 2px;">${summary.midweek.count} reuniones</div>
          </div>
          <div style="padding: 14px 12px; border-right: 1px solid #cbd5e1; background: #eff6ff;">
            <div style="font-size: 10px; font-weight: 700; text-transform: uppercase; color: #1d4ed8; letter-spacing: 0.04em;">Promedio E.S.</div>
            <div style="font-size: 24px; font-weight: 800; font-family: ui-monospace, monospace; color: #1e3a8a; margin-top: 4px;">
              ${summary.midweek.promedio > 0 ? summary.midweek.promedio : '—'}
            </div>
            <div style="font-size: 10px; color: #3b82f6; margin-top: 2px;">${escapeHtml(formatDelta(summary.midweek.promedio, prevSummary?.midweek.promedio))}</div>
          </div>
          <div style="padding: 14px 12px; border-right: 1px solid #cbd5e1;">
            <div style="font-size: 10px; font-weight: 700; text-transform: uppercase; color: #64748b; letter-spacing: 0.04em;">Total Fin de Semana</div>
            <div style="font-size: 24px; font-weight: 800; font-family: ui-monospace, monospace; color: #0f172a; margin-top: 4px;">
              ${summary.weekend.total > 0 ? summary.weekend.total : '—'}
            </div>
            <div style="font-size: 10px; color: #64748b; margin-top: 2px;">${summary.weekend.count} reuniones</div>
          </div>
          <div style="padding: 14px 12px; background: #ecfdf5;">
            <div style="font-size: 10px; font-weight: 700; text-transform: uppercase; color: #047857; letter-spacing: 0.04em;">Promedio F.S.</div>
            <div style="font-size: 24px; font-weight: 800; font-family: ui-monospace, monospace; color: #065f46; margin-top: 4px;">
              ${summary.weekend.promedio > 0 ? summary.weekend.promedio : '—'}
            </div>
            <div style="font-size: 10px; color: #059669; margin-top: 2px;">${escapeHtml(formatDelta(summary.weekend.promedio, prevSummary?.weekend.promedio))}</div>
          </div>
        </div>

        <table style="width: 100%; border-collapse: collapse; border: 1px solid #cbd5e1; border-radius: 6px; overflow: hidden;">
          <thead>
            <tr style="background: #f1f5f9; border-bottom: 2px solid #cbd5e1;">
              <th style="padding: 12px 14px; text-align: left; font-size: 11px; font-weight: 800; text-transform: uppercase; color: #334155; letter-spacing: 0.05em;">Semana</th>
              <th style="padding: 12px 14px; text-align: center; font-size: 11px; font-weight: 800; text-transform: uppercase; color: #1e3a8a; letter-spacing: 0.05em;">Reunión Entre Semana</th>
              <th style="padding: 12px 14px; text-align: center; font-size: 11px; font-weight: 800; text-transform: uppercase; color: #065f46; letter-spacing: 0.05em;">Reunión Fin de Semana</th>
              <th style="padding: 12px 14px; text-align: center; font-size: 11px; font-weight: 800; text-transform: uppercase; color: #334155; letter-spacing: 0.05em;">Promedio Semanal</th>
            </tr>
          </thead>
          <tbody>
            ${weekRowsHtml}
          </tbody>
          <tfoot>
            <tr style="background: #f8fafc; border-top: 2px solid #94a3b8;">
              <td style="padding: 12px 14px; font-weight: 800; font-size: 12px; text-transform: uppercase; color: #0f172a;">Total del Mes</td>
              <td style="padding: 12px 14px; text-align: center; font-family: ui-monospace, monospace; font-size: 16px; font-weight: 800; color: #1e3a8a;">${summary.midweek.total > 0 ? summary.midweek.total : '—'}</td>
              <td style="padding: 12px 14px; text-align: center; font-family: ui-monospace, monospace; font-size: 16px; font-weight: 800; color: #065f46;">${summary.weekend.total > 0 ? summary.weekend.total : '—'}</td>
              <td style="padding: 12px 14px; text-align: center; font-family: ui-monospace, monospace; font-size: 14px; font-weight: 700; color: #475569;">—</td>
            </tr>
            <tr style="background: #f1f5f9; border-top: 1px solid #cbd5e1;">
              <td style="padding: 12px 14px; font-weight: 800; font-size: 12px; text-transform: uppercase; color: #0f172a;">Promedio Mensual</td>
              <td style="padding: 12px 14px; text-align: center; font-family: ui-monospace, monospace; font-size: 18px; font-weight: 800; color: #1e3a8a;">${summary.midweek.promedio > 0 ? summary.midweek.promedio : '—'}</td>
              <td style="padding: 12px 14px; text-align: center; font-family: ui-monospace, monospace; font-size: 18px; font-weight: 800; color: #065f46;">${summary.weekend.promedio > 0 ? summary.weekend.promedio : '—'}</td>
              <td style="padding: 12px 14px; text-align: center; font-family: ui-monospace, monospace; font-size: 14px; font-weight: 700; color: #475569;">${summary.midweek.promedio > 0 && summary.weekend.promedio > 0 ? Math.round((summary.midweek.promedio + summary.weekend.promedio) / 2) : '—'}</td>
            </tr>
          </tfoot>
        </table>

        <div style="margin-top: 22px; padding: 14px 16px; border: 1px solid #bfdbfe; background: #eff6ff; border-radius: 6px; font-size: 12px; color: #1e3a8a; line-height: 1.5;">
          <strong>Instrucción S-3-S:</strong> Contar la asistencia a mitad de cada reunión. Incluir a quienes estén conectados virtualmente.
        </div>
      </div>

      <div style="border-top: 1px solid #e2e8f0; padding-top: 12px; display: flex; justify-content: space-between; font-size: 11px; color: #64748b;">
        <span>S-3-S · Registro de Asistencia a las Reuniones</span>
        <span>${escapeHtml(congName || '')} · ${escapeHtml(summary.label)}</span>
      </div>
    </div>
  `;

  return {
    pages: [pageHtml],
    title: `Asistencia S-3-S — ${summary.label}`,
    fileName: `Asistencia_S3S_${slugify(congName)}_${monthStr}.pdf`,
    layoutLabel: 'Formulario S-3-S',
    subtitle: `${congName || 'Congregación'} · ${summary.label}`,
  };
};

export const buildAttendanceRangePdfPages = (
  congName: string,
  periodTitle: string,
  months: string[],
  allAttendance: Record<string, any>
): {
  pages: string[];
  title: string;
  fileName: string;
  layoutLabel: string;
  subtitle: string;
} => {
  const summaries = months.map((m) =>
    computeMonthAttendanceSummary(m, allAttendance?.[m])
  );

  const midTotalSum = summaries.reduce((acc, s) => acc + s.midweek.total, 0);
  const midCountSum = summaries.reduce((acc, s) => acc + s.midweek.count, 0);
  const midAvg = midCountSum > 0 ? Math.round(midTotalSum / midCountSum) : 0;

  const wkTotalSum = summaries.reduce((acc, s) => acc + s.weekend.total, 0);
  const wkCountSum = summaries.reduce((acc, s) => acc + s.weekend.count, 0);
  const wkAvg = wkCountSum > 0 ? Math.round(wkTotalSum / wkCountSum) : 0;

  const peakWeekend = summaries.reduce<MonthAttendanceSummary | null>((best, curr) => {
    if (!curr.hasData || curr.weekend.promedio === 0) return best;
    if (!best || curr.weekend.promedio > best.weekend.promedio) return curr;
    return best;
  }, null);

  const CHUNK_SIZE = 15;
  const chunks: MonthAttendanceSummary[][] = [];
  for (let i = 0; i < summaries.length; i += CHUNK_SIZE) {
    chunks.push(summaries.slice(i, i + CHUNK_SIZE));
  }
  if (chunks.length === 0) chunks.push([]);

  const pages = chunks.map((chunk, pageIndex) => {
    const isFirstPage = pageIndex === 0;
    const isLastPage = pageIndex === chunks.length - 1;

    const rowsHtml = chunk
      .map((s) => {
        const combAvg =
          s.midweek.promedio > 0 && s.weekend.promedio > 0
            ? Math.round((s.midweek.promedio + s.weekend.promedio) / 2)
            : s.midweek.promedio || s.weekend.promedio || 0;

        return `
          <tr>
            <td style="padding: 9px 12px; border-bottom: 1px solid #e2e8f0; text-align: left; font-weight: 700; font-size: 12px; color: #0f172a;">
              ${escapeHtml(s.label)}
            </td>
            <td style="padding: 9px 10px; border-bottom: 1px solid #e2e8f0; text-align: center; font-family: ui-monospace, monospace; font-size: 12px; color: #475569;">
              ${s.midweek.count > 0 ? s.midweek.count : '—'}
            </td>
            <td style="padding: 9px 10px; border-bottom: 1px solid #e2e8f0; text-align: center; font-family: ui-monospace, monospace; font-size: 13px; font-weight: 600; color: #334155;">
              ${s.midweek.total > 0 ? s.midweek.total : '—'}
            </td>
            <td style="padding: 9px 10px; border-bottom: 1px solid #e2e8f0; text-align: center; font-family: ui-monospace, monospace; font-size: 14px; font-weight: 800; color: ${s.midweek.promedio > 0 ? '#1e3a8a' : '#94a3b8'}; background: #f8fafc;">
              ${s.midweek.promedio > 0 ? s.midweek.promedio : '—'}
            </td>
            <td style="padding: 9px 10px; border-bottom: 1px solid #e2e8f0; text-align: center; font-family: ui-monospace, monospace; font-size: 12px; color: #475569;">
              ${s.weekend.count > 0 ? s.weekend.count : '—'}
            </td>
            <td style="padding: 9px 10px; border-bottom: 1px solid #e2e8f0; text-align: center; font-family: ui-monospace, monospace; font-size: 13px; font-weight: 600; color: #334155;">
              ${s.weekend.total > 0 ? s.weekend.total : '—'}
            </td>
            <td style="padding: 9px 10px; border-bottom: 1px solid #e2e8f0; text-align: center; font-family: ui-monospace, monospace; font-size: 14px; font-weight: 800; color: ${s.weekend.promedio > 0 ? '#065f46' : '#94a3b8'}; background: #f8fafc;">
              ${s.weekend.promedio > 0 ? s.weekend.promedio : '—'}
            </td>
            <td style="padding: 9px 10px; border-bottom: 1px solid #e2e8f0; text-align: center; font-family: ui-monospace, monospace; font-size: 13px; font-weight: 700; color: #334155;">
              ${combAvg > 0 ? combAvg : '—'}
            </td>
          </tr>
        `;
      })
      .join('');

    return `
      <div class="s21-card-page" style="padding: 32px 38px; display: flex; flex-direction: column; justify-content: space-between; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #0f172a;">
        <div>
          <div style="display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #0f172a; padding-bottom: 12px; margin-bottom: 18px;">
            <div>
              <div style="font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: #475569;">
                Informe Comparativo de Asistencia · S-3-S
              </div>
              <h1 style="margin: 3px 0 0 0; font-size: 20px; font-weight: 800; letter-spacing: -0.02em; color: #0f172a;">
                ${escapeHtml(periodTitle.toUpperCase())}
              </h1>
              <div style="margin-top: 4px; font-size: 12px; color: #334155;">
                <strong>Congregación:</strong> ${escapeHtml(congName || 'Sin nombre')}
              </div>
            </div>
            <div style="text-align: right;">
              <div style="font-size: 11px; font-weight: 700; color: #475569;">
                ${months.length} ${months.length === 1 ? 'mes' : 'meses'}
              </div>
              <div style="font-size: 10px; color: #64748b; margin-top: 2px;">
                Emitido el ${new Date().toLocaleDateString('es-ES')}
              </div>
              <div style="font-size: 10px; color: #64748b; margin-top: 2px;">
                Página ${pageIndex + 1} de ${chunks.length}
              </div>
            </div>
          </div>

          ${
            isFirstPage
              ? `
            <div style="display: grid; grid-template-columns: repeat(4, 1fr); border: 1px solid #cbd5e1; border-radius: 8px; overflow: hidden; margin-bottom: 18px; background: #f8fafc;">
              <div style="padding: 11px 12px; border-right: 1px solid #cbd5e1; background: #eff6ff;">
                <div style="font-size: 10px; font-weight: 700; text-transform: uppercase; color: #1d4ed8;">Prom. Entre Semana</div>
                <div style="font-size: 22px; font-weight: 800; font-family: ui-monospace, monospace; color: #1e3a8a; margin-top: 3px;">${midAvg > 0 ? midAvg : '—'}</div>
                <div style="font-size: 10px; color: #3b82f6;">${midCountSum} reuniones reg.</div>
              </div>
              <div style="padding: 11px 12px; border-right: 1px solid #cbd5e1; background: #ecfdf5;">
                <div style="font-size: 10px; font-weight: 700; text-transform: uppercase; color: #047857;">Prom. Fin de Semana</div>
                <div style="font-size: 22px; font-weight: 800; font-family: ui-monospace, monospace; color: #065f46; margin-top: 3px;">${wkAvg > 0 ? wkAvg : '—'}</div>
                <div style="font-size: 10px; color: #059669;">${wkCountSum} reuniones reg.</div>
              </div>
              <div style="padding: 11px 12px; border-right: 1px solid #cbd5e1;">
                <div style="font-size: 10px; font-weight: 700; text-transform: uppercase; color: #64748b;">Total Reuniones</div>
                <div style="font-size: 22px; font-weight: 800; font-family: ui-monospace, monospace; color: #0f172a; margin-top: 3px;">${midCountSum + wkCountSum}</div>
                <div style="font-size: 10px; color: #64748b;">Suma E.S. y F.S.</div>
              </div>
              <div style="padding: 11px 12px;">
                <div style="font-size: 10px; font-weight: 700; text-transform: uppercase; color: #64748b;">Mes Mayor Prom. F.S.</div>
                <div style="font-size: 20px; font-weight: 800; font-family: ui-monospace, monospace; color: #0f172a; margin-top: 3px;">${peakWeekend ? peakWeekend.weekend.promedio : '—'}</div>
                <div style="font-size: 10px; color: #64748b;">${peakWeekend ? escapeHtml(peakWeekend.shortLabel) : 'Sin datos'}</div>
              </div>
            </div>
          `
              : ''
          }

          <table style="width: 100%; border-collapse: collapse; border: 1px solid #cbd5e1; border-radius: 6px; overflow: hidden;">
            <thead>
              <tr style="background: #f1f5f9; border-bottom: 2px solid #cbd5e1;">
                <th style="padding: 9px 12px; text-align: left; font-size: 10px; font-weight: 800; text-transform: uppercase; color: #334155;">Mes</th>
                <th style="padding: 9px 10px; text-align: center; font-size: 10px; font-weight: 800; text-transform: uppercase; color: #475569;">Reun. E.S.</th>
                <th style="padding: 9px 10px; text-align: center; font-size: 10px; font-weight: 800; text-transform: uppercase; color: #475569;">Total E.S.</th>
                <th style="padding: 9px 10px; text-align: center; font-size: 10px; font-weight: 800; text-transform: uppercase; color: #1e3a8a;">Prom. E.S.</th>
                <th style="padding: 9px 10px; text-align: center; font-size: 10px; font-weight: 800; text-transform: uppercase; color: #475569;">Reun. F.S.</th>
                <th style="padding: 9px 10px; text-align: center; font-size: 10px; font-weight: 800; text-transform: uppercase; color: #475569;">Total F.S.</th>
                <th style="padding: 9px 10px; text-align: center; font-size: 10px; font-weight: 800; text-transform: uppercase; color: #065f46;">Prom. F.S.</th>
                <th style="padding: 9px 10px; text-align: center; font-size: 10px; font-weight: 800; text-transform: uppercase; color: #334155;">Prom. Gral</th>
              </tr>
            </thead>
            <tbody>
              ${rowsHtml}
            </tbody>
            ${
              isLastPage
                ? `
              <tfoot>
                <tr style="background: #f1f5f9; border-top: 2px solid #94a3b8; font-weight: 800;">
                  <td style="padding: 10px 12px; font-size: 11px; text-transform: uppercase; color: #0f172a;">Resumen del Periodo</td>
                  <td style="padding: 10px; text-align: center; font-family: ui-monospace, monospace; font-size: 12px;">${midCountSum}</td>
                  <td style="padding: 10px; text-align: center; font-family: ui-monospace, monospace; font-size: 13px;">${midTotalSum}</td>
                  <td style="padding: 10px; text-align: center; font-family: ui-monospace, monospace; font-size: 15px; color: #1e3a8a;">${midAvg > 0 ? midAvg : '—'}</td>
                  <td style="padding: 10px; text-align: center; font-family: ui-monospace, monospace; font-size: 12px;">${wkCountSum}</td>
                  <td style="padding: 10px; text-align: center; font-family: ui-monospace, monospace; font-size: 13px;">${wkTotalSum}</td>
                  <td style="padding: 10px; text-align: center; font-family: ui-monospace, monospace; font-size: 15px; color: #065f46;">${wkAvg > 0 ? wkAvg : '—'}</td>
                  <td style="padding: 10px; text-align: center; font-family: ui-monospace, monospace; font-size: 13px;">${midAvg > 0 && wkAvg > 0 ? Math.round((midAvg + wkAvg) / 2) : '—'}</td>
                </tr>
              </tfoot>
            `
                : ''
            }
          </table>
        </div>

        <div style="border-top: 1px solid #e2e8f0; padding-top: 10px; display: flex; justify-content: space-between; font-size: 10px; color: #64748b;">
          <span>S-3-S · Reporte Consolidado de Asistencia</span>
          <span>${escapeHtml(congName || '')} · Pág. ${pageIndex + 1}/${chunks.length}</span>
        </div>
      </div>
    `;
  });

  return {
    pages,
    title: periodTitle,
    fileName: `Reporte_Asistencia_${slugify(congName)}_${months[0] || ''}_${
      months[months.length - 1] || ''
    }.pdf`,
    layoutLabel: `${months.length} ${months.length === 1 ? 'mes' : 'meses'}`,
    subtitle: `${congName || 'Congregación'} · ${periodTitle}`,
  };
};

export const exportAttendanceCsv = (
  congName: string,
  periodLabel: string,
  months: string[],
  allAttendance: Record<string, any>
): void => {
  const summaries = months.map((m) =>
    computeMonthAttendanceSummary(m, allAttendance?.[m])
  );

  const header = [
    'Periodo',
    'Mes',
    'E.S. Sem 1',
    'E.S. Sem 2',
    'E.S. Sem 3',
    'E.S. Sem 4',
    'E.S. Sem 5',
    'E.S. Total',
    'E.S. Promedio',
    'F.S. Sem 1',
    'F.S. Sem 2',
    'F.S. Sem 3',
    'F.S. Sem 4',
    'F.S. Sem 5',
    'F.S. Total',
    'F.S. Promedio',
  ];

  const rows = summaries.map((s) => [
    s.monthStr,
    s.label,
    s.weeks.week1.midweek || '',
    s.weeks.week2.midweek || '',
    s.weeks.week3.midweek || '',
    s.weeks.week4.midweek || '',
    s.weeks.week5.midweek || '',
    s.midweek.total || 0,
    s.midweek.promedio || 0,
    s.weeks.week1.weekend || '',
    s.weeks.week2.weekend || '',
    s.weeks.week3.weekend || '',
    s.weeks.week4.weekend || '',
    s.weeks.week5.weekend || '',
    s.weekend.total || 0,
    s.weekend.promedio || 0,
  ]);

  const totalMid = summaries.reduce((acc, s) => acc + s.midweek.total, 0);
  const cntMid = summaries.reduce((acc, s) => acc + s.midweek.count, 0);
  const totalWk = summaries.reduce((acc, s) => acc + s.weekend.total, 0);
  const cntWk = summaries.reduce((acc, s) => acc + s.weekend.count, 0);

  rows.push([
    'RESUMEN',
    periodLabel,
    '',
    '',
    '',
    '',
    '',
    totalMid,
    cntMid > 0 ? Math.round(totalMid / cntMid) : 0,
    '',
    '',
    '',
    '',
    '',
    totalWk,
    cntWk > 0 ? Math.round(totalWk / cntWk) : 0,
  ]);

  const csvCell = (val: string | number) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const csvBody = [header, ...rows].map((r) => r.map(csvCell).join(',')).join('\r\n');
  const blob = new Blob(['\uFEFF' + csvBody], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `Asistencia_${slugify(congName)}_${months[0] || 'export'}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};

export const buildAttendanceTextSummary = (
  congName: string,
  periodTitle: string,
  months: string[],
  allAttendance: Record<string, any>
): string => {
  const summaries = months.map((m) =>
    computeMonthAttendanceSummary(m, allAttendance?.[m])
  );

  if (summaries.length === 1) {
    const s = summaries[0];
    const weekLines = WEEK_KEYS.map((wk, idx) => {
      const mVal = s.weeks[wk].midweek || '—';
      const wVal = s.weeks[wk].weekend || '—';
      if (mVal === '—' && wVal === '—') return null;
      return `• Sem 0${idx + 1}: Entre semana ${mVal} | Fin de semana ${wVal}`;
    })
      .filter(Boolean)
      .join('\n');

    return [
      `*Registro de Asistencia (S-3-S)*`,
      `${congName || 'Congregación'} — *${s.label}*`,
      weekLines ? `\n${weekLines}` : '',
      `\n*Entre Semana:* Total ${s.midweek.total || 0} · Promedio *${s.midweek.promedio || 0}* (${s.midweek.count} reun.)`,
      `*Fin de Semana:* Total ${s.weekend.total || 0} · Promedio *${s.weekend.promedio || 0}* (${s.weekend.count} reun.)`,
    ]
      .filter(Boolean)
      .join('\n');
  }

  const lines = summaries
    .filter((s) => s.hasData)
    .map(
      (s) =>
        `• ${s.shortLabel}: E.S. prom *${s.midweek.promedio || 0}* (${s.midweek.count}r) | F.S. prom *${s.weekend.promedio || 0}* (${s.weekend.count}r)`
    );

  const midTotal = summaries.reduce((acc, s) => acc + s.midweek.total, 0);
  const midCount = summaries.reduce((acc, s) => acc + s.midweek.count, 0);
  const wkTotal = summaries.reduce((acc, s) => acc + s.weekend.total, 0);
  const wkCount = summaries.reduce((acc, s) => acc + s.weekend.count, 0);

  return [
    `*Reporte de Asistencia (S-3-S)*`,
    `${congName || 'Congregación'} · ${periodTitle}`,
    lines.length > 0 ? `\n${lines.join('\n')}` : '\nSin registros en el rango seleccionado.',
    `\n*Promedio del periodo:*`,
    `• Entre Semana: *${midCount > 0 ? Math.round(midTotal / midCount) : 0}* (${midCount} reuniones)`,
    `• Fin de Semana: *${wkCount > 0 ? Math.round(wkTotal / wkCount) : 0}* (${wkCount} reuniones)`,
  ].join('\n');
};
