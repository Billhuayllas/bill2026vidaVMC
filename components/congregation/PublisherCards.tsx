import React, { useState, useEffect, useRef, useMemo } from 'react';
import html2canvas from 'html2canvas';
import { 
    Users, 
    Calendar, 
    Sparkles, 
    ShieldCheck, 
    Lock, 
    ArrowLeft, 
    Printer, 
    FileDown, 
    Edit3, 
    Eye, 
    Search, 
    Check, 
    SlidersHorizontal,
    Award,
    CalendarDays,
    ChevronDown,
    RefreshCw,
    FileText,
    Phone,
    Clock,
    BookOpen,
    Plus,
    Minus,
    CheckCircle2
} from 'lucide-react';
import { GroupMember, Publisher } from './types';
import { supabase } from '../../lib/supabase';
import { useCongregation } from '../../lib/CongregationContext';
import GlobalPublishersList from './GlobalPublishersList';
import { cleanNotes, isReportAuxiliar, calculateDefaultServiceYear, getServiceYearFromYm, getAvailableServiceYears } from './utils';
import { BulkCardsModal } from './BulkCardsModal';
import { DocumentPreviewModal } from './DocumentPreviewModal';
import { printHtmlDocument, downloadHtmlAsPdf } from './printUtils';
import { 
    generateCardPagesArray, 
    fetchReportsForServiceYear, 
    S21Config, 
    getSavedS21Config, 
    saveS21Config, 
    resetS21Config 
} from './s21CardGenerator';
import { S21ConfigDrawer } from './S21ConfigDrawer';

declare const html2pdf: any;

interface EditableMonthRowProps {
    monthName: string;
    monthKey: string;
    targetMonthString: string;
    report: any | undefined;
    selectedPublisher: string;
    currentCongregation: any;
    onSaveSuccess: (updatedReports: any[]) => void;
    s21Config: S21Config;
}

const EditableMonthRow: React.FC<EditableMonthRowProps> = ({
    monthName,
    monthKey,
    targetMonthString,
    report,
    selectedPublisher,
    currentCongregation,
    onSaveSuccess,
    s21Config,
}) => {
    // Determine initial values based on report
    let initialParticipo = true;
    let initialNotes = '';
    let initialHoras = '';
    let initialStudies = '';
    let initialAuxPrecursor = false;

    if (report) {
        if (report.participo !== undefined) {
            initialParticipo = report.participo;
        } else if (report.notas) {
            const matchPart = report.notas.match(/\{\{participo:(true|false)\}\}/);
            if (matchPart) {
                initialParticipo = matchPart[1] === 'true';
            }
        }

        initialAuxPrecursor = isReportAuxiliar(report);

        let rawNotes = report.notas || '';
        let he = Number(report.horas_especiales) || 0;
        const matchHe = rawNotes.match(/\{\{horas_especiales:(\d+)\}\}/);
        if (matchHe) {
            he = he || parseInt(matchHe[1], 10);
        }
        const matchHe2 = rawNotes.match(/\{\{he:(\d+)\}\}/);
        if (matchHe2) {
            he = he || parseInt(matchHe2[1], 10);
        }

        initialNotes = cleanNotes(rawNotes);
        
        const h = (Number(report.horas) || 0) + he;
        if (h > 0) initialHoras = String(h);

        const s = Number(report.estudios) || 0;
        if (s > 0) initialStudies = String(s);
    }

    const [localParticipo, setLocalParticipo] = useState(initialParticipo);
    const [localEstudios, setLocalEstudios] = useState(initialStudies);
    const [localAuxPrecursor, setLocalAuxPrecursor] = useState(initialAuxPrecursor);
    const [localHoras, setLocalHoras] = useState(initialHoras);
    const [localNotas, setLocalNotas] = useState(initialNotes);

    const [saving, setSaving] = useState(false);
    const [saved, setSaved] = useState(false);

    // Sync with incoming state if publisher or year changes
    useEffect(() => {
        setLocalParticipo(initialParticipo);
        setLocalEstudios(initialStudies);
        setLocalAuxPrecursor(initialAuxPrecursor);
        setLocalHoras(initialHoras);
        setLocalNotas(initialNotes);
    }, [report, selectedPublisher, targetMonthString]);

    const handleLocalSave = async (overrides?: {
        participo?: boolean;
        estudios?: string;
        auxPrecursor?: boolean;
        horas?: string;
        notas?: string;
    }) => {
        if (!currentCongregation || !selectedPublisher) return;

        const valParticipo = overrides?.participo !== undefined ? overrides.participo : localParticipo;
        const valEstudios = overrides?.estudios !== undefined ? overrides.estudios : localEstudios;
        const valAuxPrecursor = overrides?.auxPrecursor !== undefined ? overrides.auxPrecursor : localAuxPrecursor;
        const valHoras = overrides?.horas !== undefined ? overrides.horas : localHoras;
        const valNotas = overrides?.notas !== undefined ? overrides.notas : localNotas;

        // Precursor Auxiliar can be assigned for future months or saved freely without forcing hours ahead of time

        setSaving(true);
        setSaved(false);
        try {
            const { data: existing, error: fetchErr } = await supabase
                .from('informes_ministerio')
                .select('*')
                .eq('publicador_nombre', selectedPublisher.trim())
                .eq('mes', targetMonthString)
                .eq('congregation_id', currentCongregation.id)
                .maybeSingle();

            if (fetchErr) throw fetchErr;

            let currentNotas = existing?.notas || '';
            const matchGroupId = currentNotas.match(/\{\{grupo_id:.*?\}\}/);
            const groupIdTag = matchGroupId ? matchGroupId[0] : '';
            const matchRol = currentNotas.match(/\{\{rol:(.*?)\}\}/);
            let rolTag = matchRol ? matchRol[0] : '';

            if (valAuxPrecursor) {
                if (matchRol) {
                    const currentRolName = matchRol[1];
                    if (!currentRolName.toLowerCase().includes('auxiliar')) {
                        const newRolName = currentRolName === 'Publicador' ? 'Precursor Auxiliar' : `${currentRolName}, Precursor Auxiliar`;
                        rolTag = `{{rol:${newRolName}}}`;
                    }
                }
            } else {
                if (matchRol && matchRol[1].toLowerCase().includes('auxiliar')) {
                    const cleanedRolName = matchRol[1].replace(/,?\s*Precursor Auxiliar\s*,?/gi, '').replace(/Auxiliar\s*/gi, '').trim() || 'Publicador';
                    rolTag = `{{rol:${cleanedRolName}}}`;
                }
            }

            // Build combined notes
            let combinedNotes = cleanNotes(valNotas);
            if (!valParticipo) {
                combinedNotes = `${combinedNotes} {{participo:false}}`.trim();
            } else if (Number(valHoras) === 0 || valHoras === '') {
                combinedNotes = `${combinedNotes} {{participo:true}}`.trim();
            }
            if (valAuxPrecursor) {
                combinedNotes = `${combinedNotes} {{precursor_auxiliar:true}}`.trim();
            }
            if (rolTag) {
                combinedNotes = `${combinedNotes} ${rolTag}`.trim();
            }
            if (groupIdTag) {
                combinedNotes = `${combinedNotes} ${groupIdTag}`.trim();
            }
            if (currentNotas.includes('{{locked:true}}')) {
                combinedNotes = `${combinedNotes} {{locked:true}}`.trim();
            }

            const reportPayload = {
                publicador_nombre: selectedPublisher.trim(),
                mes: targetMonthString,
                horas: valHoras === '' ? 0 : Number(valHoras),
                horas_especiales: 0,
                estudios: valEstudios === '' ? 0 : Number(valEstudios),
                notas: combinedNotes,
                congregation_id: currentCongregation.id
            };

            let saveError;
            if (existing) {
                const { error } = await supabase
                    .from('informes_ministerio')
                    .update(reportPayload)
                    .eq('id', existing.id);
                saveError = error;
            } else {
                const { error } = await supabase
                    .from('informes_ministerio')
                    .insert([reportPayload]);
                saveError = error;
            }

            if (saveError) throw saveError;

            // Fetch latest reports to propagate
            const { data: updatedData, error: refreshErr } = await supabase
                .from('informes_ministerio')
                .select('*')
                .eq('publicador_nombre', selectedPublisher.trim())
                .order('mes', { ascending: true });
            
            if (!refreshErr && updatedData) {
                onSaveSuccess(updatedData);
            }

            setSaved(true);
            setTimeout(() => setSaved(false), 2000);
        } catch (e: any) {
            console.error("Error saving reports row:", e);
            alert(`Error guardando datos: ${e.message || JSON.stringify(e)}`);
        } finally {
            setSaving(false);
        }
    };

    const rowHeight = Math.max(28, s21Config?.rowHeight || 28);
    const tableFontSize = s21Config?.tableFontSize || 8.5;

    return (
        <tr 
            style={{ height: `${rowHeight}px`, minHeight: `${rowHeight}px` }} 
            className="bg-white dark:bg-slate-900 border-b border-black dark:border-slate-700 hover:bg-slate-50/80 dark:hover:bg-slate-800/60 transition-colors"
        >
            {/* 1. Mes */}
            <td 
                style={{ 
                    border: '1.5px solid var(--s21-border, #000)', 
                    padding: '2px 4px', 
                    fontSize: `${tableFontSize}pt`, 
                    fontWeight: 'bold', 
                    textTransform: 'capitalize',
                    verticalAlign: 'middle'
                }} 
                className="text-slate-900 dark:text-slate-100"
            >
                <div className="flex items-center justify-between gap-1 w-full">
                    <span>{monthName}</span>
                    {saving ? (
                        <div className="w-2.5 h-2.5 rounded-full border-2 border-blue-500 border-t-transparent animate-spin shrink-0" title="Guardando..." />
                    ) : saved ? (
                        <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-black shrink-0" title="Guardado automáticamente">✓</span>
                    ) : null}
                </div>
            </td>
            
            {/* 2. Participación en el ministerio */}
            <td style={{ border: '1.5px solid var(--s21-border, #000)', padding: '2px', textAlign: 'center', verticalAlign: 'middle' }}>
                <input 
                    type="checkbox" 
                    checked={localParticipo} 
                    onChange={e => {
                        const newVal = e.target.checked;
                        setLocalParticipo(newVal);
                        handleLocalSave({ participo: newVal });
                    }} 
                    style={{ width: '15px', height: '15px', cursor: 'pointer', accentColor: '#2563eb' }} 
                    title={`Participación ${monthName}: ${localParticipo ? 'Sí' : 'No'}`}
                />
            </td>
            
            {/* 3. Cursos bíblicos */}
            <td style={{ border: '1.5px solid var(--s21-border, #000)', padding: '2px 2px', textAlign: 'center', verticalAlign: 'middle' }}>
                <input 
                    type="number" 
                    min="0" 
                    max="99"
                    placeholder="0"
                    value={localEstudios} 
                    onChange={e => setLocalEstudios(e.target.value)}
                    onBlur={() => handleLocalSave()}
                    onKeyDown={e => {
                        if (e.key === 'Enter') {
                            e.currentTarget.blur();
                        }
                    }}
                    style={{ 
                        width: '100%', 
                        maxWidth: '48px',
                        margin: '0 auto',
                        padding: '3px 2px', 
                        fontSize: `${tableFontSize}pt`, 
                        fontWeight: '700', 
                        borderRadius: '4px', 
                        textAlign: 'center',
                        display: 'block',
                        boxSizing: 'border-box'
                    }} 
                    className="publisher-table-num-input focus:ring-1 focus:ring-blue-500 outline-none"
                    title={`Cursos bíblicos (${monthName})`}
                />
            </td>
            
            {/* 4. Precursor auxiliar */}
            <td style={{ border: '1.5px solid var(--s21-border, #000)', padding: '2px', textAlign: 'center', verticalAlign: 'middle' }}>
                <input 
                    type="checkbox" 
                    checked={localAuxPrecursor} 
                    onChange={e => {
                        const newVal = e.target.checked;
                        setLocalAuxPrecursor(newVal);
                        handleLocalSave({ auxPrecursor: newVal });
                    }} 
                    style={{ width: '15px', height: '15px', cursor: 'pointer', accentColor: '#2563eb' }} 
                    title={`Precursor Auxiliar ${monthName}: ${localAuxPrecursor ? 'Sí' : 'No'}`}
                />
            </td>
            
            {/* 5. Horas */}
            <td style={{ border: '1.5px solid var(--s21-border, #000)', padding: '2px 2px', textAlign: 'center', verticalAlign: 'middle' }}>
                <input 
                    type="number" 
                    min="0" 
                    max="999"
                    placeholder="0"
                    value={localHoras} 
                    onChange={e => setLocalHoras(e.target.value)}
                    onBlur={() => handleLocalSave()}
                    onKeyDown={e => {
                        if (e.key === 'Enter') {
                            e.currentTarget.blur();
                        }
                    }}
                    style={{ 
                        width: '100%', 
                        maxWidth: '54px',
                        margin: '0 auto',
                        padding: '3px 2px', 
                        fontSize: `${tableFontSize}pt`, 
                        fontWeight: '700', 
                        borderRadius: '4px', 
                        textAlign: 'center',
                        display: 'block',
                        boxSizing: 'border-box'
                    }} 
                    className="publisher-table-num-input focus:ring-1 focus:ring-blue-500 outline-none"
                    title={`Horas ministerio (${monthName})`}
                />
            </td>
            
            {/* 6. Notas */}
            <td style={{ border: '1.5px solid var(--s21-border, #000)', padding: '2px 3px', verticalAlign: 'middle' }}>
                <input 
                    type="text" 
                    placeholder="Añadir observaciones..."
                    value={localNotas} 
                    onChange={e => setLocalNotas(e.target.value)}
                    onBlur={() => handleLocalSave()}
                    onKeyDown={e => {
                        if (e.key === 'Enter') {
                            e.currentTarget.blur();
                        }
                    }}
                    style={{ 
                        width: '100%', 
                        padding: '3px 6px', 
                        fontSize: `${Math.max(7.5, tableFontSize - 0.5)}pt`, 
                        borderRadius: '4px', 
                        boxSizing: 'border-box' 
                    }} 
                    className="publisher-table-text-input focus:ring-1 focus:ring-blue-500 outline-none"
                    title={`Notas (${monthName})`}
                />
            </td>
        </tr>
    );
};

