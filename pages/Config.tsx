
import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';

const Config: React.FC = () => {
  const [activeTab, setActiveTab] = useState('API WhatsApp');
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
              { icon: 'chat_bubble', label: 'API WhatsApp' }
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

          {activeTab === 'API WhatsApp' && (
            <section className="bg-card-dark rounded-2xl border border-border-dark p-6 space-y-6 shadow-sm border-t-primary/20">
              <div className="flex items-center gap-3 border-b border-border-dark pb-4">
                <span className="material-symbols-outlined text-primary text-2xl active-icon">chat_bubble</span>
                <h2 className="text-white text-xl font-bold">Configuración de WhatsApp (Gratis)</h2>
              </div>

              <div className="bg-blue-600/10 border border-blue-500/20 p-4 rounded-xl flex gap-4">
                <span className="material-symbols-outlined text-blue-400">info</span>
                <div className="text-xs text-blue-200">
                  <p className="font-bold mb-1">¿Cómo usar CallMeBot gratis?</p>
                  <ol className="list-decimal ml-4 space-y-1">
                    <li>Añade el número <b>+34 621 02 73 64</b> a tus contactos.</li>
                    <li>Envía el mensaje: <b>I allow callmebot to send me messages</b></li>
                    <li>Recibirás un mensaje con tu <b>apikey</b>.</li>
                    <li>Introduce esa apikey aquí para recibir avisos automáticos.</li>
                  </ol>
                </div>
              </div>

              <div className="flex flex-col md:flex-row items-center justify-between gap-6 pt-4">
                <div className="space-y-1">
                  <p className="text-white font-bold">Habilitar Notificaciones Automáticas</p>
                  <p className="text-[#92adc9] text-xs max-w-md">Envía un mensaje de WhatsApp a los efectivos cuando se les asigne una incidencia.</p>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    className="sr-only peer"
                    checked={whatsappConfig.enabled}
                    onChange={e => setWhatsappConfig({ ...whatsappConfig, enabled: e.target.checked })}
                  />
                  <div className="w-14 h-7 bg-border-dark peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-0.5 after:left-[4px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-6 after:w-6 after:transition-all peer-checked:bg-primary"></div>
                </label>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-[10px] font-bold text-[#92adc9] uppercase">Proveedor</label>
                  <select
                    value={whatsappConfig.provider}
                    onChange={e => setWhatsappConfig({ ...whatsappConfig, provider: e.target.value })}
                    className="w-full bg-border-dark/50 border-border-dark rounded-lg text-sm text-white px-4 py-2"
                  >
                    <option value="callmebot">CallMeBot (Gratis)</option>
                    <option value="evolution">Evolution API (Auto-alojado)</option>
                  </select>
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] font-bold text-[#92adc9] uppercase">API Key / Token</label>
                  <input
                    type="password"
                    value={whatsappConfig.apikey}
                    onChange={e => setWhatsappConfig({ ...whatsappConfig, apikey: e.target.value })}
                    className="w-full bg-border-dark/50 border-border-dark rounded-lg text-sm text-white px-4 py-2"
                    placeholder="Tu API Key de CallMeBot"
                  />
                </div>
              </div>
            </section>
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
        </div>
      </main>
    </div>
  );
};

export default Config;

