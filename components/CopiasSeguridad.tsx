import React, { useState, useEffect } from "react";
import { supabase } from "../lib/supabase";
import { useCongregation } from "../lib/CongregationContext";
import {
	saveCompleteBackupToSupabase,
	exportCompleteBackup,
	shareCompleteBackup,
} from "../lib/backupUtils";
import {
	CloudUpload,
	Download,
	Share2,
	ShieldCheck,
	RefreshCw,
	Cloud,
	Server,
	Clock,
	RotateCcw,
	Trash2,
	FileSpreadsheet,
	FileText,
	Users,
	HelpCircle,
	ChevronUp,
	Lightbulb,
	Upload,
	CheckCircle2,
	AlertTriangle,
	Ban,
	SlidersHorizontal,
	Plus,
	Check,
	Equal,
	Loader2,
	FolderOpen,
	Box,
	X,
	Phone
} from "lucide-react";

const renderDireccionInTable = (direccion: string) => {
	if (!direccion) return <span className="text-slate-300 dark:text-slate-600">--</span>;
	let parsedDirStr = direccion;
	let zone = '';
	let ucv = '';
	const zonaMatch = parsedDirStr.match(/\{\{zona:(.*?)\}\}/);
	if (zonaMatch) {
		zone = zonaMatch[1];
		parsedDirStr = parsedDirStr.replace(zonaMatch[0], '');
	}
	const ucvMatch = parsedDirStr.match(/\{\{ucv:(.*?)\}\}/);
	if (ucvMatch) {
		ucv = ucvMatch[1];
		parsedDirStr = parsedDirStr.replace(ucvMatch[0], '');
	}
	return (
		<div className="flex flex-col gap-1">
			<div className="text-xs text-slate-800 dark:text-slate-200">{parsedDirStr.trim()}</div>
			<div className="flex gap-1 flex-wrap">
				{zone && (
					<span className="bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 px-1.5 py-0.5 rounded text-[10px] font-bold">
						Zona: {zone}
					</span>
				)}
				{ucv && (
					<span className="bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-800/70 text-blue-700 dark:text-blue-300 px-1.5 py-0.5 rounded text-[10px] font-bold">
						UCV: {ucv}
					</span>
				)}
			</div>
		</div>
	);
};

const renderContactoInTable = (telefonoPersonal: string, contactoEmergencia: string) => {
	if (!telefonoPersonal && !contactoEmergencia) return <span className="text-slate-300 dark:text-slate-600">--</span>;
	return (
		<div className="flex flex-col gap-0.5 text-xs">
			{telefonoPersonal && (
				<div className="flex items-center gap-1 text-slate-700 dark:text-slate-300">
					<Phone className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0" />
					<span className="font-semibold text-emerald-700 dark:text-emerald-400">Tel:</span> {telefonoPersonal}
				</div>
			)}
			{contactoEmergencia && (
				<div className="flex items-start gap-1 text-slate-600 dark:text-slate-400">
					<span className="text-rose-600 dark:text-rose-400 font-semibold">Emg:</span> {contactoEmergencia}
				</div>
			)}
		</div>
	);
};