interface MobileEditableMonthCardProps {
    monthName: string;
    monthKey: string;
    targetMonthString: string;
    report: any | undefined;
    selectedPublisher: string;
    currentCongregation: any;
    onSaveSuccess: (updatedReports: any[]) => void;
    isPioneerInThisMonth: boolean;
}

const MobileEditableMonthCard: React.FC<MobileEditableMonthCardProps> = ({
    monthName,
    monthKey,
    targetMonthString,
    report,
    selectedPublisher,
    currentCongregation,
    onSaveSuccess,
    isPioneerInThisMonth,
}) => {
    let initialParticipo = true;
    let initialNotes = '';
    let initialHoras = '';
    let initialStudies = '';
    let initialAuxPrecursor = false;

    if (report) {
        if (report.participo !== undefined) {
            initialParticipo = report.participo;
        } else if (report.notas) {
            const matchPart = report.notas.match(/\{\{participo:(true|false)\}\}/);
            if (matchPart) {
                initialParticipo = matchPart[1] === 'true';
            }
        }

        initialAuxPrecursor = isReportAuxiliar(report);

        let rawNotes = report.notas || '';
        let he = Number(report.horas_especiales) || 0;
        const matchHe = rawNotes.match(/\{\{horas_especiales:(\d+)\}\}/);
        if (matchHe) {
            he = he || parseInt(matchHe[1], 10);
        }
        const matchHe2 = rawNotes.match(/\{\{he:(\d+)\}\}/);
        if (matchHe2) {
            he = he || parseInt(matchHe2[1], 10);
        }

        initialNotes = cleanNotes(rawNotes);
        
        const h = (Number(report.horas) || 0) + he;
        if (h > 0) initialHoras = String(h);

        const s = Number(report.estudios) || 0;
        if (s > 0) initialStudies = String(s);
    }

    const [localParticipo, setLocalParticipo] = useState(initialParticipo);
    const [localEstudios, setLocalEstudios] = useState(initialStudies);
    const [localAuxPrecursor, setLocalAuxPrecursor] = useState(initialAuxPrecursor);
    const [localHoras, setLocalHoras] = useState(initialHoras);
    const [localNotas, setLocalNotas] = useState(initialNotes);
    const [showNotesField, setShowNotesField] = useState(Boolean(initialNotes));

    const [saving, setSaving] = useState(false);
    const [saved, setSaved] = useState(false);

    useEffect(() => {
        setLocalParticipo(initialParticipo);
        setLocalEstudios(initialStudies);
        setLocalAuxPrecursor(initialAuxPrecursor);
        setLocalHoras(initialHoras);
        setLocalNotas(initialNotes);
        setShowNotesField(Boolean(initialNotes));
    }, [report, selectedPublisher, targetMonthString]);

    const handleLocalSave = async (overrides?: {
        participo?: boolean;
        estudios?: string;
        auxPrecursor?: boolean;
        horas?: string;
        notas?: string;
    }) => {
        if (!currentCongregation || !selectedPublisher) return;

        const valParticipo = overrides?.participo !== undefined ? overrides.participo : localParticipo;
        const valEstudios = overrides?.estudios !== undefined ? overrides.estudios : localEstudios;
        const valAuxPrecursor = overrides?.auxPrecursor !== undefined ? overrides.auxPrecursor : localAuxPrecursor;
        const valHoras = overrides?.horas !== undefined ? overrides.horas : localHoras;
        const valNotas = overrides?.notas !== undefined ? overrides.notas : localNotas;

        setSaving(true);
        setSaved(false);
        try {
            const { data: existing, error: fetchErr } = await supabase
                .from('informes_ministerio')
                .select('*')
                .eq('publicador_nombre', selectedPublisher.trim())
                .eq('mes', targetMonthString)
                .eq('congregation_id', currentCongregation.id)
                .maybeSingle();

            if (fetchErr) throw fetchErr;

            let currentNotas = existing?.notas || '';
            const matchGroupId = currentNotas.match(/\{\{grupo_id:.*?\}\}/);
            const groupIdTag = matchGroupId ? matchGroupId[0] : '';
            const matchRol = currentNotas.match(/\{\{rol:(.*?)\}\}/);
            let rolTag = matchRol ? matchRol[0] : '';

            if (valAuxPrecursor) {
                if (matchRol) {
                    const currentRolName = matchRol[1];
                    if (!currentRolName.toLowerCase().includes('auxiliar')) {
                        const newRolName = currentRolName === 'Publicador' ? 'Precursor Auxiliar' : `${currentRolName}, Precursor Auxiliar`;
                        rolTag = `{{rol:${newRolName}}}`;
                    }
                }
            } else {
                if (matchRol && matchRol[1].toLowerCase().includes('auxiliar')) {
                    const cleanedRolName = matchRol[1].replace(/,?\s*Precursor Auxiliar\s*,?/gi, '').replace(/Auxiliar\s*/gi, '').trim() || 'Publicador';
                    rolTag = `{{rol:${cleanedRolName}}}`;
                }
            }

            let combinedNotes = cleanNotes(valNotas);
            if (!valParticipo) {
                combinedNotes = `${combinedNotes} {{participo:false}}`.trim();
            } else if (Number(valHoras) === 0 || valHoras === '') {
                combinedNotes = `${combinedNotes} {{participo:true}}`.trim();
            }
            if (valAuxPrecursor) {
                combinedNotes = `${combinedNotes} {{precursor_auxiliar:true}}`.trim();
            }
            if (rolTag) {
                combinedNotes = `${combinedNotes} ${rolTag}`.trim();
            }
            if (groupIdTag) {
                combinedNotes = `${combinedNotes} ${groupIdTag}`.trim();
            }
            if (currentNotas.includes('{{locked:true}}')) {
                combinedNotes = `${combinedNotes} {{locked:true}}`.trim();
            }

            const reportPayload = {
                publicador_nombre: selectedPublisher.trim(),
                mes: targetMonthString,
                horas: valHoras === '' ? 0 : Number(valHoras),
                horas_especiales: 0,
                estudios: valEstudios === '' ? 0 : Number(valEstudios),
                notas: combinedNotes,
                congregation_id: currentCongregation.id
            };

            let saveError;
            if (existing) {
                const { error } = await supabase
                    .from('informes_ministerio')
                    .update(reportPayload)
                    .eq('id', existing.id);
                saveError = error;
            } else {
                const { error } = await supabase
                    .from('informes_ministerio')
                    .insert([reportPayload]);
                saveError = error;
            }

            if (saveError) throw saveError;

            const { data: updatedData, error: refreshErr } = await supabase
                .from('informes_ministerio')
                .select('*')
                .eq('publicador_nombre', selectedPublisher.trim())
                .order('mes', { ascending: true });
            
            if (!refreshErr && updatedData) {
                onSaveSuccess(updatedData);
            }

            setSaved(true);
            setTimeout(() => setSaved(false), 2000);
        } catch (e: any) {
            console.error("Error saving mobile report:", e);
        } finally {
            setSaving(false);
        }
    };

    const handleHorasChange = (delta: number) => {
        const current = Number(localHoras) || 0;
        const next = Math.max(0, current + delta);
        const nextStr = next === 0 ? '' : String(next);
        setLocalHoras(nextStr);
        if (next > 0 && !localParticipo) {
            setLocalParticipo(true);
            handleLocalSave({ horas: nextStr, participo: true });
        } else {
            handleLocalSave({ horas: nextStr });
        }
    };

    const handleEstudiosChange = (delta: number) => {
        const current = Number(localEstudios) || 0;
        const next = Math.max(0, current + delta);
        const nextStr = next === 0 ? '' : String(next);
        setLocalEstudios(nextStr);
        handleLocalSave({ estudios: nextStr });
    };

    const hasData = report !== undefined || localHoras !== '' || localEstudios !== '' || localAuxPrecursor;

    return (
        <div className={`p-3 sm:p-4 rounded-xl border transition-all ${
            hasData 
                ? 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 shadow-xs' 
                : 'bg-slate-50/70 dark:bg-slate-900/40 border-slate-200/80 dark:border-slate-800/60'
        }`}>
            {/* Header del mes con estado */}
            <div className="flex items-center justify-between gap-2 mb-2.5 pb-2 border-b border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-2">
                    <span className="font-extrabold text-sm sm:text-base capitalize text-slate-900 dark:text-white">
                        {monthName}
                    </span>
                    <span className="text-[11px] font-semibold text-slate-400 dark:text-slate-500">
                        {targetMonthString}
                    </span>
                </div>

                <div className="flex items-center gap-1.5 flex-wrap justify-end">
                    {saving ? (
                        <div className="flex items-center gap-1 text-[10.5px] font-bold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/60 px-2 py-0.5 rounded-full">
                            <div className="w-2.5 h-2.5 rounded-full border-2 border-blue-500 border-t-transparent animate-spin" />
                            <span>Guardando</span>
                        </div>
                    ) : saved ? (
                        <span className="text-[10.5px] font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 rounded-full flex items-center gap-1">
                            ✓ Guardado
                        </span>
                    ) : null}

                    {localAuxPrecursor && (
                        <span className="text-[9.5px] font-extrabold px-2 py-0.5 rounded-md bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-700">
                            ⭐ Auxiliar
                        </span>
                    )}

                    {!localParticipo ? (
                        <span className="text-[9.5px] font-bold px-2 py-0.5 rounded-md bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 border border-rose-200">
                            No participó
                        </span>
                    ) : (
                        <span className="text-[9.5px] font-bold px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200">
                            Participó
                        </span>
                    )}
                </div>
            </div>

            {/* Fila interactiva de Horas y Cursos */}
            <div className="grid grid-cols-2 gap-2 sm:gap-3 mb-2.5">
                {/* Control de Horas */}
                <div className="p-2 sm:p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex flex-col justify-between">
                    <div className="flex items-center justify-between mb-1.5">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                            ⏱️ Horas
                        </span>
                        {isPioneerInThisMonth && (
                            <span className="text-[9px] font-bold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950 px-1.5 py-0.2 rounded">
                                Requerido
                            </span>
                        )}
                    </div>
                    
                    <div className="flex items-center justify-between gap-1">
                        <button
                            type="button"
                            onClick={() => handleHorasChange(-1)}
                            className="w-8 h-8 rounded-lg bg-white dark:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-600 font-black text-sm flex items-center justify-center active:scale-95 shadow-2xs hover:bg-slate-100 cursor-pointer"
                        >
                            -
                        </button>
                        
                        <input
                            type="number"
                            min="0"
                            max="999"
                            placeholder="0"
                            value={localHoras}
                            onChange={e => setLocalHoras(e.target.value)}
                            onBlur={() => handleLocalSave()}
                            className="w-14 sm:w-16 text-center text-base sm:text-lg font-black text-slate-900 dark:text-white bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-600 rounded-lg py-1 outline-none focus:ring-2 focus:ring-blue-500 shadow-inner"
                        />

                        <button
                            type="button"
                            onClick={() => handleHorasChange(1)}
                            className="w-8 h-8 rounded-lg bg-white dark:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-600 font-black text-sm flex items-center justify-center active:scale-95 shadow-2xs hover:bg-slate-100 cursor-pointer"
                        >
                            +
                        </button>
                    </div>

                    {/* Presets rápidos de horas */}
                    <div className="flex items-center justify-center gap-1 mt-1.5 pt-1.5 border-t border-slate-200/60 dark:border-slate-700/60">
                        {[15, 30, 50].map(hrs => (
                            <button
                                key={hrs}
                                type="button"
                                onClick={() => {
                                    setLocalHoras(String(hrs));
                                    setLocalParticipo(true);
                                    handleLocalSave({ horas: String(hrs), participo: true });
                                }}
                                className="px-1.5 py-0.5 text-[9.5px] font-bold rounded bg-slate-200/80 hover:bg-blue-600 hover:text-white text-slate-700 dark:bg-slate-700 dark:text-slate-300 transition-colors cursor-pointer"
                            >
                                {hrs}h
                            </button>
                        ))}
                    </div>
                </div>

                {/* Control de Cursos Bíblicos */}
                <div className="p-2 sm:p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex flex-col justify-between">
                    <div className="flex items-center justify-between mb-1.5">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                            📖 Cursos Bíblicos
                        </span>
                    </div>

                    <div className="flex items-center justify-between gap-1">
                        <button
                            type="button"
                            onClick={() => handleEstudiosChange(-1)}
                            className="w-8 h-8 rounded-lg bg-white dark:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-600 font-black text-sm flex items-center justify-center active:scale-95 shadow-2xs hover:bg-slate-100 cursor-pointer"
                        >
                            -
                        </button>

                        <input
                            type="number"
                            min="0"
                            max="99"
                            placeholder="0"
                            value={localEstudios}
                            onChange={e => setLocalEstudios(e.target.value)}
                            onBlur={() => handleLocalSave()}
                            className="w-14 sm:w-16 text-center text-base sm:text-lg font-black text-slate-900 dark:text-white bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-600 rounded-lg py-1 outline-none focus:ring-2 focus:ring-blue-500 shadow-inner"
                        />

                        <button
                            type="button"
                            onClick={() => handleEstudiosChange(1)}
                            className="w-8 h-8 rounded-lg bg-white dark:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-600 font-black text-sm flex items-center justify-center active:scale-95 shadow-2xs hover:bg-slate-100 cursor-pointer"
                        >
                            +
                        </button>
                    </div>

                    {/* Presets rápidos de cursos */}
                    <div className="flex items-center justify-center gap-1 mt-1.5 pt-1.5 border-t border-slate-200/60 dark:border-slate-700/60">
                        {[1, 2, 3].map(st => (
                            <button
                                key={st}
                                type="button"
                                onClick={() => {
                                    setLocalEstudios(String(st));
                                    handleLocalSave({ estudios: String(st) });
                                }}
                                className="px-2 py-0.5 text-[9.5px] font-bold rounded bg-slate-200/80 hover:bg-indigo-600 hover:text-white text-slate-700 dark:bg-slate-700 dark:text-slate-300 transition-colors cursor-pointer"
                            >
                                {st} est.
                            </button>
                        ))}
                    </div>
                </div>
            </div>

            {/* Toggles de Participación y Precursor Auxiliar */}
            <div className="flex items-center justify-between gap-2 flex-wrap pt-1">
                {/* Switch Participación */}
                <label className="flex items-center gap-2 cursor-pointer select-none text-xs font-bold text-slate-700 dark:text-slate-300">
                    <input
                        type="checkbox"
                        checked={localParticipo}
                        onChange={e => {
                            const val = e.target.checked;
                            setLocalParticipo(val);
                            handleLocalSave({ participo: val });
                        }}
                        className="w-4 h-4 rounded text-blue-600 cursor-pointer"
                    />
                    <span>Participó</span>
                </label>

                {/* Switch Precursor Auxiliar */}
                <label className={`flex items-center gap-1.5 px-2 py-1 rounded-lg border cursor-pointer select-none text-xs font-bold transition-colors ${
                    localAuxPrecursor 
                        ? 'bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-950 dark:text-amber-200 dark:border-amber-700' 
                        : 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700'
                }`}>
                    <input
                        type="checkbox"
                        checked={localAuxPrecursor}
                        onChange={e => {
                            const val = e.target.checked;
                            setLocalAuxPrecursor(val);
                            handleLocalSave({ auxPrecursor: val });
                        }}
                        className="w-3.5 h-3.5 rounded text-amber-600 cursor-pointer"
                    />
                    <span>Precursor Auxiliar</span>
                </label>

                {/* Botón Notas */}
                <button
                    type="button"
                    onClick={() => setShowNotesField(!showNotesField)}
                    className="text-[11px] font-bold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer ml-auto"
                >
                    {showNotesField ? 'Ocultar Notas' : (localNotas ? '📝 Ver Notas' : '+ Notas')}
                </button>
            </div>

            {/* Campo de Notas Expandible */}
            {showNotesField && (
                <div className="mt-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <input
                        type="text"
                        value={localNotas}
                        placeholder="Notas para este mes (opcional)..."
                        onChange={e => setLocalNotas(e.target.value)}
                        onBlur={() => handleLocalSave()}
                        onKeyDown={e => {
                            if (e.key === 'Enter') {
                                handleLocalSave();
                                e.currentTarget.blur();
                            }
                        }}
                        className="w-full text-xs px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500"
                    />
                </div>
            )}
        </div>
    );
};

