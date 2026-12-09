import React, { useState, useEffect } from 'react';
import {
  Lock,
  Unlock,
  X,
  Briefcase,
  CheckCircle2,
  Clock,
  XCircle,
  HeartHandshake,
  Tag,
  Plus,
  Check,
  Trash2,
  User,
  Sparkles,
  KeyRound,
  AlertTriangle,
  FileText,
  ArrowLeft,
  RefreshCw,
  Star,
  EyeOff,
  IdCard,
} from 'lucide-react';
import { GroupMember, MinistryReport, VisitData, PublisherRole, Publisher } from './types';
import { getAvatarColor, cleanNotes } from './utils';
import { useCongregation } from '../../lib/CongregationContext';

interface EditMemberModalProps {
  member: GroupMember;
  publisherDetails?: Publisher;
  reportEntry: MinistryReport | undefined;
  visitData: VisitData;
  onClose: () => void;
  onReportChange: (name: string, field: keyof MinistryReport, value: any) => void;
  onVisitChange: (name: string, field: keyof VisitData, value: string) => void;
  onUpdateRole: (id: number, role: PublisherRole) => void;
  onUpdatePublisherDetails?: (
    name: string,
    direccion: string,
    contactoEmergencia: string,
    telefonoPersonal?: string,
    genero?: string,
    fechaNacimiento?: string,
    fechaBautismo?: string,
    esperanza?: string,
    inicioPrecursorMes?: string,
    fechaNombramiento?: string,
    nombreCompleto?: string
  ) => void;
  onSave: (name: string) => void;
  onDelete: (id: number, name: string) => void;
  onRemoveReport: (name: string) => void;
  isReadOnly?: boolean;
}

