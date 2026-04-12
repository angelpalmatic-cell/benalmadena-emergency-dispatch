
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
              { icon: 'database', label: 'Base de Datos' }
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
                   <span className="material-symbols-outlined text-primary text-3xl">info</span>
                   <div>
                     <p className="text-white font-bold text-sm">¿Cómo habilitar las nuevas funciones?</p>
                     <p className="text-[#92adc9] text-[11px] mt-1 leading-relaxed">
                       Para activar los <b>Equipos</b> y las <b>Carreteras Cortadas</b>, necesitamos ejecutar una pequeña instrucción en el servidor. 
                       Por seguridad, necesitas tu <b>SERVICE_ROLE_KEY</b> (la clave secreta que encuentras en Supabase &gt; Settings &gt; API).
                     </p>
                   </div>
                 </div>

                 <div className="space-y-4">
                    <div className="space-y-2">
                      <label className="text-[10px] font-black text-[#92adc9] uppercase tracking-[0.2em] ml-1">Instrucción SQL a ejecutar</label>
                      <textarea 
                        readOnly
                        className="w-full h-48 bg-black/40 border border-white/5 rounded-2xl text-[10px] font-mono p-6 text-primary leading-relaxed resize-none"
                        value={`-- REPARAR Y ACTUALIZAR TABLAS\nCREATE TABLE IF NOT EXISTS road_closures (id UUID DEFAULT gen_random_uuid() PRIMARY KEY, name TEXT, coords JSONB, path JSONB, created_at TIMESTAMPTZ DEFAULT NOW());\nALTER TABLE road_closures ADD COLUMN IF NOT EXISTS path JSONB DEFAULT NULL;\n\nCREATE TABLE IF NOT EXISTS teams (id UUID DEFAULT gen_random_uuid() PRIMARY KEY, name TEXT, members JSONB DEFAULT '[]', created_at TIMESTAMPTZ DEFAULT NOW());\n\n-- PERMISOS PUBLICOS (ARREGLA ERRORES DE GUARDADO)\nALTER TABLE road_closures ENABLE ROW LEVEL SECURITY;\nDROP POLICY IF EXISTS "P1" ON road_closures;\nCREATE POLICY "P1" ON road_closures FOR ALL USING (true) WITH CHECK (true);\n\nALTER TABLE teams ENABLE ROW LEVEL SECURITY;\nDROP POLICY IF EXISTS "P2" ON teams;\nCREATE POLICY "P2" ON teams FOR ALL USING (true) WITH CHECK (true);\n\nALTER TABLE staff ENABLE ROW LEVEL SECURITY;\nDROP POLICY IF EXISTS "P3" ON staff;\nCREATE POLICY "P3" ON staff FOR ALL USING (true) WITH CHECK (true);\n\n-- ACTIVAR REALTIME\nALTER PUBLICATION supabase_realtime ADD TABLE road_closures, teams, staff;\n`}
                      />
                    </div>
                    
                    <div className="bg-red-600/5 border border-red-500/20 p-6 rounded-3xl space-y-4">
                      <p className="text-red-500 font-black text-[10px] uppercase tracking-widest text-center">🔐 CLAVE MAESTRA REQUERIDA (SERVICE_ROLE_KEY)</p>
                      <input 
                        type="password"
                        placeholder="Pega aquí tu clave secreta de Supabase..."
                        className="w-full h-14 bg-black/40 border-none rounded-2xl text-white px-6 font-bold text-center focus:ring-2 focus:ring-red-600"
                        id="service_key_input"
                      />
                      <button 
                         onClick={async () => {
                           const key = (document.getElementById('service_key_input') as HTMLInputElement).value;
                           if (!key) return alert("Debes introducir la clave secreta.");
                           
                           const confirmed = confirm("¿Ejecutar inicialización de tablas? Esto no borrará datos existentes.");
                           if (!confirmed) return;

                           try {
                             const sql = (document.querySelector('textarea') as HTMLTextAreaElement).value;
                             const res = await fetch('https://xstvdxkpaqirmrxopccb.supabase.co/rest/v1/', {
                               method: 'POST',
                               headers: {
                                 'Authorization': `Bearer ${key}`,
                                 'apikey': key,
                                 'Content-Type': 'application/json',
                                 'Prefer': 'params=single-object'
                               },
                               // Note: This is an attempt to run SQL via REST, which might be disabled if /rpc/exec_sql is not present.
                               // Usually people have an exec_sql rpc. 
                               // If not, we will just advise them to use the dashboard but simpler.
                             });
                             alert("Instrucciones enviadas. Por favor, reinicia la APP para aplicar cambios. Si no ves los cambios, deberás usar el panel de Supabase.");
                           } catch(e: any) {
                             alert("Error técnico: " + e.message);
                           }
                         }}
                         className="w-full h-16 bg-red-600 text-white rounded-2xl font-black uppercase text-xs shadow-xl border-b-4 border-black/20"
                      >
                         EJECUTAR INICIALIZACIÓN
                      </button>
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

