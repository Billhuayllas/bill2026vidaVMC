
import React, { useState, useRef, useEffect } from 'react';
import { useCongregation } from '../lib/CongregationContext';
import { useDBStatus } from '../lib/supabase';
import { VMCLogo } from './VMCLogo';
import { 
    Home, 
    BookOpen, 
    Users, 
    BarChart3, 
    Settings, 
    ChevronDown, 
    Check, 
    Smartphone, 
    Monitor, 
    Moon, 
    Sun,
    Menu,
    X,
    UserCheck,
    Shield,
    Calendar,
    Filter,
    CheckSquare,
    CalendarRange,
    ShieldCheck,
    FileText,
    User,
    PieChart,
    BookUser,
    CalendarDays,
    Bell,
    Database,
    Download
} from 'lucide-react';

const DBStatusIndicator: React.FC = () => {
    const { activeWrites, lastWriteError, isOnline } = useDBStatus();

    let statusText = 'Sincronizado';
    let statusClass = 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20 dark:bg-emerald-500/15 dark:text-emerald-400 dark:border-emerald-500/30';
    let dotClass = 'bg-emerald-500';
    let isPulsing = false;

    if (!isOnline) {
        statusText = 'Modo sin conexión';
        statusClass = 'bg-slate-500/10 text-slate-500 border-slate-500/20 dark:bg-slate-500/15 dark:text-slate-400 dark:border-slate-500/30';
        dotClass = 'bg-slate-400';
    } else if (activeWrites > 0) {
        statusText = 'Guardando...';
        statusClass = 'bg-amber-500/10 text-amber-600 border-amber-500/20 dark:bg-amber-500/15 dark:text-amber-400 dark:border-amber-500/30';
        dotClass = 'bg-amber-500';
        isPulsing = true;
    } else if (lastWriteError) {
        statusText = 'No se pudo guardar';
        statusClass = 'bg-rose-500/10 text-rose-600 border-rose-500/20 dark:bg-rose-500/15 dark:text-rose-400 dark:border-rose-500/30';
        dotClass = 'bg-rose-500';
    }

    return (
        <div 
            className={`flex items-center gap-1 sm:gap-1.5 px-1.5 py-1 sm:px-2.5 sm:py-1 rounded-full text-[10px] sm:text-xs font-semibold border ${statusClass} backdrop-blur-sm transition-all duration-300 shadow-2xs shrink-0`}
            title={
                !isOnline 
                ? 'Sin conexión a Internet. Los cambios se guardarán localmente.' 
                : activeWrites > 0 
                ? 'Sincronizando cambios en vivo con la base de datos...' 
                : lastWriteError 
                ? `Error de sincronización: ${lastWriteError.message || lastWriteError}` 
                : 'Conexión activa. Todos los cambios están guardados en la nube.'
            }
        >
            <span className="relative flex h-2 w-2 shrink-0">
                {isPulsing && (
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
                )}
                <span className={`relative inline-flex rounded-full h-2 w-2 ${dotClass}`}></span>
            </span>
            <span className="tracking-tight hidden 2xl:inline">{statusText}</span>
            <span className="tracking-tight hidden sm:inline 2xl:hidden text-[10px] xl:text-[11px]">
                {statusText === 'Sincronizado' ? 'Sinc.' : statusText === 'Modo sin conexión' ? 'Offline' : statusText}
            </span>
            <span className="tracking-tight hidden min-[440px]:inline sm:hidden text-[9px] leading-none font-bold">
                {statusText === 'Modo sin conexión' ? 'Off' : 'Sinc.'}
            </span>
        </div>
    );
};

interface HeaderProps {
    navItems: string[];
    activeTab: string;
    setActiveTab: (tab: string) => void;
    theme: 'light' | 'dark';
    toggleTheme: () => void;
    viewMode: 'desktop' | 'mobile';
    toggleViewMode: () => void;
    congregationName?: string;
    accessLabel?: string | null;
    onOpenInstallModal?: () => void;
    isInstalled?: boolean;
}