export default function CopiasSeguridad({
	isReadOnly,
}: {
	isReadOnly?: boolean;
}) {
	const { currentCongregation } = useCongregation();
	const [backups, setBackups] = useState<any[]>([]);
	const [tursoBackups, setTursoBackups] = useState<any[]>([]);
	const [tursoStatus, setTursoStatus] = useState<"pending" | "ok" | "error">(
		"pending",
	);
	const [isSyncingTurso, setIsSyncingTurso] = useState(false);
	const [loading, setLoading] = useState(true);
	const [statusMessage, setStatusMessage] = useState<{
		text: string;
		type: "success" | "error" | "info";
	} | null>(null);
	const [restoringId, setRestoringId] = useState<string | null>(null);

	// States for Excel/CSV Import & Export
	const [templateMonth, setTemplateMonth] = useState(
		new Date().toISOString().substring(0, 7),
	);
	const [parsedRecords, setParsedRecords] = useState<any[]>([]);
	const [parseStats, setParseStats] = useState<{
		total: number;
		valid: number;
		invalid: number;
		newPublishersCount: number;
	} | null>(null);
	const [newPublishersToCreate, setNewPublishersToCreate] = useState<string[]>(
		[],
	);
	const [autoCreatePublishers, setAutoCreatePublishers] = useState(false);
	const [isImporting, setIsImporting] = useState(false);
	const [importProgress, setImportProgress] = useState({
		current: 0,
		total: 0,
	});
	const [selectedFile, setSelectedFile] = useState<File | null>(null);
	const [importSuccess, setImportSuccess] = useState<string | null>(null);
	const [showDocs, setShowDocs] = useState(false);
	const [safeImportMode, setSafeImportMode] = useState<
		"safe" | "overwrite" | "skip"
	>("safe");

	// States for Publishers Personal Data CSV Import
	const [pubParsedRecords, setPubParsedRecords] = useState<any[]>([]);
	const [pubParseStats, setPubParseStats] = useState<{
		total: number;
		valid: number;
		invalid: number;
		newPublishersCount: number;
	} | null>(null);
	const [newPubsToCreate, setNewPubsToCreate] = useState<string[]>([]);
	const [pubIsImporting, setPubIsImporting] = useState(false);
	const [pubImportProgress, setPubImportProgress] = useState({
		current: 0,
		total: 0,
	});
	const [pubSelectedFile, setPubSelectedFile] = useState<File | null>(null);
	const [pubImportSuccess, setPubImportSuccess] = useState<string | null>(null);
	const [pubSafeImportMode, setPubSafeImportMode] = useState<
		"safe" | "overwrite" | "skip"
	>("safe");

	// UI Tab toggle: 'reports' | 'publishers'
	const [activeImportTab, setActiveImportTab] = useState<
		"reports" | "publishers"
	>("reports");
	const [confirmAction, setConfirmAction] = useState<{
		title: string;
		message: string;
		tone: "danger" | "warning";
		confirmLabel: string;
		onConfirm: () => Promise<void>;
	} | null>(null);

	useEffect(() => {
		if (currentCongregation) {
			fetchBackups();
		}
	}, [currentCongregation]);

	const fetchBackups = async () => {
		setLoading(true);
		if (!currentCongregation) return;

		// 1. Fetch from Supabase
		try {
			const { data, error } = await supabase
				.from("respaldos")
				.select("id, description, created_at")
				.eq("congregation_id", currentCongregation.id)
				.order("created_at", { ascending: false });

			if (error) {
				// If the table doesn't exist yet, that's fine.
				if (error.code === "42P01") {
					setBackups([]);
				} else {
					throw error;
				}
			} else {
				setBackups(data || []);
			}
		} catch (error: any) {
			console.error("Error fetching backups from Supabase", error);
		}

		// 2. Fetch from Turso
		try {
			const { getBackupsFromTurso } = await import("../lib/turso");
			const tb = await getBackupsFromTurso(currentCongregation.id);
			setTursoBackups(tb || []);
			setTursoStatus("ok");
		} catch (error: any) {
			console.error("Error fetching backups from Turso", error);
			setTursoStatus("error");
		} finally {
			setLoading(false);
		}
	};

	const handleCreateBackup = async () => {
		if (isReadOnly) return;
		const success = await saveCompleteBackupToSupabase(
			currentCongregation,
			setStatusMessage,
		);
		if (success) {
			fetchBackups();
		}
	};

	const handleDownloadCurrent = async () => {
		await exportCompleteBackup(currentCongregation, setStatusMessage);
	};

	const handleShareCurrent = async () => {
		await shareCompleteBackup(currentCongregation, setStatusMessage);
	};

	const handleDeleteBackup = (
		id: string,
		source: "supabase" | "turso" = "supabase",
	) => {
		if (isReadOnly) return;
		setConfirmAction({
			title: "Eliminar copia de seguridad",
			message: `¿Estás seguro de eliminar esta copia de seguridad de ${source === "supabase" ? "Supabase" : "Turso"}?`,
			tone: "danger",
			confirmLabel: "Eliminar",
			onConfirm: async () => {
				setConfirmAction(null);
				try {
					if (source === "supabase") {
						const { error } = await supabase
							.from("respaldos")
							.delete()
							.eq("id", id);
						if (error) throw error;
						setBackups(backups.filter((b) => b.id !== id));
					} else {
						const { deleteBackupFromTurso } = await import("../lib/turso");
						const ok = await deleteBackupFromTurso(id);
						if (!ok) throw new Error("Fallo al borrar en Turso");
						setTursoBackups(tursoBackups.filter((b) => b.id !== id));
					}
					setStatusMessage({
						text: `Copia eliminada de ${source === "supabase" ? "Supabase" : "Turso"}.`,
						type: "success",
					});
					setTimeout(() => setStatusMessage(null), 3000);
				} catch (error: any) {
					console.error("Delete error", error);
					setStatusMessage({ text: "Error al eliminar.", type: "error" });
				}
			},
		});
	};

	const handleRestoreBackup = (
		id: string,
		source: "supabase" | "turso" = "supabase",
	) => {
		if (isReadOnly) return;
		setConfirmAction({
			title: "Restaurar copia de seguridad",
			message: "ADVERTENCIA: Restaurar una copia de seguridad REEMPLAZARÁ TODOS los datos actuales de la congregación con los datos de esta copia. ¿Deseas continuar?",
			tone: "warning",
			confirmLabel: "Sí, Restaurar",
			onConfirm: async () => {
				setConfirmAction(null);
				setRestoringId(id);
				setStatusMessage({
					text: `Restaurando copia de seguridad desde ${source === "supabase" ? "Supabase" : "Turso"}. Por favor espera...`,
					type: "info",
				});

				try {
					let bd;
					if (source === "supabase") {
						const { data: backupRecord, error: fetchErr } = await supabase
							.from("respaldos")
							.select("data")
							.eq("id", id)
							.single();

						if (fetchErr || !backupRecord)
							throw fetchErr || new Error("No backup data found in Supabase");
						bd = backupRecord.data;
					} else {
						const { getBackupsFromTurso } = await import("../lib/turso");
						const tb = await getBackupsFromTurso(currentCongregation.id);
						const match = tb.find((b) => b.id === id);
						if (!match) throw new Error("Copia no encontrada en Turso");
						bd = JSON.parse(match.data);
					}

					const congId = currentCongregation?.id;

					if (bd.publicadores?.length > 0) {
						await supabase
							.from("visitas_pastoral")
							.delete()
							.in(
								"publicador_nombre",
								bd.publicadores.map((p: any) => p.nombre),
							);
					}
					await supabase
						.from("informes_ministerio")
						.delete()
						.eq("congregation_id", congId);
					if (bd.grupos?.length > 0) {
						await supabase
							.from("miembros_grupo")
							.delete()
							.in(
								"grupo_id",
								bd.grupos.map((g: any) => g.id),
							);
					}
					await supabase.from("programas").delete().eq("congregation_id", congId);
					await supabase.from("grupos").delete().eq("congregation_id", congId);
					await supabase
						.from("publicadores")
						.delete()
						.eq("congregation_id", congId);

					if (bd.publicadores?.length > 0)
						await supabase.from("publicadores").insert(bd.publicadores);
					if (bd.grupos?.length > 0)
						await supabase.from("grupos").insert(bd.grupos);
					if (bd.programas?.length > 0)
						await supabase.from("programas").insert(bd.programas);
					if (bd.miembros_grupo?.length > 0)
						await supabase.from("miembros_grupo").insert(bd.miembros_grupo);
					if (bd.informes_ministerio?.length > 0)
						await supabase
							.from("informes_ministerio")
							.insert(bd.informes_ministerio);
					if (bd.visitas_pastoral?.length > 0)
						await supabase.from("visitas_pastoral").insert(bd.visitas_pastoral);

					setStatusMessage({
						text: "Copia restaurada exitosamente. Recarga la página para ver los cambios.",
						type: "success",
					});
				} catch (error: any) {
					console.error("Restore error", error);
					setStatusMessage({
						text: `Error al restaurar: ${error.message}`,
						type: "error",
					});
				} finally {
					setRestoringId(null);
				}
			},
		});
	};

	const handleSyncToTurso = async () => {
		if (!currentCongregation) return;
		setIsSyncingTurso(true);
		setStatusMessage({
			text: "Sincronizando todas las copias de seguridad de Supabase a Turso...",
			type: "info",
		});
		try {
			const { data: supabaseBackups, error } = await supabase
				.from("respaldos")
				.select("*")
				.eq("congregation_id", currentCongregation.id);

			if (error) {
				if (error.code === "42P01") {
					setStatusMessage({
						text: "La tabla de respaldos no está configurada en Supabase, por lo que no hay copias allí para migrar. A partir de ahora, cada copia de seguridad se guardará directamente en Turso.",
						type: "info",
					});
					return;
				}
				throw error;
			}
			if (!supabaseBackups || supabaseBackups.length === 0) {
				setStatusMessage({
					text: "No hay copias de seguridad en Supabase para sincronizar.",
					type: "info",
				});
				return;
			}

			const { saveBackupToTurso } = await import("../lib/turso");
			let successCount = 0;
			for (const b of supabaseBackups) {
				const ok = await saveBackupToTurso(
					b.id,
					b.congregation_id,
					b.description,
					b.data,
					b.created_at,
				);
				if (ok) successCount++;
			}

			setStatusMessage({
				text: `¡Espejo completado! Sincronizados ${successCount} de ${supabaseBackups.length} respaldos a tu base de datos LibSQL (Turso) de respaldo.`,
				type: "success",
			});
			fetchBackups();
		} catch (err: any) {
			console.error("Sync error:", err);
			setStatusMessage({
				text: `Error al sincronizar: ${err.message}`,
				type: "error",
			});
		} finally {
			setIsSyncingTurso(false);
		}
	};

	// CSV & Excel Handlers
	const handleDownloadTemplate = async () => {
		if (!currentCongregation) return;
		try {
			// Fetch publishers
			const { data: pubs, error } = await supabase
				.from("publicadores")
				.select("nombre")
				.eq("congregation_id", currentCongregation.id)
				.order("nombre", { ascending: true });

			if (error) throw error;

			const selectedMonthFormatted =
				templateMonth || new Date().toISOString().substring(0, 7);

			// Fetch existing reports for this exact month
			const { data: reports, error: rErr } = await supabase
				.from("informes_ministerio")
				.select("publicador_nombre, horas, horas_especiales, estudios, notas")
				.eq("mes", selectedMonthFormatted)
				.eq("congregation_id", currentCongregation.id);

			if (rErr) {
				console.warn("Could not fetch existing reports for template:", rErr);
			}

			const reportsMap = new Map<string, any>();
			if (reports && reports.length > 0) {
				reports.forEach((r: any) => {
					if (r.publicador_nombre) {
						reportsMap.set(r.publicador_nombre.trim().toLowerCase(), r);
					}
				});
			}

			let csvContent =
				"Nombre,Mes (YYYY-MM),Horas,Horas Especiales,Estudios,Notas\n";

			if (pubs && pubs.length > 0) {
				pubs.forEach((p: any) => {
					let escapedName = p.nombre.replace(/"/g, '""');
					if (escapedName.includes(",")) escapedName = `"${escapedName}"`;

					const existingRep = reportsMap.get(p.nombre.trim().toLowerCase());
					const horas = existingRep ? existingRep.horas || 0 : 0;
					const horasEspeciales = existingRep
						? existingRep.horas_especiales || 0
						: 0;
					const estudios = existingRep ? existingRep.estudios || 0 : 0;
					const notas = existingRep ? existingRep.notas || "" : "";
					let escapedNotes = notas.replace(/"/g, '""');
					if (
						escapedNotes.includes(",") ||
						escapedNotes.includes("\n") ||
						escapedNotes.includes("\r")
					) {
						escapedNotes = `"${escapedNotes}"`;
					}

					csvContent += `${escapedName},${selectedMonthFormatted},${horas},${horasEspeciales},${estudios},${escapedNotes}\n`;
				});
			} else {
				csvContent += "Ejemplo Juan Perez,2026-03,15,0,2,Estudio muy activo\n";
				csvContent += "Ejemplo Maria Lopez,2026-03,8,0,0,Auxiliar este mes\n";
			}

			const blob = new Blob([new Uint8Array([0xef, 0xbb, 0xbf]), csvContent], {
				type: "text/csv;charset=utf-8;",
			});
			const url = URL.createObjectURL(blob);
			const link = document.createElement("a");
			link.setAttribute("href", url);
			link.setAttribute(
				"download",
				`plantilla_informes_${selectedMonthFormatted}.csv`,
			);
			document.body.appendChild(link);
			link.click();
			document.body.removeChild(link);
		} catch (err: any) {
			console.error("Error creating template CSV:", err);
			setStatusMessage({ text: "Error al crear plantilla: " + err.message, type: "error" });
		}
	};

	const handleDownloadPubTemplate = async () => {
		if (!currentCongregation) return;
		try {
			// Fetch publishers
			const { data: pubs, error } = await supabase
				.from("publicadores")
				.select("*")
				.eq("congregation_id", currentCongregation.id)
				.order("nombre", { ascending: true });

			if (error) throw error;

			// Fetch groups to map member roles
			const { data: allGroups } = await supabase
				.from("grupos")
				.select("*")
				.eq("congregation_id", currentCongregation.id);
			const { data: allMembers } = await supabase
				.from("miembros_grupo")
				.select("*")
				.in(
					"grupo_id",
					(allGroups || []).map((g) => g.id),
				);

			const rolesMap = new Map<string, string>();
			if (allMembers) {
				allMembers.forEach((m: any) => {
					rolesMap.set(normalizeName(m.publicador_nombre), m.rol || "");
				});
			}

			let csvContent =
				"Nombre,Nombre Completo,Género,Fecha de Nacimiento,Fecha de Bautismo,Esperanza,Anciano,Siervo Ministerial,Precursor Regular,Precursor Especial,Misionero,Inicio Precursor,Fecha Nombramiento,Dirección,Teléfono Personal,Contacto de Emergencia\n";

			const escapeCSVField = (val: string | null | undefined) => {
				if (!val) return "";
				let str = String(val).replace(/"/g, '""');
				if (
					str.includes(",") ||
					str.includes("\n") ||
					str.includes("\r") ||
					str.includes('"')
				) {
					return `"${str}"`;
				}
				return str;
			};

			if (pubs && pubs.length > 0) {
				pubs.forEach((p: any) => {
					let escapedName = p.nombre.replace(/"/g, '""');
					if (escapedName.includes(",")) escapedName = `"${escapedName}"`;

					let escapedFullName = (p.nombre_completo || "").replace(/"/g, '""');
					if (escapedFullName.includes(",")) escapedFullName = `"${escapedFullName}"`;

					const roleString = rolesMap.get(normalizeName(p.nombre)) || "";

					const genero = p.genero || "";
					const fNac = p.fecha_nacimiento || "";
					const fBau = p.fecha_bautismo || "";
					const esperanza = p.esperanza || "Otras ovejas";
					const anciano = roleString.includes("Anciano") ? "Si" : "No";
					const siervo = roleString.includes("Siervo ministerial")
						? "Si"
						: "No";
					const precReg = roleString.includes("Precursor Regular")
						? "Si"
						: "No";
					const precEsp = roleString.includes("Precursor Especial")
						? "Si"
						: "No";
					const misionero = roleString.includes("Misionero") ? "Si" : "No";
					const iPrec = p.inicio_precursor_mes || "";
					const fNomb = p.fecha_nombramiento || "";

					const direccion = p.direccion || "";
					const telPersonal = p.telefono_personal || "";
					const contEmergencia = p.contacto_emergencia || "";

					const escapedDireccion = escapeCSVField(direccion);
					const escapedTelPersonal = escapeCSVField(telPersonal);
					const escapedContEmergencia = escapeCSVField(contEmergencia);

					csvContent += `${escapedName},${escapedFullName},${genero},${fNac},${fBau},${esperanza},${anciano},${siervo},${precReg},${precEsp},${misionero},${iPrec},${fNomb},${escapedDireccion},${escapedTelPersonal},${escapedContEmergencia}\n`;
				});
			} else {
				csvContent +=
					"Ejemplo Juan Perez,Juan Alberto Perez Quispe,Hombre,1990-05-14,2010-08-20,Otras ovejas,Si,No,Si,No,No,2015-09,2020-01-01,Av. Centenario 450,111222333,Juana Perez: 999888777\n";
			}

			const blob = new Blob([new Uint8Array([0xef, 0xbb, 0xbf]), csvContent], {
				type: "text/csv;charset=utf-8;",
			});
			const url = URL.createObjectURL(blob);
			const link = document.createElement("a");
			link.setAttribute("href", url);
			link.setAttribute("download", `plantilla_publicadores_s21.csv`);
			document.body.appendChild(link);
			link.click();
			document.body.removeChild(link);
		} catch (err: any) {
			console.error("Error creating pub template CSV:", err);
			setStatusMessage({ text: "Error al crear plantilla: " + err.message, type: "error" });
		}
	};

	const processCSVFile = async (file: File) => {
		if (!currentCongregation) return;
		setSelectedFile(file);
		setImportSuccess(null);
		setParsedRecords([]);

		const reader = new FileReader();
		reader.onload = async (event) => {
			const text = event.target?.result as string;
			if (!text) return;

			try {
				const rawParsed = parseCSV(text);
				if (rawParsed.records.length === 0) {
					setStatusMessage({
						text: "El archivo CSV está vacío o no tiene el formato correcto.",
						type: "error",
					});
					return;
				}

				const { data: dbPubs, error: dbErr } = await supabase
					.from("publicadores")
					.select("nombre")
					.eq("congregation_id", currentCongregation.id);

				if (dbErr) throw dbErr;

				// Set of normalized names in database
				const existingNames = new Set(
					(dbPubs || []).map((p: any) => normalizeName(p.nombre)),
				);
				const dbPubMap = new Map<string, string>(); // normalized -> exact DB name
				(dbPubs || []).forEach((p: any) => {
					dbPubMap.set(normalizeName(p.nombre), p.nombre);
				});

				const mappedRecords: any[] = [];
				const newNamesToCreate = new Set<string>();
				let validCount = 0;
				let invalidCount = 0;
				const parsedMonthsSet = new Set<string>();
				const preMappedRecords: any[] = [];

				rawParsed.records.forEach((rec, idx) => {
					const name = getMappedValue(rec, [
						"publicador_nombre",
						"nombre",
						"publicador",
						"name",
						"publisher",
						"nombre del publicador",
					]);
					const rawMonth = getMappedValue(rec, [
						"mes",
						"mes (yyyy-mm)",
						"month",
						"fecha",
						"date",
						"periodo",
					]);
					const rawHours = getMappedValue(rec, ["horas", "hours", "h"]);
					const rawSpecialHours = getMappedValue(rec, [
						"horas_especiales",
						"horas especiales",
						"special hours",
						"he",
						"horas_esp",
					]);
					const rawStudies = getMappedValue(rec, [
						"estudios",
						"studies",
						"cursos bíblicos",
						"cursos biblicos",
						"cursos",
						"estudios_bíblicos",
						"estudios biblicos",
						"eb",
					]);
					const rawNotes = getMappedValue(rec, [
						"notas",
						"notes",
						"comentarios",
						"comentario",
						"nota",
					]);

					if (!name) {
						return;
					}

					const cleanName = name.trim();
					const cleanMonth = parseMonthToISO(rawMonth);
					if (cleanMonth) {
						parsedMonthsSet.add(cleanMonth);
					}

					const hours =
						rawHours === undefined || rawHours === ""
							? 0
							: parseInt(String(rawHours).replace(/[^\d]/g, "")) || 0;
					const specialHours =
						rawSpecialHours === undefined || rawSpecialHours === ""
							? 0
							: parseInt(String(rawSpecialHours).replace(/[^\d]/g, "")) || 0;
					const studies =
						rawStudies === undefined || rawStudies === ""
							? 0
							: parseInt(String(rawStudies).replace(/[^\d]/g, "")) || 0;
					const notes = rawNotes ? String(rawNotes).trim() : "";

					preMappedRecords.push({
						originalIndex: idx + 2,
						name: cleanName,
						rawMonth: cleanMonth,
						hours,
						specialHours,
						studies,
						notes,
					});
				});

				// Fetch existing reports for these months to compare and warn
				const monthsInCSV = Array.from(parsedMonthsSet);
				const dbReportsMap = new Map<string, any>(); // key: normalizedName|month -> report data

				if (monthsInCSV.length > 0) {
					const { data: dbReports, error: repErr } = await supabase
						.from("informes_ministerio")
						.select(
							"id, publicador_nombre, mes, horas, horas_especiales, estudios, notas",
						)
						.eq("congregation_id", currentCongregation.id)
						.in("mes", monthsInCSV);

					if (!repErr && dbReports) {
						dbReports.forEach((r: any) => {
							const key = `${normalizeName(r.publicador_nombre)}|${r.mes}`;
							dbReportsMap.set(key, r);
						});
					}
				}

				preMappedRecords.forEach((item) => {
					const normalized = normalizeName(item.name);
					let exactDbName = dbPubMap.get(normalized) || item.name;
					let isNew = !existingNames.has(normalized);

					if (isNew && item.name) {
						// Búsqueda difusa de ultra-resistencia: elimina espacios, puntos, guiones, etc.
						const superLoose = (str: string) =>
							normalizeName(str).replace(/[^a-z0-9]/g, "");
						const looseItemName = superLoose(item.name);

						const matchedPub = (dbPubs || []).find(
							(p: any) => superLoose(p.nombre) === looseItemName,
						);
						if (matchedPub) {
							isNew = false;
							exactDbName = matchedPub.nombre;
						}
					}

					if (isNew && item.name) {
						newNamesToCreate.add(item.name);
					}

					const isValid = !!item.name && !!item.rawMonth;
					if (isValid) {
						validCount++;
					} else {
						invalidCount++;
					}

					// Look up existing report
					const key = `${normalized}|${item.rawMonth}`;
					const existingRep = dbReportsMap.get(key);

					let safetyAlert:
						| "none"
						| "identical"
						| "different_overwrite"
						| "risk_blank_overwrite" = "none";
					let dbDetail = null;

					if (existingRep) {
						const isIdentical =
							existingRep.horas === item.hours &&
							existingRep.horas_especiales === item.specialHours &&
							existingRep.estudios === item.studies &&
							(existingRep.notas || "") === item.notes;

						if (isIdentical) {
							safetyAlert = "identical";
						} else {
							// If DB has actual values but CSV is blank (0 hours, 0 studies)
							const isDbActive =
								(existingRep.horas || 0) > 0 || (existingRep.estudios || 0) > 0;
							const isCsvBlank = item.hours === 0 && item.studies === 0;

							if (isDbActive && isCsvBlank) {
								safetyAlert = "risk_blank_overwrite";
							} else {
								safetyAlert = "different_overwrite";
							}

							dbDetail = {
								horas: existingRep.horas || 0,
								horas_especiales: existingRep.horas_especiales || 0,
								estudios: existingRep.estudios || 0,
								notas: existingRep.notas || "",
							};
						}
					}

					mappedRecords.push({
						originalIndex: item.originalIndex,
						name: exactDbName, // use exact match from database
						month: item.rawMonth || "Formato mes inválido",
						hours: item.hours,
						specialHours: item.specialHours,
						studies: item.studies,
						notes: item.notes,
						isNew,
						isValid,
						safetyAlert,
						dbDetail,
					});
				});

				setParsedRecords(mappedRecords);
				setNewPublishersToCreate(Array.from(newNamesToCreate));
				setParseStats({
					total: rawParsed.records.length,
					valid: validCount,
					invalid: invalidCount,
					newPublishersCount: newNamesToCreate.size,
				});
			} catch (err: any) {
				console.error("Error processing CSV file:", err);
				setStatusMessage({
					text: `Error al leer CSV: ${err.message}`,
					type: "error",
				});
			}
		};
		reader.readAsText(file);
	};

	const processPubsCSVFile = async (file: File) => {
		if (!currentCongregation) return;
		setPubSelectedFile(file);
		setPubImportSuccess(null);
		setPubParsedRecords([]);

		const reader = new FileReader();
		reader.onload = async (event) => {
			const text = event.target?.result as string;
			if (!text) return;

			try {
				const rawParsed = parseCSV(text);
				if (rawParsed.records.length === 0) {
					setStatusMessage({
						text: "El archivo CSV está vacío o no tiene el formato correcto.",
						type: "error",
					});
					return;
				}

				const { data: dbPubs, error: dbErr } = await supabase
					.from("publicadores")
					.select("*")
					.eq("congregation_id", currentCongregation.id);

				if (dbErr) throw dbErr;

				// Set of normalized names in database
				const existingNames = new Set(
					(dbPubs || []).map((p: any) => normalizeName(p.nombre)),
				);
				const dbPubMap = new Map<string, string>();
				const dbPubDataMap = new Map<string, any>();
				(dbPubs || []).forEach((p: any) => {
					dbPubMap.set(normalizeName(p.nombre), p.nombre);
					dbPubDataMap.set(normalizeName(p.nombre), p);
				});

				// Also get roles to compare
				const { data: allGroups } = await supabase
					.from("grupos")
					.select("*")
					.eq("congregation_id", currentCongregation.id);
				const { data: allMembers } = await supabase
					.from("miembros_grupo")
					.select("*")
					.in(
						"grupo_id",
						(allGroups || []).map((g) => g.id),
					);
				const dbRolesMap = new Map<string, string>();
				(allMembers || []).forEach((m: any) => {
					dbRolesMap.set(normalizeName(m.publicador_nombre), m.rol || "");
				});

				const mappedRecords: any[] = [];
				const newNamesToCreate = new Set<string>();
				let validCount = 0;
				let invalidCount = 0;

				rawParsed.records.forEach((rec, idx) => {
					const name = getMappedValue(rec, [
						"nombre",
						"publicador_nombre",
						"publicador",
						"name",
						"publisher",
					]);
					const nombreCompleto = getMappedValue(rec, [
						"nombre completo",
						"nombre_completo",
						"nombrecompleto",
						"nombres completos",
						"nombres_completos",
						"nombrescompletos",
						"full name",
						"fullname",
					]) || "";
					const genero = getMappedValue(rec, [
						"género",
						"genero",
						"gender",
						"sexo",
					]);
					const fechaNac = parseDateToYMD(
						getMappedValue(rec, [
							"fecha de nacimiento",
							"fecha nacimiento",
							"nacimiento",
							"birth date",
							"dob",
						]),
					);
					const fechaBau = parseDateToYMD(
						getMappedValue(rec, [
							"fecha de bautismo",
							"fecha bautismo",
							"bautismo",
							"baptism date",
						]),
					);
					const esperanza = getMappedValue(rec, ["esperanza", "hope"]);
					const anciano = getBooleanYesNo(
						getMappedValue(rec, ["anciano", "elder"]),
					);
					const siervo = getBooleanYesNo(
						getMappedValue(rec, [
							"siervo ministerial",
							"siervo",
							"ministerial servant",
						]),
					);
					const precReg = getBooleanYesNo(
						getMappedValue(rec, [
							"precursor regular",
							"regular pioneer",
							"prec reg",
						]),
					);
					const precEsp = getBooleanYesNo(
						getMappedValue(rec, ["precursor especial", "special pioneer"]),
					);
					const misionero = getBooleanYesNo(
						getMappedValue(rec, ["misionero", "missionary"]),
					);
					const fnPrec = parseS21Month(
						getMappedValue(rec, [
							"inicio precursor",
							"inicio de precursor",
							"pioneer start",
						]),
					);
					const inicioPrec = fnPrec || "";

					const fechaNomb = parseDateToYMD(
						getMappedValue(rec, [
							"fecha nombramiento",
							"fecha de nombramiento",
							"nombramiento",
						]),
					);

					const direccion = getMappedValue(rec, [
						"direccion",
						"dirección",
						"address",
						"domicilio",
					]) || "";

					const telefonoPersonal = getMappedValue(rec, [
						"telefono personal",
						"teléfono personal",
						"telefono",
						"teléfono",
						"personal phone",
						"phone",
						"celular",
					]) || "";

					const contactoEmergencia = getMappedValue(rec, [
						"contacto de emergencia",
						"contacto emergencia",
						"emergencia",
						"emergency contact",
						"emergency",
					]) || "";

					if (!name) return;

					const cleanName = name.trim();
					const normalized = normalizeName(cleanName);

					let exactDbName = dbPubMap.get(normalized) || cleanName;
					let isNew = !existingNames.has(normalized);
					if (isNew && cleanName) newNamesToCreate.add(cleanName);

					const isValid = !!cleanName;
					if (isValid) validCount++;
					else invalidCount++;

					let safetyAlert:
						| "none"
						| "identical"
						| "different_overwrite"
						| "risk_blank_overwrite" = "none";
					let dbDetail = null;

					if (!isNew) {
						const existingPub = dbPubDataMap.get(normalized);
						const existingRol = dbRolesMap.get(normalized) || "";

						const isIdentical =
							(existingPub?.nombre_completo || "") === nombreCompleto &&
							(existingPub?.fecha_nacimiento || "") === fechaNac &&
							(existingPub?.fecha_bautismo || "") === fechaBau &&
							(existingPub?.genero || "") === genero &&
							(existingPub?.esperanza || "Otras ovejas") ===
								(esperanza || "Otras ovejas") &&
							(existingPub?.inicio_precursor_mes || "") === inicioPrec &&
							(existingPub?.fecha_nombramiento || "") === fechaNomb &&
							(existingPub?.direccion || "") === direccion &&
							(existingPub?.telefono_personal || "") === telefonoPersonal &&
							(existingPub?.contacto_emergencia || "") === contactoEmergencia &&
							existingRol.includes("Anciano") === anciano &&
							existingRol.includes("Siervo ministerial") === siervo &&
							existingRol.includes("Precursor Regular") === precReg &&
							existingRol.includes("Precursor Especial") === precEsp &&
							existingRol.includes("Misionero") === misionero;

						if (isIdentical) {
							safetyAlert = "identical";
						} else {
							if (
								(existingPub?.fecha_nacimiento ||
									existingPub?.fecha_bautismo) &&
								!fechaNac &&
								!fechaBau
							) {
								safetyAlert = "risk_blank_overwrite";
							} else {
								safetyAlert = "different_overwrite";
							}
						}
					}

					mappedRecords.push({
						originalIndex: idx + 2,
						name: exactDbName,
						nombreCompleto,
						genero,
						fechaNac,
						fechaBau,
						esperanza: esperanza || "Otras ovejas",
						anciano,
						siervo,
						precReg,
						precEsp,
						misionero,
						inicioPrec,
						fechaNomb,
						direccion,
						telefonoPersonal,
						contactoEmergencia,
						isNew,
						isValid,
						safetyAlert,
					});
				});

				setPubParsedRecords(mappedRecords);
				setNewPubsToCreate(Array.from(newNamesToCreate));
				setPubParseStats({
					total: rawParsed.records.length,
					valid: validCount,
					invalid: invalidCount,
					newPublishersCount: newNamesToCreate.size,
				});
			} catch (err: any) {
				console.error("Error processing Pub CSV file:", err);
				setStatusMessage({
					text: `Error al leer CSV: ${err.message}`,
					type: "error",
				});
			}
		};
		reader.readAsText(file);
	};

	const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
		const file = e.target.files?.[0];
		if (!file) return;
		processCSVFile(file);
	};

	const handleDragOver = (e: React.DragEvent) => {
		e.preventDefault();
	};

	const handleDrop = (e: React.DragEvent) => {
		e.preventDefault();
		const file = e.dataTransfer.files?.[0];
		if (file) {
			processCSVFile(file);
		}
	};

	const handleImportConfirm = async () => {
		if (!currentCongregation || parsedRecords.length === 0) return;
		setIsImporting(true);
		setImportProgress({ current: 0, total: parsedRecords.length });

		try {
			let createdPubsCount = 0;
			let successCount = 0;
			let errorCount = 0;
			let skippedCount = 0;

			if (autoCreatePublishers && newPublishersToCreate.length > 0) {
				for (const name of newPublishersToCreate) {
					const { data: existing } = await supabase
						.from("publicadores")
						.select("id")
						.eq("nombre", name)
						.eq("congregation_id", currentCongregation.id)
						.maybeSingle();

					if (!existing) {
						const { error: insErr } = await supabase
							.from("publicadores")
							.insert([
								{
									nombre: name,
									congregation_id: currentCongregation.id,
								},
							]);
						if (!insErr) {
							createdPubsCount++;
						}
					}
				}
			}

			for (let i = 0; i < parsedRecords.length; i++) {
				const row = parsedRecords[i];
				if (!row.isValid) {
					errorCount++;
					continue;
				}

				// Apply safety protection limits
				if (
					safeImportMode === "safe" &&
					row.safetyAlert === "risk_blank_overwrite"
				) {
					skippedCount++;
					continue;
				}

				if (
					safeImportMode === "skip" &&
					(row.safetyAlert === "different_overwrite" ||
						row.safetyAlert === "risk_blank_overwrite")
				) {
					skippedCount++;
					continue;
				}

				try {
					const { data: existingReport, error: fetchErr } = await supabase
						.from("informes_ministerio")
						.select("id")
						.eq("publicador_nombre", row.name)
						.eq("mes", row.month)
						.eq("congregation_id", currentCongregation.id)
						.maybeSingle();

					if (fetchErr) throw fetchErr;

					const reportData = {
						publicador_nombre: row.name,
						mes: row.month,
						horas: row.hours,
						horas_especiales: row.specialHours,
						estudios: row.studies,
						notas: row.notes,
						congregation_id: currentCongregation.id,
					};

					let query;
					if (existingReport) {
						query = supabase
							.from("informes_ministerio")
							.update(reportData)
							.eq("id", existingReport.id);
					} else {
						query = supabase.from("informes_ministerio").insert([reportData]);
					}

					const { error: saveErr } = await query;
					if (saveErr) throw saveErr;

					successCount++;
				} catch (rowErr) {
					console.error(`Error importing row ${row.originalIndex}:`, rowErr);
					errorCount++;
				}

				setImportProgress({ current: i + 1, total: parsedRecords.length });
			}

			let msg = `¡Importación completada! Se procesaron ${parsedRecords.length} filas: ${successCount} guardadas con éxito.`;
			if (skippedCount > 0) {
				msg += ` Se omitieron ${skippedCount} informes para proteger tus datos de la base de datos de ser borrados/sobreescritos.`;
			}
			if (createdPubsCount > 0) {
				msg += ` Se crearon ${createdPubsCount} nuevos publicadores asignados a la congregación.`;
			}
			if (errorCount > 0) {
				msg += ` Se encontraron ${errorCount} errores.`;
			}

			setImportSuccess(msg);
			setParsedRecords([]);
			setSelectedFile(null);
		} catch (err: any) {
			console.error("Error during batch import:", err);
			setStatusMessage({
				text: `Error en importación total: ${err.message}`,
				type: "error",
			});
		} finally {
			setIsImporting(false);
		}
	};

	const handleImportPubsConfirm = async () => {
		if (!currentCongregation || pubParsedRecords.length === 0) return;

		setPubIsImporting(true);
		setPubImportProgress({ current: 0, total: pubParsedRecords.length });

		let successCount = 0;
		let createdPubsCount = 0;
		let errorCount = 0;
		let skippedCount = 0;

		try {
			// Check newly created Publishers
			if (newPubsToCreate.length > 0) {
				for (const name of newPubsToCreate) {
					const { data: existing } = await supabase
						.from("publicadores")
						.select("id")
						.eq("nombre", name)
						.eq("congregation_id", currentCongregation.id)
						.maybeSingle();

					if (!existing) {
						const correspondingRecord = pubParsedRecords.find(
							(r) => r.name.trim().toLowerCase() === name.trim().toLowerCase()
						);
						const nombreCompletoVal = correspondingRecord?.nombreCompleto || null;

						const { error: insErr } = await supabase
							.from("publicadores")
							.insert([
								{
									nombre: name,
									nombre_completo: nombreCompletoVal,
									congregation_id: currentCongregation.id,
								},
							]);
						if (!insErr) {
							createdPubsCount++;
						}
					}
				}
			}

			// Get groups to fetch roles correctly later
			const { data: allGroups } = await supabase
				.from("grupos")
				.select("*")
				.eq("congregation_id", currentCongregation.id);
			const { data: allMembers } = await supabase
				.from("miembros_grupo")
				.select("*")
				.in(
					"grupo_id",
					(allGroups || []).map((g) => g.id),
				);
			const dbRolesMap = new Map<string, any>();
			(allMembers || []).forEach((m: any) => {
				dbRolesMap.set(normalizeName(m.publicador_nombre), m);
			});

			for (let i = 0; i < pubParsedRecords.length; i++) {
				const row = pubParsedRecords[i];
				if (!row.isValid) {
					errorCount++;
					continue;
				}

				if (
					pubSafeImportMode === "safe" &&
					row.safetyAlert === "risk_blank_overwrite"
				) {
					skippedCount++;
					continue;
				}

				if (
					pubSafeImportMode === "skip" &&
					(row.safetyAlert === "different_overwrite" ||
						row.safetyAlert === "risk_blank_overwrite")
				) {
					skippedCount++;
					continue;
				}

				try {
					// Prepare Publicadores update object
					const updateObj: any = {};
					if (row.genero && row.genero.trim() !== "")
						updateObj.genero = row.genero;
					if (row.nombreCompleto && row.nombreCompleto.trim() !== "")
						updateObj.nombre_completo = row.nombreCompleto;
					if (row.fechaNac && row.fechaNac.trim() !== "")
						updateObj.fecha_nacimiento = row.fechaNac;
					if (row.fechaBau && row.fechaBau.trim() !== "")
						updateObj.fecha_bautismo = row.fechaBau;
					if (row.esperanza && row.esperanza.trim() !== "")
						updateObj.esperanza = row.esperanza;
					if (row.inicioPrec && row.inicioPrec.trim() !== "")
						updateObj.inicio_precursor_mes = row.inicioPrec;
					if (row.fechaNomb && row.fechaNomb.trim() !== "")
						updateObj.fecha_nombramiento = row.fechaNomb;

					if (row.direccion !== undefined)
						updateObj.direccion = row.direccion;
					if (row.telefonoPersonal !== undefined)
						updateObj.telefono_personal = row.telefonoPersonal;
					if (row.contactoEmergencia !== undefined)
						updateObj.contacto_emergencia = row.contactoEmergencia;

					if (pubSafeImportMode === "overwrite") {
						// Include blanks if overwriting completely
						if (row.nombreCompleto === "") updateObj.nombre_completo = null;
						if (row.fechaNac === "") updateObj.fecha_nacimiento = null;
						if (row.fechaBau === "") updateObj.fecha_bautismo = null;
						if (row.inicioPrec === "") updateObj.inicio_precursor_mes = null;
						if (row.fechaNomb === "") updateObj.fecha_nombramiento = null;
						if (row.direccion === "") updateObj.direccion = null;
						if (row.telefonoPersonal === "") updateObj.telefono_personal = null;
						if (row.contactoEmergencia === "") updateObj.contacto_emergencia = null;
					}

					if (Object.keys(updateObj).length > 0) {
						await supabase
							.from("publicadores")
							.update(updateObj)
							.eq("nombre", row.name)
							.eq("congregation_id", currentCongregation.id);
					}

					// Prepare Roles update
					const currentMemberRow = dbRolesMap.get(normalizeName(row.name));
					if (currentMemberRow) {
						let rolesArr = (currentMemberRow.rol || "")
							.split(",")
							.map((r: string) => r.trim())
							.filter((r: string) => r);

						if (pubSafeImportMode === "overwrite") {
							rolesArr = rolesArr.filter(
								(r: string) =>
									![
										"Anciano",
										"Siervo ministerial",
										"Precursor Regular",
										"Precursor Especial",
										"Misionero",
									].includes(r),
							);
							if (row.anciano) rolesArr.push("Anciano");
							if (row.siervo) rolesArr.push("Siervo ministerial");
							if (row.precReg) rolesArr.push("Precursor Regular");
							if (row.precEsp) rolesArr.push("Precursor Especial");
							if (row.misionero) rolesArr.push("Misionero");
						} else {
							// safe or skip mode - just add missing, do NOT remove
							if (row.anciano && !rolesArr.includes("Anciano"))
								rolesArr.push("Anciano");
							if (row.siervo && !rolesArr.includes("Siervo ministerial"))
								rolesArr.push("Siervo ministerial");
							if (row.precReg && !rolesArr.includes("Precursor Regular"))
								rolesArr.push("Precursor Regular");
							if (row.precEsp && !rolesArr.includes("Precursor Especial"))
								rolesArr.push("Precursor Especial");
							if (row.misionero && !rolesArr.includes("Misionero"))
								rolesArr.push("Misionero");
						}

						const newRoleStr = rolesArr.join(", ");
						if (newRoleStr !== (currentMemberRow.rol || "")) {
							await supabase
								.from("miembros_grupo")
								.update({ rol: newRoleStr })
								.eq("id", currentMemberRow.id);
						}
					}

					successCount++;
				} catch (rowErr) {
					console.error(`Error importing row ${row.originalIndex}:`, rowErr);
					errorCount++;
				}

				setPubImportProgress({
					current: i + 1,
					total: pubParsedRecords.length,
				});
			}

			let msg = `¡Importación completada! Se procesaron ${pubParsedRecords.length} registros: ${successCount} actualizados con éxito.`;
			if (skippedCount > 0) {
				msg += ` Se omitieron ${skippedCount} actualizaciones por seguridad.`;
			}
			if (createdPubsCount > 0) {
				msg += ` Se crearon ${createdPubsCount} nuevos publicadores asignados a la congregación.`;
			}
			if (errorCount > 0) {
				msg += ` Se encontraron ${errorCount} errores.`;
			}

			setPubImportSuccess(msg);
			setPubParsedRecords([]);
			setPubSelectedFile(null);
		} catch (err: any) {
			console.error("Error during batch import:", err);
			setStatusMessage({
				text: `Error en importación total: ${err.message}`,
				type: "error",
			});
		} finally {
			setPubIsImporting(false);
		}
	};

	return (
		<div className="w-full max-w-6xl mx-auto px-3 sm:px-6 py-5 sm:py-7 space-y-6">
			{/* Page Header */}
			<div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
				<div className="flex items-center gap-3">
					<div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800/70 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
						<ShieldCheck className="w-5 h-5" />
					</div>
					<div>
						<h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white m-0">
							Copias de Seguridad e Importación Masiva
						</h1>
						<p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 m-0">
							Respalda la congregación en la nube (Supabase + Turso) o importa datos masivos por CSV.
						</p>
					</div>
				</div>

				{!isReadOnly && (
					<div className="flex flex-wrap items-center gap-2">
						<button
							type="button"
							onClick={handleCreateBackup}
							className="ds-btn-primary bg-emerald-600 hover:bg-emerald-700 text-xs sm:text-sm"
						>
							<CloudUpload className="w-4 h-4" />
							<span>Crear Copia en la Nube</span>
						</button>
						<button
							type="button"
							onClick={handleDownloadCurrent}
							className="ds-btn-secondary text-xs sm:text-sm text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800/70"
						>
							<Download className="w-4 h-4" />
							<span>Descargar JSON</span>
						</button>
						<button
							type="button"
							onClick={handleShareCurrent}
							className="ds-btn-secondary text-xs sm:text-sm text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-800/70"
						>
							<Share2 className="w-4 h-4" />
							<span>Compartir</span>
						</button>
					</div>
				)}
			</div>

			{statusMessage && (
				<div className={`px-4 py-3 rounded-xl border text-xs sm:text-sm font-semibold flex items-center gap-2.5 ${
					statusMessage.type === "success"
						? "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800/60 text-emerald-700 dark:text-emerald-300"
						: statusMessage.type === "error"
							? "bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800/60 text-rose-700 dark:text-rose-300"
							: "bg-blue-50 dark:bg-blue-950/40 border-blue-200 dark:border-blue-800/60 text-blue-700 dark:text-blue-300"
				}`}>
					{statusMessage.type === "success" ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertTriangle className="w-4 h-4 shrink-0" />}
					<span>{statusMessage.text}</span>
				</div>
			)}

			{/* Turso Mirror Status Card */}
			<div className="ds-card p-5 space-y-4 bg-blue-50/50 dark:bg-blue-950/20 border-blue-200 dark:border-blue-900/60">
				<div className="flex flex-wrap items-center justify-between gap-3">
					<div className="flex items-center gap-3">
						<div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0">
							<Server className="w-5 h-5" />
						</div>
						<div>
							<h2 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white m-0">
								Respaldo Espejo en Base de Datos Turso LibSQL
							</h2>
							<p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 m-0 mt-0.5">
								Estado del servicio: Operativo y Activo
							</p>
						</div>
					</div>

					{!isReadOnly && (
						<button
							type="button"
							onClick={handleSyncToTurso}
							disabled={isSyncingTurso || loading}
							className="ds-btn-primary text-xs sm:text-sm"
						>
							<RefreshCw className={`w-4 h-4 ${isSyncingTurso ? "animate-spin" : ""}`} />
							<span>{isSyncingTurso ? "Sincronizando..." : "Sincronizar Historial a Turso"}</span>
						</button>
					)}
				</div>

				<div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3.5 space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
					<div className="font-mono break-all">
						<strong className="text-slate-900 dark:text-white">URL LibSQL:</strong>{" "}
						libsql://congregacion-15-de-julio-15dejulio.aws-us-east-1.turso.io
					</div>
					<div className="font-mono break-all">
						<strong className="text-slate-900 dark:text-white">API Token:</strong>{" "}
						eyJhbGciOiJFZERTQSIsInR5cCI6IkpXVCJ9...kp_b_ [Configurado]
					</div>
					<div className="border-t border-slate-100 dark:border-slate-800 pt-2 mt-2 text-blue-700 dark:text-blue-300 leading-relaxed">
						<strong>¿Cómo funciona el espejo?</strong> Al crear una copia en la nube, se guarda en Supabase y simultáneamente se replica en Turso. Puedes restaurar desde cualquiera de los dos repositorios.
					</div>
				</div>
			</div>

			{/* Two History Columns */}
			<div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
				{/* SUPABASE PANEL */}
				<div className="ds-card p-5 space-y-4">
					<div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
						<h2 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white m-0 flex items-center gap-2">
							<Cloud className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
							<span>Historial en Supabase</span>
						</h2>
						<span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 tabular-nums">
							{backups.length} copias
						</span>
					</div>

					{loading ? (
						<div className="py-8 flex items-center justify-center gap-2 text-xs text-slate-500 dark:text-slate-400">
							<Loader2 className="w-4 h-4 animate-spin" />
							<span>Cargando copias...</span>
						</div>
					) : backups.length === 0 ? (
						<div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400 space-y-2">
							<Box className="w-7 h-7 mx-auto text-slate-300 dark:text-slate-600" />
							<p className="m-0">Sin copias en Supabase.</p>
						</div>
					) : (
						<ul className="list-none p-0 m-0 max-h-[400px] overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
							{backups.map((backup, idx) => (
								<li key={backup.id || `backup-${idx}`} className="py-3 flex items-center justify-between gap-3">
									<div className="min-w-0 flex-1">
										<h3 className="text-sm font-semibold text-slate-800 dark:text-slate-100 m-0 truncate" title={backup.description}>
											{backup.description}
										</h3>
										<div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1 mt-0.5">
											<Clock className="w-3 h-3 shrink-0" />
											<span>{new Date(backup.created_at).toLocaleString()}</span>
										</div>
									</div>
									{!isReadOnly && (
										<div className="flex items-center gap-1.5 shrink-0">
											<button
												type="button"
												onClick={() => handleRestoreBackup(backup.id, "supabase")}
												disabled={restoringId !== null}
												className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
											>
												<RotateCcw className="w-3 h-3" />
												<span>Restaurar</span>
											</button>
											<button
												type="button"
												onClick={() => handleDeleteBackup(backup.id, "supabase")}
												disabled={restoringId !== null}
												className="p-1.5 rounded-lg border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 cursor-pointer disabled:opacity-50"
												title="Eliminar copia"
											>
												<Trash2 className="w-3.5 h-3.5" />
											</button>
										</div>
									)}
								</li>
							))}
						</ul>
					)}
				</div>

				{/* TURSO PANEL */}
				<div className="ds-card p-5 space-y-4">
					<div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
						<h2 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white m-0 flex items-center gap-2">
							<Server className="w-4 h-4 text-blue-600 dark:text-blue-400" />
							<span>Espejo en Turso</span>
						</h2>
						<span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 tabular-nums">
							{tursoBackups.length} copias
						</span>
					</div>

					{loading ? (
						<div className="py-8 flex items-center justify-center gap-2 text-xs text-slate-500 dark:text-slate-400">
							<Loader2 className="w-4 h-4 animate-spin" />
							<span>Cargando copias espejo...</span>
						</div>
					) : tursoStatus === "error" ? (
						<div className="py-10 text-center text-xs text-rose-600 dark:text-rose-400 space-y-2">
							<AlertTriangle className="w-7 h-7 mx-auto" />
							<p className="m-0">Fallo al conectar con Turso LibSQL. Confirma las credenciales.</p>
						</div>
					) : tursoBackups.length === 0 ? (
						<div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400 space-y-2">
							<FolderOpen className="w-7 h-7 mx-auto text-slate-300 dark:text-slate-600" />
							<p className="m-0">No hay copias guardadas en Turso.</p>
							{!isReadOnly && (
								<button
									type="button"
									onClick={handleSyncToTurso}
									disabled={isSyncingTurso}
									className="ds-btn-secondary py-1.5 px-3 text-xs text-blue-600 dark:text-blue-400"
								>
									Sincronizar espejo ahora
								</button>
							)}
						</div>
					) : (
						<ul className="list-none p-0 m-0 max-h-[400px] overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
							{tursoBackups.map((bk, idx) => (
								<li key={bk.id || `turso-backup-${idx}`} className="py-3 flex items-center justify-between gap-3">
									<div className="min-w-0 flex-1">
										<h3 className="text-sm font-semibold text-slate-800 dark:text-slate-100 m-0 truncate" title={bk.description}>
											{bk.description}
										</h3>
										<div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1 mt-0.5">
											<Clock className="w-3 h-3 shrink-0" />
											<span>{new Date(bk.created_at).toLocaleString()}</span>
										</div>
									</div>
									{!isReadOnly && (
										<div className="flex items-center gap-1.5 shrink-0">
											<button
												type="button"
												onClick={() => handleRestoreBackup(bk.id, "turso")}
												disabled={restoringId !== null}
												className="px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
											>
												<RotateCcw className="w-3 h-3" />
												<span>Restaurar</span>
											</button>
											<button
												type="button"
												onClick={() => handleDeleteBackup(bk.id, "turso")}
												disabled={restoringId !== null}
												className="p-1.5 rounded-lg border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 cursor-pointer disabled:opacity-50"
												title="Eliminar copia"
											>
												<Trash2 className="w-3.5 h-3.5" />
											</button>
										</div>
									)}
								</li>
							))}
						</ul>
					)}
				</div>
			</div>

			{/* Bulk CSV Import/Export */}
			<div className="ds-card p-5 sm:p-6 space-y-5">
				<div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
					<h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white m-0 flex items-center gap-2">
						<FileSpreadsheet className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
						<span>Importación y Exportación Masiva (Excel / CSV)</span>
					</h2>

					<div className="flex flex-wrap items-center gap-2">
						<div className="inline-flex bg-slate-100 dark:bg-slate-800 p-1 rounded-xl border border-slate-200 dark:border-slate-700">
							<button
								type="button"
								onClick={() => setActiveImportTab("reports")}
								className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-all ${
									activeImportTab === "reports"
										? "bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-sm"
										: "text-slate-500 dark:text-slate-400"
								}`}
							>
								<FileText className="w-3.5 h-3.5" />
								<span>Informes</span>
							</button>
							<button
								type="button"
								onClick={() => setActiveImportTab("publishers")}
								className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-all ${
									activeImportTab === "publishers"
										? "bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-sm"
										: "text-slate-500 dark:text-slate-400"
								}`}
							>
								<Users className="w-3.5 h-3.5" />
								<span>Publicadores (S-21)</span>
							</button>
						</div>

						<button
							type="button"
							onClick={() => setShowDocs(!showDocs)}
							className="ds-btn-secondary py-1.5 px-3 text-xs"
						>
							{showDocs ? <ChevronUp className="w-3.5 h-3.5" /> : <HelpCircle className="w-3.5 h-3.5" />}
							<span>{showDocs ? "Ocultar Ayuda" : "Instrucciones"}</span>
						</button>
					</div>
				</div>

				{activeImportTab === "reports" && (
					<div className="space-y-5">
						{showDocs && (
							<div className="rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 p-4 text-xs sm:text-sm text-emerald-900 dark:text-emerald-200 space-y-2">
								<h4 className="font-bold m-0 flex items-center gap-2 text-emerald-800 dark:text-emerald-300">
									<Lightbulb className="w-4 h-4" />
									<span>Instrucciones rápidas para importar Excel en CSV</span>
								</h4>
								<ol className="pl-5 m-0 space-y-1.5 text-xs sm:text-sm">
									<li>
										<strong>Conversión a CSV:</strong> En Excel ve a <em>Archivo → Guardar como</em> y elige <strong>CSV (delimitado por comas) (*.csv)</strong>.
									</li>
									<li>
										<strong>Columnas admitidas:</strong>{" "}
										{["Nombre", "Mes", "Horas", "Horas Especiales", "Estudios", "Notas"].map(col => (
											<code key={col} className="mx-0.5 px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-900/70 font-mono text-[11px]">{col}</code>
										))}
									</li>
									<li>
										<strong>Formato de Mes Flexible:</strong> Usa <code className="font-mono">AAAA-MM</code> (ej. 2026-03), <code className="font-mono">Marzo 2026</code> o <code className="font-mono">03/2026</code>.
									</li>
									<li>
										<strong>Multi-Mes:</strong> Consolida varios meses en un solo CSV maestro para importarlos en una sola operación.
									</li>
								</ol>
							</div>
						)}

						<div className="grid grid-cols-1 md:grid-cols-2 gap-5">
							<div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 flex flex-col justify-between gap-4">
								<div className="space-y-3">
									<h3 className="m-0 text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
										<Download className="w-4 h-4 text-blue-600 dark:text-blue-400" />
										<span>1. Descargar Datos y Plantilla del Mes</span>
									</h3>
									<p className="text-xs text-slate-600 dark:text-slate-400 m-0 leading-relaxed">
										Descarga un CSV pre-rellenado con los publicadores actuales y las horas ya registradas del mes seleccionado.
									</p>
									<div>
										<label className="ds-label">Selecciona el mes</label>
										<input
											type="month"
											value={templateMonth}
											onChange={(e) => setTemplateMonth(e.target.value)}
											className="ds-input max-w-[210px]"
										/>
									</div>
								</div>
								<button
									type="button"
									onClick={handleDownloadTemplate}
									className="ds-btn-secondary w-full text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800/70"
								>
									<FileSpreadsheet className="w-4 h-4" />
									<span>Descargar Plantilla Prefiltrada</span>
								</button>
							</div>

							<div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 flex flex-col justify-between gap-3">
								<div className="space-y-3">
									<h3 className="m-0 text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
										<Upload className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
										<span>2. Cargar Archivo de Informes (CSV)</span>
									</h3>
									<p className="text-xs text-slate-600 dark:text-slate-400 m-0 leading-relaxed">
										Selecciona o arrastra el archivo CSV para previsualizar las filas antes de guardar en la base de datos.
									</p>

									<div
										onDragOver={handleDragOver}
										onDrop={handleDrop}
										onClick={() => document.getElementById("csv-file-input")?.click()}
										className="border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-blue-500 dark:hover:border-blue-500 rounded-xl p-5 text-center bg-white dark:bg-slate-900 cursor-pointer transition-colors space-y-1.5"
									>
										<input
											id="csv-file-input"
											type="file"
											accept=".csv"
											onChange={handleFileChange}
											className="hidden"
										/>
										<FileSpreadsheet className="w-7 h-7 text-slate-400 mx-auto" />
										<p className="m-0 text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-200">
											{selectedFile ? selectedFile.name : "Arrastra tu CSV aquí o haz clic para buscar"}
										</p>
										<p className="m-0 text-[11px] text-slate-400 dark:text-slate-500">Solo archivos .csv guardados desde Excel</p>
									</div>

									<label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
										<input
											type="checkbox"
											checked={autoCreatePublishers}
											onChange={(e) => setAutoCreatePublishers(e.target.checked)}
											className="w-4 h-4 accent-emerald-600 rounded"
										/>
										<span><strong>Crear publicadores automáticamente</strong> si no existen</span>
									</label>
								</div>
							</div>
						</div>

						{importSuccess && (
							<div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 text-emerald-700 dark:text-emerald-300 text-xs sm:text-sm font-semibold flex items-center gap-2">
								<CheckCircle2 className="w-4 h-4 shrink-0" />
								<span>{importSuccess}</span>
							</div>
						)}

						{parsedRecords.length > 0 && parseStats && (
							<div className="border-t border-slate-200 dark:border-slate-800 pt-5 space-y-4">
								<div className="flex flex-wrap items-center justify-between gap-2">
									<h4 className="m-0 text-sm sm:text-base font-bold text-slate-900 dark:text-white tabular-nums">
										Previsualización de Datos ({parseStats.valid} listos de {parseStats.total} totales)
									</h4>
									{parseStats.newPublishersCount > 0 && (
										<span className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
											Detectados {parseStats.newPublishersCount} publicadores nuevos
										</span>
									)}
								</div>

								<div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/80 space-y-3">
									<h5 className="m-0 text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-200 flex items-center gap-2">
										<SlidersHorizontal className="w-4 h-4 text-slate-500" />
										<span>Seguridad contra pérdidas de datos</span>
									</h5>

									<div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
										<label className={`flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer transition-colors ${
											safeImportMode === "safe"
												? "bg-blue-50 dark:bg-blue-950/40 border-blue-400 dark:border-blue-700"
												: "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700"
										}`}>
											<input
												type="radio"
												name="safeImportMode"
												value="safe"
												checked={safeImportMode === "safe"}
												onChange={() => setSafeImportMode("safe")}
												className="mt-0.5 accent-blue-600"
											/>
											<div>
												<strong className="text-blue-900 dark:text-blue-300 block mb-0.5">Modo Seguro (Recomendado)</strong>
												<span className="text-slate-500 dark:text-slate-400">
													Conserva datos existentes si el CSV trae valores en 0 para evitar borrados accidentales.
												</span>
											</div>
										</label>

										<label className={`flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer transition-colors ${
											safeImportMode === "overwrite"
												? "bg-amber-50 dark:bg-amber-950/40 border-amber-400 dark:border-amber-700"
												: "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700"
										}`}>
											<input
												type="radio"
												name="safeImportMode"
												value="overwrite"
												checked={safeImportMode === "overwrite"}
												onChange={() => setSafeImportMode("overwrite")}
												className="mt-0.5 accent-amber-600"
											/>
											<div>
												<strong className="text-amber-900 dark:text-amber-300 block mb-0.5">Sobrescribir Todo</strong>
												<span className="text-slate-500 dark:text-slate-400">
													Reemplaza siempre con la información del CSV, incluyendo ceros o notas vacías.
												</span>
											</div>
										</label>

										<label className={`flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer transition-colors ${
											safeImportMode === "skip"
												? "bg-slate-100 dark:bg-slate-800 border-slate-400 dark:border-slate-600"
												: "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700"
										}`}>
											<input
												type="radio"
												name="safeImportMode"
												value="skip"
												checked={safeImportMode === "skip"}
												onChange={() => setSafeImportMode("skip")}
												className="mt-0.5 accent-slate-600"
											/>
											<div>
												<strong className="text-slate-900 dark:text-slate-200 block mb-0.5">Solo Meses Vacíos</strong>
												<span className="text-slate-500 dark:text-slate-400">
													Omitir publicadores que ya tengan cualquier informe guardado en ese mes.
												</span>
											</div>
										</label>
									</div>
								</div>

								{safeImportMode === "safe" &&
									parsedRecords.filter((r) => r.safetyAlert === "risk_blank_overwrite").length > 0 && (
										<div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800/60 text-xs text-blue-800 dark:text-blue-300 flex items-center gap-2.5">
											<ShieldCheck className="w-4 h-4 shrink-0 text-blue-600 dark:text-blue-400" />
											<span>
												<strong>Protección Activa ({parsedRecords.filter((r) => r.safetyAlert === "risk_blank_overwrite").length} filas):</strong>{" "}
												No se sobrescribirán registros con horas guardadas si el CSV viene en 0.
											</span>
										</div>
									)}

								{safeImportMode === "skip" &&
									parsedRecords.filter((r) => r.safetyAlert === "risk_blank_overwrite" || r.safetyAlert === "different_overwrite").length > 0 && (
										<div className="p-3 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-300 flex items-center gap-2.5">
											<Ban className="w-4 h-4 shrink-0" />
											<span>
												Se omitirán {parsedRecords.filter((r) => r.safetyAlert === "risk_blank_overwrite" || r.safetyAlert === "different_overwrite").length} informes que ya existen en la base de datos.
											</span>
										</div>
									)}

								{autoCreatePublishers && newPublishersToCreate.length > 0 && (
									<div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 text-xs text-amber-900 dark:text-amber-300 space-y-1.5">
										<strong>Publicadores nuevos que se crearán automáticamente:</strong>
										<div className="flex flex-wrap gap-1.5">
											{newPublishersToCreate.map((name, idx) => (
												<span key={`new-pub-${idx}`} className="px-2 py-0.5 rounded bg-amber-100 dark:bg-amber-900/60 border border-amber-300 dark:border-amber-700 font-semibold">
													{name}
												</span>
											))}
										</div>
									</div>
								)}

								{!autoCreatePublishers && newPublishersToCreate.length > 0 && (
									<div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 text-xs text-rose-800 dark:text-rose-300 space-y-1.5">
										<div>
											<strong>Atención:</strong> Se encontraron {newPublishersToCreate.length} nombres que no coinciden exactamente con publicadores registrados. Activa <strong>"Crear publicadores automáticamente"</strong> o revisa los nombres:
										</div>
										<div className="flex flex-wrap gap-1.5">
											{newPublishersToCreate.map((name, idx) => (
												<span key={`new-pub-${idx}`} className="px-2 py-0.5 rounded bg-rose-100 dark:bg-rose-900/60 border border-rose-300 dark:border-rose-700 font-semibold">
													{name}
												</span>
											))}
										</div>
									</div>
								)}

								<div className="overflow-x-auto max-h-[320px] border border-slate-200 dark:border-slate-700 rounded-xl">
									<table className="w-full border-collapse text-xs text-left">
										<thead className="bg-slate-50 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 sticky top-0 text-slate-600 dark:text-slate-300">
											<tr>
												<th className="px-3 py-2.5 font-bold">Fila</th>
												<th className="px-3 py-2.5 font-bold">Publicador</th>
												<th className="px-3 py-2.5 font-bold">Mes</th>
												<th className="px-3 py-2.5 font-bold text-center">Horas</th>
												<th className="px-3 py-2.5 font-bold text-center">H. Esp</th>
												<th className="px-3 py-2.5 font-bold text-center">Estudios</th>
												<th className="px-3 py-2.5 font-bold">Notas</th>
												<th className="px-3 py-2.5 font-bold">Estado</th>
											</tr>
										</thead>
										<tbody className="divide-y divide-slate-100 dark:divide-slate-800">
											{parsedRecords.map((row, idx) => {
												let rowClass = "bg-white dark:bg-slate-900";
												if (!row.isValid) rowClass = "bg-rose-50/70 dark:bg-rose-950/30";
												else if (safeImportMode === "safe" && row.safetyAlert === "risk_blank_overwrite")
													rowClass = "bg-blue-50/70 dark:bg-blue-950/30";
												else if (safeImportMode === "skip" && (row.safetyAlert === "risk_blank_overwrite" || row.safetyAlert === "different_overwrite"))
													rowClass = "bg-slate-100/80 dark:bg-slate-800/50";
												else if (row.safetyAlert === "different_overwrite")
													rowClass = "bg-amber-50/70 dark:bg-amber-950/30";
												else if (row.isNew) rowClass = "bg-emerald-50/60 dark:bg-emerald-950/30";

												return (
													<tr key={`row-${idx}`} className={rowClass}>
														<td className="px-3 py-2 text-slate-500 dark:text-slate-400 tabular-nums">{row.originalIndex}</td>
														<td className={`px-3 py-2 text-slate-900 dark:text-white ${row.isNew ? "font-bold" : ""}`}>
															{row.name}{" "}
															{row.isNew && (
																<span className="ml-1 px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-900 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold">NUEVO</span>
															)}
														</td>
														<td className="px-3 py-2 text-slate-700 dark:text-slate-300 tabular-nums">{row.month}</td>
														<td className="px-3 py-2 text-center text-slate-900 dark:text-white tabular-nums">{row.hours}</td>
														<td className="px-3 py-2 text-center text-slate-900 dark:text-white tabular-nums">{row.specialHours || 0}</td>
														<td className="px-3 py-2 text-center text-slate-900 dark:text-white tabular-nums">{row.studies || 0}</td>
														<td className="px-3 py-2 text-slate-500 dark:text-slate-400 max-w-[160px] truncate" title={row.notes}>{row.notes}</td>
														<td className="px-3 py-2">
															{!row.isValid ? (
																<span className="text-rose-600 dark:text-rose-400 font-bold inline-flex items-center gap-1">
																	<AlertTriangle className="w-3.5 h-3.5" /> Inválido
																</span>
															) : safeImportMode === "safe" && row.safetyAlert === "risk_blank_overwrite" ? (
																<span className="text-blue-600 dark:text-blue-400 font-bold inline-flex items-center gap-1" title={`La DB ya tiene H: ${row.dbDetail?.horas}, Est: ${row.dbDetail?.estudios}.`}>
																	<ShieldCheck className="w-3.5 h-3.5" /> DB Protegida
																</span>
															) : safeImportMode === "skip" && (row.safetyAlert === "risk_blank_overwrite" || row.safetyAlert === "different_overwrite") ? (
																<span className="text-slate-500 dark:text-slate-400 font-bold inline-flex items-center gap-1">
																	<Ban className="w-3.5 h-3.5" /> Se Omitirá
																</span>
															) : row.safetyAlert === "different_overwrite" ? (
																<span className="text-amber-600 dark:text-amber-400 font-bold inline-flex items-center gap-1">
																	<RefreshCw className="w-3.5 h-3.5" /> Reemplazará ({row.dbDetail?.horas}h ➔ {row.hours}h)
																</span>
															) : row.safetyAlert === "identical" ? (
																<span className="text-slate-500 dark:text-slate-400 inline-flex items-center gap-1">
																	<Equal className="w-3.5 h-3.5" /> Idéntico
																</span>
															) : row.isNew ? (
																<span className="text-emerald-600 dark:text-emerald-400 font-bold inline-flex items-center gap-1">
																	<Plus className="w-3.5 h-3.5" /> Creará Publicador
																</span>
															) : (
																<span className="text-blue-600 dark:text-blue-400 inline-flex items-center gap-1 font-semibold">
																	<Check className="w-3.5 h-3.5" /> Listo
																</span>
															)}
														</td>
													</tr>
												);
											})}
										</tbody>
									</table>
								</div>

								<div className="flex justify-end gap-2.5 pt-2">
									<button
										type="button"
										onClick={() => {
											setParsedRecords([]);
											setSelectedFile(null);
										}}
										className="ds-btn-secondary"
									>
										Cancelar
									</button>
									<button
										type="button"
										onClick={handleImportConfirm}
										disabled={isImporting || parseStats.valid === 0}
										className="ds-btn-primary bg-emerald-600 hover:bg-emerald-700"
									>
										{isImporting ? (
											<>
												<Loader2 className="w-4 h-4 animate-spin" />
												<span>Importando ({importProgress.current}/{importProgress.total})...</span>
											</>
										) : (
											<>
												<Upload className="w-4 h-4" />
												<span>Confirmar e Importar {parseStats.valid} Informes</span>
											</>
										)}
									</button>
								</div>
							</div>
						)}
					</div>
				)}

				{activeImportTab === "publishers" && (
					<div className="space-y-5">
						<div className="grid grid-cols-1 md:grid-cols-2 gap-5">
							<div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 flex flex-col justify-between gap-4">
								<div className="space-y-2">
									<h3 className="m-0 text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
										<Download className="w-4 h-4 text-blue-600 dark:text-blue-400" />
										<span>1. Descargar Plantilla S-21</span>
									</h3>
									<p className="text-xs text-slate-600 dark:text-slate-400 m-0 leading-relaxed">
										Descarga un CSV con todos los publicadores y su información personal o privilegios (Anciano, Precursor, etc.) para editar y volver a subir.
									</p>
								</div>
								<button
									type="button"
									onClick={handleDownloadPubTemplate}
									className="ds-btn-secondary w-full text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800/70"
								>
									<FileSpreadsheet className="w-4 h-4" />
									<span>Descargar Datos Mapeados (S-21)</span>
								</button>
							</div>

							<div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 flex flex-col justify-between gap-3">
								<div className="space-y-2">
									<h3 className="m-0 text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
										<Upload className="w-4 h-4 text-amber-600 dark:text-amber-400" />
										<span>2. Subir Archivo S-21 Lleno (CSV)</span>
									</h3>
									<p className="text-xs text-slate-600 dark:text-slate-400 m-0 leading-relaxed">
										Sube el archivo CSV con los datos personales modificados o nuevos miembros para cargarlos a la congregación.
									</p>
								</div>
								<div className="space-y-2">
									{pubSelectedFile && (
										<div className="text-xs text-emerald-700 dark:text-emerald-400 font-bold flex items-center gap-1.5">
											<CheckCircle2 className="w-4 h-4" />
											<span>Archivo cargado: {pubSelectedFile.name}</span>
										</div>
									)}
									<label className="w-full py-2.5 px-4 rounded-xl border-2 border-dashed border-amber-400 dark:border-amber-700 bg-amber-50/70 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300 text-xs sm:text-sm font-bold flex items-center justify-center gap-2 cursor-pointer hover:bg-amber-100/70 dark:hover:bg-amber-950/50 transition-colors">
										<FolderOpen className="w-4 h-4" />
										<span>Seleccionar Archivo CSV S-21</span>
										<input
											type="file"
											accept=".csv"
											onChange={(e) => {
												const f = e.target.files?.[0];
												if (f) processPubsCSVFile(f);
												e.target.value = "";
											}}
											className="hidden"
										/>
									</label>
								</div>
							</div>
						</div>

						{pubImportSuccess && (
							<div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 text-emerald-700 dark:text-emerald-300 text-xs sm:text-sm font-semibold flex items-center gap-2">
								<CheckCircle2 className="w-4 h-4 shrink-0" />
								<span>{pubImportSuccess}</span>
							</div>
						)}

						{pubParsedRecords && pubParsedRecords.length > 0 && pubParseStats && (
							<div className="border-t border-slate-200 dark:border-slate-800 pt-5 space-y-4">
								<div className="flex flex-wrap items-center justify-between gap-2">
									<h3 className="m-0 text-sm sm:text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
										<Users className="w-4 h-4 text-blue-600 dark:text-blue-400" />
										<span>Vista Previa de Publicadores</span>
									</h3>

									<div className="flex flex-wrap gap-2 text-xs tabular-nums">
										<span className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold">Total: {pubParseStats.total}</span>
										<span className="px-2.5 py-1 rounded-lg bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 font-bold">Válidos: {pubParseStats.valid}</span>
										<span className="px-2.5 py-1 rounded-lg bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 font-bold">Inválidos: {pubParseStats.invalid}</span>
										{pubParseStats.newPublishersCount > 0 && (
											<span className="px-2.5 py-1 rounded-lg bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 font-bold">Nuevos: {pubParseStats.newPublishersCount}</span>
										)}
									</div>
								</div>

								<div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/80 space-y-3">
									<h5 className="m-0 text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-200 flex items-center gap-2">
										<SlidersHorizontal className="w-4 h-4 text-slate-500" />
										<span>Seguridad de Datos</span>
									</h5>

									<div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
										<label className={`flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer transition-colors ${
											pubSafeImportMode === "safe"
												? "bg-blue-50 dark:bg-blue-950/40 border-blue-400 dark:border-blue-700"
												: "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700"
										}`}>
											<input
												type="radio"
												value="safe"
												checked={pubSafeImportMode === "safe"}
												onChange={() => setPubSafeImportMode("safe")}
												className="mt-0.5 accent-blue-600"
											/>
											<div>
												<strong className="text-blue-900 dark:text-blue-300 block mb-0.5">Modo Seguro (Recomendado)</strong>
												<span className="text-slate-500 dark:text-slate-400">
													Completa campos vacíos sin borrar fechas ni quitar privilegios existentes si en el CSV vienen en blanco.
												</span>
											</div>
										</label>

										<label className={`flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer transition-colors ${
											pubSafeImportMode === "overwrite"
												? "bg-amber-50 dark:bg-amber-950/40 border-amber-400 dark:border-amber-700"
												: "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700"
										}`}>
											<input
												type="radio"
												value="overwrite"
												checked={pubSafeImportMode === "overwrite"}
												onChange={() => setPubSafeImportMode("overwrite")}
												className="mt-0.5 accent-amber-600"
											/>
											<div>
												<strong className="text-amber-900 dark:text-amber-300 block mb-0.5">Sobrescribir Todo</strong>
												<span className="text-slate-500 dark:text-slate-400">
													Iguala la base de datos exactamente al CSV (puede limpiar fechas o privilegios omitidos).
												</span>
											</div>
										</label>

										<label className={`flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer transition-colors ${
											pubSafeImportMode === "skip"
												? "bg-slate-100 dark:bg-slate-800 border-slate-400 dark:border-slate-600"
												: "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700"
										}`}>
											<input
												type="radio"
												value="skip"
												checked={pubSafeImportMode === "skip"}
												onChange={() => setPubSafeImportMode("skip")}
												className="mt-0.5 accent-slate-600"
											/>
											<div>
												<strong className="text-slate-900 dark:text-slate-200 block mb-0.5">Evitar Sobrescribir Existente</strong>
												<span className="text-slate-500 dark:text-slate-400">
													No modifica publicadores existentes; solo crea los que aún no están registrados.
												</span>
											</div>
										</label>
									</div>
								</div>

								<div className="overflow-x-auto max-h-[320px] border border-slate-200 dark:border-slate-700 rounded-xl">
									<table className="w-full border-collapse text-xs text-left">
										<thead className="bg-slate-50 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 sticky top-0 text-slate-600 dark:text-slate-300">
											<tr>
												<th className="px-3 py-2.5 font-bold">Fila</th>
												<th className="px-3 py-2.5 font-bold">Publicador</th>
												<th className="px-3 py-2.5 font-bold">Nombre Completo</th>
												<th className="px-3 py-2.5 font-bold">Nac/Bau</th>
												<th className="px-3 py-2.5 font-bold">Privilegios</th>
												<th className="px-3 py-2.5 font-bold">Dirección</th>
												<th className="px-3 py-2.5 font-bold">Contactos</th>
												<th className="px-3 py-2.5 font-bold">Estado</th>
											</tr>
										</thead>
										<tbody className="divide-y divide-slate-100 dark:divide-slate-800">
											{pubParsedRecords.map((row, idx) => {
												const safeActionAlert = row.safetyAlert;
												let rowClass = "bg-white dark:bg-slate-900";
												if (!row.isValid) rowClass = "bg-rose-50/70 dark:bg-rose-950/30";
												else if (pubSafeImportMode === "safe" && safeActionAlert === "risk_blank_overwrite")
													rowClass = "bg-blue-50/70 dark:bg-blue-950/30";
												else if (pubSafeImportMode === "skip" && (safeActionAlert === "risk_blank_overwrite" || safeActionAlert === "different_overwrite"))
													rowClass = "bg-slate-100/80 dark:bg-slate-800/50";
												else if (safeActionAlert === "different_overwrite")
													rowClass = "bg-amber-50/70 dark:bg-amber-950/30";
												else if (row.isNew) rowClass = "bg-emerald-50/60 dark:bg-emerald-950/30";

												return (
													<tr key={`pubrow-${idx}`} className={rowClass}>
														<td className="px-3 py-2 text-slate-500 dark:text-slate-400 tabular-nums">{row.originalIndex}</td>
														<td className={`px-3 py-2 text-slate-900 dark:text-white ${row.isNew ? "font-bold" : ""}`}>
															{row.name}{" "}
															{row.isNew && (
																<span className="ml-1 px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-900 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold">NUEVO</span>
															)}
														</td>
														<td className="px-3 py-2 text-slate-600 dark:text-slate-300">{row.nombreCompleto || "--"}</td>
														<td className="px-3 py-2 text-slate-600 dark:text-slate-300 text-[11px] tabular-nums">
															Nac: {row.fechaNac || "--"}<br />Bau: {row.fechaBau || "--"}
														</td>
														<td className="px-3 py-2 text-slate-600 dark:text-slate-300 text-[11px]">
															{[
																row.anciano ? "ANC" : "",
																row.siervo ? "SM" : "",
																row.precReg ? "PR" : "",
																row.precEsp ? "PE" : "",
																row.misionero ? "MIS" : "",
															].filter(Boolean).join(", ") || "Pub"}
														</td>
														<td className="px-3 py-2">{renderDireccionInTable(row.direccion)}</td>
														<td className="px-3 py-2">{renderContactoInTable(row.telefonoPersonal, row.contactoEmergencia)}</td>
														<td className="px-3 py-2">
															{!row.isValid ? (
																<span className="text-rose-600 dark:text-rose-400 font-bold inline-flex items-center gap-1">
																	<AlertTriangle className="w-3.5 h-3.5" /> Inválido
																</span>
															) : pubSafeImportMode === "safe" && safeActionAlert === "risk_blank_overwrite" ? (
																<span className="text-blue-600 dark:text-blue-400 font-bold inline-flex items-center gap-1">
																	<ShieldCheck className="w-3.5 h-3.5" /> DB Protegida
																</span>
															) : pubSafeImportMode === "skip" && (safeActionAlert === "risk_blank_overwrite" || safeActionAlert === "different_overwrite") ? (
																<span className="text-slate-500 dark:text-slate-400 font-bold inline-flex items-center gap-1">
																	<Ban className="w-3.5 h-3.5" /> Se Omitirá
																</span>
															) : safeActionAlert === "different_overwrite" ? (
																<span className="text-amber-600 dark:text-amber-400 font-bold inline-flex items-center gap-1">
																	<RefreshCw className="w-3.5 h-3.5" /> Reemplazará
																</span>
															) : safeActionAlert === "identical" ? (
																<span className="text-slate-500 dark:text-slate-400 inline-flex items-center gap-1">
																	<Equal className="w-3.5 h-3.5" /> Idéntico
																</span>
															) : row.isNew ? (
																<span className="text-emerald-600 dark:text-emerald-400 font-bold inline-flex items-center gap-1">
																	<Plus className="w-3.5 h-3.5" /> Creará Publicador
																</span>
															) : (
																<span className="text-blue-600 dark:text-blue-400 inline-flex items-center gap-1 font-semibold">
																	<Check className="w-3.5 h-3.5" /> Listo
																</span>
															)}
														</td>
													</tr>
												);
											})}
										</tbody>
									</table>
								</div>

								<div className="flex justify-end gap-2.5 pt-2">
									<button
										type="button"
										onClick={() => {
											setPubParsedRecords([]);
											setPubSelectedFile(null);
										}}
										className="ds-btn-secondary"
									>
										Cancelar
									</button>
									<button
										type="button"
										onClick={handleImportPubsConfirm}
										disabled={pubIsImporting || pubParseStats.valid === 0}
										className="ds-btn-primary bg-emerald-600 hover:bg-emerald-700"
									>
										{pubIsImporting ? (
											<>
												<Loader2 className="w-4 h-4 animate-spin" />
												<span>Importando ({pubImportProgress.current}/{pubImportProgress.total})...</span>
											</>
										) : (
											<>
												<Upload className="w-4 h-4" />
												<span>Cargar {pubParseStats.valid} Registros</span>
											</>
										)}
									</button>
								</div>
							</div>
						)}
					</div>
				)}
			</div>

			{/* Confirm Modal */}
			{confirmAction && (
				<div
					className="fixed inset-0 z-[10006] flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm"
					onClick={() => setConfirmAction(null)}
				>
					<div
						className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl w-full max-w-md p-5 space-y-4"
						onClick={(e) => e.stopPropagation()}
					>
						<div className="flex items-start justify-between gap-2">
							<div className="flex items-center gap-2.5">
								<div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
									confirmAction.tone === "danger"
										? "bg-rose-100 dark:bg-rose-950/70 text-rose-600 dark:text-rose-400"
										: "bg-amber-100 dark:bg-amber-950/70 text-amber-600 dark:text-amber-400"
								}`}>
									<AlertTriangle className="w-5 h-5" />
								</div>
								<h3 className="text-base font-bold text-slate-900 dark:text-white m-0">{confirmAction.title}</h3>
							</div>
							<button
								type="button"
								onClick={() => setConfirmAction(null)}
								className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
							>
								<X className="w-4 h-4" />
							</button>
						</div>
						<p className="text-sm text-slate-600 dark:text-slate-300 m-0 leading-relaxed">{confirmAction.message}</p>
						<div className="flex justify-end gap-2 pt-1">
							<button
								type="button"
								onClick={() => setConfirmAction(null)}
								className="ds-btn-secondary py-2 px-4 text-xs sm:text-sm"
							>
								Cancelar
							</button>
							<button
								type="button"
								onClick={confirmAction.onConfirm}
								className={`py-2 px-4 rounded-xl text-white font-bold text-xs sm:text-sm cursor-pointer transition-colors ${
									confirmAction.tone === "danger"
										? "bg-rose-600 hover:bg-rose-700"
										: "bg-amber-600 hover:bg-amber-700"
								}`}
							>
								{confirmAction.confirmLabel}
							</button>
						</div>
					</div>
				</div>
			)}
		</div>
	);
}

// --- HELPER FUNCTIONS FOR CSV PARSING AND MAPPING ---
function parseCSV(text: string) {
	const lines = text.split(/\r?\n/);
	if (lines.length === 0) return { headers: [], records: [] };

	const parseLine = (line: string) => {
		const result: string[] = [];
		let curVal = "";
		let inQuotes = false;
		for (let i = 0; i < line.length; i++) {
			const char = line[i];
			if (char === '"') {
				inQuotes = !inQuotes;
			} else if (char === "," && !inQuotes) {
				result.push(curVal.trim());
				curVal = "";
			} else {
				curVal += char;
			}
		}
		result.push(curVal.trim());
		return result;
	};

	const rawHeaders = parseLine(lines[0] || "");
	const headers = rawHeaders.map((h) =>
		h.replace(/^"|"$/g, "").trim().toLowerCase(),
	);
	const records: any[] = [];

	for (let i = 1; i < lines.length; i++) {
		const currentLine = lines[i];
		if (!currentLine || !currentLine.trim()) continue;
		const row = parseLine(currentLine);
		if (row.length === 0) continue;

		const record: any = {};
		headers.forEach((h, idx) => {
			if (idx < row.length && h) {
				record[h] = row[idx].replace(/^"|"$/g, "").trim();
			}
		});
		records.push(record);
	}
	return { headers, records };
}

function normalizeName(name: string): string {
	if (!name) return "";
	return name
		.replace(
			/[\u0000-\u001F\u007F-\u009F\u00A0\u1680\u180E\u2000-\u200B\u202F\u205F\u3000\uFEFF]/g,
			" ",
		) // Reemplaza espacios de no fragmentación, caracteres de control y espacios raros por espacios normales
		.replace(/\s+/g, " ") // Colapsa múltiples espacios continuos en uno solo
		.trim()
		.toLowerCase()
		.normalize("NFD")
		.replace(/[\u0300-\u036f]/g, ""); // Remueve acentos y diacríticos
}

function parseDateToYMD(val: any): string {
	if (!val) return "";
	const s = String(val).trim();
	if (s.match(/^\d{4}-\d{2}-\d{2}$/)) return s;
	if (s.match(/^\d{2}\/\d{2}\/\d{4}$/)) {
		const [d, m, y] = s.split("/");
		return `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
	}
	return "";
}

function parseS21Month(val: any): string {
	if (!val) return "";
	const s = String(val).trim();
	if (s.match(/^\d{4}-\d{2}$/)) return s;
	if (s.match(/^\d{4}-\d{2}-\d{2}$/)) return s.substring(0, 7);
	return "";
}

function getBooleanYesNo(val: any): boolean {
	if (!val) return false;
	const s = String(val).trim().toLowerCase();
	return (
		s === "si" ||
		s === "sí" ||
		s === "yes" ||
		s === "true" ||
		s === "true" ||
		s === "1" ||
		s === "x" ||
		s === "v"
	);
}

function getMappedValue(record: any, keys: string[]) {
	const normalizeKeyForMapping = (str: string): string => {
		if (!str) return "";
		let s = str.replace(/Ã©/g, "e");
		s = s.replace(/Ã³/g, "o");
		s = s.replace(/Ã¡/g, "a");
		s = s.replace(/Ãº/g, "u");
		s = s.replace(/Ã±/g, "n");
		s = s.replace(/Ã/g, "A"); 

		s = s.toLowerCase();
		// Reemplazar secuencias corruptas de UTF-8 comunes
		s = s.replace(/ã³/g, "o");
		s = s.replace(/ã©/g, "e");
		s = s.replace(/ã¡/g, "a");
		s = s.replace(/ãº/g, "u");
		s = s.replace(/ã±/g, "n");
		s = s.replace(/ã/g, "a"); 

		s = s.replace(/â/g, "");

		// Quite tildes estándar y ñ
		s = s.replace(/[áàäâ]/g, "a");
		s = s.replace(/[éèëê]/g, "e");
		s = s.replace(/[íìïî]/g, "i");
		s = s.replace(/[óòöô]/g, "o");
		s = s.replace(/[úùüû]/g, "u");
		s = s.replace(/[ñ]/g, "n");

		// Eliminar caracteres no alfanuméricos
		return s.replace(/[^a-z0-9]/g, "");
	};

	const recordKeys = Object.keys(record);

	// 1. Primero busca coincidencia normalizada exacta
	const normalizedKeysToSearch = keys.map(k => normalizeKeyForMapping(k));
	for (let i = 0; i < keys.length; i++) {
		const targetNormalized = normalizedKeysToSearch[i];
		const matchedKey = recordKeys.find((rk) => normalizeKeyForMapping(rk) === targetNormalized);
		if (matchedKey && record[matchedKey] !== undefined) {
			return record[matchedKey];
		}
	}

	// 2. Si no, busca si alguna columna contiene de manera parcial
	for (let i = 0; i < keys.length; i++) {
		const targetNormalized = normalizedKeysToSearch[i];
		const matchedKey = recordKeys.find((rk) => normalizeKeyForMapping(rk).includes(targetNormalized));
		if (matchedKey && record[matchedKey] !== undefined) {
			return record[matchedKey];
		}
	}

	return undefined;
}

function parseMonthToISO(monthStr: string | undefined): string | null {
	if (!monthStr) return null;
	const trimmed = monthStr.trim();

	// Check YYYY-MM
	if (/^\d{4}-\d{2}$/.test(trimmed)) {
		return trimmed;
	}

	// Check MM/YYYY
	if (/^\d{2}\/\d{4}$/.test(trimmed)) {
		const [mm, yyyy] = trimmed.split("/");
		return `${yyyy}-${mm.padStart(2, "0")}`;
	}

	// Check YYYY/MM
	if (/^\d{4}\/\d{2}$/.test(trimmed)) {
		return trimmed.replace("/", "-");
	}

	// Match Spanish months, e.g. "Marzo 2026" or "2026 Marzo"
	const monthsSpanish: Record<string, string> = {
		enero: "01",
		febrero: "02",
		marzo: "03",
		abril: "04",
		mayo: "05",
		junio: "06",
		julio: "07",
		agosto: "08",
		septiembre: "09",
		octubre: "10",
		noviembre: "11",
		diciembre: "12",
	};

	const lower = trimmed.toLowerCase();
	let selectedMonth = "";
	let selectedYear = "";

	// Extract year (4 digits)
	const yearMatch = trimmed.match(/\b\d{4}\b/);
	if (yearMatch) {
		selectedYear = yearMatch[0];
	} else {
		selectedYear = new Date().getFullYear().toString();
	}

	for (const [name, num] of Object.entries(monthsSpanish)) {
		if (lower.includes(name)) {
			selectedMonth = num;
			break;
		}
	}

	if (selectedMonth && selectedYear) {
		return `${selectedYear}-${selectedMonth}`;
	}

	return null;
}
