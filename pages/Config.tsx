
import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';

const Config: React.FC = () => {
  const [activeTab, setActiveTab] = useState('Ajustes Generales');
  const [whatsappConfig, setWhatsappConfig] = useState({
    enabled: false,
    provider: 'callmebot',
    apikey: ''
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const fetchConfig = async () => {
      const { data, error } = await supabase
        .from('system_config')
        .select('value')
        .eq('id', 'whatsapp')
        .single();

      if (data) {
        setWhatsappConfig(data.value);
      }
      setLoading(false);
    };
    fetchConfig();
  }, []);

  const saveConfig = async () => {
    setSaving(true);
    const { error } = await supabase
      .from('system_config')
      .update({ value: whatsappConfig })
      .eq('id', 'whatsapp');

    if (error) {
      alert('Error al guardar: ' + error.message);
    } else {
      alert('Configuración guardada correctamente');
    }
    setSaving(false);
  };

  return (
    <div className="flex h-full overflow-hidden">
      <aside className="w-72 border-r border-border-dark bg-background-dark p-6 flex flex-col justify-between shrink-0">
        <div className="space-y-8">
          <div className="space-y-2">
            <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest px-3">Menú Principal</p>
            {[
              { icon: 'settings', label: 'Ajustes Generales' },
              { icon: 'event_note', label: 'Evento Especial' },
              { icon: 'map', label: 'Geofencing' },
              { icon: 'database', label: 'Base de Datos' },
              { icon: 'bug_report', label: 'Depuración' }
            ].map(m => (
              <button
                key={m.label}
                onClick={() => setActiveTab(m.label)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all ${activeTab === m.label ? 'bg-primary/10 text-primary border border-primary/20 font-bold' : 'text-[#92adc9] hover:bg-white/5 hover:text-white'}`}>
                <span className={`material-symbols-outlined text-[20px] ${activeTab === m.label ? 'active-icon' : ''}`}>{m.icon}</span>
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
          <button
            onClick={saveConfig}
            disabled={saving}
            className="w-full py-3 bg-primary hover:bg-primary/90 text-white rounded-lg text-sm font-bold shadow-xl transition-all flex items-center justify-center gap-2 disabled:opacity-50">
            <span className="material-symbols-outlined text-[18px]">{saving ? 'sync' : 'save'}</span>
            {saving ? 'Guardando...' : 'Guardar Cambios'}
          </button>
        </div>
      </aside>

      <main className="flex-1 overflow-y-auto p-8 bg-black/20">
        <div className="max-w-4xl mx-auto space-y-8 pb-10">
          <div className="flex justify-between items-end gap-4">
            <div className="space-y-1">
              <p className="text-primary text-[10px] font-bold uppercase tracking-widest">Panel Administrativo</p>
              <h1 className="text-white text-4xl font-black tracking-tight">{activeTab}</h1>
              <p className="text-[#92adc9] text-sm">Gestión de parámetros críticos y protocolos de emergencia.</p>
            </div>
            <button className="flex items-center gap-2 px-4 py-2 bg-border-dark text-white rounded-lg text-xs font-bold hover:bg-border-dark/80">
              <span className="material-symbols-outlined text-sm">refresh</span>
              Restablecer
            </button>
          </div>
           {activeTab === 'Depuración' && (
            <div className="bg-card-dark rounded-3xl border border-red-600/30 p-8 space-y-8 animate-in zoom-in duration-300">
               <div className="flex items-center gap-6">
                  <div className="size-16 rounded-[24px] bg-red-600/20 flex items-center justify-center text-red-500 shadow-inner">
                    <span className="material-symbols-outlined text-4xl">cleaning_services</span>
                  </div>
                  <div>
                    <h2 className="text-2xl font-black text-white uppercase italic tracking-tighter">Limpieza de Emergencia</h2>
                    <p className="text-red-500/60 text-[10px] font-black uppercase tracking-widest">Restablecimiento forzado de Memoria y Caché</p>
                  </div>
               </div>

               <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  <div className="bg-white/5 p-8 rounded-[32px] border border-white/5 space-y-4">
                     <h3 className="text-white font-black uppercase text-sm italic">¿Cuándo usar esto?</h3>
                     <ul className="space-y-3">
                        <li className="flex gap-3 text-[11px] text-[#92adc9] font-medium leading-relaxed">
                           <span className="text-red-500">●</span> La App no carga o se queda en blanco.
                        </li>
                        <li className="flex gap-3 text-[11px] text-[#92adc9] font-medium leading-relaxed">
                           <span className="text-red-500">●</span> No recibes notificaciones tras varios intentos.
                        </li>
                     </ul>
                  </div>

                  <div className="bg-white/5 p-8 rounded-[32px] border border-white/5 flex flex-col justify-center items-center text-center space-y-6">
                     <span className="material-symbols-outlined text-5xl text-[#92adc9]/20">history</span>
                     <p className="text-[10px] font-black text-[#92adc9] uppercase tracking-widest max-w-[200px]">
                        Esta acción purgará archivos locales y reiniciará la sesión.
                     </p>
                  </div>
               </div>

               <div className="pt-4">
                  <button 
                    onClick={async () => {
                      if (confirm("⚠️ ¿BORRAR TODO Y REINICIAR?")) {
                        localStorage.clear();
                        sessionStorage.clear();
                        if ('serviceWorker' in navigator) {
                          const regs = await navigator.serviceWorker.getRegistrations();
                          for (const r of regs) await r.unregister();
                        }
                        if ('caches' in window) {
                          const keys = await caches.keys();
                          for (const k of keys) await caches.delete(k);
                        }
                        window.location.href = "/";
                      }
                    }}
                    className="w-full h-24 bg-red-600 text-white rounded-[32px] font-black uppercase text-sm shadow-[0_10px_30px_rgba(220,38,38,0.3)] border-b-8 border-black/30 hover:brightness-110 active:border-b-0 active:translate-y-2 transition-all flex items-center justify-center gap-4"
                  >
                    <span className="material-symbols-outlined text-3xl">restart_alt</span>
                    FORZAR REINICIO DE LA APP
                  </button>
               </div>
            </div>
           )}

          {activeTab === 'Evento Especial' && (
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
          )}

          {activeTab === 'Geofencing' && (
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
          )}

          {activeTab === 'Base de Datos' && (
            <section className="bg-card-dark rounded-3xl border border-border-dark overflow-hidden shadow-2xl animate-in zoom-in duration-300">
              <div className="p-8 bg-black/20 border-b border-white/5 flex items-center gap-4">
                <div className="size-12 rounded-2xl bg-primary/20 flex items-center justify-center text-primary">
                  <span className="material-symbols-outlined text-3xl">database</span>
                </div>
                <div>
                  <h2 className="text-xl font-black text-white uppercase italic tracking-tighter">Motor de Datos Supabase</h2>
                  <p className="text-[#92adc9] text-[10px] font-black uppercase tracking-widest opacity-50">Inicialización y Mantenimiento de Tablas</p>
                </div>
              </div>

              <div className="p-8 space-y-8">
                 <div className="bg-blue-600/5 border border-primary/20 rounded-2xl p-6 flex gap-4">
                  <span className="material-symbols-outlined text-primary text-3xl">key</span>
                  <div className="flex-1">
                    <p className="text-white font-bold text-sm">Motor de Rutas Inteligente (Evitar Cortes)</p>
                    <p className="text-[#92adc9] text-[11px] mt-1 leading-relaxed">
                      El motor gratuito no puede evitar calles por sí solo. Para esquivar cortes automáticamente, 
                      regístrate gratis en <b>OpenRouteService.org</b> y pega tu clave API aquí:
                    </p>
                    <div className="mt-3 flex gap-2">
                      <input 
                        type="password"
                        placeholder="Introduce tu API Key de ORS..."
                        className="flex-1 bg-black/40 border border-white/10 rounded-xl px-4 py-2 text-[10px] text-white"
                        value={localStorage.getItem('ors_key') || ''}
                        onChange={e => {
                          localStorage.setItem('ors_key', e.target.value);
                          window.location.reload();
                        }}
                      />
                    </div>
                  </div>
                </div>

                 <div className="bg-red-600/10 border border-red-600/20 rounded-2xl p-6 flex gap-4">
                   <span className="material-symbols-outlined text-red-600 text-3xl">warning</span>
                   <div>
                     <p className="text-white font-bold text-sm">Error: "Missing path column" o "Schema Cache"?</p>
                     <p className="text-[#92adc9] text-[11px] mt-1 leading-relaxed">
                       Si ves un error sobre la columna <b>'path'</b>, copia el código de abajo y ejecútalo en el <b>SQL Editor</b> de Supabase. 
                       Luego, <b>recarga la página (Ctrl+F5)</b>.
                     </p>
                   </div>
                 </div>

                <div className="space-y-4">
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-[#92adc9] uppercase tracking-[0.2em] ml-1">Código de Activación SQL</label>
                    <textarea
                      readOnly
                      id="sql_textarea"
                      className="w-full h-48 bg-black/40 border border-white/5 rounded-2xl text-[10px] font-mono p-6 text-primary leading-relaxed resize-none"
                      value={`-- 🚨 SOLUCIÓN AL ERROR DE COLUMNA 'PATH'
-- Ejecuta esto si ves errores al cargar el mapa

-- 1. ASEGURAR TABLA Y COLUMNA
CREATE TABLE IF NOT EXISTS public.road_closures (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    name TEXT,
    coords JSONB,
    path JSONB DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Forzar adición de la columna path por si la tabla ya existía
ALTER TABLE public.road_closures ADD COLUMN IF NOT EXISTS path JSONB DEFAULT '[]'::jsonb;

-- 2. ASEGURAR OTRAS TABLAS
CREATE TABLE IF NOT EXISTS public.teams (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    name TEXT,
    members JSONB DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. PERMISOS (RLS)
ALTER TABLE public.road_closures ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public Full Access" ON public.road_closures;
CREATE POLICY "Public Full Access" ON public.road_closures FOR ALL USING (true) WITH CHECK (true);

ALTER TABLE public.teams ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public Full Access" ON public.teams;
CREATE POLICY "Public Full Access" ON public.teams FOR ALL USING (true) WITH CHECK (true);

ALTER TABLE public.staff ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public Full Access Staff" ON public.staff;
CREATE POLICY "Public Full Access Staff" ON public.staff FOR ALL USING (true) WITH CHECK (true);

-- 4. RECARGAR CACHE DE TABLAS
-- Esto ayuda a que PostgREST reconozca la nueva columna inmediatamente
NOTIFY pgrst, 'reload schema';

-- 5. TIEMPO REAL
-- Usamos EXCEPTION para ignorar errores si ya están en la publicación
DO $$
BEGIN
    BEGIN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.road_closures;
    EXCEPTION WHEN duplicate_object THEN
        NULL;
    END;

    BEGIN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.teams;
    EXCEPTION WHEN duplicate_object THEN
        NULL;
    END;

    BEGIN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.staff;
    EXCEPTION WHEN duplicate_object THEN
        NULL;
    END;
END $$;
`}
                    />
                  </div>

                  <div className="bg-primary/5 border border-primary/20 p-8 rounded-[40px] space-y-6">
                    <div className="flex items-center gap-4">
                       <span className="material-symbols-outlined text-primary text-4xl">content_copy</span>
                       <div>
                          <p className="text-white font-black uppercase text-sm italic">PASO 1: Copiar el Código</p>
                          <p className="text-[#92adc9] text-[10px] font-bold uppercase">Copia el texto del cuadro superior completamente.</p>
                       </div>
                    </div>
                    
                    <button 
                       onClick={() => {
                         const txt = (document.getElementById('sql_textarea') as HTMLTextAreaElement).value;
                         navigator.clipboard.writeText(txt);
                         alert("SQL Copiado al portapapeles.");
                       }}
                       className="w-full h-14 bg-white/5 text-white rounded-2xl font-black uppercase text-xs border border-white/10 hover:bg-white/10 transition-all font-inter"
                    >
                       COPIAR CÓDIGO SQL
                    </button>

                    <div className="h-px bg-white/5" />

                    <div className="flex items-center gap-4">
                       <span className="material-symbols-outlined text-primary text-4xl">open_in_new</span>
                       <div>
                          <p className="text-white font-black uppercase text-sm italic">PASO 2: Pegar en Supabase</p>
                          <p className="text-[#92adc9] text-[10px] font-bold uppercase">Ve a tu panel de Supabase &gt; SQL Editor &gt; New Query.</p>
                       </div>
                    </div>

                    <a 
                       href="https://supabase.com/dashboard/project/xstvdxkpaqirmrxopccb/sql/new" 
                       target="_blank"
                       rel="noreferrer"
                       className="w-full h-16 bg-primary text-white rounded-2xl font-black uppercase text-xs shadow-xl border-b-4 border-black/20 flex items-center justify-center gap-3 no-underline font-inter"
                    >
                       ABRIR SQL EDITOR DE SUPABASE
                       <span className="material-symbols-outlined text-sm">external_link</span>
                    </a>

                    <p className="text-center text-[9px] font-black text-[#92adc9]/40 uppercase tracking-widest mt-4">
                       UNA VEZ PEGUES EL CÓDIGO Y LE DES A "RUN", REINICIA ESTA APP.
                    </p>
                  </div>
                </div>
              </div>
            </section>
          )}
        </div>
      </main>
    </div>
  );
};

export default Config;