type NavGroup = 'Inicio' | 'Vida y Ministerio Teocrático' | 'Informes de Predicación' | 'Asistencia' | 'Configuración';

const TABS_MAPPING: Record<string, NavGroup> = {
    "Inicio": "Inicio",
    "Programa": "Vida y Ministerio Teocrático",
    "Gestionar Participantes": "Vida y Ministerio Teocrático",
    "Filtros Avanzados": "Vida y Ministerio Teocrático",
    "Respuestas de Asignaciones": "Vida y Ministerio Teocrático",
    "Planificador": "Vida y Ministerio Teocrático",
    "Asignar Anc. y Min.": "Vida y Ministerio Teocrático",
    "Informes": "Vida y Ministerio Teocrático",
    "Asistencia": "Asistencia",
    "Grupo de Congregación": "Informes de Predicación",
    "↳ Mi Grupo": "Informes de Predicación",
    "↳ Resumen General": "Informes de Predicación",
    "↳ Lista de Publicadores": "Informes de Predicación",
    "Rol de Grupos": "Informes de Predicación",
    "Recordatorios": "Configuración",
    "Copias de Seguridad": "Configuración",
    "Configuración": "Configuración"
};

const GROUPS_ORDER: NavGroup[] = [
    'Inicio',
    'Vida y Ministerio Teocrático',
    'Informes de Predicación',
    'Asistencia',
    'Configuración'
];

const GROUP_ICONS: Record<NavGroup, React.FC<{ className?: string }>> = {
    'Inicio': Home,
    'Vida y Ministerio Teocrático': BookOpen,
    'Informes de Predicación': Users,
    'Asistencia': BarChart3,
    'Configuración': Settings
};

const TAB_ICONS: Record<string, React.FC<{ className?: string }>> = {
    "Inicio": Home,
    "Programa": Calendar,
    "Gestionar Participantes": UserCheck,
    "Filtros Avanzados": Filter,
    "Respuestas de Asignaciones": CheckSquare,
    "Planificador": CalendarRange,
    "Asignar Anc. y Min.": ShieldCheck,
    "Informes": FileText,
    "Asistencia": BarChart3,
    "Grupo de Congregación": Users,
    "↳ Mi Grupo": User,
    "↳ Resumen General": PieChart,
    "↳ Lista de Publicadores": BookUser,
    "↳ Directorio": BookUser,
    "↳ Tarjetas": BookUser,
    "Rol de Grupos": CalendarDays,
    "Recordatorios": Bell,
    "Copias de Seguridad": Database,
    "Configuración": Settings
};