interface PublisherCardsProps {
    globalMembers: GroupMember[];
    masterPublishers: Publisher[];
    updatePublisherDetails?: (publisherName: string, direccion: string, contacto_emergencia: string, telefono_personal?: string, genero?: string, fecha_nacimiento?: string, fecha_bautismo?: string, esperanza?: string, inicio_precursor_mes?: string, fecha_nombramiento?: string, nombre_completo?: string, clasificacion_vmt?: string | null) => Promise<void>;
    updateMemberRole?: (memberId: number, newRole: any) => Promise<void>;
    groups?: any[];
    onRefresh?: () => void;
    isReadOnly?: boolean;
    onCardOpenChange?: (isOpen: boolean) => void;
}

const PublisherCards: React.FC<PublisherCardsProps> = ({ masterPublishers, globalMembers, updatePublisherDetails, updateMemberRole, groups = [], onRefresh, isReadOnly = false, onCardOpenChange }) => {
    const { currentCongregation } = useCongregation();
    const [selectedPublisher, setSelectedPublisher] = useState<string>('');
    const [searchQuery, setSearchQuery] = useState<string>('');
    const [isOpenDropdown, setIsOpenDropdown] = useState<boolean>(false);
    const [selectedGroupId, setSelectedGroupId] = useState<string>('todos');
    
    useEffect(() => {
        setSearchQuery(selectedPublisher);
        onCardOpenChange?.(!!selectedPublisher);
    }, [selectedPublisher, onCardOpenChange]);

    useEffect(() => {
        if (selectedGroupId && selectedGroupId !== 'todos') {
            if (selectedPublisher) {
                const member = globalMembers.find(m => m.publicador_nombre.trim() === selectedPublisher.trim());
                if (!member || String(member.grupo_id) !== String(selectedGroupId)) {
                    setSelectedPublisher('');
                    setSearchQuery('');
                }
            }
        }
    }, [selectedGroupId, selectedPublisher, globalMembers]);

    const filteredPublishers = masterPublishers
        .filter(p => p.clasificacion_vmt !== 'estudiante_vmt')
        .filter(p => {
            if (selectedGroupId && selectedGroupId !== 'todos') {
                const memberRow = globalMembers.find(gm => gm.publicador_nombre.trim() === p.nombre.trim());
                return memberRow && String(memberRow.grupo_id) === String(selectedGroupId);
            }
            return true;
        });

    const [reports, setReports] = useState<any[]>([]);
    const [loading, setLoading] = useState(false);
    const [fetchedPublisher, setFetchedPublisher] = useState('');
    const [isEditMode, setIsEditMode] = useState(false);
    const [showBulkModal, setShowBulkModal] = useState(false);
    const [showActionsMenu, setShowActionsMenu] = useState(false);
    const [showControlInterno, setShowControlInterno] = useState(false);
    const cardRef = useRef<HTMLDivElement>(null);
    const actionsMenuRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (actionsMenuRef.current && !actionsMenuRef.current.contains(event.target as Node)) {
                setShowActionsMenu(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const handleDownloadPng = async () => {
        if (!cardRef.current) return;
        try {
            const canvas = await html2canvas(cardRef.current, { 
                scale: 2, 
                useCORS: true,
                ignoreElements: (el: HTMLElement) => {
                    return el.classList.contains('no-print') || el.getAttribute('data-html2canvas-ignore') === 'true';
                }
            });
            const dataUrl = canvas.toDataURL('image/png');
            const link = document.createElement('a');
            link.download = `Registro_${selectedPublisher}_${serviceYear}.png`;
            link.href = dataUrl;
            link.click();
        } catch (error) {
            console.error('Error generating image:', error);
            alert('Hubo un error al generar la imagen.');
        }
    };

    const handleDownloadPdf = async () => {
        if (!selectedPublisher) return;
        try {
            const reportsData = await fetchReportsForServiceYear(serviceYear, currentCongregation?.id);
            const activePub = pubDetails || { nombre: selectedPublisher };
            const pages = generateCardPagesArray([activePub], reportsData || [], globalMembers, '2', serviceYear, s21Config);
            await downloadHtmlAsPdf(pages.join(''), `Registro_${selectedPublisher}_${serviceYear}.pdf`);
        } catch (error) {
            console.error('Error generating PDF:', error);
            window.print();
        }
    };

    // Dynamic calculation of JW Service Year (runs Sep X-1 to Aug X)
    const defaultServiceYear = calculateDefaultServiceYear();
    const [serviceYear, setServiceYear] = useState<number>(defaultServiceYear);

    const availableYears = useMemo(() => {
        return getAvailableServiceYears(defaultServiceYear, reports);
    }, [defaultServiceYear, reports]);

    const [showParamDrawer, setShowParamDrawer] = useState<boolean>(false);
    const [s21Config, setS21Config] = useState<S21Config>(() => getSavedS21Config(true));
    const [viewLayout, setViewLayout] = useState<'mobile_form' | 's21'>('mobile_form');

    const [previewModalData, setPreviewModalData] = useState<{
        isOpen: boolean;
        pages: string[];
        title: string;
        fileName: string;
        layoutLabel?: string;
    } | null>(null);

    const handleRegeneratePreviewPages = async (customConfig: S21Config) => {
        if (!selectedPublisher) return [];
        const reportsData = await fetchReportsForServiceYear(serviceYear, currentCongregation?.id);
        const activePub = pubDetails || { nombre: selectedPublisher };
        return generateCardPagesArray([activePub], reportsData || [], globalMembers, '2', serviceYear, customConfig);
    };

    const handlePreviewCardPdf = async () => {
        if (!selectedPublisher) return;
        try {
            const reportsData = await fetchReportsForServiceYear(serviceYear, currentCongregation?.id);
            const activePub = pubDetails || { nombre: selectedPublisher };
            const pages = generateCardPagesArray([activePub], reportsData || [], globalMembers, '2', serviceYear, s21Config);
            setPreviewModalData({
                isOpen: true,
                pages: pages,
                title: `Registro de Publicador S-21 - ${pubDetails?.nombre || selectedPublisher}`,
                fileName: `Registro_${selectedPublisher}_${serviceYear}.pdf`,
                layoutLabel: 'Formato Oficial S-21 (2 en 1)'
            });
        } catch (e) {
            console.error("Error previewing PDF:", e);
        }
    };

    // Helpers to support DD/MM/AAAA format conversion for display
    const sanitizeAndFormatDate = (val: string | undefined): string => {
        if (!val) return '';
        const trimmed = val.trim();
        // Already in DD/MM/AAAA format
        if (/^\d{2}\/\d{2}\/\d{4}$/.test(trimmed)) return trimmed;
        
        // Check if it's YYYY-MM-DD
        const ymd = trimmed.split('-');
        if (ymd.length === 3 && ymd[0].length === 4) {
            return `${ymd[2]}/${ymd[1]}/${ymd[0]}`;
        }
        
        // Check if it's MM/DD/YYYY
        const mdy = trimmed.split('/');
        if (mdy.length === 3 && mdy[2].length === 4) {
            const d = parseInt(mdy[1], 10);
            const m = parseInt(mdy[0], 10);
            if (m <= 12 && d <= 31) {
                const dd = d.toString().padStart(2, '0');
                const mm = m.toString().padStart(2, '0');
                return `${dd}/${mm}/${mdy[2]}`;
            }
        }
        return trimmed;
    };

    const calculateAge = (bornStr: string | undefined): string => {
        if (!bornStr) return 'No especificada';
        const formatted = sanitizeAndFormatDate(bornStr);
        const match = formatted.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
        if (!match) return 'Ej. 01/01/1990';
        const day = parseInt(match[1], 10);
        const month = parseInt(match[2], 10);
        const year = parseInt(match[3], 10);
        
        const today = new Date();
        let age = today.getFullYear() - year;
        const m = today.getMonth() + 1 - month;
        if (m < 0 || (m === 0 && today.getDate() < day)) {
            age--;
        }
        return age >= 0 ? `${age} años` : 'Fecha de nacimiento futura';
    };

    const convertToYmd = (dateStr: string | undefined): string => {
        if (!dateStr) return '';
        const cleanStr = dateStr.trim();
        // Already YYYY-MM-DD?
        const ymd = cleanStr.split('-');
        if (ymd.length === 3 && ymd[0].length === 4) {
            return cleanStr;
        }
        // Is it DD/MM/AAAA or DD/MM/YYYY?
        const dma = cleanStr.split('/');
        if (dma.length === 3) {
            const d = dma[0].padStart(2, '0');
            const m = dma[1].padStart(2, '0');
            const y = dma[2];
            if (y.length === 4) {
                return `${y}-${m}-${d}`;
            }
        }
        return '';
    };

    const convertToYm = (dateStr: string | undefined): string => {
        if (!dateStr) return '';
        const cleanStr = dateStr.trim().toLowerCase();
        if (!cleanStr) return '';

        // Check if YYYY-MM
        if (/^\d{4}-\d{2}$/.test(cleanStr)) {
            return cleanStr;
        }

        // Check if YYYY-MM-DD
        if (/^\d{4}-\d{2}-\d{2}$/.test(cleanStr)) {
            return cleanStr.substring(0, 7);
        }

        // Check if DD/MM/YYYY
        const dma = cleanStr.split('/');
        if (dma.length === 3) {
            const y = dma[2];
            const m = dma[1].padStart(2, '0');
            if (y.length === 4) {
                return `${y}-${m}`;
            }
        } else if (dma.length === 2) {
            // Is it MM/YYYY or MM/YY?
            const m = dma[0].padStart(2, '0');
            const y = dma[1];
            if (y.length === 4) {
                return `${y}-${m}`;
            }
        }

        // Try Spanish month + year, e.g. "septiembre 2024" or "septiembre de 2024"
        const monthsMap: Record<string, string> = {
            enero: '01', febrero: '02', marzo: '03', abril: '04', mayo: '05', junio: '06',
            julio: '07', agosto: '08', septiembre: '09', octubre: '10', noviembre: '11', diciembre: '12',
            ene: '01', feb: '02', mar: '03', abr: '04', may: '05', jun: '06',
            jul: '07', ago: '08', sep: '09', oct: '10', nov: '11', dic: '12'
        };

        // Extract numbers and words
        const words = cleanStr.match(/[a-zñáéíóú]+/g) || [];
        const numbers = cleanStr.match(/\d+/g) || [];

        let monthNum = '';
        for (const w of words) {
            // Normalize accents
            const normWord = w.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
            if (monthsMap[normWord]) {
                monthNum = monthsMap[normWord];
                break;
            }
        }

        let yearNum = '';
        for (const n of numbers) {
            if (n.length === 4) {
                yearNum = n;
            }
        }

        if (monthNum && yearNum) {
            return `${yearNum}-${monthNum}`;
        }

        return '';
    };

    const formatYmToSpanish = (ymStr: string | undefined): string => {
        if (!ymStr) return 'No especificado';
        const trimmed = ymStr.trim();
        if (!trimmed) return 'No especificado';

        // Check if format is YYYY-MM
        const match = trimmed.match(/^(\d{4})-(\d{2})$/);
        if (match) {
            const year = match[1];
            const monthCode = match[2];
            const monthsList = [
                'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
                'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
            ];
            const monthIndex = parseInt(monthCode, 10) - 1;
            if (monthIndex >= 0 && monthIndex < 12) {
                return `${monthsList[monthIndex]} ${year}`;
            }
        }
        
        return trimmed;
    };

    const calculateMonthsSince = (dateStr: string | undefined): string => {
        if (!dateStr) return '';
        const cleanStr = dateStr.trim();
        if (!cleanStr) return '';
        
        let year = 0;
        let month = 0;
        let day = 1;

        // Try YYYY-MM
        const ym = cleanStr.split('-');
        if (ym.length === 2 && ym[0].length === 4) {
            year = parseInt(ym[0], 10);
            month = parseInt(ym[1], 10);
        } else if (ym.length === 3 && ym[0].length === 4) { // YYYY-MM-DD
            year = parseInt(ym[0], 10);
            month = parseInt(ym[1], 10);
            day = parseInt(ym[2], 10);
        } else {
            // Try DD/MM/AAAA or DD/MM/YYYY
            const dma = cleanStr.split('/');
            if (dma.length === 3) {
                if (dma[2].length === 4) {
                    const val1 = parseInt(dma[0], 10);
                    const val2 = parseInt(dma[1], 10);
                    const val3 = parseInt(dma[2], 10);
                    day = val1;
                    month = val2;
                    year = val3;
                }
            } else if (dma.length === 2) {
                // MM/YYYY
                const val1 = parseInt(dma[0], 10);
                const val2 = parseInt(dma[1], 10);
                month = val1;
                year = val2;
            } else {
                // Try converting Spanish text month-year input
                const convertYmResult = convertToYm(cleanStr);
                if (convertYmResult) {
                    const parts = convertYmResult.split('-');
                    year = parseInt(parts[0], 10);
                    month = parseInt(parts[1], 10);
                }
            }
        }

        if (isNaN(year) || isNaN(month) || year <= 0 || month <= 0 || month > 12) {
            return '';
        }

        const startDate = new Date(year, month - 1, day);
        if (isNaN(startDate.getTime())) return '';
        
        const today = new Date();
        if (startDate > today) return 'Fecha futura';

        const yearsDiff = today.getFullYear() - startDate.getFullYear();
        const monthsDiff = today.getMonth() - startDate.getMonth();
        const totalMonths = (yearsDiff * 12) + monthsDiff;

        if (totalMonths <= 0) {
            return 'Menos de 1 mes';
        } else if (totalMonths < 12) {
            return `${totalMonths} ${totalMonths === 1 ? 'mes' : 'meses'}`;
        } else {
            const years = Math.floor(totalMonths / 12);
            const remainingMonths = totalMonths % 12;
            let result = `${years} ${years === 1 ? 'año' : 'años'}`;
            if (remainingMonths > 0) {
                result += ` y ${remainingMonths} ${remainingMonths === 1 ? 'mes' : 'meses'}`;
            }
            result += ` (total: ${totalMonths} ${totalMonths === 1 ? 'mes' : 'meses'})`;
            return result;
        }
    };

    useEffect(() => {
        if (!selectedPublisher) {
            setReports([]);
            setFetchedPublisher('');
            return;
        }

        const fetchReports = async () => {
            setLoading(true);
            try {
                // Fetch reports. Trim name comparison is performed post-fetch to guarantee match.
                const { data, error } = await supabase
                    .from('informes_ministerio')
                    .select('*')
                    .eq('publicador_nombre', selectedPublisher.trim())
                    .order('mes', { ascending: true });
                
                if (error) throw error;
                const fetchedList = data || [];
                setReports(fetchedList);

                // If current selected serviceYear has no data for this publisher,
                // automatically select the latest service year that actually has reports!
                if (fetchedList.length > 0) {
                    const yearsWithData = new Set<number>();
                    fetchedList.forEach((r: any) => {
                        if (r.mes) {
                            yearsWithData.add(getServiceYearFromYm(r.mes));
                        }
                    });

                    if (!yearsWithData.has(serviceYear) && yearsWithData.size > 0) {
                        const latestYear = Math.max(...Array.from(yearsWithData));
                        setServiceYear(latestYear);
                    }
                }
            } catch (err) {
                console.error("Error fetching reports:", err);
            } finally {
                setFetchedPublisher(selectedPublisher);
                setLoading(false);
            }
        };

        fetchReports();
    }, [selectedPublisher]);

    const months = [
        { key: '09', name: 'Septiembre' },
        { key: '10', name: 'Octubre' },
        { key: '11', name: 'Noviembre' },
        { key: '12', name: 'Diciembre' },
        { key: '01', name: 'Enero' },
        { key: '02', name: 'Febrero' },
        { key: '03', name: 'Marzo' },
        { key: '04', name: 'Abril' },
        { key: '05', name: 'Mayo' },
        { key: '06', name: 'Junio' },
        { key: '07', name: 'Julio' },
        { key: '08', name: 'Agosto' },
    ];

    const pubDetails = masterPublishers.find(p => p.nombre.trim() === selectedPublisher.trim());
    const globalMemberDetails = globalMembers.find(p => p.publicador_nombre.trim() === selectedPublisher.trim());
    const pubStatusRow = globalMemberDetails?.rol || 'Publicador';

    const handleRoleToggle = (roleToToggle: 'Anciano' | 'Siervo ministerial' | 'Precursor Regular' | 'Precursor Especial' | 'Misionero' | 'Eximido de meta') => {
        if (!globalMemberDetails || !updateMemberRole) return;
        
        const currentRol = globalMemberDetails.rol || 'Publicador';
        
        // Let's parse the parts
        let parts = currentRol.split(/[,y]/).map(p => p.trim()).filter(p => p && p !== 'Publicador' && p !== 'Ninguno');
        
        // Map to exact cases
        parts = parts.map(p => {
            const low = p.toLowerCase();
            if (low === 'anciano') return 'Anciano';
            if (low === 'siervo ministerial') return 'Siervo ministerial';
            if (low === 'precursor regular') return 'Precursor Regular';
            if (low === 'precursor especial') return 'Precursor Especial';
            if (low === 'misionero') return 'Misionero';
            return p;
        });

        const hasRole = parts.includes(roleToToggle);
        
        if (hasRole) {
            // Remove it
            parts = parts.filter(p => p !== roleToToggle);
        } else {
            // Mutual exclusivity checking
            if (roleToToggle === 'Anciano') {
                parts = parts.filter(p => p !== 'Siervo ministerial');
                parts.push('Anciano');
            } else if (roleToToggle === 'Siervo ministerial') {
                parts = parts.filter(p => p !== 'Anciano');
                parts.push('Siervo ministerial');
            } else if (roleToToggle === 'Precursor Regular') {
                parts = parts.filter(p => p !== 'Precursor Especial');
                parts.push('Precursor Regular');
            } else if (roleToToggle === 'Precursor Especial') {
                parts = parts.filter(p => p !== 'Precursor Regular');
                parts.push('Precursor Especial');
            } else {
                parts.push(roleToToggle);
            }
        }
        
        let finalRol = parts.join(', ');
        if (!finalRol) {
            finalRol = 'Publicador';
        }
        
        if (!hasRole && (roleToToggle === 'Precursor Regular' || roleToToggle === 'Precursor Especial')) {
            if (!pubDetails?.inicio_precursor_mes) {
                const today = new Date();
                const ym = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
                handleDetailChange('inicio_precursor_mes', ym);
            }
        }
        
        updateMemberRole(globalMemberDetails.id, finalRol);
    };

    const isPrecursorStatus = (r?: string) => {
        if (!r) return false;
        const low = r.toLowerCase();
        return low.includes('precursor') || low.includes('misionero');
    };

    const handlePasarAPublicador = async () => {
        if (!globalMemberDetails || !updateMemberRole) return;
        if (!confirm(`¿Desea cambiar el nombramiento de ${selectedPublisher} a Publicador regular (eliminar condición de precursor)?`)) return;

        const currentRol = globalMemberDetails.rol || 'Publicador';
        const parts = currentRol.split(/[,y]/).map(p => p.trim()).filter(p => {
            if (!p) return false;
            const low = p.toLowerCase();
            return !low.includes('precursor') && !low.includes('misionero');
        });
        const finalRol = parts.length > 0 ? parts.join(', ') : 'Publicador';

        updateMemberRole(globalMemberDetails.id, finalRol);
        if (pubDetails?.id) {
            await supabase
                .from('publicadores')
                .update({ precursor_activo: false })
                .eq('id', pubDetails.id);
        }
        if (onRefresh) onRefresh();
    };

    // Local inputs value states to prevent update latency and keyword loss
    const [localBirth, setLocalBirth] = useState('');
    const [localBaptism, setLocalBaptism] = useState('');

    useEffect(() => {
        if (pubDetails) {
            setLocalBirth(sanitizeAndFormatDate(pubDetails.fecha_nacimiento));
            setLocalBaptism(sanitizeAndFormatDate(pubDetails.fecha_bautismo));
        } else {
            setLocalBirth('');
            setLocalBaptism('');
        }
    }, [selectedPublisher, pubDetails]);

    const handleDetailChange = (field: string, value: string | null) => {
        if (!pubDetails || !updatePublisherDetails) return;
        updatePublisherDetails(
            pubDetails.nombre,
            field === 'direccion' ? (value || '') : pubDetails.direccion || '',
            field === 'contacto_emergencia' ? (value || '') : pubDetails.contacto_emergencia || '',
            field === 'telefono_personal' ? (value || undefined) : pubDetails.telefono_personal || '',
            field === 'genero' ? (value || undefined) : pubDetails.genero || '',
            field === 'fecha_nacimiento' ? (value || undefined) : pubDetails.fecha_nacimiento || '',
            field === 'fecha_bautismo' ? (value || undefined) : pubDetails.fecha_bautismo || '',
            field === 'esperanza' ? (value || undefined) : pubDetails.esperanza || '',
            field === 'inicio_precursor_mes' ? (value || undefined) : pubDetails.inicio_precursor_mes || '',
            field === 'fecha_nombramiento' ? (value || undefined) : pubDetails.fecha_nombramiento || '',
            field === 'nombre_completo' ? (value || undefined) : pubDetails.nombre_completo || '',
            field === 'clasificacion_vmt' ? value : (pubDetails.clasificacion_vmt ?? null)
        );
    };

    const handleSaveLocalField = (field: 'fecha_nacimiento' | 'fecha_bautismo', value: string) => {
        // Simple client-side formatting assistance as they type or blur
        handleDetailChange(field, value);
    };

    if (!selectedPublisher) {
        return (
            <GlobalPublishersList 
                groups={groups} 
                globalMembers={globalMembers} 
                masterPublishers={masterPublishers} 
                onRefresh={onRefresh || (() => {})} 
                onSelectPublisher={setSelectedPublisher} 
                isReadOnly={isReadOnly}
            />
        );
    }

    return (
        <div className="bg-slate-50 md:bg-[#f8fafc] dark:bg-slate-950 rounded-none md:rounded-2xl p-2 sm:p-4 md:p-6 border-0 md:border border-slate-200 dark:border-slate-800 max-w-[1050px] mx-auto shadow-none md:shadow-sm w-full relative">
            <style>{`
                @media screen {
                    .publisher-card-container {
                        --s21-border: #94a3b8;
                        --s21-text: #0f172a;
                        --s21-bg: #ffffff;
                    }
                    .dark .publisher-card-container,
                    .theme-dark .publisher-card-container {
                        --s21-border: #475569;
                        --s21-text: #f8fafc;
                        --s21-bg: #0f172a;
                    }

                    /* High contrast styling for editable inputs */
                    .publisher-table-num-input {
                        background-color: #ffffff !important;
                        color: #0f172a !important;
                        -webkit-text-fill-color: #0f172a !important;
                        border: 1px solid #cbd5e1 !important;
                        font-weight: 700 !important;
                    }
                    .dark .publisher-table-num-input,
                    .theme-dark .publisher-table-num-input {
                        background-color: #1e293b !important;
                        color: #ffffff !important;
                        -webkit-text-fill-color: #ffffff !important;
                        border: 1px solid #64748b !important;
                        font-weight: 700 !important;
                    }
                    .publisher-table-text-input {
                        background-color: #ffffff !important;
                        color: #0f172a !important;
                        -webkit-text-fill-color: #0f172a !important;
                        border: 1px solid #cbd5e1 !important;
                    }
                    .dark .publisher-table-text-input,
                    .theme-dark .publisher-table-text-input {
                        background-color: #1e293b !important;
                        color: #ffffff !important;
                        -webkit-text-fill-color: #ffffff !important;
                        border: 1px solid #64748b !important;
                    }

                    /* Remove number spin buttons */
                    .publisher-table input[type="number"]::-webkit-inner-spin-button,
                    .publisher-table input[type="number"]::-webkit-outer-spin-button {
                        -webkit-appearance: none !important;
                        margin: 0 !important;
                    }
                    .publisher-table input[type="number"] {
                        -moz-appearance: textfield !important;
                    }

                    /* Mobile container spacing */
                    @media screen and (max-width: 768px) {
                        .publisher-card-container {
                            min-width: 100% !important;
                            padding: 12px 8px !important;
                        }
                    }
                }
                @media print {
                    @page {
                        size: portrait;
                        margin: 10mm 12mm 10mm 12mm;
                    }
                    /* Base body reset on print */
                    body {
                        background-color: #fff !important;
                        color: #000 !important;
                        -webkit-print-color-adjust: exact !important;
                        print-color-adjust: exact !important;
                    }
                    /* Hide everything inside body on print */
                    body * {
                        visibility: hidden !important;
                    }
                    /* Show ONLY the card and its children */
                    #publisher-card-print, #publisher-card-print * {
                        visibility: visible !important;
                    }
                    /* Position the card at the absolute top-left of the page so it prints beautifully without white spaces or blank pages */
                    #publisher-card-print {
                        position: absolute !important;
                        left: 0 !important;
                        top: 0 !important;
                        width: 100% !important;
                        max-width: 100% !important;
                        min-width: 100% !important;
                        border: 2px solid #000 !important;
                        padding: 15px !important;
                        margin: 0 !important;
                        box-shadow: none !important;
                        background: #fff !important;
                        color: #000 !important;
                        display: block !important;
                    }
                    /* Table styling optimized for contrast on paper */
                    .publisher-table {
                        width: 100% !important;
                        table-layout: fixed !important;
                        border-collapse: collapse !important;
                        border: 1.5px solid #000 !important;
                    }
                    .publisher-table th, .publisher-table td {
                        border: 1.5px solid #000 !important;
                        padding: 5px 4px !important;
                        font-size: 8.5pt !important;
                        color: #000 !important;
                        background-color: #fff !important;
                        word-break: break-all !important;
                    }
                    /* Text inputs rendering perfectly as underlined fields */
                    #publisher-card-print input {
                        border: none !important;
                        border-bottom: 1px dashed #000 !important;
                        background: transparent !important;
                        outline: none !important;
                        color: #000 !important;
                        font-family: inherit !important;
                        font-size: 11pt !important;
                        box-shadow: none !important;
                        padding-bottom: 2px !important;
                    }
                    #publisher-card-print input::placeholder {
                        color: transparent !important;
                    }
                }
            `}</style>
            
            {/* Control Dashboard Header Panel - Ultra Compact Single Row */}
            <div className="sticky top-[52px] sm:top-[58px] z-20 mb-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-2 sm:p-2.5 shadow-sm no-print">
                <div className="flex items-center justify-between gap-2 flex-wrap w-full">
                    {selectedPublisher && pubDetails ? (
                        <div className="flex items-center gap-1.5 flex-wrap w-full">
                            {/* Volver */}
                            <button
                                onClick={() => {
                                    setSelectedPublisher('');
                                    setSearchQuery('');
                                }}
                                className="flex items-center justify-center gap-1 px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 rounded-lg font-bold text-xs transition-colors whitespace-nowrap active:scale-95 cursor-pointer shrink-0"
                            >
                                <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
                                <span>Volver</span>
                            </button>

                            {/* Selector de Vista: Formulario Móvil vs Ficha S-21 */}
                            <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg border border-slate-300 dark:border-slate-700 shrink-0">
                                <button
                                    type="button"
                                    onClick={() => setViewLayout('mobile_form')}
                                    className={`px-2.5 py-1 text-xs font-bold rounded-md transition-all flex items-center gap-1.5 cursor-pointer ${
                                        viewLayout === 'mobile_form'
                                            ? 'bg-blue-600 text-white shadow-xs'
                                            : 'text-slate-700 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400'
                                    }`}
                                    title="Vista móvil ágil para ingresar horas y ver mes a mes"
                                >
                                    <Clock className="w-3.5 h-3.5" />
                                    <span>Formulario / Horas</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setViewLayout('s21')}
                                    className={`px-2.5 py-1 text-xs font-bold rounded-md transition-all flex items-center gap-1.5 cursor-pointer ${
                                        viewLayout === 's21'
                                            ? 'bg-blue-600 text-white shadow-xs'
                                            : 'text-slate-700 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400'
                                    }`}
                                    title="Vista de formato oficial S-21 para impresión y archivo"
                                >
                                    <FileText className="w-3.5 h-3.5" />
                                    <span>Ficha S-21</span>
                                </button>
                            </div>

                            {/* Botón Rápido: Pasar a Publicador si es Precursor */}
                            {!isReadOnly && isPrecursorStatus(pubStatusRow) && (
                                <button
                                    type="button"
                                    onClick={handlePasarAPublicador}
                                    className="flex items-center justify-center gap-1 px-2.5 py-1.5 bg-amber-500 hover:bg-amber-600 active:bg-amber-700 text-slate-950 font-bold text-xs rounded-lg border border-amber-600 shadow-xs cursor-pointer active:scale-95 transition-all shrink-0"
                                    title="Quitar nombramiento de precursor y dejar como publicador regular"
                                >
                                    <RefreshCw className="w-3.5 h-3.5 text-slate-950 shrink-0" />
                                    <span>Pasar a Publicador</span>
                                </button>
                            )}

                            {/* Modo Edición / Ver Ficha */}
                            {!isReadOnly && viewLayout === 's21' && (
                                <button
                                    onClick={() => {
                                        if (isEditMode) {
                                            setIsEditMode(false);
                                        } else {
                                            const code = prompt('Ingrese la contraseña para edición (9803):');
                                            if (code === '9803') {
                                                setIsEditMode(true);
                                            } else if (code !== null) {
                                                alert('Contraseña incorrecta');
                                            }
                                        }
                                    }}
                                    className={`flex items-center justify-center gap-1 px-2.5 py-1.5 text-white rounded-lg font-bold text-xs transition-all whitespace-nowrap active:scale-95 cursor-pointer border shrink-0 ${isEditMode ? 'bg-emerald-600 hover:bg-emerald-700 border-emerald-700 shadow-xs' : 'bg-slate-700 hover:bg-slate-800 text-white border-slate-700 shadow-xs'}`}
                                >
                                    {isEditMode ? (
                                        <>
                                            <Check className="w-3.5 h-3.5 shrink-0" />
                                            <span>Ver Ficha</span>
                                        </>
                                    ) : (
                                        <>
                                            <Edit3 className="w-3.5 h-3.5 shrink-0" />
                                            <span>Edición S-21</span>
                                        </>
                                    )}
                                </button>
                            )}

                            {/* Menú de Acciones y Descargas en Lista Desplegable */}
                            <div className="relative inline-block shrink-0" ref={actionsMenuRef}>
                                <button
                                    onClick={() => setShowActionsMenu(!showActionsMenu)}
                                    className="flex items-center justify-center gap-1 px-2.5 py-1.5 bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white rounded-lg font-bold text-xs transition-all whitespace-nowrap cursor-pointer border border-blue-700 shadow-xs active:scale-95 shrink-0"
                                    title="Exportar, imprimir y opciones de ficha"
                                >
                                    <Printer className="w-3.5 h-3.5 shrink-0" />
                                    <span>Acciones</span>
                                    <ChevronDown className={`w-3 h-3 shrink-0 transition-transform duration-200 ${showActionsMenu ? 'rotate-180' : ''}`} />
                                </button>

                                {showActionsMenu && (
                                    <div className="absolute right-0 mt-1.5 w-64 bg-white dark:bg-slate-900 rounded-xl shadow-xl border border-slate-200 dark:border-slate-800 py-1.5 z-50 animate-in fade-in slide-in-from-top-2 duration-150">
                                        <div className="px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                                            Visualización e Impresión
                                        </div>

                                        <button
                                            onClick={() => { setShowActionsMenu(false); handlePreviewCardPdf(); }}
                                            className="w-full flex items-center gap-2.5 px-3 py-2 text-slate-700 dark:text-slate-200 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 hover:text-indigo-600 dark:hover:text-indigo-400 text-xs font-semibold transition-colors text-left cursor-pointer"
                                        >
                                            <Eye className="w-4 h-4 text-indigo-500 shrink-0" />
                                            <span>Previsualizar PDF</span>
                                        </button>

                                        <button
                                            onClick={() => { setShowActionsMenu(false); handleDownloadPdf(); }}
                                            className="w-full flex items-center gap-2.5 px-3 py-2 text-slate-700 dark:text-slate-200 hover:bg-rose-50 dark:hover:bg-rose-950/50 hover:text-rose-600 dark:hover:text-rose-400 text-xs font-semibold transition-colors text-left cursor-pointer"
                                        >
                                            <FileDown className="w-4 h-4 text-rose-500 shrink-0" />
                                            <span>Descargar PDF</span>
                                        </button>

                                        <button
                                            onClick={() => { setShowActionsMenu(false); handleDownloadPng(); }}
                                            className="w-full flex items-center gap-2.5 px-3 py-2 text-slate-700 dark:text-slate-200 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 hover:text-emerald-600 dark:hover:text-emerald-400 text-xs font-semibold transition-colors text-left cursor-pointer"
                                        >
                                            <FileDown className="w-4 h-4 text-emerald-500 shrink-0" />
                                            <span>Descargar PNG</span>
                                        </button>

                                        <button
                                            onClick={() => { setShowActionsMenu(false); window.print(); }}
                                            className="w-full flex items-center gap-2.5 px-3 py-2 text-slate-700 dark:text-slate-200 hover:bg-blue-50 dark:hover:bg-blue-950/50 hover:text-blue-600 dark:hover:text-blue-400 text-xs font-semibold transition-colors text-left cursor-pointer"
                                        >
                                            <Printer className="w-4 h-4 text-blue-500 shrink-0" />
                                            <span>Imprimir Ficha Directa</span>
                                        </button>

                                        <div className="my-1 border-t border-slate-100 dark:border-slate-800" />

                                        <div className="px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                                            Herramientas y Ajustes
                                        </div>

                                        <button
                                            onClick={() => { setShowActionsMenu(false); setShowBulkModal(true); }}
                                            className="w-full flex items-center gap-2.5 px-3 py-2 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold transition-colors text-left cursor-pointer"
                                        >
                                            <Users className="w-4 h-4 text-slate-600 dark:text-slate-400 shrink-0" />
                                            <span>Impresión Masiva (2 en 1)</span>
                                        </button>

                                        <button
                                            onClick={() => { setShowActionsMenu(false); setShowParamDrawer(true); }}
                                            className="w-full flex items-center gap-2.5 px-3 py-2 text-slate-700 dark:text-slate-200 hover:bg-amber-50 dark:hover:bg-amber-950/50 hover:text-amber-600 dark:hover:text-amber-400 text-xs font-semibold transition-colors text-left cursor-pointer"
                                        >
                                            <SlidersHorizontal className="w-4 h-4 text-amber-500 shrink-0" />
                                            <span>Parámetros de Diseño</span>
                                        </button>
                                    </div>
                                )}
                            </div>

                            {/* Año de Servicio Selector Compacto */}
                            <div className="flex items-center gap-1 shrink-0 ml-auto">
                                <span className="text-[11px] font-extrabold text-slate-500 dark:text-slate-400 uppercase tracking-tight">Año:</span>
                                <select 
                                    value={serviceYear} 
                                    onChange={e => setServiceYear(parseInt(e.target.value, 10))}
                                    className="px-2 py-1 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-700 rounded-lg font-bold text-xs outline-none cursor-pointer shrink-0"
                                    title="Año de servicio"
                                >
                                    {availableYears.map(y => (
                                        <option key={y} value={y}>
                                            {y}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        </div>
                    ) : (
                        <div className="flex items-center justify-between w-full">
                            <span className="text-xs font-bold text-slate-600 dark:text-slate-300">Seleccionar año:</span>
                            <select 
                                value={serviceYear} 
                                onChange={e => setServiceYear(parseInt(e.target.value, 10))}
                                className="px-2.5 py-1 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-700 rounded-lg font-bold text-xs outline-none cursor-pointer shrink-0"
                            >
                                {availableYears.map(y => (
                                    <option key={y} value={y}>Año {y}</option>
                                ))}
                            </select>
                        </div>
                    )}
                </div>
            </div>

            {loading && (
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '60px 0', gap: '12px' }}>
                    <div style={{ width: '36px', height: '36px', borderRadius: '50%', border: '3px solid #cbd5e1', borderTopColor: '#2563eb', animation: 'spin 1s linear infinite' }} />
                    <style>{`@keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }`}</style>
                    <span style={{ fontSize: '0.9rem', fontWeight: '500', color: '#64748b' }}>Cargando datos...</span>
                </div>
            )}

            {!loading && !selectedPublisher && (
                <div style={{ backgroundColor: 'white', border: '2px dashed #cbd5e1', borderRadius: '12px', padding: '64px 24px', textAlign: 'center', color: '#64748b' }}>
                    <svg style={{ width: '48px', height: '48px', margin: '0 auto 12px auto', color: '#94a3b8' }} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5"><path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
                    <h3 style={{ fontSize: '1.05rem', fontWeight: '600', color: '#334155', margin: '0 0 4px 0' }}>Publicador no seleccionado</h3>
                    <p style={{ margin: 0, fontSize: '0.875rem' }}>Seleccione un publicador de la lista superior para ingresar horas o ver su registro.</p>
                </div>
            )}

            {!loading && selectedPublisher && fetchedPublisher === selectedPublisher && pubDetails && (
                <div className="w-full space-y-4">
                    {/* Header Banner del Publicador con Información y Gestión Rápida de Nombramientos */}
                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3 sm:p-4 shadow-sm">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div className="flex items-center gap-3">
                                <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 text-white flex items-center justify-center font-extrabold text-lg shadow-sm shrink-0">
                                    {selectedPublisher.split(' ').map(n => n[0]).slice(0, 2).join('').toUpperCase()}
                                </div>
                                <div>
                                    <div className="flex items-center gap-2 flex-wrap">
                                        <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white leading-tight">
                                            {pubDetails.nombre_completo || selectedPublisher}
                                        </h2>
                                        {/* Status badges */}
                                        <span className={`px-2 py-0.5 rounded-md text-[11px] font-extrabold uppercase tracking-wide ${
                                            isPrecursorStatus(pubStatusRow)
                                                ? 'bg-amber-100 text-amber-900 dark:bg-amber-950/70 dark:text-amber-300 border border-amber-300 dark:border-amber-800'
                                                : pubStatusRow.includes('Anciano')
                                                ? 'bg-purple-100 text-purple-900 dark:bg-purple-950/70 dark:text-purple-300 border border-purple-300 dark:border-purple-800'
                                                : pubStatusRow.includes('Siervo')
                                                ? 'bg-blue-100 text-blue-900 dark:bg-blue-950/70 dark:text-blue-300 border border-blue-300 dark:border-blue-800'
                                                : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                                        }`}>
                                            {pubStatusRow}
                                        </span>
                                    </div>
                                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-2 flex-wrap">
                                        <span>
                                            Grupo: <strong>{groups.find(g => String(g.id) === String(globalMemberDetails?.grupo_id))?.nombre || 'Sin Grupo'}</strong>
                                        </span>
                                        {pubDetails.genero && (
                                            <span>• Género: {pubDetails.genero}</span>
                                        )}
                                        {pubDetails.esperanza && (
                                            <span>• Esperanza: {pubDetails.esperanza}</span>
                                        )}
                                    </p>
                                </div>
                            </div>

                            {/* Role management actions bar */}
                            {!isReadOnly && (
                                <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100 dark:border-slate-800">
                                    {isPrecursorStatus(pubStatusRow) ? (
                                        <button
                                            type="button"
                                            onClick={handlePasarAPublicador}
                                            className="w-full sm:w-auto flex items-center justify-center gap-1.5 px-3 py-2 bg-amber-500 hover:bg-amber-600 active:bg-amber-700 text-slate-950 font-bold text-xs rounded-xl shadow-xs border border-amber-600 active:scale-95 transition-all cursor-pointer"
                                        >
                                            <RefreshCw className="w-4 h-4 text-slate-950 shrink-0" />
                                            <span>🔄 Pasar a Publicador</span>
                                        </button>
                                    ) : (
                                        <div className="flex items-center gap-1.5 w-full sm:w-auto">
                                            <button
                                                type="button"
                                                onClick={() => handleRoleToggle('Precursor Regular')}
                                                className="flex-1 sm:flex-initial flex items-center justify-center gap-1 px-2.5 py-1.5 bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/40 dark:hover:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-800 rounded-lg text-xs font-bold transition-all cursor-pointer"
                                            >
                                                <span>⭐ + Precursor Reg.</span>
                                            </button>
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    </div>

                    {/* VISTA 1: FORMULARIO MÓVIL / ENTRADA RÁPIDA DE HORAS MES A MES */}
                    {viewLayout === 'mobile_form' && (
                        <div className="space-y-4">
                            {/* Service Year Totals Dashboard */}
                            {(() => {
                                const isRegularPioneer = pubStatusRow?.includes('Precursor Regular');
                                const isSpecialPioneer = pubStatusRow?.includes('Precursor Especial');
                                const isMissionary = pubStatusRow?.includes('Misionero');
                                const isPioneerRole = isRegularPioneer || isSpecialPioneer || isMissionary;
                                const startPioneerYm = pubDetails?.inicio_precursor_mes ? convertToYm(pubDetails.inicio_precursor_mes) : '';

                                let totalH = 0;
                                let totalStudies = 0;
                                let auxCount = 0;
                                let partCount = 0;

                                months.forEach(m => {
                                    const targetMonthString = m.key === '09' || m.key === '10' || m.key === '11' || m.key === '12' 
                                        ? `${serviceYear - 1}-${m.key}` 
                                        : `${serviceYear}-${m.key}`;
                                    const r = reports.find(report => {
                                        if (!report.mes) return false;
                                        const matchesMonth = report.mes.trim() === targetMonthString;
                                        const matchesName = report.publicador_nombre 
                                            ? report.publicador_nombre.trim().toLowerCase() === selectedPublisher.trim().toLowerCase()
                                            : false;
                                        return matchesMonth && matchesName;
                                    });

                                    if (r) {
                                        let participo = true;
                                        if (r.participo !== undefined) participo = r.participo;
                                        else if (r.notas) {
                                            const matchPart = r.notas.match(/\{\{participo:(true|false)\}\}/);
                                            if (matchPart) participo = matchPart[1] === 'true';
                                        }
                                        if (participo) partCount++;

                                        const isAux = isReportAuxiliar(r);
                                        if (isAux) auxCount++;

                                        const isPioneerMonth = isPioneerRole && (!startPioneerYm || targetMonthString >= startPioneerYm);
                                        if (isPioneerMonth || isAux) {
                                            let he = Number(r.horas_especiales) || 0;
                                            if (r.notas) {
                                                const matchHe = r.notas.match(/\{\{horas_especiales:(\d+)\}\}/);
                                                if (matchHe) he = he || parseInt(matchHe[1], 10);
                                                const matchHe2 = r.notas.match(/\{\{he:(\d+)\}\}/);
                                                if (matchHe2) he = he || parseInt(matchHe2[1], 10);
                                            }
                                            totalH += (Number(r.horas) || 0) + he;
                                        }

                                        const s = Number(r.estudios) || 0;
                                        if (s > 0) totalStudies += s;
                                    }
                                });

                                return (
                                    <div className="bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-700 rounded-2xl p-4 text-white shadow-md">
                                        <div className="flex items-center justify-between mb-3 border-b border-white/20 pb-2">
                                            <div className="flex items-center gap-2">
                                                <Calendar className="w-5 h-5 text-blue-200" />
                                                <span className="text-xs sm:text-sm font-extrabold uppercase tracking-wide">
                                                    Resumen Año de Servicio {serviceYear}
                                                </span>
                                            </div>
                                            <span className="text-xs bg-white/20 px-2.5 py-0.5 rounded-full font-bold">
                                                Sep {serviceYear - 1} – Ago {serviceYear}
                                            </span>
                                        </div>
                                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                                            <div className="bg-white/10 backdrop-blur-xs rounded-xl p-2.5 text-center border border-white/10">
                                                <span className="text-[10px] uppercase font-bold text-blue-100 block">Horas Totales</span>
                                                <span className="text-2xl font-black">{totalH}</span>
                                            </div>
                                            <div className="bg-white/10 backdrop-blur-xs rounded-xl p-2.5 text-center border border-white/10">
                                                <span className="text-[10px] uppercase font-bold text-blue-100 block">Cursos Bíblicos</span>
                                                <span className="text-2xl font-black">{totalStudies}</span>
                                            </div>
                                            <div className="bg-white/10 backdrop-blur-xs rounded-xl p-2.5 text-center border border-white/10">
                                                <span className="text-[10px] uppercase font-bold text-blue-100 block">Meses Prec. Aux</span>
                                                <span className="text-2xl font-black">{auxCount}</span>
                                            </div>
                                            <div className="bg-white/10 backdrop-blur-xs rounded-xl p-2.5 text-center border border-white/10">
                                                <span className="text-[10px] uppercase font-bold text-blue-100 block">Participación</span>
                                                <span className="text-2xl font-black">{partCount}/12</span>
                                            </div>
                                        </div>
                                    </div>
                                );
                            })()}

                            {/* 12 Monthly Cards Grid */}
                            <div>
                                <div className="flex items-center justify-between mb-2">
                                    <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                                        <span>📅 Meses del Año de Servicio ({serviceYear})</span>
                                    </h3>
                                    <span className="text-xs text-slate-500 dark:text-slate-400">
                                        Toca para modificar horas o notas
                                    </span>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                                    {months.map(m => {
                                        const targetMonthString = m.key === '09' || m.key === '10' || m.key === '11' || m.key === '12' 
                                            ? `${serviceYear - 1}-${m.key}` 
                                            : `${serviceYear}-${m.key}`;

                                        const isRegularPioneer = pubStatusRow?.includes('Precursor Regular');
                                        const isSpecialPioneer = pubStatusRow?.includes('Precursor Especial');
                                        const isMissionary = pubStatusRow?.includes('Misionero');
                                        const isPioneerRole = isRegularPioneer || isSpecialPioneer || isMissionary;
                                        const startPioneerYm = pubDetails?.inicio_precursor_mes ? convertToYm(pubDetails.inicio_precursor_mes) : '';
                                        const isPioneerInThisMonth = isPioneerRole && (!startPioneerYm || targetMonthString >= startPioneerYm);

                                        const r = reports.find(report => {
                                            if (!report.mes) return false;
                                            const matchesMonth = report.mes.trim() === targetMonthString;
                                            const matchesName = report.publicador_nombre 
                                                ? report.publicador_nombre.trim().toLowerCase() === selectedPublisher.trim().toLowerCase()
                                                : false;
                                            return matchesMonth && matchesName;
                                        });

                                        return (
                                            <MobileEditableMonthCard
                                                key={m.key}
                                                monthName={m.name}
                                                monthKey={m.key}
                                                targetMonthString={targetMonthString}
                                                report={r}
                                                selectedPublisher={selectedPublisher}
                                                currentCongregation={currentCongregation}
                                                onSaveSuccess={(updatedReports) => {
                                                    setReports(updatedReports);
                                                }}
                                                isPioneerInThisMonth={isPioneerInThisMonth}
                                                isReadOnly={isReadOnly}
                                            />
                                        );
                                    })}
                                </div>
                            </div>
                        </div>
                    )}

                    {/* VISTA 2: FICHA OFICIAL S-21 (PARA IMPRESIÓN Y VISTA DE ARCHIVO) */}
                    {viewLayout === 's21' && (
                        <div>
                            {isEditMode && (
                                <div className="no-print mb-2.5 p-2 sm:px-3 rounded-lg bg-blue-50/90 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-900/60 text-blue-900 dark:text-blue-200 flex items-center justify-between gap-2 shadow-xs">
                                    <div className="flex items-center gap-2">
                                        <span className="text-base shrink-0">✍️</span>
                                        <span className="text-[11.5px] sm:text-xs">
                                            <strong>Modo Edición S-21:</strong> Modifique números o casillas en la tabla. Se guardan automáticamente.
                                        </span>
                                    </div>
                                    <button
                                        onClick={() => setIsEditMode(false)}
                                        className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-md text-[11px] font-bold shrink-0 cursor-pointer transition-colors shadow-xs"
                                    >
                                        ✓ Ver Ficha
                                    </button>
                                </div>
                            )}

                            <div className="w-full max-w-full overflow-x-auto bg-slate-100/90 dark:bg-slate-950/70 p-1.5 sm:p-4 rounded-xl flex flex-col items-center">
                                <div className="sm:hidden text-center text-[10px] text-slate-500 dark:text-slate-400 mb-1.5 flex items-center justify-center gap-1 no-print">
                                    <span>📱 Desliza la tabla horizontalmente para ver todas las columnas</span>
                                </div>
                                <div 
                                    ref={cardRef} 
                                    id="publisher-card-print" 
                                    className="publisher-card-container relative bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-800 shadow-md p-2.5 sm:p-6 md:p-7 rounded-xl transition-colors"
                                    style={{ 
                                        fontFamily: 'Arial, Helvetica, sans-serif', 
                                        width: '100%', 
                                        maxWidth: '780px', 
                                        boxSizing: 'border-box' 
                                    }}
                                >
                                    {/* Header Card Title con botón de icono compacto para Control Interno */}
                                    <div className="relative mb-3 sm:mb-4 flex items-center justify-center">
                                        <h1 className="publisher-card-title text-center font-bold uppercase tracking-wider text-sm sm:text-base md:text-lg text-slate-900 dark:text-white px-8">
                                            REGISTRO DE PUBLICADOR DE LA CONGREGACIÓN
                                        </h1>

                                        <div className="no-print absolute right-0 top-1/2 -translate-y-1/2">
                                            <button
                                                type="button"
                                                onClick={() => setShowControlInterno(!showControlInterno)}
                                                className={`p-1.5 sm:px-2 sm:py-1 rounded-lg border transition-all cursor-pointer flex items-center gap-1.5 text-[11px] font-bold shadow-2xs active:scale-95 ${
                                                    showControlInterno 
                                                        ? 'bg-blue-600 text-white border-blue-600 shadow-sm ring-2 ring-blue-300 dark:ring-blue-800' 
                                                        : 'bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                                                }`}
                                                title={showControlInterno ? "Cerrar Control Interno" : "Control Interno (No se imprime)"}
                                            >
                                                <Lock size={13} strokeWidth={2.4} className={showControlInterno ? 'text-white' : 'text-blue-600 dark:text-blue-400'} />
                                                <span className="hidden sm:inline">Control Interno</span>
                                            </button>
                                        </div>
                                    </div>

                                    {/* Floating Popover Pequeño de Control Interno (no empuja la ficha ni ocupa toda la pantalla) */}
                            {showControlInterno && (
                                <>
                                    {/* Backdrop transparente para cerrar al pulsar fuera */}
                                    <div 
                                        className="fixed inset-0 z-30 bg-black/20 dark:bg-black/40 sm:bg-transparent"
                                        onClick={() => setShowControlInterno(false)}
                                    />
                                    <div className="no-print absolute top-11 sm:top-14 right-2 sm:right-4 z-40 w-72 sm:w-80 max-w-[calc(100vw-32px)] bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl p-3 shadow-2xl animate-in fade-in zoom-in-95 duration-150 text-slate-900 dark:text-slate-100">
                                        <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-200 dark:border-slate-800">
                                            <div className="flex items-center gap-1.5 font-bold text-xs text-slate-800 dark:text-slate-200">
                                                <Lock size={12} className="text-blue-600 dark:text-blue-400 shrink-0" />
                                                <span>Control Interno</span>
                                                <span className="text-[9px] text-slate-400 dark:text-slate-500 font-normal">(No se imprime)</span>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => setShowControlInterno(false)}
                                                className="w-5 h-5 flex items-center justify-center rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-bold leading-none cursor-pointer"
                                                title="Cerrar panel"
                                            >
                                                ✕
                                            </button>
                                        </div>

                                        <div className="flex flex-col gap-1.5 text-xs">
                                            {/* 1. Grupo Asignado */}
                                            <div className="flex items-center justify-between py-1 px-2 bg-slate-50 dark:bg-slate-800/80 rounded-lg border border-slate-200/80 dark:border-slate-700/80">
                                                <span className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400 flex items-center gap-1">
                                                    <Users size={11} className="text-blue-500" /> Grupo
                                                </span>
                                                <span className="font-bold text-slate-900 dark:text-white text-[11px]">
                                                    {globalMembers.find(p => p.publicador_nombre.trim() === selectedPublisher.trim()) ? (
                                                        groups.find(g => g.id === globalMembers.find(p => p.publicador_nombre.trim() === selectedPublisher.trim())?.grupo_id)?.nombre || 'Sin Grupo'
                                                    ) : 'Sin Grupo'}
                                                </span>
                                            </div>

                                            {/* 2. Edad */}
                                            <div className="flex items-center justify-between py-1 px-2 bg-slate-50 dark:bg-slate-800/80 rounded-lg border border-slate-200/80 dark:border-slate-700/80">
                                                <span className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400 flex items-center gap-1">
                                                    <CalendarDays size={11} className="text-purple-500" /> Edad
                                                </span>
                                                <span className="font-bold text-slate-900 dark:text-white text-[11px]">
                                                    {calculateAge(pubDetails.fecha_nacimiento)}
                                                </span>
                                            </div>

                                            {/* 3. Inicio Precursor Regular */}
                                            <div className="flex items-center justify-between py-1 px-2 bg-slate-50 dark:bg-slate-800/80 rounded-lg border border-slate-200/80 dark:border-slate-700/80">
                                                <span className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400 flex items-center gap-1 shrink-0">
                                                    <Sparkles size={11} className="text-amber-500" /> Prec. Regular
                                                </span>
                                                <div className="flex items-center gap-1">
                                                    <input 
                                                        type="month"
                                                        value={convertToYm(pubDetails.inicio_precursor_mes)}
                                                        onChange={e => handleDetailChange('inicio_precursor_mes', e.target.value)}
                                                        disabled={isReadOnly}
                                                        className="text-[10.5px] px-1.5 py-0.5 rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-semibold w-[110px]"
                                                    />
                                                    {pubDetails.inicio_precursor_mes && calculateMonthsSince(pubDetails.inicio_precursor_mes) && (
                                                        <span className="text-[9px] text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 px-1 py-0.5 rounded font-bold">
                                                            {calculateMonthsSince(pubDetails.inicio_precursor_mes)}
                                                        </span>
                                                    )}
                                                </div>
                                            </div>

                                            {/* 4. Nombramiento Min. / Anciano */}
                                            <div className="flex items-center justify-between py-1 px-2 bg-slate-50 dark:bg-slate-800/80 rounded-lg border border-slate-200/80 dark:border-slate-700/80">
                                                <span className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400 flex items-center gap-1 shrink-0">
                                                    <ShieldCheck size={11} className="text-indigo-500" /> Nombramiento
                                                </span>
                                                <div className="flex items-center gap-1">
                                                    {isEditMode ? (
                                                        <input 
                                                            type="date"
                                                            value={convertToYmd(pubDetails.fecha_nombramiento)}
                                                            onChange={e => handleDetailChange('fecha_nombramiento', e.target.value)}
                                                            className="text-[10.5px] px-1.5 py-0.5 rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-semibold w-[110px]"
                                                        />
                                                    ) : (
                                                        <span className="text-[11px] font-semibold text-slate-900 dark:text-white">
                                                            {pubDetails.fecha_nombramiento ? sanitizeAndFormatDate(pubDetails.fecha_nombramiento) : 'No especificado'}
                                                        </span>
                                                    )}
                                                    {pubDetails.fecha_nombramiento && calculateMonthsSince(pubDetails.fecha_nombramiento) && (
                                                        <span className="text-[9px] text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/60 px-1 py-0.5 rounded font-bold">
                                                            {calculateMonthsSince(pubDetails.fecha_nombramiento)}
                                                        </span>
                                                    )}
                                                </div>
                                            </div>

                                            {/* 5. Bautismo */}
                                            <div className="flex items-center justify-between py-1 px-2 bg-slate-50 dark:bg-slate-800/80 rounded-lg border border-slate-200/80 dark:border-slate-700/80">
                                                <span className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400 flex items-center gap-1 shrink-0">
                                                    <Award size={11} className="text-emerald-500" /> Bautismo
                                                </span>
                                                <div>
                                                    {isEditMode ? (
                                                        <div className="flex gap-1 items-center">
                                                            <button
                                                                type="button"
                                                                onClick={() => handleDetailChange('clasificacion_vmt', null)}
                                                                className={`text-[10px] px-1.5 py-0.5 rounded font-bold cursor-pointer transition-all ${
                                                                    pubDetails.clasificacion_vmt !== 'no_bautizado'
                                                                        ? 'bg-blue-600 text-white shadow-2xs'
                                                                        : 'bg-white dark:bg-slate-700 text-slate-600 dark:text-slate-300 border border-slate-300 dark:border-slate-600'
                                                                }`}
                                                            >
                                                                Bautizado
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() => handleDetailChange('clasificacion_vmt', 'no_bautizado')}
                                                                className={`text-[10px] px-1.5 py-0.5 rounded font-bold cursor-pointer transition-all ${
                                                                    pubDetails.clasificacion_vmt === 'no_bautizado'
                                                                        ? 'bg-teal-600 text-white shadow-2xs'
                                                                        : 'bg-white dark:bg-slate-700 text-slate-600 dark:text-slate-300 border border-slate-300 dark:border-slate-600'
                                                                }`}
                                                            >
                                                                No Bautizado
                                                            </button>
                                                        </div>
                                                    ) : (
                                                        <span className={`text-[11px] font-bold ${
                                                            (pubDetails.clasificacion_vmt === 'no_bautizado' || (globalMemberDetails?.rol || '').toLowerCase().includes('no bautizado'))
                                                                ? 'text-teal-600 dark:text-teal-400'
                                                                : 'text-slate-900 dark:text-white'
                                                        }`}>
                                                            {(pubDetails.clasificacion_vmt === 'no_bautizado' || (globalMemberDetails?.rol || '').toLowerCase().includes('no bautizado')) 
                                                                ? 'No Bautizado' 
                                                                : 'Bautizado'}
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </>
                            )}

                            {/* Identity Details Fields Section (Exact match to official S-21 PDF) */}
                            <div className="mb-3 text-[9.5pt] text-slate-900 dark:text-slate-100">
                                {/* Row 1: Nombre */}
                                <div style={{ display: 'flex', alignItems: 'flex-end', marginBottom: '6px' }}>
                                    <span style={{ fontWeight: 'bold', minWidth: '70px' }}>Nombre:</span>
                                    <span className="flex-1 border-b border-black dark:border-slate-500 pl-1.5 pb-0.5 font-bold text-[10pt] text-slate-900 dark:text-slate-100">
                                        {pubDetails.nombre}
                                    </span>
                                </div>

                                {/* Row 2: Fecha de nacimiento & Hombre / Mujer */}
                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '4px 16px', marginBottom: '6px' }}>
                                    <div style={{ display: 'flex', alignItems: 'flex-end', flex: '1 1 200px', minWidth: '180px' }}>
                                        <span style={{ fontWeight: 'bold', minWidth: '145px', whiteSpace: 'nowrap' }}>Fecha de nacimiento:</span>
                                        {isEditMode ? (
                                            <input 
                                                type="text" 
                                                placeholder="DD/MM/AAAA"
                                                value={localBirth} 
                                                onChange={e => setLocalBirth(e.target.value)} 
                                                onBlur={() => handleSaveLocalField('fecha_nacimiento', localBirth)}
                                                onKeyDown={e => {
                                                    if (e.key === 'Enter') {
                                                        handleSaveLocalField('fecha_nacimiento', localBirth);
                                                        e.currentTarget.blur();
                                                    }
                                                }}
                                                className="flex-1 border-0 border-b border-black dark:border-slate-500 outline-none bg-transparent pb-0.5 pl-1 font-bold text-[9.5pt] text-slate-900 dark:text-white"
                                            />
                                        ) : (
                                            <span className="flex-1 border-b border-black dark:border-slate-500 pl-1.5 pb-0.5 font-normal text-slate-900 dark:text-slate-100">
                                                {localBirth || ''}
                                            </span>
                                        )}
                                    </div>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '20px', flexShrink: 0 }}>
                                        <label 
                                            onClick={() => handleDetailChange('genero', 'Hombre')}
                                            className="flex items-center gap-1.5 cursor-pointer select-none text-slate-900 dark:text-slate-200"
                                        >
                                            <span className="inline-flex items-center justify-center w-[13px] h-[13px] border border-black dark:border-slate-400 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-[11px] font-bold leading-none">
                                                {pubDetails.genero === 'Hombre' ? '✓' : ''}
                                            </span>
                                            <span style={{ fontWeight: 'normal' }}>Hombre</span>
                                        </label>
                                        <label 
                                            onClick={() => handleDetailChange('genero', 'Mujer')}
                                            className="flex items-center gap-1.5 cursor-pointer select-none text-slate-900 dark:text-slate-200"
                                        >
                                            <span className="inline-flex items-center justify-center w-[13px] h-[13px] border border-black dark:border-slate-400 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-[11px] font-bold leading-none">
                                                {pubDetails.genero === 'Mujer' ? '✓' : ''}
                                            </span>
                                            <span style={{ fontWeight: 'normal' }}>Mujer</span>
                                        </label>
                                    </div>
                                </div>

                                {/* Row 3: Fecha de bautismo & Otras ovejas / Ungido */}
                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '4px 16px', marginBottom: '8px' }}>
                                    <div style={{ display: 'flex', alignItems: 'flex-end', flex: '1 1 200px', minWidth: '180px' }}>
                                        <span style={{ fontWeight: 'bold', minWidth: '145px', whiteSpace: 'nowrap' }}>Fecha de bautismo:</span>
                                        {isEditMode ? (
                                            <input 
                                                type="text" 
                                                placeholder={pubDetails.clasificacion_vmt === 'no_bautizado' ? 'No bautizado' : 'DD/MM/AAAA'}
                                                value={localBaptism} 
                                                onChange={e => setLocalBaptism(e.target.value)} 
                                                onBlur={() => handleSaveLocalField('fecha_bautismo', localBaptism)}
                                                onKeyDown={e => {
                                                    if (e.key === 'Enter') {
                                                        handleSaveLocalField('fecha_bautismo', localBaptism);
                                                        e.currentTarget.blur();
                                                    }
                                                }}
                                                className="flex-1 border-0 border-b border-black dark:border-slate-500 outline-none bg-transparent pb-0.5 pl-1 font-bold text-[9.5pt] text-slate-900 dark:text-white"
                                            />
                                        ) : (
                                            <span className={`flex-1 border-b border-black dark:border-slate-500 pl-1.5 pb-0.5 font-normal ${
                                                (pubDetails.clasificacion_vmt === 'no_bautizado' && !localBaptism) ? 'font-bold text-teal-600 dark:text-teal-400' : 'text-slate-900 dark:text-slate-100'
                                            }`}>
                                                {localBaptism || (pubDetails.clasificacion_vmt === 'no_bautizado' ? 'No bautizado' : '')}
                                            </span>
                                        )}
                                    </div>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '20px', flexShrink: 0 }}>
                                        <label 
                                            onClick={() => handleDetailChange('esperanza', 'Otras ovejas')}
                                            className="flex items-center gap-1.5 cursor-pointer select-none text-slate-900 dark:text-slate-200"
                                        >
                                            <span className="inline-flex items-center justify-center w-[13px] h-[13px] border border-black dark:border-slate-400 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-[11px] font-bold leading-none">
                                                {pubDetails.esperanza !== 'Ungido' ? '✓' : ''}
                                            </span>
                                            <span style={{ fontWeight: 'normal' }}>Otras ovejas</span>
                                        </label>
                                        <label 
                                            onClick={() => handleDetailChange('esperanza', 'Ungido')}
                                            className="flex items-center gap-1.5 cursor-pointer select-none text-slate-900 dark:text-slate-200"
                                        >
                                            <span className="inline-flex items-center justify-center w-[13px] h-[13px] border border-black dark:border-slate-400 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-[11px] font-bold leading-none">
                                                {pubDetails.esperanza === 'Ungido' ? '✓' : ''}
                                            </span>
                                            <span style={{ fontWeight: 'normal' }}>Ungido</span>
                                        </label>
                                    </div>
                                </div>

                                {/* Row 4: Privileges Row (Exact match to official S-21 PDF) */}
                                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: '6px 14px', marginTop: '6px', marginBottom: '8px', fontSize: '8.8pt' }}>
                                    <label 
                                        onClick={() => { if (pubDetails.genero !== 'Mujer') handleRoleToggle('Anciano'); }}
                                        className="flex items-center gap-1.5 cursor-pointer select-none text-slate-900 dark:text-slate-200"
                                        style={{ opacity: pubDetails.genero === 'Mujer' ? 0.4 : 1 }}
                                    >
                                        <span className="inline-flex items-center justify-center w-[13px] h-[13px] border border-black dark:border-slate-400 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-[11px] font-bold leading-none">
                                            {(pubDetails.genero !== 'Mujer' && (pubStatusRow === 'Anciano' || pubStatusRow?.includes('Anciano'))) ? '✓' : ''}
                                        </span>
                                        <span style={{ fontWeight: 'normal' }}>Anciano</span>
                                    </label>
                                    
                                    <label 
                                        onClick={() => { if (pubDetails.genero !== 'Mujer') handleRoleToggle('Siervo ministerial'); }}
                                        className="flex items-center gap-1.5 cursor-pointer select-none text-slate-900 dark:text-slate-200"
                                        style={{ opacity: pubDetails.genero === 'Mujer' ? 0.4 : 1 }}
                                    >
                                        <span className="inline-flex items-center justify-center w-[13px] h-[13px] border border-black dark:border-slate-400 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-[11px] font-bold leading-none">
                                            {(pubDetails.genero !== 'Mujer' && (pubStatusRow === 'Siervo ministerial' || pubStatusRow?.includes('Siervo ministerial'))) ? '✓' : ''}
                                        </span>
                                        <span style={{ fontWeight: 'normal' }}>Siervo ministerial</span>
                                    </label>
                                    
                                    <label 
                                        onClick={() => handleRoleToggle('Precursor Regular')}
                                        className="flex items-center gap-1.5 cursor-pointer select-none text-slate-900 dark:text-slate-200"
                                    >
                                        <span className="inline-flex items-center justify-center w-[13px] h-[13px] border border-black dark:border-slate-400 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-[11px] font-bold leading-none">
                                            {(pubStatusRow === 'Precursor Regular' || pubStatusRow?.includes('Precursor Regular')) ? '✓' : ''}
                                        </span>
                                        <span style={{ fontWeight: 'normal' }}>Precursor regular</span>
                                    </label>
                                    
                                    <label 
                                        onClick={() => handleRoleToggle('Precursor Especial')}
                                        className="flex items-center gap-1.5 cursor-pointer select-none text-slate-900 dark:text-slate-200"
                                    >
                                        <span className="inline-flex items-center justify-center w-[13px] h-[13px] border border-black dark:border-slate-400 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-[11px] font-bold leading-none">
                                            {(pubStatusRow === 'Precursor Especial' || pubStatusRow?.includes('Precursor Especial')) ? '✓' : ''}
                                        </span>
                                        <span style={{ fontWeight: 'normal' }}>Precursor especial</span>
                                    </label>
                                    
                                    <label 
                                        onClick={() => handleRoleToggle('Misionero')}
                                        className="flex items-start gap-1.5 cursor-pointer select-none text-slate-900 dark:text-slate-200"
                                        style={{ lineHeight: 1.15 }}
                                    >
                                        <span className="inline-flex items-center justify-center w-[13px] h-[13px] border border-black dark:border-slate-400 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-[11px] font-bold leading-none mt-0.5">
                                            {(pubStatusRow === 'Misionero' || pubStatusRow?.includes('Misionero')) ? '✓' : ''}
                                        </span>
                                        <span style={{ fontWeight: 'normal' }}>Misionero que sirve<br />en el campo</span>
                                    </label>
                                </div>
                            </div>

                            {/* Preaching Service Annual Details Table (Exact official S-21 layout) */}
                            {(() => {
                                const effectiveTableCheckSize = Math.min(s21Config.tableCheckSize, Math.max(6, Math.floor(s21Config.rowHeight - 3)));
                                const tableCheckFont = Math.max(4, Math.round(effectiveTableCheckSize * 0.8 * 10) / 10);
                                const thSubFontSize = Math.max(4, Math.round(s21Config.tableFontSize * 0.72 * 10) / 10);

                                return (
                                    <div className="w-full overflow-x-auto pb-1 sm:pb-0 scrollbar-thin">
                                        <table className="publisher-table min-w-[560px] sm:min-w-full" style={{ width: '100%', borderCollapse: 'collapse', border: '1.5px solid var(--s21-border, #000)', tableLayout: 'fixed', fontSize: `${s21Config.tableFontSize}pt`, lineHeight: 1 }}>
                                            <thead>
                                                <tr style={{ height: `${s21Config.thHeadHeight}px` }} className="bg-slate-50 dark:bg-slate-800 text-black dark:text-slate-100">
                                                    <th style={{ border: '1.5px solid var(--s21-border, #000)', padding: '2px 4px', width: '15%', textAlign: 'left', fontWeight: 'bold', fontSize: `${s21Config.tableFontSize}pt`, verticalAlign: 'middle' }}>
                                                        Año de servicio
                                                    </th>
                                                    <th style={{ border: '1.5px solid var(--s21-border, #000)', padding: '2px 2px', width: '14%', textAlign: 'center', fontWeight: 'bold', fontSize: `${s21Config.tableFontSize}pt`, lineHeight: 1.1, verticalAlign: 'middle' }}>
                                                        Participación<br />en el<br />ministerio
                                                    </th>
                                                    <th style={{ border: '1.5px solid var(--s21-border, #000)', padding: '2px 2px', width: '10%', textAlign: 'center', fontWeight: 'bold', fontSize: `${s21Config.tableFontSize}pt`, lineHeight: 1.1, verticalAlign: 'middle' }}>
                                                        Cursos<br />bíblicos
                                                    </th>
                                                    <th style={{ border: '1.5px solid var(--s21-border, #000)', padding: '2px 2px', width: '12%', textAlign: 'center', fontWeight: 'bold', fontSize: `${s21Config.tableFontSize}pt`, lineHeight: 1.1, verticalAlign: 'middle' }}>
                                                        Precursor<br />auxiliar
                                                    </th>
                                                    <th style={{ border: '1.5px solid var(--s21-border, #000)', padding: '2px 2px', width: '16%', textAlign: 'center', fontWeight: 'bold', fontSize: `${s21Config.tableFontSize}pt`, lineHeight: 1.1, verticalAlign: 'middle' }}>
                                                        Horas<br />
                                                        <span style={{ fontSize: `${thSubFontSize}pt`, fontWeight: 'normal', display: 'block', lineHeight: 1.05 }}>(Si es precursor o<br />misionero que<br />sirve en el campo)</span>
                                                    </th>
                                                    <th style={{ border: '1.5px solid var(--s21-border, #000)', padding: '2px 4px', width: '33%', textAlign: 'center', fontWeight: 'bold', fontSize: `${s21Config.tableFontSize}pt`, verticalAlign: 'middle' }}>
                                                        Notas
                                                    </th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {months.map(m => {
                                                    // Match report database format: "YYYY-MM" (e.g. "2026-03")
                                                    const targetMonthString = m.key === '09' || m.key === '10' || m.key === '11' || m.key === '12' 
                                                        ? `${serviceYear - 1}-${m.key}` 
                                                        : `${serviceYear}-${m.key}`;

                                                    // Determine if publisher is pioneer for this specific month based on inicio_precursor_mes
                                                    const isRegularPioneer = pubStatusRow?.includes('Precursor Regular');
                                                    const isSpecialPioneer = pubStatusRow?.includes('Precursor Especial');
                                                    const isMissionary = pubStatusRow?.includes('Misionero');
                                                    const isPioneerRole = isRegularPioneer || isSpecialPioneer || isMissionary;
                                                    const startPioneerYm = pubDetails?.inicio_precursor_mes ? convertToYm(pubDetails.inicio_precursor_mes) : '';
                                                    const isPioneerInThisMonth = isPioneerRole && (!startPioneerYm || targetMonthString >= startPioneerYm);

                                                    // Perform strict name-comparison to isolate this publisher's records perfectly
                                                    const r = reports.find(report => {
                                                        if (!report.mes) return false;
                                                        const matchesMonth = report.mes.trim() === targetMonthString;
                                                        const matchesName = report.publicador_nombre 
                                                            ? report.publicador_nombre.trim().toLowerCase() === selectedPublisher.trim().toLowerCase()
                                                            : false;
                                                        return matchesMonth && matchesName;
                                                    });

                                                    if (isEditMode) {
                                                        return (
                                                            <EditableMonthRow 
                                                                key={m.key}
                                                                monthName={m.name}
                                                                monthKey={m.key}
                                                                targetMonthString={targetMonthString}
                                                                report={r}
                                                                selectedPublisher={selectedPublisher}
                                                                currentCongregation={currentCongregation}
                                                                onSaveSuccess={(updatedReports) => {
                                                                    setReports(updatedReports);
                                                                }}
                                                                s21Config={s21Config}
                                                            />
                                                        );
                                                    }
                                                    
                                                    let participo = false;
                                                    let notes = '';
                                                    let totalHours = '';
                                                    let studies = '';
                                                    let hasAuxPrecursor = false;

                                                    if (r) {
                                                        // Parse Ministry Participation Booleans
                                                        if (r.participo !== undefined) {
                                                            participo = r.participo;
                                                        } else if (r.notas) {
                                                            const matchPart = r.notas.match(/\{\{participo:(true|false)\}\}/);
                                                            if (matchPart) {
                                                                participo = matchPart[1] === 'true';
                                                            } else {
                                                                participo = true;
                                                            }
                                                        } else {
                                                            participo = true;
                                                        }

                                                        hasAuxPrecursor = isReportAuxiliar(r);

                                                        // Extract special hours
                                                        let rawNotes = r.notas || '';
                                                        let he = Number(r.horas_especiales) || 0;
                                                        const matchHe = rawNotes.match(/\{\{horas_especiales:(\d+)\}\}/);
                                                        if (matchHe) {
                                                            he = he || parseInt(matchHe[1], 10);
                                                        }
                                                        const matchHe2 = rawNotes.match(/\{\{he:(\d+)\}\}/);
                                                        if (matchHe2) {
                                                            he = he || parseInt(matchHe2[1], 10);
                                                        }

                                                        notes = cleanNotes(rawNotes);
                                                        
                                                        const h = (Number(r.horas) || 0) + he;
                                                        // On S-21 card, display hours only if the publisher was a pioneer in that month OR served as auxiliary pioneer
                                                        if ((isPioneerInThisMonth || hasAuxPrecursor) && h > 0) {
                                                            totalHours = String(h);
                                                        }

                                                        const s = Number(r.estudios) || 0;
                                                        if (s > 0) studies = String(s);
                                                    }

                                                    return (
                                                        <tr key={m.key} style={{ height: `${s21Config.rowHeight}px`, maxHeight: `${s21Config.rowHeight}px`, lineHeight: 1 }} className="hover:bg-slate-50 dark:hover:bg-slate-800/60 bg-white dark:bg-slate-900 transition-colors">
                                                            <td style={{ border: '1.5px solid var(--s21-border, #000)', padding: '0px 4px', fontSize: `${s21Config.tableFontSize}pt`, fontWeight: 'bold', textTransform: 'capitalize', height: `${s21Config.rowHeight}px`, verticalAlign: 'middle' }} className="text-black dark:text-slate-100">
                                                                {m.name}
                                                            </td>
                                                            <td style={{ border: '1.5px solid var(--s21-border, #000)', padding: '0px', textAlign: 'center', height: `${s21Config.rowHeight}px`, verticalAlign: 'middle', lineHeight: 0 }} className="text-black dark:text-slate-100">
                                                                <span style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: `${effectiveTableCheckSize}px`, height: `${effectiveTableCheckSize}px`, border: '1px solid var(--s21-border, #000)', backgroundColor: 'transparent', fontSize: `${tableCheckFont}px`, fontWeight: 'bold', lineHeight: 1 }} className="text-black dark:text-slate-100">
                                                                    {participo ? '✓' : ''}
                                                                </span>
                                                            </td>
                                                            <td style={{ border: '1.5px solid var(--s21-border, #000)', padding: '0px', textAlign: 'center', fontSize: `${s21Config.tableFontSize}pt`, fontWeight: 'bold', height: `${s21Config.rowHeight}px`, verticalAlign: 'middle' }} className="text-black dark:text-slate-100">
                                                                {studies}
                                                            </td>
                                                            <td style={{ border: '1.5px solid var(--s21-border, #000)', padding: '0px', textAlign: 'center', height: `${s21Config.rowHeight}px`, verticalAlign: 'middle', lineHeight: 0 }} className="text-black dark:text-slate-100">
                                                                <span style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: `${effectiveTableCheckSize}px`, height: `${effectiveTableCheckSize}px`, border: '1px solid var(--s21-border, #000)', backgroundColor: 'transparent', fontSize: `${tableCheckFont}px`, fontWeight: 'bold', lineHeight: 1 }} className="text-black dark:text-slate-100">
                                                                    {hasAuxPrecursor ? '✓' : ''}
                                                                </span>
                                                            </td>
                                                            <td style={{ border: '1.5px solid var(--s21-border, #000)', padding: '0px', textAlign: 'center', fontSize: `${s21Config.tableFontSize}pt`, fontWeight: 'bold', height: `${s21Config.rowHeight}px`, verticalAlign: 'middle' }} className="text-black dark:text-slate-100">
                                                                {totalHours}
                                                            </td>
                                                            <td style={{ border: '1.5px solid var(--s21-border, #000)', padding: '0px 4px', fontSize: `${s21Config.notesFontSize}pt`, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', height: `${s21Config.rowHeight}px`, verticalAlign: 'middle' }} className="text-black dark:text-slate-200" title={notes}>
                                                                {notes}
                                                            </td>
                                                        </tr>
                                                    );
                                                })}
                                            </tbody>
                                            <tfoot>
                                                <tr style={{ height: `${s21Config.footerHeight}px`, maxHeight: `${s21Config.footerHeight}px`, lineHeight: 1 }} className="bg-slate-50 dark:bg-slate-800/80">
                                                    <td colSpan={4} style={{ border: '1.5px solid var(--s21-border, #000)', padding: '0px 8px', textAlign: 'right', fontWeight: 'bold', fontSize: `${s21Config.tableFontSize}pt`, height: `${s21Config.footerHeight}px`, verticalAlign: 'middle' }} className="text-black dark:text-slate-100">
                                                        Total
                                                    </td>
                                                    <td style={{ border: '1.5px solid var(--s21-border, #000)', padding: '0px', textAlign: 'center', fontWeight: 'bold', fontSize: `${s21Config.tableFontSize}pt`, height: `${s21Config.footerHeight}px`, verticalAlign: 'middle' }} className="text-black dark:text-slate-100">
                                                        {(() => {
                                                            const isRegularPioneer = pubStatusRow?.includes('Precursor Regular');
                                                            const isSpecialPioneer = pubStatusRow?.includes('Precursor Especial');
                                                            const isMissionary = pubStatusRow?.includes('Misionero');
                                                            const isPioneerRole = isRegularPioneer || isSpecialPioneer || isMissionary;
                                                            const startPioneerYm = pubDetails?.inicio_precursor_mes ? convertToYm(pubDetails.inicio_precursor_mes) : '';

                                                            const tot = months.reduce((acc, m) => {
                                                                const targetMonthString = m.key === '09' || m.key === '10' || m.key === '11' || m.key === '12' 
                                                                    ? `${serviceYear - 1}-${m.key}` 
                                                                    : `${serviceYear}-${m.key}`;
                                                                const r = reports.find(report => {
                                                                    if (!report.mes) return false;
                                                                    const matchesMonth = report.mes.trim() === targetMonthString;
                                                                    const matchesName = report.publicador_nombre 
                                                                        ? report.publicador_nombre.trim().toLowerCase() === selectedPublisher.trim().toLowerCase()
                                                                        : false;
                                                                    return matchesMonth && matchesName;
                                                                });
                                                                if (r) {
                                                                    const isAux = isReportAuxiliar(r);
                                                                    const isPioneerMonth = isPioneerRole && (!startPioneerYm || targetMonthString >= startPioneerYm);
                                                                    if (isPioneerMonth || isAux) {
                                                                        let he = Number(r.horas_especiales) || 0;
                                                                        if (r.notas) {
                                                                            const matchHe = r.notas.match(/\{\{horas_especiales:(\d+)\}\}/);
                                                                            if (matchHe) he = he || parseInt(matchHe[1], 10);
                                                                            const matchHe2 = r.notas.match(/\{\{he:(\d+)\}\}/);
                                                                            if (matchHe2) he = he || parseInt(matchHe2[1], 10);
                                                                        }
                                                                        return acc + (Number(r.horas) || 0) + he;
                                                                    }
                                                                }
                                                                return acc;
                                                            }, 0);
                                                            return tot > 0 ? tot : '';
                                                        })()}
                                                    </td>
                                                    <td style={{ border: '1.5px solid var(--s21-border, #000)', padding: '0px' }}></td>
                                                </tr>
                                            </tfoot>
                                        </table>
                                    </div>
                                );
                            })()}
                            <div style={{ marginTop: '8px', fontSize: '7.5pt', fontFamily: 'Arial, Helvetica, sans-serif' }} className="text-black dark:text-slate-400">
                                S-21-S 11/23
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    )}

            <BulkCardsModal
                isOpen={showBulkModal}
                onClose={() => setShowBulkModal(false)}
                groups={groups}
                masterPublishers={masterPublishers}
                globalMembers={globalMembers}
                defaultServiceYear={defaultServiceYear}
            />

            {previewModalData && (
                <DocumentPreviewModal
                    isOpen={previewModalData.isOpen}
                    onClose={() => setPreviewModalData(null)}
                    title={previewModalData.title}
                    fileName={previewModalData.fileName}
                    pagesHtml={previewModalData.pages}
                    layoutLabel={previewModalData.layoutLabel}
                    isS21={true}
                    onRegeneratePages={handleRegeneratePreviewPages}
                />
            )}

            <S21ConfigDrawer
                isOpen={showParamDrawer}
                onClose={() => setShowParamDrawer(false)}
                config={s21Config}
                isTwoInOne={true}
                onChangeConfig={(newCfg) => {
                    setS21Config(newCfg);
                    saveS21Config(newCfg, true);
                }}
                onResetDefaults={() => {
                    const defaults = resetS21Config(true);
                    setS21Config(defaults);
                }}
            />
        </div>
    );
};

export default PublisherCards;