const EditMemberModal: React.FC<EditMemberModalProps> = ({
  member,
  publisherDetails,
  reportEntry,
  visitData,
  onClose,
  onReportChange,
  onVisitChange,
  onUpdateRole,
  onUpdatePublisherDetails,
  onSave,
  onDelete,
  onRemoveReport,
  isReadOnly = false,
}) => {
  const pName = member.publicador_nombre;
  const { currentCongregation } = useCongregation();
  const suggestedConcepts = currentCongregation?.settings?.custom_concepts || [
    'Inactivo',
    'No bautizado',
    'Otras ovejas',
    'Ungido',
    'Apoyo',
  ];

  const getPioneerRoleFromFull = (fullRol: string): PublisherRole => {
    if (fullRol.includes('Precursor Especial')) return 'Precursor Especial';
    if (fullRol.includes('Precursor Regular')) return 'Precursor Regular';
    if (fullRol.includes('Precursor Auxiliar')) return 'Precursor Auxiliar';
    return 'Publicador';
  };

  const getAppointmentFromFull = (fullRol: string): 'None' | 'Anciano' | 'Siervo ministerial' => {
    if (fullRol.includes('Anciano')) return 'Anciano';
    if (fullRol.includes('Siervo ministerial')) return 'Siervo ministerial';
    return 'None';
  };

  const getIsMisioneroFromFull = (fullRol: string): boolean => {
    return fullRol.includes('Misionero');
  };

  const getCustomConceptsFromFull = (fullRol: string): string[] => {
    if (!fullRol) return [];
    const standardParts = [
      'Anciano',
      'Siervo ministerial',
      'Precursor Especial',
      'Precursor Regular',
      'Precursor Auxiliar',
      'Misionero',
      'Publicador',
      'Ninguno',
    ];
    return fullRol
      .split(',')
      .map((p) => p.trim())
      .filter((p) => p && !standardParts.includes(p));
  };

  const [pioneerRole, setPioneerRole] = useState<PublisherRole>(() =>
    getPioneerRoleFromFull(member.rol || '')
  );
  const [appointment, setAppointment] = useState<'None' | 'Anciano' | 'Siervo ministerial'>(() =>
    getAppointmentFromFull(member.rol || '')
  );
  const [isMisionero, setIsMisionero] = useState<boolean>(() =>
    getIsMisioneroFromFull(member.rol || '')
  );
  const [customConcepts, setCustomConcepts] = useState<string[]>(() =>
    getCustomConceptsFromFull(member.rol || '')
  );
  const [newConceptInput, setNewConceptInput] = useState<string>('');

  // Inline security & confirmation panel states (no native alert/confirm/prompt)
  const [reportLockPromptMode, setReportLockPromptMode] = useState<'lock' | 'unlock' | null>(null);
  const [reportLockPin, setReportLockPin] = useState('');
  const [reportLockError, setReportLockError] = useState('');

  const [notesPwdMode, setNotesPwdMode] = useState<'unlock' | 'create' | 'change' | null>(null);
  const [notesPwdInput, setNotesPwdInput] = useState('');
  const [notesPwdError, setNotesPwdError] = useState('');
  const [notesPwdSuccess, setNotesPwdSuccess] = useState('');

  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deletePinInput, setDeletePinInput] = useState('');
  const [deletePinError, setDeletePinError] = useState('');

  const handleRoleUpdate = (
    newPioneer: PublisherRole,
    newAppointment: 'None' | 'Anciano' | 'Siervo ministerial',
    newMisionero: boolean,
    nextCustomConcepts: string[]
  ) => {
    const parts: string[] = [];

    if (newAppointment !== 'None') parts.push(newAppointment);
    if (newPioneer !== 'Publicador') parts.push(newPioneer);
    if (newMisionero) parts.push('Misionero');

    nextCustomConcepts.forEach((c) => {
      if (!parts.includes(c)) parts.push(c);
    });

    let finalRol = parts.join(', ');
    if (!finalRol) finalRol = 'Publicador';

    onUpdateRole(member.id, finalRol as any);
    return finalRol;
  };

  // Parse initial direccion
  const initialDirStr = publisherDetails?.direccion || '';
  let parsedZona = '';
  let parsedUcv = '';
  let parsedDirStr = initialDirStr;
  const zonaMatch = parsedDirStr.match(/\{\{zona:(.*?)\}\}/);
  if (zonaMatch) {
    parsedZona = zonaMatch[1];
    parsedDirStr = parsedDirStr.replace(zonaMatch[0], '');
  }
  const ucvMatch = parsedDirStr.match(/\{\{ucv:(.*?)\}\}/);
  if (ucvMatch) {
    parsedUcv = ucvMatch[1];
    parsedDirStr = parsedDirStr.replace(ucvMatch[0], '');
  }

  const [zona, setZona] = useState<string>(parsedZona);
  const [ucv, setUcv] = useState<string>(parsedUcv);
  const [direccion, setDireccion] = useState<string>(parsedDirStr.trim());

  const getCombinedDireccion = () => {
    let finalStr = direccion;
    if (ucv) finalStr = `{{ucv:${ucv}}}` + finalStr;
    if (zona) finalStr = `{{zona:${zona}}}` + finalStr;
    return finalStr;
  };

  const [contactoEmergencia, setContactoEmergencia] = useState<string>(
    publisherDetails?.contacto_emergencia || ''
  );
  const [telefonoPersonal, setTelefonoPersonal] = useState<string>(
    publisherDetails?.telefono_personal || ''
  );
  const [nombreCompleto, setNombreCompleto] = useState<string>(
    publisherDetails?.nombre_completo || ''
  );
  const [inicioPrecursorMes, setInicioPrecursorMes] = useState<string>(
    publisherDetails?.inicio_precursor_mes || ''
  );
  const [isNotesUnlocked, setIsNotesUnlocked] = useState(false);

  // Wizard states
  const [wizardStep, setWizardStep] = useState<
    'initial' | 'options' | 'hours' | 'studies' | 'reason' | null
  >(null);
  const [wizardHours, setWizardHours] = useState('');
  const [wizardSpecialHours, setWizardSpecialHours] = useState('');
  const [showSpecialHours, setShowSpecialHours] = useState(false);
  const [wizardStudies, setWizardStudies] = useState('');
  const [wizardReason, setWizardReason] = useState('');

  const [isReportUnlocked, setIsReportUnlocked] = useState(false);
  const isReportLocked = Boolean(reportEntry?.locked && !isReportUnlocked);
  const isReportReadOnly = isReadOnly || isReportLocked;

  const [didPreach, setDidPreach] = useState<boolean>(
    reportEntry ? reportEntry.participo !== false : true
  );
  const hasReport = reportEntry !== undefined;

  const handlePioneerChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    if (isReadOnly) return;
    const val = e.target.value as PublisherRole;
    setPioneerRole(val);
    if ((val === 'Precursor Regular' || val === 'Precursor Especial') && !inicioPrecursorMes) {
      const today = new Date();
      const ym = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
      setInicioPrecursorMes(ym);
    }
    const updatedRol = handleRoleUpdate(val, appointment, isMisionero, customConcepts);
    if (val.includes('Precursor') && didPreach) {
      setDidPreach(true);
    }
    if (val === 'Precursor Auxiliar') {
      onReportChange(pName, 'participo', true);
      setDidPreach(true);
      const currentNotes = reportEntry?.notas || '';
      let newNotes = currentNotes
        .replace(/\{\{precursor_auxiliar:(true|false)\}\}/g, '')
        .trim();
      newNotes = `${newNotes} {{precursor_auxiliar:true}} {{rol:${updatedRol}}}`.trim();
      onReportChange(pName, 'notas', newNotes);
    } else if (pioneerRole === 'Precursor Auxiliar' && val === 'Publicador') {
      const currentNotes = reportEntry?.notas || '';
      const newNotes = currentNotes
        .replace(/\{\{precursor_auxiliar:(true|false)\}\}/g, '')
        .trim();
      onReportChange(pName, 'notas', newNotes);
    }
  };

  const handleAppointmentToggle = (type: 'Anciano' | 'Siervo ministerial') => {
    if (isReadOnly) return;
    const nextAppoint: 'None' | 'Anciano' | 'Siervo ministerial' =
      appointment !== type ? type : 'None';
    setAppointment(nextAppoint);
    handleRoleUpdate(pioneerRole, nextAppoint, isMisionero, customConcepts);
  };

  const handleMisioneroToggle = () => {
    if (isReadOnly) return;
    const nextMis = !isMisionero;
    setIsMisionero(nextMis);
    handleRoleUpdate(pioneerRole, appointment, nextMis, customConcepts);
  };

  useEffect(() => {
    if (!reportEntry && !isReportReadOnly) {
      setWizardStep('initial');
    }
  }, []);

  useEffect(() => {
    if (reportEntry && reportEntry.participo !== undefined) {
      setDidPreach(reportEntry.participo);
    }
  }, [reportEntry?.participo]);

  const handleToggleActive = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (isReportReadOnly) return;
    if (e.target.checked) {
      setWizardStep('options');
    } else {
      onRemoveReport(pName);
    }
  };

  let visitLabel = 'N/A';
  let visitToneClass =
    'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700';
  if (visitData.date) {
    const daysSince =
      (new Date().getTime() - new Date(visitData.date).getTime()) / (1000 * 3600 * 24);
    if (daysSince < 90) {
      visitLabel = 'Al día';
      visitToneClass =
        'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800';
    } else if (daysSince < 180) {
      visitLabel = 'Atención';
      visitToneClass =
        'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800';
    } else {
      visitLabel = 'Urgente';
      visitToneClass =
        'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800';
    }
  }

  const handleNotasChange = (newVal: string) => {
    const rawNotes = reportEntry?.notas || '';
    const tagsMatch = rawNotes.match(/\{\{.*?\}\}/g) || [];
    const tagsString = tagsMatch.join(' ');
    const combined = (newVal.trim() + ' ' + tagsString).trim();
    onReportChange(pName, 'notas', combined);
  };

  const totalHours = reportEntry
    ? Number(reportEntry.horas || 0) + Number(reportEntry.horas_especiales || 0)
    : 0;

  const isPrecursor = pioneerRole.includes('Precursor');
  const isPrecursorAuxiliar = pioneerRole === 'Precursor Auxiliar';
  const isPioneerWithoutHours = isPrecursor && !isPrecursorAuxiliar && didPreach && totalHours < 1;

  const [showPioneerValidationModal, setShowPioneerValidationModal] = useState(false);
  const [showSinHorasConfirmModal, setShowSinHorasConfirmModal] = useState(false);

  const handleChangeToPublicador = () => {
    setPioneerRole('Publicador');
    const finalRol = handleRoleUpdate('Publicador', appointment, isMisionero, customConcepts);
    onReportChange(pName, 'horas', '');
    onReportChange(pName, 'horas_especiales', '');
    onReportChange(pName, 'participo', true);
    setDidPreach(true);

    const rawNotes = reportEntry?.notas || '';
    let updatedNotes = rawNotes
      .replace(/\{\{rol:.*?\}\}/g, '')
      .replace(/\{\{precursor_auxiliar:(true|false)\}\}/g, '')
      .trim();
    updatedNotes = `${updatedNotes} {{rol:${finalRol}}}`.trim();
    onReportChange(pName, 'notas', updatedNotes);
  };

  const handleDowngradeToPublicadorAndSave = () => {
    setShowPioneerValidationModal(false);
    setPioneerRole('Publicador');
    const finalRol = handleRoleUpdate('Publicador', appointment, isMisionero, customConcepts);
    onReportChange(pName, 'horas', '');
    onReportChange(pName, 'horas_especiales', '');
    onReportChange(pName, 'participo', true);
    setDidPreach(true);

    const rawNotes = reportEntry?.notas || '';
    let updatedNotes = rawNotes
      .replace(/\{\{rol:.*?\}\}/g, '')
      .replace(/\{\{precursor_auxiliar:(true|false)\}\}/g, '')
      .trim();
    updatedNotes = `${updatedNotes} {{rol:${finalRol}}}`.trim();
    onReportChange(pName, 'notas', updatedNotes);

    if (onUpdatePublisherDetails) {
      onUpdatePublisherDetails(
        pName,
        getCombinedDireccion(),
        contactoEmergencia,
        telefonoPersonal,
        publisherDetails?.genero || '',
        publisherDetails?.fecha_nacimiento || '',
        publisherDetails?.fecha_bautismo || '',
        publisherDetails?.esperanza || '',
        inicioPrecursorMes,
        publisherDetails?.fecha_nombramiento || '',
        nombreCompleto
      );
    }
    onSave(pName);
    onClose();
  };

  const handleSinHorasClick = () => {
    if (isReportReadOnly) return;
    if (isPrecursor && !isPrecursorAuxiliar) {
      setShowSinHorasConfirmModal(true);
    } else {
      onReportChange(pName, 'horas', '');
      onReportChange(pName, 'horas_especiales', '');
      onReportChange(pName, 'participo', true);
      setDidPreach(true);
    }
  };

  const handleAttemptSave = () => {
    if (isReadOnly) {
      onClose();
      return;
    }

    if (isPrecursor && !isPrecursorAuxiliar && didPreach && totalHours < 1) {
      setShowPioneerValidationModal(true);
      return;
    }

    if (isPrecursorAuxiliar) {
      const currentNotes = reportEntry?.notas || '';
      const finalRol = handleRoleUpdate(
        'Precursor Auxiliar',
        appointment,
        isMisionero,
        customConcepts
      );
      let updatedNotes = currentNotes
        .replace(/\{\{precursor_auxiliar:(true|false)\}\}/g, '')
        .trim();
      updatedNotes = `${updatedNotes} {{precursor_auxiliar:true}} {{rol:${finalRol}}}`.trim();
      onReportChange(pName, 'notas', updatedNotes);
      onReportChange(pName, 'participo', true);
      setDidPreach(true);
    }

    if (onUpdatePublisherDetails) {
      onUpdatePublisherDetails(
        pName,
        getCombinedDireccion(),
        contactoEmergencia,
        telefonoPersonal,
        publisherDetails?.genero || '',
        publisherDetails?.fecha_nacimiento || '',
        publisherDetails?.fecha_bautismo || '',
        publisherDetails?.esperanza || '',
        inicioPrecursorMes,
        publisherDetails?.fecha_nombramiento || '',
        nombreCompleto
      );
    }
    onSave(pName);
    onClose();
  };

  const handleOpenNotesSecurity = () => {
    const savedPwd = localStorage.getItem('vmt_notes_password');
    setNotesPwdInput('');
    setNotesPwdError('');
    setNotesPwdSuccess('');
    setNotesPwdMode(savedPwd ? 'unlock' : 'create');
  };

  const handleSubmitNotesSecurity = () => {
    const PWD_KEY = 'vmt_notes_password';
    const savedPwd = localStorage.getItem(PWD_KEY);
    if (notesPwdMode === 'create') {
      if (!notesPwdInput.trim()) {
        setNotesPwdError('La clave no puede estar vacía.');
        return;
      }
      localStorage.setItem(PWD_KEY, notesPwdInput);
      setIsNotesUnlocked(true);
      setNotesPwdMode(null);
    } else if (notesPwdMode === 'unlock') {
      if (notesPwdInput === savedPwd) {
        setIsNotesUnlocked(true);
        setNotesPwdMode(null);
      } else {
        setNotesPwdError('Clave incorrecta.');
      }
    } else if (notesPwdMode === 'change') {
      if (!notesPwdInput.trim()) {
        setNotesPwdError('La clave no puede estar vacía.');
        return;
      }
      localStorage.setItem(PWD_KEY, notesPwdInput);
      setNotesPwdMode(null);
      setNotesPwdSuccess('Clave actualizada en este dispositivo.');
      setTimeout(() => setNotesPwdSuccess(''), 3000);
    }
  };

  const sinHorasSelected =
    (!isPrecursor || isPrecursorAuxiliar) &&
    didPreach &&
    Number(reportEntry?.horas || 0) === 0 &&
    Number(reportEntry?.horas_especiales || 0) === 0;
  const conHorasSelected =
    didPreach &&
    (Number(reportEntry?.horas || 0) > 0 || Number(reportEntry?.horas_especiales || 0) > 0);

  return (
    <div
      className="fixed inset-0 z-[99999] bg-slate-950/65 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="ds-modal-card w-full max-w-2xl rounded-t-2xl sm:rounded-2xl overflow-hidden flex flex-col max-h-[92dvh] sm:max-h-[90vh] relative text-slate-900 dark:text-slate-100"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Wizard Overlay */}
        {wizardStep !== null && (
          <div className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm z-20 flex items-center justify-center p-4">
            <div className="ds-modal-card w-full max-w-md p-5 sm:p-6 shadow-2xl">
              {wizardStep === 'initial' && (
                <div className="text-center space-y-4">
                  <div className="w-14 h-14 rounded-2xl bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 text-blue-600 dark:text-blue-400 flex items-center justify-center mx-auto">
                    <FileText className="w-6 h-6" />
                  </div>
                  <div className="space-y-1">
                    <h3 className="m-0 text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
                      ¿Registrar informe de predicación?
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                      Puedes ingresar la actividad de <strong>{nombreCompleto || pName}</strong>{' '}
                      ahora o editar su ficha más tarde.
                    </p>
                  </div>
                  <div className="flex gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() => setWizardStep(null)}
                      className="ds-btn-secondary flex-1 cursor-pointer"
                    >
                      Más tarde
                    </button>
                    <button
                      type="button"
                      onClick={() => setWizardStep('options')}
                      className="ds-btn-primary flex-1 cursor-pointer"
                    >
                      Sí, registrar
                    </button>
                  </div>
                </div>
              )}

              {wizardStep === 'options' && (
                <div className="space-y-3.5">
                  <div className="flex items-center justify-between">
                    <h3 className="m-0 text-base font-extrabold text-slate-900 dark:text-white">
                      Opciones de Informe
                    </h3>
                    <button
                      type="button"
                      onClick={() => setWizardStep(null)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="flex flex-col gap-2.5">
                    <button
                      type="button"
                      onClick={() => setWizardStep('reason')}
                      className="flex items-center gap-3 p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 hover:border-rose-300 dark:hover:border-rose-700 text-left cursor-pointer transition-colors"
                    >
                      <XCircle className="w-5 h-5 text-rose-500 shrink-0" />
                      <div>
                        <div className="font-bold text-sm text-slate-900 dark:text-white">
                          No participó
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          No tuvo actividad este mes
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        if (isPrecursor && !isPrecursorAuxiliar) {
                          setShowSinHorasConfirmModal(true);
                        } else {
                          setWizardStep('studies');
                        }
                      }}
                      className="flex items-center gap-3 p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 hover:border-emerald-300 dark:hover:border-emerald-700 text-left cursor-pointer transition-colors"
                    >
                      <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />
                      <div>
                        <div className="font-bold text-sm text-slate-900 dark:text-white">
                          {isPrecursorAuxiliar
                            ? 'Auxiliar (Sin horas obligatorias)'
                            : 'Participó (Sin horas)'}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          {isPrecursor && !isPrecursorAuxiliar
                            ? 'Solo publicadores (requiere cambiar estado)'
                            : isPrecursorAuxiliar
                            ? 'Inscrito como auxiliar para mes actual o futuro'
                            : 'Informa participación y cursos bíblicos'}
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setWizardStep('hours')}
                      className="flex items-center gap-3 p-3.5 rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50/70 dark:bg-blue-950/40 hover:bg-blue-100/70 dark:hover:bg-blue-950/60 text-left cursor-pointer transition-colors"
                    >
                      <Clock className="w-5 h-5 text-blue-600 dark:text-blue-400 shrink-0" />
                      <div>
                        <div className="font-bold text-sm text-blue-900 dark:text-blue-200">
                          Participó (Con horas)
                        </div>
                        <div className="text-xs text-blue-700 dark:text-blue-300">
                          Informa horas, participación y cursos
                        </div>
                      </div>
                    </button>
                  </div>
                </div>
              )}

              {wizardStep === 'reason' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => setWizardStep('options')}
                      className="inline-flex items-center gap-1 text-xs font-bold text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white cursor-pointer"
                    >
                      <ArrowLeft className="w-4 h-4" /> Volver
                    </button>
                    <h3 className="m-0 text-sm sm:text-base font-extrabold">Motivo (Opcional)</h3>
                    <button
                      type="button"
                      onClick={() => setWizardStep(null)}
                      className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div>
                    <label className="ds-label">Seleccionar observación</label>
                    <select
                      value={wizardReason}
                      onChange={(e) => setWizardReason(e.target.value)}
                      className="ds-select cursor-pointer"
                    >
                      <option value="">Seleccione o deje en blanco...</option>
                      <option value="Salud">Salud</option>
                      <option value="Embarazo">Embarazo</option>
                      <option value="Viaje">Viaje</option>
                      <option value="Otros">Otros</option>
                    </select>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      onReportChange(pName, 'horas', '');
                      onReportChange(pName, 'horas_especiales', '');
                      onReportChange(pName, 'estudios', '');
                      onReportChange(pName, 'participo', false);
                      onReportChange(pName, 'notas', wizardReason);
                      setDidPreach(false);

                      if (onUpdatePublisherDetails) {
                        onUpdatePublisherDetails(
                          pName,
                          getCombinedDireccion(),
                          contactoEmergencia,
                          telefonoPersonal
                        );
                      }
                      onSave(pName);
                      onClose();
                    }}
                    className="ds-btn-primary w-full py-2.5 cursor-pointer"
                  >
                    Guardar Informe
                  </button>
                </div>
              )}

              {wizardStep === 'studies' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => setWizardStep('options')}
                      className="inline-flex items-center gap-1 text-xs font-bold text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white cursor-pointer"
                    >
                      <ArrowLeft className="w-4 h-4" /> Volver
                    </button>
                    <h3 className="m-0 text-sm sm:text-base font-extrabold">Cursos Bíblicos</h3>
                    <button
                      type="button"
                      onClick={() => setWizardStep(null)}
                      className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div>
                    <label className="ds-label">Cantidad de cursos bíblicos</label>
                    <input
                      type="number"
                      min="0"
                      placeholder="0"
                      value={wizardStudies}
                      onChange={(e) => setWizardStudies(e.target.value)}
                      className="ds-input text-center text-lg font-mono font-bold"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      if (isPrecursor && !isPrecursorAuxiliar) {
                        setShowPioneerValidationModal(true);
                        return;
                      }
                      onReportChange(pName, 'horas', '');
                      if (wizardSpecialHours) onReportChange(pName, 'horas_especiales', '');
                      onReportChange(pName, 'estudios', wizardStudies);
                      onReportChange(pName, 'participo', true);
                      setDidPreach(true);

                      if (onUpdatePublisherDetails) {
                        onUpdatePublisherDetails(
                          pName,
                          getCombinedDireccion(),
                          contactoEmergencia,
                          telefonoPersonal
                        );
                      }
                      onSave(pName);
                      onClose();
                    }}
                    className="ds-btn-primary w-full py-2.5 cursor-pointer"
                  >
                    Guardar Informe
                  </button>
                </div>
              )}

              {wizardStep === 'hours' && (
                <div className="space-y-3.5">
                  <div className="flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => setWizardStep('options')}
                      className="inline-flex items-center gap-1 text-xs font-bold text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white cursor-pointer"
                    >
                      <ArrowLeft className="w-4 h-4" /> Volver
                    </button>
                    <h3 className="m-0 text-sm sm:text-base font-extrabold">Registro de Actividad</h3>
                    <button
                      type="button"
                      onClick={() => setWizardStep(null)}
                      className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="ds-form-grid">
                    <div>
                      <label className="ds-label">Horas de Predicación</label>
                      <input
                        type="number"
                        step="0.5"
                        min="0"
                        placeholder="0"
                        value={wizardHours}
                        onChange={(e) => setWizardHours(e.target.value)}
                        className="ds-input text-center text-lg font-mono tabular-nums font-bold"
                      />
                    </div>

                    <div>
                      <label className="ds-label">Cursos Bíblicos</label>
                      <input
                        type="number"
                        min="0"
                        placeholder="0"
                        value={wizardStudies}
                        onChange={(e) => setWizardStudies(e.target.value)}
                        className="ds-input text-center text-lg font-mono tabular-nums font-bold"
                      />
                    </div>

                    <label className="ds-form-full flex items-center gap-2.5 cursor-pointer p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs font-semibold">
                      <input
                        type="checkbox"
                        checked={showSpecialHours}
                        onChange={(e) => setShowSpecialHours(e.target.checked)}
                        className="w-4 h-4 accent-blue-600 rounded cursor-pointer"
                      />
                      <span>Añadir horas especiales (LDC / Betel / Construcción)</span>
                    </label>

                    {showSpecialHours && (
                      <div className="ds-form-full">
                        <label className="ds-label">Horas Especiales</label>
                        <input
                          type="number"
                          step="0.5"
                          min="0"
                          placeholder="0"
                          value={wizardSpecialHours}
                          onChange={(e) => setWizardSpecialHours(e.target.value)}
                          className="ds-input text-center text-lg font-mono tabular-nums font-bold"
                        />
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      const totalWizardHours =
                        Number(wizardHours || 0) +
                        (showSpecialHours ? Number(wizardSpecialHours || 0) : 0);
                      if (isPrecursor && !isPrecursorAuxiliar && totalWizardHours < 1) {
                        setShowPioneerValidationModal(true);
                        return;
                      }
                      onReportChange(pName, 'horas', wizardHours);
                      if (showSpecialHours)
                        onReportChange(pName, 'horas_especiales', wizardSpecialHours);
                      onReportChange(pName, 'estudios', wizardStudies);
                      onReportChange(pName, 'participo', true);
                      setDidPreach(true);

                      if (onUpdatePublisherDetails) {
                        onUpdatePublisherDetails(
                          pName,
                          getCombinedDireccion(),
                          contactoEmergencia,
                          telefonoPersonal
                        );
                      }
                      onSave(pName);
                      onClose();
                    }}
                    className="ds-btn-primary w-full py-2.5 cursor-pointer"
                  >
                    Guardar Informe
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Modal de Validación para Precursor Regular/Especial sin horas */}
        {showPioneerValidationModal && (
          <div className="absolute inset-0 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center z-50 p-4">
            <div className="ds-card w-full max-w-md p-5 space-y-4 shadow-2xl">
              <div className="flex items-start gap-3">
                <div className="w-11 h-11 rounded-xl bg-amber-100 dark:bg-amber-950 border border-amber-200 dark:border-amber-800 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-6 h-6 text-amber-600 dark:text-amber-400" />
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="m-0 text-base font-extrabold text-slate-900 dark:text-white">
                    {pioneerRole} requiere horas
                  </h3>
                  <p className="mt-1 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                    <strong>{nombreCompleto || pName}</strong> está registrado como{' '}
                    <strong>{pioneerRole}</strong> pero no tiene horas ingresadas (0 hrs).
                  </p>
                </div>
              </div>

              <div className="rounded-xl p-3 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 text-xs text-amber-900 dark:text-amber-200 leading-relaxed">
                <div className="font-bold mb-1">Regla de informe de precursores:</div>
                Los precursores regulares y especiales deben informar como mínimo 1 hora al mes. Si
                no tuvo horas o solo participó sin horas, debe cambiarse su rol a{' '}
                <strong>Publicador</strong>.
              </div>

              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={handleDowngradeToPublicadorAndSave}
                  className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer transition-colors"
                >
                  <User className="w-4 h-4" />
                  <span>Cambiar estado a Publicador y Guardar</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowPioneerValidationModal(false);
                    if (
                      Number(reportEntry?.horas || 0) === 0 &&
                      Number(reportEntry?.horas_especiales || 0) === 0
                    ) {
                      onReportChange(pName, 'horas', 1);
                    }
                    if (wizardStep !== null) {
                      setWizardStep('hours');
                    }
                  }}
                  className="ds-btn-secondary w-full border-blue-300 dark:border-blue-800 text-blue-700 dark:text-blue-300 cursor-pointer"
                >
                  <Clock className="w-4 h-4" />
                  <span>Ingresar horas (Mínimo 1 hr)</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowPioneerValidationModal(false)}
                  className="py-2 text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white cursor-pointer"
                >
                  Cancelar y seguir editando
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Confirm Modal when selecting Sin Horas as Pioneer */}
        {showSinHorasConfirmModal && (
          <div className="absolute inset-0 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center z-50 p-4">
            <div className="ds-card w-full max-w-md p-5 space-y-4 shadow-2xl">
              <div className="flex items-start gap-3">
                <div className="w-11 h-11 rounded-xl bg-blue-100 dark:bg-blue-950 border border-blue-200 dark:border-blue-800 flex items-center justify-center shrink-0">
                  <User className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                </div>
                <div className="flex-1">
                  <h3 className="m-0 text-base font-extrabold">Cambiar estado a Publicador</h3>
                  <p className="mt-1 text-xs sm:text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
                    Los precursores deben registrar horas. Para informar solo participación{' '}
                    <strong>sin horas</strong>, el estado de{' '}
                    <strong>{nombreCompleto || pName}</strong> debe ser <strong>Publicador</strong>.
                  </p>
                </div>
              </div>

              <div className="flex gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setShowSinHorasConfirmModal(false)}
                  className="ds-btn-secondary flex-1 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowSinHorasConfirmModal(false);
                    handleChangeToPublicador();
                    if (wizardStep === 'options') {
                      setWizardStep('studies');
                    }
                  }}
                  className="flex-1 py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs sm:text-sm cursor-pointer transition-colors"
                >
                  Sí, cambiar a Publicador
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Compact Sticky Modal Header */}
        <div className="px-3.5 sm:px-5 py-2.5 sm:py-3 bg-slate-900 dark:bg-slate-950 text-white border-b border-slate-800 flex items-center justify-between gap-2.5 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <div
              style={{ backgroundColor: getAvatarColor(nombreCompleto || pName) }}
              className="w-9 h-9 rounded-xl text-white flex items-center justify-center font-extrabold text-sm shadow-sm shrink-0 ring-1 ring-white/20"
            >
              {(nombreCompleto || pName).charAt(0)}
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="m-0 text-sm sm:text-base font-extrabold text-white truncate leading-tight">
                {nombreCompleto || pName}
              </h3>
              <p className="m-0 text-[11px] font-medium text-slate-300 truncate mt-0.5">
                {[pioneerRole, appointment !== 'None' ? appointment : null, isMisionero ? 'Misionero' : null]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 p-0 rounded-lg border border-slate-700 bg-slate-800 text-slate-200 hover:text-white hover:bg-slate-700 flex items-center justify-center shrink-0 cursor-pointer transition-colors"
            aria-label="Cerrar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-5 space-y-3 sm:space-y-4 bg-slate-50 dark:bg-slate-950">
          {/* Nombramiento y Privilegios Card (Inside Scrollable Body for Mobile Fit) */}
          <div className="ds-card p-3 sm:p-4 space-y-2.5">
            <div className="flex items-center gap-2 flex-wrap">
              <select
                aria-label="Nombramiento de servicio"
                value={pioneerRole}
                onChange={handlePioneerChange}
                disabled={isReadOnly}
                className="ds-select flex-1 min-w-[150px] h-9 min-h-9 py-1 px-2.5 text-xs font-bold cursor-pointer"
              >
                <option value="Publicador">Publicador</option>
                <option value="Precursor Auxiliar">Precursor Auxiliar</option>
                <option value="Precursor Regular">Precursor Regular</option>
                <option value="Precursor Especial">Precursor Especial</option>
              </select>

              {!isReadOnly && pioneerRole !== 'Precursor Auxiliar' && (
                <button
                  type="button"
                  onClick={() => {
                    setPioneerRole('Precursor Auxiliar');
                    const updatedRol = handleRoleUpdate(
                      'Precursor Auxiliar',
                      appointment,
                      isMisionero,
                      customConcepts
                    );
                    onReportChange(pName, 'participo', true);
                    setDidPreach(true);
                    const currentNotes = reportEntry?.notas || '';
                    let newNotes = currentNotes
                      .replace(/\{\{precursor_auxiliar:(true|false)\}\}/g, '')
                      .replace(/\{\{rol:.*?\}\}/g, '')
                      .trim();
                    newNotes = `${newNotes} {{precursor_auxiliar:true}} {{rol:${updatedRol}}}`.trim();
                    onReportChange(pName, 'notas', newNotes);
                  }}
                  className="h-9 px-2.5 rounded-lg border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 text-xs font-bold inline-flex items-center gap-1 cursor-pointer hover:bg-amber-100 dark:hover:bg-amber-900/50 transition-colors whitespace-nowrap shrink-0"
                  title="Poner como Precursor Auxiliar"
                >
                  <Star className="w-3.5 h-3.5" />
                  <span>+ Auxiliar</span>
                </button>
              )}

              {!isReadOnly && pioneerRole !== 'Publicador' && (
                <button
                  type="button"
                  onClick={() => {
                    setPioneerRole('Publicador');
                    const updatedRol = handleRoleUpdate(
                      'Publicador',
                      appointment,
                      isMisionero,
                      customConcepts
                    );
                    const currentNotes = reportEntry?.notas || '';
                    let newNotes = currentNotes
                      .replace(/\{\{precursor_auxiliar:(true|false)\}\}/g, '')
                      .replace(/\{\{rol:.*?\}\}/g, '')
                      .trim();
                    newNotes = `${newNotes} {{rol:${updatedRol}}}`.trim();
                    onReportChange(pName, 'notas', newNotes);
                  }}
                  className="h-9 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold inline-flex items-center gap-1 cursor-pointer hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0"
                  title="Pasar a Publicador regular"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>A Publicador</span>
                </button>
              )}
            </div>

            {/* Privileges Checkboxes */}
            <div className="flex items-center gap-1.5 flex-wrap">
              <label
                className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-lg border select-none ${
                  publisherDetails?.genero === 'Mujer' ? 'opacity-45 cursor-default' : 'cursor-pointer'
                } ${
                  appointment === 'Anciano'
                    ? 'bg-blue-50 dark:bg-blue-950/60 border-blue-400 dark:border-blue-700 text-blue-800 dark:text-blue-200'
                    : 'border-slate-300 dark:border-slate-700 bg-slate-100/80 dark:bg-slate-800/60 text-slate-700 dark:text-slate-300'
                }`}
                title={publisherDetails?.genero === 'Mujer' ? 'Solo para varones' : ''}
              >
                <input
                  type="checkbox"
                  checked={appointment === 'Anciano'}
                  disabled={isReadOnly || publisherDetails?.genero === 'Mujer'}
                  onChange={() => handleAppointmentToggle('Anciano')}
                  className="accent-blue-600"
                />
                Anciano
              </label>

              <label
                className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-lg border select-none ${
                  publisherDetails?.genero === 'Mujer' ? 'opacity-45 cursor-default' : 'cursor-pointer'
                } ${
                  appointment === 'Siervo ministerial'
                    ? 'bg-blue-50 dark:bg-blue-950/60 border-blue-400 dark:border-blue-700 text-blue-800 dark:text-blue-200'
                    : 'border-slate-300 dark:border-slate-700 bg-slate-100/80 dark:bg-slate-800/60 text-slate-700 dark:text-slate-300'
                }`}
                title={publisherDetails?.genero === 'Mujer' ? 'Solo para varones' : ''}
              >
                <input
                  type="checkbox"
                  checked={appointment === 'Siervo ministerial'}
                  disabled={isReadOnly || publisherDetails?.genero === 'Mujer'}
                  onChange={() => handleAppointmentToggle('Siervo ministerial')}
                  className="accent-blue-600"
                />
                Siervo min.
              </label>

              <label
                className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-lg border select-none cursor-pointer ${
                  isMisionero
                    ? 'bg-blue-50 dark:bg-blue-950/60 border-blue-400 dark:border-blue-700 text-blue-800 dark:text-blue-200'
                    : 'border-slate-300 dark:border-slate-700 bg-slate-100/80 dark:bg-slate-800/60 text-slate-700 dark:text-slate-300'
                }`}
              >
                <input
                  type="checkbox"
                  checked={isMisionero}
                  disabled={isReadOnly}
                  onChange={handleMisioneroToggle}
                  className="accent-blue-600"
                />
                Misionero
              </label>
            </div>

            {(pioneerRole === 'Precursor Regular' || pioneerRole === 'Precursor Especial') && (
              <div className="flex flex-wrap sm:inline-flex items-center gap-2 w-full sm:w-auto max-w-full min-w-0 bg-slate-100 dark:bg-slate-800/80 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase text-slate-700 dark:text-slate-300 whitespace-nowrap shrink-0">
                  <Sparkles className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                  Inicio precursor:
                </span>
                <input
                  type="month"
                  value={
                    inicioPrecursorMes
                      ? inicioPrecursorMes.includes('-') && inicioPrecursorMes.length >= 7
                        ? inicioPrecursorMes.substring(0, 7)
                        : inicioPrecursorMes
                      : ''
                  }
                  disabled={isReadOnly}
                  onChange={(e) => setInicioPrecursorMes(e.target.value)}
                  className="ds-input h-8 min-h-8 py-1 px-2 text-xs font-semibold w-auto min-w-0 flex-1 sm:flex-initial"
                />
              </div>
            )}
          </div>

          {/* Informe Card */}
          <div className="ds-card p-3 sm:p-4 space-y-3">
            <div className="flex items-center justify-between pb-2.5 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Briefcase className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                <h4 className="m-0 text-sm font-extrabold text-blue-600 dark:text-blue-400">
                  Informe del Mes
                </h4>
                {!isReadOnly && (
                  <button
                    type="button"
                    onClick={() => {
                      setReportLockPin('');
                      setReportLockError('');
                      setReportLockPromptMode(isReportLocked ? 'unlock' : 'lock');
                    }}
                    className="p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    title={isReportLocked ? 'Desbloquear informe' : 'Bloquear informe'}
                  >
                    {isReportLocked ? (
                      <Lock className="w-3.5 h-3.5 text-rose-500" />
                    ) : (
                      <Unlock className="w-3.5 h-3.5" />
                    )}
                  </button>
                )}
              </div>

              <label
                className={`flex items-center gap-2.5 ${
                  isReportReadOnly ? 'cursor-default' : 'cursor-pointer'
                }`}
              >
                <span
                  className={`text-xs font-bold ${
                    hasReport
                      ? 'text-blue-600 dark:text-blue-400'
                      : 'text-slate-400 dark:text-slate-500'
                  }`}
                >
                  {hasReport ? 'Entregado' : 'Sin entregar'}
                </span>
                <div className="relative w-10 h-6">
                  <input
                    type="checkbox"
                    checked={hasReport}
                    onChange={handleToggleActive}
                    disabled={isReportReadOnly}
                    className="sr-only"
                  />
                  <span
                    className={`block w-10 h-6 rounded-full transition-colors ${
                      hasReport ? 'bg-blue-600' : 'bg-slate-300 dark:bg-slate-700'
                    } ${isReportReadOnly ? 'opacity-60' : ''}`}
                  />
                  <span
                    className={`absolute top-1 left-1 w-4 h-4 rounded-full bg-white shadow-sm transition-transform ${
                      hasReport ? 'translate-x-4' : 'translate-x-0'
                    }`}
                  />
                </div>
              </label>
            </div>

            {/* Inline Report Lock / Unlock Form */}
            {reportLockPromptMode && (
              <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 space-y-2">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span>
                    {reportLockPromptMode === 'lock'
                      ? '¿Bloquear registro de este mes?'
                      : 'Ingresar clave para desbloquear informe'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setReportLockPromptMode(null)}
                    className="text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                {reportLockPromptMode === 'unlock' && (
                  <input
                    type="password"
                    autoFocus
                    value={reportLockPin}
                    onChange={(e) => {
                      setReportLockPin(e.target.value);
                      setReportLockError('');
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        if (reportLockPin === '9803') {
                          setIsReportUnlocked(true);
                          setReportLockPromptMode(null);
                        } else {
                          setReportLockError('Clave incorrecta.');
                        }
                      }
                    }}
                    placeholder="Clave de desbloqueo..."
                    className="ds-input min-h-8 py-1.5 text-xs font-mono"
                  />
                )}

                {reportLockError && (
                  <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                    {reportLockError}
                  </p>
                )}

                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setReportLockPromptMode(null)}
                    className="ds-btn-secondary py-1.5 px-3 text-xs cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (reportLockPromptMode === 'lock') {
                        onReportChange(pName, 'locked', true);
                        setIsReportUnlocked(false);
                        setReportLockPromptMode(null);
                      } else if (reportLockPin === '9803') {
                        setIsReportUnlocked(true);
                        setReportLockPromptMode(null);
                      } else {
                        setReportLockError('Clave incorrecta.');
                      }
                    }}
                    className="ds-btn-primary py-1.5 px-3 text-xs cursor-pointer"
                  >
                    {reportLockPromptMode === 'lock' ? 'Bloquear' : 'Desbloquear'}
                  </button>
                </div>
              </div>
            )}

            {hasReport ? (
              <div className="space-y-3.5">
                {isPrecursor && !isPrecursorAuxiliar && totalHours < 1 && (
                  <div className="rounded-xl p-3 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 flex items-center gap-2.5 text-xs text-amber-900 dark:text-amber-200">
                    <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                    <div>
                      <strong>Aviso de Precursor:</strong> Como {pioneerRole}, debe informar{' '}
                      <strong>mínimo 1 hora</strong> o cambiarse a <strong>Publicador</strong>.
                    </div>
                  </div>
                )}

                {isPrecursorAuxiliar && totalHours < 1 && (
                  <div className="rounded-xl p-3 bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 flex items-center gap-2.5 text-xs text-amber-900 dark:text-amber-200">
                    <Sparkles className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                    <div>
                      <strong>Precursor Auxiliar:</strong> Registrado sin obligación de horas por
                      adelantado. Las horas se pueden ingresar luego.
                    </div>
                  </div>
                )}

                <div>
                  <label className="ds-label">
                    Actividad del Mes
                  </label>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (!isReportReadOnly) {
                          onReportChange(pName, 'horas', '');
                          onReportChange(pName, 'horas_especiales', '');
                          onReportChange(pName, 'estudios', '');
                          onReportChange(pName, 'participo', false);
                          setDidPreach(false);
                        }
                      }}
                      className={`flex items-center gap-3 p-2.5 px-3.5 rounded-xl border text-left transition-colors ${
                        isReportReadOnly ? 'cursor-default' : 'cursor-pointer'
                      } ${
                        !didPreach
                          ? 'bg-rose-50 dark:bg-rose-950/50 border-rose-500 text-rose-700 dark:text-rose-200'
                          : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <XCircle
                        className={`w-5 h-5 shrink-0 ${
                          !didPreach ? 'text-rose-600 dark:text-rose-400' : 'text-slate-400'
                        }`}
                      />
                      <div>
                        <div className="text-sm font-bold">No participó</div>
                        <div className="text-xs opacity-80">
                          No tuvo actividad en la predicación este mes
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={handleSinHorasClick}
                      className={`flex items-center gap-3 p-2.5 px-3.5 rounded-xl border text-left transition-colors ${
                        isReportReadOnly ? 'cursor-default' : 'cursor-pointer'
                      } ${
                        sinHorasSelected
                          ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-500 text-emerald-800 dark:text-emerald-200'
                          : isPrecursor && !isPrecursorAuxiliar && didPreach && totalHours < 1
                          ? 'bg-slate-50 dark:bg-slate-800/60 border-dashed border-amber-500 text-slate-800 dark:text-slate-200'
                          : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <CheckCircle2
                        className={`w-5 h-5 shrink-0 ${
                          sinHorasSelected
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : isPrecursor && !isPrecursorAuxiliar && didPreach && totalHours < 1
                            ? 'text-amber-500'
                            : 'text-slate-400'
                        }`}
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-bold">
                            {isPrecursorAuxiliar
                              ? 'Auxiliar (Sin horas aún)'
                              : 'Participó (Sin horas)'}
                          </span>
                          {isPrecursor && !isPrecursorAuxiliar && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                              Solo Publicadores
                            </span>
                          )}
                        </div>
                        <div className="text-xs opacity-80">
                          {isPrecursorAuxiliar
                            ? 'Válido para meses futuros o informes en curso.'
                            : isPrecursor
                            ? 'Precursor requiere horas. Clic para cambiar a Publicador.'
                            : 'Informa participación y cursos bíblicos'}
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        if (!isReportReadOnly) {
                          setDidPreach(true);
                          onReportChange(pName, 'participo', true);
                          if (
                            Number(reportEntry?.horas || 0) === 0 &&
                            Number(reportEntry?.horas_especiales || 0) === 0
                          ) {
                            onReportChange(pName, 'horas', 1);
                          }
                        }
                      }}
                      className={`flex items-center gap-3 p-2.5 px-3.5 rounded-xl border text-left transition-colors ${
                        isReportReadOnly ? 'cursor-default' : 'cursor-pointer'
                      } ${
                        conHorasSelected
                          ? 'bg-blue-50 dark:bg-blue-950/50 border-blue-600 text-blue-800 dark:text-blue-200'
                          : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <Clock
                        className={`w-5 h-5 shrink-0 ${
                          conHorasSelected ? 'text-blue-600 dark:text-blue-400' : 'text-slate-400'
                        }`}
                      />
                      <div>
                        <div className="text-sm font-bold">Participó (Con horas)</div>
                        <div className="text-xs opacity-80">
                          Informa horas dedicadas, participación y cursos
                        </div>
                      </div>
                    </button>
                  </div>
                </div>

                {isPioneerWithoutHours && (
                  <div className="rounded-xl p-3.5 bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700 space-y-2.5">
                    <div className="flex items-center gap-2 text-amber-800 dark:text-amber-200 font-bold text-xs sm:text-sm">
                      <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                      <span>{pioneerRole} debe tener al menos 1 hora</span>
                    </div>
                    <p className="m-0 text-xs text-amber-900/90 dark:text-amber-200/90 leading-relaxed">
                      Está registrado como <strong>{pioneerRole}</strong> y no ha puesto horas.
                      Cambia su estado a <strong>Publicador</strong> o asigna al menos 1 hora.
                    </p>
                    <div className="flex gap-2 flex-wrap">
                      <button
                        type="button"
                        onClick={handleChangeToPublicador}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <User className="w-3.5 h-3.5" />
                        <span>Cambiar a Publicador</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onReportChange(pName, 'horas', 1)}
                        className="px-3 py-1.5 rounded-lg bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Clock className="w-3.5 h-3.5" />
                        <span>Asignar 1 hr</span>
                      </button>
                    </div>
                  </div>
                )}

                {didPreach && (
                  <div className="ds-form-grid">
                    {(Number(reportEntry?.horas || 0) > 0 ||
                      Number(reportEntry?.horas_especiales || 0) > 0 ||
                      pioneerRole.includes('Precursor')) && (
                      <>
                        <div>
                          <label className="ds-label">Horas de Predicación</label>
                          <input
                            type="number"
                            step="0.5"
                            min="0"
                            disabled={isReportReadOnly}
                            value={
                              reportEntry?.horas === 0 ||
                              reportEntry?.horas === '0' ||
                              reportEntry?.horas === ''
                                ? ''
                                : reportEntry?.horas
                            }
                            onChange={(e) => onReportChange(pName, 'horas', e.target.value)}
                            placeholder="0"
                            className="ds-input text-center text-base font-mono tabular-nums font-bold"
                          />
                        </div>
                        <div>
                          <label className="ds-label">Horas Especiales (LDC)</label>
                          <input
                            type="number"
                            step="0.5"
                            min="0"
                            disabled={isReportReadOnly}
                            value={
                              reportEntry?.horas_especiales === 0 ||
                              reportEntry?.horas_especiales === '0' ||
                              reportEntry?.horas_especiales === ''
                                ? ''
                                : reportEntry?.horas_especiales
                            }
                            onChange={(e) =>
                              onReportChange(pName, 'horas_especiales', e.target.value)
                            }
                            placeholder="0"
                            className="ds-input text-center text-base font-mono tabular-nums font-bold"
                          />
                        </div>
                      </>
                    )}
                    <div>
                      <label className="ds-label">Cursos Bíblicos</label>
                      <input
                        type="number"
                        min="0"
                        disabled={isReportReadOnly}
                        value={
                          reportEntry?.estudios === 0 ||
                          reportEntry?.estudios === '0' ||
                          reportEntry?.estudios === ''
                            ? ''
                            : reportEntry?.estudios
                        }
                        onChange={(e) => onReportChange(pName, 'estudios', e.target.value)}
                        placeholder="0"
                        className="ds-input text-center text-base font-mono tabular-nums font-bold"
                      />
                    </div>
                    <div
                      className={
                        Number(reportEntry?.horas || 0) > 0 ||
                        Number(reportEntry?.horas_especiales || 0) > 0 ||
                        pioneerRole.includes('Precursor')
                          ? ''
                          : ''
                      }
                    >
                      <label className="ds-label">Notas / Observaciones</label>
                      <input
                        type="text"
                        disabled={isReportReadOnly}
                        value={cleanNotes(reportEntry?.notas || '')}
                        onChange={(e) => handleNotasChange(e.target.value)}
                        placeholder="Observaciones..."
                        className="ds-input"
                      />
                    </div>
                  </div>
                )}

                {!didPreach && (
                  <div>
                    <label className="ds-label">Notas / Observaciones</label>
                    <input
                      type="text"
                      disabled={isReportReadOnly}
                      value={cleanNotes(reportEntry?.notas || '')}
                      onChange={(e) => handleNotasChange(e.target.value)}
                      placeholder="Observaciones..."
                      className="ds-input"
                    />
                  </div>
                )}

                {didPreach && totalHours > 0 && (
                  <div className="text-right text-xs font-mono tabular-nums font-bold text-blue-700 dark:text-blue-400">
                    Total Horas: {totalHours}
                  </div>
                )}
              </div>
            ) : (
              <div className="py-5 px-4 text-center text-xs text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-dashed border-slate-200 dark:border-slate-700">
                Sin actividad registrada.
              </div>
            )}
          </div>

          {/* Pastoreo Card */}
          <div className="ds-card p-3 sm:p-4 space-y-3">
            <div className="ds-section-title">
              <h4 className="m-0 text-slate-800 dark:text-slate-100 flex items-center gap-2 text-xs font-extrabold">
                <HeartHandshake className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                <span>Pastoreo</span>
              </h4>
              <span
                className={`px-2.5 py-0.5 rounded-md border text-[11px] font-bold uppercase tracking-wide ${visitToneClass}`}
              >
                {visitLabel}
              </span>
            </div>

            <div className="ds-form-grid">
              <div>
                <label className="ds-label">Última Visita</label>
                <input
                  type="date"
                  disabled={isReadOnly}
                  value={visitData.date}
                  onChange={(e) => onVisitChange(pName, 'date', e.target.value)}
                  className="ds-input font-medium"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="ds-label m-0">Apuntes Privados</label>
                  {!isNotesUnlocked ? (
                    <button
                      type="button"
                      onClick={handleOpenNotesSecurity}
                      className="text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Lock className="w-3 h-3" />
                      <span>Desbloquear</span>
                    </button>
                  ) : (
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => {
                          setNotesPwdInput('');
                          setNotesPwdError('');
                          setNotesPwdMode('change');
                        }}
                        className="text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
                      >
                        <KeyRound className="w-3 h-3" />
                        <span>Cambiar</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setIsNotesUnlocked(false);
                          setNotesPwdMode(null);
                        }}
                        className="text-xs font-bold text-slate-500 dark:text-slate-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Unlock className="w-3 h-3" />
                        <span>Ocultar</span>
                      </button>
                    </div>
                  )}
                </div>

                {notesPwdSuccess && (
                  <p className="mb-2 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                    {notesPwdSuccess}
                  </p>
                )}

                {notesPwdMode && (
                  <div className="mb-2.5 p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 space-y-2">
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span>
                        {notesPwdMode === 'create'
                          ? 'Crear clave nueva para apuntes'
                          : notesPwdMode === 'change'
                          ? 'Nueva clave de apuntes'
                          : 'Ingresar clave de apuntes'}
                      </span>
                      <button
                        type="button"
                        onClick={() => setNotesPwdMode(null)}
                        className="text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="flex gap-2">
                      <input
                        type="password"
                        autoFocus
                        value={notesPwdInput}
                        onChange={(e) => {
                          setNotesPwdInput(e.target.value);
                          setNotesPwdError('');
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleSubmitNotesSecurity();
                        }}
                        placeholder="Clave..."
                        className="ds-input min-h-8 py-1.5 text-xs font-mono"
                      />
                      <button
                        type="button"
                        onClick={handleSubmitNotesSecurity}
                        className="ds-btn-primary py-1.5 px-3 text-xs cursor-pointer"
                      >
                        Confirmar
                      </button>
                    </div>
                    {notesPwdError && (
                      <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                        {notesPwdError}
                      </p>
                    )}
                  </div>
                )}

                {!isNotesUnlocked ? (
                  <div className="w-full h-10 px-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 text-xs text-slate-400 italic flex items-center gap-2">
                    <EyeOff className="w-4 h-4" />
                    <span>Contenido oculto</span>
                  </div>
                ) : (
                  <input
                    type="text"
                    disabled={isReadOnly}
                    value={visitData.notes || ''}
                    onChange={(e) => onVisitChange(pName, 'notes', e.target.value)}
                    placeholder="Nota de visita..."
                    className="ds-input"
                  />
                )}
              </div>
            </div>
          </div>

          {/* Conceptos y Estados */}
          <div className="ds-card p-3 sm:p-4 space-y-3">
            <div>
              <div className="ds-section-title mb-1">
                <h4 className="m-0 text-slate-800 dark:text-slate-100 flex items-center gap-2 text-xs font-extrabold">
                  <Tag className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                  <span>Conceptos y Estados de Grupo</span>
                </h4>
              </div>
              <p className="mt-1 mb-0 text-xs text-slate-500 dark:text-slate-400">
                Agrega etiquetas de estado (ej. inactivo, no bautizado, apoyo).
              </p>
            </div>

            <div>
              <label className="ds-label">Sugerencias básicas</label>
              <div className="flex flex-wrap gap-1.5">
                {suggestedConcepts.map((concept) => {
                  const isSelected = customConcepts.includes(concept);
                  return (
                    <button
                      key={concept}
                      type="button"
                      disabled={isReadOnly}
                      onClick={() => {
                        const nextConcepts = isSelected
                          ? customConcepts.filter((c) => c !== concept)
                          : [...customConcepts, concept];
                        setCustomConcepts(nextConcepts);
                        handleRoleUpdate(pioneerRole, appointment, isMisionero, nextConcepts);
                      }}
                      className={`px-2.5 py-1 text-xs rounded-lg border inline-flex items-center gap-1 transition-colors ${
                        isReadOnly ? 'cursor-default' : 'cursor-pointer'
                      } ${
                        isSelected
                          ? 'bg-blue-50 dark:bg-blue-950/60 border-blue-300 dark:border-blue-700 text-blue-700 dark:text-blue-300 font-bold'
                          : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-medium hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      {isSelected ? (
                        <Check className="w-3 h-3" />
                      ) : (
                        <Plus className="w-3 h-3 opacity-60" />
                      )}
                      <span>{concept}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {!isReadOnly && (
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newConceptInput}
                  onChange={(e) => setNewConceptInput(e.target.value)}
                  placeholder="Escribir otro concepto..."
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      const val = newConceptInput.trim();
                      if (val && !customConcepts.includes(val)) {
                        const nextConcepts = [...customConcepts, val];
                        setCustomConcepts(nextConcepts);
                        handleRoleUpdate(pioneerRole, appointment, isMisionero, nextConcepts);
                        setNewConceptInput('');
                      }
                    }
                  }}
                  className="ds-input flex-1 min-h-9 py-1.5 text-xs"
                />
                <button
                  type="button"
                  onClick={() => {
                    const val = newConceptInput.trim();
                    if (val && !customConcepts.includes(val)) {
                      const nextConcepts = [...customConcepts, val];
                      setCustomConcepts(nextConcepts);
                      handleRoleUpdate(pioneerRole, appointment, isMisionero, nextConcepts);
                      setNewConceptInput('');
                    }
                  }}
                  className="ds-btn-primary px-3.5 py-1.5 text-xs cursor-pointer"
                >
                  Agregar
                </button>
              </div>
            )}

            {customConcepts.length > 0 && (
              <div>
                <label className="ds-label">Conceptos asignados</label>
                <div className="flex flex-wrap gap-1.5">
                  {customConcepts.map((c) => (
                    <span
                      key={c}
                      className="inline-flex items-center gap-1.5 text-xs font-bold px-2 py-0.5 rounded-md bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800"
                    >
                      <span>{c}</span>
                      {!isReadOnly && (
                        <button
                          type="button"
                          onClick={() => {
                            const nextConcepts = customConcepts.filter((x) => x !== c);
                            setCustomConcepts(nextConcepts);
                            handleRoleUpdate(pioneerRole, appointment, isMisionero, nextConcepts);
                          }}
                          className="hover:opacity-75 cursor-pointer flex items-center"
                          title="Quitar concepto"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      )}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Datos Personales */}
          <div className="ds-card p-3 sm:p-4 space-y-3">
            <div className="ds-section-title">
              <h4 className="m-0 text-slate-800 dark:text-slate-100 flex items-center gap-2 text-xs font-extrabold">
                <IdCard className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                <span>Datos Personales</span>
              </h4>
            </div>

            <div className="ds-form-grid">
              <div className="ds-form-full">
                <label className="ds-label">
                  Nombre Completo (Oculta el nombre corto)
                </label>
                <input
                  type="text"
                  disabled={isReadOnly}
                  value={nombreCompleto}
                  onChange={(e) => setNombreCompleto(e.target.value)}
                  placeholder="Ej: Aaron Quispe Coronado Lara"
                  className="ds-input"
                />
              </div>

              <div>
                <label className="ds-label">
                  Teléfono Personal
                </label>
                <input
                  type="text"
                  disabled={isReadOnly}
                  value={telefonoPersonal}
                  onChange={(e) => setTelefonoPersonal(e.target.value)}
                  placeholder="Ej: +51 999 999 999"
                  className="ds-input font-mono tabular-nums"
                />
              </div>

              <div>
                <label className="ds-label">
                  Contacto de Emergencia
                </label>
                <input
                  type="text"
                  disabled={isReadOnly}
                  value={contactoEmergencia}
                  onChange={(e) => setContactoEmergencia(e.target.value)}
                  placeholder="Nombre y celular..."
                  className="ds-input"
                />
              </div>

              <div>
                <label className="ds-label">Zona</label>
                <input
                  type="text"
                  disabled={isReadOnly}
                  value={zona}
                  onChange={(e) => setZona(e.target.value)}
                  placeholder="Ej: 1"
                  className="ds-input"
                />
              </div>

              <div>
                <label className="ds-label">UCV</label>
                <input
                  type="text"
                  disabled={isReadOnly}
                  value={ucv}
                  onChange={(e) => setUcv(e.target.value)}
                  placeholder="Ej: A"
                  className="ds-input"
                />
              </div>

              <div className="ds-form-full">
                <label className="ds-label">Lote / Dirección</label>
                <input
                  type="text"
                  disabled={isReadOnly}
                  value={direccion}
                  onChange={(e) => setDireccion(e.target.value)}
                  placeholder="Ej: Lote 14..."
                  className="ds-input"
                />
              </div>
            </div>
          </div>

          {/* Inline Delete Confirmation Panel */}
          {deleteConfirmOpen && !isReadOnly && (
            <div className="ds-card p-4 border-rose-300 dark:border-rose-800 bg-rose-50/70 dark:bg-rose-950/30 space-y-2.5">
              <div className="flex items-center justify-between text-xs font-extrabold text-rose-800 dark:text-rose-200">
                <span>Confirmar eliminación del grupo</span>
                <button
                  type="button"
                  onClick={() => setDeleteConfirmOpen(false)}
                  className="text-rose-500 hover:text-rose-700 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="m-0 text-xs text-rose-700 dark:text-rose-300">
                Ingresa la contraseña de edición para quitar a{' '}
                <strong>{nombreCompleto || pName}</strong> de este grupo.
              </p>
              <div className="flex gap-2">
                <input
                  type="password"
                  autoFocus
                  value={deletePinInput}
                  onChange={(e) => {
                    setDeletePinInput(e.target.value);
                    setDeletePinError('');
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      if (deletePinInput === '9803') {
                        onDelete(member.id, pName);
                        onClose();
                      } else {
                        setDeletePinError('Contraseña incorrecta.');
                      }
                    }
                  }}
                  placeholder="Contraseña de edición..."
                  className="ds-input min-h-8 py-1.5 text-xs font-mono"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (deletePinInput === '9803') {
                      onDelete(member.id, pName);
                      onClose();
                    } else {
                      setDeletePinError('Contraseña incorrecta.');
                    }
                  }}
                  className="px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer shrink-0"
                >
                  Eliminar
                </button>
              </div>
              {deletePinError && (
                <p className="m-0 text-xs font-semibold text-rose-700 dark:text-rose-300">
                  {deletePinError}
                </p>
              )}
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-3.5 sm:px-5 py-2.5 sm:py-3 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2.5 bg-white dark:bg-slate-900 shrink-0 pb-[max(10px,env(safe-area-inset-bottom))]">
          {!isReadOnly && (
            <button
              type="button"
              onClick={() => {
                setDeletePinInput('');
                setDeletePinError('');
                setDeleteConfirmOpen((prev) => !prev);
              }}
              className="w-10 h-10 p-0 rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-900/50 flex items-center justify-center cursor-pointer shrink-0 transition-colors"
              title="Quitar publicador del grupo"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}

          {isReadOnly ? (
            <button
              type="button"
              onClick={onClose}
              className="ds-btn-secondary flex-1 py-2.5 cursor-pointer"
            >
              Cerrar
            </button>
          ) : (
            <button
              type="button"
              onClick={handleAttemptSave}
              className={`flex-1 py-2.5 px-3 rounded-xl font-bold text-xs sm:text-sm text-white flex items-center justify-center gap-1.5 cursor-pointer transition-colors min-w-0 ${
                isPioneerWithoutHours
                  ? 'bg-amber-600 hover:bg-amber-700'
                  : 'bg-blue-600 hover:bg-blue-700'
              }`}
            >
              {isPioneerWithoutHours && <AlertTriangle className="w-4 h-4 shrink-0" />}
              <span className="truncate">
                {isPioneerWithoutHours ? (
                  <>
                    <span className="sm:hidden">Guardar (Falta 1h o Publicador)</span>
                    <span className="hidden sm:inline">Guardar (Requiere horas o Publicador)</span>
                  </>
                ) : (
                  'Guardar'
                )}
              </span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default EditMemberModal;
