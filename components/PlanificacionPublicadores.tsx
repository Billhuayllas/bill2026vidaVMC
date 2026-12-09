import React from 'react';
import { Users } from 'lucide-react';

const PlanificacionPublicadores: React.FC = () => {
    return (
        <main className="container mx-auto px-3 sm:px-4 py-6 max-w-4xl">
            <div className="ds-card p-6">
                <div className="flex items-center gap-3 mb-3">
                    <div className="w-9 h-9 rounded-lg bg-blue-50 dark:bg-blue-950/40 border border-blue-100 dark:border-blue-900/50 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                        <Users className="w-5 h-5" />
                    </div>
                    <h1 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white tracking-tight m-0">
                        Planificación de Publicadores
                    </h1>
                </div>
                <p className="text-sm text-slate-600 dark:text-slate-300 m-0">
                    Página dedicada para gestionar la planificación de publicadores.
                </p>
                <div id="planificacion-publicadores-app" className="mt-5">
                    <div className="p-4 bg-slate-50 dark:bg-slate-800/60 rounded-lg border border-slate-200 dark:border-slate-700 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                        Próximamente: lista de publicadores, calendario y opciones de asignación.
                    </div>
                </div>
            </div>
        </main>
    );
};

export default PlanificacionPublicadores;