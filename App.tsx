
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import Header from './components/Header';
import Inicio from './components/Inicio';
import Programa from './components/Programa';
import GestionarParticipantes from './components/GestionarParticipantes';
import FiltrosAvanzados from './components/FiltrosAvanzados';
import Informes from './components/Informes';
import Asistencia from './components/Asistencia';
import Planificador from './components/Planificador';
import AsignarAncMin from './components/AsignarAncMin';
import AcceptAssignments from './components/AcceptAssignments';
import HistorialEventos from './components/HistorialEventos';
import GrupoCongregacion from './components/GrupoCongregacion';
import RolGrupos from './components/RolGrupos';
import CopiasSeguridad from './components/CopiasSeguridad';
import Archivos from './components/Archivos';
import Recordatorios from './components/Recordatorios';
import SharedPublisherReport from './components/SharedPublisherReport';
import ConfiguracionAcceso, { ALL_TABS } from './components/ConfiguracionAcceso'; 
import { supabase } from './lib/supabase';
import { CongregationProvider, useCongregation, Congregation } from './lib/CongregationContext';
import { usePWAInstall } from './lib/usePWAInstall';
import InstallAppModal from './components/InstallAppModal';
import { VMCLogo } from './components/VMCLogo';

import { Eye, EyeOff, Lock, Shield, Plus, RefreshCw, ChevronRight, LogOut, Smartphone, AlertCircle, X, FolderLock } from 'lucide-react';

// --- CONGREGATION SELECTOR COMPONENT ---
interface CongregationSelectorProps {
    onTokenSuccess: (data: any, saveToken?: boolean) => void;
    onSetSuperAdmin: (status: boolean) => void;
    onOpenInstallModal?: () => void;
    isInstalled?: boolean;
}

