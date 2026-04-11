
import React, { useState, useEffect, useRef, useMemo } from 'react';
import L from 'leaflet';
import { View, Incident, ChatMessage, Personnel, Department } from '../types';
import { supabase } from '../lib/supabase';
import { usePcamgest } from '../hooks/usePcamgest';

interface DashboardProps {
  setCurrentView: (view: View) => void;
  currentUser: Personnel;
  messages: ChatMessage[];
  onSendMessage: (msg: ChatMessage) => void;
  onClearChat: () => void;
}

const Dashboard: React.FC<DashboardProps> = ({ setCurrentView, currentUser, messages, onSendMessage, onClearChat }) => {
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [staff, setStaff] = useState<Personnel[]>([]);

  // Hook de PCAMGEST
  const { positions: pcamgestPositions } = usePcamgest();

  const [selectedIncidentId, setSelectedIncidentId] = useState<string | null>(null);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [showCloseModal, setShowCloseModal] = useState(false);
  const [closureFeedback, setClosureFeedback] = useState('');

  const [currentMessage, setCurrentMessage] = useState('');
  const chatEndRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersRef = useRef<{ [key: string]: L.Marker }>({});
  const pcamgestMarkersRef = useRef<{ [key: string]: L.Marker }>({});

  const [contextMenu, setContextMenu] = useState<{ x: number, y: number, latlng: L.LatLng } | null>(null);


  const fetchIncidents = async () => {
    const { data } = await supabase
      .from('incidents')
      .select('*')
      .is('closed_at', null)
      .order('created_at', { ascending: false });

    if (data) {
      const mapped = data.map((d: any) => ({
        ...d,
        assignedPersonnel: d.assigned_personnel || [],
        time: new Date(d.time).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }),
        // DB keys vs TS keys mapping if needed, e.g. snake_case to camelCase
        acceptedAt: d.accepted_at,
        arrivedAt: d.arrived_at,
        closedAt: d.closed_at
      }));
      setIncidents(mapped);
    }
  };

  const fetchStaff = async () => {
    const { data } = await supabase.from('staff').select('*');
    if (data) {
      const mapped = data.map((s: any) => ({
        ...s,
        phoneNumber: s.phone_number // Map snake_case from DB to camelCase
      }));
      setStaff(mapped as Personnel[]);
    }
  };

  useEffect(() => {
    fetchIncidents();
    fetchStaff();
    const poller = setInterval(() => {
      fetchIncidents();
      fetchStaff();
    }, 5000); // Poll every 5s
    return () => clearInterval(poller);
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const selectedIncident = useMemo(() => incidents.find(i => i.id === selectedIncidentId), [incidents, selectedIncidentId]);
  const activeStaff = useMemo(() => staff.filter(s => s.status !== 'OFF'), [staff]);

  useEffect(() => {
    if (!mapRef.current) {
      mapRef.current = L.map('map', { zoomControl: false, attributionControl: false }).setView([36.595, -4.52], 14);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '© OpenStreetMap contributors'
      }).addTo(mapRef.current);

      mapRef.current.on('contextmenu', (e: L.LeafletMouseEvent) => {
        setContextMenu({ x: e.containerPoint.x, y: e.containerPoint.y, latlng: e.latlng });
      });
      mapRef.current.on('click', () => setContextMenu(null));
      mapRef.current.on('dragstart', () => setContextMenu(null));
    }

    (Object.values(markersRef.current) as L.Marker[]).forEach(m => m.remove());
    markersRef.current = {};

    incidents.forEach(inc => {
      const isSelected = selectedIncidentId === inc.id;
      const icon = L.divIcon({
        className: 'custom-div-icon',
        html: `<div class="size-10 bg-${inc.color}-600 rounded-full border-4 border-white flex items-center justify-center shadow-2xl transform ${isSelected ? 'scale-125 ring-8 ring-white/10' : ''} transition-all duration-500">
                <span class="material-symbols-outlined text-white text-[20px] font-variation-settings: 'FILL' 1">warning</span>
               </div>`,
        iconSize: [40, 40],
        iconAnchor: [20, 20]
      });
      // Safety check for coords
      if (inc.coords && inc.coords.length === 2) {
        const m = L.marker(inc.coords, { icon }).addTo(mapRef.current!).on('click', () => {
          setSelectedIncidentId(inc.id);
        });
        markersRef.current[inc.id] = m;
      }
    });

    activeStaff.forEach(p => {
      if (p.status === 'PANIC' && p.lastCoords) {
        const panicIcon = L.divIcon({
          className: 'custom-div-icon',
          html: `<div class="size-12 bg-red-600 rounded-full border-4 border-white flex items-center justify-center shadow-2xl animate-ping">
                    <span class="material-symbols-outlined text-white text-2xl">emergency_home</span>
                   </div>`,
          iconSize: [48, 48],
          iconAnchor: [24, 24]
        });
        L.marker(p.lastCoords, { icon: panicIcon }).addTo(mapRef.current!);
      }
    });

    // Render Pcamgest unidades en mapa (Protección Civil / Ext)
    if (!pcamgestMarkersRef.current) pcamgestMarkersRef.current = {};
    (Object.values(pcamgestMarkersRef.current) as L.Marker[]).forEach((m: any) => m.remove());
    pcamgestMarkersRef.current = {};

    pcamgestPositions.forEach(pos => {
      const pcamIcon = L.divIcon({
        className: 'custom-div-icon',
        html: `<div class="size-8 bg-blue-500 rounded-full border-2 border-white flex items-center justify-center shadow-lg transform transition-all duration-500">
                <span class="material-symbols-outlined text-white text-[14px]">local_shipping</span>
               </div>
               <div class="mt-1 bg-black/60 text-white text-[9px] font-black uppercase px-2 py-0.5 rounded backdrop-blur-md whitespace-nowrap overflow-hidden text-ellipsis max-w-[80px]">
                 ${pos.name || pos.id}
               </div>`,
        iconSize: [32, 50],
        iconAnchor: [16, 25]
      });
      const m = L.marker([pos.lat, pos.lng], { icon: pcamIcon }).addTo(mapRef.current!);
      (pcamgestMarkersRef.current as any)[pos.id] = m;
    });

    if (selectedIncident && mapRef.current && selectedIncident.coords) {
      mapRef.current.flyTo(selectedIncident.coords, 16);
    }
  }, [incidents, selectedIncidentId, activeStaff, pcamgestPositions]);

  const handleSendMessage = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!currentMessage.trim()) return;
    onSendMessage({
      id: Date.now(),
      time: new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }),
      from: currentUser.indicative,
      msg: currentMessage
    });
    setCurrentMessage('');
  };

  const handleClearChat = () => {
    if (confirm('¿Está seguro de que desea borrar todo el historial del chat? Esta acción no se puede deshacer.')) {
      onClearChat();
    }
  };

  const handleDispatchPerson = async (personId: string) => {
    if (!selectedIncidentId) return;
    const person = staff.find(p => p.id === personId);
    if (!person) return;

    const time = new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });

    // Update Staff in DB
    await supabase.from('staff').update({ status: 'BUSY' }).eq('id', personId);

    // Update Incident in DB
    const incident = incidents.find(i => i.id === selectedIncidentId);
    if (incident) {
      const newTimeline = [...(incident.timeline || []), {
        time,
        user: person.indicative,
        action: 'DESPACHADO POR SALA'
      }];
      const newAssigned = [...incident.assignedPersonnel, personId];

      await supabase.from('incidents').update({
        assigned_personnel: newAssigned,
        timeline: newTimeline
      }).eq('id', selectedIncidentId);

      // --- TRIGGER BACKGROUND PUSH (v4 Final Fix) ---
      console.log('Dashboard: Triggering v4 push for', personId);
      supabase.functions.invoke('push-v14-master', {
        body: {
          incident: incident,
          personnelIds: [personId]
        }
      }).then(({ data, error }) => {
        if (error) console.error('Dashboard: Push Notification failed', error);
        else console.log('Dashboard: Push Notification sent', data);
      });
      // -------------------------------

      // Refresh local state immediately for responsiveness
      fetchIncidents();
      fetchStaff();
    }
  };

  const finalizeIncident = async () => {
    if (!selectedIncident) return;

    const timeNow = new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });

    // 1. Update Incident (mark closed)
    const newTimeline = [...(selectedIncident.timeline || []), {
      time: timeNow,
      user: currentUser.indicative,
      action: 'INCIDENTE FINALIZADO DESDE SALA'
    }];

    await supabase.from('incidents').update({
      closed_at: new Date().toISOString(), // Use ISO string for timestamptz
      feedback: closureFeedback || 'Finalizado por Sala de Despacho.',
      timeline: newTimeline
    }).eq('id', selectedIncident.id);

    // 2. Liberar Personal Asignado
    // Need to loop update or use `in` filter
    if (selectedIncident.assignedPersonnel.length > 0) {
      await supabase.from('staff')
        .update({ status: 'AVAILABLE' })
        .in('id', selectedIncident.assignedPersonnel);
    }

    // 4. Notificar
    onSendMessage({
      id: Date.now(),
      time: timeNow,
      from: 'SALA',
      msg: `CIERRE DE INCIDENTE [${selectedIncident.id}]: ${closureFeedback || 'Finalizado por despacho.'}`
    });

    // 5. Reset UI
    setShowCloseModal(false);
    setShowDetailModal(false);
    setSelectedIncidentId(null);
    setClosureFeedback('');

    fetchIncidents();
    fetchStaff();
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'AVAILABLE': return 'bg-green-500';
      case 'BUSY':
      case 'EN_CAMINO':
      case 'EN_LUGAR': return 'bg-red-500';
      case 'BREAK': return 'bg-orange-500';
      case 'PANIC': return 'bg-red-600 animate-pulse';
      default: return 'bg-slate-500';
    }
  };

  const activePanicAlerts = activeStaff.filter(s => s.status === 'PANIC');

  return (
    <div className="flex h-full bg-background-dark overflow-hidden relative">
      {contextMenu && (
        <div 
          style={{ top: contextMenu.y + 100, left: contextMenu.x + 350 }} 
          className="fixed z-[9999] bg-card-dark border border-white/20 rounded-2xl shadow-[0_10px_40px_rgba(0,0,0,0.8)] backdrop-blur-md p-2 flex flex-col gap-1 min-w-[200px]"
        >
          <div className="px-3 py-2 text-[9px] font-black uppercase text-[#92adc9] border-b border-white/5 mb-1">Acción Rápida GPS</div>
          <button 
            onClick={() => {
              localStorage.setItem('pending_coords', JSON.stringify([contextMenu.latlng.lat, contextMenu.latlng.lng]));
              setContextMenu(null);
              setCurrentView('NEW_INCIDENT');
            }} 
            className="flex items-center gap-3 px-4 py-3 text-white text-xs font-bold hover:bg-primary rounded-xl transition-colors text-left"
          >
            <span className="material-symbols-outlined text-[18px]">add_alert</span>
            Añadir Incidencia Aquí
          </button>
          <button 
            onClick={() => {
              setContextMenu(null);
              alert("Coordenadas guardadas en portapapeles. Ve a Recursos o Efectivos para usar esta ubicación.");
            }} 
            className="flex items-center gap-3 px-4 py-3 text-white text-xs font-bold hover:bg-white/10 rounded-xl transition-colors text-left border-t border-white/5"
          >
            <span className="material-symbols-outlined text-[18px]">location_on</span>
            Copiar Coordenadas
          </button>
        </div>
      )}

      {/* Alerta de Pánico Superpuesta */}
      {activePanicAlerts.length > 0 && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-[2000] w-full max-w-xl px-4 animate-bounce">
          {activePanicAlerts.map(p => (
            <div key={p.id} className="bg-red-600 text-white p-6 rounded-3xl shadow-[0_0_50px_rgba(220,38,38,0.8)] border-4 border-white flex items-center gap-6">
              <span className="material-symbols-outlined text-5xl animate-ping">warning</span>
              <div className="flex-1">
                <h2 className="text-2xl font-black uppercase italic leading-none">¡BOTÓN DEL PÁNICO ACTIVADO!</h2>
                <p className="font-bold text-lg mt-1">{p.indicative} - {p.name}</p>
              </div>
              <button onClick={async () => {
                await supabase.from('staff').update({ status: 'AVAILABLE' }).eq('id', p.id);
                fetchStaff();
              }} className="bg-white text-red-600 px-4 py-2 rounded-xl font-black text-xs uppercase">Reset</button>
            </div>
          ))}
        </div>
      )}

      {/* Sidebar Incidentes */}
      <aside className="w-80 flex flex-col border-r border-border-dark bg-background-dark shrink-0 overflow-hidden">
        <div className="p-6 border-b border-border-dark bg-black/20 flex justify-between items-center">
          <h3 className="text-white text-[10px] font-black uppercase tracking-[0.3em]">Cola de Incidentes</h3>
          <span className="bg-primary text-white text-[10px] px-2.5 py-1 rounded-full font-black">{incidents.length}</span>
        </div>
        <div className="flex-1 overflow-y-auto p-4 space-y-4 custom-scrollbar">
          {incidents.map(inc => (
            <div
              key={inc.id}
              onClick={() => setSelectedIncidentId(inc.id)}
              className={`p-5 rounded-3xl border-2 transition-all cursor-pointer relative ${selectedIncidentId === inc.id ? 'border-primary bg-primary/10 shadow-xl' : 'border-border-dark bg-card-dark/50 hover:border-white/20'}`}
            >
              <div className="flex justify-between items-start mb-3">
                <p className="text-[12px] font-black text-white uppercase truncate pr-2">{inc.type}</p>
                <button
                  onClick={(e) => { e.stopPropagation(); setSelectedIncidentId(inc.id); setShowDetailModal(true); }}
                  className="size-8 rounded-lg bg-white/5 flex items-center justify-center text-[#92adc9] hover:bg-primary hover:text-white transition-all"
                >
                  <span className="material-symbols-outlined text-lg">info</span>
                </button>
              </div>
              <p className="text-[11px] text-[#92adc9] mb-4 font-bold leading-tight">{inc.location}</p>
              <div className="flex justify-between items-center">
                <div className="flex -space-x-1.5 font-black text-[9px] text-[#92adc9]">
                  {inc.assignedPersonnel.length > 0 ? inc.assignedPersonnel.length + ' ASIGNADOS' : 'SIN ASIGNAR'}
                </div>
                <span className="text-[10px] font-mono font-bold text-primary">{inc.time}</span>
              </div>
            </div>
          ))}
        </div>
        <div className="p-6 border-t border-border-dark bg-black/20">
          <button onClick={() => setCurrentView('NEW_INCIDENT')} className="w-full bg-primary text-white py-5 rounded-2xl text-[10px] font-black uppercase tracking-widest flex items-center justify-center gap-2 border-b-4 border-black/20">
            <span className="material-symbols-outlined">add_alert</span> NUEVO AVISO
          </button>
        </div>
      </aside>

      {/* Area Central: Mapa y Chat */}
      <section className="flex-1 relative flex flex-col overflow-hidden">
        <div id="map" className="flex-1 z-0"></div>
        <div className="h-72 bg-background-dark/95 border-t border-border-dark flex flex-col shadow-2xl backdrop-blur-md z-10">
          <div className="flex-1 p-6 overflow-y-auto space-y-3 custom-scrollbar">
            {messages.map(m => (
              <div key={m.id} className={`flex flex-col ${m.from === currentUser.indicative ? 'items-end' : 'items-start'}`}>
                <div className={`max-w-[70%] px-5 py-3 rounded-[24px] text-[12px] shadow-lg ${m.isPanic ? 'bg-red-600 text-white animate-pulse' : m.from === currentUser.indicative ? 'bg-primary text-white' : 'bg-border-dark text-white'}`}>
                  <div className="flex items-center gap-2 mb-1 opacity-50"><span className="font-black uppercase text-[8px]">{m.from}</span></div>
                  <p className="font-medium leading-relaxed">{m.msg}</p>
                </div>
              </div>
            ))}
            <div ref={chatEndRef} />
          </div>
          <form onSubmit={handleSendMessage} className="p-5 bg-black/30 border-t border-white/5 flex gap-4 shrink-0">
            <input value={currentMessage} onChange={e => setCurrentMessage(e.target.value)} className="flex-1 bg-border-dark/60 border-none rounded-2xl px-6 text-[13px] font-bold text-white focus:ring-2 focus:ring-primary" placeholder="Escriba mensaje de radio..." />
            <div className="flex gap-2">
              <button type="submit" className="bg-primary px-8 rounded-2xl text-white shadow-xl hover:brightness-110 flex items-center justify-center">
                <span className="material-symbols-outlined">send</span>
              </button>
              <button
                type="button"
                onClick={handleClearChat}
                className="bg-red-600/10 text-red-500 px-4 rounded-2xl border border-red-600/20 hover:bg-red-600 hover:text-white transition-all flex items-center justify-center"
                title="Borrar Chat"
              >
                <span className="material-symbols-outlined">delete_sweep</span>
              </button>
            </div>
          </form>
        </div>
      </section>

      {/* Sidebar Personal - SIN FOTOS */}
      <aside className="w-96 border-l border-border-dark bg-background-dark flex flex-col shrink-0 overflow-hidden">
        <div className="flex-1 overflow-y-auto p-8 space-y-8 custom-scrollbar bg-black/10">
          <h3 className="text-white text-[10px] font-black uppercase tracking-[0.3em] pl-1 border-l-2 border-primary">Personal en Servicio</h3>
          {[Department.POLICE, Department.FIRE, Department.CIVIL_PROTECTION].map(dept => {
            const deptStaff = activeStaff.filter(s => s.department === dept);
            if (deptStaff.length === 0) return null;
            return (
              <div key={dept} className="space-y-4">
                <p className="text-[9px] font-black text-[#92adc9] uppercase tracking-widest opacity-50">{dept}</p>
                <div className="grid grid-cols-1 gap-3">
                  {deptStaff.map(person => (
                    <div key={person.id} className={`p-5 rounded-3xl border-2 transition-all flex items-center gap-4 ${selectedIncident?.assignedPersonnel.includes(person.id) ? 'border-primary bg-primary/10' : 'border-border-dark bg-card-dark/40 shadow-sm'}`}>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <div className={`size-2.5 rounded-full ${getStatusColor(person.status)}`}></div>
                          <h5 className="text-white text-[13px] font-black uppercase italic truncate leading-tight">{person.name}</h5>
                        </div>
                        <p className="text-primary font-mono text-[9px] font-black uppercase tracking-tighter mt-1">{person.indicative} | {person.status}</p>
                      </div>
                      {selectedIncident && person.status === 'AVAILABLE' && (
                        <button onClick={() => handleDispatchPerson(person.id)} className="bg-primary size-10 rounded-xl text-white shadow-lg flex items-center justify-center hover:brightness-110 active:scale-90 transition-all">
                          <span className="material-symbols-outlined text-lg">send_to_mobile</span>
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </aside>

      {/* Modal de Detalle de Incidente Activo */}
      {showDetailModal && selectedIncident && (
        <div className="fixed inset-0 z-[3000] bg-black/95 flex items-center justify-center p-6 backdrop-blur-md animate-in fade-in duration-300">
          <div className="bg-card-dark w-full max-w-4xl max-h-[90vh] rounded-[48px] border border-white/10 shadow-3xl overflow-hidden flex flex-col animate-in zoom-in duration-300">
            <div className="p-8 bg-white/5 border-b border-white/5 flex justify-between items-center">
              <div className="flex items-center gap-6">
                <div className={`size-16 rounded-[24px] bg-${selectedIncident.color}-600 flex items-center justify-center text-white shadow-2xl`}>
                  <span className="material-symbols-outlined text-4xl font-black">emergency</span>
                </div>
                <div>
                  <h2 className="text-3xl font-black text-white uppercase italic tracking-tighter leading-none">{selectedIncident.type}</h2>
                  <p className="text-[#92adc9] text-xs font-black uppercase tracking-[0.2em] mt-1">{selectedIncident.id} | {selectedIncident.priority}</p>
                </div>
              </div>
              <button onClick={() => setShowDetailModal(false)} className="size-12 flex items-center justify-center rounded-full bg-border-dark text-[#92adc9] hover:text-white transition-all"><span className="material-symbols-outlined">close</span></button>
            </div>

            <div className="flex-1 overflow-y-auto p-10 grid grid-cols-1 lg:grid-cols-5 gap-10 custom-scrollbar">
              <div className="lg:col-span-3 space-y-8">
                <div className="space-y-4">
                  <h4 className="text-[10px] font-black text-primary uppercase tracking-[0.3em] border-l-2 border-primary pl-4">Información del Aviso</h4>
                  <div className="bg-white/5 p-6 rounded-[32px] border border-white/5 space-y-4 shadow-inner">
                    <div>
                      <p className="text-[10px] text-[#92adc9] font-black uppercase mb-1">Ubicación</p>
                      <p className="text-lg text-white font-bold leading-tight">{selectedIncident.location}</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-[#92adc9] font-black uppercase mb-1">Descripción de Llamada</p>
                      <p className="text-sm text-white/80 italic leading-relaxed font-medium">"{selectedIncident.description}"</p>
                    </div>
                    <div className="flex gap-8">
                      <div>
                        <p className="text-[10px] text-[#92adc9] font-black uppercase mb-1">Contacto</p>
                        <p className="text-white font-mono font-bold">{selectedIncident.phone}</p>
                      </div>
                      <div>
                        <p className="text-[10px] text-[#92adc9] font-black uppercase mb-1">Hora Apertura</p>
                        <p className="text-white font-mono font-bold">{selectedIncident.time}</p>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="space-y-4">
                  <h4 className="text-[10px] font-black text-primary uppercase tracking-[0.3em] border-l-2 border-primary pl-4">Personal Interviniente</h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {selectedIncident.assignedPersonnel.map(pid => {
                      const p = staff.find(s => s.id === pid);
                      if (!p) return null;
                      return (
                        <div key={pid} className="flex items-center gap-4 bg-white/5 p-4 rounded-2xl border border-white/5">
                          <div className={`size-3 rounded-full ${getStatusColor(p.status)} shrink-0`}></div>
                          <div>
                            <p className="text-white text-[11px] font-black uppercase italic leading-none truncate">{p.name}</p>
                            <p className="text-primary text-[9px] font-black uppercase tracking-tighter mt-1">{p.indicative} | {p.status}</p>
                          </div>
                        </div>
                      );
                    })}
                    {selectedIncident.assignedPersonnel.length === 0 && (
                      <div className="col-span-2 py-8 text-center bg-white/5 rounded-3xl border border-white/5 border-dashed">
                        <p className="text-[10px] font-black text-[#92adc9]/40 uppercase">No hay recursos asignados todavía</p>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="lg:col-span-2 space-y-4">
                <h4 className="text-[10px] font-black text-primary uppercase tracking-[0.3em] border-l-2 border-primary pl-4">Registro Cronológico (Timeline)</h4>
                <div className="bg-border-dark/30 rounded-[32px] border border-white/5 p-6 space-y-6 overflow-y-auto max-h-[500px] custom-scrollbar">
                  {selectedIncident.timeline?.length ? (
                    selectedIncident.timeline.map((entry, idx) => (
                      <div key={idx} className="flex gap-4 relative">
                        {idx < selectedIncident.timeline!.length - 1 && <div className="absolute left-2.5 top-6 bottom-0 w-[1px] bg-white/10"></div>}
                        <div className="size-5 rounded-full bg-primary/20 border border-primary flex items-center justify-center shrink-0 z-10 mt-1">
                          <div className="size-1.5 bg-primary rounded-full"></div>
                        </div>
                        <div className="flex-1">
                          <div className="flex justify-between items-start mb-1">
                            <span className="text-[10px] font-black text-primary uppercase">{entry.user}</span>
                            <span className="text-[9px] font-mono text-[#92adc9]">{entry.time}</span>
                          </div>
                          <p className="text-xs text-white font-bold leading-tight">{entry.action}</p>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="py-20 text-center opacity-20 flex flex-col items-center gap-3">
                      <span className="material-symbols-outlined text-4xl">history</span>
                      <p className="text-[10px] font-black uppercase tracking-widest">Sin actividad registrada</p>
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="p-8 bg-black/40 border-t border-white/5 flex gap-4">
              <button onClick={() => setShowDetailModal(false)} className="flex-1 h-16 bg-white/5 text-white rounded-2xl font-black uppercase text-xs">Cerrar Ventana</button>
              <button onClick={() => setShowCloseModal(true)} className="flex-1 h-16 bg-red-600 text-white rounded-2xl font-black uppercase text-xs shadow-xl border-b-4 border-black/20 flex items-center justify-center gap-2">
                <span className="material-symbols-outlined">task_alt</span> Finalizar Incidencia
              </button>
              <button className="flex-1 h-16 bg-primary text-white rounded-2xl font-black uppercase text-xs shadow-xl border-b-4 border-black/20 flex items-center justify-center gap-2">
                <span className="material-symbols-outlined">print</span> Imprimir Vista
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal para Feedback de Cierre desde Sala */}
      {showCloseModal && selectedIncident && (
        <div className="fixed inset-0 z-[4000] bg-black/90 flex items-center justify-center p-6 backdrop-blur-md">
          <div className="bg-card-dark w-full max-w-lg rounded-[48px] border border-white/10 p-10 shadow-3xl space-y-8 animate-in zoom-in">
            <div className="text-center">
              <div className="size-20 bg-red-600/20 text-red-600 rounded-[30px] flex items-center justify-center mx-auto mb-6">
                <span className="material-symbols-outlined text-4xl font-black">fact_check</span>
              </div>
              <h3 className="text-2xl font-black text-white uppercase italic tracking-tighter">Informe de Cierre Sala</h3>
              <p className="text-[#92adc9] text-xs font-medium mt-2">Redacte el resumen final para el archivo histórico del incidente {selectedIncident.id}.</p>
            </div>

            <textarea
              value={closureFeedback}
              onChange={e => setClosureFeedback(e.target.value)}
              className="w-full h-40 bg-border-dark/50 border-white/5 rounded-3xl text-white p-6 font-medium placeholder:text-[#92adc9]/30 focus:ring-2 focus:ring-primary"
              placeholder="Introduzca el reporte final de sala..."
            />

            <div className="flex gap-4">
              <button onClick={() => setShowCloseModal(false)} className="flex-1 h-16 bg-white/5 text-white rounded-2xl font-black uppercase text-xs">Atrás</button>
              <button
                onClick={finalizeIncident}
                className="flex-[2] h-16 bg-red-600 text-white rounded-2xl font-black uppercase text-xs shadow-xl border-b-4 border-black/20"
              >
                Confirmar Finalización
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Dashboard;