const Header: React.FC<HeaderProps> = ({ navItems, activeTab, setActiveTab, theme, toggleTheme, viewMode, toggleViewMode, congregationName, accessLabel, onOpenInstallModal, isInstalled }) => {
    const [isMobileMenuOpen, setMobileMenuOpen] = useState(false);
    const [openDropdown, setOpenDropdown] = useState<NavGroup | null>(null);
    const { setCongregation } = useCongregation();
    
    // Secret tap logic state
    const [tapCount, setTapCount] = useState(0);
    const tapTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const headerRef = useRef<HTMLElement>(null);

    // Close dropdown and mobile menu on click outside
    useEffect(() => {
        function handleClickOutside(event: MouseEvent) {
            if (headerRef.current && !headerRef.current.contains(event.target as Node)) {
                setOpenDropdown(null);
                setMobileMenuOpen(false);
            }
        }
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    // Close mobile menu on Escape key press
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                setMobileMenuOpen(false);
                setOpenDropdown(null);
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, []);

    // Close mobile menu on screen resize to desktop
    useEffect(() => {
        const handleResize = () => {
            if (window.innerWidth >= 1024) {
                setMobileMenuOpen(false);
            }
        };
        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }, []);

    // Lock body scroll when mobile menu is open to prevent background bleed-through
    useEffect(() => {
        if (isMobileMenuOpen) {
            const prevOverflow = document.body.style.overflow;
            document.body.style.overflow = 'hidden';
            return () => {
                document.body.style.overflow = prevOverflow;
            };
        }
    }, [isMobileMenuOpen]);

    const handleSecretLogoClick = () => {
        if (tapTimeoutRef.current) {
            clearTimeout(tapTimeoutRef.current);
        }

        const newCount = tapCount + 1;
        setTapCount(newCount);

        if (newCount >= 5) {
            setCongregation(null);
            setTapCount(0);
        } else {
            tapTimeoutRef.current = setTimeout(() => {
                setTapCount(0);
            }, 800);
        }
    };

    const actionButtons = (
        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            {onOpenInstallModal && !isInstalled && (
                <button 
                    onClick={onOpenInstallModal} 
                    className="action-button hover:scale-105 active:scale-95 transition-transform group relative shrink-0" 
                    title="Descargar / Instalar App en tu Celular (Android & iOS)"
                    style={{
                        backgroundColor: 'var(--card-bg-color)',
                        border: '1px solid var(--border-color)',
                        borderRadius: '8px'
                    }}
                >
                    <i 
                        className="fas fa-download text-emerald-500" 
                        style={{ fontSize: '13px' }}
                    ></i>
                    <span className="absolute top-0.5 right-0.5 w-2 h-2 bg-emerald-500 rounded-full animate-ping"></span>
                    <span className="absolute top-0.5 right-0.5 w-2 h-2 bg-emerald-500 rounded-full"></span>
                </button>
            )}
            <button 
                onClick={toggleViewMode} 
                className="action-button hover:scale-105 active:scale-95 transition-transform shrink-0" 
                title={`Cambiar a vista ${viewMode === 'desktop' ? 'Móvil' : 'Escritorio'}`}
                style={{
                    backgroundColor: 'var(--card-bg-color)',
                    border: '1px solid var(--border-color)',
                    borderRadius: '8px'
                }}
            >
                <i 
                    className={`fas fa-${viewMode === 'desktop' ? 'mobile-alt' : 'desktop'}`} 
                    style={{ color: '#3b82f6', fontSize: '13px' }}
                ></i>
            </button>
            <button 
                onClick={toggleTheme} 
                className="action-button hover:scale-105 active:scale-95 transition-transform shrink-0" 
                title={`Cambiar a tema ${theme === 'light' ? 'Oscuro' : 'Claro'}`}
                style={{
                    backgroundColor: 'var(--card-bg-color)',
                    border: '1px solid var(--border-color)',
                    borderRadius: '8px'
                }}
            >
                <i 
                    className={`fas fa-${theme === 'light' ? 'moon' : 'sun'}`} 
                    style={{ color: theme === 'light' ? '#6366f1' : '#f59e0b', fontSize: '13px' }}
                ></i>
            </button>
        </div>
    );

    // Group navItems
    const navGroups: Record<NavGroup, string[]> = {
        'Inicio': [],
        'Vida y Ministerio Teocrático': [],
        'Informes de Predicación': [],
        'Asistencia': [],
        'Configuración': []
    };

    navItems.forEach(item => {
        const group = TABS_MAPPING[item];
        if (group && navGroups[group]) {
            navGroups[group].push(item);
        }
    });

    const renderNavItems = (isMobile: boolean) => {
        return GROUPS_ORDER.map(group => {
            const items = navGroups[group];
            if (items.length === 0) return null;
            const IconComp = GROUP_ICONS[group];

            if (group === 'Inicio' || (items.length === 1 && items[0] === group)) {
                const isActive = activeTab === items[0];
                return (
                    <li key={group} className="list-none m-0 p-0 relative shrink-0">
                        <button
                            onClick={() => { setActiveTab(items[0]); setOpenDropdown(null); if(isMobile) setMobileMenuOpen(false); }}
                            className={`flex items-center gap-1.5 xl:gap-2 font-bold transition-all duration-200 cursor-pointer select-none ${
                                isMobile 
                                    ? `w-full px-4 py-3 rounded-xl text-sm ${isActive ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-sm font-extrabold' : 'bg-slate-100/80 dark:bg-slate-800/80 text-slate-800 dark:text-slate-100 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200/60 dark:border-slate-700/60'}`
                                    : `px-2.5 xl:px-3.5 py-1.5 rounded-xl text-xs xl:text-sm ${isActive ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-sm shadow-blue-500/30 font-extrabold' : 'bg-transparent text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold'}`
                            }`}
                        >
                            <IconComp className="w-3.5 h-3.5 xl:w-4 xl:h-4 shrink-0" />
                            <span className="whitespace-nowrap">{group}</span>
                        </button>
                    </li>
                );
            }

            const isActiveGroup = items.includes(activeTab);

            return (
                <li key={group} className={isMobile ? "list-none m-0 p-0 border-b border-slate-200/80 dark:border-slate-800/80 pb-2 mb-2" : "list-none m-0 p-0 relative shrink-0"}>
                    <button
                        onClick={() => {
                            setOpenDropdown(openDropdown === group ? null : group);
                        }}
                        className={`flex items-center gap-1.5 xl:gap-2 font-semibold transition-all duration-200 cursor-pointer select-none ${
                            isMobile 
                                ? `w-full px-4 py-3 rounded-xl text-sm justify-between ${isActiveGroup ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-900/60 font-bold' : 'bg-slate-100/80 dark:bg-slate-800/80 text-slate-800 dark:text-slate-100 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200/60 dark:border-slate-700/60'}`
                                : `px-2.5 xl:px-3.5 py-1.5 rounded-xl text-xs xl:text-sm ${isActiveGroup ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-sm shadow-blue-500/30 font-extrabold' : 'bg-transparent text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold'}`
                        }`}
                    >
                        <div className="flex items-center gap-1.5 xl:gap-2 min-w-0">
                            <IconComp className="w-3.5 h-3.5 xl:w-4 xl:h-4 shrink-0" />
                            {isMobile ? (
                                <span className="whitespace-nowrap">{group}</span>
                            ) : group === 'Vida y Ministerio Teocrático' ? (
                                <>
                                    <span className="hidden 2xl:inline whitespace-nowrap">Vida y Ministerio Teocrático</span>
                                    <span className="2xl:hidden whitespace-nowrap">Vida y Ministerio</span>
                                </>
                            ) : group === 'Informes de Predicación' ? (
                                <>
                                    <span className="hidden 2xl:inline whitespace-nowrap">Informes de Predicación</span>
                                    <span className="2xl:hidden whitespace-nowrap">Predicación</span>
                                </>
                            ) : (
                                <span className="whitespace-nowrap">{group}</span>
                            )}
                        </div>
                        <ChevronDown className={`w-3.5 h-3.5 shrink-0 transition-transform duration-200 ${openDropdown === group ? 'rotate-180' : ''}`} />
                    </button>
                    
                    {openDropdown === group && (
                        <div 
                            className="animate-fade-in-up"
                            style={isMobile ? {
                                paddingLeft: '12px',
                                display: 'flex',
                                flexDirection: 'column',
                                gap: '4px',
                                marginTop: '6px',
                                borderLeft: '2px solid #3b82f6',
                                marginLeft: '12px'
                            } : {
                                position: 'absolute',
                                top: 'calc(100% + 8px)',
                                left: '50%',
                                transform: 'translateX(-50%)',
                                backgroundColor: 'var(--card-bg-color)',
                                border: '1px solid var(--border-color)',
                                boxShadow: '0 16px 36px -4px rgba(0, 0, 0, 0.15)',
                                borderRadius: '16px',
                                padding: '8px',
                                minWidth: '250px',
                                zIndex: 100,
                                display: 'flex',
                                flexDirection: 'column',
                                gap: '4px',
                                backdropFilter: 'blur(16px)'
                            }}
                        >
                            {items.map(item => {
                                const ItemIcon = TAB_ICONS[item] || (group ? GROUP_ICONS[group] : BookOpen);
                                const isActive = activeTab === item;
                                return (
                                    <button
                                        key={item}
                                        onClick={() => {
                                             setActiveTab(item);
                                             setOpenDropdown(null);
                                             if (isMobile) setMobileMenuOpen(false);
                                        }}
                                        className={`text-left px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-medium transition-all flex items-center justify-between cursor-pointer gap-2 ${
                                            isActive 
                                                ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-bold shadow-sm' 
                                                : isMobile
                                                    ? 'bg-slate-50/80 dark:bg-slate-800/80 text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200/50 dark:border-slate-700/50'
                                                    : 'bg-transparent text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                                        }`}
                                    >
                                        <div className="flex items-center gap-2.5 min-w-0">
                                            <ItemIcon className={`w-4 h-4 shrink-0 ${isActive ? 'text-white' : 'text-indigo-600 dark:text-indigo-400'}`} />
                                            <span className="truncate">{item}</span>
                                        </div>
                                        {isActive && <Check className="w-3.5 h-3.5 shrink-0 ml-2" />}
                                    </button>
                                );
                            })}
                        </div>
                    )}
                </li>
            );
        });
    };

    return (
        <>
            <header 
                className={`app-header bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border-b border-slate-200/90 dark:border-slate-800/90 shadow-sm sticky top-0 ${isMobileMenuOpen ? 'z-[9999]' : 'z-[1000]'} py-1.5 sm:py-2 transition-colors duration-200`} 
                ref={headerRef}
            >
                <div className="w-full max-w-7xl mx-auto px-2 sm:px-4 lg:px-6">
                    <div className="flex items-center justify-between gap-1 sm:gap-2 xl:gap-3 min-h-[46px] sm:min-h-[54px]">
                        <div 
                            className="flex items-center gap-1.5 sm:gap-2.5 select-none cursor-pointer min-w-0 shrink" 
                            onClick={handleSecretLogoClick}
                            title="Cambiar Congregación (5 toques)"
                        >
                            <div className="relative shrink-0">
                                <VMCLogo size={32} rounded="lg" className="sm:!w-[38px] sm:!h-[38px]" />
                                <div className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-full bg-emerald-500 border-2 border-white dark:border-slate-900"></div>
                            </div>
                            <div className="min-w-0 flex flex-col justify-center">
                                <div className="font-bold text-slate-800 dark:text-slate-100 tracking-tight leading-tight text-xs sm:text-sm xl:text-base truncate max-w-[85px] min-[360px]:max-w-[110px] min-[420px]:max-w-[150px] sm:max-w-[180px] md:max-w-[220px] xl:max-w-none">
                                    {congregationName || 'Sistema VMC'}
                                </div>
                                <div className="flex items-center gap-1.5 flex-wrap mt-0.5">
                                    <span className="text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-400 font-semibold leading-none hidden sm:inline">
                                        Congregación Activa
                                    </span>
                                    {accessLabel && (
                                        <span className="inline-flex items-center gap-1 text-[9px] font-extrabold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/40 border border-blue-200/80 dark:border-blue-800/60 px-1.5 py-0.5 rounded-full leading-tight">
                                            <Shield className="w-2.5 h-2.5" />
                                            <span>{accessLabel}</span>
                                        </span>
                                    )}
                                </div>
                            </div>
                        </div>
                        
                        {/* Desktop Segmented Navigation Bar */}
                        <nav className="hidden lg:flex items-center justify-center flex-1 px-1.5 xl:px-3 min-w-0">
                            <ul className="list-none m-0 p-1 flex items-center gap-0.5 xl:gap-1 bg-slate-100/90 dark:bg-slate-800/80 rounded-2xl border border-slate-200/80 dark:border-slate-700/60 shadow-inner">
                                {renderNavItems(false)}
                            </ul>
                        </nav>

                        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0 ml-auto">
                            {onOpenInstallModal && !isInstalled && (
                                <button
                                    onClick={onOpenInstallModal}
                                    className="hidden 2xl:flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 active:scale-95 text-white text-xs font-bold shadow-sm transition-all cursor-pointer shrink-0"
                                    title="Descargar / Instalar aplicación para Android y iPhone"
                                >
                                    <Download className="w-3.5 h-3.5" />
                                    <span>Instalar App</span>
                                </button>
                            )}
                            <DBStatusIndicator />
                            {actionButtons}

                            {/* Mobile Menu Button */}
                            <div className="lg:hidden shrink-0">
                                <button
                                    type="button"
                                    className="action-button app-nav__mobile-toggle text-slate-800 dark:text-slate-100 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 active:scale-95 transition-transform border border-slate-300 dark:border-slate-600 shadow-xs flex items-center justify-center cursor-pointer"
                                    aria-label="Abrir menú de navegación"
                                    aria-expanded={isMobileMenuOpen}
                                    onClick={() => setMobileMenuOpen(!isMobileMenuOpen)}
                                    style={{
                                        backgroundColor: 'var(--card-bg-color)',
                                        border: '1px solid var(--border-color)',
                                        borderRadius: '8px'
                                    }}
                                >
                                    {isMobileMenuOpen ? (
                                        <X className="w-4 h-4 sm:w-5 sm:h-5 text-rose-500 dark:text-rose-400" />
                                    ) : (
                                        <Menu className="w-4 h-4 sm:w-5 sm:h-5 text-slate-800 dark:text-slate-100" />
                                    )}
                                </button>
                            </div>
                        </div>
                    </div>
                    
                    {/* Mobile Nav Drawer */}
                    {isMobileMenuOpen && (
                        <nav 
                            className="lg:hidden absolute top-full left-0 right-0 max-h-[calc(100dvh-62px)] overflow-y-auto bg-white/98 dark:bg-slate-900/98 backdrop-blur-2xl border-b border-slate-200 dark:border-slate-800 shadow-2xl z-[9999] px-4 py-3 pb-12 animate-fade-in-down"
                            style={{
                                WebkitOverflowScrolling: 'touch',
                                boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.25), 0 10px 10px -5px rgba(0, 0, 0, 0.1)'
                            }}
                        >
                            {onOpenInstallModal && !isInstalled && (
                                <div className="pb-3 mb-2 border-b border-slate-200 dark:border-slate-800">
                                    <button
                                        onClick={() => {
                                            setMobileMenuOpen(false);
                                            onOpenInstallModal();
                                        }}
                                        className="w-full py-2.5 px-3 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-sm transition-all cursor-pointer active:scale-98"
                                    >
                                        <Smartphone className="w-4 h-4" />
                                        <span>📱 Descargar / Instalar App (Android & iPhone)</span>
                                    </button>
                                </div>
                            )}
                            <ul className="list-none m-0 p-0 space-y-1 py-1">
                                {renderNavItems(true)}
                            </ul>
                        </nav>
                    )}
                </div>
            </header>

            {/* Mobile Backdrop Overlay - closes menu and prevents bleed-through */}
            {isMobileMenuOpen && (
                <div 
                    className="fixed inset-0 top-[52px] sm:top-[60px] bg-slate-950/60 backdrop-blur-sm z-[9990] lg:hidden animate-fade-in"
                    onClick={() => {
                        setMobileMenuOpen(false);
                        setOpenDropdown(null);
                    }}
                    aria-hidden="true"
                />
            )}
        </>
    );
};

export default Header;
