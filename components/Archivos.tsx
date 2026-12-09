import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useCongregation } from '../lib/CongregationContext';
import {
    ArchivoDocumento,
    getArchivosFromTurso,
    getArchivoContentFromTurso,
    saveArchivoToTurso,
    updateArchivoMetaInTurso,
    deleteArchivoFromTurso,
} from '../lib/turso';
import {
    FolderLock,
    Upload,
    FileText,
    FileSpreadsheet,
    Image as ImageIcon,
    File as FileIcon,
    Search,
    Download,
    Eye,
    Pencil,
    Trash2,
    Plus,
    X,
    Check,
    RefreshCw,
    AlertTriangle,
    Shield,
    LayoutGrid,
    Table as TableIcon,
    Calendar,
    HardDrive,
    FolderOpen,
    Loader2,
} from 'lucide-react';

interface ArchivosProps {
    isSuperAdmin: boolean;
}

const ARCHIVO_CATEGORIAS = [
    'Cartas de Sucursal',
    'Actas y Reuniones',
    'Cuentas y Contabilidad',
    'Formularios Oficiales',
    'Territorios y Mapas',
    'Mantenimiento / Local',
    'Respaldos',
    'Otro',
];

const MAX_FILE_SIZE_BYTES = 12 * 1024 * 1024; // 12 MB

const formatBytes = (bytes: number): string => {
    if (!bytes || bytes <= 0) return '0 KB';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

const formatFecha = (iso: string): string => {
    if (!iso) return '—';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '—';
    return d.toLocaleDateString('es-ES', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
    });
};

const getFileKind = (mime: string, fileName: string): 'pdf' | 'image' | 'sheet' | 'text' | 'other' => {
    const m = (mime || '').toLowerCase();
    const ext = (fileName.split('.').pop() || '').toLowerCase();
    if (m.includes('pdf') || ext === 'pdf') return 'pdf';
    if (m.startsWith('image/') || ['png', 'jpg', 'jpeg', 'webp', 'gif', 'svg'].includes(ext)) return 'image';
    if (
        m.includes('spreadsheet') ||
        m.includes('excel') ||
        m.includes('csv') ||
        ['xls', 'xlsx', 'csv', 'ods'].includes(ext)
    ) {
        return 'sheet';
    }
    if (m.startsWith('text/') || m.includes('json') || ['txt', 'json', 'md', 'log'].includes(ext)) return 'text';
    return 'other';
};

const dataUrlToBlob = (dataUrl: string, fallbackMime = 'application/octet-stream'): Blob => {
    const parts = dataUrl.split(',');
    if (parts.length < 2) {
        return new Blob([dataUrl], { type: fallbackMime });
    }
    const header = parts[0];
    const base64 = parts[1];
    const mimeMatch = header.match(/data:(.*?);base64/);
    const mime = mimeMatch ? mimeMatch[1] : fallbackMime;
    const binary = atob(base64);
    const len = binary.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
        bytes[i] = binary.charCodeAt(i);
    }
    return new Blob([bytes], { type: mime });
};