const CongregationSelector: React.FC<CongregationSelectorProps> = ({ onTokenSuccess, onSetSuperAdmin, onOpenInstallModal, isInstalled }) => {
    const { setCongregation, refreshCongregations } = useCongregation();
    
    // Views: 'login' (default key input), 'admin_login' (password), 'admin_dashboard' (list)
    const [view, setView] = useState<'login' | 'admin_login' | 'admin_dashboard'>('login');
    
    // Data States
    const [creatorCongregations, setCreatorCongregations] = useState<Congregation[]>([]);
    
    // Form States
    const [accessKeyInput, setAccessKeyInput] = useState('');
    const [showAccessKey, setShowAccessKey] = useState(false);
    const [adminPassword, setAdminPassword] = useState('');
    const [showAdminPassword, setShowAdminPassword] = useState(false);
    const [newCongName, setNewCongName] = useState('');
    
    // UI States
    const [loading, setLoading] = useState(false);
    const [errorMsg, setErrorMsg] = useState('');
    const [adminNotice, setAdminNotice] = useState<string | null>(null);
    const [isCreating, setIsCreating] = useState(false);

    // --- LOGIC: KEY ACCESS (Standard User) ---
    const handleKeySubmit = async (e?: React.FormEvent) => {
        if (e) e.preventDefault();
        if (!accessKeyInput.trim()) {
            setErrorMsg('Ingresa una clave de acceso.');
            return;
        }
        setLoading(true);
        setErrorMsg('');
        
        try {
            const { data, error } = await supabase
                .from('access_configs')
                .select('access_token, visible_tabs, label, restricted_group_id, congregation_id')
                .eq('access_token', accessKeyInput.trim())
                .single();

            if (error || !data) {
                setErrorMsg('Contraseña o clave de acceso no válida.');
            } else {
                onSetSuperAdmin(false);
                onTokenSuccess(data, true);
            }
        } catch {
            setErrorMsg('Error de conexión al verificar credenciales.');
        } finally {
            setLoading(false);
        }
    };

    // --- LOGIC: SUPER ADMIN ---
    const handleAdminLogin = async (e?: React.FormEvent) => {
        if (e) e.preventDefault();
        if (adminPassword === '980392925') {
            setLoading(true);
            setErrorMsg('');
            await fetchCreatorList();
            setView('admin_dashboard');
            setAdminPassword('');
            setLoading(false);
        } else {
            setErrorMsg('Contraseña maestra incorrecta.');
        }
    };

    const fetchCreatorList = async () => {
        setAdminNotice(null);
        const { data, error } = await supabase.from('congregations').select('id, name, settings').order('name');
        if (error) {
            setAdminNotice('Error al cargar lista: ' + error.message);
        } else {
            setCreatorCongregations(data || []);
        }
    };

    const handleSelectCongregation = (c: Congregation) => {
        localStorage.removeItem('vmt_auto_token'); 
        onSetSuperAdmin(true);
        setCongregation(c);
    };

    const handleCreateCongregation = async (e?: React.FormEvent) => {
        if (e) e.preventDefault();
        if (!newCongName.trim()) {
            setAdminNotice('Escribe el nombre de la nueva congregación.');
            return;
        }
        setLoading(true);
        setAdminNotice(null);
        const { data, error } = await supabase.from('congregations').insert([{ name: newCongName.trim() }]).select();
        if (!error && data) {
            await fetchCreatorList();
            await refreshCongregations();
            setNewCongName('');
            setIsCreating(false);
        } else {
            setAdminNotice('Error al crear: ' + (error?.message || 'Desconocido'));
        }
        setLoading(false);
    };

    const renderLogin = () => (
        <form onSubmit={handleKeySubmit} className="space-y-5">
            <div className="text-center space-y-1.5">
                <h2 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white m-0">
                    Bienvenido
                </h2>
                <p className="text-sm text-slate-500 dark:text-slate-400 m-0">
                    Ingresa tu clave de acceso para entrar a la congregación.
                </p>
            </div>
            
            <div className="space-y-2">
                <label htmlFor="access-key-input" className="ds-label">
                    Clave de acceso
                </label>
                <div className="relative flex items-center">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 pointer-events-none" />
                    <input 
                        id="access-key-input"
                        type={showAccessKey ? 'text' : 'password'}
                        autoFocus 
                        value={accessKeyInput} 
                        onChange={e => { setAccessKeyInput(e.target.value); if (errorMsg) setErrorMsg(''); }} 
                        placeholder="Ingresa tu clave..." 
                        className={`w-full h-12 pl-10 pr-11 rounded-xl border text-base font-mono tracking-wider transition-all bg-slate-50 dark:bg-slate-800/90 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:bg-white dark:focus:bg-slate-800 ${
                            errorMsg 
                                ? 'border-rose-500 focus:ring-2 focus:ring-rose-500/20' 
                                : 'border-slate-200 dark:border-slate-700 focus:border-blue-600 focus:ring-2 focus:ring-blue-500/20'
                        }`}
                    />
                    <button
                        type="button"
                        onClick={() => setShowAccessKey(prev => !prev)}
                        className="absolute right-2.5 p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-700/60 transition-colors cursor-pointer"
                        aria-label={showAccessKey ? 'Ocultar clave' : 'Mostrar clave'}
                    >
                        {showAccessKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                </div>
                {errorMsg && (
                    <div className="flex items-center gap-2 text-xs font-semibold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 px-3 py-2 rounded-lg">
                        <AlertCircle className="w-4 h-4 shrink-0" />
                        <span>{errorMsg}</span>
                    </div>
                )}
            </div>

            <button 
                type="submit"
                disabled={loading} 
                className="w-full h-12 rounded-xl bg-blue-600 hover:bg-blue-700 active:scale-[0.99] text-white font-bold text-sm shadow-sm transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
                {loading ? (
                    <>
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        <span>Verificando...</span>
                    </>
                ) : (
                    <span>Ingresar al sistema</span>
                )}
            </button>

            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-col gap-2.5 items-center">
                {onOpenInstallModal && !isInstalled && (
                    <button 
                        type="button"
                        onClick={onOpenInstallModal} 
                        className="md:hidden w-full py-2.5 px-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 dark:hover:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800/60 text-emerald-700 dark:text-emerald-300 text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                        <Smartphone className="w-4 h-4 shrink-0" />
                        <span>Instalar App en Celular (Android & iOS)</span>
                    </button>
                )}
                <button 
                    type="button"
                    onClick={() => { setView('admin_login'); setErrorMsg(''); }} 
                    className="inline-flex items-center gap-1.5 py-1.5 px-3 rounded-lg text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                    <Shield className="w-3.5 h-3.5" />
                    <span>Acceso Súper Administrador</span>
                </button>
            </div>
        </form>
    );

    const renderAdminLogin = () => (
        <form onSubmit={handleAdminLogin} className="space-y-5">
            <div className="text-center space-y-1">
                <div className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 mb-1">
                    <Shield className="w-5 h-5" />
                </div>
                <h3 className="text-lg font-extrabold text-slate-900 dark:text-white m-0">
                    Acceso Súper Administrador
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 m-0">
                    Ingresa la contraseña maestra para gestionar congregaciones.
                </p>
            </div>

            <div className="space-y-2">
                <label htmlFor="admin-password-input" className="ds-label">
                    Contraseña maestra
                </label>
                <div className="relative flex items-center">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 pointer-events-none" />
                    <input 
                        id="admin-password-input"
                        type={showAdminPassword ? 'text' : 'password'}
                        autoFocus 
                        value={adminPassword} 
                        onChange={e => { setAdminPassword(e.target.value); if (errorMsg) setErrorMsg(''); }} 
                        placeholder="Contraseña maestra..." 
                        className={`w-full h-11 pl-10 pr-11 rounded-xl border text-sm font-mono transition-all bg-slate-50 dark:bg-slate-800/90 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:bg-white dark:focus:bg-slate-800 ${
                            errorMsg 
                                ? 'border-rose-500 focus:ring-2 focus:ring-rose-500/20' 
                                : 'border-slate-200 dark:border-slate-700 focus:border-blue-600 focus:ring-2 focus:ring-blue-500/20'
                        }`}
                    />
                    <button
                        type="button"
                        onClick={() => setShowAdminPassword(prev => !prev)}
                        className="absolute right-2.5 p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors cursor-pointer"
                        aria-label={showAdminPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                    >
                        {showAdminPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                </div>
                {errorMsg && (
                    <div className="flex items-center gap-2 text-xs font-semibold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 px-3 py-2 rounded-lg">
                        <AlertCircle className="w-4 h-4 shrink-0" />
                        <span>{errorMsg}</span>
                    </div>
                )}
            </div>
            
            <div className="flex gap-2.5 pt-1">
                <button 
                    type="button"
                    onClick={() => { setView('login'); setAdminPassword(''); setErrorMsg(''); }} 
                    className="ds-btn-secondary flex-1 h-11"
                >
                    Volver
                </button>
                <button 
                    type="submit"
                    disabled={loading}
                    className="ds-btn-primary flex-1 h-11"
                >
                    {loading ? 'Verificando...' : 'Entrar'}
                </button>
            </div>
        </form>
    );

    const renderAdminDashboard = () => (
        <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
                <div>
                    <h3 className="text-base font-extrabold text-slate-900 dark:text-white m-0">
                        Panel de Congregaciones
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 m-0">
                        Selecciona una congregación para administrar
                    </p>
                </div>
                <button 
                    type="button"
                    onClick={fetchCreatorList} 
                    className="p-2 rounded-lg text-slate-500 hover:text-blue-600 dark:text-slate-400 dark:hover:text-blue-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer" 
                    title="Actualizar lista"
                >
                    <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                </button>
            </div>

            {adminNotice && (
                <div className="flex items-center gap-2 text-xs font-semibold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 px-3 py-2 rounded-lg">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{adminNotice}</span>
                </div>
            )}
            
            <div className="max-h-64 overflow-y-auto space-y-2 pr-1">
                {creatorCongregations.length === 0 && !loading && (
                    <p className="text-center text-xs text-slate-400 py-6">
                        No hay congregaciones registradas.
                    </p>
                )}
                {creatorCongregations.map(c => (
                    <button 
                        key={c.id} 
                        type="button"
                        onClick={() => handleSelectCongregation(c)} 
                        className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-800/80 hover:bg-blue-50 dark:hover:bg-blue-950/40 border border-slate-200 dark:border-slate-700 hover:border-blue-300 dark:hover:border-blue-700 text-left flex items-center justify-between text-slate-800 dark:text-slate-100 font-semibold text-sm transition-colors cursor-pointer group"
                    >
                        <span className="truncate">{c.name}</span>
                        <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-blue-600 dark:group-hover:text-blue-400 shrink-0 transition-transform group-hover:translate-x-0.5" />
                    </button>
                ))}
            </div>
            
            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
                {isCreating ? (
                    <form onSubmit={handleCreateCongregation} className="space-y-2.5 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                        <label htmlFor="new-cong-input" className="ds-label">
                            Nombre de la nueva congregación
                        </label>
                        <input 
                            id="new-cong-input"
                            type="text" 
                            autoFocus 
                            value={newCongName} 
                            onChange={e => setNewCongName(e.target.value)} 
                            placeholder="Ej. Congregación Central..." 
                            className="ds-input"
                        />
                        <div className="flex gap-2">
                            <button 
                                type="button"
                                onClick={() => { setIsCreating(false); setNewCongName(''); }} 
                                className="ds-btn-secondary flex-1 py-2 text-xs"
                            >
                                Cancelar
                            </button>
                            <button 
                                type="submit"
                                disabled={loading} 
                                className="flex-1 py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
                            >
                                Crear congregación
                            </button>
                        </div>
                    </form>
                ) : (
                    <button 
                        type="button"
                        onClick={() => setIsCreating(true)} 
                        className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                        <Plus className="w-4 h-4" />
                        <span>Nueva Congregación</span>
                    </button>
                )}
                
                <button 
                    type="button"
                    onClick={() => setView('login')} 
                    className="ds-btn-secondary w-full py-2.5 text-xs"
                >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Cerrar Sesión Administrativa</span>
                </button>
            </div>
        </div>
    );

    return (
        <div className="min-h-screen flex items-center justify-center bg-[#d3deec] dark:bg-slate-950 px-4 py-8 transition-colors">
            <div className="w-full max-w-md bg-slate-50 dark:bg-slate-900 rounded-3xl p-7 sm:p-9 shadow-2xl border border-slate-300 dark:border-slate-800">
                <div className="flex justify-center mb-6">
                    <VMCLogo 
                        size={80} 
                        rounded="2xl" 
                        className="shadow-md" 
                    />
                </div>
                {view === 'login' && renderLogin()}
                {view === 'admin_login' && renderAdminLogin()}
                {view === 'admin_dashboard' && renderAdminDashboard()}
            </div>
        </div>
    );
};

// --- MAIN APP CONTENT ---
const AppContent: React.FC = () => {
    const { currentCongregation, setCongregation, loading } = useCongregation();
    const pwaState = usePWAInstall();
    const [isInstallModalOpen, setIsInstallModalOpen] = useState(false);
    const [dismissFloatingBanner, setDismissFloatingBanner] = useState(false);
    
    // Default tabs for Admin (Everything is editable by default for admin)
    const defaultNavItems = [
        ...ALL_TABS
    ];

    const [navItems, setNavItems] = useState<string[]>(defaultNavItems);
    const [tabPermissions, setTabPermissions] = useState<{name: string, access: 'view' | 'edit'}[]>([]); 

    // State to track if current session is super admin
    // Initialize from session storage to persist across reloads
    const [isSuperAdmin, setIsSuperAdmin] = useState(() => {
        return sessionStorage.getItem('vmt_is_super_admin') === 'true';
    });
    
    // --- History API managed activeTab ---
    const [activeTab, setActiveTabState] = useState<string>("Inicio");
    
    const setActiveTab = useCallback((newTab: string) => {
        if (newTab === 'Archivos' && !isSuperAdmin) return;
        if (newTab === activeTab) return;
        setActiveTabState(newTab);
        const url = new URL(window.location.href);
        url.hash = newTab.replace(/\s+/g, '-').toLowerCase();
        window.history.pushState({ tab: newTab }, '', url.toString());
    }, [activeTab, isSuperAdmin]);

    useEffect(() => {
        const handlePopState = (event: PopStateEvent) => {
            if (event.state && event.state.tab) {
                if (event.state.tab === 'Archivos' && !isSuperAdmin) {
                    setActiveTabState("Inicio");
                } else {
                    setActiveTabState(event.state.tab);
                }
            } else {
                const hash = window.location.hash.replace('#', '').replace(/-/g, ' ').toLowerCase();
                // We'll let a separate effect sync the hash if needed, or simply fallback
                if (hash) {
                    const matchedTab = navItems.find(t => t.toLowerCase() === hash);
                    if (matchedTab && (matchedTab !== 'Archivos' || isSuperAdmin)) {
                        setActiveTabState(matchedTab);
                    }
                } else {
                    setActiveTabState("Inicio");
                }
            }
        };
        window.addEventListener('popstate', handlePopState);
        return () => window.removeEventListener('popstate', handlePopState);
    }, [navItems, isSuperAdmin]);
    // -------------------------------------

    const [theme, setTheme] = useState<'light' | 'dark'>(() => {
        if (typeof window !== 'undefined') {
            const saved = localStorage.getItem('vmt_theme');
            if (saved === 'light' || saved === 'dark') return saved;
            return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
        }
        return 'light';
    });

    useEffect(() => {
        if (typeof window !== 'undefined') {
            localStorage.setItem('vmt_theme', theme);
            const isDark = theme === 'dark';
            document.documentElement.classList.toggle('dark', isDark);
            document.documentElement.classList.toggle('theme-dark', isDark);
            document.body.classList.toggle('dark', isDark);
            document.body.classList.toggle('theme-dark', isDark);
        }
    }, [theme]);
    const [viewMode, setViewMode] = useState<'desktop' | 'mobile'>(() => {
        if (typeof window !== 'undefined') {
            const manual = sessionStorage.getItem('vmt_manual_view');
            if (manual === 'desktop' || manual === 'mobile') return manual;
            const isMobileDevice = /Mobi|Android|iPhone|iPad/i.test(window.navigator.userAgent) || window.innerWidth < 1024;
            return isMobileDevice ? 'mobile' : 'desktop';
        }
        return 'desktop';
    });

    useEffect(() => {
        const handleResize = () => {
            const manual = sessionStorage.getItem('vmt_manual_view');
            if (!manual && typeof window !== 'undefined') {
                const isMobileDevice = /Mobi|Android|iPhone|iPad/i.test(window.navigator.userAgent) || window.innerWidth < 1024;
                setViewMode(isMobileDevice ? 'mobile' : 'desktop');
            }
        };

        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }, []);
    const [specialView, setSpecialView] = useState<{view: string; participant?: string; congregationId?: number} | null>(null);
    const [isLoadingAccess, setIsLoadingAccess] = useState(true); // Start loading true to check persistent token
    const [accessLabel, setAccessLabel] = useState<string | null>(null);
    const [restrictedGroupId, setRestrictedGroupId] = useState<number | null>(null);

    useEffect(() => {
        sessionStorage.setItem('vmt_is_super_admin', String(isSuperAdmin));
        
        // If becoming super admin, force full access including exclusive Archivos tab
        if (isSuperAdmin) {
            const superAdminTabs = [
                ...ALL_TABS.filter(t => t !== 'Configuración'),
                'Archivos',
                'Configuración',
            ];
            setNavItems(superAdminTabs);
            // Crucial: Clear the "View: ..." banner
            setAccessLabel(null);
            setRestrictedGroupId(null);
            setTabPermissions(superAdminTabs.map(t => ({ name: t, access: 'edit' })));

            const initialHash = window.location.hash.replace('#', '').replace(/-/g, ' ').toLowerCase();
            if (initialHash) {
                const matchedTab = superAdminTabs.find(t => t.toLowerCase() === initialHash);
                if (matchedTab) {
                    setActiveTabState(matchedTab);
                    window.history.replaceState({ tab: matchedTab }, '', window.location.href);
                } else {
                    setActiveTabState("Inicio");
                    window.history.replaceState({ tab: 'Inicio' }, '', window.location.href);
                }
            } else {
                setActiveTabState("Inicio");
                window.history.replaceState({ tab: 'Inicio' }, '', window.location.href);
            }
        }
    }, [isSuperAdmin]);

    // Apply Access Configuration Logic (Reused for URL token and Manual Token Entry)
    const applyAccessConfig = useCallback(async (data: any, saveToken?: boolean) => {
        if (!data) return;
        
        if (saveToken && data.access_token) {
            localStorage.setItem('vmt_auto_token', data.access_token);
        }

        setAccessLabel(data.label);
        if (data.restricted_group_id) {
            setRestrictedGroupId(data.restricted_group_id);
        }
        
        // When applying a token config, it's never a Super Admin session
        setIsSuperAdmin(false);

        // Ensure Congregation Context is set
        if (data.congregation_id) {
            const { data: congData } = await supabase
                .from('congregations')
                .select('*')
                .eq('id', data.congregation_id)
                .single();
            
            if (congData) {
                setCongregation(congData);
            }
        }

        // Parse permissions
        let rawTabs = data.visible_tabs;
        let permissions: any[] = [];
        let names: string[] = [];
        let hasEditAccess = false; // Track if user has ANY edit permission

        if (Array.isArray(rawTabs)) {
            rawTabs.forEach((t: any) => {
                let nameToAdd = '';
                let accessToAdd = 'view';
                
                if (typeof t === 'string') {
                    nameToAdd = t;
                } else if (t && typeof t === 'object' && t.name) {
                    nameToAdd = t.name;
                    accessToAdd = t.access || 'view';
                }
                
                if (nameToAdd) {
                    if (!names.includes(nameToAdd)) {
                        names.push(nameToAdd);
                        permissions.push({ name: nameToAdd, access: accessToAdd });
                        if (accessToAdd === 'edit') hasEditAccess = true;
                    } else {
                        // Upgrade access if already exists
                        if (accessToAdd === 'edit') {
                            const existingPerm = permissions.find(p => p.name === nameToAdd);
                            if (existingPerm && existingPerm.access !== 'edit') {
                                existingPerm.access = 'edit';
                            }
                            hasEditAccess = true;
                        }
                    }
                }
            });
        }

        // Subtabs synchronization: If user has 'Grupo de Congregación', make sure all sub-tabs are available
        if (names.includes('Grupo de Congregación')) {
            const grupoPerm = permissions.find(p => p.name === 'Grupo de Congregación')?.access || 'view';
            const subTabs = ["↳ Mi Grupo", "↳ Resumen General", "↳ Lista de Publicadores", "Rol de Grupos"];
            
            subTabs.forEach(sub => {
                if (!names.includes(sub)) {
                    names.push(sub);
                    permissions.push({ name: sub, access: grupoPerm });
                }
            });
        }

        // Strip Archivos if somehow present on non-superadmin config
        const filteredNames = names.filter(n => n !== 'Archivos');
        const filteredPerms = permissions.filter(p => p.name !== 'Archivos');

        setNavItems(filteredNames);
        setTabPermissions(filteredPerms);

        const initialHash = window.location.hash.replace('#', '').replace(/-/g, ' ').toLowerCase();
        if (initialHash) {
            const matchedTab = names.find(t => t.toLowerCase() === initialHash);
            if (matchedTab) {
                setActiveTabState(matchedTab);
                window.history.replaceState({ tab: matchedTab }, '', window.location.href);
            } else if (!names.includes("Inicio")) {
                setActiveTabState(names[0] || "");
            }
        } else if (!names.includes("Inicio")) {
            setActiveTabState(names[0] || "");
        } else {
            // Push state for default 'Inicio' on first load if there is no hash
            window.history.replaceState({ tab: 'Inicio' }, '', window.location.href);
        }
        
        // Reset view to top if simulating
        window.scrollTo(0,0);
    }, [setCongregation]);

    // Handle exiting simulation/logout
    const handleExit = () => {
        localStorage.removeItem('vmt_auto_token'); // Clear persistent token
        sessionStorage.removeItem('vmt_is_super_admin'); // Clear session
        window.location.href = window.location.origin + window.location.pathname; // Hard reload
    };

    useEffect(() => {
        const checkAccess = async () => {
            setIsLoadingAccess(true);
            
            // Priority: If session says we are Super Admin, trust it and skip token logic
            if (isSuperAdmin) {
                setIsLoadingAccess(false);
                return;
            }

            const urlParams = new URLSearchParams(window.location.search);
            const view = urlParams.get('view');
            const participant = urlParams.get('participant');
            const token = urlParams.get('token');
            const urlCongregationId = urlParams.get('congregation_id');
            const savedAutoToken = localStorage.getItem('vmt_auto_token');

            if (view === 'assignments' && participant) {
                setSpecialView({ view, participant: decodeURIComponent(participant) });
                setIsLoadingAccess(false);
                return;
            }

            if (view === 'publisher_report' && urlCongregationId) {
                const { data: congData } = await supabase
                    .from('congregations')
                    .select('*')
                    .eq('id', parseInt(urlCongregationId))
                    .single();
                if (congData) {
                    setCongregation(congData);
                    setSpecialView({ view, congregationId: parseInt(urlCongregationId) });
                    setIsLoadingAccess(false);
                    return;
                }
            }

            // Theme and View Mode logic
            const savedTheme = typeof window !== 'undefined' ? localStorage.getItem('vmt_theme') : null;
            if (savedTheme === 'light' || savedTheme === 'dark') {
                setTheme(savedTheme);
            } else {
                const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
                setTheme(prefersDark ? 'dark' : 'light');
            }
            
            // View Mode logic: respect manual session preference or current screen width
            const manualView = typeof window !== 'undefined' ? sessionStorage.getItem('vmt_manual_view') : null;
            if (manualView === 'desktop' || manualView === 'mobile') {
                setViewMode(manualView);
            } else {
                const isMobileDevice = /Mobi|Android|iPhone|iPad/i.test(window.navigator.userAgent) || window.innerWidth < 1024;
                setViewMode(isMobileDevice ? 'mobile' : 'desktop');
            }

            // --- 1. DIRECT LINK HANDLING (Token URL) ---
            if (token) {
                try {
                    const { data, error } = await supabase
                        .from('access_configs')
                        .select('access_token, visible_tabs, label, restricted_group_id, congregation_id')
                        .eq('access_token', token)
                        .single();

                    if (data && !error) {
                        await applyAccessConfig(data, true); // Auto-save token from URL
                    }
                } catch (e) {
                    console.error("Error fetching access config", e);
                }
            } 
            // --- 2. AUTO LOGIN (Persistent Token) ---
            else if (savedAutoToken) {
                try {
                    const { data, error } = await supabase
                        .from('access_configs')
                        .select('access_token, visible_tabs, label, restricted_group_id, congregation_id')
                        .eq('access_token', savedAutoToken)
                        .single();

                    if (data && !error) {
                        await applyAccessConfig(data, false);
                    } else {
                        // Token invalid/expired
                        localStorage.removeItem('vmt_auto_token');
                    }
                } catch (e) {
                    console.error("Error with auto-token", e);
                }
            }
            // --- 3. CONGREGATION LINK (No token, public access to ID) ---
            else if (urlCongregationId) {
                const { data: congData } = await supabase
                    .from('congregations')
                    .select('*')
                    .eq('id', parseInt(urlCongregationId))
                    .single();
                
                if (congData) {
                    setCongregation(congData);
                    // Default admin perms if no token provided in URL
                    const adminPerms = defaultNavItems.map(t => ({ name: t, access: 'edit' as const }));
                    setTabPermissions(adminPerms);
                    // Direct link access is NOT super admin unless they log in
                    setIsSuperAdmin(false);

                    const initialHash = window.location.hash.replace('#', '').replace(/-/g, ' ').toLowerCase();
                    if (initialHash) {
                        const matchedTab = defaultNavItems.find(t => t.toLowerCase() === initialHash);
                        if (matchedTab) {
                            setActiveTabState(matchedTab);
                            window.history.replaceState({ tab: matchedTab }, '', window.location.href);
                        } else {
                            setActiveTabState("Inicio");
                            window.history.replaceState({ tab: 'Inicio' }, '', window.location.href);
                        }
                    } else {
                        setActiveTabState("Inicio");
                        window.history.replaceState({ tab: 'Inicio' }, '', window.location.href);
                    }
                }
            }
            // --- 4. DEFAULT ADMIN ---
            else {
                // No token found, user will see selector.
                // We set default perms in case they pick a congregation manually from list
                const adminPerms = defaultNavItems.map(t => ({ name: t, access: 'edit' as const }));
                setTabPermissions(adminPerms);
            }
            
            setIsLoadingAccess(false);
        };

        checkAccess();
    }, [applyAccessConfig]); // Safe dependency array now that applyAccessConfig is stable via Context fix. Removed isSuperAdmin to prevent redundant checks on logout.

    const toggleTheme = () => setTheme(prevTheme => (prevTheme === 'light' ? 'dark' : 'light'));
    const toggleViewMode = () => {
        setViewMode(prevMode => {
            const next = prevMode === 'desktop' ? 'mobile' : 'desktop';
            if (typeof window !== 'undefined') {
                sessionStorage.setItem('vmt_manual_view', next);
                localStorage.removeItem('vmt_view_mode'); // Clear legacy persistent item
            }
            return next;
        });
    };

    const isReadOnly = useMemo(() => {
        if (isSuperAdmin) return false; // Super admin always edits
        if (!accessLabel) return false;
        const perm = tabPermissions.find(p => p.name === activeTab);
        return perm ? perm.access === 'view' : true;
    }, [accessLabel, activeTab, tabPermissions, isSuperAdmin]);

    const appClassName = `theme-${theme} view-${viewMode}`;

    if (loading || isLoadingAccess) {
        return (
            <div className="min-h-screen flex flex-col items-center justify-center gap-3 bg-[#d3deec] dark:bg-slate-950 text-slate-700 dark:text-slate-300">
                <RefreshCw className="w-6 h-6 animate-spin text-blue-600" />
                <span className="text-sm font-medium">{loading ? 'Cargando sistema...' : 'Verificando credenciales...'}</span>
            </div>
        );
    }

    // If no congregation is selected and we are NOT in a specific token view (admin mode without token), show selector
    if (!currentCongregation && !specialView) {
        return (
            <>
                <CongregationSelector 
                    onTokenSuccess={applyAccessConfig} 
                    onSetSuperAdmin={setIsSuperAdmin} 
                    onOpenInstallModal={() => setIsInstallModalOpen(true)} 
                    isInstalled={pwaState.isInstalled}
                />
                <InstallAppModal 
                    isOpen={isInstallModalOpen} 
                    onClose={() => setIsInstallModalOpen(false)} 
                    pwaState={pwaState} 
                />
            </>
        );
    }

    if (specialView?.view === 'assignments') {
        return <div className={`app-container ${appClassName}`}><AcceptAssignments participant={specialView.participant!} /></div>;
    }

    if (specialView?.view === 'publisher_report') {
        return <div className={`app-container ${appClassName}`}><SharedPublisherReport congregationId={specialView.congregationId!} /></div>;
    }

    return (
        <div className={`app-container ${appClassName}`}>
            <Header
                navItems={navItems}
                activeTab={activeTab}
                setActiveTab={setActiveTab}
                theme={theme}
                toggleTheme={toggleTheme}
                viewMode={viewMode}
                toggleViewMode={toggleViewMode}
                congregationName={currentCongregation?.name}
                accessLabel={isSuperAdmin ? "Super Admin" : accessLabel}
                onOpenInstallModal={() => setIsInstallModalOpen(true)}
                isInstalled={pwaState.isInstalled}
            />
            {/* The banner "Vista: ..." has been removed as requested */}
            
            {/* Super Admin specific bar */}
            {isSuperAdmin && (
                <div className="bg-slate-900 dark:bg-slate-950 text-slate-200 border-b border-slate-800 text-xs px-3 sm:px-4 py-1.5 flex flex-wrap justify-between sm:justify-end items-center gap-2 sm:gap-3">
                    <span className="inline-flex items-center gap-1.5 font-medium text-slate-300">
                        <Shield className="w-3.5 h-3.5 text-amber-400" />
                        <span>Administrador Global</span>
                    </span>
                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={() => setActiveTab('Archivos')}
                            className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer inline-flex items-center gap-1.5 border ${
                                activeTab === 'Archivos'
                                    ? 'bg-blue-600 border-blue-500 text-white'
                                    : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-200'
                            }`}
                        >
                            <FolderLock className="w-3.5 h-3.5 text-amber-400" />
                            <span>Archivos</span>
                        </button>
                        <button 
                            onClick={handleExit} 
                            className="bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/30 px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer inline-flex items-center gap-1.5"
                        >
                            <LogOut className="w-3 h-3" />
                            <span>Cerrar Sesión</span>
                        </button>
                    </div>
                </div>
            )}
            <main>
                <div style={{ display: activeTab === 'Inicio' ? 'block' : 'none' }}>
                    <Inicio 
                        accessLabel={isSuperAdmin ? null : accessLabel} 
                        onNavigate={setActiveTab} 
                        onOpenInstallModal={() => setIsInstallModalOpen(true)} 
                        isInstalled={pwaState.isInstalled}
                    />
                </div>
                
                {navItems.includes('Recordatorios') && (
                    <div style={{ display: activeTab === 'Recordatorios' ? 'block' : 'none' }}>
                        <Recordatorios isReadOnly={isReadOnly} />
                    </div>
                )}

                {navItems.includes('Programa') && (
                    <div style={{ display: activeTab === 'Programa' ? 'block' : 'none' }}>
                        <Programa isReadOnly={isReadOnly} isActive={activeTab === 'Programa'} />
                    </div>
                )}
                
                {navItems.includes('Gestionar Participantes') && (
                    <div style={{ display: activeTab === 'Gestionar Participantes' ? 'block' : 'none' }}>
                        <GestionarParticipantes isReadOnly={isReadOnly} /> 
                    </div>
                )}
                
                {(navItems.includes('Grupo de Congregación') || navItems.includes('↳ Mi Grupo') || navItems.includes('↳ Resumen General') || navItems.includes('↳ Lista de Publicadores')) && (
                    <div style={{ display: ['Grupo de Congregación', '↳ Mi Grupo', '↳ Resumen General', '↳ Lista de Publicadores'].includes(activeTab) ? 'block' : 'none' }}>
                        <GrupoCongregacion 
                            isReadOnly={isReadOnly} 
                            restrictedGroupId={isSuperAdmin ? null : restrictedGroupId} 
                            navItems={navItems}
                            activeTab={activeTab}
                        />
                    </div>
                )}
                
                {navItems.includes('Rol de Grupos') && (
                    <div style={{ display: activeTab === 'Rol de Grupos' ? 'block' : 'none' }}>
                        <RolGrupos isReadOnly={isReadOnly} />
                    </div>
                )}
                
                {navItems.includes('Filtros Avanzados') && (
                    <div style={{ display: activeTab === 'Filtros Avanzados' ? 'block' : 'none' }}>
                        <FiltrosAvanzados />
                    </div>
                )}
                
                {navItems.includes('Respuestas de Asignaciones') && (
                    <div style={{ display: activeTab === 'Respuestas de Asignaciones' ? 'block' : 'none' }}>
                        <HistorialEventos />
                    </div>
                )}
                
                {navItems.includes('Informes') && (
                    <div style={{ display: activeTab === 'Informes' ? 'block' : 'none' }}>
                        <Informes restrictedGroupId={null} />
                    </div>
                )}
                
                {navItems.includes('Asistencia') && (
                    <div style={{ display: activeTab === 'Asistencia' ? 'block' : 'none' }}>
                        <Asistencia isReadOnly={isReadOnly} />
                    </div>
                )}
                
                {navItems.includes('Planificador') && (
                    <div style={{ display: activeTab === 'Planificador' ? 'block' : 'none' }}>
                        <Planificador isReadOnly={isReadOnly} isActive={activeTab === 'Planificador'} />
                    </div>
                )}
                
                {navItems.includes('Asignar Anc. y Min.') && (
                    <div style={{ display: activeTab === 'Asignar Anc. y Min.' ? 'block' : 'none' }}>
                        <AsignarAncMin isReadOnly={isReadOnly} />
                    </div>
                )}
                
                {navItems.includes('Copias de Seguridad') && (
                    <div style={{ display: activeTab === 'Copias de Seguridad' ? 'block' : 'none' }}>
                        <CopiasSeguridad isReadOnly={isReadOnly} />
                    </div>
                )}
                
                {isSuperAdmin && navItems.includes('Archivos') && (
                    <div style={{ display: activeTab === 'Archivos' ? 'block' : 'none' }}>
                        <Archivos isSuperAdmin={isSuperAdmin} />
                    </div>
                )}

                {navItems.includes('Configuración') && (
                    <div style={{ display: activeTab === 'Configuración' ? 'block' : 'none' }}>
                        <ConfiguracionAcceso 
                            onSimulate={applyAccessConfig} 
                            isSuperAdmin={isSuperAdmin} 
                            isReadOnly={isReadOnly} 
                        />
                    </div>
                )}
            </main>

            <InstallAppModal 
                isOpen={isInstallModalOpen} 
                onClose={() => setIsInstallModalOpen(false)} 
                pwaState={pwaState} 
            />

            {/* Mobile / PWA floating install trigger pill - ONLY on mobile view/device, NEVER on PC / desktop mode */}
            {viewMode === 'mobile' && typeof window !== 'undefined' && (/Mobi|Android|iPhone|iPad/i.test(window.navigator.userAgent) || window.innerWidth < 768) && !pwaState.isStandalone && !pwaState.isInstalled && !dismissFloatingBanner && (
                <aside aria-label="Aviso de instalación móvil" className="fixed bottom-3 left-3 right-3 sm:left-auto sm:right-4 sm:max-w-xs z-40 md:hidden lg:hidden">
                    <div className="bg-slate-900/95 dark:bg-slate-800/95 text-white p-2.5 sm:p-3 rounded-2xl shadow-xl border border-slate-700/80 backdrop-blur-md flex items-center justify-between gap-2.5">
                        <div className="flex items-center gap-2.5 overflow-hidden">
                            <div className="w-8 h-8 rounded-xl bg-blue-600 flex items-center justify-center shrink-0 shadow-sm">
                                <Smartphone className="w-4 h-4 text-white" />
                            </div>
                            <div className="text-xs truncate">
                                <span className="font-bold block text-white leading-tight">Instalar en tu Celular</span>
                                <span className="text-[10px] text-slate-300">Android & iPhone</span>
                            </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                            <button
                                onClick={() => setIsInstallModalOpen(true)}
                                className="py-1 px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white font-bold text-xs shadow-sm transition-all cursor-pointer"
                            >
                                Instalar
                            </button>
                            <button
                                onClick={() => setDismissFloatingBanner(true)}
                                className="p-1 text-slate-400 hover:text-white rounded-lg transition-colors cursor-pointer"
                                title="Cerrar aviso"
                            >
                                <X className="w-3.5 h-3.5" />
                            </button>
                        </div>
                    </div>
                </aside>
            )}
        </div>
    );
};

const App: React.FC = () => {
    return (
        <CongregationProvider>
            <AppContent />
        </CongregationProvider>
    );
};

export default App;
