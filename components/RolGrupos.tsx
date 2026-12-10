import React, { useState, useEffect, useRef, useMemo } from 'react';
import { supabase } from '../lib/supabase';
import { useCongregation } from '../lib/CongregationContext';
import { 
    Download, 
    Upload, 
    FileDown, 
    Printer, 
    Plus, 
    Minus, 
    RefreshCw, 
    Check, 
    Type,
    Eye,
    ArrowLeft,
    X,
    Settings,
    History,
    ChevronUp,
    ChevronDown,
    AlertTriangle,
    FileSpreadsheet,
    Search,
    Filter,
    ChevronsUpDown,
    ArrowLeftRight,
    ArrowRight,
    Trash2,
    CheckSquare,
    Square,
    ChevronsUp,
    ChevronsDown,
    MapPin,
    ListOrdered,
    ArrowUpDown,
    Users,
    Ban,
    Award,
    Calendar
} from 'lucide-react';
import html2canvas from 'html2canvas';
import html2pdf from 'html2pdf.js';
import { exportRolGruposToExcel } from './congregation/rolGruposExcel';
import {
    GroupRow,
    GroupData,
    RolGruposData,
    SinGrupoExtraItem,
    normalizeString,
    cleanRole,
    displayRole,
    expandRoleToSystem,
    computeRolToMiGrupoDiff,
    applyRolToMiGrupoChanges,
    RolToMiGrupoDiff,
} from './congregation/rolGruposSync';
import RolGruposSyncModal from './congregation/RolGruposSyncModal';
import {
    computeInactiveCandidates,
    resolveLatestReportingMonth,
    normalizePersonName,
} from './congregation/inactivityUtils';

interface RolGruposProps {
    isReadOnly?: boolean;
}

// Default layout matching the shared HTML
const DEFAULT_GROUPS_DATA: GroupData[] = [
    {
        index: 1,
        nombreGrupo: "Grupo 1",
        filas: [
            { n: "1", z: "D", nombre: "Vilchez Floriano", cargo: "ANC/PE" },
            { n: "2", z: "E", nombre: "Pastor Cachucco", cargo: "ANC/PR" },
            { n: "3", z: "G", nombre: "Joseph Chávez", cargo: "SM/PR" },
            { n: "4", z: "E", nombre: "Juana Cachuco", cargo: "PR" },
            { n: "5", z: "E", nombre: "Antonio Cruz", cargo: "Publicador" },
            { n: "6", z: "E", nombre: "Luz Molina", cargo: "Publicador" },
            { n: "7", z: "E", nombre: "Nelma Cruz", cargo: "Publicador" },
            { n: "8", z: "E", nombre: "Rosa Sifuentes", cargo: "PR" },
            { n: "9", z: "E", nombre: "Leonor Cervantes", cargo: "PR" },
            { n: "10", z: "E", nombre: "Silvia Quispe", cargo: "PR" },
            { n: "11", z: "G", nombre: "Yolanda Vilchez", cargo: "P. Especial" },
            { n: "12", z: "G", nombre: "Victoria Huaman", cargo: "Publicador" },
            { n: "13", z: "G", nombre: "Yolanda Ferreyra", cargo: "PA" },
            { n: "14", z: "G", nombre: "Mariluz Navarrete", cargo: "Publicador" },
            { n: "15", z: "G", nombre: "Alberto Quispe", cargo: "Publicador" },
            { n: "16", z: "G", nombre: "Margarita Quispe", cargo: "PR" },
            { n: "17", z: "G", nombre: "Carolina Tafur", cargo: "Publicador" },
            { n: "18", z: "G", nombre: "Mitchel Tafur", cargo: "Publicador" },
            { n: "19", z: "G", nombre: "Clara Ruiz", cargo: "Publicador" },
            { n: "20", z: "", nombre: "", cargo: "" },
            { n: "21", z: "", nombre: "", cargo: "" }
        ]
    },
    {
        index: 2,
        nombreGrupo: "Grupo 2",
        filas: [
            { n: "1", z: "G", nombre: "Mario Figueroa", cargo: "Anciano" },
            { n: "2", z: "G", nombre: "Jorge Flores", cargo: "PR" },
            { n: "3", z: "G", nombre: "Matías Arias", cargo: "Publicador" },
            { n: "4", z: "G", nombre: "Jessica Torres", cargo: "PR" },
            { n: "5", z: "H", nombre: "Damfort Díaz", cargo: "PR" },
            { n: "6", z: "H", nombre: "David Díaz", cargo: "Publicador" },
            { n: "7", z: "H", nombre: "Warren Diaz", cargo: "Publicador" },
            { n: "8", z: "G", nombre: "Cirila Sabedra", cargo: "Publicador" },
            { n: "9", z: "G", nombre: "Juliana Marca", cargo: "Publicador" },
            { n: "10", z: "G", nombre: "Gladys Quispe", cargo: "PR" },
            { n: "11", z: "G", nombre: "Consuelo Pillaca", cargo: "PA" },
            { n: "12", z: "G", nombre: "Dan Figueroa", cargo: "Publicador" },
            { n: "13", z: "G", nombre: "Leonor Figueroa", cargo: "PR" },
            { n: "14", z: "G", nombre: "Azucena Flores", cargo: "Publicador" },
            { n: "15", z: "G", nombre: "Damaris Flores", cargo: "Publicador" },
            { n: "16", z: "G", nombre: "Teresa Flores", cargo: "Publicador" },
            { n: "17", z: "G", nombre: "Herlinda Cuba", cargo: "Publicador" },
            { n: "18", z: "G", nombre: "Angélica García", cargo: "Publicador" },
            { n: "19", z: "", nombre: "", cargo: "" },
            { n: "20", z: "", nombre: "", cargo: "" },
            { n: "21", z: "", nombre: "", cargo: "" }
        ]
    },
    {
        index: 3,
        nombreGrupo: "Grupo 3",
        filas: [
            { n: "1", z: "A", nombre: "Royer Alejandro", cargo: "ANC/PR" },
            { n: "2", z: "G", nombre: "Wilson Becerra", cargo: "SM/PR" },
            { n: "3", z: "G", nombre: "Celeste Becerra", cargo: "Publicador" },
            { n: "4", z: "G", nombre: "Graciela Becerra", cargo: "Publicador" },
            { n: "5", z: "J", nombre: "Edwin Puchoc", cargo: "Publicador" },
            { n: "6", z: "J", nombre: "Rosa Mallma", cargo: "Publicador" },
            { n: "7", z: "G", nombre: "Mayumi Chávez", cargo: "Publicador" },
            { n: "8", z: "G", nombre: "Nora Rosales", cargo: "PR" },
            { n: "9", z: "K", nombre: "Carmen Poma", cargo: "Publicador" },
            { n: "10", z: "K", nombre: "Hector Poma", cargo: "PR" },
            { n: "11", z: "J", nombre: "Jhonatan de la Cruz", cargo: "Publicador" },
            { n: "12", z: "J", nombre: "Leydi de la Cruz", cargo: "Publicador" },
            { n: "13", z: "J", nombre: "Rocío de la Cruz", cargo: "Publicador" },
            { n: "14", z: "K", nombre: "Alicia Bautista", cargo: "PR" },
            { n: "15", z: "K", nombre: "Isaias Bautista", cargo: "Publicador" },
            { n: "16", z: "G", nombre: "Vicente Davila", cargo: "Publicador" },
            { n: "17", z: "G", nombre: "Dina Pinto", cargo: "Publicador" },
            { n: "18", z: "G", nombre: "Giovanna Pomalazo", cargo: "PR" },
            { n: "19", z: "K", nombre: "Nelida Carhuaz", cargo: "Publicador" },
            { n: "20", z: "", nombre: "", cargo: "" },
            { n: "21", z: "", nombre: "", cargo: "" }
        ]
    },
    {
        index: 4,
        nombreGrupo: "Grupo 4",
        filas: [
            { n: "1", z: "CH", nombre: "Gabino Huamanyalli", cargo: "ANC/PR" },
            { n: "2", z: "K", nombre: "Luis Quispe", cargo: "SM" },
            { n: "3", z: "K", nombre: "Aúrea Ccahuna", cargo: "Publicador" },
            { n: "4", z: "CH", nombre: "Day Huamanyalli", cargo: "PR" },
            { n: "5", z: "K", nombre: "Indira Quispe", cargo: "PR" },
            { n: "6", z: "K", nombre: "Aaron Quispe", cargo: "PA" },
            { n: "7", z: "K", nombre: "Abel Quispe", cargo: "Publicador" },
            { n: "8", z: "K", nombre: "Alexander Quispe", cargo: "PR" },
            { n: "9", z: "J", nombre: "Maria Torres", cargo: "Publicador" },
            { n: "10", z: "J", nombre: "Misael Torres", cargo: "Publicador" },
            { n: "11", z: "J", nombre: "Oswaldo Torres", cargo: "PA" },
            { n: "12", z: "J", nombre: "Egeguren Nieto", cargo: "Publicador" },
            { n: "13", z: "J", nombre: "Norma Nieto", cargo: "Publicador" },
            { n: "14", z: "J", nombre: "Maribel Mozombite", cargo: "Publicador" },
            { n: "15", z: "J", nombre: "Mileyka Galvez", cargo: "Publicador" },
            { n: "16", z: "K", nombre: "Yajaira Lobo", cargo: "PA" },
            { n: "17", z: "K", nombre: "Andrea Bartolo", cargo: "PA" },
            { n: "18", z: "K", nombre: "Cielo Lobo", cargo: "PA" },
            { n: "19", z: "K", nombre: "Nicol Bartolo", cargo: "PA" },
            { n: "20", z: "K", nombre: "Rosario Quiroz", cargo: "PA" },
            { n: "21", z: "", nombre: "", cargo: "" }
        ]
    },
    {
        index: 5,
        nombreGrupo: "Grupo 5",
        filas: [
            { n: "1", z: "J", nombre: "Cárdenas Galindo", cargo: "ANC" },
            { n: "2", z: "G", nombre: "Mario Parco", cargo: "SM/PR" },
            { n: "3", z: "G", nombre: "Eduardo Parco", cargo: "Publicador" },
            { n: "4", z: "J", nombre: "Marleni Cárdenas", cargo: "Publicador" },
            { n: "5", z: "K", nombre: "Anderson Custodio", cargo: "Publicador" },
            { n: "6", z: "K", nombre: "Deysi Custodio", cargo: "Publicador" },
            { n: "7", z: "K", nombre: "Edy Elescano", cargo: "PR" },
            { n: "8", z: "J", nombre: "Milagros Palma", cargo: "Publicador" },
            { n: "9", z: "K", nombre: "Damian Paytan", cargo: "Publicador" },
            { n: "10", z: "K", nombre: "Magaly Huamán", cargo: "PA" },
            { n: "11", z: "K", nombre: "Thalía Ayala", cargo: "Publicador" },
            { n: "12", z: "K", nombre: "Melani Torres", cargo: "Publicador" },
            { n: "13", z: "K", nombre: "Adrián Torres", cargo: "PR" },
            { n: "14", z: "K", nombre: "André Torres", cargo: "Publicador" },
            { n: "15", z: "K", nombre: "Cinthia Torres", cargo: "Publicador" },
            { n: "16", z: "G", nombre: "Elsa Regalado", cargo: "PR" },
            { n: "17", z: "K", nombre: "Camila Córdova", cargo: "Publicador" },
            { n: "18", z: "K", nombre: "Mishelly Córdova", cargo: "Publicador" },
            { n: "19", z: "K", nombre: "Ruth Sabino", cargo: "Publicador" },
            { n: "20", z: "", nombre: "", cargo: "" },
            { n: "21", z: "", nombre: "", cargo: "" }
        ]
    },
    {
        index: 6,
        nombreGrupo: "Grupo 6",
        filas: [
            { n: "1", z: "V", nombre: "Bill Huayllas", cargo: "ANC" },
            { n: "2", z: "G", nombre: "Daniel Tafur", cargo: "SM/PR" },
            { n: "3", z: "J", nombre: "María Saavedra", cargo: "Publicador" },
            { n: "4", z: "J", nombre: "Saavedra Pedro", cargo: "SM" },
            { n: "5", z: "V", nombre: "Yadira Huayllas", cargo: "PR" },
            { n: "6", z: "K", nombre: "Vidal Rosales", cargo: "PA" },
            { n: "7", z: "K", nombre: "Yolanda Cárdenas", cargo: "Publicador" },
            { n: "8", z: "R", nombre: "Beatriz Anchirayco", cargo: "Publicador" },
            { n: "9", z: "R", nombre: "Cajas Hanz", cargo: "Publicador" },
            { n: "10", z: "R", nombre: "Cajas Mercurio", cargo: "Publicador" },
            { n: "11", z: "R", nombre: "Elidora Cajas", cargo: "Publicador" },
            { n: "12", z: "R", nombre: "Hermelinda Cajas", cargo: "PR" },
            { n: "13", z: "R", nombre: "Jhon Zelaya", cargo: "Publicador" },
            { n: "14", z: "R", nombre: "Julia Pielago", cargo: "PR" },
            { n: "15", z: "R", nombre: "Marcelo Anchirayco", cargo: "Publicador" },
            { n: "16", z: "R", nombre: "Nari Soria", cargo: "Publicador" },
            { n: "17", z: "X", nombre: "Stefany Vallejos", cargo: "PR" },
            { n: "18", z: "X", nombre: "Carolina Casillas", cargo: "Publicador" },
            { n: "19", z: "E", nombre: "Jhon Huayllas", cargo: "Publicador" },
            { n: "20", z: "G", nombre: "Eduardo Navarrete", cargo: "PR" },
            { n: "21", z: "G", nombre: "Giereth Tafur", cargo: "Publicador" }
        ]
    }
];

const formatZoneAbbr = (z?: string): string => {
    const clean = (z || '').trim().toUpperCase();
    if (!clean) return '';
    if (clean.length <= 3) return clean;
    const words = clean.split(/[\s\-_]+/).filter(Boolean);
    if (words.length >= 2) {
        const initials = words.map(w => w[0]).join('').slice(0, 3);
        if (initials.length >= 2) return initials;
    }
    return clean.slice(0, 3);
};

const getRoleCellStyles = (roleStr: string, nameStr: string): React.CSSProperties => {
    if (!nameStr || !nameStr.trim()) {
        return {
            backgroundColor: '#ffffff',
            color: '#1e293b',
            textAlign: 'center',
        };
    }
    const r = roleStr.trim().toUpperCase();
    if (r === 'ANC' || r.startsWith('ANC/') || r.includes('/ANC') || r.includes('ANC')) {
        return {
            backgroundColor: '#eff6ff', // light blue
            color: '#1e3a8a',          // dark blue font
            textAlign: 'center',
            fontWeight: 'bold',
        };
    }
    if (r === 'SM' || r.startsWith('SM/') || r.includes('/SM') || r.includes('SM')) {
        return {
            backgroundColor: '#f0fdf4', // light green
            color: '#166534',          // dark green font
            textAlign: 'center',
            fontWeight: 'bold',
        };
    }
    if (r === 'PR' || r === 'PA' || r === 'PE' || r === 'P.REGULAR' || r === 'P.AUXILIAR' || r === 'P.ESPECIAL' || r.includes('PR') || r.includes('PA') || r.includes('PE')) {
        return {
            backgroundColor: '#fdf4ff', // light purple/fuchsia
            color: '#701a75',          // purple/fuchsia font
            textAlign: 'center',
            fontWeight: 'bold',
        };
    }
    if (r === 'PUB' || r === 'PUBLICADOR') {
        return {
            backgroundColor: '#ffffff',
            color: '#1e293b',          // standard dark slate
            textAlign: 'center',
            fontWeight: 'semibold',
        };
    }
    // Default fallback
    return {
        backgroundColor: '#ffffff',
        color: '#1e293b',
        textAlign: 'center',
    };
};