const Archivos: React.FC<ArchivosProps> = ({ isSuperAdmin }) => {
    const { currentCongregation } = useCongregation();
    const congregationId = currentCongregation?.id || 0;

    const [docs, setDocs] = useState<ArchivoDocumento[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState('');
    const [categoryFilter, setCategoryFilter] = useState('all');
    const [typeFilter, setTypeFilter] = useState('all');
    const [viewLayout, setViewLayout] = useState<'cards' | 'table'>('cards');

    // Upload modal state
    const [showUploadModal, setShowUploadModal] = useState(false);
    const [selectedFile, setSelectedFile] = useState<File | null>(null);
    const [uploadTitle, setUploadTitle] = useState('');
    const [uploadCategory, setUploadCategory] = useState(ARCHIVO_CATEGORIAS[0]);
    const [uploadDesc, setUploadDesc] = useState('');
    const [isDragging, setIsDragging] = useState(false);
    const [isUploading, setIsUploading] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);

    // Edit metadata modal state
    const [editingDoc, setEditingDoc] = useState<ArchivoDocumento | null>(null);
    const [editTitle, setEditTitle] = useState('');
    const [editCategory, setEditCategory] = useState(ARCHIVO_CATEGORIAS[0]);
    const [editDesc, setEditDesc] = useState('');
    const [isSavingMeta, setIsSavingMeta] = useState(false);

    // Preview modal state
    const [previewDoc, setPreviewDoc] = useState<{
        meta: ArchivoDocumento;
        blobUrl?: string;
        textContent?: string;
        dataUrl: string;
    } | null>(null);
    const [loadingDocId, setLoadingDocId] = useState<string | null>(null);

    // Confirm delete state
    const [deleteTarget, setDeleteTarget] = useState<ArchivoDocumento | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);

    // Toast feedback
    const [toast, setToast] = useState<{ text: string; type: 'success' | 'error' | 'info' } | null>(null);
    const showToast = (text: string, type: 'success' | 'error' | 'info' = 'info') => {
        setToast({ text, type });
        setTimeout(() => setToast(null), 4000);
    };

    const loadDocs = async () => {
        if (!isSuperAdmin || !congregationId) {
            setDocs([]);
            setLoading(false);
            return;
        }
        setLoading(true);
        try {
            const list = await getArchivosFromTurso(congregationId);
            setDocs(list);
        } catch (err) {
            console.error('Error cargando archivos:', err);
            showToast('No se pudieron cargar los documentos.', 'error');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadDocs();
    }, [congregationId, isSuperAdmin]);

    // Cleanup preview Blob URL on close/unmount
    useEffect(() => {
        return () => {
            if (previewDoc?.blobUrl) {
                URL.revokeObjectURL(previewDoc.blobUrl);
            }
        };
    }, [previewDoc]);

    const filteredDocs = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return docs.filter((doc) => {
            if (categoryFilter !== 'all' && doc.categoria !== categoryFilter) return false;
            if (typeFilter !== 'all' && getFileKind(doc.mime_type, doc.file_name) !== typeFilter) return false;
            if (q) {
                const haystack = `${doc.titulo} ${doc.file_name} ${doc.categoria} ${doc.descripcion}`.toLowerCase();
                if (!haystack.includes(q)) return false;
            }
            return true;
        });
    }, [docs, searchQuery, categoryFilter, typeFilter]);

    const stats = useMemo(() => {
        const totalSize = docs.reduce((acc, d) => acc + (d.file_size || 0), 0);
        const categoriesCount = new Set(docs.map((d) => d.categoria)).size;
        const latestDate = docs.length > 0 ? formatFecha(docs[0].created_at) : '—';
        return {
            count: docs.length,
            totalSize: formatBytes(totalSize),
            categoriesCount,
            latestDate,
        };
    }, [docs]);

    const handleFileChosen = (file: File | null) => {
        if (!file) return;
        if (file.size > MAX_FILE_SIZE_BYTES) {
            showToast(`El archivo supera el límite de ${formatBytes(MAX_FILE_SIZE_BYTES)}.`, 'error');
            return;
        }
        setSelectedFile(file);
        const baseName = file.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim();
        setUploadTitle((prev) => (prev.trim() ? prev : baseName || file.name));
    };

    const handleUploadSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!isSuperAdmin || !congregationId) return;
        if (!selectedFile) {
            showToast('Selecciona un archivo para subir.', 'error');
            return;
        }
        if (!uploadTitle.trim()) {
            showToast('Escribe un título para el documento.', 'error');
            return;
        }

        setIsUploading(true);
        try {
            const dataUrl = await new Promise<string>((resolve, reject) => {
                const reader = new FileReader();
                reader.onload = () => resolve(String(reader.result || ''));
                reader.onerror = () => reject(new Error('No se pudo leer el archivo.'));
                reader.readAsDataURL(selectedFile);
            });

            const id = `doc_${congregationId}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
            const now = new Date().toISOString();

            const ok = await saveArchivoToTurso({
                id,
                congregationId,
                titulo: uploadTitle.trim(),
                categoria: uploadCategory,
                descripcion: uploadDesc.trim(),
                fileName: selectedFile.name,
                mimeType: selectedFile.type || 'application/octet-stream',
                fileSize: selectedFile.size,
                fileData: dataUrl,
                createdAt: now,
                updatedAt: now,
            });

            if (!ok) {
                showToast('Error al guardar el documento en la base de datos.', 'error');
                return;
            }

            setShowUploadModal(false);
            setSelectedFile(null);
            setUploadTitle('');
            setUploadDesc('');
            await loadDocs();
            showToast('Documento guardado correctamente.', 'success');
        } catch (err) {
            console.error('Upload error:', err);
            showToast('Ocurrió un error al procesar el archivo.', 'error');
        } finally {
            setIsUploading(false);
        }
    };

    const handleDownloadDoc = async (doc: ArchivoDocumento) => {
        setLoadingDocId(doc.id);
        try {
            const content = await getArchivoContentFromTurso(doc.id);
            if (!content || !content.file_data) {
                showToast('No se encontró el contenido del archivo.', 'error');
                return;
            }
            const blob = dataUrlToBlob(content.file_data, content.mime_type);
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = content.file_name || doc.file_name;
            a.click();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
        } catch (err) {
            console.error('Download error:', err);
            showToast('Error al descargar el documento.', 'error');
        } finally {
            setLoadingDocId(null);
        }
    };

    const handlePreviewDoc = async (doc: ArchivoDocumento) => {
        setLoadingDocId(doc.id);
        try {
            const content = await getArchivoContentFromTurso(doc.id);
            if (!content || !content.file_data) {
                showToast('No se pudo cargar la vista previa del documento.', 'error');
                return;
            }
            const kind = getFileKind(doc.mime_type, doc.file_name);
            if (kind === 'text') {
                const blob = dataUrlToBlob(content.file_data, doc.mime_type);
                const textContent = await blob.text();
                setPreviewDoc({ meta: doc, textContent, dataUrl: content.file_data });
            } else if (kind === 'pdf' || kind === 'image') {
                const blob = dataUrlToBlob(content.file_data, doc.mime_type);
                const blobUrl = URL.createObjectURL(blob);
                setPreviewDoc({ meta: doc, blobUrl, dataUrl: content.file_data });
            } else {
                setPreviewDoc({ meta: doc, dataUrl: content.file_data });
            }
        } catch (err) {
            console.error('Preview error:', err);
            showToast('No se pudo abrir la vista previa.', 'error');
        } finally {
            setLoadingDocId(null);
        }
    };

    const handleSaveEditMeta = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!editingDoc || !editTitle.trim()) return;
        setIsSavingMeta(true);
        try {
            const ok = await updateArchivoMetaInTurso(
                editingDoc.id,
                editTitle.trim(),
                editCategory,
                editDesc.trim()
            );
            if (ok) {
                setDocs((prev) =>
                    prev.map((d) =>
                        d.id === editingDoc.id
                            ? {
                                  ...d,
                                  titulo: editTitle.trim(),
                                  categoria: editCategory,
                                  descripcion: editDesc.trim(),
                                  updated_at: new Date().toISOString(),
                              }
                            : d
                    )
                );
                setEditingDoc(null);
                showToast('Información actualizada.', 'success');
            } else {
                showToast('No se pudo actualizar el documento.', 'error');
            }
        } finally {
            setIsSavingMeta(false);
        }
    };

    const handleConfirmDelete = async () => {
        if (!deleteTarget) return;
        setIsDeleting(true);
        try {
            const ok = await deleteArchivoFromTurso(deleteTarget.id);
            if (ok) {
                setDocs((prev) => prev.filter((d) => d.id !== deleteTarget.id));
                setDeleteTarget(null);
                showToast('Documento eliminado.', 'info');
            } else {
                showToast('No se pudo eliminar el documento.', 'error');
            }
        } finally {
            setIsDeleting(false);
        }
    };

    const renderFileIconBadge = (doc: ArchivoDocumento) => {
        const kind = getFileKind(doc.mime_type, doc.file_name);
        if (kind === 'pdf') {
            return (
                <div className="w-10 h-10 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/70 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                    <FileText className="w-5 h-5" />
                </div>
            );
        }
        if (kind === 'image') {
            return (
                <div className="w-10 h-10 rounded-xl bg-teal-50 dark:bg-teal-950/50 border border-teal-200 dark:border-teal-800/70 text-teal-600 dark:text-teal-400 flex items-center justify-center shrink-0">
                    <ImageIcon className="w-5 h-5" />
                </div>
            );
        }
        if (kind === 'sheet') {
            return (
                <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/70 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                    <FileSpreadsheet className="w-5 h-5" />
                </div>
            );
        }
        return (
            <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-800/70 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                <FileIcon className="w-5 h-5" />
            </div>
        );
    };

    // Defense-in-depth guard: strictly Super Admin only
    if (!isSuperAdmin) {
        return (
            <div className="max-w-lg mx-auto my-12 px-4">
                <div className="ds-card p-6 text-center space-y-3">
                    <div className="w-12 h-12 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto">
                        <Shield className="w-6 h-6" />
                    </div>
                    <h2 className="text-lg font-extrabold text-slate-900 dark:text-white m-0">
                        Acceso Restringido
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 m-0">
                        Esta sección de archivos y documentos importantes solo está disponible para el Súper Administrador.
                    </p>
                </div>
            </div>
        );
    }

    return (
        <div className="w-full max-w-6xl mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-4">
            {/* HEADER CARD */}
            <div className="ds-card p-4 sm:p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 text-[10px] font-black uppercase tracking-wider">
                                <Shield className="w-3 h-3" />
                                Sólo Súper Admin
                            </span>
                            <span className="text-xs text-slate-500 dark:text-slate-400 font-medium truncate">
                                {currentCongregation?.name || 'Congregación'}
                            </span>
                        </div>
                        <h1 className="text-lg sm:text-2xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2 m-0">
                            <FolderLock className="w-5 h-5 sm:w-6 sm:h-6 text-blue-600 dark:text-blue-400 shrink-0" />
                            <span>Archivos y Documentos Importantes</span>
                        </h1>
                        <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 m-0">
                            Guarda cartas, actas, formularios oficiales, constancias y archivos clave de forma privada en la nube.
                        </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                        <button
                            type="button"
                            onClick={loadDocs}
                            disabled={loading}
                            className="ds-btn-secondary w-9 h-9 p-0 cursor-pointer"
                            title="Actualizar lista"
                        >
                            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                setSelectedFile(null);
                                setUploadTitle('');
                                setUploadDesc('');
                                setUploadCategory(ARCHIVO_CATEGORIAS[0]);
                                setShowUploadModal(true);
                            }}
                            className="ds-btn-primary h-9 px-3.5 text-xs sm:text-sm font-bold cursor-pointer"
                        >
                            <Plus className="w-4 h-4" />
                            <span>Subir Documento</span>
                        </button>
                    </div>
                </div>

                {/* KPI STATS */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
                    <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 px-3 py-2.5 min-w-0">
                        <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                            <FolderOpen className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                            <span className="truncate">Documentos</span>
                        </div>
                        <div className="text-lg sm:text-xl font-extrabold font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
                            {stats.count}
                        </div>
                    </div>

                    <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 px-3 py-2.5 min-w-0">
                        <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                            <HardDrive className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                            <span className="truncate">Espacio total</span>
                        </div>
                        <div className="text-lg sm:text-xl font-extrabold font-mono tabular-nums text-slate-900 dark:text-white mt-0.5 truncate">
                            {stats.totalSize}
                        </div>
                    </div>

                    <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 px-3 py-2.5 min-w-0">
                        <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                            <FileText className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />
                            <span className="truncate">Categorías</span>
                        </div>
                        <div className="text-lg sm:text-xl font-extrabold font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
                            {stats.categoriesCount}
                        </div>
                    </div>

                    <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 px-3 py-2.5 min-w-0">
                        <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                            <Calendar className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                            <span className="truncate">Última subida</span>
                        </div>
                        <div className="text-sm sm:text-base font-bold text-slate-900 dark:text-white mt-1 truncate">
                            {stats.latestDate}
                        </div>
                    </div>
                </div>
            </div>

            {/* SEARCH & FILTER BAR */}
            <div className="ds-card p-3 sm:p-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5 items-center">
                    <div className="relative lg:col-span-5 min-w-0">
                        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                            type="text"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Buscar por título, archivo o nota..."
                            className="ds-input w-full h-9 min-h-9 py-1 pl-9 pr-8 text-xs sm:text-sm"
                        />
                        {searchQuery && (
                            <button
                                type="button"
                                onClick={() => setSearchQuery('')}
                                className="absolute right-2 top-1/2 -translate-y-1/2 w-6 h-6 p-0 flex items-center justify-center text-slate-400 hover:text-slate-700 cursor-pointer"
                            >
                                <X className="w-3.5 h-3.5" />
                            </button>
                        )}
                    </div>

                    <select
                        value={categoryFilter}
                        onChange={(e) => setCategoryFilter(e.target.value)}
                        className="ds-select lg:col-span-3 h-9 min-h-9 py-1 px-2.5 text-xs sm:text-sm font-semibold"
                    >
                        <option value="all">Todas las categorías</option>
                        {ARCHIVO_CATEGORIAS.map((cat) => (
                            <option key={cat} value={cat}>
                                {cat}
                            </option>
                        ))}
                    </select>

                    <select
                        value={typeFilter}
                        onChange={(e) => setTypeFilter(e.target.value)}
                        className="ds-select lg:col-span-2 h-9 min-h-9 py-1 px-2.5 text-xs sm:text-sm font-semibold"
                    >
                        <option value="all">Todos los formatos</option>
                        <option value="pdf">PDF</option>
                        <option value="image">Imágenes</option>
                        <option value="sheet">Excel / CSV</option>
                        <option value="text">Texto / JSON</option>
                        <option value="other">Word / Otros</option>
                    </select>

                    <div className="lg:col-span-2 flex items-center justify-end gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl border border-slate-200 dark:border-slate-700">
                        <button
                            type="button"
                            onClick={() => setViewLayout('cards')}
                            className={`flex-1 h-7 px-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer transition-colors ${
                                viewLayout === 'cards'
                                    ? 'bg-slate-900 text-white dark:bg-blue-600'
                                    : 'text-slate-600 dark:text-slate-300 hover:bg-white/70 dark:hover:bg-slate-700'
                            }`}
                        >
                            <LayoutGrid className="w-3.5 h-3.5" />
                            <span>Tarjetas</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => setViewLayout('table')}
                            className={`flex-1 h-7 px-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer transition-colors ${
                                viewLayout === 'table'
                                    ? 'bg-slate-900 text-white dark:bg-blue-600'
                                    : 'text-slate-600 dark:text-slate-300 hover:bg-white/70 dark:hover:bg-slate-700'
                            }`}
                        >
                            <TableIcon className="w-3.5 h-3.5" />
                            <span>Lista</span>
                        </button>
                    </div>
                </div>
            </div>

            {/* CONTENT AREA */}
            {loading ? (
                <div className="ds-card p-10 text-center space-y-2 text-slate-500 dark:text-slate-400">
                    <Loader2 className="w-6 h-6 animate-spin text-blue-600 mx-auto" />
                    <p className="text-xs sm:text-sm font-medium m-0">Cargando documentos guardados...</p>
                </div>
            ) : filteredDocs.length === 0 ? (
                <div className="ds-card p-8 sm:p-12 text-center space-y-3">
                    <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 flex items-center justify-center mx-auto">
                        <FolderLock className="w-6 h-6" />
                    </div>
                    <h3 className="text-base font-bold text-slate-900 dark:text-white m-0">
                        {docs.length === 0 ? 'Aún no hay documentos guardados' : 'Sin coincidencias con tu búsqueda'}
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto m-0">
                        {docs.length === 0
                            ? 'Sube cartas, actas, PDFs, hojas de cálculo o imágenes importantes para tenerlos respaldados y disponibles solo para ti.'
                            : 'Prueba limpiando los filtros o cambiando el texto de búsqueda.'}
                    </p>
                    {docs.length === 0 ? (
                        <button
                            type="button"
                            onClick={() => setShowUploadModal(true)}
                            className="ds-btn-primary h-9 px-4 text-xs font-bold mx-auto cursor-pointer"
                        >
                            <Upload className="w-4 h-4" />
                            <span>Subir primer documento</span>
                        </button>
                    ) : (
                        <button
                            type="button"
                            onClick={() => {
                                setSearchQuery('');
                                setCategoryFilter('all');
                                setTypeFilter('all');
                            }}
                            className="ds-btn-secondary h-8 px-3 text-xs font-semibold mx-auto cursor-pointer"
                        >
                            Limpiar filtros
                        </button>
                    )}
                </div>
            ) : viewLayout === 'cards' ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
                    {filteredDocs.map((doc) => {
                        const isBusy = loadingDocId === doc.id;
                        return (
                            <div
                                key={doc.id}
                                className="ds-card p-3.5 sm:p-4 flex flex-col justify-between gap-3 min-w-0 hover:border-blue-300 dark:hover:border-blue-700 transition-colors"
                            >
                                <div className="space-y-2.5 min-w-0">
                                    <div className="flex items-start gap-3 min-w-0">
                                        {renderFileIconBadge(doc)}
                                        <div className="min-w-0 flex-1">
                                            <span className="inline-block px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-[10px] font-bold truncate max-w-full">
                                                {doc.categoria}
                                            </span>
                                            <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white mt-1 mb-0 truncate" title={doc.titulo}>
                                                {doc.titulo}
                                            </h3>
                                            <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 m-0 truncate" title={doc.file_name}>
                                                {doc.file_name}
                                            </p>
                                        </div>
                                    </div>

                                    {doc.descripcion && (
                                        <p className="text-xs text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/50 rounded-lg px-2.5 py-2 border border-slate-200/70 dark:border-slate-700/60 line-clamp-2 m-0">
                                            {doc.descripcion}
                                        </p>
                                    )}
                                </div>

                                <div className="pt-2.5 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 min-w-0">
                                    <div className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 truncate">
                                        {formatBytes(doc.file_size)} · {formatFecha(doc.created_at)}
                                    </div>

                                    <div className="flex items-center gap-1 shrink-0">
                                        <button
                                            type="button"
                                            disabled={isBusy}
                                            onClick={() => handlePreviewDoc(doc)}
                                            className="w-8 h-8 p-0 rounded-lg bg-slate-100 hover:bg-blue-50 dark:bg-slate-800 dark:hover:bg-blue-950/60 text-slate-700 hover:text-blue-600 dark:text-slate-200 dark:hover:text-blue-400 border border-slate-200 dark:border-slate-700 flex items-center justify-center cursor-pointer disabled:opacity-50"
                                            title="Vista previa"
                                        >
                                            {isBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Eye className="w-3.5 h-3.5" />}
                                        </button>
                                        <button
                                            type="button"
                                            disabled={isBusy}
                                            onClick={() => handleDownloadDoc(doc)}
                                            className="w-8 h-8 p-0 rounded-lg bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/50 dark:hover:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 flex items-center justify-center cursor-pointer disabled:opacity-50"
                                            title="Descargar archivo"
                                        >
                                            <Download className="w-3.5 h-3.5" />
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setEditingDoc(doc);
                                                setEditTitle(doc.titulo);
                                                setEditCategory(doc.categoria || ARCHIVO_CATEGORIAS[0]);
                                                setEditDesc(doc.descripcion || '');
                                            }}
                                            className="w-8 h-8 p-0 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 flex items-center justify-center cursor-pointer"
                                            title="Editar información"
                                        >
                                            <Pencil className="w-3.5 h-3.5" />
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setDeleteTarget(doc)}
                                            className="w-8 h-8 p-0 rounded-lg bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 dark:hover:bg-rose-900/50 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800 flex items-center justify-center cursor-pointer"
                                            title="Eliminar documento"
                                        >
                                            <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            ) : (
                <div className="ds-card overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse min-w-[640px]">
                            <thead>
                                <tr>
                                    <th className="ds-th">Documento</th>
                                    <th className="ds-th">Categoría</th>
                                    <th className="ds-th text-right">Tamaño</th>
                                    <th className="ds-th text-center">Fecha</th>
                                    <th className="ds-th text-right">Acciones</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-xs sm:text-sm">
                                {filteredDocs.map((doc) => {
                                    const isBusy = loadingDocId === doc.id;
                                    return (
                                        <tr key={doc.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                                            <td className="px-3.5 py-2.5">
                                                <div className="flex items-center gap-2.5 min-w-0">
                                                    {renderFileIconBadge(doc)}
                                                    <div className="min-w-0">
                                                        <div className="font-bold text-slate-900 dark:text-white truncate max-w-[260px]">
                                                            {doc.titulo}
                                                        </div>
                                                        <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate max-w-[260px]">
                                                            {doc.file_name}
                                                        </div>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-3.5 py-2.5">
                                                <span className="inline-block px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-[11px] font-semibold whitespace-nowrap">
                                                    {doc.categoria}
                                                </span>
                                            </td>
                                            <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                                                {formatBytes(doc.file_size)}
                                            </td>
                                            <td className="px-3.5 py-2.5 text-center text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                                                {formatFecha(doc.created_at)}
                                            </td>
                                            <td className="px-3.5 py-2.5">
                                                <div className="flex items-center justify-end gap-1">
                                                    <button
                                                        type="button"
                                                        disabled={isBusy}
                                                        onClick={() => handlePreviewDoc(doc)}
                                                        className="w-8 h-8 p-0 rounded-lg bg-slate-100 hover:bg-blue-50 dark:bg-slate-800 text-slate-700 hover:text-blue-600 dark:text-slate-200 border border-slate-200 dark:border-slate-700 flex items-center justify-center cursor-pointer"
                                                        title="Vista previa"
                                                    >
                                                        {isBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Eye className="w-3.5 h-3.5" />}
                                                    </button>
                                                    <button
                                                        type="button"
                                                        disabled={isBusy}
                                                        onClick={() => handleDownloadDoc(doc)}
                                                        className="w-8 h-8 p-0 rounded-lg bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 flex items-center justify-center cursor-pointer"
                                                        title="Descargar"
                                                    >
                                                        <Download className="w-3.5 h-3.5" />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            setEditingDoc(doc);
                                                            setEditTitle(doc.titulo);
                                                            setEditCategory(doc.categoria || ARCHIVO_CATEGORIAS[0]);
                                                            setEditDesc(doc.descripcion || '');
                                                        }}
                                                        className="w-8 h-8 p-0 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 flex items-center justify-center cursor-pointer"
                                                        title="Editar"
                                                    >
                                                        <Pencil className="w-3.5 h-3.5" />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => setDeleteTarget(doc)}
                                                        className="w-8 h-8 p-0 rounded-lg bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800 flex items-center justify-center cursor-pointer"
                                                        title="Eliminar"
                                                    >
                                                        <Trash2 className="w-3.5 h-3.5" />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* UPLOAD MODAL */}
            {showUploadModal && (
                <div
                    className="fixed inset-0 z-[10020] flex items-center justify-center bg-slate-900/65 backdrop-blur-sm p-3 sm:p-4"
                    onClick={() => !isUploading && setShowUploadModal(false)}
                >
                    <div
                        className="ds-card w-full max-w-lg max-h-[92dvh] flex flex-col overflow-hidden shadow-2xl"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-center justify-between px-4 sm:px-5 py-3 bg-slate-900 text-white shrink-0">
                            <div className="flex items-center gap-2 min-w-0">
                                <Upload className="w-4 h-4 text-blue-400 shrink-0" />
                                <h3 className="text-sm sm:text-base font-bold m-0 truncate">Subir Documento Importante</h3>
                            </div>
                            <button
                                type="button"
                                disabled={isUploading}
                                onClick={() => setShowUploadModal(false)}
                                className="w-8 h-8 p-0 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center cursor-pointer border border-slate-700"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        <form onSubmit={handleUploadSubmit} className="p-4 sm:p-5 overflow-y-auto space-y-3.5">
                            <div
                                onDragOver={(e) => {
                                    e.preventDefault();
                                    setIsDragging(true);
                                }}
                                onDragLeave={() => setIsDragging(false)}
                                onDrop={(e) => {
                                    e.preventDefault();
                                    setIsDragging(false);
                                    const file = e.dataTransfer.files?.[0] || null;
                                    handleFileChosen(file);
                                }}
                                onClick={() => fileInputRef.current?.click()}
                                className={`rounded-xl border-2 border-dashed p-5 text-center cursor-pointer transition-colors ${
                                    isDragging
                                        ? 'border-blue-500 bg-blue-50 dark:bg-blue-950/30'
                                        : selectedFile
                                            ? 'border-emerald-400 bg-emerald-50/60 dark:bg-emerald-950/20'
                                            : 'border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/40 hover:border-blue-400'
                                }`}
                            >
                                <input
                                    ref={fileInputRef}
                                    type="file"
                                    className="hidden"
                                    onChange={(e) => handleFileChosen(e.target.files?.[0] || null)}
                                />
                                <Upload className="w-6 h-6 mx-auto text-blue-600 dark:text-blue-400 mb-1.5" />
                                {selectedFile ? (
                                    <div className="space-y-0.5">
                                        <div className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">
                                            {selectedFile.name}
                                        </div>
                                        <div className="text-[11px] font-mono text-emerald-700 dark:text-emerald-400">
                                            {formatBytes(selectedFile.size)} · Toca para cambiar
                                        </div>
                                    </div>
                                ) : (
                                    <div className="space-y-1">
                                        <div className="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-100">
                                            Toca aquí o arrastra un archivo
                                        </div>
                                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                                            PDF, Word, Excel, imágenes o texto · Máx. 12 MB
                                        </div>
                                    </div>
                                )}
                            </div>

                            <div className="space-y-1.5">
                                <label className="ds-label">Título del documento</label>
                                <input
                                    type="text"
                                    required
                                    value={uploadTitle}
                                    onChange={(e) => setUploadTitle(e.target.value)}
                                    placeholder="Ej. Carta de sucursal — Abril 2026"
                                    className="ds-input h-9 min-h-9 py-1 px-3 text-xs sm:text-sm"
                                />
                            </div>

                            <div className="space-y-1.5">
                                <label className="ds-label">Categoría</label>
                                <select
                                    value={uploadCategory}
                                    onChange={(e) => setUploadCategory(e.target.value)}
                                    className="ds-select h-9 min-h-9 py-1 px-3 text-xs sm:text-sm font-semibold"
                                >
                                    {ARCHIVO_CATEGORIAS.map((cat) => (
                                        <option key={cat} value={cat}>
                                            {cat}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div className="space-y-1.5">
                                <label className="ds-label">Notas / Descripción (opcional)</label>
                                <textarea
                                    rows={3}
                                    value={uploadDesc}
                                    onChange={(e) => setUploadDesc(e.target.value)}
                                    placeholder="Detalles, fecha de vigencia o referencias importantes..."
                                    className="ds-input py-2 px-3 text-xs sm:text-sm"
                                />
                            </div>

                            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                                <button
                                    type="button"
                                    disabled={isUploading}
                                    onClick={() => setShowUploadModal(false)}
                                    className="ds-btn-secondary h-9 px-3.5 text-xs font-semibold cursor-pointer"
                                >
                                    Cancelar
                                </button>
                                <button
                                    type="submit"
                                    disabled={isUploading || !selectedFile}
                                    className="ds-btn-primary h-9 px-4 text-xs font-bold cursor-pointer disabled:opacity-50"
                                >
                                    {isUploading ? (
                                        <>
                                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                            <span>Guardando...</span>
                                        </>
                                    ) : (
                                        <>
                                            <Check className="w-3.5 h-3.5" />
                                            <span>Guardar Archivo</span>
                                        </>
                                    )}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* EDIT METADATA MODAL */}
            {editingDoc && (
                <div
                    className="fixed inset-0 z-[10020] flex items-center justify-center bg-slate-900/65 backdrop-blur-sm p-3 sm:p-4"
                    onClick={() => !isSavingMeta && setEditingDoc(null)}
                >
                    <div
                        className="ds-card w-full max-w-md max-h-[92dvh] flex flex-col overflow-hidden shadow-2xl"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-center justify-between px-4 py-3 bg-slate-900 text-white shrink-0">
                            <h3 className="text-sm sm:text-base font-bold m-0 truncate">Editar Datos del Documento</h3>
                            <button
                                type="button"
                                onClick={() => setEditingDoc(null)}
                                className="w-8 h-8 p-0 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center cursor-pointer border border-slate-700"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        <form onSubmit={handleSaveEditMeta} className="p-4 sm:p-5 space-y-3.5 overflow-y-auto">
                            <div className="space-y-1.5">
                                <label className="ds-label">Título</label>
                                <input
                                    type="text"
                                    required
                                    value={editTitle}
                                    onChange={(e) => setEditTitle(e.target.value)}
                                    className="ds-input h-9 min-h-9 py-1 px-3 text-xs sm:text-sm"
                                />
                            </div>

                            <div className="space-y-1.5">
                                <label className="ds-label">Categoría</label>
                                <select
                                    value={editCategory}
                                    onChange={(e) => setEditCategory(e.target.value)}
                                    className="ds-select h-9 min-h-9 py-1 px-3 text-xs sm:text-sm font-semibold"
                                >
                                    {ARCHIVO_CATEGORIAS.map((cat) => (
                                        <option key={cat} value={cat}>
                                            {cat}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div className="space-y-1.5">
                                <label className="ds-label">Descripción</label>
                                <textarea
                                    rows={3}
                                    value={editDesc}
                                    onChange={(e) => setEditDesc(e.target.value)}
                                    className="ds-input py-2 px-3 text-xs sm:text-sm"
                                />
                            </div>

                            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                                <button
                                    type="button"
                                    onClick={() => setEditingDoc(null)}
                                    className="ds-btn-secondary h-9 px-3.5 text-xs font-semibold cursor-pointer"
                                >
                                    Cancelar
                                </button>
                                <button
                                    type="submit"
                                    disabled={isSavingMeta}
                                    className="ds-btn-primary h-9 px-4 text-xs font-bold cursor-pointer disabled:opacity-50"
                                >
                                    {isSavingMeta ? 'Guardando...' : 'Guardar Cambios'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* IN-APP PREVIEW MODAL */}
            {previewDoc && (
                <div
                    className="fixed inset-0 z-[10030] flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-2 sm:p-5"
                    onClick={() => setPreviewDoc(null)}
                >
                    <div
                        className="ds-card w-full max-w-4xl h-[90dvh] flex flex-col overflow-hidden shadow-2xl"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-center justify-between gap-2 px-3.5 sm:px-5 py-3 bg-slate-900 text-white shrink-0">
                            <div className="min-w-0">
                                <h3 className="text-sm sm:text-base font-bold m-0 truncate">{previewDoc.meta.titulo}</h3>
                                <p className="text-[11px] font-mono text-slate-300 m-0 truncate">
                                    {previewDoc.meta.file_name} · {formatBytes(previewDoc.meta.file_size)}
                                </p>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                    type="button"
                                    onClick={() => handleDownloadDoc(previewDoc.meta)}
                                    className="h-8 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                                >
                                    <Download className="w-3.5 h-3.5" />
                                    <span className="hidden sm:inline">Descargar</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setPreviewDoc(null)}
                                    className="w-8 h-8 p-0 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center cursor-pointer border border-slate-700"
                                >
                                    <X className="w-4 h-4" />
                                </button>
                            </div>
                        </div>

                        <div className="flex-1 overflow-auto bg-slate-100 dark:bg-slate-950 p-2 sm:p-4 flex items-center justify-center">
                            {getFileKind(previewDoc.meta.mime_type, previewDoc.meta.file_name) === 'image' && previewDoc.blobUrl ? (
                                <img
                                    src={previewDoc.blobUrl}
                                    alt={previewDoc.meta.titulo}
                                    className="max-w-full max-h-full object-contain rounded-lg shadow"
                                />
                            ) : getFileKind(previewDoc.meta.mime_type, previewDoc.meta.file_name) === 'pdf' && previewDoc.blobUrl ? (
                                <iframe
                                    src={previewDoc.blobUrl}
                                    title={previewDoc.meta.titulo}
                                    className="w-full h-full rounded-lg border border-slate-300 dark:border-slate-800 bg-white"
                                />
                            ) : previewDoc.textContent !== undefined ? (
                                <pre className="w-full h-full overflow-auto p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-mono text-slate-800 dark:text-slate-200 whitespace-pre-wrap break-words m-0">
                                    {previewDoc.textContent}
                                </pre>
                            ) : (
                                <div className="text-center p-6 max-w-sm space-y-3">
                                    <div className="w-12 h-12 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-center mx-auto text-blue-600">
                                        <FileIcon className="w-6 h-6" />
                                    </div>
                                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 m-0">
                                        Este tipo de archivo ({previewDoc.meta.file_name}) se visualiza mejor descargándolo directamente.
                                    </p>
                                    <button
                                        type="button"
                                        onClick={() => handleDownloadDoc(previewDoc.meta)}
                                        className="ds-btn-primary h-9 px-4 text-xs font-bold mx-auto cursor-pointer"
                                    >
                                        <Download className="w-4 h-4" />
                                        <span>Descargar archivo</span>
                                    </button>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* DELETE CONFIRM MODAL */}
            {deleteTarget && (
                <div
                    className="fixed inset-0 z-[10040] flex items-center justify-center bg-slate-900/65 backdrop-blur-sm p-4"
                    onClick={() => !isDeleting && setDeleteTarget(null)}
                >
                    <div className="ds-card w-full max-w-md overflow-hidden shadow-2xl" onClick={(e) => e.stopPropagation()}>
                        <div className="p-5 sm:p-6">
                            <div className="flex items-center gap-3 mb-3">
                                <span className="p-2 bg-rose-100 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-400 rounded-full inline-flex shrink-0">
                                    <AlertTriangle className="w-5 h-5" />
                                </span>
                                <h3 className="text-base font-bold text-slate-900 dark:text-white m-0">Eliminar documento</h3>
                            </div>
                            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed mb-5">
                                ¿Seguro que deseas eliminar permanentemente <strong>{deleteTarget.titulo}</strong> ({deleteTarget.file_name})?
                            </p>
                            <div className="flex justify-end gap-2">
                                <button
                                    type="button"
                                    disabled={isDeleting}
                                    onClick={() => setDeleteTarget(null)}
                                    className="ds-btn-secondary"
                                >
                                    Cancelar
                                </button>
                                <button
                                    type="button"
                                    disabled={isDeleting}
                                    onClick={handleConfirmDelete}
                                    className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs sm:text-sm font-bold cursor-pointer disabled:opacity-50"
                                >
                                    {isDeleting ? 'Eliminando...' : 'Eliminar'}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* TOAST */}
            {toast && (
                <div
                    className={`fixed bottom-4 right-4 z-[10050] px-4 py-2.5 rounded-xl shadow-lg border text-xs font-bold flex items-center gap-2 ${
                        toast.type === 'error'
                            ? 'bg-red-50 dark:bg-red-950/95 text-red-700 dark:text-red-200 border-red-200 dark:border-red-800'
                            : toast.type === 'success'
                                ? 'bg-emerald-50 dark:bg-emerald-950/95 text-emerald-700 dark:text-emerald-200 border-emerald-200 dark:border-emerald-800'
                                : 'bg-blue-50 dark:bg-blue-950/95 text-blue-700 dark:text-blue-200 border-blue-200 dark:border-blue-800'
                    }`}
                >
                    <Check className="w-4 h-4 shrink-0" />
                    <span>{toast.text}</span>
                    <button onClick={() => setToast(null)} className="w-5 h-5 p-0 flex items-center justify-center ml-1 opacity-70 hover:opacity-100 cursor-pointer">
                        <X className="w-3.5 h-3.5" />
                    </button>
                </div>
            )}
        </div>
    );
};

export default Archivos;
