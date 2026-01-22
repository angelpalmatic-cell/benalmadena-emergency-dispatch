
import React from 'react';

const Config: React.FC = () => {
  return (
    <div className="flex h-full overflow-hidden">
      <aside className="w-72 border-r border-border-dark bg-background-dark p-6 flex flex-col justify-between shrink-0">
        <div className="space-y-8">
          <div className="space-y-2">
            <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest px-3">Menú Principal</p>
            {[
              { icon: 'settings', label: 'Ajustes Generales', active: false },
              { icon: 'event_note', label: 'Evento Especial', active: true },
              { icon: 'map', label: 'Geofencing', active: false },
              { icon: 'chat_bubble', label: 'API WhatsApp', active: false }
            ].map(m => (
              <button key={m.label} className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all ${m.active ? 'bg-primary/10 text-primary border border-primary/20 font-bold' : 'text-[#92adc9] hover:bg-white/5 hover:text-white'}`}>
                <span className={`material-symbols-outlined text-[20px] ${m.active ? 'active-icon' : ''}`}>{m.icon}</span>
                <span className="text-sm">{m.label}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-4">
          <div className="bg-white/5 rounded-xl p-4 border border-white/5">
            <div className="flex items-center gap-2 mb-1">
              <span className="size-2 bg-green-500 rounded-full animate-pulse"></span>
              <span className="text-[10px] font-bold uppercase">Estado Servidor</span>
            </div>
            <p className="text-[10px] text-[#92adc9]">Latencia: 14ms | Carga: 12%</p>
          </div>
          <button className="w-full py-3 bg-primary hover:bg-primary/90 text-white rounded-lg text-sm font-bold shadow-xl transition-all flex items-center justify-center gap-2">
            <span className="material-symbols-outlined text-[18px]">save</span>
            Guardar Cambios
          </button>
        </div>
      </aside>

      <main className="flex-1 overflow-y-auto p-8 bg-black/20">
        <div className="max-w-4xl mx-auto space-y-8 pb-10">
          <div className="flex justify-between items-end gap-4">
            <div className="space-y-1">
              <p className="text-primary text-[10px] font-bold uppercase tracking-widest">Panel Administrativo</p>
              <h1 className="text-white text-4xl font-black tracking-tight">Configuración del Sistema</h1>
              <p className="text-[#92adc9] text-sm">Gestión de parámetros críticos y protocolos de emergencia.</p>
            </div>
            <button className="flex items-center gap-2 px-4 py-2 bg-border-dark text-white rounded-lg text-xs font-bold hover:bg-border-dark/80">
              <span className="material-symbols-outlined text-sm">refresh</span>
              Restablecer
            </button>
          </div>

          <section className="bg-card-dark rounded-2xl border border-border-dark p-6 space-y-6 shadow-sm">
            <div className="flex items-center gap-3 border-b border-border-dark pb-4">
              <span className="material-symbols-outlined text-primary text-2xl active-icon">warning</span>
              <h2 className="text-white text-xl font-bold">Protocolo de Evento Especial</h2>
            </div>
            <div className="flex flex-col md:flex-row items-center justify-between gap-6">
              <div className="space-y-1">
                <p className="text-white font-bold">Activar Modo de Evento Crítico</p>
                <p className="text-[#92adc9] text-xs max-w-md">Prioriza despachos específicos y activa filtros zonales especiales (ej: Feria de Benalmádena).</p>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input type="checkbox" className="sr-only peer" />
                <div className="w-14 h-7 bg-border-dark peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-0.5 after:left-[4px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-6 after:w-6 after:transition-all peer-checked:bg-primary"></div>
              </label>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-[10px] font-bold text-[#92adc9] uppercase">Nombre del Evento</label>
                <input className="w-full bg-border-dark/50 border-border-dark rounded-lg text-sm text-white px-4 py-2" placeholder="Ej: Romería" />
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-bold text-[#92adc9] uppercase">Multiplicador Prioridad</label>
                <select className="w-full bg-border-dark/50 border-border-dark rounded-lg text-sm text-white px-4 py-2">
                  <option>Normal (1.0x)</option>
                  <option>Alto (1.5x)</option>
                </select>
              </div>
            </div>
          </section>

          <section className="bg-card-dark rounded-2xl border border-border-dark p-6 space-y-6 shadow-sm">
            <div className="flex items-center gap-3 border-b border-border-dark pb-4">
              <span className="material-symbols-outlined text-primary text-2xl active-icon">distance</span>
              <h2 className="text-white text-xl font-bold">Parámetros de Geofencing</h2>
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 h-48 bg-border-dark rounded-xl overflow-hidden relative">
                 <img src="https://picsum.photos/seed/geofence/800/400" className="w-full h-full object-cover opacity-50" />
                 <div className="absolute inset-0 flex items-center justify-center">
                    <div className="size-20 border-2 border-primary bg-primary/20 rounded-full animate-pulse"></div>
                 </div>
              </div>
              <div className="flex flex-col gap-4">
                <div className="bg-border-dark/30 p-4 rounded-xl border border-white/5">
                  <p className="text-[10px] font-bold text-primary uppercase">Umbral de Alarma</p>
                  <p className="text-2xl font-black">150m</p>
                </div>
                <div className="bg-border-dark/30 p-4 rounded-xl border border-white/5">
                  <p className="text-[10px] font-bold text-primary uppercase">GPS Poll Rate</p>
                  <p className="text-2xl font-black">5 seg</p>
                </div>
              </div>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
};

export default Config;