const RolGrupos: React.FC<RolGruposProps> = ({ isReadOnly = false }) => {
    const { currentCongregation } = useCongregation();
    const congregationId = currentCongregation?.id || 0;

    // Local states
    const [titulo, setTitulo] = useState("Rol de Grupos de Predicación");
    const [subtitulo, setSubtitulo] = useState(currentCongregation?.name || "Congregación 15 de Julio");
    const [fontSize, setFontSize] = useState(10);
    const [titleFontSize, setTitleFontSize] = useState(18);
    const [subtitleFontSize, setSubtitleFontSize] = useState(11);
    const [groupFontSizes, setGroupFontSizes] = useState<number[]>([10, 10, 10, 10, 10, 10]);
    const [grupos, setGrupos] = useState<GroupData[]>(DEFAULT_GROUPS_DATA);

    const [isSaving, setIsSaving] = useState(false);
    const [isPrintPreview, setIsPrintPreview] = useState(false);

    // Custom layout settings
    const [pageMargin, setPageMargin] = useState(10); // margin in mm
    const [rowPadding, setRowPadding] = useState(3); // row padding in px (default 3px as a healthy starting point)
    const [groupGap, setGroupGap] = useState(12); // gap in px between cards

    // If print preview is active, we treat editing functions and UI elements as readOnly to avoid showing controls or focusing cells.
    const isEffectiveReadOnly = isReadOnly || isPrintPreview;
    const [isSyncing, setIsSyncing] = useState(false);
    const [showSuccessBadge, setShowSuccessBadge] = useState(false);
    const [tursoSyncStatus, setTursoSyncStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
    const fileInputRef = useRef<HTMLInputElement>(null);
    const tursoDebounceRef = useRef<any>(null);

    // Two-way sync modal state (Rol de Grupos -> Mi Grupo)
    const [showSyncToMiGrupoModal, setShowSyncToMiGrupoModal] = useState(false);
    const [syncDiffLoading, setSyncDiffLoading] = useState(false);
    const [syncApplying, setSyncApplying] = useState(false);
    const [syncLoadError, setSyncLoadError] = useState<string | null>(null);
    const [syncDiff, setSyncDiff] = useState<RolToMiGrupoDiff | null>(null);

    // Modal batch-selection state (inside "Mover varios" tab of row/group menu)
    const [pickerTab, setPickerTab] = useState<'single' | 'batch'>('single');
    const [pickerBatchKeys, setPickerBatchKeys] = useState<string[]>([]);
    const lastBatchRowRef = useRef<string | null>(null);
    const [pickerBatchTargetGrpIdx, setPickerBatchTargetGrpIdx] = useState<number>(1);
    const [sinGrupoExtras, setSinGrupoExtras] = useState<Record<string, SinGrupoExtraItem>>({});

    // Inline quick zone popover state
    const [activeZoneCell, setActiveZoneCell] = useState<{ grpIdx: number; rIdx: number } | null>(null);

    const [showHistoryModal, setShowHistoryModal] = useState(false);
    const [historyList, setHistoryList] = useState<any[]>([]);
    const [toastMessage, setToastMessage] = useState<{ text: string; type: 'success' | 'error' | 'info' } | null>(null);
    const [confirmAction, setConfirmAction] = useState<{ title: string; message: string; onConfirm: () => void } | null>(null);

    const showToast = (text: string, type: 'success' | 'error' | 'info' = 'info') => {
        setToastMessage({ text, type });
        setTimeout(() => setToastMessage(null), 4000);
    };

    const saveHistorySnapshot = (description: string, dataToSave: any) => {
        if (!congregationId) return;
        const historyKey = `rol_grupos_history_${congregationId}`;
        try {
            const historySaved = localStorage.getItem(historyKey);
            let history: any[] = historySaved ? JSON.parse(historySaved) : [];
            history.unshift({
                timestamp: Date.now(),
                description,
                data: dataToSave
            });
            if (history.length > 20) history = history.slice(0, 20); // Keep max 20 versions locally
            localStorage.setItem(historyKey, JSON.stringify(history));
            setHistoryList(history);
        } catch(e) {
            console.error("Failed to save history snapshot", e);
        }
    };

    const loadHistory = () => {
        if (!congregationId) return;
        const historyKey = `rol_grupos_history_${congregationId}`;
        const saved = localStorage.getItem(historyKey);
        if (saved) {
            try {
                setHistoryList(JSON.parse(saved));
            } catch (e) {}
        }
    };

    useEffect(() => {
        if (showHistoryModal) {
            loadHistory();
        }
    }, [showHistoryModal, congregationId]);

    // States for publisher autocomplete search & filterable picker
    const [activeCell, setActiveCell] = useState<{ grpIdx: number; rIdx: number } | null>(null);
    const [searchQuery, setSearchQuery] = useState("");
    const [autocompleteList, setAutocompleteList] = useState<{
        nombre: string;
        z: string;
        cargo: string;
        pubId?: number;
        rawDireccion?: string;
        isInactiveGroup?: boolean;
        inactivoStatus?: 'inactivo' | 'candidato' | null;
        inactiveMonths?: number;
        inactiveTooltip?: string;
    }[]>([]);

    // View filters & quick name-change controls
    const [filterSearch, setFilterSearch] = useState("");
    const [filterGroup, setFilterGroup] = useState<string>("all");
    const [filterRole, setFilterRole] = useState<string>("all");
    const [filterZone, setFilterZone] = useState<string>("all");
    const [showFiltersPanel, setShowFiltersPanel] = useState<boolean>(false);
    const [isFilterPickerMode, setIsFilterPickerMode] = useState<boolean>(() =>
        typeof window !== 'undefined' ? window.innerWidth < 640 : false
    );
    const [showLayoutSettings, setShowLayoutSettings] = useState<boolean>(false);

    // Filterable publisher picker modal state
    const [pickerTarget, setPickerTarget] = useState<{ grpIdx: number; rIdx: number } | null>(null);
    const [pickerSearch, setPickerSearch] = useState("");
    const [pickerGroupFilter, setPickerGroupFilter] = useState<string>("all");
    const [pickerRoleFilter, setPickerRoleFilter] = useState<string>("all");
    const [pickerZoneFilter, setPickerZoneFilter] = useState<string>("all");
    const [manualName, setManualName] = useState("");
    const [manualZ, setManualZ] = useState("");
    const [manualCargo, setManualCargo] = useState("PUB");
    const [manualTargetGrpIdx, setManualTargetGrpIdx] = useState<number>(1);

    // Direct address editor state (connects ONLY address field directly with Mi Grupo / publicadores)
    const [addrEditTarget, setAddrEditTarget] = useState<{
        nombre: string;
        pubId?: number;
        fallbackZ: string;
    } | null>(null);
    const [addrLoading, setAddrLoading] = useState(false);
    const [addrSaving, setAddrSaving] = useState(false);
    const [addrNotFound, setAddrNotFound] = useState(false);
    const [addrZona, setAddrZona] = useState("");
    const [addrUcv, setAddrUcv] = useState("");
    const [addrLote, setAddrLote] = useState("");

    // Direct role + effective date editor state (connects directly with Mi Grupo / publicadores / miembros_grupo)
    const [roleEditTarget, setRoleEditTarget] = useState<{
        nombre: string;
        pubId?: number;
        memberId?: number;
        grupoId?: number;
        genero?: string;
        originalSystemRole: string;
        originalAppointment: 'None' | 'Anciano' | 'Siervo ministerial';
        originalService: 'Publicador' | 'Precursor Auxiliar' | 'Precursor Regular' | 'Precursor Especial';
        existingInicioPrecursorMes: string;
        existingFechaNombramiento: string;
    } | null>(null);
    const [roleLoading, setRoleLoading] = useState(false);
    const [roleSaving, setRoleSaving] = useState(false);
    const [roleNotFound, setRoleNotFound] = useState(false);
    const [roleService, setRoleService] = useState<'Publicador' | 'Precursor Auxiliar' | 'Precursor Regular' | 'Precursor Especial'>('Publicador');
    const [roleAppointment, setRoleAppointment] = useState<'None' | 'Anciano' | 'Siervo ministerial'>('None');
    const [roleMisionero, setRoleMisionero] = useState(false);
    const [roleCustomConcepts, setRoleCustomConcepts] = useState<string[]>([]);
    const [roleEffectiveDate, setRoleEffectiveDate] = useState(() => new Date().toISOString().slice(0, 10));
    const [roleInicioPrecursorMes, setRoleInicioPrecursorMes] = useState("");
    const [roleFechaNombramiento, setRoleFechaNombramiento] = useState("");

    const filteredSuggestions = useMemo(() => {
        const query = searchQuery ? normalizeString(searchQuery).trim() : '';
        if (!query) return [];
        return autocompleteList.filter(item => {
            const normalizedName = normalizeString(item.nombre || '');
            return normalizedName.includes(query);
        }).slice(0, 8);
    }, [searchQuery, autocompleteList]);

    const matchesRoleFilter = (cargo: string, nombre: string, roleFilterVal: string): boolean => {
        if (roleFilterVal === 'all') return true;
        if (!nombre || !nombre.trim()) return false;
        const r = displayRole(cargo, nombre).toUpperCase();
        if (roleFilterVal === 'ANC') return r.includes('ANC');
        if (roleFilterVal === 'SM') return r.includes('SM');
        if (roleFilterVal === 'PR') return r.includes('PR');
        if (roleFilterVal === 'PA') return r.includes('PA');
        if (roleFilterVal === 'PE') return r.includes('PE');
        if (roleFilterVal === 'PUB') return r === 'PUB' || r === 'PUBLICADOR';
        return true;
    };

    const availableZones = useMemo(() => {
        const zoneSet = new Set<string>();
        grupos.forEach(g => {
            g.filas.forEach(r => {
                if (r.z && r.z.trim()) zoneSet.add(r.z.trim().toUpperCase());
            });
        });
        autocompleteList.forEach(item => {
            if (item.z && item.z.trim()) zoneSet.add(item.z.trim().toUpperCase());
        });
        return Array.from(zoneSet).sort((a, b) => a.localeCompare(b, 'es'));
    }, [grupos, autocompleteList]);

    const allKnownPublishers = useMemo(() => {
        type AssignmentInfo = { grpIdx: number; groupName: string; rIdx: number; n: string };
        type KnownPub = {
            nombre: string;
            z: string;
            cargo: string;
            assignments: AssignmentInfo[];
            inactivoStatus: 'inactivo' | 'candidato' | null;
            inactiveMonths?: number;
            inactiveTooltip?: string;
            offSheetTarget: 'sin_grupo' | 'inactivos' | null;
        };
        const map = new Map<string, KnownPub>();

        autocompleteList.forEach(item => {
            const cleanName = (item.nombre || '').trim();
            if (!cleanName) return;
            const key = normalizeString(cleanName);
            if (!map.has(key)) {
                map.set(key, {
                    nombre: cleanName,
                    z: (item.z || '').trim(),
                    cargo: item.isInactiveGroup || item.inactivoStatus === 'inactivo' ? 'Inactivo' : cleanRole(item.cargo || 'Publicador'),
                    assignments: [],
                    inactivoStatus: item.inactivoStatus || null,
                    inactiveMonths: item.inactiveMonths,
                    inactiveTooltip: item.inactiveTooltip,
                    offSheetTarget: item.isInactiveGroup || item.inactivoStatus === 'inactivo' ? 'inactivos' : 'sin_grupo',
                });
            }
        });

        grupos.forEach(grp => {
            grp.filas.forEach((row, rIdx) => {
                const cleanName = (row.nombre || '').trim();
                if (!cleanName) return;
                const key = normalizeString(cleanName);
                const existing = map.get(key);
                const assignment: AssignmentInfo = {
                    grpIdx: grp.index,
                    groupName: grp.nombreGrupo || `Grupo ${grp.index}`,
                    rIdx,
                    n: row.n || String(rIdx + 1),
                };
                if (existing) {
                    if (!existing.z && row.z) existing.z = row.z.trim();
                    if ((!existing.cargo || existing.cargo === 'PUB') && row.cargo) existing.cargo = cleanRole(row.cargo);
                    existing.assignments.push(assignment);
                    existing.offSheetTarget = null;
                } else {
                    map.set(key, {
                        nombre: cleanName,
                        z: (row.z || '').trim(),
                        cargo: cleanRole(row.cargo || 'PUB'),
                        assignments: [assignment],
                        inactivoStatus: null,
                        offSheetTarget: null,
                    });
                }
            });
        });

        const sinGrupoEntries = Object.entries(sinGrupoExtras) as [string, SinGrupoExtraItem][];
        sinGrupoEntries.forEach(([normKey, extra]) => {
            if (!extra) return;
            const existing = map.get(normKey);
            if (existing) {
                if (existing.assignments.length === 0) {
                    if (extra.z !== undefined) existing.z = extra.z.trim();
                    if (extra.cargo) existing.cargo = cleanRole(extra.cargo);
                    if (extra.targetGroup === 'inactivos') {
                        existing.offSheetTarget = 'inactivos';
                        existing.inactivoStatus = 'inactivo';
                    } else if (extra.targetGroup === 'sin_grupo') {
                        existing.offSheetTarget = 'sin_grupo';
                    }
                }
            } else if (extra.nombre && extra.nombre.trim()) {
                const isDraftInactive = extra.targetGroup === 'inactivos';
                map.set(normKey, {
                    nombre: extra.nombre.trim(),
                    z: (extra.z || '').trim(),
                    cargo: cleanRole(extra.cargo || 'PUB'),
                    assignments: [],
                    inactivoStatus: isDraftInactive ? 'inactivo' : null,
                    offSheetTarget: isDraftInactive ? 'inactivos' : 'sin_grupo',
                });
            }
        });

        return Array.from(map.values()).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
    }, [autocompleteList, grupos, sinGrupoExtras]);

    const inactiveStatusByName = useMemo(() => {
        const m = new Map<string, { status: 'inactivo' | 'candidato'; months?: number; tooltip?: string }>();
        allKnownPublishers.forEach(p => {
            if (p.inactivoStatus) {
                m.set(normalizeString(p.nombre), {
                    status: p.inactivoStatus,
                    months: p.inactiveMonths,
                    tooltip: p.inactiveTooltip,
                });
            }
        });
        return m;
    }, [allKnownPublishers]);

    const unassignedPublishers = useMemo(() => {
        return allKnownPublishers.filter(pub => pub.assignments.length === 0 && pub.offSheetTarget !== 'inactivos');
    }, [allKnownPublishers]);

    const offSheetInactivePublishers = useMemo(() => {
        return allKnownPublishers.filter(pub => pub.assignments.length === 0 && pub.offSheetTarget === 'inactivos');
    }, [allKnownPublishers]);

    const unassignedCount = unassignedPublishers.length;

    const inactivesAndCandidatesCount = useMemo(() => {
        return allKnownPublishers.filter(
            pub => pub.inactivoStatus === 'inactivo' || pub.inactivoStatus === 'candidato' || pub.offSheetTarget === 'inactivos'
        ).length;
    }, [allKnownPublishers]);

    const pickerFilteredPublishers = useMemo(() => {
        const q = normalizeString(pickerSearch.trim());
        return allKnownPublishers.filter(pub => {
            if (q && !normalizeString(pub.nombre).includes(q)) return false;
            if (pickerGroupFilter === 'unassigned') {
                if (pub.assignments.length > 0 || pub.offSheetTarget === 'inactivos') return false;
            } else if (pickerGroupFilter === 'inactives') {
                if (pub.inactivoStatus !== 'inactivo' && pub.inactivoStatus !== 'candidato' && pub.offSheetTarget !== 'inactivos') {
                    return false;
                }
            } else if (pickerGroupFilter !== 'all') {
                const targetGrp = Number(pickerGroupFilter);
                if (!pub.assignments.some(a => a.grpIdx === targetGrp)) return false;
            }
            if (!matchesRoleFilter(pub.cargo, pub.nombre, pickerRoleFilter)) return false;
            if (pickerZoneFilter !== 'all' && pub.z.trim().toUpperCase() !== pickerZoneFilter) return false;
            return true;
        });
    }, [allKnownPublishers, pickerSearch, pickerGroupFilter, pickerRoleFilter, pickerZoneFilter]);

    const hasActiveViewFilters = Boolean(
        filterSearch.trim() || filterGroup !== 'all' || filterRole !== 'all' || filterZone !== 'all'
    );

    const [isSavingPNG, setIsSavingPNG] = useState(false);
    const [isExportingExcel, setIsExportingExcel] = useState(false);

    useEffect(() => {
        if (isSavingPNG) {
            const timer = setTimeout(() => {
                const element = document.getElementById('printSheet');
                if (!element) {
                    setIsSavingPNG(false);
                    return;
                }

                // Capture current scroll positions to restore later
                const currentScrollX = window.scrollX;
                const currentScrollY = window.scrollY;

                // Scroll to top-left to avoid displacement and blank offsets in html2canvas rendering
                window.scrollTo(0, 0);

                html2canvas(element, {
                    scale: 2, // High quality, low memory config
                    useCORS: true,
                    logging: false
                }).then((canvas: HTMLCanvasElement) => {
                    const link = document.createElement('a');
                    link.download = `${titulo.replace(/\s+/g, '_')}_${subtitulo.replace(/\s+/g, '_')}.png`;
                    link.href = canvas.toDataURL('image/png');
                    link.click();
                    setIsSavingPNG(false);
                    window.scrollTo(currentScrollX, currentScrollY);
                }).catch((err: any) => {
                    console.error("PNG generation err:", err);
                    setIsSavingPNG(false);
                    window.scrollTo(currentScrollX, currentScrollY);
                });
            }, 500);
            return () => clearTimeout(timer);
        }
    }, [isSavingPNG, titulo, subtitulo]);

    useEffect(() => {
        if (isSaving) {
            const timer = setTimeout(() => {
                const element = document.getElementById('printSheet');
                if (!element) {
                    setIsSaving(false);
                    return;
                }

                // Capture current scroll positions to restore later
                const currentScrollX = window.scrollX;
                const currentScrollY = window.scrollY;

                // Scroll to top-left to avoid displacement and blank offsets in html2canvas rendering
                window.scrollTo(0, 0);

                const options = {
                    margin:       0, // Zero margins as requested!
                    filename:     `${titulo.replace(/\s+/g, '_')}_${subtitulo.replace(/\s+/g, '_')}.pdf`,
                    image:        { type: 'jpeg' as const, quality: 1.0 },
                    html2canvas:  { 
                        scale: 2, // High quality, low memory config
                        useCORS: true,
                        logging: false
                    },
                    jsPDF:        { unit: 'mm' as const, format: 'a4' as const, orientation: 'portrait' as const }
                };

                html2pdf().set(options).from(element).save().then(() => {
                    setIsSaving(false);
                    window.scrollTo(currentScrollX, currentScrollY);
                }).catch((err: any) => {
                    console.error("PDF generation err:", err);
                    setIsSaving(false);
                    window.scrollTo(currentScrollX, currentScrollY);
                });
            }, 500); // 500ms allows layout reflow and rendering to take complete effect
            return () => clearTimeout(timer);
        }
    }, [isSaving, titulo, subtitulo]);

    // Load autocomplete publishers database & inactivity status (extracted so Mi Grupo sync can refresh it)
    const loadAutocompleteData = async () => {
        if (!congregationId) return;
        try {
            // 1. Fetch groups with names to identify Inactivos and Sacado groups
            const { data: dbGroups } = await supabase
                .from('grupos')
                .select('id, nombre')
                .eq('congregation_id', congregationId);

            const allDbGroups = (dbGroups || []).map((g: any) => ({ id: Number(g.id), nombre: String(g.nombre || '') }));
            const inactiveGroupIds = new Set(allDbGroups.filter(g => /inactiv/i.test(g.nombre)).map(g => g.id));
            const sacadoGroupIds = new Set(allDbGroups.filter(g => /sacad/i.test(g.nombre)).map(g => g.id));
            const groupIds = allDbGroups.map(g => g.id);

            let dbMembers: any[] = [];
            if (groupIds.length > 0) {
                const { data: memFull, error: memErr } = await supabase
                    .from('miembros_grupo')
                    .select('id, grupo_id, publicador_nombre, rol, created_at')
                    .in('grupo_id', groupIds);
                if (!memErr && memFull) {
                    dbMembers = memFull;
                } else {
                    const { data: memBasic } = await supabase
                        .from('miembros_grupo')
                        .select('id, grupo_id, publicador_nombre, rol')
                        .in('grupo_id', groupIds);
                    dbMembers = memBasic || [];
                }
            }

            // 2. Fetch all congregation publishers (including Sin grupo) for autocomplete, zones, roles, aliases & created_at
            let dbPublishers: any[] = [];
            const { data: fullPubs, error: fullPubsErr } = await supabase
                .from('publicadores')
                .select('id, nombre, nombre_completo, direccion, rol, clasificacion_vmt, created_at')
                .eq('congregation_id', congregationId);

            if (!fullPubsErr && fullPubs) {
                dbPublishers = fullPubs;
            } else {
                const { data: midPubs, error: midPubsErr } = await supabase
                    .from('publicadores')
                    .select('id, nombre, nombre_completo, direccion, rol, clasificacion_vmt')
                    .eq('congregation_id', congregationId);
                if (!midPubsErr && midPubs) {
                    dbPublishers = midPubs;
                } else {
                    const { data: basicPubs } = await supabase
                        .from('publicadores')
                        .select('id, nombre, direccion, rol, clasificacion_vmt')
                        .eq('congregation_id', congregationId);
                    dbPublishers = basicPubs || [];
                }
            }

            // 3. Compute accurate 6-month inactive candidates using shared utility
            const candidateMap = new Map<string, { consecutiveMonths: number; tooltip: string; isAlreadyInInactiveGroup: boolean }>();
            try {
                const targetMonth = await resolveLatestReportingMonth(congregationId);
                const cands = await computeInactiveCandidates({
                    congregationId,
                    targetMonth,
                    groups: allDbGroups,
                    members: dbMembers,
                    masterPublishers: dbPublishers,
                });
                cands.forEach(c => {
                    const key = normalizePersonName(c.publisherName);
                    const histStr = c.history
                        .map(h => `${h.month}: ${h.participated ? 'OK' : h.reason}`)
                        .join(' · ');
                    candidateMap.set(key, {
                        consecutiveMonths: c.consecutiveMonths,
                        tooltip: `${c.consecutiveMonths} meses sin predicar hasta ${targetMonth} (${histStr})`,
                        isAlreadyInInactiveGroup: c.isAlreadyInInactiveGroup,
                    });
                });
            } catch (inactErr) {
                console.warn('Could not load inactive candidate statuses for Rol de Grupos:', inactErr);
            }

            const getZone = (addressStr: string) => {
                if (!addressStr) return "";
                const match = addressStr.match(/\{\{zona:(.*?)\}\}/);
                return match ? match[1] : "";
            };

            const abbreviateRole = (roleStr: string) => {
                if (!roleStr) return "Publicador";
                
                const roles = roleStr.split(',').map(r => r.trim());
                const outputRoles: string[] = [];
                
                for (let r of roles) {
                    const lowerR = r.toLowerCase();
                    if (
                        lowerR === "eximido de meta" ||
                        lowerR === "eximido de metas" ||
                        lowerR === "eximido de horas" ||
                        lowerR === "eximido de hora" ||
                        lowerR === "eximida de meta" ||
                        lowerR === "eximida de metas" ||
                        lowerR === "eximida de horas" ||
                        lowerR === "eximida de hora"
                    ) {
                        continue;
                    }
                    
                    if (lowerR === "precursor regular" || lowerR === "p. regular" || lowerR === "pr") {
                        outputRoles.push("PR");
                    } else if (lowerR === "precursor auxiliar" || lowerR === "p. auxiliar" || lowerR === "pa") {
                        outputRoles.push("PA");
                    } else if (lowerR === "precursor especial" || lowerR === "p. especial" || lowerR === "pe") {
                        outputRoles.push("PE");
                    } else if (lowerR === "anciano" || lowerR === "anc") {
                        outputRoles.push("ANC");
                    } else if (lowerR === "siervo ministerial" || lowerR === "siervo de ministerio" || lowerR === "sm" || lowerR === "siervo") {
                        outputRoles.push("SM");
                    } else {
                        outputRoles.push(r);
                    }
                }
                
                if (outputRoles.length === 0) return "Publicador";
                return outputRoles.join(', ');
            };

            const list: {
                nombre: string;
                z: string;
                cargo: string;
                pubId?: number;
                rawDireccion?: string;
                isInactiveGroup?: boolean;
                inactivoStatus?: 'inactivo' | 'candidato' | null;
                inactiveMonths?: number;
                inactiveTooltip?: string;
            }[] = [];

            dbPublishers.forEach(pub => {
                const name = (pub.nombre || '').trim();
                if (!name) return;
                const memberMatch = dbMembers.find(m => m.publicador_nombre?.trim().toLowerCase() === name.toLowerCase());
                if (memberMatch && sacadoGroupIds.has(Number(memberMatch.grupo_id))) {
                    return;
                }
                if (
                    !memberMatch &&
                    (pub.clasificacion_vmt === 'sacado' ||
                        pub.clasificacion_vmt === 'transferido' ||
                        pub.clasificacion_vmt === 'estudiante_vmt')
                ) {
                    return;
                }
                const zone = getZone(pub.direccion || "");
                const rawRole = memberMatch?.rol || pub.rol || "Publicador";
                const inInactGrp = Boolean(memberMatch && inactiveGroupIds.has(Number(memberMatch.grupo_id)));
                const hasInactRole = rawRole.toLowerCase().includes('inactivo');
                const cand = candidateMap.get(normalizePersonName(name));
                let inactivoStatus: 'inactivo' | 'candidato' | null = null;
                if (inInactGrp || hasInactRole) inactivoStatus = 'inactivo';
                else if (cand) inactivoStatus = 'candidato';

                list.push({
                    nombre: name,
                    z: zone,
                    cargo: abbreviateRole(rawRole),
                    pubId: pub.id ? Number(pub.id) : undefined,
                    rawDireccion: pub.direccion || "",
                    isInactiveGroup: inInactGrp,
                    inactivoStatus,
                    inactiveMonths: cand?.consecutiveMonths,
                    inactiveTooltip: inInactGrp || hasInactRole
                        ? (cand?.tooltip || 'Actualmente en Grupo de Inactivos')
                        : cand?.tooltip,
                });
            });

            // Include group members not in publisher table
            dbMembers.forEach(mem => {
                if (sacadoGroupIds.has(Number(mem.grupo_id))) return;
                const memName = mem.publicador_nombre?.trim();
                if (memName && !list.some(l => l.nombre.toLowerCase() === memName.toLowerCase())) {
                    const inInactGrp = inactiveGroupIds.has(Number(mem.grupo_id));
                    const hasInactRole = (mem.rol || '').toLowerCase().includes('inactivo');
                    const cand = candidateMap.get(normalizePersonName(memName));
                    let inactivoStatus: 'inactivo' | 'candidato' | null = null;
                    if (inInactGrp || hasInactRole) inactivoStatus = 'inactivo';
                    else if (cand) inactivoStatus = 'candidato';

                    list.push({
                        nombre: memName,
                        z: "",
                        cargo: abbreviateRole(mem.rol),
                        isInactiveGroup: inInactGrp,
                        inactivoStatus,
                        inactiveMonths: cand?.consecutiveMonths,
                        inactiveTooltip: inInactGrp || hasInactRole
                            ? (cand?.tooltip || 'Actualmente en Grupo de Inactivos')
                            : cand?.tooltip,
                    });
                }
            });

            setAutocompleteList(list);
        } catch (err) {
            console.error("Error loading auto-complete data sources:", err);
        }
    };

    useEffect(() => {
        loadAutocompleteData();
    }, [congregationId]);

    // Load persisted data from localStorage and Turso on mount (segregated by congregation ID)
    useEffect(() => {
        if (congregationId) {
            setSubtitulo(currentCongregation?.name || "Congregación");
            const key = `rol_grupos_data_${congregationId}`;
            const querySaved = localStorage.getItem(key);
            let localUpdatedAt = 0;
            if (querySaved) {
                try {
                    const parsed = JSON.parse(querySaved) as any;
                    if (parsed.updatedAt) localUpdatedAt = Number(parsed.updatedAt);
                    if (parsed.titulo) setTitulo(parsed.titulo);
                    if (parsed.subtitulo) setSubtitulo(parsed.subtitulo);
                    if (parsed.fontSize) setFontSize(Number(parsed.fontSize));
                    if (parsed.titleFontSize !== undefined) setTitleFontSize(Number(parsed.titleFontSize));
                    if (parsed.subtitleFontSize !== undefined) setSubtitleFontSize(Number(parsed.subtitleFontSize));
                    if (parsed.groupFontSizes !== undefined && Array.isArray(parsed.groupFontSizes)) {
                        setGroupFontSizes(parsed.groupFontSizes.map(Number));
                    }
                    if (parsed.pageMargin !== undefined) setPageMargin(Number(parsed.pageMargin));
                    if (parsed.rowPadding !== undefined) setRowPadding(Number(parsed.rowPadding));
                    if (parsed.groupGap !== undefined) setGroupGap(Number(parsed.groupGap));
                    if (parsed.sinGrupoExtras && typeof parsed.sinGrupoExtras === 'object') {
                        setSinGrupoExtras(parsed.sinGrupoExtras);
                    }
                    if (parsed.grupos && parsed.grupos.length > 0) {
                        const cleanedGrupos = parsed.grupos.map(g => ({
                            ...g,
                            filas: g.filas.map(row => ({
                                ...row,
                                cargo: cleanRole(row.cargo)
                            }))
                        }));
                        setGrupos(cleanedGrupos);
                    }
                } catch (err) {
                    console.error("Error parsing saved group role data from LocalStorage:", err);
                }
            } else {
                setSubtitulo(currentCongregation?.name || "Congregación");
                const cleanDefault = DEFAULT_GROUPS_DATA.map(g => ({
                    ...g,
                    filas: g.filas.map(row => ({
                        ...row,
                        cargo: cleanRole(row.cargo)
                    }))
                }));
                setGrupos(cleanDefault);
            }

            // Sync/Asynchronously retrieve from Turso database to overwrite/complete with authoritative backup
            import('../lib/turso').then((tursoExports) => {
                if (typeof tursoExports.getRolGruposFromTurso === 'function') {
                    tursoExports.getRolGruposFromTurso(congregationId).then(tursoData => {
                        if (tursoData) {
                            try {
                                const parsedJSON = JSON.parse(tursoData.grupos_json);
                                let parsedGroups: GroupData[] = [];
                                let serverMargin = 10;
                                let serverPadding = 3;
                                let serverGap = 12;
                                let serverTitleFontSize = 18;
                                let serverSubtitleFontSize = 11;
                                let serverGroupFontSizes = [10, 10, 10, 10, 10, 10];
                                let serverSinGrupoExtras: Record<string, { nombre?: string; z?: string; cargo?: string }> = {};

                                if (parsedJSON && typeof parsedJSON === 'object' && !Array.isArray(parsedJSON)) {
                                    parsedGroups = parsedJSON.grupos || [];
                                    if (parsedJSON.pageMargin !== undefined) {
                                        serverMargin = Number(parsedJSON.pageMargin);
                                        setPageMargin(serverMargin);
                                    }
                                    if (parsedJSON.rowPadding !== undefined) {
                                        serverPadding = Number(parsedJSON.rowPadding);
                                        setRowPadding(serverPadding);
                                    }
                                    if (parsedJSON.groupGap !== undefined) {
                                        serverGap = Number(parsedJSON.groupGap);
                                        setGroupGap(serverGap);
                                    }
                                    if (parsedJSON.titleFontSize !== undefined) {
                                        serverTitleFontSize = Number(parsedJSON.titleFontSize);
                                        setTitleFontSize(serverTitleFontSize);
                                    }
                                    if (parsedJSON.subtitleFontSize !== undefined) {
                                        serverSubtitleFontSize = Number(parsedJSON.subtitleFontSize);
                                        setSubtitleFontSize(serverSubtitleFontSize);
                                    }
                                    if (parsedJSON.groupFontSizes !== undefined && Array.isArray(parsedJSON.groupFontSizes)) {
                                        serverGroupFontSizes = parsedJSON.groupFontSizes.map(Number);
                                        setGroupFontSizes(serverGroupFontSizes);
                                    }
                                    if (parsedJSON.sinGrupoExtras && typeof parsedJSON.sinGrupoExtras === 'object') {
                                        serverSinGrupoExtras = parsedJSON.sinGrupoExtras;
                                    }
                                } else {
                                    parsedGroups = parsedJSON || [];
                                }

                                const tursoTimestamp = tursoData.updated_at ? new Date(tursoData.updated_at).getTime() : 0;
                                const isNewerOrEqual = tursoTimestamp >= localUpdatedAt;

                                // Prevent wiping local data if we don't have a local timestamp but we DO have local localStorage data (pre-timestamp)
                                const hasPreTimestampLocalData = !!querySaved && localUpdatedAt === 0;
                                if (!isNewerOrEqual || (hasPreTimestampLocalData && tursoTimestamp > 0)) {
                                    console.log('Local modifications are newer or pre-timestamp local data is protected, discarding Turso fetch.');
                                    return;
                                }

                                if (tursoData.titulo) setTitulo(tursoData.titulo);
                                if (tursoData.subtitulo) setSubtitulo(tursoData.subtitulo);
                                if (tursoData.font_size) setFontSize(tursoData.font_size);
                                setSinGrupoExtras(serverSinGrupoExtras);
                                
                                if (parsedGroups && parsedGroups.length > 0) {
                                    if (querySaved) {
                                        try {
                                             saveHistorySnapshot("Autoguardado antes de aplicar datos de Turso", JSON.parse(querySaved));
                                        } catch(e) {}
                                    }

                                    const cleaned = parsedGroups.map(g => ({
                                        ...g,
                                        filas: g.filas.map(row => ({
                                            ...row,
                                            cargo: cleanRole(row.cargo)
                                        }))
                                    }));
                                    setGrupos(cleaned);

                                    // Refresh local cache
                                    const refreshedData = {
                                        titulo: tursoData.titulo,
                                        subtitulo: tursoData.subtitulo,
                                        fontSize: tursoData.font_size,
                                        grupos: cleaned,
                                        pageMargin: serverMargin,
                                        rowPadding: serverPadding,
                                        groupGap: serverGap,
                                        titleFontSize: serverTitleFontSize,
                                        subtitleFontSize: serverSubtitleFontSize,
                                        groupFontSizes: serverGroupFontSizes,
                                        sinGrupoExtras: serverSinGrupoExtras,
                                        updatedAt: tursoTimestamp
                                    };
                                    localStorage.setItem(key, JSON.stringify(refreshedData));
                                }
                            } catch (e) {
                                console.error("Error parsing Turso JSON structure:", e);
                            }
                        }
                    }).catch(err => {
                        console.warn("Aviso al consultar Rol de Grupos en Turso:", err);
                    });
                }
            }).catch(moduleErr => {
                console.warn("Aviso al importar módulo Turso:", moduleErr);
            });
        }
    }, [congregationId, currentCongregation]);

    // Save to LocalStorage and cloud Turso SQL Database on changes
    const saveToLocalStorage = (
        updatedTitle: string,
        updatedSub: string,
        updatedSize: number,
        updatedGrupos: GroupData[],
        updatedMargin = pageMargin,
        updatedPadding = rowPadding,
        updatedGap = groupGap,
        updatedTitleFontSize = titleFontSize,
        updatedSubtitleFontSize = subtitleFontSize,
        updatedGroupFontSizes = groupFontSizes,
        immediate = false,
        updatedSinGrupoExtras = sinGrupoExtras
    ) => {
        if (!congregationId) return;
        const key = `rol_grupos_data_${congregationId}`;
        const localTimestamp = Date.now();
        const dataToSave = {
            titulo: updatedTitle,
            subtitulo: updatedSub,
            fontSize: updatedSize,
            grupos: updatedGrupos,
            pageMargin: updatedMargin,
            rowPadding: updatedPadding,
            groupGap: updatedGap,
            titleFontSize: updatedTitleFontSize,
            subtitleFontSize: updatedSubtitleFontSize,
            groupFontSizes: updatedGroupFontSizes,
            sinGrupoExtras: updatedSinGrupoExtras,
            updatedAt: localTimestamp
        };
        localStorage.setItem(key, JSON.stringify(dataToSave));
        setShowSuccessBadge(true);
        setTimeout(() => setShowSuccessBadge(false), 1500);
        setTursoSyncStatus('saving');

        // Backup to Turso
        if (tursoDebounceRef.current) {
            clearTimeout(tursoDebounceRef.current);
        }

        const pushToTurso = () => {
            import('../lib/turso').then((tursoExports) => {
                if (typeof tursoExports.saveRolGruposToTurso === 'function') {
                    // Bundle groups and layout settings into a single backward-compatible serialized payload
                    const queryPayload = {
                        grupos: updatedGrupos,
                        pageMargin: updatedMargin,
                        rowPadding: updatedPadding,
                        groupGap: updatedGap,
                        titleFontSize: updatedTitleFontSize,
                        subtitleFontSize: updatedSubtitleFontSize,
                        groupFontSizes: updatedGroupFontSizes,
                        sinGrupoExtras: updatedSinGrupoExtras
                    };
                    tursoExports.saveRolGruposToTurso(
                        congregationId,
                        updatedTitle,
                        updatedSub,
                        updatedSize,
                        JSON.stringify(queryPayload),
                        new Date(localTimestamp).toISOString()
                    ).then((ok) => {
                        setTursoSyncStatus(ok ? 'saved' : 'error');
                    }).catch(err => {
                        console.warn("Aviso de sincronización Turso:", err);
                        setTursoSyncStatus('error');
                    });
                } else {
                    setTursoSyncStatus('idle');
                }
            }).catch(err => {
                console.warn("Aviso al cargar módulo Turso:", err);
                setTursoSyncStatus('error');
            });
        };

        if (immediate) {
            pushToTurso();
        } else {
            tursoDebounceRef.current = setTimeout(pushToTurso, 1200);
        }
    };

    // Handler to adjust specific group font size
    const handleAdjustGroupFontSize = (groupIndex: number, amount: number) => {
        const nextSizes = [...groupFontSizes];
        const currentSize = nextSizes[groupIndex - 1] || fontSize;
        const newSize = Math.max(6, Math.min(18, Math.round((currentSize + amount) * 10) / 10));
        nextSizes[groupIndex - 1] = newSize;
        setGroupFontSizes(nextSizes);
        saveToLocalStorage(titulo, subtitulo, fontSize, grupos, pageMargin, rowPadding, groupGap, titleFontSize, subtitleFontSize, nextSizes);
    };

    // Fast handler helper for cell change
    const handleCellChange = (groupIndex: number, rowIndex: number, field: keyof GroupRow, value: string) => {
        if (isReadOnly) return;
        const nextGrupos = grupos.map(grp => {
            if (grp.index === groupIndex) {
                const nextRow = grp.filas.map((row, rIdx) => {
                    if (rIdx === rowIndex) {
                        let cellVal = value;
                        if (field === 'cargo') cellVal = cleanRole(value);
                        if (field === 'z') cellVal = value.trim().toUpperCase();
                        return { ...row, [field]: cellVal };
                    }
                    return row;
                });
                return { ...grp, filas: nextRow };
            }
            return grp;
        });
        setGrupos(nextGrupos);
        saveToLocalStorage(titulo, subtitulo, fontSize, nextGrupos);
    };

    const handleSelectSuggestion = (groupIndex: number, rowIndex: number, item: { nombre: string; z: string; cargo: string }) => {
        if (isReadOnly) return;
        const nextGrupos = grupos.map(grp => {
            if (grp.index === groupIndex) {
                const nextRow = grp.filas.map((row, rIdx) => {
                    if (rIdx === rowIndex) {
                        return { 
                            ...row, 
                            nombre: item.nombre,
                            z: item.z || row.z,
                            cargo: item.cargo || row.cargo
                        };
                    }
                    return row;
                });
                return { ...grp, filas: nextRow };
            }
            return grp;
        });
        setGrupos(nextGrupos);
        saveToLocalStorage(titulo, subtitulo, fontSize, nextGrupos);
        setActiveCell(null);
    };

    const handleHeaderGroupChange = (groupIndex: number, newGroupName: string) => {
        if (isReadOnly) return;
        const nextGrupos = grupos.map(grp => {
            if (grp.index === groupIndex) {
                return { ...grp, nombreGrupo: newGroupName };
            }
            return grp;
        });
        setGrupos(nextGrupos);
        saveToLocalStorage(titulo, subtitulo, fontSize, nextGrupos);
    };

    // Add empty row to specific group table
    const handleAddRow = (groupIndex: number) => {
        if (isReadOnly) return;
        const nextGrupos = grupos.map(grp => {
            if (grp.index === groupIndex) {
                const nextNumber = String(grp.filas.length + 1);
                const newRow: GroupRow = { n: nextNumber, z: "", nombre: "", cargo: "" };
                return { ...grp, filas: [...grp.filas, newRow] };
            }
            return grp;
        });
        setGrupos(nextGrupos);
        saveToLocalStorage(titulo, subtitulo, fontSize, nextGrupos);
    };

    const handleMoveRowUp = (groupIndex: number, rowIndex: number) => {
        if (rowIndex <= 0 || isReadOnly) return;
        setGrupos(prev => {
            const nextGrupos = prev.map(grp => {
                if (grp.index === groupIndex) {
                    const newFilas = [...grp.filas];
                    const temp = newFilas[rowIndex - 1];
                    const current = newFilas[rowIndex];
                    
                    newFilas[rowIndex - 1] = { ...current, n: temp.n };
                    newFilas[rowIndex] = { ...temp, n: current.n };
                    
                    return { ...grp, filas: newFilas };
                }
                return grp;
            });
            saveToLocalStorage(titulo, subtitulo, fontSize, nextGrupos);
            return nextGrupos;
        });
    };

    const handleMoveRowDown = (groupIndex: number, rowIndex: number) => {
        if (isReadOnly) return;
        setGrupos(prev => {
            const nextGrupos = prev.map(grp => {
                if (grp.index === groupIndex && rowIndex < grp.filas.length - 1) {
                    const newFilas = [...grp.filas];
                    const temp = newFilas[rowIndex + 1];
                    const current = newFilas[rowIndex];
                    
                    newFilas[rowIndex + 1] = { ...current, n: temp.n };
                    newFilas[rowIndex] = { ...temp, n: current.n };
                    
                    return { ...grp, filas: newFilas };
                }
                return grp;
            });
            saveToLocalStorage(titulo, subtitulo, fontSize, nextGrupos);
            return nextGrupos;
        });
    };

    const handleMoveRowToTop = (groupIndex: number, rowIndex: number) => {
        if (rowIndex <= 0 || isReadOnly) return;
        setGrupos(prev => {
            const nextGrupos = prev.map(grp => {
                if (grp.index !== groupIndex) return grp;
                const newFilas = [...grp.filas];
                const [moved] = newFilas.splice(rowIndex, 1);
                newFilas.unshift(moved);
                const renumbered = newFilas.map((r, idx) => ({ ...r, n: String(idx + 1) }));
                return { ...grp, filas: renumbered };
            });
            saveToLocalStorage(titulo, subtitulo, fontSize, nextGrupos);
            return nextGrupos;
        });
    };

    const handleMoveRowToBottom = (groupIndex: number, rowIndex: number) => {
        if (isReadOnly) return;
        setGrupos(prev => {
            const nextGrupos = prev.map(grp => {
                if (grp.index !== groupIndex || rowIndex >= grp.filas.length - 1) return grp;
                const newFilas = [...grp.filas];
                const [moved] = newFilas.splice(rowIndex, 1);
                let lastOccupiedIdx = -1;
                for (let i = newFilas.length - 1; i >= 0; i--) {
                    if (newFilas[i].nombre && newFilas[i].nombre.trim()) {
                        lastOccupiedIdx = i;
                        break;
                    }
                }
                const insertIdx = Math.min(newFilas.length, lastOccupiedIdx + 1);
                newFilas.splice(insertIdx, 0, moved);
                const renumbered = newFilas.map((r, idx) => ({ ...r, n: String(idx + 1) }));
                return { ...grp, filas: renumbered };
            });
            saveToLocalStorage(titulo, subtitulo, fontSize, nextGrupos);
            return nextGrupos;
        });
    };

    // Delete last row from specific group table
    const handleRemoveRow = (groupIndex: number) => {
        if (isReadOnly) return;
        const nextGrupos = grupos.map(grp => {
            if (grp.index === groupIndex && grp.filas.length > 0) {
                return { ...grp, filas: grp.filas.slice(0, -1) };
            }
            return grp;
        });
        setGrupos(nextGrupos);
        saveToLocalStorage(titulo, subtitulo, fontSize, nextGrupos);
    };

    // Compact blank gaps and renumber 1..N (min 21 rows)
    const compactAndRenumberRows = (filas: GroupRow[], minRows = 21): GroupRow[] => {
        const occupied = filas.filter(r => r.nombre && r.nombre.trim() !== '');
        const total = Math.max(minRows, occupied.length);
        const result: GroupRow[] = occupied.map((r, idx) => ({ ...r, n: String(idx + 1) }));
        for (let i = occupied.length; i < total; i++) {
            result.push({ n: String(i + 1), z: '', nombre: '', cargo: '' });
        }
        return result;
    };

    const handleCompactGroup = (groupIndex: number) => {
        if (isReadOnly) return;
        saveHistorySnapshot(`Antes de renumerar Grupo ${groupIndex}`, {
            titulo, subtitulo, fontSize, grupos, pageMargin, rowPadding, groupGap, titleFontSize, subtitleFontSize, groupFontSizes, updatedAt: Date.now()
        });
        const nextGrupos = grupos.map(grp =>
            grp.index === groupIndex ? { ...grp, filas: compactAndRenumberRows(grp.filas) } : grp
        );
        setGrupos(nextGrupos);
        setPickerBatchKeys([]);
        saveToLocalStorage(titulo, subtitulo, fontSize, nextGrupos);
        showToast(`Grupo ${groupIndex} compacto y renumerado.`, 'success');
    };

    const handleSortGroup = (groupIndex: number, sortBy: 'role' | 'zone' | 'name') => {
        if (isReadOnly) return;
        saveHistorySnapshot(`Antes de ordenar Grupo ${groupIndex}`, {
            titulo, subtitulo, fontSize, grupos, pageMargin, rowPadding, groupGap, titleFontSize, subtitleFontSize, groupFontSizes, updatedAt: Date.now()
        });

        const getRoleRank = (cargo: string, nombre: string) => {
            const r = displayRole(cargo, nombre).toUpperCase();
            if (r.includes('ANC')) return 1;
            if (r.includes('SM')) return 2;
            if (r.includes('PE')) return 3;
            if (r.includes('PR')) return 4;
            if (r.includes('PA')) return 5;
            return 6;
        };

        const nextGrupos = grupos.map(grp => {
            if (grp.index !== groupIndex) return grp;
            const occupied = grp.filas.filter(r => r.nombre && r.nombre.trim() !== '');
            const sorted = [...occupied].sort((a, b) => {
                if (sortBy === 'role') {
                    const ra = getRoleRank(a.cargo, a.nombre);
                    const rb = getRoleRank(b.cargo, b.nombre);
                    if (ra !== rb) return ra - rb;
                    return a.nombre.localeCompare(b.nombre, 'es');
                }
                if (sortBy === 'zone') {
                    const za = (a.z || 'ZZZ').trim().toUpperCase();
                    const zb = (b.z || 'ZZZ').trim().toUpperCase();
                    if (za !== zb) return za.localeCompare(zb, 'es');
                    return a.nombre.localeCompare(b.nombre, 'es');
                }
                return a.nombre.localeCompare(b.nombre, 'es');
            });

            const total = Math.max(21, sorted.length);
            const padded: GroupRow[] = sorted.map((r, idx) => ({ ...r, n: String(idx + 1) }));
            for (let i = sorted.length; i < total; i++) {
                padded.push({ n: String(i + 1), z: '', nombre: '', cargo: '' });
            }
            return { ...grp, filas: padded };
        });

        setGrupos(nextGrupos);
        setPickerBatchKeys([]);
        saveToLocalStorage(titulo, subtitulo, fontSize, nextGrupos);
        const label = sortBy === 'role' ? 'cargo' : sortBy === 'zone' ? 'zona' : 'nombre A-Z';
        showToast(`Grupo ${groupIndex} ordenado por ${label}.`, 'success');
    };

    // Modal multi-select helpers ("Mover varios")
    const rowKey = (grpIdx: number, rIdx: number) => `${grpIdx}:${rIdx}`;
    const unassignedKey = (nombre: string) => `unassigned:${normalizeString(nombre.trim())}`;
    const pickerBatchSet = useMemo(() => new Set(pickerBatchKeys), [pickerBatchKeys]);
    const hasGroupedBatchSelected = useMemo(
        () => pickerBatchKeys.some(k => !k.startsWith('unassigned:')),
        [pickerBatchKeys]
    );

    const pickerBatchVisibleRows = useMemo(() => {
        const q = normalizeString(pickerSearch.trim());
        const items: {
            key: string;
            grpIdx: number;
            groupName: string;
            rIdx: number;
            n: string;
            z: string;
            nombre: string;
            cargo: string;
            isUnassigned: boolean;
            offSheetTarget: 'sin_grupo' | 'inactivos' | null;
            inactivoStatus: 'inactivo' | 'candidato' | null;
            inactiveMonths?: number;
            inactiveTooltip?: string;
        }[] = [];

        if (pickerGroupFilter !== 'unassigned') {
            grupos.forEach(grp => {
                if (
                    pickerGroupFilter !== 'all' &&
                    pickerGroupFilter !== 'inactives' &&
                    Number(pickerGroupFilter) !== grp.index
                ) {
                    return;
                }
                grp.filas.forEach((row, rIdx) => {
                    const cleanName = (row.nombre || '').trim();
                    if (!cleanName) return;
                    const inactInfo = inactiveStatusByName.get(normalizeString(cleanName));
                    if (
                        pickerGroupFilter === 'inactives' &&
                        inactInfo?.status !== 'inactivo' &&
                        inactInfo?.status !== 'candidato'
                    ) {
                        return;
                    }
                    if (q && !normalizeString(cleanName).includes(q)) return;
                    if (!matchesRoleFilter(row.cargo, cleanName, pickerRoleFilter)) return;
                    if (pickerZoneFilter !== 'all' && (row.z || '').trim().toUpperCase() !== pickerZoneFilter) return;
                    items.push({
                        key: rowKey(grp.index, rIdx),
                        grpIdx: grp.index,
                        groupName: grp.nombreGrupo || `Grupo ${grp.index}`,
                        rIdx,
                        n: row.n || String(rIdx + 1),
                        z: (row.z || '').trim().toUpperCase(),
                        nombre: cleanName,
                        cargo: displayRole(row.cargo, cleanName),
                        isUnassigned: false,
                        offSheetTarget: null,
                        inactivoStatus: inactInfo?.status || null,
                        inactiveMonths: inactInfo?.months,
                        inactiveTooltip: inactInfo?.tooltip,
                    });
                });
            });
        }

        if (pickerGroupFilter === 'all' || pickerGroupFilter === 'unassigned') {
            unassignedPublishers.forEach(pub => {
                if (q && !normalizeString(pub.nombre).includes(q)) return;
                if (!matchesRoleFilter(pub.cargo, pub.nombre, pickerRoleFilter)) return;
                if (pickerZoneFilter !== 'all' && (pub.z || '').trim().toUpperCase() !== pickerZoneFilter) return;
                items.push({
                    key: unassignedKey(pub.nombre),
                    grpIdx: 0,
                    groupName: 'Sin grupo',
                    rIdx: -1,
                    n: '—',
                    z: (pub.z || '').trim().toUpperCase(),
                    nombre: pub.nombre,
                    cargo: displayRole(pub.cargo, pub.nombre),
                    isUnassigned: true,
                    offSheetTarget: 'sin_grupo',
                    inactivoStatus: pub.inactivoStatus,
                    inactiveMonths: pub.inactiveMonths,
                    inactiveTooltip: pub.inactiveTooltip,
                });
            });
        }

        if (pickerGroupFilter === 'all' || pickerGroupFilter === 'inactives') {
            offSheetInactivePublishers.forEach(pub => {
                if (q && !normalizeString(pub.nombre).includes(q)) return;
                if (!matchesRoleFilter(pub.cargo, pub.nombre, pickerRoleFilter)) return;
                if (pickerZoneFilter !== 'all' && (pub.z || '').trim().toUpperCase() !== pickerZoneFilter) return;
                items.push({
                    key: unassignedKey(pub.nombre),
                    grpIdx: -1,
                    groupName: 'Inactivos',
                    rIdx: -1,
                    n: '—',
                    z: (pub.z || '').trim().toUpperCase(),
                    nombre: pub.nombre,
                    cargo: displayRole(pub.cargo, pub.nombre),
                    isUnassigned: true,
                    offSheetTarget: 'inactivos',
                    inactivoStatus: 'inactivo',
                    inactiveMonths: pub.inactiveMonths,
                    inactiveTooltip: pub.inactiveTooltip || 'En Grupo de Inactivos',
                });
            });
        }

        return items;
    }, [grupos, unassignedPublishers, offSheetInactivePublishers, inactiveStatusByName, pickerSearch, pickerGroupFilter, pickerRoleFilter, pickerZoneFilter]);

    const toggleBatchRowSelection = (key: string, shiftKey = false) => {
        if (isEffectiveReadOnly) return;
        if (shiftKey && lastBatchRowRef.current) {
            const idxA = pickerBatchVisibleRows.findIndex(it => it.key === lastBatchRowRef.current);
            const idxB = pickerBatchVisibleRows.findIndex(it => it.key === key);
            if (idxA !== -1 && idxB !== -1) {
                const start = Math.min(idxA, idxB);
                const end = Math.max(idxA, idxB);
                const nextSet = new Set(pickerBatchKeys);
                for (let i = start; i <= end; i++) {
                    nextSet.add(pickerBatchVisibleRows[i].key);
                }
                setPickerBatchKeys(Array.from(nextSet));
                lastBatchRowRef.current = key;
                return;
            }
        }
        setPickerBatchKeys(prev =>
            prev.includes(key) ? prev.filter(k => k !== key) : [...prev, key]
        );
        lastBatchRowRef.current = key;
    };

    const handleBatchSelectVisible = () => {
        if (isEffectiveReadOnly || pickerBatchVisibleRows.length === 0) return;
        const visibleKeys = pickerBatchVisibleRows.map(it => it.key);
        const allVisibleSelected = visibleKeys.every(k => pickerBatchSet.has(k));
        if (allVisibleSelected) {
            setPickerBatchKeys(prev => prev.filter(k => !visibleKeys.includes(k)));
        } else {
            const nextSet = new Set(pickerBatchKeys);
            visibleKeys.forEach(k => nextSet.add(k));
            setPickerBatchKeys(Array.from(nextSet));
        }
    };

    const handleBatchMoveToGroup = (targetGrpIdx: number) => {
        if (isReadOnly || pickerBatchKeys.length === 0) return;

        // Target 0 => move grouped or off-sheet people to "Sin grupo"; Target -1 => move to "Grupo de Inactivos"
        if (targetGrpIdx === 0 || targetGrpIdx === -1) {
            const destMode: 'sin_grupo' | 'inactivos' = targetGrpIdx === -1 ? 'inactivos' : 'sin_grupo';
            const groupedSelected = pickerBatchKeys
                .filter(k => !k.startsWith('unassigned:'))
                .map(k => {
                    const [g, r] = k.split(':').map(Number);
                    return { grpIdx: g, rIdx: r };
                })
                .sort((a, b) => (a.grpIdx !== b.grpIdx ? a.grpIdx - b.grpIdx : a.rIdx - b.rIdx));

            const rowsToMoveOffSheet: { grpIdx: number; rIdx: number; row: GroupRow }[] = [];
            for (const item of groupedSelected) {
                const grp = grupos.find(g => g.index === item.grpIdx);
                const r = grp?.filas[item.rIdx];
                if (r && r.nombre && r.nombre.trim()) {
                    rowsToMoveOffSheet.push({ grpIdx: item.grpIdx, rIdx: item.rIdx, row: { ...r } });
                }
            }

            const offSheetByKey = new Map(
                [...unassignedPublishers, ...offSheetInactivePublishers].map(pub => [unassignedKey(pub.nombre), pub])
            );
            const offSheetSwitches: { nombre: string; z: string; cargo: string }[] = [];
            pickerBatchKeys
                .filter(k => k.startsWith('unassigned:'))
                .forEach(k => {
                    const pub = offSheetByKey.get(k);
                    if (pub && pub.offSheetTarget !== destMode) {
                        offSheetSwitches.push({ nombre: pub.nombre, z: pub.z, cargo: pub.cargo });
                    }
                });

            const totalOffMoved = rowsToMoveOffSheet.length + offSheetSwitches.length;
            if (totalOffMoved === 0) {
                showToast(
                    destMode === 'inactivos'
                        ? 'Las personas seleccionadas ya están en Inactivos.'
                        : 'Las personas seleccionadas ya están en Sin grupo.',
                    'info'
                );
                return;
            }

            saveHistorySnapshot(
                `Antes de pasar ${totalOffMoved} personas a ${destMode === 'inactivos' ? 'Inactivos' : 'Sin grupo'}`,
                { titulo, subtitulo, fontSize, grupos, pageMargin, rowPadding, groupGap, titleFontSize, subtitleFontSize, groupFontSizes, sinGrupoExtras, updatedAt: Date.now() }
            );

            const removalByGrp = new Map<number, Set<number>>();
            const nextExtras = { ...sinGrupoExtras };
            const nextSelectedKeys: string[] = [];

            rowsToMoveOffSheet.forEach(item => {
                if (!removalByGrp.has(item.grpIdx)) removalByGrp.set(item.grpIdx, new Set());
                removalByGrp.get(item.grpIdx)!.add(item.rIdx);
                const normK = normalizeString(item.row.nombre.trim());
                nextExtras[normK] = {
                    nombre: item.row.nombre.trim(),
                    z: (item.row.z || '').trim().toUpperCase(),
                    cargo: cleanRole(item.row.cargo || 'PUB'),
                    targetGroup: destMode,
                };
                nextSelectedKeys.push(unassignedKey(item.row.nombre));
            });

            offSheetSwitches.forEach(item => {
                const normK = normalizeString(item.nombre.trim());
                nextExtras[normK] = {
                    nombre: item.nombre.trim(),
                    z: (item.z || '').trim().toUpperCase(),
                    cargo: cleanRole(item.cargo || 'PUB'),
                    targetGroup: destMode,
                };
                nextSelectedKeys.push(unassignedKey(item.nombre));
            });

            const nextGrupos = grupos.map(grp => {
                if (!removalByGrp.has(grp.index)) return grp;
                const toRemove = removalByGrp.get(grp.index)!;
                const remaining = grp.filas.filter((_, idx) => !toRemove.has(idx));
                return { ...grp, filas: compactAndRenumberRows(remaining) };
            });

            setGrupos(nextGrupos);
            setSinGrupoExtras(nextExtras);
            setPickerBatchKeys(pickerGroupFilter === 'all' ? nextSelectedKeys : []);
            saveToLocalStorage(
                titulo, subtitulo, fontSize, nextGrupos,
                pageMargin, rowPadding, groupGap, titleFontSize, subtitleFontSize, groupFontSizes, true, nextExtras
            );
            showToast(
                `${totalOffMoved} ${totalOffMoved === 1 ? 'persona pasada' : 'personas pasadas'} a ${destMode === 'inactivos' ? 'Inactivos' : 'Sin grupo'} (borrador Turso).`,
                'success'
            );
            return;
        }

        const parsedGrouped = pickerBatchKeys
            .filter(k => !k.startsWith('unassigned:'))
            .map(k => {
                const [g, r] = k.split(':').map(Number);
                return { grpIdx: g, rIdx: r };
            })
            .sort((a, b) => (a.grpIdx !== b.grpIdx ? a.grpIdx - b.grpIdx : a.rIdx - b.rIdx));

        const rowsToMove: { grpIdx: number; rIdx: number; row: GroupRow }[] = [];
        for (const item of parsedGrouped) {
            if (item.grpIdx === targetGrpIdx) continue;
            const grp = grupos.find(g => g.index === item.grpIdx);
            const r = grp?.filas[item.rIdx];
            if (r && r.nombre && r.nombre.trim()) {
                rowsToMove.push({ grpIdx: item.grpIdx, rIdx: item.rIdx, row: { ...r } });
            }
        }

        const unassignedToAdd: GroupRow[] = [];
        const unassignedNormKeysMoved: string[] = [];
        const allOffSheetPool = [...unassignedPublishers, ...offSheetInactivePublishers];
        type KnownPubItem = (typeof allOffSheetPool)[number];
        const unassignedByKey = new Map<string, KnownPubItem>(
            allOffSheetPool.map(pub => [unassignedKey(pub.nombre), pub])
        );
        pickerBatchKeys
            .filter(k => k.startsWith('unassigned:'))
            .forEach(k => {
                const pub = unassignedByKey.get(k);
                if (pub) {
                    const cleanedCargo = (pub.cargo || '').toLowerCase().includes('inactivo')
                        ? 'PUB'
                        : cleanRole(pub.cargo || 'PUB');
                    unassignedToAdd.push({
                        n: '0',
                        z: (pub.z || '').trim().toUpperCase(),
                        nombre: pub.nombre,
                        cargo: cleanedCargo,
                    });
                    unassignedNormKeysMoved.push(normalizeString(pub.nombre));
                }
            });

        const totalMoving = rowsToMove.length + unassignedToAdd.length;
        if (totalMoving === 0) {
            showToast(`Las personas seleccionadas ya están en el Grupo ${targetGrpIdx}.`, 'info');
            return;
        }

        saveHistorySnapshot(`Antes de mover ${totalMoving} personas al Grupo ${targetGrpIdx}`, {
            titulo, subtitulo, fontSize, grupos, pageMargin, rowPadding, groupGap, titleFontSize, subtitleFontSize, groupFontSizes, sinGrupoExtras, updatedAt: Date.now()
        });

        const removalByGrp = new Map<number, Set<number>>();
        rowsToMove.forEach(item => {
            if (!removalByGrp.has(item.grpIdx)) removalByGrp.set(item.grpIdx, new Set());
            removalByGrp.get(item.grpIdx)!.add(item.rIdx);
        });

        const nextExtras = { ...sinGrupoExtras };
        unassignedNormKeysMoved.forEach(nk => {
            delete nextExtras[nk];
        });

        const incomingRows: GroupRow[] = [
            ...rowsToMove.map(m => ({ ...m.row })),
            ...unassignedToAdd,
        ];
        const newSelectedInTarget: string[] = [];

        const nextGrupos = grupos.map(grp => {
            if (removalByGrp.has(grp.index)) {
                const toRemove = removalByGrp.get(grp.index)!;
                const remaining = grp.filas.filter((_, idx) => !toRemove.has(idx));
                return { ...grp, filas: compactAndRenumberRows(remaining) };
            }
            if (grp.index === targetGrpIdx) {
                const occupiedTarget = grp.filas.filter(r => r.nombre && r.nombre.trim() !== '');
                const startInsertIdx = occupiedTarget.length;
                const combined = [...occupiedTarget, ...incomingRows];
                const total = Math.max(21, combined.length);
                const padded: GroupRow[] = combined.map((r, idx) => ({ ...r, n: String(idx + 1) }));
                for (let i = combined.length; i < total; i++) {
                    padded.push({ n: String(i + 1), z: '', nombre: '', cargo: '' });
                }
                incomingRows.forEach((_, offset) => {
                    newSelectedInTarget.push(rowKey(targetGrpIdx, startInsertIdx + offset));
                });
                return { ...grp, filas: padded };
            }
            return grp;
        });

        const targetGroupName = nextGrupos.find(g => g.index === targetGrpIdx)?.nombreGrupo || `Grupo ${targetGrpIdx}`;
        setGrupos(nextGrupos);
        setSinGrupoExtras(nextExtras);
        if (pickerGroupFilter === 'unassigned' || pickerGroupFilter === 'inactives') {
            setPickerBatchKeys([]);
        } else {
            setPickerBatchKeys(newSelectedInTarget);
            if (pickerGroupFilter !== 'all') {
                setPickerGroupFilter(String(targetGrpIdx));
            }
        }
        saveToLocalStorage(titulo, subtitulo, fontSize, nextGrupos, pageMargin, rowPadding, groupGap, titleFontSize, subtitleFontSize, groupFontSizes, true, nextExtras);
        showToast(`${totalMoving} ${totalMoving === 1 ? 'persona movida' : 'personas movidas'} a ${targetGroupName} (borrador Turso).`, 'success');
    };

    const handleMoveSelectedOrder = (direction: 'top' | 'up' | 'down' | 'bottom') => {
        if (isReadOnly || !hasGroupedBatchSelected) return;

        let changedAny = false;
        const nextSelectedSet = new Set<string>(pickerBatchKeys.filter(k => k.startsWith('unassigned:')));

        const nextGrupos = grupos.map(grp => {
            const grpSelectedIndices = new Set<number>();
            grp.filas.forEach((_, idx) => {
                if (pickerBatchSet.has(rowKey(grp.index, idx))) grpSelectedIndices.add(idx);
            });

            if (grpSelectedIndices.size === 0) return grp;

            let items = grp.filas.map((row, idx) => ({
                row: { ...row },
                selected: grpSelectedIndices.has(idx),
            }));

            if (direction === 'up') {
                for (let i = 1; i < items.length; i++) {
                    if (items[i].selected && !items[i - 1].selected) {
                        const tmp = items[i - 1];
                        items[i - 1] = items[i];
                        items[i] = tmp;
                        changedAny = true;
                    }
                }
            } else if (direction === 'down') {
                for (let i = items.length - 2; i >= 0; i--) {
                    if (items[i].selected && !items[i + 1].selected) {
                        const tmp = items[i + 1];
                        items[i + 1] = items[i];
                        items[i] = tmp;
                        changedAny = true;
                    }
                }
            } else if (direction === 'top') {
                const sel = items.filter(it => it.selected);
                const unsel = items.filter(it => !it.selected);
                const reordered = [...sel, ...unsel];
                if (reordered.some((it, idx) => it !== items[idx])) changedAny = true;
                items = reordered;
            } else if (direction === 'bottom') {
                const sel = items.filter(it => it.selected);
                const unsel = items.filter(it => !it.selected);
                let lastOccupiedUnsel = -1;
                for (let i = unsel.length - 1; i >= 0; i--) {
                    if (unsel[i].row.nombre && unsel[i].row.nombre.trim()) {
                        lastOccupiedUnsel = i;
                        break;
                    }
                }
                const beforeSel = unsel.slice(0, lastOccupiedUnsel + 1);
                const trailingBlank = unsel.slice(lastOccupiedUnsel + 1);
                const reordered = [...beforeSel, ...sel, ...trailingBlank];
                if (reordered.some((it, idx) => it !== items[idx])) changedAny = true;
                items = reordered;
            }

            items.forEach((it, idx) => {
                if (it.selected) nextSelectedSet.add(rowKey(grp.index, idx));
            });

            return {
                ...grp,
                filas: items.map((it, idx) => ({ ...it.row, n: String(idx + 1) })),
            };
        });

        if (!changedAny) return;
        saveHistorySnapshot('Antes de reordenar selección en bloque', {
            titulo, subtitulo, fontSize, grupos, pageMargin, rowPadding, groupGap, titleFontSize, subtitleFontSize, groupFontSizes, sinGrupoExtras, updatedAt: Date.now()
        });

        setGrupos(nextGrupos);
        setPickerBatchKeys(Array.from(nextSelectedSet));
        saveToLocalStorage(titulo, subtitulo, fontSize, nextGrupos);
    };

    // Dynamic import template from real supabase database
    const executeSyncFromDatabase = async () => {
        if (isReadOnly || !congregationId) return;
        setIsSyncing(true);

        const currentLocalData = {
            titulo, subtitulo, fontSize, grupos, pageMargin, rowPadding, groupGap, titleFontSize, subtitleFontSize, groupFontSizes, updatedAt: Date.now()
        };
        saveHistorySnapshot("Autoguardado antes de nuevo borrador (Sincronización manual)", currentLocalData);

        try {
            // 1. Fetch groups
            const { data: dbGroups, error: groupsErr } = await supabase
                .from('grupos')
                .select('*')
                .eq('congregation_id', congregationId)
                .order('nombre');

            if (groupsErr) throw groupsErr;

            // 2. Fetch group members
            const groupIds = (dbGroups || []).map(g => g.id);
            if (groupIds.length === 0) {
                showToast("No se encontraron grupos activos en la base de datos para esta congregación.", "info");
                setIsSyncing(false);
                return;
            }

            const { data: dbMembers, error: membersErr } = await supabase
                .from('miembros_grupo')
                .select('*')
                .in('grupo_id', groupIds);

            if (membersErr) throw membersErr;

            // 3. Fetch publishers for zones ("Z")
            const { data: dbPublishers, error: pubErr } = await supabase
                .from('publicadores')
                .select('nombre, direccion')
                .eq('congregation_id', congregationId);

            if (pubErr) throw pubErr;

            // Process and restructure into 6 groups
            // We will map the active dbGroups to slots 1-6. If there are fewer than 6, we keep blank group templates for the rest.
            const nextGrupos: GroupData[] = [];

            // Helper to get zone from address
            const getZoneFromAddress = (pubName: string) => {
                const pub = (dbPublishers || []).find(p => p.nombre.trim().toLowerCase() === pubName.trim().toLowerCase());
                if (!pub || !pub.direccion) return "";
                const zonaMatch = pub.direccion.match(/\{\{zona:(.*?)\}\}/);
                return zonaMatch ? zonaMatch[1] : "";
            };

            // Helper to clean and abbreviate roles
            const abbreviateRole = (roleStr: string) => {
                if (!roleStr) return "Publicador";
                
                const roles = roleStr.split(',').map(r => r.trim());
                const outputRoles: string[] = [];
                
                for (let r of roles) {
                    const lowerR = r.toLowerCase();
                    if (
                        lowerR === "eximido de meta" ||
                        lowerR === "eximido de metas" ||
                        lowerR === "eximido de horas" ||
                        lowerR === "eximido de hora" ||
                        lowerR === "eximida de meta" ||
                        lowerR === "eximida de metas" ||
                        lowerR === "eximida de horas" ||
                        lowerR === "eximida de hora"
                    ) {
                        continue;
                    }
                    
                    if (lowerR === "precursor regular" || lowerR === "p. regular" || lowerR === "pr") {
                        outputRoles.push("PR");
                    } else if (lowerR === "precursor auxiliar" || lowerR === "p. auxiliar" || lowerR === "pa") {
                        outputRoles.push("PA");
                    } else if (lowerR === "precursor especial" || lowerR === "p. especial" || lowerR === "pe") {
                        outputRoles.push("PE");
                    } else if (lowerR === "anciano" || lowerR === "anc") {
                        outputRoles.push("ANC");
                    } else if (lowerR === "siervo ministerial" || lowerR === "siervo de ministerio" || lowerR === "sm" || lowerR === "siervo") {
                        outputRoles.push("SM");
                    } else {
                        outputRoles.push(r);
                    }
                }
                
                if (outputRoles.length === 0) return "Publicador";
                return outputRoles.join(', ');
            };

            const activeDbGroups = (dbGroups || []).filter(g => !/inactiv|sacad/i.test(g.nombre || ''));

            for (let i = 1; i <= 6; i++) {
                // See if we have an active group in the database for this slot (excluding Inactivos/Sacado)
                const dbGroup = activeDbGroups[i - 1];
                const groupName = dbGroup ? dbGroup.nombre : `Grupo ${i}`;
                const groupMembers = dbGroup 
                    ? (dbMembers || []).filter(m => m.grupo_id === dbGroup.id).sort((a,b) => {
                        const getRolePriority = (roleStr: string) => {
                            if (!roleStr) return 3;
                            const r = roleStr.toLowerCase();
                            if (r.includes('anciano')) return 1;
                            if (r.includes('siervo ministerial') || r.includes('sm')) return 2;
                            return 3;
                        };
                        const pA = getRolePriority(a.rol);
                        const pB = getRolePriority(b.rol);
                        if (pA !== pB) return pA - pB;
                        return a.publicador_nombre.localeCompare(b.publicador_nombre);
                    })
                    : [];

                const filas: GroupRow[] = groupMembers.map((m, idx) => ({
                    n: String(idx + 1),
                    z: getZoneFromAddress(m.publicador_nombre),
                    nombre: m.publicador_nombre,
                    cargo: abbreviateRole(m.rol)
                }));

                // Ensure at least 21 rows per group box (fill with blanks if needed to preserve layout height match)
                const rowsCount = filas.length;
                if (rowsCount < 21) {
                    for (let rIdx = rowsCount + 1; rIdx <= 21; rIdx++) {
                        filas.push({ n: String(rIdx), z: "", nombre: "", cargo: "" });
                    }
                }

                nextGrupos.push({
                    index: i,
                    nombreGrupo: groupName,
                    filas
                });
            }

            setGrupos(nextGrupos);
            setSinGrupoExtras({});
            setPickerBatchKeys([]);
            const sub = currentCongregation?.name || "Congregación";
            setSubtitulo(sub);
            saveToLocalStorage(titulo, sub, fontSize, nextGrupos, pageMargin, rowPadding, groupGap, titleFontSize, subtitleFontSize, groupFontSizes, true, {});
            await loadAutocompleteData();
            showToast("Grupos actuales de Mi Grupo cargados en el borrador (Turso).", "success");
        } catch (err: any) {
            console.error("Error importing congregation data:", err);
            showToast(`Error de sincronización: ${err.message || JSON.stringify(err)}`, "error");
        } finally {
            setIsSyncing(false);
        }
    };

    const handleSyncFromDatabase = () => {
        if (isReadOnly || !congregationId) return;
        setConfirmAction({
            title: "Traer desde Mi Grupo hacia Rol de Grupos",
            message: "¿Deseas importar los grupos, miembros y zonas actuales desde Mi Grupo hacia este borrador en Turso? Los cambios que no hayas aplicado en Mi Grupo se reemplazarán (puedes recuperarlos en Historial).",
            onConfirm: () => {
                setConfirmAction(null);
                executeSyncFromDatabase();
            }
        });
    };

    // Sync Rol de Grupos (Turso draft) -> Mi Grupo (Supabase official)
    const refreshSyncToMiGrupoDiff = async () => {
        if (!congregationId) return;
        setSyncDiffLoading(true);
        setSyncLoadError(null);
        try {
            const diff = await computeRolToMiGrupoDiff(congregationId, grupos, sinGrupoExtras);
            setSyncDiff(diff);
        } catch (err: any) {
            console.error("Error computing Rol -> Mi Grupo diff:", err);
            setSyncLoadError(err?.message || "No se pudo consultar la base de datos de Mi Grupo.");
        } finally {
            setSyncDiffLoading(false);
        }
    };

    const handleOpenSyncToMiGrupo = () => {
        if (isReadOnly || !congregationId) return;
        setShowSyncToMiGrupoModal(true);
        refreshSyncToMiGrupoDiff();
    };

    const handleToggleSyncItem = (category: 'groupMoves' | 'zoneUpdates' | 'roleUpdates', id: string) => {
        setSyncDiff(prev => {
            if (!prev) return prev;
            return {
                ...prev,
                [category]: prev[category].map((item: any) =>
                    item.id === id ? { ...item, selected: !item.selected } : item
                ),
            };
        });
    };

    const handleToggleSyncCategoryAll = (
        category: 'groupMoves' | 'zoneUpdates' | 'roleUpdates',
        checked: boolean
    ) => {
        setSyncDiff(prev => {
            if (!prev) return prev;
            return {
                ...prev,
                [category]: prev[category].map((item: any) => ({ ...item, selected: checked })),
            };
        });
    };

    const handleApplySyncToMiGrupo = async () => {
        if (!congregationId || !syncDiff || syncApplying) return;
        setSyncApplying(true);
        try {
            const result = await applyRolToMiGrupoChanges(congregationId, syncDiff);
            await loadAutocompleteData();

            const parts: string[] = [];
            if (result.appliedGroups > 0) parts.push(`${result.appliedGroups} ${result.appliedGroups === 1 ? 'traslado' : 'traslados'}`);
            if (result.appliedZones > 0) parts.push(`${result.appliedZones} ${result.appliedZones === 1 ? 'zona' : 'zonas'}`);
            if (result.appliedRoles > 0) parts.push(`${result.appliedRoles} ${result.appliedRoles === 1 ? 'designación' : 'designaciones'}`);

            if (result.errors.length > 0) {
                showToast(
                    `Aplicado parcialmente (${parts.join(', ') || '0'}). ${result.errors.length} errores: ${result.errors[0]}`,
                    'error'
                );
                await refreshSyncToMiGrupoDiff();
            } else {
                showToast(
                    parts.length > 0
                        ? `Mi Grupo actualizado: ${parts.join(', ')}.`
                        : 'Sincronización completada.',
                    'success'
                );
                setShowSyncToMiGrupoModal(false);
            }
        } catch (err: any) {
            showToast(`Error al aplicar en Mi Grupo: ${err?.message || 'Error desconocido'}`, 'error');
        } finally {
            setSyncApplying(false);
        }
    };

    // Save workspace JSON to files
    const handleExportBackup = () => {
        const payload = {
            titulo,
            subtitulo,
            fontSize,
            grupos,
            pageMargin,
            rowPadding,
            groupGap,
            titleFontSize,
            subtitleFontSize,
            groupFontSizes,
            sinGrupoExtras
        };
        const stringified = JSON.stringify(payload, null, 2);
        const blob = new Blob([stringified], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        
        const link = document.createElement('a');
        link.href = url;
        const fecha = new Date().toISOString().slice(0, 10);
        link.download = `respaldo_rol_grupos_${fecha}.json`;
        link.click();
        
        URL.revokeObjectURL(url);
    };

    // Load backup JSON
    const handleImportBackup = (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (e) => {
            try {
                const parsed = JSON.parse(e.target?.result as string) as any;
                if (parsed) {
                    const currentLocalData = {
                        titulo, subtitulo, fontSize, grupos, pageMargin, rowPadding, groupGap, titleFontSize, subtitleFontSize, groupFontSizes, sinGrupoExtras, updatedAt: Date.now()
                    };
                    saveHistorySnapshot("Autoguardado antes de subir archivo PC", currentLocalData);

                    if (parsed.titulo) setTitulo(parsed.titulo);
                    if (parsed.subtitulo) setSubtitulo(parsed.subtitulo);
                    if (parsed.fontSize) setFontSize(Number(parsed.fontSize));
                    
                    const importedTitleFontSize = parsed.titleFontSize !== undefined ? Number(parsed.titleFontSize) : 18;
                    const importedSubtitleFontSize = parsed.subtitleFontSize !== undefined ? Number(parsed.subtitleFontSize) : 11;
                    const importedGroupFontSizes = (parsed.groupFontSizes && Array.isArray(parsed.groupFontSizes)) 
                        ? parsed.groupFontSizes.map(Number) 
                        : [10, 10, 10, 10, 10, 10];
                    const importedSinGrupoExtras = (parsed.sinGrupoExtras && typeof parsed.sinGrupoExtras === 'object')
                        ? parsed.sinGrupoExtras
                        : {};

                    setTitleFontSize(importedTitleFontSize);
                    setSubtitleFontSize(importedSubtitleFontSize);
                    setGroupFontSizes(importedGroupFontSizes);
                    setSinGrupoExtras(importedSinGrupoExtras);

                    if (parsed.pageMargin !== undefined) setPageMargin(Number(parsed.pageMargin));
                    if (parsed.rowPadding !== undefined) setRowPadding(Number(parsed.rowPadding));
                    if (parsed.groupGap !== undefined) setGroupGap(Number(parsed.groupGap));
                    if (parsed.grupos && parsed.grupos.length > 0) setGrupos(parsed.grupos);
                    
                    saveToLocalStorage(
                        parsed.titulo || titulo,
                        parsed.subtitulo || subtitulo,
                        Number(parsed.fontSize) || fontSize,
                        parsed.grupos || grupos,
                        parsed.pageMargin !== undefined ? Number(parsed.pageMargin) : pageMargin,
                        parsed.rowPadding !== undefined ? Number(parsed.rowPadding) : rowPadding,
                        parsed.groupGap !== undefined ? Number(parsed.groupGap) : groupGap,
                        importedTitleFontSize,
                        importedSubtitleFontSize,
                        importedGroupFontSizes,
                        false,
                        importedSinGrupoExtras
                    );
                    showToast('Copia de seguridad cargada con éxito.', 'success');
                }
            } catch (err) {
                showToast('Archivo inválido. Asegúrate de cargar un respaldo .json correcto de Rol de Grupos.', 'error');
            }
        };
        reader.readAsText(file);
        if (fileInputRef.current) fileInputRef.current.value = ''; // Reset input
    };

    // Download PDF from Sheet View using html2pdf
    const handleDownloadPDF = () => {
        setIsSaving(true);
    };

    // Download PNG from Sheet View using html2canvas
    const handleDownloadPNG = () => {
        setIsSavingPNG(true);
    };

    // Download styled Excel (.xlsx) preserving A4 6-group layout, colors, borders & filterable list sheet
    const handleDownloadExcel = async () => {
        if (isExportingExcel) return;
        setIsExportingExcel(true);
        try {
            await exportRolGruposToExcel({
                titulo,
                subtitulo,
                grupos,
                fontSize,
                titleFontSize,
                subtitleFontSize,
                pageMargin,
                rowPadding,
                groupGap,
            });
            showToast('Excel descargado con estilos conservados.', 'success');
        } catch (err) {
            console.error('Error exporting Excel:', err);
            showToast('No se pudo generar el archivo Excel.', 'error');
        } finally {
            setIsExportingExcel(false);
        }
    };

    const openPickerForCell = (grpIdx: number, rIdx: number) => {
        if (isEffectiveReadOnly) return;
        const grp = grupos.find(g => g.index === grpIdx);
        const row = grp?.filas[rIdx];
        setPickerTarget({ grpIdx, rIdx });
        setPickerTab('single');
        setPickerSearch("");
        setPickerGroupFilter("all");
        setPickerRoleFilter("all");
        setPickerZoneFilter("all");
        setPickerBatchKeys([]);
        setPickerBatchTargetGrpIdx(grpIdx === 6 ? 1 : grpIdx + 1);
        setManualName(row?.nombre || "");
        setManualZ(row?.z || "");
        setManualCargo(row?.nombre ? displayRole(row.cargo, row.nombre) : "PUB");
        setManualTargetGrpIdx(grpIdx);
        setActiveCell(null);
    };

    const openBatchPickerForGroup = (grpIdx: number) => {
        if (isEffectiveReadOnly) return;
        setPickerTarget({ grpIdx, rIdx: 0 });
        setPickerTab('batch');
        setPickerSearch("");
        setPickerGroupFilter(String(grpIdx));
        setPickerRoleFilter("all");
        setPickerZoneFilter("all");
        setPickerBatchKeys([]);
        setPickerBatchTargetGrpIdx(grpIdx === 6 ? 1 : grpIdx + 1);
        setManualName("");
        setManualZ("");
        setManualCargo("PUB");
        setManualTargetGrpIdx(grpIdx);
        setActiveCell(null);
    };

    const openBatchUnassignedPicker = () => {
        if (isEffectiveReadOnly) return;
        setPickerTarget({ grpIdx: 1, rIdx: 0 });
        setPickerTab('batch');
        setPickerSearch("");
        setPickerGroupFilter('unassigned');
        setPickerRoleFilter("all");
        setPickerZoneFilter("all");
        setPickerBatchKeys([]);
        setPickerBatchTargetGrpIdx(1);
        setManualName("");
        setManualZ("");
        setManualCargo("PUB");
        setManualTargetGrpIdx(1);
        setActiveCell(null);
    };

    const openBatchInactivesPicker = () => {
        if (isEffectiveReadOnly) return;
        setPickerTarget({ grpIdx: 1, rIdx: 0 });
        setPickerTab('batch');
        setPickerSearch("");
        setPickerGroupFilter('inactives');
        setPickerRoleFilter("all");
        setPickerZoneFilter("all");
        setPickerBatchKeys([]);
        setPickerBatchTargetGrpIdx(1);
        setManualName("");
        setManualZ("");
        setManualCargo("PUB");
        setManualTargetGrpIdx(1);
        setActiveCell(null);
    };

    const parseDireccionParts = (rawDir: string | null | undefined, fallbackZ = "") => {
        let str = rawDir || "";
        let zona = "";
        let ucv = "";
        const zonaMatch = str.match(/\{\{zona:(.*?)\}\}/);
        if (zonaMatch) {
            zona = zonaMatch[1].trim();
            str = str.replace(zonaMatch[0], "");
        }
        const ucvMatch = str.match(/\{\{ucv:(.*?)\}\}/);
        if (ucvMatch) {
            ucv = ucvMatch[1].trim();
            str = str.replace(ucvMatch[0], "");
        }
        return {
            zona: zona || fallbackZ || "",
            ucv,
            lote: str.trim(),
        };
    };

    const openDirectAddressEditor = async (nombre: string, fallbackZ = "") => {
        if (isEffectiveReadOnly || !congregationId) return;
        const cleanName = nombre.trim();
        if (!cleanName) return;

        const normTarget = normalizeString(cleanName);
        const cached = autocompleteList.find(a => normalizeString(a.nombre) === normTarget);
        const initialParts = parseDireccionParts(cached?.rawDireccion, fallbackZ || cached?.z || "");

        setAddrEditTarget({
            nombre: cached?.nombre || cleanName,
            pubId: cached?.pubId,
            fallbackZ: fallbackZ || cached?.z || "",
        });
        setAddrZona(initialParts.zona);
        setAddrUcv(initialParts.ucv);
        setAddrLote(initialParts.lote);
        setAddrNotFound(false);
        setAddrLoading(true);

        try {
            const { data: pubRows, error } = await supabase
                .from('publicadores')
                .select('id, nombre, direccion')
                .eq('congregation_id', congregationId);
            if (error) throw error;

            const match = (pubRows || []).find(
                (p: any) =>
                    (cached?.pubId && Number(p.id) === cached.pubId) ||
                    normalizeString(p.nombre || '') === normTarget
            );

            if (!match) {
                setAddrNotFound(true);
            } else {
                const liveParts = parseDireccionParts(match.direccion, fallbackZ);
                setAddrEditTarget({
                    nombre: match.nombre || cleanName,
                    pubId: Number(match.id),
                    fallbackZ: fallbackZ || "",
                });
                setAddrZona(liveParts.zona);
                setAddrUcv(liveParts.ucv);
                setAddrLote(liveParts.lote);
                setAddrNotFound(false);
            }
        } catch (err) {
            console.error("Error fetching live publisher address:", err);
        } finally {
            setAddrLoading(false);
        }
    };

    const handleSaveDirectAddress = async () => {
        if (!congregationId || !addrEditTarget?.pubId || addrSaving) return;
        setAddrSaving(true);
        try {
            const cleanZona = addrZona.trim().toUpperCase();
            const cleanUcv = addrUcv.trim();
            const cleanLote = addrLote.trim();

            let combined = cleanLote;
            if (cleanUcv) combined = `{{ucv:${cleanUcv}}}` + combined;
            if (cleanZona) combined = `{{zona:${cleanZona}}}` + combined;

            const { error } = await supabase
                .from('publicadores')
                .update({ direccion: combined || null })
                .eq('id', addrEditTarget.pubId);

            if (error) throw error;

            const normTarget = normalizeString(addrEditTarget.nombre);

            setAutocompleteList(prev =>
                prev.map(item =>
                    normalizeString(item.nombre) === normTarget
                        ? { ...item, z: cleanZona, rawDireccion: combined, pubId: addrEditTarget.pubId }
                        : item
                )
            );

            // Sync Z in the local draft row / sinGrupoExtras so badge reflects the updated zone immediately
            let draftChanged = false;
            const nextGrupos = grupos.map(grp => ({
                ...grp,
                filas: grp.filas.map(row => {
                    if (row.nombre && normalizeString(row.nombre.trim()) === normTarget && (row.z || '').trim().toUpperCase() !== cleanZona) {
                        draftChanged = true;
                        return { ...row, z: cleanZona };
                    }
                    return row;
                }),
            }));

            const nextExtras = { ...sinGrupoExtras };
            if (nextExtras[normTarget] && (nextExtras[normTarget].z || '').trim().toUpperCase() !== cleanZona) {
                nextExtras[normTarget] = { ...nextExtras[normTarget], z: cleanZona };
                draftChanged = true;
            }

            if (manualName && normalizeString(manualName.trim()) === normTarget) {
                setManualZ(cleanZona);
            }

            if (draftChanged) {
                setGrupos(nextGrupos);
                setSinGrupoExtras(nextExtras);
                saveToLocalStorage(
                    titulo, subtitulo, fontSize, nextGrupos,
                    pageMargin, rowPadding, groupGap, titleFontSize, subtitleFontSize, groupFontSizes, false, nextExtras
                );
            }

            showToast(`Dirección de ${addrEditTarget.nombre} guardada en Mi Grupo.`, 'success');
            setAddrEditTarget(null);
        } catch (err: any) {
            console.error("Error saving publisher address to Mi Grupo:", err);
            showToast(`No se pudo guardar la dirección: ${err?.message || 'Error desconocido'}`, 'error');
        } finally {
            setAddrSaving(false);
        }
    };

    const parseFullRoleComponents = (rawRoleStr: string) => {
        const expanded = expandRoleToSystem(rawRoleStr || 'Publicador');
        let service: 'Publicador' | 'Precursor Auxiliar' | 'Precursor Regular' | 'Precursor Especial' = 'Publicador';
        if (expanded.includes('Precursor Especial')) service = 'Precursor Especial';
        else if (expanded.includes('Precursor Regular')) service = 'Precursor Regular';
        else if (expanded.includes('Precursor Auxiliar')) service = 'Precursor Auxiliar';

        let appointment: 'None' | 'Anciano' | 'Siervo ministerial' = 'None';
        if (expanded.includes('Anciano')) appointment = 'Anciano';
        else if (expanded.includes('Siervo ministerial')) appointment = 'Siervo ministerial';

        const misionero = expanded.includes('Misionero');

        const standardParts = new Set([
            'Anciano',
            'Siervo ministerial',
            'Precursor Especial',
            'Precursor Regular',
            'Precursor Auxiliar',
            'Misionero',
            'Publicador',
            'Ninguno',
        ]);
        const customConcepts = expanded
            .split(',')
            .map(p => p.trim())
            .filter(p => p && !standardParts.has(p));

        return { expanded, service, appointment, misionero, customConcepts };
    };

    const buildCanonicalSystemRole = (
        service: 'Publicador' | 'Precursor Auxiliar' | 'Precursor Regular' | 'Precursor Especial',
        appointment: 'None' | 'Anciano' | 'Siervo ministerial',
        misionero: boolean,
        customConcepts: string[]
    ): string => {
        const parts: string[] = [];
        if (appointment !== 'None') parts.push(appointment);
        if (service !== 'Publicador') parts.push(service);
        if (misionero) parts.push('Misionero');
        customConcepts.forEach(c => {
            if (c && !parts.includes(c)) parts.push(c);
        });
        return parts.join(', ') || 'Publicador';
    };

    const buildShortRolCode = (
        service: 'Publicador' | 'Precursor Auxiliar' | 'Precursor Regular' | 'Precursor Especial',
        appointment: 'None' | 'Anciano' | 'Siervo ministerial',
        misionero: boolean
    ): string => {
        const appCode = appointment === 'Anciano' ? 'ANC' : appointment === 'Siervo ministerial' ? 'SM' : '';
        const svcCode =
            service === 'Precursor Especial'
                ? 'PE'
                : service === 'Precursor Regular'
                ? 'PR'
                : service === 'Precursor Auxiliar'
                ? 'PA'
                : '';

        const main = appCode && svcCode ? `${appCode}/${svcCode}` : appCode || svcCode || '';
        if (main) return misionero ? `${main}, Misionero` : main;
        if (misionero) return 'Misionero';
        return 'PUB';
    };

    const openDirectRoleEditor = async (nombre: string, fallbackCargo = "") => {
        if (isEffectiveReadOnly || !congregationId) return;
        const cleanName = nombre.trim();
        if (!cleanName) return;

        const normTarget = normalizeString(cleanName);
        const cached = autocompleteList.find(a => normalizeString(a.nombre) === normTarget);
        const initialParsed = parseFullRoleComponents(fallbackCargo || cached?.cargo || 'PUB');
        const todayYmd = new Date().toISOString().slice(0, 10);

        setRoleEditTarget({
            nombre: cached?.nombre || cleanName,
            pubId: cached?.pubId,
            originalSystemRole: initialParsed.expanded,
            originalAppointment: initialParsed.appointment,
            originalService: initialParsed.service,
            existingInicioPrecursorMes: '',
            existingFechaNombramiento: '',
        });
        setRoleService(initialParsed.service);
        setRoleAppointment(initialParsed.appointment);
        setRoleMisionero(initialParsed.misionero);
        setRoleCustomConcepts(initialParsed.customConcepts);
        setRoleEffectiveDate(todayYmd);
        setRoleInicioPrecursorMes(
            initialParsed.service === 'Precursor Regular' || initialParsed.service === 'Precursor Especial'
                ? todayYmd.slice(0, 7)
                : ''
        );
        setRoleFechaNombramiento(initialParsed.appointment !== 'None' ? todayYmd : '');
        setRoleNotFound(false);
        setRoleLoading(true);

        try {
            let pubRows: any[] = [];
            const { data: fullPubs, error: fullErr } = await supabase
                .from('publicadores')
                .select('id, nombre, rol, genero, inicio_precursor_mes, fecha_nombramiento')
                .eq('congregation_id', congregationId);

            if (!fullErr && fullPubs) {
                pubRows = fullPubs;
            } else {
                const { data: basicPubs, error: basicErr } = await supabase
                    .from('publicadores')
                    .select('id, nombre, rol, genero')
                    .eq('congregation_id', congregationId);
                if (basicErr) throw basicErr;
                pubRows = basicPubs || [];
            }

            const pubMatch = pubRows.find(
                (p: any) =>
                    (cached?.pubId && Number(p.id) === cached.pubId) ||
                    normalizeString(p.nombre || '') === normTarget
            );

            const { data: dbGroups } = await supabase
                .from('grupos')
                .select('id')
                .eq('congregation_id', congregationId);
            const groupIds = (dbGroups || []).map((g: any) => Number(g.id)).filter(Boolean);

            let memberMatch: any = null;
            if (groupIds.length > 0) {
                const { data: memRows } = await supabase
                    .from('miembros_grupo')
                    .select('id, grupo_id, publicador_nombre, rol')
                    .in('grupo_id', groupIds);
                memberMatch = (memRows || []).find(
                    (m: any) => normalizeString(m.publicador_nombre || '') === normTarget
                ) || null;
            }

            if (!pubMatch && !memberMatch) {
                setRoleNotFound(true);
            } else {
                const resolvedName = pubMatch?.nombre || memberMatch?.publicador_nombre || cleanName;
                const liveRoleStr = memberMatch?.rol || pubMatch?.rol || initialParsed.expanded;
                const liveParsed = parseFullRoleComponents(liveRoleStr);
                const existingInicio = pubMatch?.inicio_precursor_mes ? String(pubMatch.inicio_precursor_mes).slice(0, 7) : '';
                const existingNombr = pubMatch?.fecha_nombramiento ? String(pubMatch.fecha_nombramiento).slice(0, 10) : '';

                setRoleEditTarget({
                    nombre: resolvedName,
                    pubId: pubMatch?.id ? Number(pubMatch.id) : undefined,
                    memberId: memberMatch?.id ? Number(memberMatch.id) : undefined,
                    grupoId: memberMatch?.grupo_id ? Number(memberMatch.grupo_id) : undefined,
                    genero: pubMatch?.genero || undefined,
                    originalSystemRole: liveParsed.expanded,
                    originalAppointment: liveParsed.appointment,
                    originalService: liveParsed.service,
                    existingInicioPrecursorMes: existingInicio,
                    existingFechaNombramiento: existingNombr,
                });
                setRoleService(liveParsed.service);
                setRoleAppointment(liveParsed.appointment);
                setRoleMisionero(liveParsed.misionero);
                setRoleCustomConcepts(liveParsed.customConcepts);
                setRoleInicioPrecursorMes(existingInicio);
                setRoleFechaNombramiento(existingNombr);
                setRoleNotFound(false);
            }
        } catch (err) {
            console.error("Error fetching live publisher role:", err);
        } finally {
            setRoleLoading(false);
        }
    };

    const handleSaveDirectRole = async () => {
        if (!congregationId || !roleEditTarget || roleSaving) return;
        if (!roleEditTarget.pubId && !roleEditTarget.memberId) return;

        setRoleSaving(true);
        try {
            const effectiveDate = roleEffectiveDate || new Date().toISOString().slice(0, 10);
            const effectiveYm = effectiveDate.slice(0, 7);
            const canonicalRole = buildCanonicalSystemRole(
                roleService,
                roleAppointment,
                roleMisionero,
                roleCustomConcepts
            );
            const shortCargo = buildShortRolCode(roleService, roleAppointment, roleMisionero);

            const isPioneerService = roleService === 'Precursor Regular' || roleService === 'Precursor Especial';
            const nextInicioPrecursorMes = isPioneerService
                ? (roleInicioPrecursorMes || effectiveYm).slice(0, 7)
                : null;
            const nextFechaNombramiento = roleAppointment !== 'None'
                ? (roleFechaNombramiento || effectiveDate).slice(0, 10)
                : null;

            // 1. Update publicadores table (gracefully handling optional date columns)
            if (roleEditTarget.pubId) {
                const fullPayload: Record<string, any> = {
                    rol: canonicalRole,
                    inicio_precursor_mes: nextInicioPrecursorMes,
                    fecha_nombramiento: nextFechaNombramiento,
                };
                const { error: pubFullErr } = await supabase
                    .from('publicadores')
                    .update(fullPayload)
                    .eq('id', roleEditTarget.pubId);

                if (pubFullErr) {
                    const msg = pubFullErr.message || '';
                    if (msg.includes('inicio_precursor_mes') || msg.includes('fecha_nombramiento') || pubFullErr.code === 'PGRST204') {
                        const fallbackPayload: Record<string, any> = { rol: canonicalRole };
                        if (!msg.includes('inicio_precursor_mes')) fallbackPayload.inicio_precursor_mes = nextInicioPrecursorMes;
                        if (!msg.includes('fecha_nombramiento')) fallbackPayload.fecha_nombramiento = nextFechaNombramiento;
                        const { error: retryErr } = await supabase
                            .from('publicadores')
                            .update(fallbackPayload)
                            .eq('id', roleEditTarget.pubId);
                        if (retryErr && !retryErr.message?.includes('rol')) throw retryErr;
                    } else if (!msg.includes('rol')) {
                        throw pubFullErr;
                    }
                }
            }

            // 2. Update miembros_grupo table
            if (roleEditTarget.memberId) {
                const { error: memErr } = await supabase
                    .from('miembros_grupo')
                    .update({ rol: canonicalRole })
                    .eq('id', roleEditTarget.memberId);
                if (memErr && !memErr.message?.includes('rol') && memErr.code !== 'PGRST204') {
                    throw memErr;
                }
            }

            // 3. Preserve historical role before effectiveYm & update reports from effectiveYm onward
            const { data: pubReports } = await supabase
                .from('informes_ministerio')
                .select('id, mes, notas')
                .eq('congregation_id', congregationId)
                .ilike('publicador_nombre', roleEditTarget.nombre);

            const isAux = roleService === 'Precursor Auxiliar';
            const roleChanged = canonicalRole !== roleEditTarget.originalSystemRole;
            let hasEffectiveMonthReport = false;

            for (const rep of pubReports || []) {
                const repMes = (rep.mes || '').trim();
                if (!repMes) continue;
                let notas = rep.notas || '';

                if (repMes < effectiveYm) {
                    if (roleChanged && !/\{\{rol:.*?\}\}/.test(notas)) {
                        const prevNotas = `${notas} {{rol:${roleEditTarget.originalSystemRole}}}`.trim();
                        await supabase.from('informes_ministerio').update({ notas: prevNotas }).eq('id', rep.id);
                    }
                    continue;
                }

                if (repMes === effectiveYm) {
                    hasEffectiveMonthReport = true;
                }

                let nextNotas = notas
                    .replace(/\{\{rol:.*?\}\}/g, '')
                    .replace(/\{\{precursor_auxiliar:(true|false)\}\}/g, '')
                    .trim();
                nextNotas = `${nextNotas} {{rol:${canonicalRole}}}`.trim();
                if (isAux && repMes === effectiveYm) {
                    nextNotas = `${nextNotas} {{precursor_auxiliar:true}}`.trim();
                }

                await supabase
                    .from('informes_ministerio')
                    .update({
                        notas: nextNotas,
                        ...(isAux && repMes === effectiveYm ? { participo: true } : {}),
                    })
                    .eq('id', rep.id);
            }

            if (isAux && !hasEffectiveMonthReport) {
                const auxNotas = `${roleEditTarget.grupoId ? `{{grupo_id:${roleEditTarget.grupoId}}} ` : ''}{{rol:${canonicalRole}}} {{precursor_auxiliar:true}}`.trim();
                await supabase.from('informes_ministerio').insert([
                    {
                        publicador_nombre: roleEditTarget.nombre,
                        mes: effectiveYm,
                        horas: 0,
                        horas_especiales: 0,
                        estudios: 0,
                        participo: true,
                        notas: auxNotas,
                        congregation_id: congregationId,
                    },
                ]);
            }

            // 4. Sync Rol de Grupos local state & draft (autocompleteList, grupos, sinGrupoExtras, manualCargo)
            const normTarget = normalizeString(roleEditTarget.nombre);
            const cleanedShort = cleanRole(shortCargo);

            setAutocompleteList(prev =>
                prev.map(item =>
                    normalizeString(item.nombre) === normTarget
                        ? { ...item, cargo: cleanedShort, pubId: roleEditTarget.pubId ?? item.pubId }
                        : item
                )
            );

            let draftChanged = false;
            const nextGrupos = grupos.map(grp => ({
                ...grp,
                filas: grp.filas.map(row => {
                    if (row.nombre && normalizeString(row.nombre.trim()) === normTarget && cleanRole(row.cargo || 'PUB') !== cleanedShort) {
                        draftChanged = true;
                        return { ...row, cargo: cleanedShort };
                    }
                    return row;
                }),
            }));

            const nextExtras = { ...sinGrupoExtras };
            if (nextExtras[normTarget] && cleanRole(nextExtras[normTarget].cargo || 'PUB') !== cleanedShort) {
                nextExtras[normTarget] = { ...nextExtras[normTarget], cargo: cleanedShort };
                draftChanged = true;
            }

            if (manualName && normalizeString(manualName.trim()) === normTarget) {
                setManualCargo(cleanedShort);
            }

            if (draftChanged) {
                setGrupos(nextGrupos);
                setSinGrupoExtras(nextExtras);
                saveToLocalStorage(
                    titulo, subtitulo, fontSize, nextGrupos,
                    pageMargin, rowPadding, groupGap, titleFontSize, subtitleFontSize, groupFontSizes, false, nextExtras
                );
            }

            showToast(
                `Cargo de ${roleEditTarget.nombre} guardado (${cleanedShort} · desde ${effectiveDate}).`,
                'success'
            );
            setRoleEditTarget(null);
        } catch (err: any) {
            console.error("Error saving publisher role to Mi Grupo:", err);
            showToast(`No se pudo guardar el cargo: ${err?.message || 'Error desconocido'}`, 'error');
        } finally {
            setRoleSaving(false);
        }
    };

    const applyPickerAssignment = (
        pub: { nombre: string; z: string; cargo: string },
        mode: 'assign' | 'move' | 'swap',
        sourceAssignment?: { grpIdx: number; rIdx: number }
    ) => {
        if (!pickerTarget || isReadOnly) return;
        const { grpIdx: targetGrpIdx, rIdx: targetRIdx } = pickerTarget;
        const targetGrp = grupos.find(g => g.index === targetGrpIdx);
        const targetOldRow = targetGrp?.filas[targetRIdx] || { n: String(targetRIdx + 1), z: '', nombre: '', cargo: '' };

        const nextGrupos = grupos.map(grp => ({
            ...grp,
            filas: grp.filas.map(r => ({ ...r })),
        }));

        const targetGrpObj = nextGrupos.find(g => g.index === targetGrpIdx);
        if (!targetGrpObj || !targetGrpObj.filas[targetRIdx]) return;

        targetGrpObj.filas[targetRIdx] = {
            ...targetGrpObj.filas[targetRIdx],
            nombre: pub.nombre,
            z: pub.z || '',
            cargo: cleanRole(pub.cargo || 'PUB'),
        };

        if (sourceAssignment && (sourceAssignment.grpIdx !== targetGrpIdx || sourceAssignment.rIdx !== targetRIdx)) {
            const sourceGrpObj = nextGrupos.find(g => g.index === sourceAssignment.grpIdx);
            if (sourceGrpObj && sourceGrpObj.filas[sourceAssignment.rIdx]) {
                if (mode === 'move') {
                    sourceGrpObj.filas[sourceAssignment.rIdx] = {
                        ...sourceGrpObj.filas[sourceAssignment.rIdx],
                        nombre: '',
                        z: '',
                        cargo: '',
                    };
                } else if (mode === 'swap') {
                    sourceGrpObj.filas[sourceAssignment.rIdx] = {
                        ...sourceGrpObj.filas[sourceAssignment.rIdx],
                        nombre: targetOldRow.nombre || '',
                        z: targetOldRow.z || '',
                        cargo: targetOldRow.nombre ? cleanRole(targetOldRow.cargo || 'PUB') : '',
                    };
                }
            }
        }

        const nextExtras = { ...sinGrupoExtras };
        delete nextExtras[normalizeString(pub.nombre)];
        setGrupos(nextGrupos);
        setSinGrupoExtras(nextExtras);
        saveToLocalStorage(titulo, subtitulo, fontSize, nextGrupos, pageMargin, rowPadding, groupGap, titleFontSize, subtitleFontSize, groupFontSizes, false, nextExtras);
        setPickerTarget(null);
        showToast(
            mode === 'swap'
                ? `Intercambiado: ${pub.nombre} ahora en ${targetGrpObj.nombreGrupo}.`
                : mode === 'move'
                    ? `Movido: ${pub.nombre} a ${targetGrpObj.nombreGrupo}.`
                    : `Asignado: ${pub.nombre}.`,
            'success'
        );
    };

    const handleSaveManualPickerRow = () => {
        if (!pickerTarget || isReadOnly) return;
        const { grpIdx, rIdx } = pickerTarget;
        const trimmedName = manualName.trim();
        const cleanZ = manualZ.trim().toUpperCase();
        const cleanCargoVal = trimmedName ? cleanRole(manualCargo || 'PUB') : '';

        if ((manualTargetGrpIdx === 0 || manualTargetGrpIdx === -1) && trimmedName) {
            const destMode: 'sin_grupo' | 'inactivos' = manualTargetGrpIdx === -1 ? 'inactivos' : 'sin_grupo';
            saveHistorySnapshot(`Antes de pasar a ${trimmedName} a ${destMode === 'inactivos' ? 'Inactivos' : 'Sin grupo'}`, {
                titulo, subtitulo, fontSize, grupos, pageMargin, rowPadding, groupGap, titleFontSize, subtitleFontSize, groupFontSizes, sinGrupoExtras, updatedAt: Date.now()
            });
            const nextGrupos = grupos.map(grp => {
                if (grp.index !== grpIdx) return grp;
                const remaining = grp.filas.filter((_, idx) => idx !== rIdx);
                return { ...grp, filas: compactAndRenumberRows(remaining) };
            });
            const nextExtras = {
                ...sinGrupoExtras,
                [normalizeString(trimmedName)]: {
                    nombre: trimmedName,
                    z: cleanZ,
                    cargo: cleanCargoVal || 'PUB',
                    targetGroup: destMode,
                },
            };
            setGrupos(nextGrupos);
            setSinGrupoExtras(nextExtras);
            setPickerBatchKeys([]);
            saveToLocalStorage(titulo, subtitulo, fontSize, nextGrupos, pageMargin, rowPadding, groupGap, titleFontSize, subtitleFontSize, groupFontSizes, true, nextExtras);
            setPickerTarget(null);
            showToast(`${trimmedName} enviado a ${destMode === 'inactivos' ? 'Inactivos' : 'Sin grupo'} (borrador).`, 'success');
            return;
        }

        if (manualTargetGrpIdx !== grpIdx && trimmedName) {
            saveHistorySnapshot(`Antes de mover a ${trimmedName} al Grupo ${manualTargetGrpIdx}`, {
                titulo, subtitulo, fontSize, grupos, pageMargin, rowPadding, groupGap, titleFontSize, subtitleFontSize, groupFontSizes, sinGrupoExtras, updatedAt: Date.now()
            });
            const nextGrupos = grupos.map(grp => {
                if (grp.index === grpIdx) {
                    const remaining = grp.filas.filter((_, idx) => idx !== rIdx);
                    return { ...grp, filas: compactAndRenumberRows(remaining) };
                }
                if (grp.index === manualTargetGrpIdx) {
                    const occupied = grp.filas.filter(r => r.nombre && r.nombre.trim() !== '');
                    occupied.push({
                        n: String(occupied.length + 1),
                        z: cleanZ,
                        nombre: trimmedName,
                        cargo: cleanCargoVal,
                    });
                    const total = Math.max(21, occupied.length);
                    const padded: GroupRow[] = occupied.map((r, idx) => ({ ...r, n: String(idx + 1) }));
                    for (let i = occupied.length; i < total; i++) {
                        padded.push({ n: String(i + 1), z: '', nombre: '', cargo: '' });
                    }
                    return { ...grp, filas: padded };
                }
                return grp;
            });
            const targetGrpName = nextGrupos.find(g => g.index === manualTargetGrpIdx)?.nombreGrupo || `Grupo ${manualTargetGrpIdx}`;
            const nextExtras = { ...sinGrupoExtras };
            delete nextExtras[normalizeString(trimmedName)];
            setGrupos(nextGrupos);
            setSinGrupoExtras(nextExtras);
            setPickerBatchKeys([]);
            saveToLocalStorage(titulo, subtitulo, fontSize, nextGrupos, pageMargin, rowPadding, groupGap, titleFontSize, subtitleFontSize, groupFontSizes, true, nextExtras);
            setPickerTarget(null);
            showToast(`${trimmedName} movido a ${targetGrpName}.`, 'success');
            return;
        }

        const nextGrupos = grupos.map(grp => {
            if (grp.index !== grpIdx) return grp;
            const nextFilas = grp.filas.map((row, idx) => {
                if (idx !== rIdx) return row;
                return {
                    ...row,
                    nombre: trimmedName,
                    z: cleanZ,
                    cargo: cleanCargoVal,
                };
            });
            return { ...grp, filas: nextFilas };
        });
        setGrupos(nextGrupos);
        saveToLocalStorage(titulo, subtitulo, fontSize, nextGrupos);
        setPickerTarget(null);
        showToast('Fila actualizada.', 'success');
    };

    const handleClearPickerRow = () => {
        if (!pickerTarget || isReadOnly) return;
        const { grpIdx, rIdx } = pickerTarget;
        const nextGrupos = grupos.map(grp => {
            if (grp.index !== grpIdx) return grp;
            const nextFilas = grp.filas.map((row, idx) =>
                idx === rIdx ? { ...row, nombre: '', z: '', cargo: '' } : row
            );
            return { ...grp, filas: nextFilas };
        });
        setGrupos(nextGrupos);
        saveToLocalStorage(titulo, subtitulo, fontSize, nextGrupos);
        setPickerTarget(null);
        showToast('Fila vaciada.', 'info');
    };

    const renderCargoCell = (grpIdx: number, row: GroupRow, rIdx: number) => {
        return (
            <td className="focus:outline-none text-center border border-slate-400 font-semibold relative group/cargo" style={getRoleCellStyles(displayRole(row.cargo, row.nombre), row.nombre)}>
                <div
                    contentEditable={!isEffectiveReadOnly}
                    suppressContentEditableWarning
                    onBlur={(e) => {
                        const val = e.currentTarget.textContent || '';
                        handleCellChange(grpIdx, rIdx, 'cargo', val);
                    }}
                >
                    {displayRole(row.cargo, row.nombre)}
                </div>
                {!isEffectiveReadOnly && !(isSaving || isSavingPNG) && (
                    <div className="absolute right-0 top-0 bottom-0 w-4 flex flex-col opacity-0 group-hover/cargo:opacity-100 focus-within:opacity-100 print-hidden bg-white/95 border-l border-slate-300 select-none z-10 overflow-hidden" contentEditable={false}>
                        <button
                            type="button"
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => handleMoveRowUp(grpIdx, rIdx)}
                            className="w-4 flex-1 p-0 m-0 bg-transparent hover:bg-blue-600 text-slate-600 hover:text-white rounded-none border-0 flex items-center justify-center transition-colors cursor-pointer leading-none"
                            title="Subir 1 fila"
                        >
                            <ChevronUp className="w-2.5 h-2.5 shrink-0" />
                        </button>
                        <button
                            type="button"
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => handleMoveRowDown(grpIdx, rIdx)}
                            className="w-4 flex-1 p-0 m-0 bg-transparent hover:bg-blue-600 text-slate-600 hover:text-white rounded-none border-0 border-t border-slate-200 flex items-center justify-center transition-colors cursor-pointer leading-none"
                            title="Bajar 1 fila"
                        >
                            <ChevronDown className="w-2.5 h-2.5 shrink-0" />
                        </button>
                    </div>
                )}
            </td>
        );
    };

    return (
        <div className={`min-h-screen font-sans antialiased transition-colors duration-200 ${
            isPrintPreview ? 'bg-slate-950 text-slate-100 p-0 overflow-x-auto select-none' : 'bg-[var(--bg-color)] text-[var(--text-color)] p-2 sm:p-4'
        }`}>
            
            {isPrintPreview ? (
                 /* BEAUTIFUL PRINT PREVIEW DIRECT-BAR */
                 <div className="print-hidden bg-slate-950 border-b border-slate-800 py-3 px-4 sm:px-6 sticky top-[52px] sm:top-[58px] z-20 shadow-lg flex flex-col gap-3 text-slate-100 max-w-full">
                     <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 w-full">
                         <div className="flex items-center gap-3">
                             <button 
                                 onClick={() => setIsPrintPreview(false)}
                                 className="bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition text-xs font-semibold border border-slate-700 active:scale-95"
                             >
                                 <ArrowLeft className="w-3.5 h-3.5" />
                                 Volver a Editar
                             </button>
                             <div className="h-4 w-[1px] bg-slate-800 hidden sm:block" />
                             <div>
                                 <h2 className="text-xs sm:text-sm font-bold text-slate-200 flex items-center gap-2">
                                     <span className="px-1.5 py-0.5 bg-indigo-500/20 text-indigo-400 rounded text-[9px] uppercase font-black tracking-wider">
                                         VISTA PREVIA
                                     </span>
                                     Previsualización de Impresión
                                 </h2>
                                 <p className="text-[10px] text-slate-400">
                                     Formato de hoja A4 Portrait. Los botones de edición y controles táctiles están ocultos.
                                 </p>
                             </div>
                         </div>

                         <div className="flex flex-wrap items-center gap-2">
                             <span className="text-[9px] font-mono bg-slate-800 text-indigo-300 border border-slate-700 px-2 py-1 rounded hidden md:inline-block">
                                 AJUSTE EXACTO: 1 HOJA A4
                             </span>

                             {/* PDF, Excel, PNG & Imprimir */}
                             <button 
                                 onClick={handleDownloadPDF} 
                                 disabled={isSaving || isSavingPNG || isExportingExcel}
                                 className="bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-semibold px-3 py-2 rounded-lg flex items-center gap-1.5 transition shadow active:scale-95 cursor-pointer"
                             >
                                 <FileDown className="w-3.5 h-3.5" />
                                 {isSaving ? 'Generando...' : 'Descargar PDF'}
                             </button>

                             <button 
                                 onClick={handleDownloadExcel} 
                                 disabled={isSaving || isSavingPNG || isExportingExcel}
                                 className="bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-semibold px-3 py-2 rounded-lg flex items-center gap-1.5 transition shadow active:scale-95 cursor-pointer"
                                 title="Descargar Excel (.xlsx) conservando colores y bordes"
                             >
                                 <FileSpreadsheet className="w-3.5 h-3.5" />
                                 {isExportingExcel ? 'Generando...' : 'Descargar Excel'}
                             </button>

                             <button 
                                 onClick={handleDownloadPNG} 
                                 disabled={isSaving || isSavingPNG || isExportingExcel}
                                 className="bg-purple-600 hover:bg-purple-700 disabled:opacity-50 text-white text-xs font-semibold px-3 py-2 rounded-lg flex items-center gap-1.5 transition shadow active:scale-95 cursor-pointer"
                             >
                                 <FileDown className="w-3.5 h-3.5" />
                                 {isSavingPNG ? 'Generando PNG...' : 'PNG 4K'}
                             </button>

                             <button 
                                 onClick={() => window.print()} 
                                 className="bg-slate-700 hover:bg-slate-600 text-white text-xs font-semibold px-3 py-2 rounded-lg flex items-center gap-1.5 transition shadow active:scale-95 cursor-pointer"
                             >
                                 <Printer className="w-3.5 h-3.5" />
                                 Imprimir / Guardar
                             </button>

                             <button 
                                 onClick={() => setIsPrintPreview(false)}
                                 className="text-slate-400 hover:text-slate-200 w-8 h-8 p-0 flex items-center justify-center rounded transition cursor-pointer"
                                 title="Cerrar vista previa"
                             >
                                 <X className="w-4 h-4" />
                             </button>
                         </div>
                     </div>

                     {/* INTERACTIVE MARGINS & LAYOUT SLIDERS IN PRINT PREVIEW MODE */}
                     <div className="pt-2.5 border-t border-slate-800/80 space-y-2.5 text-xs">
                         <div className="flex items-center justify-between gap-2">
                             <div className="flex items-center gap-1.5 text-blue-400 font-semibold">
                                 <Settings className="w-3.5 h-3.5" />
                                 <span>Ajustar Márgenes / Diseño en Tiempo Real</span>
                             </div>
                             <button 
                                 onClick={() => {
                                     setPageMargin(10);
                                     setRowPadding(3);
                                     setGroupGap(12);
                                     setTitleFontSize(18);
                                     setSubtitleFontSize(11);
                                     setFontSize(10);
                                     const defaultGrpsSizes = [10, 10, 10, 10, 10, 10];
                                     setGroupFontSizes(defaultGrpsSizes);
                                     saveToLocalStorage(titulo, subtitulo, 10, grupos, 10, 3, 12, 18, 11, defaultGrpsSizes);
                                 }}
                                 className="text-slate-400 hover:text-rose-400 font-semibold px-2.5 py-1 rounded border border-slate-800 hover:border-rose-400/30 transition-all cursor-pointer hover:bg-rose-400/5 whitespace-nowrap"
                                 title="Volver a los valores predeterminados"
                             >
                                 Restablecer
                             </button>
                         </div>

                         <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                             {/* Page Margin Slider */}
                             <div className="flex items-center gap-2 bg-slate-900 px-3 py-1.5 rounded-lg border border-slate-800 min-w-0">
                                 <span className="font-semibold text-slate-400 truncate">Margen de Hoja:</span>
                                 <input 
                                     type="range" 
                                     min="4" 
                                     max="24" 
                                     value={pageMargin} 
                                     className="flex-1 min-w-0 h-1 bg-slate-800 rounded-lg cursor-pointer accent-blue-500"
                                     onChange={(e) => {
                                         const val = Number(e.target.value);
                                         setPageMargin(val);
                                         saveToLocalStorage(titulo, subtitulo, fontSize, grupos, val, rowPadding, groupGap, titleFontSize, subtitleFontSize, groupFontSizes);
                                     }}
                                 />
                                 <span className="font-mono tabular-nums font-bold text-slate-200 min-w-[38px] text-right shrink-0">{pageMargin}mm</span>
                             </div>
 
                             {/* Row Padding Slider */}
                             <div className="flex items-center gap-2 bg-slate-900 px-3 py-1.5 rounded-lg border border-slate-800 min-w-0">
                                 <span className="font-semibold text-slate-400 truncate">Filas (Relleno):</span>
                                 <input 
                                     type="range" 
                                     min="1" 
                                     max="12" 
                                     step="0.5"
                                     value={rowPadding} 
                                     className="flex-1 min-w-0 h-1 bg-slate-800 rounded-lg cursor-pointer accent-blue-500"
                                     onChange={(e) => {
                                         const val = Number(e.target.value);
                                         setRowPadding(val);
                                         saveToLocalStorage(titulo, subtitulo, fontSize, grupos, pageMargin, val, groupGap, titleFontSize, subtitleFontSize, groupFontSizes);
                                     }}
                                 />
                                 <span className="font-mono tabular-nums font-bold text-slate-200 min-w-[38px] text-right shrink-0">{rowPadding}px</span>
                             </div>
 
                             {/* Gap Spacing Slider */}
                             <div className="flex items-center gap-2 bg-slate-900 px-3 py-1.5 rounded-lg border border-slate-800 min-w-0">
                                 <span className="font-semibold text-slate-400 truncate">Separación Cuadros:</span>
                                 <input 
                                     type="range" 
                                     min="4" 
                                     max="24" 
                                     value={groupGap} 
                                     className="flex-1 min-w-0 h-1 bg-slate-800 rounded-lg cursor-pointer accent-blue-500"
                                     onChange={(e) => {
                                         const val = Number(e.target.value);
                                         setGroupGap(val);
                                         saveToLocalStorage(titulo, subtitulo, fontSize, grupos, pageMargin, rowPadding, val, titleFontSize, subtitleFontSize, groupFontSizes);
                                     }}
                                 />
                                 <span className="font-mono tabular-nums font-bold text-slate-200 min-w-[38px] text-right shrink-0">{groupGap}px</span>
                             </div>

                             {/* Title Font Size Slider */}
                             <div className="flex items-center gap-2 bg-slate-900 px-3 py-1.5 rounded-lg border border-slate-800 min-w-0">
                                 <span className="font-semibold text-slate-400 truncate">Letra Título:</span>
                                 <input 
                                     type="range" 
                                     min="12" 
                                     max="28" 
                                     value={titleFontSize} 
                                     className="flex-1 min-w-0 h-1 bg-slate-800 rounded-lg cursor-pointer accent-blue-500"
                                     onChange={(e) => {
                                         const val = Number(e.target.value);
                                         setTitleFontSize(val);
                                         saveToLocalStorage(titulo, subtitulo, fontSize, grupos, pageMargin, rowPadding, groupGap, val, subtitleFontSize, groupFontSizes);
                                     }}
                                 />
                                 <span className="font-mono tabular-nums font-bold text-slate-200 min-w-[38px] text-right shrink-0">{titleFontSize}px</span>
                             </div>

                             {/* Subtitle Font Size Slider */}
                            <div className="flex items-center gap-2 bg-slate-900 px-3 py-1.5 rounded-lg border border-slate-800 min-w-0">
                                <span className="font-semibold text-slate-400 truncate">Letra Subtítulo:</span>
                                <input 
                                    type="range" 
                                    min="8" 
                                    max="18" 
                                    value={subtitleFontSize} 
                                    className="flex-1 min-w-0 h-1 bg-slate-800 rounded-lg cursor-pointer accent-blue-500"
                                    onChange={(e) => {
                                        const val = Number(e.target.value);
                                        setSubtitleFontSize(val);
                                        saveToLocalStorage(titulo, subtitulo, fontSize, grupos, pageMargin, rowPadding, groupGap, titleFontSize, val, groupFontSizes);
                                    }}
                                />
                                <span className="font-mono tabular-nums font-bold text-slate-200 min-w-[38px] text-right shrink-0">{subtitleFontSize}px</span>
                            </div>

                            {/* Publishers Font Size Slider */}
                            <div className="flex items-center gap-2 bg-slate-900 px-3 py-1.5 rounded-lg border border-slate-800 min-w-0">
                                <span className="font-semibold text-slate-400 truncate">Letra Publicadores:</span>
                                <input 
                                    type="range" 
                                    min="8" 
                                    max="14" 
                                    value={fontSize} 
                                    className="flex-1 min-w-0 h-1 bg-slate-800 rounded-lg cursor-pointer accent-blue-500"
                                    onChange={(e) => {
                                        const val = Number(e.target.value);
                                        setFontSize(val);
                                        saveToLocalStorage(titulo, subtitulo, val, grupos);
                                    }}
                                />
                                <span className="font-mono tabular-nums font-bold text-slate-200 min-w-[38px] text-right shrink-0">{fontSize}px</span>
                            </div>
                         </div>
                     </div>
                 </div>
             ) : (
                 /* ORGANIZED CONTROL BAR (HIDDEN IN PRINT) */
                 <div className="print-hidden max-w-[21.5cm] mx-auto mb-3.5 ds-card p-3 sm:p-4">
                    <div className="flex flex-col gap-2.5">
                        {/* Row 1: Title + Turso draft state | Sync & Preview */}
                        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-2.5">
                            <div className="min-w-0">
                                <h1 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white tracking-tight m-0 truncate">
                                    {titulo || "Rol de Grupos"}
                                </h1>
                                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 mb-0 flex items-center gap-1.5 flex-wrap">
                                    <span>Borrador en Turso (aparte de Mi Grupo)</span>
                                    {tursoSyncStatus === 'saving' && (
                                        <span className="font-semibold text-blue-600 dark:text-blue-400">· Guardando...</span>
                                    )}
                                    {(tursoSyncStatus === 'saved' || showSuccessBadge) && (
                                        <span className="font-semibold text-emerald-700 dark:text-emerald-400 inline-flex items-center gap-0.5">
                                            · <Check className="w-3 h-3 shrink-0" /> Guardado
                                        </span>
                                    )}
                                    {tursoSyncStatus === 'error' && (
                                        <span className="font-semibold text-amber-600 dark:text-amber-400">· Guardado local</span>
                                    )}
                                </p>
                            </div>

                            <div className="flex flex-wrap items-center gap-2 shrink-0">
                                {!isReadOnly && (
                                    <>
                                        <button
                                            type="button"
                                            onClick={handleSyncFromDatabase}
                                            disabled={isSyncing}
                                            className="ds-btn-secondary h-8 px-3 text-xs font-semibold cursor-pointer disabled:opacity-50 whitespace-nowrap"
                                            title="Traer los grupos, miembros y zonas actuales desde Mi Grupo hacia este borrador"
                                        >
                                            <RefreshCw className={`w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0 ${isSyncing ? 'animate-spin' : ''}`} />
                                            <span>Mi Grupo → Rol</span>
                                        </button>

                                        <button
                                            type="button"
                                            onClick={handleOpenSyncToMiGrupo}
                                            disabled={syncApplying}
                                            className="h-8 px-3 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50 shadow-sm whitespace-nowrap"
                                            title="Revisar cambios del borrador y aplicar aprobados en Mi Grupo"
                                        >
                                            <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                                            <span>Rol → Mi Grupo</span>
                                        </button>
                                    </>
                                )}

                                <button 
                                    type="button"
                                    onClick={() => setIsPrintPreview(true)} 
                                    className="ds-btn-secondary h-8 px-3 text-xs font-semibold cursor-pointer whitespace-nowrap"
                                    title="Ver previsualización exacta antes de imprimir"
                                >
                                    <Eye className="w-3.5 h-3.5 text-slate-600 dark:text-slate-300 shrink-0" />
                                    <span>Vista Previa</span>
                                </button>
                            </div>
                        </div>

                        {/* Row 2: Export left | Backup & Drawers right */}
                        <div className="pt-2.5 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-1.5">
                                <button 
                                    type="button"
                                    onClick={handleDownloadPDF} 
                                    disabled={isSaving || isSavingPNG || isExportingExcel}
                                    className="h-8 px-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
                                >
                                    <FileDown className="w-3.5 h-3.5 shrink-0" />
                                    <span>{isSaving ? 'PDF...' : 'PDF'}</span>
                                </button>

                                <button 
                                    type="button"
                                    onClick={handleDownloadExcel} 
                                    disabled={isSaving || isSavingPNG || isExportingExcel}
                                    className="h-8 px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
                                    title="Descargar Excel (.xlsx) conservando colores y formato"
                                >
                                    <FileSpreadsheet className="w-3.5 h-3.5 shrink-0" />
                                    <span>{isExportingExcel ? 'Excel...' : 'Excel'}</span>
                                </button>

                                <button 
                                    type="button"
                                    onClick={handleDownloadPNG} 
                                    disabled={isSaving || isSavingPNG || isExportingExcel}
                                    className="ds-btn-secondary h-8 px-2.5 text-xs font-semibold cursor-pointer disabled:opacity-50"
                                >
                                    <FileDown className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400 shrink-0" />
                                    <span>{isSavingPNG ? 'PNG...' : 'PNG'}</span>
                                </button>

                                <button 
                                    type="button"
                                    onClick={() => window.print()} 
                                    className="ds-btn-secondary h-8 px-2.5 text-xs font-semibold cursor-pointer"
                                >
                                    <Printer className="w-3.5 h-3.5 text-slate-600 dark:text-slate-300 shrink-0" />
                                    <span>Imprimir</span>
                                </button>
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5">
                                <button 
                                    type="button"
                                    onClick={handleExportBackup} 
                                    className="ds-btn-secondary h-8 px-2.5 text-xs font-semibold cursor-pointer"
                                    title="Descargar copia de seguridad .json"
                                >
                                    <Download className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                                    <span className="hidden sm:inline">Guardar PC</span>
                                </button>

                                <button 
                                    type="button"
                                    onClick={() => fileInputRef.current?.click()} 
                                    className="ds-btn-secondary h-8 px-2.5 text-xs font-semibold cursor-pointer"
                                    title="Cargar copia de seguridad .json"
                                >
                                    <Upload className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                                    <span className="hidden sm:inline">Cargar PC</span>
                                </button>
                                <input 
                                    type="file" 
                                    ref={fileInputRef} 
                                    className="hidden" 
                                    accept=".json" 
                                    onChange={handleImportBackup} 
                                />

                                <button 
                                    type="button"
                                    onClick={() => setShowHistoryModal(true)} 
                                    className="ds-btn-secondary h-8 px-2.5 text-xs font-semibold cursor-pointer"
                                    title="Ver historial de autoguardados"
                                >
                                    <History className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                                    <span className="hidden sm:inline">Historial</span>
                                </button>

                                <div className="h-5 w-[1px] bg-slate-200 dark:bg-slate-700 mx-0.5 hidden sm:block" />

                                {!isEffectiveReadOnly && (
                                    <>
                                        <button
                                            type="button"
                                            onClick={openBatchUnassignedPicker}
                                            className={`h-8 px-2.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer ${
                                                unassignedCount > 0
                                                    ? 'bg-amber-50 dark:bg-amber-950/50 border-amber-300 dark:border-amber-700 text-amber-800 dark:text-amber-300 hover:bg-amber-100'
                                                    : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50'
                                            }`}
                                            title="Ver publicadores sin grupo para decidir a qué grupo asignarlos después"
                                        >
                                            <Users className="w-3.5 h-3.5 shrink-0" />
                                            <span>Sin grupo</span>
                                            <span className={`px-1.5 py-0 rounded text-[10px] font-mono tabular-nums font-bold ${
                                                unassignedCount > 0
                                                    ? 'bg-amber-200/80 dark:bg-amber-900 text-amber-900 dark:text-amber-100'
                                                    : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                                            }`}>
                                                {unassignedCount}
                                            </span>
                                        </button>

                                        <button
                                            type="button"
                                            onClick={openBatchInactivesPicker}
                                            className={`h-8 px-2.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer ${
                                                inactivesAndCandidatesCount > 0
                                                    ? 'bg-rose-50 dark:bg-rose-950/50 border-rose-300 dark:border-rose-700 text-rose-800 dark:text-rose-300 hover:bg-rose-100'
                                                    : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50'
                                            }`}
                                            title="Ver publicadores inactivos o por ser inactivos (6 meses sin predicar) para pasar de grupo o a Inactivos"
                                        >
                                            <Ban className="w-3.5 h-3.5 shrink-0" />
                                            <span>Inactivos</span>
                                            <span className={`px-1.5 py-0 rounded text-[10px] font-mono tabular-nums font-bold ${
                                                inactivesAndCandidatesCount > 0
                                                    ? 'bg-rose-200/80 dark:bg-rose-900 text-rose-900 dark:text-rose-100'
                                                    : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                                            }`}>
                                                {inactivesAndCandidatesCount}
                                            </span>
                                        </button>
                                    </>
                                )}

                                <button
                                    type="button"
                                    onClick={() => setShowFiltersPanel(prev => !prev)}
                                    className={`h-8 px-2.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer ${
                                        showFiltersPanel || hasActiveViewFilters
                                            ? 'bg-blue-50 dark:bg-blue-950/60 border-blue-300 dark:border-blue-700 text-blue-700 dark:text-blue-300'
                                            : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50'
                                    }`}
                                >
                                    <Filter className="w-3.5 h-3.5 shrink-0" />
                                    <span>Filtros</span>
                                    <ChevronDown className={`w-3 h-3 shrink-0 transition-transform ${(showFiltersPanel || hasActiveViewFilters) ? 'rotate-180' : ''}`} />
                                </button>

                                <button
                                    type="button"
                                    onClick={() => setShowLayoutSettings(prev => !prev)}
                                    className={`h-8 px-2.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer ${
                                        showLayoutSettings
                                            ? 'bg-blue-50 dark:bg-blue-950/60 border-blue-300 dark:border-blue-700 text-blue-700 dark:text-blue-300'
                                            : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50'
                                    }`}
                                >
                                    <Settings className="w-3.5 h-3.5 shrink-0" />
                                    <span>Diseño</span>
                                    <ChevronDown className={`w-3 h-3 shrink-0 transition-transform ${showLayoutSettings ? 'rotate-180' : ''}`} />
                                </button>
                            </div>
                        </div>
                    </div>

                    {/* COLLAPSIBLE FILTERS DRAWER */}
                    {(showFiltersPanel || hasActiveViewFilters) && (
                        <div className="mt-3 pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2 text-xs">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                                    <Filter className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                                    <span>Filtrar vista</span>
                                </span>
                                <div className="flex items-center gap-1.5">
                                    {!isEffectiveReadOnly && (
                                        <button
                                            type="button"
                                            onClick={() => setIsFilterPickerMode(prev => !prev)}
                                            className={`h-7 px-2.5 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 transition cursor-pointer ${
                                                isFilterPickerMode
                                                    ? 'bg-blue-600 border-blue-600 text-white'
                                                    : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100'
                                            }`}
                                            title="Al tocar un nombre en la tabla se abre el menú directamente"
                                        >
                                            <ChevronsUpDown className="w-3 h-3 shrink-0" />
                                            <span>{isFilterPickerMode ? 'Tocar nombre: Menú' : 'Tocar nombre: Escribir'}</span>
                                        </button>
                                    )}
                                    {hasActiveViewFilters && (
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setFilterSearch("");
                                                setFilterGroup("all");
                                                setFilterRole("all");
                                                setFilterZone("all");
                                            }}
                                            className="h-7 px-2.5 rounded-lg border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                                        >
                                            <X className="w-3 h-3 shrink-0" />
                                            <span>Limpiar</span>
                                        </button>
                                    )}
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2">
                                <div className="relative min-w-0">
                                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                                    <input
                                        type="text"
                                        value={filterSearch}
                                        onChange={(e) => setFilterSearch(e.target.value)}
                                        placeholder="Buscar nombre..."
                                        className="ds-input w-full h-8 min-h-0 py-1 pl-8 pr-7 text-xs"
                                    />
                                    {filterSearch && (
                                        <button
                                            type="button"
                                            onClick={() => setFilterSearch("")}
                                            className="absolute right-1.5 top-1/2 -translate-y-1/2 w-5 h-5 p-0 bg-transparent border-0 flex items-center justify-center rounded text-slate-400 hover:text-slate-700 cursor-pointer"
                                            title="Borrar búsqueda"
                                        >
                                            <X className="w-3 h-3 shrink-0" />
                                        </button>
                                    )}
                                </div>

                                <select
                                    value={filterGroup}
                                    onChange={(e) => setFilterGroup(e.target.value)}
                                    className="ds-select w-full h-8 min-h-0 py-1 px-2.5 text-xs font-semibold"
                                >
                                    <option value="all">Todos los grupos (6)</option>
                                    {grupos.map(g => (
                                        <option key={g.index} value={String(g.index)}>
                                            {g.nombreGrupo}
                                        </option>
                                    ))}
                                </select>

                                <select
                                    value={filterRole}
                                    onChange={(e) => setFilterRole(e.target.value)}
                                    className="ds-select w-full h-8 min-h-0 py-1 px-2.5 text-xs font-semibold"
                                >
                                    <option value="all">Todas las designaciones</option>
                                    <option value="ANC">Ancianos (ANC)</option>
                                    <option value="SM">Siervos Min. (SM)</option>
                                    <option value="PR">Precursor Regular (PR)</option>
                                    <option value="PA">Precursor Auxiliar (PA)</option>
                                    <option value="PE">Precursor Especial (PE)</option>
                                    <option value="PUB">Publicadores (PUB)</option>
                                </select>

                                <select
                                    value={filterZone}
                                    onChange={(e) => setFilterZone(e.target.value)}
                                    className="ds-select w-full h-8 min-h-0 py-1 px-2.5 text-xs font-semibold"
                                >
                                    <option value="all">Todas las zonas (Z)</option>
                                    {availableZones.map(z => (
                                        <option key={z} value={z}>
                                            Zona {z}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        </div>
                    )}

                    {/* COLLAPSIBLE DESIGN & MARGINS DRAWER */}
                    {showLayoutSettings && (
                        <div className="mt-3 pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2.5 text-xs select-none">
                            <div className="flex items-center justify-between gap-2">
                                <span className="font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                                    <Type className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                                    <span>Ajustes de Hoja A4</span>
                                </span>
                                <button 
                                    type="button"
                                    onClick={() => {
                                        setPageMargin(10);
                                        setRowPadding(3);
                                        setGroupGap(12);
                                        setTitleFontSize(18);
                                        setSubtitleFontSize(11);
                                        setFontSize(10);
                                        const defaultGrpsSizes = [10, 10, 10, 10, 10, 10];
                                        setGroupFontSizes(defaultGrpsSizes);
                                        saveToLocalStorage(titulo, subtitulo, 10, grupos, 10, 3, 12, 18, 11, defaultGrpsSizes);
                                    }}
                                    className="bg-white dark:bg-slate-800 text-slate-500 hover:text-rose-500 font-semibold px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 hover:border-rose-300 transition-all cursor-pointer whitespace-nowrap"
                                    title="Volver a los valores predeterminados"
                                >
                                    Restablecer
                                </button>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                                <div className="flex items-center gap-2 bg-slate-50 dark:bg-slate-800/70 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 min-w-0">
                                    <span className="font-semibold text-slate-600 dark:text-slate-300 truncate">Letra Nombres:</span>
                                    <input 
                                        type="range" 
                                        min="8" 
                                        max="14" 
                                        value={fontSize} 
                                        className="flex-1 min-w-0 h-1 bg-slate-300 dark:bg-slate-700 rounded-lg cursor-pointer accent-blue-600"
                                        onChange={(e) => {
                                            const size = Number(e.target.value);
                                            setFontSize(size);
                                            saveToLocalStorage(titulo, subtitulo, size, grupos);
                                        }}
                                    />
                                    <span className="font-mono tabular-nums font-bold text-slate-900 dark:text-white min-w-[34px] text-right shrink-0">{fontSize}px</span>
                                </div>

                                <div className="flex items-center gap-2 bg-slate-50 dark:bg-slate-800/70 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 min-w-0">
                                    <span className="font-semibold text-slate-600 dark:text-slate-300 truncate">Margen Hoja:</span>
                                    <input 
                                        type="range" 
                                        min="4" 
                                        max="24" 
                                        value={pageMargin} 
                                        className="flex-1 min-w-0 h-1 bg-slate-300 dark:bg-slate-700 rounded-lg cursor-pointer accent-blue-600"
                                        onChange={(e) => {
                                            const val = Number(e.target.value);
                                            setPageMargin(val);
                                            saveToLocalStorage(titulo, subtitulo, fontSize, grupos, val, rowPadding, groupGap, titleFontSize, subtitleFontSize, groupFontSizes);
                                        }}
                                    />
                                    <span className="font-mono tabular-nums font-bold text-slate-900 dark:text-white min-w-[38px] text-right shrink-0">{pageMargin}mm</span>
                                </div>

                                <div className="flex items-center gap-2 bg-slate-50 dark:bg-slate-800/70 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 min-w-0">
                                    <span className="font-semibold text-slate-600 dark:text-slate-300 truncate">Relleno Fila:</span>
                                    <input 
                                        type="range" 
                                        min="1" 
                                        max="12" 
                                        step="0.5"
                                        value={rowPadding} 
                                        className="flex-1 min-w-0 h-1 bg-slate-300 dark:bg-slate-700 rounded-lg cursor-pointer accent-blue-600"
                                        onChange={(e) => {
                                            const val = Number(e.target.value);
                                            setRowPadding(val);
                                            saveToLocalStorage(titulo, subtitulo, fontSize, grupos, pageMargin, val, groupGap, titleFontSize, subtitleFontSize, groupFontSizes);
                                        }}
                                    />
                                    <span className="font-mono tabular-nums font-bold text-slate-900 dark:text-white min-w-[38px] text-right shrink-0">{rowPadding}px</span>
                                </div>

                                <div className="flex items-center gap-2 bg-slate-50 dark:bg-slate-800/70 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 min-w-0">
                                    <span className="font-semibold text-slate-600 dark:text-slate-300 truncate">Separación:</span>
                                    <input 
                                        type="range" 
                                        min="4" 
                                        max="24" 
                                        value={groupGap} 
                                        className="flex-1 min-w-0 h-1 bg-slate-300 dark:bg-slate-700 rounded-lg cursor-pointer accent-blue-600"
                                        onChange={(e) => {
                                            const val = Number(e.target.value);
                                            setGroupGap(val);
                                            saveToLocalStorage(titulo, subtitulo, fontSize, grupos, pageMargin, rowPadding, val, titleFontSize, subtitleFontSize, groupFontSizes);
                                        }}
                                    />
                                    <span className="font-mono tabular-nums font-bold text-slate-900 dark:text-white min-w-[38px] text-right shrink-0">{groupGap}px</span>
                                </div>

                                <div className="flex items-center gap-2 bg-slate-50 dark:bg-slate-800/70 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 min-w-0">
                                    <span className="font-semibold text-slate-600 dark:text-slate-300 truncate">Letra Título:</span>
                                    <input 
                                        type="range" 
                                        min="12" 
                                        max="28" 
                                        value={titleFontSize} 
                                        className="flex-1 min-w-0 h-1 bg-slate-300 dark:bg-slate-700 rounded-lg cursor-pointer accent-blue-600"
                                        onChange={(e) => {
                                            const val = Number(e.target.value);
                                            setTitleFontSize(val);
                                            saveToLocalStorage(titulo, subtitulo, fontSize, grupos, pageMargin, rowPadding, groupGap, val, subtitleFontSize, groupFontSizes);
                                        }}
                                    />
                                    <span className="font-mono tabular-nums font-bold text-slate-900 dark:text-white min-w-[38px] text-right shrink-0">{titleFontSize}px</span>
                                </div>

                                <div className="flex items-center gap-2 bg-slate-50 dark:bg-slate-800/70 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 min-w-0">
                                    <span className="font-semibold text-slate-600 dark:text-slate-300 truncate">Letra Subtítulo:</span>
                                    <input 
                                        type="range" 
                                        min="8" 
                                        max="18" 
                                        value={subtitleFontSize} 
                                        className="flex-1 min-w-0 h-1 bg-slate-300 dark:bg-slate-700 rounded-lg cursor-pointer accent-blue-600"
                                        onChange={(e) => {
                                            const val = Number(e.target.value);
                                            setSubtitleFontSize(val);
                                            saveToLocalStorage(titulo, subtitulo, fontSize, grupos, pageMargin, rowPadding, groupGap, titleFontSize, val, groupFontSizes);
                                        }}
                                    />
                                    <span className="font-mono tabular-nums font-bold text-slate-900 dark:text-white min-w-[38px] text-right shrink-0">{subtitleFontSize}px</span>
                                </div>
                            </div>
                        </div>
                    )}
                 </div>
             )}

            {/* PRINT STYLE TAG INJECTS STATIC PAPER STYLES FOR THE REAL OUTPUT ONLY */}
            <style dangerouslySetInnerHTML={{__html: `
                @media print {
                    /* Establish high contrast and force background colors / colors */
                    * {
                        -webkit-print-color-adjust: exact !important;
                        print-color-adjust: exact !important;
                        color-adjust: exact !important;
                    }
                    
                    /* Hides system master headers/footers (page title, URL, date, page count) */
                    @page {
                        size: A4 portrait;
                        margin: 0 !important;
                    }
                    
                    /* Global body reset for print container alignment */
                    html, body {
                        background-color: #ffffff !important;
                        color: #000000 !important;
                        padding: 0 !important;
                        margin: 0 !important;
                        width: 210mm !important;
                        height: 297mm !important;
                        overflow: hidden !important;
                    }

                    /* Collapse standard headers, sidebars, navigation bars, control buttons, edit helpers */
                    body > :not(#printSheet),
                    header,
                    nav,
                    footer,
                    aside,
                    button,
                    input,
                    .print-hidden,
                    .print-hidden * {
                        display: none !important;
                        visibility: hidden !important;
                        height: 0 !important;
                        padding: 0 !important;
                        margin: 0 !important;
                        opacity: 0 !important;
                    }

                    /* Align React routing wrapper components to use full blank print canvas */
                    .app-container, main, .bg-slate-100 {
                        background: none !important;
                        background-color: transparent !important;
                        margin: 0 !important;
                        padding: 0 !important;
                        width: 100% !important;
                        max-width: none !important;
                        border: none !important;
                        box-shadow: none !important;
                    }

                    /* Scale printSheet to exact physical A4 coordinates with high-fidelity margins inside the element */
                    #printSheet {
                        visibility: visible !important;
                        display: flex !important;
                        flex-direction: column !important;
                        justify-content: space-between !important;
                        box-sizing: border-box !important;
                        position: absolute !important;
                        left: 0 !important;
                        top: 0 !important;
                        width: 210mm !important;
                        height: 297mm !important;
                        max-width: 210mm !important;
                        max-height: 297mm !important;
                        min-height: 297mm !important;
                        padding: ${pageMargin}mm !important; /* Dynamic sheet boundaries */
                        margin: 0 !important;
                        border: none !important;
                        box-shadow: none !important;
                        background-color: #ffffff !important;
                        overflow: hidden !important;
                        
                        /* Forces a compact font base so that even highly populated worksheets pack into exactly 1 sheet! */
                        font-size: 8.8px !important;
                    }

                    #printSheet h2 {
                        font-size: 14px !important;
                        margin-bottom: 2px !important;
                        line-height: 1.1 !important;
                        color: #1e3a8a !important; /* blue-900 high contrast */
                        text-align: center !important;
                    }

                    #printSheet p {
                        font-size: 8.5px !important;
                        margin-top: 0px !important;
                        margin-bottom: 2px !important;
                        line-height: 1.1 !important;
                        text-align: center !important;
                    }

                    #printSheet div.border-b-2 {
                        margin-bottom: 3.5mm !important;
                        padding-bottom: 1.5mm !important;
                    }

                    #printSheet .grid {
                        gap: ${groupGap}px !important;
                    }

                    /* Strict Table layout compaction for physical printing output */
                    #printSheet table {
                        border-collapse: collapse !important;
                        width: 100% !important;
                    }

                    #printSheet th, #printSheet td {
                        border: 1px solid #475569 !important; /* high-definition neat slate borders */
                        padding: ${rowPadding}px 3.0px !important;
                        line-height: 1.05 !important;
                        font-size: inherit !important;
                    }

                    /* Prevent row break splitting */
                    tr {
                        page-break-inside: avoid !important;
                        break-inside: avoid !important;
                    }

                    /* Forces dark blue title headings and high-visibility backings for groups */
                    #printSheet .bg-blue-900 {
                        background-color: #1e3a8a !important;
                        color: #ffffff !important;
                    }

                    #printSheet .bg-slate-100 {
                        background-color: #f1f5f9 !important;
                    }
                }

                /* Enforce highly visible solid gridlines across screen view modes */
                #printSheet table {
                    border-collapse: collapse !important;
                    width: 100% !important;
                }
                #printSheet th, #printSheet td {
                    border: 1px solid #cbd5e1 !important; /* Solid visible slate-300 borders */
                }
                
                @media print {
                    #printSheet th, #printSheet td {
                        border: 1px solid #475569 !important; /* Slightly high contrast slate-400 for physical printers */
                    }
                }
                
                #printSheet.saving-pdf {
                    position: relative !important;
                    margin: 0 !important;
                    background-color: #ffffff !important;
                    color: #1e293b !important; /* Forces dark slate text */
                    box-shadow: none !important;
                    border: none !important;
                    width: 794px !important;
                    height: 1123px !important;
                    max-width: 794px !important;
                    max-height: 1123px !important;
                }

                .saving-pdf th, .saving-pdf td,
                .print-preview th, .print-preview td {
                    border: 1px solid #64748b !important; /* slate-500 high-definition lines */
                    padding: ${rowPadding}px 3.5px !important;
                    line-height: 1.15 !important;
                }
                
                td, th {
                    padding: ${rowPadding}px 5px !important;
                    line-height: 1.2 !important;
                }
                
                .saving-pdf h2,
                .print-preview h2 {
                    font-size: 14px !important;
                    margin-bottom: 1.5px !important;
                    line-height: 1.1 !important;
                }
                
                .saving-pdf p,
                .print-preview p {
                    font-size: 9px !important;
                    margin-top: 0px !important;
                    margin-bottom: 1.5px !important;
                    line-height: 1.1 !important;
                }
                
                [contenteditable="true"]:hover {
                    outline: 1px dashed #3b82f6;
                    background-color: #eff6ff;
                    cursor: pointer;
                }
                [contenteditable="true"]:focus {
                    outline: 2px solid #2563eb;
                    background-color: #eff6ff;
                }
            `}} />

            {/* THE PAPER SHEET VIEW (DESKTOP FIT SCALED TO A4 STANDARDS ON SCREEN AND REAL 100% SIZE IN PRINT) */}
            <div className={`${(isSaving || isSavingPNG) ? '' : 'transition-all duration-300'} ${
                isPrintPreview 
                    ? 'w-full max-w-[24cm] mx-auto py-8 px-4 flex justify-center bg-slate-950 border-none' 
                    : `max-w-[21cm] bg-[var(--bg-color)] mx-auto flex justify-center`
            }`}>
                <div 
                    id="printSheet" 
                    className={`bg-white text-slate-800 rounded-sm transition-all duration-150 flex flex-col justify-between ${
                        (isSaving || isSavingPNG) 
                            ? 'saving-pdf border-0' 
                            : isPrintPreview
                                ? 'print-preview shadow-2xl border border-slate-800'
                                : 'shadow-xl border border-slate-300 p-6'
                    }`}
                    style={{ 
                        fontSize: `${fontSize}px`, 
                        width: (isSaving || isSavingPNG || isPrintPreview) ? '794px' : '100%', 
                        boxSizing: 'border-box', 
                        height: (isSaving || isSavingPNG || isPrintPreview) ? '1123px' : 'auto', 
                        minHeight: (isSaving || isSavingPNG || isPrintPreview) ? '1123px' : '28.2cm',
                        maxHeight: (isSaving || isSavingPNG || isPrintPreview) ? '1123px' : 'none',
                        padding: `${pageMargin}mm`,
                    }}
                >
                    <div>
                        {/* Worksheet Header Title Block */}
                        <div className={`text-center border-b-2 border-blue-900 ${(isSaving || isSavingPNG) ? 'mb-2 pb-1' : 'mb-4 pb-2'}`}>
                            <h2 
                                contentEditable={!isEffectiveReadOnly}
                                suppressContentEditableWarning
                                onBlur={(e) => {
                                    const val = e.currentTarget.textContent || '';
                                    setTitulo(val);
                                    saveToLocalStorage(val, subtitulo, fontSize, grupos);
                                }}
                                className="font-bold tracking-wider text-blue-900 uppercase focus:outline-none hover:bg-blue-50 focus:bg-blue-50 rounded-sm"
                                style={{ fontSize: `${titleFontSize}px`, lineHeight: 1.2 }}
                            >
                                {titulo}
                            </h2>
                            <p 
                                contentEditable={!isEffectiveReadOnly}
                                suppressContentEditableWarning
                                onBlur={(e) => {
                                    const val = e.currentTarget.textContent || '';
                                    setSubtitulo(val);
                                    saveToLocalStorage(titulo, val, fontSize, grupos);
                                }}
                                className="font-semibold text-slate-600 tracking-widest uppercase mt-0.5 focus:outline-none hover:bg-blue-50 focus:bg-blue-50 rounded-sm"
                                style={{ fontSize: `${subtitleFontSize}px`, lineHeight: 1.2 }}
                            >
                                {subtitulo}
                            </p>
                        </div>

                        {/* Grid: 3 columns, 2 rows of boxes */}
                        <div style={{ display: 'flex', flexDirection: 'column', gap: `${groupGap}px` }}>
                            {(() => {
                                const applyViewFilters = !(isPrintPreview || isSaving || isSavingPNG) && hasActiveViewFilters;
                                const rowMatchesViewFilters = (row: GroupRow): boolean => {
                                    if (!applyViewFilters) return true;
                                    const q = normalizeString(filterSearch.trim());
                                    if (q && !normalizeString(row.nombre || '').includes(q)) return false;
                                    if (filterRole !== 'all' && !matchesRoleFilter(row.cargo, row.nombre, filterRole)) return false;
                                    if (filterZone !== 'all' && (row.z || '').trim().toUpperCase() !== filterZone) return false;
                                    return true;
                                };

                                const renderGroupBox = (grpIdx: number) => {
                                    if (applyViewFilters && filterGroup !== 'all' && Number(filterGroup) !== grpIdx) {
                                        return null;
                                    }
                                    const grp = grupos.find(g => g.index === grpIdx) || { index: grpIdx, nombreGrupo: `Grupo ${grpIdx}`, filas: [] };
                                    const indexedRows = grp.filas
                                        .map((row, rIdx) => ({ row, rIdx }))
                                        .filter(({ row }) => rowMatchesViewFilters(row));

                                    const hasRowFilters = Boolean(filterSearch.trim() || filterRole !== 'all' || filterZone !== 'all');
                                    if (applyViewFilters && hasRowFilters && indexedRows.length === 0 && filterGroup === 'all') {
                                        return null;
                                    }

                                    return (
                                        <div key={grpIdx} className="border-2 border-blue-900 rounded-md shadow-sm flex flex-col h-full bg-white relative overflow-visible min-w-0">
                                            {/* Group Title Box */}
                                            <div className="bg-blue-900 text-white rounded-t-[4px] flex items-center justify-between px-1.5 py-0.5">
                                                {!isEffectiveReadOnly && !(isSaving || isSavingPNG) && (
                                                    <span className="w-5 shrink-0 print-hidden" />
                                                )}
                                                <div
                                                    contentEditable={!isEffectiveReadOnly}
                                                    suppressContentEditableWarning
                                                    onBlur={(e) => handleHeaderGroupChange(grpIdx, e.currentTarget.textContent || '')}
                                                    className="flex-1 text-white font-bold text-center py-0.5 uppercase tracking-wider text-[10px] focus:outline-none border-none outline-none hover:bg-blue-800/80 focus:bg-blue-800 rounded"
                                                >
                                                    {grp.nombreGrupo}
                                                </div>
                                                {!isEffectiveReadOnly && !(isSaving || isSavingPNG) && (
                                                    <button
                                                        type="button"
                                                        onMouseDown={(e) => e.preventDefault()}
                                                        onClick={() => openBatchPickerForGroup(grpIdx)}
                                                        className="w-5 h-5 p-0 m-0 shrink-0 bg-transparent hover:bg-blue-800 text-white/85 hover:text-white rounded border-0 flex items-center justify-center cursor-pointer print-hidden transition-colors"
                                                        title={`Seleccionar varios de ${grp.nombreGrupo} para mover de grupo o editar zona`}
                                                    >
                                                        <Users className="w-3 h-3 shrink-0" />
                                                    </button>
                                                )}
                                            </div>
                                            {/* Table */}
                                            <table className="w-full text-left flex-1 border-collapse border border-slate-400" style={{ fontSize: 'inherit' }}>
                                                <thead>
                                                    <tr className="bg-slate-100 text-slate-700 font-bold text-[8.5px]">
                                                        <th className="w-5 text-center border border-slate-400">Nº</th>
                                                        <th className="w-7 text-center border border-slate-400">Z</th>
                                                        <th className="border border-slate-400 pl-1">Nombre</th>
                                                        <th className="w-11 text-center border border-slate-400">Desig.</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {indexedRows.length === 0 ? (
                                                        <tr>
                                                            <td colSpan={4} className="text-center text-slate-400 py-3 border border-slate-400 text-[10px]">
                                                                Sin coincidencias con los filtros actuales.
                                                            </td>
                                                        </tr>
                                                    ) : (
                                                        indexedRows.map(({ row, rIdx }) => {
                                                            const isZonePopoverOpen = !isEffectiveReadOnly && !(isSaving || isSavingPNG) && activeZoneCell?.grpIdx === grpIdx && activeZoneCell?.rIdx === rIdx;
                                                            const displayZ = formatZoneAbbr(row.z);
                                                            const fullZ = (row.z || '').trim().toUpperCase();

                                                            return (
                                                            <tr key={rIdx} className="hover:bg-slate-50">
                                                                <td
                                                                    className="text-center font-bold border border-slate-400 text-slate-500 focus:outline-none"
                                                                    contentEditable={!isEffectiveReadOnly}
                                                                    suppressContentEditableWarning
                                                                    onBlur={(e) => handleCellChange(grpIdx, rIdx, 'n', e.currentTarget.textContent || '')}
                                                                >{row.n}</td>
                                                                <td
                                                                    className="relative text-center border border-slate-400 text-slate-800 font-semibold p-0 whitespace-nowrap"
                                                                    title={fullZ ? (displayZ !== fullZ ? `${fullZ} (abreviado: ${displayZ})` : fullZ) : undefined}
                                                                >
                                                                    <div
                                                                        className="focus:outline-none w-full h-full min-h-[1.4em] px-0.5 flex items-center justify-center uppercase whitespace-nowrap"
                                                                        contentEditable={!isEffectiveReadOnly}
                                                                        suppressContentEditableWarning
                                                                        onFocus={() => {
                                                                            if (!isEffectiveReadOnly) {
                                                                                setActiveZoneCell({ grpIdx, rIdx });
                                                                            }
                                                                        }}
                                                                        onBlur={(e) => {
                                                                            const typedZ = (e.currentTarget.textContent || '').trim().toUpperCase();
                                                                            if (typedZ !== displayZ) {
                                                                                handleCellChange(grpIdx, rIdx, 'z', typedZ);
                                                                            }
                                                                            setTimeout(() => {
                                                                                setActiveZoneCell(prev =>
                                                                                    prev?.grpIdx === grpIdx && prev?.rIdx === rIdx ? null : prev
                                                                                );
                                                                            }, 200);
                                                                        }}
                                                                    >
                                                                        {displayZ}
                                                                    </div>
                                                                    {isZonePopoverOpen && availableZones.length > 0 && (
                                                                        <div
                                                                            className="absolute left-0 top-full mt-1 w-44 bg-white border border-slate-300 rounded-lg shadow-xl z-50 p-1.5 print-hidden text-left select-none"
                                                                            contentEditable={false}
                                                                            onMouseDown={(e) => e.preventDefault()}
                                                                        >
                                                                            <div className="text-[9px] font-bold uppercase tracking-wider text-slate-500 px-1 mb-1">
                                                                                Zona rápida
                                                                            </div>
                                                                            <div className="flex flex-wrap gap-1">
                                                                                {availableZones.map(zOpt => (
                                                                                    <button
                                                                                        key={zOpt}
                                                                                        type="button"
                                                                                        onClick={() => {
                                                                                            handleCellChange(grpIdx, rIdx, 'z', zOpt);
                                                                                            setActiveZoneCell(null);
                                                                                        }}
                                                                                        className={`px-1.5 py-0.5 rounded text-[10px] font-bold border cursor-pointer ${
                                                                                            row.z?.trim().toUpperCase() === zOpt
                                                                                                ? 'bg-blue-600 border-blue-600 text-white'
                                                                                                : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-blue-50'
                                                                                        }`}
                                                                                    >
                                                                                        {zOpt}
                                                                                    </button>
                                                                                ))}
                                                                                {row.z && (
                                                                                    <button
                                                                                        type="button"
                                                                                        onClick={() => {
                                                                                            handleCellChange(grpIdx, rIdx, 'z', '');
                                                                                            setActiveZoneCell(null);
                                                                                        }}
                                                                                        className="px-1.5 py-0.5 rounded text-[10px] font-semibold border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 cursor-pointer"
                                                                                    >
                                                                                        Quitar
                                                                                    </button>
                                                                                )}
                                                                            </div>
                                                                        </div>
                                                                    )}
                                                                </td>
                                                                {isEffectiveReadOnly ? (
                                                                    <td className="font-medium border border-slate-400 px-1 py-0.5 text-slate-800">{row.nombre}</td>
                                                                ) : (
                                                                    <td className="relative font-medium border border-slate-400 p-0 text-slate-800 group/name">
                                                                        <div className="flex items-center justify-between gap-0.5 w-full">
                                                                            {(() => {
                                                                                const rowInact = row.nombre ? inactiveStatusByName.get(normalizeString(row.nombre)) : undefined;
                                                                                return !isEffectiveReadOnly && !(isSaving || isSavingPNG) && rowInact ? (
                                                                                    <span
                                                                                        className={`print-hidden px-1 py-0 rounded text-[8px] font-bold shrink-0 border ${
                                                                                            rowInact.status === 'inactivo'
                                                                                                ? 'bg-rose-100 text-rose-700 border-rose-300'
                                                                                                : 'bg-amber-100 text-amber-800 border-amber-300'
                                                                                        }`}
                                                                                        title={rowInact.tooltip || (rowInact.status === 'inactivo' ? 'Inactivo' : 'Por ser inactivo (6m)')}
                                                                                    >
                                                                                        {rowInact.status === 'inactivo' ? 'Inac' : `${rowInact.months || 6}m`}
                                                                                    </span>
                                                                                ) : null;
                                                                            })()}
                                                                            {isFilterPickerMode ? (
                                                                                <button
                                                                                    type="button"
                                                                                    onClick={() => openPickerForCell(grpIdx, rIdx)}
                                                                                    className="flex-1 min-w-0 text-left min-h-[1.5em] px-1 py-0.5 flex items-center justify-between gap-1 hover:bg-blue-50/80 transition-colors cursor-pointer bg-transparent border-0 rounded-none"
                                                                                    title="Tocar para abrir menú de cambio o mover varios"
                                                                                >
                                                                                    <span className={row.nombre ? 'text-slate-800 font-medium truncate' : 'text-slate-300 italic text-[9px]'}>
                                                                                        {row.nombre || 'Elegir...'}
                                                                                    </span>
                                                                                    <ChevronsUpDown className="w-3 h-3 text-blue-600 shrink-0 print-hidden" />
                                                                                </button>
                                                                            ) : (
                                                                                <>
                                                                                    <div
                                                                                        contentEditable={true}
                                                                                        suppressContentEditableWarning
                                                                                        className="flex-1 min-w-0 h-full min-h-[1.5em] px-1 py-0.5 focus:outline-none"
                                                                                        onInput={(e) => {
                                                                                            const val = e.currentTarget.textContent || '';
                                                                                            setSearchQuery(val);
                                                                                        }}
                                                                                        onFocus={(e) => {
                                                                                            setActiveCell({ grpIdx, rIdx });
                                                                                            setSearchQuery(e.currentTarget.textContent || '');
                                                                                        }}
                                                                                        onBlur={(e) => {
                                                                                            const val = e.currentTarget.textContent || '';
                                                                                            handleCellChange(grpIdx, rIdx, 'nombre', val);
                                                                                            setTimeout(() => {
                                                                                                setActiveCell(null);
                                                                                            }, 250);
                                                                                        }}
                                                                                    >
                                                                                        {row.nombre}
                                                                                    </div>
                                                                                    {!(isSaving || isSavingPNG) && (
                                                                                        <button
                                                                                            type="button"
                                                                                            onMouseDown={(e) => e.preventDefault()}
                                                                                            onClick={() => openPickerForCell(grpIdx, rIdx)}
                                                                                            className="w-5 h-5 p-0 m-0 shrink-0 flex items-center justify-center bg-transparent border-0 text-blue-600/75 hover:text-blue-700 hover:bg-blue-100 rounded print-hidden cursor-pointer opacity-75 sm:opacity-50 group-hover/name:opacity-100 transition-all"
                                                                                            title="Abrir menú (cambiar fila o seleccionar varios)"
                                                                                        >
                                                                                            <ChevronsUpDown className="w-3 h-3 shrink-0" />
                                                                                        </button>
                                                                                    )}
                                                                                </>
                                                                            )}
                                                                        </div>
                                                                        {!isFilterPickerMode && activeCell?.grpIdx === grpIdx && activeCell?.rIdx === rIdx && filteredSuggestions.length > 0 && (
                                                                            <div className="absolute left-0 top-full mt-1 w-64 max-w-[85vw] max-h-48 overflow-y-auto bg-white border border-slate-300 rounded-lg shadow-xl z-50 print-hidden scrollbar-none py-1 text-[11px] font-normal select-none text-left">
                                                                                {filteredSuggestions.map((item, sugIdx) => (
                                                                                    <button
                                                                                        key={sugIdx}
                                                                                        type="button"
                                                                                        onMouseDown={(e) => {
                                                                                            e.preventDefault();
                                                                                        }}
                                                                                        onClick={() => handleSelectSuggestion(grpIdx, rIdx, item)}
                                                                                        className="w-full text-left px-2.5 py-1.5 bg-transparent hover:bg-blue-50 focus:bg-blue-50 text-slate-700 hover:text-blue-900 border-0 border-b border-slate-100 last:border-b-0 rounded-none flex items-center justify-between"
                                                                                    >
                                                                                        <div className="font-semibold text-slate-800 text-xs">{item.nombre}</div>
                                                                                        <div className="flex gap-2 text-[9px]">
                                                                                            {item.z && <span className="bg-red-50 text-red-700 font-bold px-1 rounded">Z: {item.z}</span>}
                                                                                            {item.cargo && <span className="bg-blue-50 text-blue-700 font-bold px-1 rounded">{item.cargo}</span>}
                                                                                        </div>
                                                                                    </button>
                                                                                ))}
                                                                            </div>
                                                                        )}
                                                                    </td>
                                                                )}
                                                                {renderCargoCell(grpIdx, row, rIdx)}
                                                            </tr>
                                                            );
                                                        })
                                                    )}
                                                </tbody>
                                            </table>
                                            {/* In-Group controls */}
                                            {!isEffectiveReadOnly && !(isSaving || isSavingPNG) && (
                                                <div className="print-hidden bg-slate-50 border-t border-slate-200 p-1 flex flex-wrap justify-center gap-1 opacity-90 hover:opacity-100 transition-opacity rounded-b-[4px]">
                                                    <button
                                                        type="button"
                                                        onClick={() => handleAddRow(grpIdx)}
                                                        className="text-blue-600 hover:text-blue-800 text-[9.5px] font-bold px-1.5 py-0.5 rounded border border-blue-200 bg-white hover:bg-blue-50 inline-flex items-center gap-0.5 cursor-pointer"
                                                        title="Agregar fila vacía"
                                                    >
                                                        <Plus className="w-2.5 h-2.5 shrink-0" /> Fila
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleRemoveRow(grpIdx)}
                                                        className="text-red-600 hover:text-red-800 text-[9.5px] font-bold px-1.5 py-0.5 rounded border border-red-200 bg-white hover:bg-red-50 inline-flex items-center gap-0.5 cursor-pointer"
                                                        title="Quitar última fila"
                                                    >
                                                        <Minus className="w-2.5 h-2.5 shrink-0" /> Fila
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleCompactGroup(grpIdx)}
                                                        className="text-slate-700 hover:text-slate-900 text-[9.5px] font-bold px-1.5 py-0.5 rounded border border-slate-200 bg-white hover:bg-slate-100 inline-flex items-center gap-0.5 cursor-pointer"
                                                        title="Quitar huecos y renumerar 1..N"
                                                    >
                                                        <ListOrdered className="w-2.5 h-2.5 shrink-0" /> 1..N
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleSortGroup(grpIdx, 'role')}
                                                        className="text-slate-700 hover:text-blue-700 text-[9.5px] font-bold px-1.5 py-0.5 rounded border border-slate-200 bg-white hover:bg-blue-50 inline-flex items-center gap-0.5 cursor-pointer"
                                                        title="Ordenar por designación (ANC, SM, PR, PA, PUB)"
                                                    >
                                                        <ArrowUpDown className="w-2.5 h-2.5 shrink-0" /> Cargo
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleSortGroup(grpIdx, 'zone')}
                                                        className="text-slate-700 hover:text-amber-700 text-[9.5px] font-bold px-1.5 py-0.5 rounded border border-slate-200 bg-white hover:bg-amber-50 inline-flex items-center gap-0.5 cursor-pointer"
                                                        title="Ordenar por zona (Z)"
                                                    >
                                                        Z
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleSortGroup(grpIdx, 'name')}
                                                        className="text-slate-700 hover:text-blue-700 text-[9.5px] font-bold px-1.5 py-0.5 rounded border border-slate-200 bg-white hover:bg-blue-50 inline-flex items-center gap-0.5 cursor-pointer"
                                                        title="Ordenar alfabéticamente"
                                                    >
                                                        A-Z
                                                    </button>
                                                </div>
                                            )}
                                        </div>
                                    );
                                };

                                const row1Boxes = [1, 2, 3].map(renderGroupBox).filter(Boolean);
                                const row2Boxes = [4, 5, 6].map(renderGroupBox).filter(Boolean);

                                if (row1Boxes.length === 0 && row2Boxes.length === 0) {
                                    return (
                                        <div className="py-10 px-4 text-center border border-dashed border-slate-300 rounded-xl bg-slate-50 text-slate-500 text-xs">
                                            No se encontraron publicadores con los filtros seleccionados.
                                        </div>
                                    );
                                }

                                return (
                                    <>
                                        {row1Boxes.length > 0 && (
                                            <div
                                                className={`grid ${(isPrintPreview || isSaving || isSavingPNG) ? 'grid-cols-3' : filterGroup !== 'all' ? 'grid-cols-1 max-w-md mx-auto w-full' : 'grid-cols-1 sm:grid-cols-2 md:grid-cols-3'}`}
                                                style={{ gap: `${groupGap}px` }}
                                            >
                                                {row1Boxes}
                                            </div>
                                        )}
                                        {row2Boxes.length > 0 && (
                                            <div
                                                className={`grid ${(isPrintPreview || isSaving || isSavingPNG) ? 'grid-cols-3' : filterGroup !== 'all' ? 'grid-cols-1 max-w-md mx-auto w-full' : 'grid-cols-1 sm:grid-cols-2 md:grid-cols-3'}`}
                                                style={{ gap: `${groupGap}px` }}
                                            >
                                                {row2Boxes}
                                            </div>
                                        )}
                                    </>
                                );
                            })()}
                        </div>
                    </div>
                </div>
            </div>

            {/* Toast feedback */}
            {toastMessage && (
                <div className={`fixed bottom-4 right-4 z-[10050] print-hidden px-4 py-2.5 rounded-xl shadow-lg border text-xs font-bold flex items-center gap-2 ${
                    toastMessage.type === 'error'
                        ? 'bg-red-50 dark:bg-red-950/95 text-red-700 dark:text-red-200 border-red-200 dark:border-red-800'
                        : toastMessage.type === 'success'
                            ? 'bg-emerald-50 dark:bg-emerald-950/95 text-emerald-700 dark:text-emerald-200 border-emerald-200 dark:border-emerald-800'
                            : 'bg-blue-50 dark:bg-blue-950/95 text-blue-700 dark:text-blue-200 border-blue-200 dark:border-blue-800'
                }`}>
                    <Check className="w-4 h-4 shrink-0" />
                    <span>{toastMessage.text}</span>
                    <button type="button" onClick={() => setToastMessage(null)} className="ml-1 w-5 h-5 p-0 bg-transparent border-0 flex items-center justify-center opacity-70 hover:opacity-100 cursor-pointer">
                        <X className="w-3.5 h-3.5 shrink-0" />
                    </button>
                </div>
            )}

            {/* Confirm Modal */}
            {confirmAction && (
                <div className="fixed inset-0 z-[10040] print-hidden flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
                    <div className="ds-card w-full max-w-md overflow-hidden shadow-2xl">
                        <div className="p-5 sm:p-6">
                            <div className="flex items-center gap-3 mb-3">
                                <span className="p-2 bg-amber-100 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 text-amber-600 dark:text-amber-400 rounded-full inline-flex shrink-0">
                                    <AlertTriangle className="w-5 h-5" />
                                </span>
                                <h3 className="text-base font-bold text-slate-900 dark:text-white m-0">{confirmAction.title}</h3>
                            </div>
                            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed mb-5">
                                {confirmAction.message}
                            </p>
                            <div className="flex justify-end gap-2">
                                <button
                                    onClick={() => setConfirmAction(null)}
                                    className="ds-btn-secondary"
                                >
                                    Cancelar
                                </button>
                                <button
                                    onClick={confirmAction.onConfirm}
                                    className="ds-btn-primary"
                                >
                                    Confirmar
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* History Modal */}
            {showHistoryModal && (
                <div className="fixed inset-0 z-[10000] print-hidden flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
                    <div className="ds-card w-full max-w-2xl max-h-[85vh] flex flex-col overflow-hidden shadow-2xl">
                        <div className="flex justify-between items-center px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/70">
                            <div>
                                <h3 className="font-bold text-slate-900 dark:text-white flex items-center gap-2 text-sm sm:text-base m-0">
                                    <History className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                                    <span>Historial de Autoguardados</span>
                                </h3>
                                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 mb-0">
                                    Recupera versiones anteriores de tu rol de grupos local.
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setShowHistoryModal(false)}
                                className="w-8 h-8 p-0 bg-transparent border-0 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-700 flex items-center justify-center transition-colors cursor-pointer"
                            >
                                <X className="w-4 h-4 shrink-0" />
                            </button>
                        </div>
                        <div className="p-0 overflow-y-auto bg-white dark:bg-slate-900 flex-1">
                            {historyList.length === 0 ? (
                                <div className="p-8 text-center text-slate-500 dark:text-slate-400 text-sm">
                                    No hay historial disponible todavía.
                                </div>
                            ) : (
                                <ul className="divide-y divide-slate-200 dark:divide-slate-800">
                                    {historyList.map((hist, idx) => (
                                        <li key={idx} className="p-4 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors flex items-center justify-between gap-3 group">
                                            <div>
                                                <div className="font-bold font-mono text-xs sm:text-sm text-slate-900 dark:text-white">{new Date(hist.timestamp).toLocaleString()}</div>
                                                <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{hist.description}</div>
                                            </div>
                                            <button 
                                                onClick={() => {
                                                    setConfirmAction({
                                                        title: "Restaurar versión local",
                                                        message: "¿Restaurar localmente esta versión? Esto reemplazará los cambios actuales en la hoja.",
                                                        onConfirm: () => {
                                                            setConfirmAction(null);
                                                            const p = hist.data;
                                                            if (p.titulo) setTitulo(p.titulo);
                                                            if (p.subtitulo) setSubtitulo(p.subtitulo);
                                                            if (p.fontSize) setFontSize(Number(p.fontSize));
                                                            if (p.titleFontSize) setTitleFontSize(Number(p.titleFontSize));
                                                            if (p.subtitleFontSize) setSubtitleFontSize(Number(p.subtitleFontSize));
                                                            if (p.groupFontSizes) setGroupFontSizes(p.groupFontSizes);
                                                            if (p.pageMargin) setPageMargin(Number(p.pageMargin));
                                                            if (p.rowPadding) setRowPadding(Number(p.rowPadding));
                                                            if (p.groupGap) setGroupGap(Number(p.groupGap));
                                                            if (p.grupos && p.grupos.length > 0) setGrupos(p.grupos);
                                                            const restoredExtras = (p.sinGrupoExtras && typeof p.sinGrupoExtras === 'object') ? p.sinGrupoExtras : {};
                                                            setSinGrupoExtras(restoredExtras);
                                                            saveToLocalStorage(
                                                                p.titulo || titulo, p.subtitulo || subtitulo, Number(p.fontSize) || fontSize, p.grupos || grupos,
                                                                Number(p.pageMargin) || pageMargin, Number(p.rowPadding) || rowPadding, Number(p.groupGap) || groupGap,
                                                                Number(p.titleFontSize) || titleFontSize, Number(p.subtitleFontSize) || subtitleFontSize, p.groupFontSizes || groupFontSizes,
                                                                false,
                                                                restoredExtras
                                                            );
                                                            setShowHistoryModal(false);
                                                            showToast("Historial restaurado en la vista de edición.", "success");
                                                        }
                                                    });
                                                }}
                                                className="ds-btn-secondary py-1.5 px-3 text-xs shrink-0 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity"
                                            >
                                                Restaurar
                                            </button>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* Unified Row & Batch Publisher Picker Modal */}
            {pickerTarget && (() => {
                const targetGrp = grupos.find(g => g.index === pickerTarget.grpIdx);
                const targetRow = targetGrp?.filas[pickerTarget.rIdx];
                const canPrev = pickerTarget.rIdx > 0;
                const canNext = targetGrp ? pickerTarget.rIdx < targetGrp.filas.length - 1 : false;
                const currentOccupied = Boolean(targetRow?.nombre && targetRow.nombre.trim());
                const standardRoles = ['PUB', 'PR', 'PA', 'PE', 'ANC', 'SM', 'ANC/PR', 'SM/PR', 'ANC/PE', 'SM/PE'];
                const selectRoleValue = standardRoles.includes(manualCargo.toUpperCase()) ? manualCargo.toUpperCase() : '__custom__';
                const allVisibleBatchSelected = pickerBatchVisibleRows.length > 0 && pickerBatchVisibleRows.every(it => pickerBatchSet.has(it.key));
                const compactFieldCls = "w-full h-7 min-h-0 px-2 py-0.5 text-[11px] leading-tight rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:border-blue-500";
                const singleBatchSelected = pickerBatchKeys.length === 1
                    ? pickerBatchVisibleRows.find(it => it.key === pickerBatchKeys[0]) || null
                    : null;

                return (
                    <div
                        className="fixed inset-0 z-[10020] print-hidden flex items-center justify-center bg-slate-900/65 backdrop-blur-sm p-2 sm:p-3"
                        onClick={() => {
                            if (!addrSaving) setAddrEditTarget(null);
                            if (!roleSaving) setRoleEditTarget(null);
                            setPickerTarget(null);
                        }}
                    >
                        <div
                            className="ds-card relative w-full max-w-2xl h-[92dvh] sm:h-[88vh] max-h-[94dvh] flex flex-col overflow-hidden shadow-2xl"
                            onClick={(e) => e.stopPropagation()}
                        >
                            {/* Compact Modal Header */}
                            <div className="flex items-center justify-between gap-2 px-3 sm:px-4 py-2 bg-slate-900 text-white shrink-0">
                                <div className="min-w-0">
                                    <h3 className="text-xs sm:text-sm font-bold m-0 truncate">
                                        {pickerTab === 'batch' ? 'Seleccionar Varios y Mover de Grupo' : 'Cambiar Nombre y Designación'}
                                    </h3>
                                    <p className="text-[10px] text-slate-300 m-0 truncate">
                                        {pickerTab === 'batch'
                                            ? `${pickerBatchKeys.length} ${pickerBatchKeys.length === 1 ? 'seleccionada' : 'seleccionadas'} · Guardado en borrador Turso`
                                            : `${targetGrp?.nombreGrupo || `Grupo ${pickerTarget.grpIdx}`} · #${targetRow?.n || pickerTarget.rIdx + 1}${currentOccupied ? ` · ${targetRow?.nombre}` : ' · Vacío'}`
                                        }
                                    </p>
                                </div>
                                <div className="flex items-center gap-1 shrink-0">
                                    {pickerTab === 'single' && (
                                        <>
                                            <button
                                                type="button"
                                                disabled={!canPrev}
                                                onClick={() => canPrev && openPickerForCell(pickerTarget.grpIdx, pickerTarget.rIdx - 1)}
                                                className="w-7 h-7 p-0 rounded-md bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 flex items-center justify-center cursor-pointer border border-slate-700"
                                                title="Fila anterior"
                                            >
                                                <ChevronUp className="w-3.5 h-3.5 shrink-0" />
                                            </button>
                                            <button
                                                type="button"
                                                disabled={!canNext}
                                                onClick={() => canNext && openPickerForCell(pickerTarget.grpIdx, pickerTarget.rIdx + 1)}
                                                className="w-7 h-7 p-0 rounded-md bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 flex items-center justify-center cursor-pointer border border-slate-700"
                                                title="Fila siguiente"
                                            >
                                                <ChevronDown className="w-3.5 h-3.5 shrink-0" />
                                            </button>
                                        </>
                                    )}
                                    <button
                                        type="button"
                                        onClick={() => {
                                            if (!addrSaving) setAddrEditTarget(null);
                                            if (!roleSaving) setRoleEditTarget(null);
                                            setPickerTarget(null);
                                        }}
                                        className="w-7 h-7 p-0 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center cursor-pointer border border-slate-700 ml-0.5"
                                        title="Cerrar"
                                    >
                                        <X className="w-3.5 h-3.5 shrink-0" />
                                    </button>
                                </div>
                            </div>

                            {/* Compact Mode Tabs */}
                            <div className="px-3 py-1.5 bg-slate-100 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 flex items-center gap-1.5 shrink-0">
                                <button
                                    type="button"
                                    onClick={() => setPickerTab('single')}
                                    className={`flex-1 h-7 px-2.5 rounded-md text-[11px] font-bold inline-flex items-center justify-center gap-1 transition cursor-pointer ${
                                        pickerTab === 'single'
                                            ? 'bg-white dark:bg-slate-900 text-blue-700 dark:text-blue-400 shadow-sm border border-slate-200 dark:border-slate-700'
                                            : 'bg-transparent text-slate-600 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-slate-700/60 border border-transparent'
                                    }`}
                                >
                                    <ArrowLeftRight className="w-3 h-3 shrink-0" />
                                    <span>Esta fila (#{targetRow?.n || pickerTarget.rIdx + 1})</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setPickerTab('batch')}
                                    className={`flex-1 h-7 px-2.5 rounded-md text-[11px] font-bold inline-flex items-center justify-center gap-1 transition cursor-pointer ${
                                        pickerTab === 'batch'
                                            ? 'bg-blue-600 text-white shadow-sm border border-blue-600'
                                            : 'bg-transparent text-slate-600 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-slate-700/60 border border-transparent'
                                    }`}
                                >
                                    <Users className="w-3 h-3 shrink-0" />
                                    <span>Mover varios{pickerBatchKeys.length > 0 ? ` (${pickerBatchKeys.length})` : ''}</span>
                                </button>
                            </div>

                            {pickerTab === 'single' ? (
                                <>
                                    {/* Compact Quick Edit Strip */}
                                    <div className="px-3 py-2 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-700 space-y-1.5 shrink-0">
                                        <div className="flex flex-wrap items-center justify-between gap-1.5">
                                            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                                Editar fila
                                            </span>
                                            <div className="flex flex-wrap items-center gap-1">
                                                {manualName.trim() && (
                                                    <>
                                                        <button
                                                            type="button"
                                                            onClick={() => openDirectAddressEditor(manualName.trim(), manualZ)}
                                                            className="h-6 px-1.5 rounded border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 text-[10px] font-semibold inline-flex items-center gap-0.5 cursor-pointer"
                                                            title="Editar dirección directo en Mi Grupo (solo dirección)"
                                                        >
                                                            <MapPin className="w-2.5 h-2.5 shrink-0" /> Dirección
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => openDirectRoleEditor(manualName.trim(), manualCargo)}
                                                            className="h-6 px-1.5 rounded border border-indigo-200 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 text-[10px] font-semibold inline-flex items-center gap-0.5 cursor-pointer"
                                                            title="Editar cargo y fecha en que aplica directo en Mi Grupo"
                                                        >
                                                            <Award className="w-2.5 h-2.5 shrink-0" /> Cargo
                                                        </button>
                                                    </>
                                                )}
                                                <button
                                                    type="button"
                                                    onClick={() => handleMoveRowToTop(pickerTarget.grpIdx, pickerTarget.rIdx)}
                                                    className="h-6 px-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:text-blue-600 text-[10px] font-semibold inline-flex items-center gap-0.5 cursor-pointer"
                                                    title="Mover al inicio del grupo"
                                                >
                                                    <ChevronsUp className="w-2.5 h-2.5 shrink-0" /> Inicio
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => handleMoveRowToBottom(pickerTarget.grpIdx, pickerTarget.rIdx)}
                                                    className="h-6 px-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:text-blue-600 text-[10px] font-semibold inline-flex items-center gap-0.5 cursor-pointer"
                                                    title="Mover al final del grupo"
                                                >
                                                    <ChevronsDown className="w-2.5 h-2.5 shrink-0" /> Final
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={handleClearPickerRow}
                                                    className="h-6 px-1.5 rounded border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 text-[10px] font-semibold inline-flex items-center gap-0.5 cursor-pointer hover:bg-rose-100"
                                                >
                                                    <Trash2 className="w-2.5 h-2.5 shrink-0" />
                                                    <span>Vaciar</span>
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={handleSaveManualPickerRow}
                                                    className="h-6 px-2 rounded bg-blue-600 hover:bg-blue-700 text-white text-[10px] font-bold inline-flex items-center gap-0.5 cursor-pointer"
                                                >
                                                    <Check className="w-2.5 h-2.5 shrink-0" />
                                                    <span>{manualTargetGrpIdx === -1 ? 'A Inactivos' : manualTargetGrpIdx === 0 ? 'A Sin grupo' : manualTargetGrpIdx !== pickerTarget.grpIdx ? 'Guardar y mover' : 'Guardar'}</span>
                                                </button>
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-12 gap-1.5">
                                            <input
                                                type="text"
                                                value={manualName}
                                                onChange={(e) => setManualName(e.target.value)}
                                                placeholder="Nombre..."
                                                className={`${compactFieldCls} col-span-12 sm:col-span-5`}
                                            />
                                            <input
                                                type="text"
                                                list="rol-zones-datalist"
                                                value={manualZ}
                                                onChange={(e) => setManualZ(e.target.value.toUpperCase())}
                                                placeholder="Z"
                                                maxLength={4}
                                                className={`${compactFieldCls} col-span-3 sm:col-span-2 text-center font-bold uppercase`}
                                            />
                                            <select
                                                value={selectRoleValue}
                                                onChange={(e) => {
                                                    if (e.target.value !== '__custom__') setManualCargo(e.target.value);
                                                }}
                                                className={`${compactFieldCls} col-span-4 sm:col-span-2 font-bold`}
                                            >
                                                {standardRoles.map(roleOpt => (
                                                    <option key={roleOpt} value={roleOpt}>{roleOpt}</option>
                                                ))}
                                                {selectRoleValue === '__custom__' && (
                                                    <option value="__custom__">{manualCargo}</option>
                                                )}
                                            </select>
                                            <select
                                                value={manualTargetGrpIdx}
                                                onChange={(e) => setManualTargetGrpIdx(Number(e.target.value))}
                                                className={`${compactFieldCls} col-span-5 sm:col-span-3 font-semibold`}
                                                title="Grupo destino"
                                            >
                                                {grupos.map(g => (
                                                    <option key={g.index} value={g.index}>
                                                        {g.nombreGrupo}
                                                    </option>
                                                ))}
                                                <option value={0}>Sin grupo (para después)</option>
                                                <option value={-1}>Grupo de Inactivos</option>
                                            </select>
                                        </div>

                                        {availableZones.length > 0 && (
                                            <div className="flex items-center gap-1 overflow-x-auto pb-0.5 scrollbar-none">
                                                <span className="text-[9.5px] font-semibold text-slate-500 dark:text-slate-400 shrink-0">Z:</span>
                                                {availableZones.map(zOpt => (
                                                    <button
                                                        key={zOpt}
                                                        type="button"
                                                        onClick={() => setManualZ(zOpt)}
                                                        className={`px-1.5 py-0 h-5 rounded text-[9.5px] font-bold border shrink-0 cursor-pointer ${
                                                            manualZ.trim().toUpperCase() === zOpt
                                                                ? 'bg-amber-600 border-amber-600 text-white'
                                                                : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-amber-400'
                                                        }`}
                                                    >
                                                        {zOpt}
                                                    </button>
                                                ))}
                                            </div>
                                        )}
                                    </div>

                                    {/* Compact Filter Bar */}
                                    <div className="px-3 py-2 border-b border-slate-200 dark:border-slate-800 space-y-1.5 shrink-0 bg-white dark:bg-slate-900">
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1">
                                                <Filter className="w-3 h-3 text-blue-600 dark:text-blue-400 shrink-0" />
                                                <span>Publicadores ({pickerFilteredPublishers.length})</span>
                                            </span>
                                            {(pickerSearch || pickerGroupFilter !== 'all' || pickerRoleFilter !== 'all' || pickerZoneFilter !== 'all') && (
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setPickerSearch("");
                                                        setPickerGroupFilter("all");
                                                        setPickerRoleFilter("all");
                                                        setPickerZoneFilter("all");
                                                    }}
                                                    className="text-[10.5px] font-semibold text-blue-600 hover:underline bg-transparent border-0 p-0 cursor-pointer"
                                                >
                                                    Ver todos
                                                </button>
                                            )}
                                        </div>

                                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-1.5">
                                            <div className="relative sm:col-span-5">
                                                <Search className="w-3 h-3 text-slate-400 absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                                                <input
                                                    type="text"
                                                    autoFocus
                                                    value={pickerSearch}
                                                    onChange={(e) => setPickerSearch(e.target.value)}
                                                    placeholder="Buscar nombre..."
                                                    className={`${compactFieldCls} pl-6 pr-6`}
                                                />
                                                {pickerSearch && (
                                                    <button
                                                        type="button"
                                                        onClick={() => setPickerSearch("")}
                                                        className="absolute right-1.5 top-1/2 -translate-y-1/2 w-4 h-4 p-0 bg-transparent border-0 flex items-center justify-center text-slate-400 hover:text-slate-700 cursor-pointer"
                                                    >
                                                        <X className="w-2.5 h-2.5 shrink-0" />
                                                    </button>
                                                )}
                                            </div>

                                            <select
                                                value={pickerGroupFilter}
                                                onChange={(e) => setPickerGroupFilter(e.target.value)}
                                                className={`${compactFieldCls} sm:col-span-3 font-semibold`}
                                            >
                                                <option value="all">Todos grupos</option>
                                                <option value="inactives">Inactivos / Por inactivar ({inactivesAndCandidatesCount})</option>
                                                <option value="unassigned">Sin grupo ({unassignedCount})</option>
                                                {grupos.map(g => (
                                                    <option key={g.index} value={String(g.index)}>
                                                        {g.nombreGrupo}
                                                    </option>
                                                ))}
                                            </select>

                                            <select
                                                value={pickerRoleFilter}
                                                onChange={(e) => setPickerRoleFilter(e.target.value)}
                                                className={`${compactFieldCls} sm:col-span-2 font-semibold`}
                                            >
                                                <option value="all">Cargo</option>
                                                <option value="ANC">ANC</option>
                                                <option value="SM">SM</option>
                                                <option value="PR">PR</option>
                                                <option value="PA">PA</option>
                                                <option value="PE">PE</option>
                                                <option value="PUB">PUB</option>
                                            </select>

                                            <select
                                                value={pickerZoneFilter}
                                                onChange={(e) => setPickerZoneFilter(e.target.value)}
                                                className={`${compactFieldCls} sm:col-span-2 font-semibold`}
                                            >
                                                <option value="all">Zona</option>
                                                {availableZones.map(z => (
                                                    <option key={z} value={z}>
                                                        Z: {z}
                                                    </option>
                                                ))}
                                            </select>
                                        </div>
                                    </div>

                                    {/* Dense Single-Line Publishers Scrollable List */}
                                    <div className="flex-1 overflow-y-auto px-2.5 py-2 space-y-1 bg-slate-50/70 dark:bg-slate-950/40">
                                        {pickerFilteredPublishers.length === 0 ? (
                                            <div className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                                                No hay publicadores que coincidan con esos filtros.
                                            </div>
                                        ) : (
                                            pickerFilteredPublishers.map((pub, idx) => {
                                                const otherAssignment = pub.assignments.find(
                                                    a => a.grpIdx !== pickerTarget.grpIdx || a.rIdx !== pickerTarget.rIdx
                                                );
                                                const isSameCell = pub.assignments.some(
                                                    a => a.grpIdx === pickerTarget.grpIdx && a.rIdx === pickerTarget.rIdx
                                                );
                                                const roleBadgeStyle = getRoleCellStyles(pub.cargo, pub.nombre);

                                                return (
                                                    <div
                                                        key={`${pub.nombre}-${idx}`}
                                                        className={`rounded-lg border px-2.5 py-1.5 bg-white dark:bg-slate-900 flex items-center justify-between gap-2 transition-colors ${
                                                            isSameCell
                                                                ? 'border-blue-500 bg-blue-50/40 dark:bg-blue-950/30'
                                                                : 'border-slate-200 dark:border-slate-800 hover:border-blue-300 dark:hover:border-blue-700'
                                                        }`}
                                                    >
                                                        <div className="min-w-0 flex-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                                                            <span className="font-semibold text-xs text-slate-900 dark:text-white truncate">
                                                                {pub.nombre}
                                                            </span>
                                                            {pub.z && (
                                                                <span className="px-1 py-0 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[9.5px] font-bold">
                                                                    {pub.z}
                                                                </span>
                                                            )}
                                                            <span
                                                                className="px-1 py-0 rounded border border-slate-200 text-[9.5px] font-bold"
                                                                style={roleBadgeStyle}
                                                            >
                                                                {displayRole(pub.cargo, pub.nombre)}
                                                            </span>
                                                            <span className="text-[10px]">
                                                                {isSameCell ? (
                                                                    <span className="text-blue-600 dark:text-blue-400 font-semibold">· Actual</span>
                                                                ) : otherAssignment ? (
                                                                    <span className="text-amber-700 dark:text-amber-400 font-medium">
                                                                        · {otherAssignment.groupName} #{otherAssignment.n}
                                                                    </span>
                                                                ) : pub.offSheetTarget === 'inactivos' ? (
                                                                    <span className="text-rose-700 dark:text-rose-400 font-semibold">· Grupo Inactivos</span>
                                                                ) : (
                                                                    <span className="text-amber-700 dark:text-amber-400 font-semibold">· Sin grupo</span>
                                                                )}
                                                            </span>
                                                            {pub.inactivoStatus === 'inactivo' && (
                                                                <span
                                                                    className="px-1 py-0 rounded bg-rose-100 dark:bg-rose-950/70 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-300 text-[9px] font-bold shrink-0"
                                                                    title={pub.inactiveTooltip || 'En Grupo de Inactivos'}
                                                                >
                                                                    Inactivo
                                                                </span>
                                                            )}
                                                            {pub.inactivoStatus === 'candidato' && (
                                                                <span
                                                                    className="px-1 py-0 rounded bg-amber-100 dark:bg-amber-950/70 border border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-300 text-[9px] font-bold shrink-0"
                                                                    title={pub.inactiveTooltip || 'Por ser inactivo (6 meses sin predicar)'}
                                                                >
                                                                    Por inactivar ({pub.inactiveMonths || 6}m)
                                                                </span>
                                                            )}
                                                        </div>

                                                        <div className="flex items-center gap-1 shrink-0">
                                                            <button
                                                                type="button"
                                                                onClick={() => openDirectAddressEditor(pub.nombre, pub.z)}
                                                                className="h-6 w-6 p-0 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-emerald-50 hover:border-emerald-300 text-emerald-700 dark:text-emerald-400 inline-flex items-center justify-center cursor-pointer"
                                                                title={`Editar dirección de ${pub.nombre} en Mi Grupo`}
                                                            >
                                                                <MapPin className="w-3 h-3 shrink-0" />
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() => openDirectRoleEditor(pub.nombre, pub.cargo)}
                                                                className="h-6 w-6 p-0 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-indigo-50 hover:border-indigo-300 text-indigo-700 dark:text-indigo-400 inline-flex items-center justify-center cursor-pointer"
                                                                title={`Editar cargo y fecha de ${pub.nombre} en Mi Grupo`}
                                                            >
                                                                <Award className="w-3 h-3 shrink-0" />
                                                            </button>
                                                            {otherAssignment ? (
                                                                <>
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => applyPickerAssignment(pub, 'move', otherAssignment)}
                                                                        className="h-6 px-2 rounded bg-blue-600 hover:bg-blue-700 text-white text-[10.5px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                                                                        title="Mover a esta fila y dejar vacía la fila anterior"
                                                                    >
                                                                        <ArrowRight className="w-2.5 h-2.5 shrink-0" />
                                                                        <span>Mover</span>
                                                                    </button>
                                                                    {currentOccupied && (
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => applyPickerAssignment(pub, 'swap', otherAssignment)}
                                                                            className="h-6 px-2 rounded bg-amber-500 hover:bg-amber-600 text-white text-[10.5px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                                                                            title={`Intercambiar con ${targetRow?.nombre}`}
                                                                        >
                                                                            <ArrowLeftRight className="w-2.5 h-2.5 shrink-0" />
                                                                            <span className="hidden sm:inline">Cambiar</span>
                                                                        </button>
                                                                    )}
                                                                </>
                                                            ) : (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => applyPickerAssignment(pub, 'assign')}
                                                                    className="h-6 px-2 rounded bg-slate-900 hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-700 text-white text-[10.5px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                                                                >
                                                                    <Check className="w-2.5 h-2.5 shrink-0" />
                                                                    <span>Elegir</span>
                                                                </button>
                                                            )}
                                                        </div>
                                                    </div>
                                                );
                                            })
                                        )}
                                    </div>
                                </>
                            ) : (
                                <>
                                    {/* BATCH TAB: COMPACT FILTERS + QUICK SELECT */}
                                    <div className="px-3 py-2 border-b border-slate-200 dark:border-slate-800 space-y-1.5 shrink-0 bg-white dark:bg-slate-900">
                                        <div className="flex flex-wrap items-center justify-between gap-1.5">
                                            <div className="flex flex-wrap items-center gap-1">
                                                <button
                                                    type="button"
                                                    onClick={handleBatchSelectVisible}
                                                    disabled={pickerBatchVisibleRows.length === 0}
                                                    className="h-6 px-2 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-blue-50 text-slate-700 dark:text-slate-200 text-[10.5px] font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
                                                >
                                                    {allVisibleBatchSelected ? <CheckSquare className="w-3 h-3 text-blue-600 shrink-0" /> : <Square className="w-3 h-3 text-slate-400 shrink-0" />}
                                                    <span>{allVisibleBatchSelected ? 'Desmarcar' : `Marcar visibles (${pickerBatchVisibleRows.length})`}</span>
                                                </button>
                                                {pickerBatchKeys.length > 0 && (
                                                    <button
                                                        type="button"
                                                        onClick={() => setPickerBatchKeys([])}
                                                        className="h-6 px-2 rounded border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 text-[10.5px] font-semibold inline-flex items-center gap-0.5 cursor-pointer"
                                                    >
                                                        <X className="w-2.5 h-2.5 shrink-0" />
                                                        <span>Limpiar ({pickerBatchKeys.length})</span>
                                                    </button>
                                                )}
                                                {singleBatchSelected && (
                                                    <>
                                                        <button
                                                            type="button"
                                                            onClick={() => openDirectAddressEditor(singleBatchSelected.nombre, singleBatchSelected.z)}
                                                            className="h-6 px-2 rounded border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100 text-[10.5px] font-bold inline-flex items-center gap-1 cursor-pointer"
                                                            title={`Editar dirección de ${singleBatchSelected.nombre} directo en Mi Grupo`}
                                                        >
                                                            <MapPin className="w-3 h-3 shrink-0" />
                                                            <span>Editar dirección</span>
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => openDirectRoleEditor(singleBatchSelected.nombre, singleBatchSelected.cargo)}
                                                            className="h-6 px-2 rounded border border-indigo-300 dark:border-indigo-700 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-800 dark:text-indigo-300 hover:bg-indigo-100 text-[10.5px] font-bold inline-flex items-center gap-1 cursor-pointer"
                                                            title={`Editar cargo y fecha en que aplica de ${singleBatchSelected.nombre} en Mi Grupo`}
                                                        >
                                                            <Award className="w-3 h-3 shrink-0" />
                                                            <span>Editar cargo</span>
                                                        </button>
                                                    </>
                                                )}
                                            </div>
                                            <span className="text-[10.5px] font-mono tabular-nums font-bold text-blue-700 dark:text-blue-400">
                                                {pickerBatchKeys.length} {pickerBatchKeys.length === 1 ? 'marcada' : 'marcadas'}
                                            </span>
                                        </div>

                                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-1.5">
                                            <div className="relative sm:col-span-5">
                                                <Search className="w-3 h-3 text-slate-400 absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                                                <input
                                                    type="text"
                                                    autoFocus
                                                    value={pickerSearch}
                                                    onChange={(e) => setPickerSearch(e.target.value)}
                                                    placeholder="Buscar persona..."
                                                    className={`${compactFieldCls} pl-6 pr-6`}
                                                />
                                                {pickerSearch && (
                                                    <button
                                                        type="button"
                                                        onClick={() => setPickerSearch("")}
                                                        className="absolute right-1.5 top-1/2 -translate-y-1/2 w-4 h-4 p-0 bg-transparent border-0 flex items-center justify-center text-slate-400 hover:text-slate-700 cursor-pointer"
                                                    >
                                                        <X className="w-2.5 h-2.5 shrink-0" />
                                                    </button>
                                                )}
                                            </div>

                                            <select
                                                value={pickerGroupFilter}
                                                onChange={(e) => setPickerGroupFilter(e.target.value)}
                                                className={`${compactFieldCls} sm:col-span-3 font-semibold`}
                                            >
                                                <option value="all">Todos grupos</option>
                                                <option value="inactives">Inactivos / Por inactivar ({inactivesAndCandidatesCount})</option>
                                                <option value="unassigned">Sin grupo ({unassignedCount})</option>
                                                {grupos.map(g => (
                                                    <option key={g.index} value={String(g.index)}>
                                                        {g.nombreGrupo}
                                                    </option>
                                                ))}
                                            </select>

                                            <select
                                                value={pickerRoleFilter}
                                                onChange={(e) => setPickerRoleFilter(e.target.value)}
                                                className={`${compactFieldCls} sm:col-span-2 font-semibold`}
                                            >
                                                <option value="all">Cargo</option>
                                                <option value="ANC">ANC</option>
                                                <option value="SM">SM</option>
                                                <option value="PR">PR</option>
                                                <option value="PA">PA</option>
                                                <option value="PE">PE</option>
                                                <option value="PUB">PUB</option>
                                            </select>

                                            <select
                                                value={pickerZoneFilter}
                                                onChange={(e) => setPickerZoneFilter(e.target.value)}
                                                className={`${compactFieldCls} sm:col-span-2 font-semibold`}
                                            >
                                                <option value="all">Zona</option>
                                                {availableZones.map(z => (
                                                    <option key={z} value={z}>
                                                        Z: {z}
                                                    </option>
                                                ))}
                                            </select>
                                        </div>
                                    </div>

                                    {/* BATCH TAB: DENSE CHECKLIST */}
                                    <div className="flex-1 overflow-y-auto px-2.5 py-2 space-y-1 bg-slate-50/70 dark:bg-slate-950/40">
                                        {pickerBatchVisibleRows.length === 0 ? (
                                            <div className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                                                {pickerGroupFilter === 'unassigned'
                                                    ? 'No hay publicadores sin grupo en este momento.'
                                                    : pickerGroupFilter === 'inactives'
                                                    ? 'No hay publicadores inactivos o pendientes de inactividad en este momento.'
                                                    : 'No hay personas en este filtro.'}
                                            </div>
                                        ) : (
                                            pickerBatchVisibleRows.map((item) => {
                                                const checked = pickerBatchSet.has(item.key);
                                                const roleBadgeStyle = getRoleCellStyles(item.cargo, item.nombre);
                                                return (
                                                    <div
                                                        key={item.key}
                                                        role="button"
                                                        tabIndex={0}
                                                        onClick={(e) => toggleBatchRowSelection(item.key, e.shiftKey)}
                                                        onKeyDown={(e) => {
                                                            if (e.key === 'Enter' || e.key === ' ') {
                                                                e.preventDefault();
                                                                toggleBatchRowSelection(item.key, e.shiftKey);
                                                            }
                                                        }}
                                                        className={`w-full text-left rounded-lg border px-2.5 py-1.5 flex items-center justify-between gap-2 transition cursor-pointer ${
                                                            checked
                                                                ? 'bg-blue-50/90 dark:bg-blue-950/50 border-blue-500'
                                                                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-blue-300'
                                                        }`}
                                                    >
                                                        <div className="flex items-center gap-2 min-w-0 flex-1">
                                                            {checked ? (
                                                                <CheckSquare className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                                                            ) : (
                                                                <Square className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                                            )}
                                                            <span className="font-semibold text-xs text-slate-900 dark:text-white truncate">
                                                                {item.nombre}
                                                            </span>
                                                            {item.offSheetTarget === 'inactivos' ? (
                                                                <span className="px-1.5 py-0 rounded bg-rose-100 dark:bg-rose-950/80 text-rose-800 dark:text-rose-300 text-[9.5px] font-bold shrink-0">
                                                                    Grupo Inactivos
                                                                </span>
                                                            ) : item.isUnassigned ? (
                                                                <span className="px-1.5 py-0 rounded bg-amber-100 dark:bg-amber-950/80 text-amber-800 dark:text-amber-300 text-[9.5px] font-bold shrink-0">
                                                                    Sin grupo
                                                                </span>
                                                            ) : (
                                                                <span className="text-[10px] text-slate-500 dark:text-slate-400 shrink-0">
                                                                    {item.groupName} #{item.n}
                                                                </span>
                                                            )}
                                                            {item.inactivoStatus === 'candidato' && (
                                                                <span
                                                                    className="px-1.5 py-0 rounded bg-amber-100 dark:bg-amber-950/70 border border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-300 text-[9px] font-bold shrink-0"
                                                                    title={item.inactiveTooltip || 'Por ser inactivo (6 meses sin predicar)'}
                                                                >
                                                                    Por inactivar ({item.inactiveMonths || 6}m)
                                                                </span>
                                                            )}
                                                            {item.inactivoStatus === 'inactivo' && item.offSheetTarget !== 'inactivos' && (
                                                                <span
                                                                    className="px-1.5 py-0 rounded bg-rose-100 dark:bg-rose-950/70 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-300 text-[9px] font-bold shrink-0"
                                                                    title={item.inactiveTooltip || 'Inactivo'}
                                                                >
                                                                    Inactivo
                                                                </span>
                                                            )}
                                                        </div>
                                                        <div className="flex items-center gap-1 shrink-0">
                                                            <button
                                                                type="button"
                                                                onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    openDirectAddressEditor(item.nombre, item.z);
                                                                }}
                                                                className="h-5 w-5 p-0 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-emerald-50 hover:border-emerald-300 text-emerald-700 dark:text-emerald-400 inline-flex items-center justify-center cursor-pointer"
                                                                title={`Editar dirección de ${item.nombre} en Mi Grupo`}
                                                            >
                                                                <MapPin className="w-2.5 h-2.5 shrink-0" />
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    openDirectRoleEditor(item.nombre, item.cargo);
                                                                }}
                                                                className="h-5 w-5 p-0 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-indigo-50 hover:border-indigo-300 text-indigo-700 dark:text-indigo-400 inline-flex items-center justify-center cursor-pointer"
                                                                title={`Editar cargo y fecha de ${item.nombre} en Mi Grupo`}
                                                            >
                                                                <Award className="w-2.5 h-2.5 shrink-0" />
                                                            </button>
                                                            {item.z && (
                                                                <span className="px-1 py-0 rounded bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 text-[9.5px] font-bold">
                                                                    {item.z}
                                                                </span>
                                                            )}
                                                            <button
                                                                type="button"
                                                                onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    openDirectRoleEditor(item.nombre, item.cargo);
                                                                }}
                                                                className="px-1 py-0 rounded border border-slate-200 text-[9.5px] font-bold cursor-pointer hover:ring-1 hover:ring-indigo-400"
                                                                style={roleBadgeStyle}
                                                                title={`Editar cargo y fecha de ${item.nombre}`}
                                                            >
                                                                {item.cargo}
                                                            </button>
                                                        </div>
                                                    </div>
                                                );
                                            })
                                        )}
                                    </div>

                                    {/* BATCH TAB: COMPACT ACTION FOOTER */}
                                    <div className="px-3 py-2 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-2 shrink-0">
                                        {/* Move selected to target group */}
                                        <div className="flex-1 min-w-[200px] flex items-center gap-1.5 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-md p-1">
                                            <Users className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 ml-1 shrink-0" />
                                            <select
                                                value={pickerBatchTargetGrpIdx}
                                                onChange={(e) => setPickerBatchTargetGrpIdx(Number(e.target.value))}
                                                className="flex-1 min-w-0 h-6 bg-transparent text-[11px] font-semibold text-slate-800 dark:text-slate-100 focus:outline-none py-0 px-1 cursor-pointer border-0"
                                                aria-label="Grupo destino"
                                            >
                                                {grupos.map(g => (
                                                    <option key={g.index} value={g.index} className="bg-white dark:bg-slate-900">
                                                        {g.nombreGrupo}
                                                    </option>
                                                ))}
                                                <option value={0} className="bg-white dark:bg-slate-900">
                                                    Sin grupo (para después)
                                                </option>
                                                <option value={-1} className="bg-white dark:bg-slate-900">
                                                    Grupo de Inactivos
                                                </option>
                                            </select>
                                            <button
                                                type="button"
                                                disabled={pickerBatchKeys.length === 0}
                                                onClick={() => handleBatchMoveToGroup(pickerBatchTargetGrpIdx)}
                                                className="h-6 px-2.5 rounded bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white text-[11px] font-bold cursor-pointer whitespace-nowrap"
                                            >
                                                Mover ({pickerBatchKeys.length})
                                            </button>
                                        </div>

                                        {/* Block reorder */}
                                        <div className="flex items-center gap-1 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-md p-0.5 shrink-0">
                                            <span className="text-[9.5px] font-semibold text-slate-500 dark:text-slate-400 px-1">Orden:</span>
                                            <button
                                                type="button"
                                                disabled={!hasGroupedBatchSelected}
                                                onClick={() => handleMoveSelectedOrder('top')}
                                                className="h-5 px-1.5 rounded bg-white dark:bg-slate-900 hover:bg-blue-50 disabled:opacity-40 text-slate-700 dark:text-slate-200 inline-flex items-center cursor-pointer border border-slate-200 dark:border-slate-700"
                                                title="Al inicio de su grupo"
                                            >
                                                <ChevronsUp className="w-3 h-3 shrink-0" />
                                            </button>
                                            <button
                                                type="button"
                                                disabled={!hasGroupedBatchSelected}
                                                onClick={() => handleMoveSelectedOrder('up')}
                                                className="h-5 px-1.5 rounded bg-white dark:bg-slate-900 hover:bg-blue-50 disabled:opacity-40 text-slate-700 dark:text-slate-200 inline-flex items-center cursor-pointer border border-slate-200 dark:border-slate-700"
                                                title="Subir 1 posición"
                                            >
                                                <ChevronUp className="w-3 h-3 shrink-0" />
                                            </button>
                                            <button
                                                type="button"
                                                disabled={!hasGroupedBatchSelected}
                                                onClick={() => handleMoveSelectedOrder('down')}
                                                className="h-5 px-1.5 rounded bg-white dark:bg-slate-900 hover:bg-blue-50 disabled:opacity-40 text-slate-700 dark:text-slate-200 inline-flex items-center cursor-pointer border border-slate-200 dark:border-slate-700"
                                                title="Bajar 1 posición"
                                            >
                                                <ChevronDown className="w-3 h-3 shrink-0" />
                                            </button>
                                            <button
                                                type="button"
                                                disabled={!hasGroupedBatchSelected}
                                                onClick={() => handleMoveSelectedOrder('bottom')}
                                                className="h-5 px-1.5 rounded bg-white dark:bg-slate-900 hover:bg-blue-50 disabled:opacity-40 text-slate-700 dark:text-slate-200 inline-flex items-center cursor-pointer border border-slate-200 dark:border-slate-700"
                                                title="Al final de su grupo"
                                            >
                                                <ChevronsDown className="w-3 h-3 shrink-0" />
                                            </button>
                                        </div>
                                    </div>
                                </>
                            )}

                            {/* Inline Direct Address Editor Overlay (syncs ONLY address with Mi Grupo) */}
                            {addrEditTarget && (
                                <div
                                    className="absolute inset-0 z-30 bg-slate-900/55 backdrop-blur-[1px] flex items-center justify-center p-3"
                                    onClick={() => !addrSaving && setAddrEditTarget(null)}
                                >
                                    <div
                                        className="w-full max-w-md rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden"
                                        onClick={(e) => e.stopPropagation()}
                                    >
                                        <div className="px-3.5 py-2.5 bg-emerald-700 text-white flex items-center justify-between gap-2">
                                            <div className="min-w-0">
                                                <h4 className="m-0 text-xs sm:text-sm font-bold flex items-center gap-1.5 truncate">
                                                    <MapPin className="w-3.5 h-3.5 shrink-0" />
                                                    <span className="truncate">Dirección: {addrEditTarget.nombre}</span>
                                                </h4>
                                                <p className="m-0 text-[10px] text-emerald-100 truncate">
                                                    Conectado directo con Mi Grupo (solo dirección)
                                                </p>
                                            </div>
                                            <button
                                                type="button"
                                                disabled={addrSaving}
                                                onClick={() => setAddrEditTarget(null)}
                                                className="w-6 h-6 p-0 rounded bg-emerald-800/70 hover:bg-emerald-800 text-white border-0 flex items-center justify-center cursor-pointer"
                                                title="Cerrar"
                                            >
                                                <X className="w-3.5 h-3.5 shrink-0" />
                                            </button>
                                        </div>

                                        <div className="p-3.5 space-y-2.5">
                                            {addrLoading ? (
                                                <div className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                                                    Cargando dirección actual de Mi Grupo...
                                                </div>
                                            ) : addrNotFound ? (
                                                <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 text-xs">
                                                    Este nombre todavía no existe en el catálogo oficial de publicadores de Mi Grupo.
                                                </div>
                                            ) : (
                                                <>
                                                    <div className="grid grid-cols-12 gap-2">
                                                        <div className="col-span-5">
                                                            <label className="block text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400 mb-1">
                                                                Zona (Z)
                                                            </label>
                                                            <input
                                                                type="text"
                                                                list="rol-zones-datalist"
                                                                value={addrZona}
                                                                onChange={(e) => setAddrZona(e.target.value.toUpperCase())}
                                                                placeholder="Ej: K"
                                                                maxLength={12}
                                                                className={`${compactFieldCls} font-bold uppercase`}
                                                            />
                                                        </div>
                                                        <div className="col-span-7">
                                                            <label className="block text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400 mb-1">
                                                                UCV
                                                            </label>
                                                            <input
                                                                type="text"
                                                                value={addrUcv}
                                                                onChange={(e) => setAddrUcv(e.target.value)}
                                                                placeholder="Ej: A"
                                                                className={compactFieldCls}
                                                            />
                                                        </div>
                                                    </div>

                                                    <div>
                                                        <label className="block text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400 mb-1">
                                                            Lote / Dirección
                                                        </label>
                                                        <input
                                                            type="text"
                                                            autoFocus
                                                            value={addrLote}
                                                            onChange={(e) => setAddrLote(e.target.value)}
                                                            placeholder="Ej: Lote 14, Mz. B..."
                                                            className={compactFieldCls}
                                                        />
                                                    </div>

                                                    {availableZones.length > 0 && (
                                                        <div className="flex items-center gap-1 overflow-x-auto pb-0.5 scrollbar-none">
                                                            <span className="text-[9.5px] font-semibold text-slate-500 dark:text-slate-400 shrink-0">Z:</span>
                                                            {availableZones.map(zOpt => (
                                                                <button
                                                                    key={zOpt}
                                                                    type="button"
                                                                    onClick={() => setAddrZona(zOpt)}
                                                                    className={`px-1.5 py-0 h-5 rounded text-[9.5px] font-bold border shrink-0 cursor-pointer ${
                                                                        addrZona.trim().toUpperCase() === zOpt
                                                                            ? 'bg-emerald-600 border-emerald-600 text-white'
                                                                            : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-emerald-400'
                                                                    }`}
                                                                >
                                                                    {zOpt}
                                                                </button>
                                                            ))}
                                                        </div>
                                                    )}
                                                </>
                                            )}
                                        </div>

                                        <div className="px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800/70 border-t border-slate-200 dark:border-slate-700 flex items-center justify-end gap-2">
                                            <button
                                                type="button"
                                                disabled={addrSaving}
                                                onClick={() => setAddrEditTarget(null)}
                                                className="h-7 px-3 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 text-xs font-semibold cursor-pointer"
                                            >
                                                Cancelar
                                            </button>
                                            {!addrLoading && !addrNotFound && (
                                                <button
                                                    type="button"
                                                    disabled={addrSaving || !addrEditTarget.pubId}
                                                    onClick={handleSaveDirectAddress}
                                                    className="h-7 px-3 rounded-md bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                                                >
                                                    <Check className="w-3.5 h-3.5 shrink-0" />
                                                    <span>{addrSaving ? 'Guardando...' : 'Guardar en Mi Grupo'}</span>
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            )}

                            {/* Inline Direct Role & Effective Date Editor Overlay (syncs cargo + dates with Mi Grupo) */}
                            {roleEditTarget && (
                                <div
                                    className="absolute inset-0 z-30 bg-slate-900/55 backdrop-blur-[1px] flex items-center justify-center p-3"
                                    onClick={() => !roleSaving && setRoleEditTarget(null)}
                                >
                                    <div
                                        className="w-full max-w-md rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden flex flex-col max-h-[88dvh]"
                                        onClick={(e) => e.stopPropagation()}
                                    >
                                        <div className="px-3.5 py-2.5 bg-indigo-700 text-white flex items-center justify-between gap-2 shrink-0">
                                            <div className="min-w-0">
                                                <h4 className="m-0 text-xs sm:text-sm font-bold flex items-center gap-1.5 truncate">
                                                    <Award className="w-3.5 h-3.5 shrink-0" />
                                                    <span className="truncate">Cargo: {roleEditTarget.nombre}</span>
                                                </h4>
                                                <p className="m-0 text-[10px] text-indigo-100 truncate">
                                                    Conectado directo con Mi Grupo (cargo y fecha en que aplica)
                                                </p>
                                            </div>
                                            <button
                                                type="button"
                                                disabled={roleSaving}
                                                onClick={() => setRoleEditTarget(null)}
                                                className="w-6 h-6 p-0 rounded bg-indigo-800/70 hover:bg-indigo-800 text-white border-0 flex items-center justify-center cursor-pointer"
                                                title="Cerrar"
                                            >
                                                <X className="w-3.5 h-3.5 shrink-0" />
                                            </button>
                                        </div>

                                        <div className="p-3.5 space-y-3 overflow-y-auto">
                                            {roleLoading ? (
                                                <div className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                                                    Cargando cargo y fechas actuales de Mi Grupo...
                                                </div>
                                            ) : roleNotFound ? (
                                                <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 text-xs">
                                                    Este nombre todavía no existe en el catálogo oficial de publicadores de Mi Grupo.
                                                </div>
                                            ) : (
                                                <>
                                                    {/* Servicio / Precursorado */}
                                                    <div>
                                                        <label className="block text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400 mb-1">
                                                            Servicio / Precursorado
                                                        </label>
                                                        <select
                                                            value={roleService}
                                                            onChange={(e) => {
                                                                const nextSvc = e.target.value as 'Publicador' | 'Precursor Auxiliar' | 'Precursor Regular' | 'Precursor Especial';
                                                                setRoleService(nextSvc);
                                                                if (nextSvc === 'Precursor Regular' || nextSvc === 'Precursor Especial') {
                                                                    if (nextSvc !== roleEditTarget.originalService || !roleEditTarget.existingInicioPrecursorMes) {
                                                                        setRoleInicioPrecursorMes((roleEffectiveDate || new Date().toISOString().slice(0, 10)).slice(0, 7));
                                                                    } else {
                                                                        setRoleInicioPrecursorMes(roleEditTarget.existingInicioPrecursorMes);
                                                                    }
                                                                }
                                                            }}
                                                            className={`${compactFieldCls} font-bold cursor-pointer`}
                                                        >
                                                            <option value="Publicador">Publicador</option>
                                                            <option value="Precursor Auxiliar">Precursor Auxiliar</option>
                                                            <option value="Precursor Regular">Precursor Regular</option>
                                                            <option value="Precursor Especial">Precursor Especial</option>
                                                        </select>
                                                    </div>

                                                    {/* Nombramiento & Misionero */}
                                                    <div>
                                                        <label className="block text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400 mb-1">
                                                            Nombramiento y privilegio
                                                        </label>
                                                        <div className="grid grid-cols-12 gap-1.5">
                                                            <button
                                                                type="button"
                                                                disabled={roleEditTarget.genero === 'Mujer'}
                                                                onClick={() => {
                                                                    const nextApp = roleAppointment === 'Anciano' ? 'None' : 'Anciano';
                                                                    setRoleAppointment(nextApp);
                                                                    if (nextApp !== 'None') {
                                                                        setRoleFechaNombramiento(
                                                                            nextApp !== roleEditTarget.originalAppointment || !roleEditTarget.existingFechaNombramiento
                                                                                ? (roleEffectiveDate || new Date().toISOString().slice(0, 10))
                                                                                : roleEditTarget.existingFechaNombramiento
                                                                        );
                                                                    }
                                                                }}
                                                                title={roleEditTarget.genero === 'Mujer' ? 'Solo para varones' : 'Anciano'}
                                                                className={`col-span-4 h-7 px-2 rounded-md border text-[11px] font-bold cursor-pointer disabled:opacity-40 disabled:cursor-default ${
                                                                    roleAppointment === 'Anciano'
                                                                        ? 'bg-indigo-600 border-indigo-600 text-white'
                                                                        : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-indigo-400'
                                                                }`}
                                                            >
                                                                Anciano
                                                            </button>
                                                            <button
                                                                type="button"
                                                                disabled={roleEditTarget.genero === 'Mujer'}
                                                                onClick={() => {
                                                                    const nextApp = roleAppointment === 'Siervo ministerial' ? 'None' : 'Siervo ministerial';
                                                                    setRoleAppointment(nextApp);
                                                                    if (nextApp !== 'None') {
                                                                        setRoleFechaNombramiento(
                                                                            nextApp !== roleEditTarget.originalAppointment || !roleEditTarget.existingFechaNombramiento
                                                                                ? (roleEffectiveDate || new Date().toISOString().slice(0, 10))
                                                                                : roleEditTarget.existingFechaNombramiento
                                                                        );
                                                                    }
                                                                }}
                                                                title={roleEditTarget.genero === 'Mujer' ? 'Solo para varones' : 'Siervo ministerial'}
                                                                className={`col-span-4 h-7 px-2 rounded-md border text-[11px] font-bold cursor-pointer disabled:opacity-40 disabled:cursor-default ${
                                                                    roleAppointment === 'Siervo ministerial'
                                                                        ? 'bg-emerald-600 border-emerald-600 text-white'
                                                                        : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-emerald-400'
                                                                }`}
                                                            >
                                                                Siervo min.
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() => setRoleMisionero(prev => !prev)}
                                                                className={`col-span-4 h-7 px-2 rounded-md border text-[11px] font-bold cursor-pointer ${
                                                                    roleMisionero
                                                                        ? 'bg-purple-600 border-purple-600 text-white'
                                                                        : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-purple-400'
                                                                }`}
                                                            >
                                                                Misionero
                                                            </button>
                                                        </div>
                                                    </div>

                                                    {/* Fecha en que aplica */}
                                                    <div className="p-2.5 rounded-lg bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800/70 space-y-2">
                                                        <div>
                                                            <div className="flex items-center justify-between gap-2 mb-1">
                                                                <label className="text-[10px] font-bold uppercase text-indigo-800 dark:text-indigo-300 flex items-center gap-1">
                                                                    <Calendar className="w-3 h-3 shrink-0" />
                                                                    <span>Fecha en que aplica</span>
                                                                </label>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => {
                                                                        const today = new Date().toISOString().slice(0, 10);
                                                                        setRoleEffectiveDate(today);
                                                                        if (roleAppointment !== 'None' && (roleAppointment !== roleEditTarget.originalAppointment || !roleEditTarget.existingFechaNombramiento)) {
                                                                            setRoleFechaNombramiento(today);
                                                                        }
                                                                        if ((roleService === 'Precursor Regular' || roleService === 'Precursor Especial') && (roleService !== roleEditTarget.originalService || !roleEditTarget.existingInicioPrecursorMes)) {
                                                                            setRoleInicioPrecursorMes(today.slice(0, 7));
                                                                        }
                                                                    }}
                                                                    className="text-[10px] font-bold text-indigo-700 dark:text-indigo-300 hover:underline bg-transparent border-0 p-0 cursor-pointer"
                                                                >
                                                                    Hoy
                                                                </button>
                                                            </div>
                                                            <input
                                                                type="date"
                                                                value={roleEffectiveDate}
                                                                onChange={(e) => {
                                                                    const nextDate = e.target.value;
                                                                    setRoleEffectiveDate(nextDate);
                                                                    if (nextDate) {
                                                                        if (roleAppointment !== 'None' && (roleAppointment !== roleEditTarget.originalAppointment || !roleEditTarget.existingFechaNombramiento)) {
                                                                            setRoleFechaNombramiento(nextDate);
                                                                        }
                                                                        if ((roleService === 'Precursor Regular' || roleService === 'Precursor Especial') && (roleService !== roleEditTarget.originalService || !roleEditTarget.existingInicioPrecursorMes)) {
                                                                            setRoleInicioPrecursorMes(nextDate.slice(0, 7));
                                                                        }
                                                                    }
                                                                }}
                                                                className={`${compactFieldCls} font-mono font-semibold`}
                                                            />
                                                            <p className="m-0 mt-1 text-[10px] text-indigo-900/80 dark:text-indigo-200/80">
                                                                Aplica el cambio desde el mes{' '}
                                                                <strong className="font-mono">
                                                                    {(roleEffectiveDate || new Date().toISOString().slice(0, 10)).slice(0, 7)}
                                                                </strong>{' '}
                                                                conservando los meses anteriores.
                                                            </p>
                                                        </div>

                                                        {roleAppointment !== 'None' && (
                                                            <div className="pt-1.5 border-t border-indigo-200/70 dark:border-indigo-800/50">
                                                                <div className="flex items-center justify-between gap-2 mb-1">
                                                                    <label className="text-[10px] font-bold uppercase text-slate-600 dark:text-slate-300">
                                                                        Fecha de nombramiento ({roleAppointment === 'Anciano' ? 'Anciano' : 'Siervo min.'})
                                                                    </label>
                                                                    {roleFechaNombramiento !== roleEffectiveDate && roleEffectiveDate && (
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => setRoleFechaNombramiento(roleEffectiveDate)}
                                                                            className="text-[9.5px] font-bold text-indigo-700 dark:text-indigo-300 hover:underline bg-transparent border-0 p-0 cursor-pointer"
                                                                        >
                                                                            Usar fecha
                                                                        </button>
                                                                    )}
                                                                </div>
                                                                <input
                                                                    type="date"
                                                                    value={roleFechaNombramiento}
                                                                    onChange={(e) => setRoleFechaNombramiento(e.target.value)}
                                                                    className={`${compactFieldCls} font-mono font-semibold`}
                                                                />
                                                            </div>
                                                        )}

                                                        {(roleService === 'Precursor Regular' || roleService === 'Precursor Especial') && (
                                                            <div className="pt-1.5 border-t border-indigo-200/70 dark:border-indigo-800/50">
                                                                <div className="flex items-center justify-between gap-2 mb-1">
                                                                    <label className="text-[10px] font-bold uppercase text-slate-600 dark:text-slate-300">
                                                                        Inicio precursor (mes S-21)
                                                                    </label>
                                                                    {roleEffectiveDate && roleInicioPrecursorMes !== roleEffectiveDate.slice(0, 7) && (
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => setRoleInicioPrecursorMes(roleEffectiveDate.slice(0, 7))}
                                                                            className="text-[9.5px] font-bold text-indigo-700 dark:text-indigo-300 hover:underline bg-transparent border-0 p-0 cursor-pointer"
                                                                        >
                                                                            Usar mes
                                                                        </button>
                                                                    )}
                                                                </div>
                                                                <input
                                                                    type="month"
                                                                    value={roleInicioPrecursorMes}
                                                                    onChange={(e) => setRoleInicioPrecursorMes(e.target.value)}
                                                                    className={`${compactFieldCls} font-mono font-semibold`}
                                                                />
                                                            </div>
                                                        )}
                                                    </div>

                                                    {/* Preserved extra concepts if any */}
                                                    {roleCustomConcepts.length > 0 && (
                                                        <div className="flex flex-wrap items-center gap-1">
                                                            <span className="text-[9.5px] font-bold uppercase text-slate-500 dark:text-slate-400 mr-1">
                                                                Etiquetas:
                                                            </span>
                                                            {roleCustomConcepts.map(c => (
                                                                <span
                                                                    key={c}
                                                                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[10px] font-semibold text-slate-700 dark:text-slate-200"
                                                                >
                                                                    <span>{c}</span>
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => setRoleCustomConcepts(prev => prev.filter(x => x !== c))}
                                                                        className="text-slate-400 hover:text-rose-600 bg-transparent border-0 p-0 cursor-pointer flex items-center"
                                                                        title="Quitar etiqueta"
                                                                    >
                                                                        <X className="w-2.5 h-2.5" />
                                                                    </button>
                                                                </span>
                                                            ))}
                                                        </div>
                                                    )}

                                                    {/* Resulting Preview */}
                                                    <div className="px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2 text-[11px]">
                                                        <span className="text-slate-500 dark:text-slate-400 font-semibold">
                                                            Resultado:
                                                        </span>
                                                        <span className="font-bold text-slate-900 dark:text-white truncate">
                                                            {buildCanonicalSystemRole(roleService, roleAppointment, roleMisionero, roleCustomConcepts)}{' '}
                                                            <span className="font-mono text-indigo-700 dark:text-indigo-300">
                                                                ({buildShortRolCode(roleService, roleAppointment, roleMisionero)})
                                                            </span>
                                                        </span>
                                                    </div>
                                                </>
                                            )}
                                        </div>

                                        <div className="px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800/70 border-t border-slate-200 dark:border-slate-700 flex items-center justify-end gap-2 shrink-0">
                                            <button
                                                type="button"
                                                disabled={roleSaving}
                                                onClick={() => setRoleEditTarget(null)}
                                                className="h-7 px-3 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 text-xs font-semibold cursor-pointer"
                                            >
                                                Cancelar
                                            </button>
                                            {!roleLoading && !roleNotFound && (
                                                <button
                                                    type="button"
                                                    disabled={roleSaving || (!roleEditTarget.pubId && !roleEditTarget.memberId)}
                                                    onClick={handleSaveDirectRole}
                                                    className="h-7 px-3 rounded-md bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                                                >
                                                    <Check className="w-3.5 h-3.5 shrink-0" />
                                                    <span>{roleSaving ? 'Guardando...' : 'Guardar en Mi Grupo'}</span>
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                );
            })()}

            <datalist id="rol-zones-datalist">
                {availableZones.map(z => (
                    <option key={z} value={z} />
                ))}
            </datalist>

            {/* Sync Modal: Rol de Grupos -> Mi Grupo */}
            <RolGruposSyncModal
                isOpen={showSyncToMiGrupoModal}
                isLoading={syncDiffLoading}
                isApplying={syncApplying}
                loadError={syncLoadError}
                diff={syncDiff}
                onClose={() => !syncApplying && setShowSyncToMiGrupoModal(false)}
                onRefreshDiff={refreshSyncToMiGrupoDiff}
                onToggleItem={handleToggleSyncItem}
                onToggleCategoryAll={handleToggleSyncCategoryAll}
                onApply={handleApplySyncToMiGrupo}
            />

        </div>
    );
};

export default RolGrupos;
