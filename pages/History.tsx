
import React, { useState, useEffect, useMemo } from 'react';
import { Incident, Personnel } from '../types';
import { supabase } from '../lib/supabase';

const History: React.FC = () => {
  const [history, setHistory] = useState<Incident[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedIncident, setSelectedIncident] = useState<Incident | null>(null);
  const [staff, setStaff] = useState<Personnel[]>([]);

  useEffect(() => {
    loadData();
    const interval = setInterval(loadData, 10000); // Less frequent poll for history
    return () => clearInterval(interval);
  }, []);

  const loadData = async () => {
    const { data: hist } = await supabase
      .from('incidents')
      .select('*')
      .not('closed_at', 'is', null)
      .order('closed_at', { ascending: false });

    if (hist) {
      const mapped = hist.map((d: any) => ({
        ...d,
        assignedPersonnel: d.assigned_personnel || [],
        time: new Date(d.time).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }),
        closedAt: d.closed_at ? new Date(d.closed_at).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }) : '---',
        acceptedAt: d.accepted_at,
        arrivedAt: d.arrived_at,
      }));
      setHistory(mapped);
    }

    const { data: s } = await supabase.from('staff').select('*');
    if (s) setStaff(s as Personnel[]);
  };

  const filteredHistory = useMemo(() => {
    return history.filter(inc =>
      inc.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
      inc.type.toLowerCase().includes(searchQuery.toLowerCase()) ||
      inc.location.toLowerCase().includes(searchQuery.toLowerCase()) ||
      inc.description.toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [history, searchQuery]);

  const handlePrint = (incident: Incident) => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) return;

    const assignedNames = incident.assignedPersonnel
      .map(id => staff.find(s => s.id === id)?.name || id)
      .join(', ');

    printWindow.document.write(`
      <html>
        <head>
          <title>Informe de Incidencia - ${incident.id}</title>
          <style>
            body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; padding: 40px; color: #333; line-height: 1.6; }
            .header { border-bottom: 3px solid #137fec; padding-bottom: 20px; margin-bottom: 30px; display: flex; justify-content: space-between; align-items: center; }
            .logo { font-weight: 900; font-size: 24px; color: #137fec; font-style: italic; }
            h1 { font-size: 28px; margin: 0; text-transform: uppercase; }
            .section { margin-bottom: 25px; background: #f9f9f9; padding: 20px; border-radius: 10px; border-left: 5px solid #137fec; }
            .section-title { font-weight: 800; text-transform: uppercase; font-size: 12px; color: #137fec; margin-bottom: 10px; display: block; }
            .grid { display: grid; grid-template-cols: 1fr 1fr; gap: 20px; }
            .label { font-weight: bold; color: #666; font-size: 11px; text-transform: uppercase; }
            .value { font-weight: 600; font-size: 15px; }
            .feedback { background: #fff; border: 1px solid #ddd; padding: 15px; border-radius: 5px; font-style: italic; margin-top: 10px; white-space: pre-wrap; }
            .footer { margin-top: 50px; font-size: 10px; color: #999; text-align: center; border-top: 1px solid #eee; padding-top: 20px; }
            @media print { .no-print { display: none; } }
          </style>
        </head>
        <body>
          <div class="header">
            <div class="logo">C.E.S. BENALMÁDENA</div>
            <div>ID: ${incident.id}</div>
          </div>
          
          <h1>Informe Oficial de Intervención</h1>
          <p>Documento generado el ${new Date().toLocaleDateString()} a las ${new Date().toLocaleTimeString()}</p>

          <div class="section">
            <span class="section-title">Datos Básicos</span>
            <div class="grid">
              <div><div class="label">Tipo de Incidencia</div><div class="value">${incident.type}</div></div>
              <div><div class="label">Prioridad</div><div class="value">${incident.priority}</div></div>
              <div><div class="label">Fecha / Hora de Aviso</div><div class="value">${incident.time}</div></div>
              <div><div class="label">Ubicación</div><div class="value">${incident.location}</div></div>
            </div>
          </div>

          <div class="section">
            <span class="section-title">Descripción del Aviso</span>
            <div class="value">${incident.description}</div>
            <div style="margin-top:10px;"><span class="label">Teléfono de contacto:</span> ${incident.phone}</div>
          </div>

          <div class="section">
            <span class="section-title">Personal Interviniente</span>
            <div class="value">${assignedNames || 'No registrado'}</div>
          </div>

          <div class="section">
            <span class="section-title">Cierre y Resolución</span>
            <div class="grid">
              <div><div class="label">Hora de Cierre</div><div class="value">${incident.closedAt || '---'}</div></div>
            </div>
            <div class="label" style="margin-top:20px;">Observaciones Finales (Feedback de Agente):</div>
            <div class="feedback">${incident.feedback || 'Sin observaciones registradas.'}</div>
          </div>

          <div class="footer">
            Este informe es un documento oficial del Centro de Emergencias y Seguridad de Benalmádena.<br>
            Toda la información contenida es confidencial y sujeta a la Ley Orgánica de Protección de Datos.
          </div>
          
          <script>
            window.onload = function() { window.print(); window.close(); }
          </script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  return (
    <div className="flex-1 flex flex-col p-6 lg:p-10 gap-6 max-w-[1400px] mx-auto w-full overflow-y-auto custom-scrollbar bg-background-dark">
      <div className="flex flex-wrap justify-between items-start gap-6">
        <div className="flex flex-col gap-2">
          <h1 className="text-white text-4xl font-black leading-tight tracking-tight uppercase italic tracking-tighter">Informes e Historial</h1>
          <p className="text-[#92adc9] text-base font-medium">Auditoría, trazabilidad y exportación legal de intervenciones cerradas.</p>
        </div>
      </div>

      <div className="bg-card-dark rounded-[32px] border border-border-dark p-6 shadow-2xl flex flex-col gap-6">
        <div className="flex flex-col md:flex-row gap-4">
          <div className="flex-1 bg-border-dark/30 rounded-2xl flex items-center px-6 gap-4 border border-white/5">
            <span className="material-symbols-outlined text-[#92adc9]">search</span>
            <input
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="w-full bg-transparent border-none focus:ring-0 text-white placeholder:text-[#92adc9]/50 h-14 font-bold"
              placeholder="Buscar por ID, dirección, tipo o feedback..."
            />
          </div>
          <div className="flex items-center gap-3">
            <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest mr-2">Total Archivo: {history.length}</span>
          </div>
        </div>
      </div>

      <div className="bg-card-dark rounded-[32px] border border-border-dark overflow-hidden shadow-2xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-black/30 text-[#92adc9] text-[10px] font-black uppercase tracking-widest border-b border-border-dark">
                <th className="px-8 py-5">ID Incidencia</th>
                <th className="px-8 py-5">Cierre</th>
                <th className="px-8 py-5">Tipo</th>
                <th className="px-8 py-5">Ubicación</th>
                <th className="px-8 py-5">Personal</th>
                <th className="px-8 py-5 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-dark/50">
              {filteredHistory.map(row => (
                <tr key={row.id} className="hover:bg-white/5 transition-colors group">
                  <td className="px-8 py-6 font-mono font-black text-primary text-sm">{row.id}</td>
                  <td className="px-8 py-6">
                    <p className="text-white text-xs font-black">{row.closedAt || row.time}</p>
                    <p className="text-[#92adc9] text-[9px] font-bold uppercase">Cerrado</p>
                  </td>
                  <td className="px-8 py-6">
                    <span className={`px-3 py-1 rounded-lg text-[9px] font-black uppercase bg-${row.color}-500/10 text-${row.color}-500 border border-${row.color}-500/20`}>{row.type}</span>
                  </td>
                  <td className="px-8 py-6 text-xs font-medium text-white/80 max-w-xs truncate">{row.location}</td>
                  <td className="px-8 py-6">
                    <div className="flex -space-x-2">
                      {row.assignedPersonnel.map(pid => {
                        const p = staff.find(s => s.id === pid);
                        return <img key={pid} src={p?.avatar || `https://i.pravatar.cc/150?u=${pid}`} className="size-8 rounded-full border-2 border-card-dark object-cover" title={p?.name} />;
                      })}
                      {row.assignedPersonnel.length === 0 && <span className="text-[10px] text-white/20 italic">Sin asignar</span>}
                    </div>
                  </td>
                  <td className="px-8 py-6 text-right">
                    <div className="flex justify-end gap-3">
                      <button
                        onClick={() => setSelectedIncident(row)}
                        className="p-3 bg-white/5 text-[#92adc9] hover:text-white rounded-xl transition-all"
                        title="Ver Informe Detallado"
                      >
                        <span className="material-symbols-outlined text-[20px]">visibility</span>
                      </button>
                      <button
                        onClick={() => handlePrint(row)}
                        className="p-3 bg-primary/10 text-primary hover:bg-primary hover:text-white rounded-xl transition-all shadow-lg"
                        title="Exportar PDF Firmado"
                      >
                        <span className="material-symbols-outlined text-[20px]">picture_as_pdf</span>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {filteredHistory.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-20 text-center opacity-30 flex flex-col items-center gap-4">
                    <span className="material-symbols-outlined text-5xl">folder_off</span>
                    <p className="uppercase font-black text-[10px] tracking-[0.3em]">No hay registros históricos que mostrar</p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal de Detalle de Incidente */}
      {selectedIncident && (
        <div className="fixed inset-0 z-[100] bg-black/95 flex items-center justify-center p-6 backdrop-blur-sm">
          <div className="bg-card-dark w-full max-w-2xl rounded-[40px] border border-border-dark shadow-3xl overflow-hidden animate-in zoom-in duration-300">
            <div className="p-8 border-b border-border-dark flex justify-between items-center bg-white/5">
              <div className="flex items-center gap-4">
                <div className="size-12 rounded-2xl bg-primary/20 flex items-center justify-center text-primary">
                  <span className="material-symbols-outlined text-3xl font-black">description</span>
                </div>
                <div>
                  <h3 className="text-2xl font-black text-white uppercase italic tracking-tighter">Informe de Incidencia</h3>
                  <p className="text-primary text-[10px] font-black uppercase tracking-widest">{selectedIncident.id}</p>
                </div>
              </div>
              <button onClick={() => setSelectedIncident(null)} className="size-10 flex items-center justify-center rounded-full bg-border-dark text-[#92adc9] hover:text-white"><span className="material-symbols-outlined">close</span></button>
            </div>

            <div className="p-8 space-y-6 max-h-[70vh] overflow-y-auto custom-scrollbar">
              <div className="grid grid-cols-2 gap-6">
                <div className="bg-white/5 p-4 rounded-2xl border border-white/5">
                  <p className="text-[10px] font-black text-primary uppercase mb-1">Tipo / Prioridad</p>
                  <p className="text-white font-black uppercase">{selectedIncident.type}</p>
                  <p className="text-[#92adc9] text-[9px] font-bold">{selectedIncident.priority}</p>
                </div>
                <div className="bg-white/5 p-4 rounded-2xl border border-white/5">
                  <p className="text-[10px] font-black text-primary uppercase mb-1">Tiempos</p>
                  <p className="text-white font-black uppercase">Aviso: {selectedIncident.time}</p>
                  <p className="text-[#92adc9] text-[9px] font-bold">Cierre: {selectedIncident.closedAt || '---'}</p>
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-[10px] font-black text-primary uppercase ml-1">Ubicación y Contacto</p>
                <div className="bg-border-dark/50 p-4 rounded-2xl border border-white/5">
                  <p className="text-white font-bold">{selectedIncident.location}</p>
                  <p className="text-[#92adc9] text-[10px] font-medium">Telf: {selectedIncident.phone}</p>
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-[10px] font-black text-primary uppercase ml-1">Descripción del Aviso</p>
                <div className="bg-border-dark/50 p-4 rounded-2xl border border-white/5 text-sm text-white/80 leading-relaxed italic">
                  "{selectedIncident.description}"
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-[10px] font-black text-primary uppercase ml-1">Observaciones Finales (Feedback)</p>
                <div className="bg-green-600/10 p-5 rounded-2xl border border-green-500/20 text-green-500 text-sm font-black italic shadow-inner">
                  {selectedIncident.feedback || 'Sin observaciones registradas.'}
                </div>
              </div>

              <div className="space-y-2 pb-4">
                <p className="text-[10px] font-black text-primary uppercase ml-1">Personal Interviniente</p>
                <div className="flex flex-wrap gap-3">
                  {selectedIncident.assignedPersonnel.map(pid => {
                    const p = staff.find(s => s.id === pid);
                    return (
                      <div key={pid} className="flex items-center gap-2 bg-white/5 pr-3 rounded-xl border border-white/5">
                        <img src={p?.avatar || `https://i.pravatar.cc/150?u=${pid}`} className="size-8 rounded-lg object-cover" />
                        <span className="text-[10px] font-black text-white uppercase">{p?.indicative || pid}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="p-8 bg-black/30 border-t border-border-dark">
              <button
                onClick={() => handlePrint(selectedIncident)}
                className="w-full bg-primary py-5 rounded-2xl text-white font-black uppercase text-xs shadow-xl flex items-center justify-center gap-3 hover:brightness-110 active:scale-95 transition-all"
              >
                <span className="material-symbols-outlined">print</span>
                Imprimir Informe PDF Oficial
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default History;
