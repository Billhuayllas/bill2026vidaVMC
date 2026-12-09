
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
    Download,
    FolderLock
} from 'lucide-react';

const DBStatusIndicator: React.FC = () => {
    const { activeWrites, lastWriteError, isOnline } = useDBStatus();

    let statusText = 'Sincronizado';
    let statusClass = 'text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200/80 dark:border-emerald-800/60';
    let dotClass = 'bg-emerald-500';
    let isPulsing = false;

    if (!isOnline) {
        statusText = 'Sin conexión';
        statusClass = 'text-slate-600 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700';
        dotClass = 'bg-slate-400';
    } else if (activeWrites > 0) {
        statusText = 'Guardando...';
        statusClass = 'text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-800/60';
        dotClass = 'bg-amber-500';
        isPulsing = true;
    } else if (lastWriteError) {
        statusText = 'Error al guardar';
        statusClass = 'text-rose-700 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800/60';
        dotClass = 'bg-rose-500';
    }

    return (
        <div 
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold border ${statusClass} transition-colors shrink-0`}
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
            {isPulsing ? (
                <span className="relative flex h-2 w-2 shrink-0">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
                    <span className={`relative inline-flex rounded-full h-2 w-2 ${dotClass}`}></span>
                </span>
            ) : (
                <span className={`inline-block w-1.5 h-1.5 rounded-full shrink-0 ${dotClass}`}></span>
            )}
            <span className="hidden 2xl:inline whitespace-nowrap">{statusText}</span>
            <span className="hidden sm:inline 2xl:hidden whitespace-nowrap">
                {statusText === 'Sincronizado' ? 'Sinc.' : statusText === 'Sin conexión' ? 'Offline' : statusText}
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
    "Archivos": "Configuración",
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
    "Archivos": FolderLock,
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
        <div className="flex items-center gap-1.5 shrink-0">
            {onOpenInstallModal && !isInstalled && (
                <button 
                    onClick={onOpenInstallModal} 
                    className="lg:hidden action-button hover:border-emerald-500 transition-colors shrink-0" 
                    title="Instalar App en tu Celular (Android & iOS)"
                    aria-label="Instalar App en Celular"
                >
                    <Download className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                </button>
            )}
            <button 
                onClick={toggleViewMode} 
                className="action-button transition-colors shrink-0" 
                title={`Cambiar a vista ${viewMode === 'desktop' ? 'Móvil' : 'Escritorio'}`}
                aria-label={`Cambiar a vista ${viewMode === 'desktop' ? 'Móvil' : 'Escritorio'}`}
            >
                {viewMode === 'desktop' ? (
                    <Smartphone className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                ) : (
                    <Monitor className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                )}
            </button>
            <button 
                onClick={toggleTheme} 
                className="action-button transition-colors shrink-0" 
                title={`Cambiar a tema ${theme === 'light' ? 'Oscuro' : 'Claro'}`}
                aria-label={`Cambiar a tema ${theme === 'light' ? 'Oscuro' : 'Claro'}`}
            >
                {theme === 'light' ? (
                    <Moon className="w-4 h-4 text-slate-700" />
                ) : (
                    <Sun className="w-4 h-4 text-amber-400" />
                )}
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
                            className={`flex items-center gap-1.5 xl:gap-2 font-semibold transition-colors duration-150 cursor-pointer select-none whitespace-nowrap shrink-0 ${
                                isMobile 
                                    ? `w-full px-3.5 py-2.5 rounded-xl text-sm ${isActive ? 'bg-blue-600 text-white font-bold shadow-sm' : 'bg-slate-50 dark:bg-slate-800/80 text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200/80 dark:border-slate-700/80'}`
                                    : `px-3 py-1.5 rounded-lg text-xs xl:text-sm ${isActive ? 'bg-blue-600 text-white font-bold shadow-sm' : 'bg-transparent text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white hover:bg-white/90 dark:hover:bg-slate-800'}`
                            }`}
                        >
                            <IconComp className="w-3.5 h-3.5 xl:w-4 xl:h-4 shrink-0" />
                            <span>{group}</span>
                        </button>
                    </li>
                );
            }

            const isActiveGroup = items.includes(activeTab);

            return (
                <li key={group} className={isMobile ? "list-none m-0 p-0 border-b border-slate-200/70 dark:border-slate-800/70 pb-2 mb-2 last:border-none last:pb-0 last:mb-0" : "list-none m-0 p-0 relative shrink-0"}>
                    <button
                        onClick={() => {
                            setOpenDropdown(openDropdown === group ? null : group);
                        }}
                        className={`flex items-center gap-1.5 xl:gap-2 font-semibold transition-colors duration-150 cursor-pointer select-none whitespace-nowrap shrink-0 ${
                            isMobile 
                                ? `w-full px-3.5 py-2.5 rounded-xl text-sm justify-between ${isActiveGroup ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800/70 font-bold' : 'bg-slate-50 dark:bg-slate-800/80 text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200/80 dark:border-slate-700/80'}`
                                : `px-3 py-1.5 rounded-lg text-xs xl:text-sm ${isActiveGroup ? 'bg-blue-600 text-white font-bold shadow-sm' : 'bg-transparent text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white hover:bg-white/90 dark:hover:bg-slate-800'}`
                        }`}
                    >
                        <div className="flex items-center gap-1.5 xl:gap-2 min-w-0">
                            <IconComp className="w-3.5 h-3.5 xl:w-4 xl:h-4 shrink-0" />
                            {isMobile ? (
                                <span>{group}</span>
                            ) : group === 'Vida y Ministerio Teocrático' ? (
                                <>
                                    <span className="hidden 2xl:inline">Vida y Ministerio Teocrático</span>
                                    <span className="2xl:hidden">Vida y Ministerio</span>
                                </>
                            ) : group === 'Informes de Predicación' ? (
                                <>
                                    <span className="hidden 2xl:inline">Informes de Predicación</span>
                                    <span className="2xl:hidden">Predicación</span>
                                </>
                            ) : (
                                <span>{group}</span>
                            )}
                        </div>
                        <ChevronDown className={`w-3.5 h-3.5 shrink-0 transition-transform duration-150 ${openDropdown === group ? 'rotate-180' : ''}`} />
                    </button>
                    
                    {openDropdown === group && (
                        <div 
                            className={isMobile 
                                ? "mt-1.5 pl-3 flex flex-col gap-1" 
                                : "absolute top-[calc(100%+8px)] left-1/2 -translate-x-1/2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl rounded-2xl p-1.5 min-w-[240px] z-[100] flex flex-col gap-0.5"
                            }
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
                                        className={`text-left px-3 py-2 rounded-xl text-xs sm:text-sm font-medium transition-colors flex items-center justify-between cursor-pointer gap-2 ${
                                            isActive 
                                                ? 'bg-blue-600 text-white font-bold shadow-sm' 
                                                : isMobile
                                                    ? 'bg-slate-50 dark:bg-slate-800/70 text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200/60 dark:border-slate-700/60'
                                                    : 'bg-transparent text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                                        }`}
                                    >
                                        <div className="flex items-center gap-2.5 min-w-0">
                                            <ItemIcon className={`w-4 h-4 shrink-0 ${isActive ? 'text-white' : 'text-blue-600 dark:text-blue-400'}`} />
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
                className={`app-header bg-slate-100/95 dark:bg-slate-900/95 backdrop-blur-xl border-b border-slate-300 dark:border-slate-800 shadow-sm sticky top-0 ${isMobileMenuOpen ? 'z-[9999]' : 'z-[1000]'} py-1.5 sm:py-2 transition-colors duration-200`} 
                ref={headerRef}
            >
                <div className="w-full max-w-7xl mx-auto px-3 sm:px-4 lg:px-6">
                    <div className="flex items-center justify-between gap-2 min-h-[46px] sm:min-h-[54px]">
                        <div 
                            className="flex items-center gap-2.5 select-none cursor-pointer min-w-0 shrink" 
                            onClick={handleSecretLogoClick}
                            title="Cambiar Congregación (5 toques)"
                        >
                            <VMCLogo size={34} rounded="lg" className="sm:!w-[38px] sm:!h-[38px] shrink-0" />
                            <div className="min-w-0 flex flex-col justify-center">
                                <div className="font-bold text-slate-900 dark:text-white tracking-tight leading-tight text-xs sm:text-sm xl:text-base truncate max-w-[120px] sm:max-w-[190px] xl:max-w-none">
                                    {congregationName || 'Sistema VMC'}
                                </div>
                                <div className="hidden sm:flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 font-medium leading-none mt-0.5">
                                    <span>Congregación activa</span>
                                    {accessLabel && (
                                        <>
                                            <span aria-hidden="true">·</span>
                                            <span className="font-semibold text-blue-600 dark:text-blue-400">{accessLabel}</span>
                                        </>
                                    )}
                                </div>
                            </div>
                        </div>
                        
                        {/* Desktop Segmented Navigation Bar */}
                        <nav className="hidden lg:flex items-center justify-center flex-1 px-2 min-w-0">
                            <ul className="list-none m-0 p-1 flex items-center gap-1 bg-slate-200/90 dark:bg-slate-800/80 rounded-xl border border-slate-300 dark:border-slate-700/70">
                                {renderNavItems(false)}
                            </ul>
                        </nav>

                        <div className="flex items-center gap-1.5 shrink-0 ml-auto">
                            <DBStatusIndicator />
                            {actionButtons}

                            {/* Mobile Menu Button */}
                            <div className="lg:hidden shrink-0">
                                <button
                                    type="button"
                                    className="action-button app-nav__mobile-toggle"
                                    aria-label="Abrir menú de navegación"
                                    aria-expanded={isMobileMenuOpen}
                                    onClick={() => setMobileMenuOpen(!isMobileMenuOpen)}
                                >
                                    {isMobileMenuOpen ? (
                                        <X className="w-4 h-4 text-rose-500 dark:text-rose-400" />
                                    ) : (
                                        <Menu className="w-4 h-4 text-slate-700 dark:text-slate-200" />
                                    )}
                                </button>
                            </div>
                        </div>
                    </div>
                    
                    {/* Mobile Nav Drawer */}
                    {isMobileMenuOpen && (
                        <nav 
                            className="lg:hidden absolute top-full left-0 right-0 max-h-[calc(100dvh-60px)] overflow-y-auto bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 shadow-2xl z-[9999] px-4 py-3 pb-10"
                            style={{ WebkitOverflowScrolling: 'touch' }}
                        >
                            {onOpenInstallModal && !isInstalled && (
                                <div className="pb-3 mb-3 border-b border-slate-200 dark:border-slate-800">
                                    <button
                                        onClick={() => {
                                            setMobileMenuOpen(false);
                                            onOpenInstallModal();
                                        }}
                                        className="w-full py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] text-white font-bold text-xs flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer"
                                    >
                                        <Smartphone className="w-4 h-4" />
                                        <span>Instalar App en Celular (Android & iPhone)</span>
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

            {/* Mobile Backdrop Overlay */}
            {isMobileMenuOpen && (
                <div 
                    className="fixed inset-0 top-[52px] sm:top-[60px] bg-slate-950/60 backdrop-blur-sm z-[9990] lg:hidden"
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
