
import React, { useState, useEffect, useRef, useMemo } from 'react';
import L from 'leaflet';
import { View, Incident, ChatMessage, Personnel, Department } from '../types';
import { supabase } from '../lib/supabase';
import 'leaflet-routing-machine';
import 'leaflet-routing-machine/dist/leaflet-routing-machine.css';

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

  const [selectedIncidentId, setSelectedIncidentId] = useState<string | null>(null);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [showCloseModal, setShowCloseModal] = useState(false);
  const [closureFeedback, setClosureFeedback] = useState('');

  const [currentMessage, setCurrentMessage] = useState('');
  const [selectedPersonId, setSelectedPersonId] = useState<string | null>(null);
  const [teams, setTeams] = useState<any[]>([]);
  const [roadClosures, setRoadClosures] = useState<any[]>([]);
  const [isAddingClosure, setIsAddingClosure] = useState(false);
  const [mapSearchQuery, setMapSearchQuery] = useState('');
  const [routeOrigin, setRouteOrigin] = useState<[number, number]>([36.591, -4.515]);
  const [showRoute, setShowRoute] = useState(false);
  const [debugLog, setDebugLog] = useState<string[]>([]);
  const routingControlRef = useRef<any>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersRef = useRef<{ [key: string]: L.Marker }>({});
  const [contextMenu, setContextMenu] = useState<{ x: number, y: number, latlng: L.LatLng } | null>(null);
  const [routingActive, setRoutingActive] = useState(false);
  const [routeInfo, setRouteInfo] = useState({ distance: '0km', duration: '0 min' });
  const [openNewIncident, setOpenNewIncident] = useState(false);
  const [incidentCoords, setIncidentCoords] = useState<[number, number] | null>(null);
  const [isSelectingOrigin, setIsSelectingOrigin] = useState(false);
  const [originNameSearch, setOriginNameSearch] = useState('');
  const [destNameSearch, setDestNameSearch] = useState('');
  const [lastNotification, setLastNotification] = useState<string | null>(null);
  const [showNotificationBanner, setShowNotificationBanner] = useState(false);
  const [avoidClosures, setAvoidClosures] = useState(true);
  const [orsKey, setOrsKey] = useState(localStorage.getItem('ors_key') || '');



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
        createdAt: d.created_at, // Map DB snake_case to JS camelCase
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

  const fetchTeams = async () => {
    const { data } = await supabase.from('teams').select('*');
    if (data) setTeams(data);
  };

  const fetchRoadClosures = async () => {
    const { data } = await supabase.from('road_closures').select('*');
    if (data) setRoadClosures(data);
  };

  useEffect(() => {
    fetchIncidents();
    fetchStaff();
    fetchTeams();
    fetchRoadClosures();
    const poller = setInterval(() => {
      fetchIncidents();
      fetchStaff();
      fetchTeams();
      fetchRoadClosures();
    }, 30000); // 30s
    
    // Check for new incidents to show banners
    const intervalAlert = setInterval(() => {
        const lastInc = incidents[0];
        if (lastInc && (Date.now() - new Date(lastInc.createdAt).getTime()) < 60000) {
           setLastNotification(`⚠️ NUEVA INCIDENCIA: ${lastInc.type} - ${lastInc.location}`);
           setShowNotificationBanner(true);
        }
    }, 10000);

    return () => {
        clearInterval(poller);
        clearInterval(intervalAlert);
    };
  }, [incidents]);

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
         // Prevents the browser's default context menu IF we successfully show ours
          const mouseEvent = e.originalEvent as MouseEvent;
          setContextMenu({ 
            x: mouseEvent?.clientX || 0, 
            y: mouseEvent?.clientY || 0, 
            latlng: e.latlng 
          });
      });
      mapRef.current.on('click', (e: L.LeafletMouseEvent) => {
        setContextMenu(null);
        if (isAddingClosure) {
            handleAddClosure(e.latlng);
        } else if (isSelectingOrigin) {
            setRouteOrigin([e.latlng.lat, e.latlng.lng]);
            setIsSelectingOrigin(false);
            setRoutingActive(true);
            alert("Origen de ruta actualizado.");
        }
      });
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
      if (p.lastCoords && p.lastCoords.length === 2) {
        const isPanic = p.status === 'PANIC';
        const isBusy = p.status === 'BUSY' || p.status === 'EN_CAMINO' || p.status === 'EN_LUGAR';
        
        let iconColor = 'bg-blue-500';
        if (p.department === Department.FIRE) iconColor = 'bg-red-500';
        if (p.department === Department.CIVIL_PROTECTION) iconColor = 'bg-orange-500';
        if (isPanic) iconColor = 'bg-red-600 animate-ping';

        const staffIcon = L.divIcon({
          className: 'custom-div-icon',
          html: `<div class="size-8 ${iconColor} rounded-lg border-2 border-white flex items-center justify-center shadow-lg transform hover:scale-125 transition-all">
                    <span class="material-symbols-outlined text-white text-[16px]">${p.department === Department.POLICE ? 'local_police' : 'medical_services'}</span>
                    <div class="absolute -top-6 left-1/2 -translate-x-1/2 bg-black/80 text-white text-[8px] px-1.5 py-0.5 rounded font-black whitespace-nowrap border border-white/20">${p.indicative}</div>
                 </div>`,
          iconSize: [32, 32],
          iconAnchor: [16, 16]
        });
        
        L.marker(p.lastCoords as [number, number], { icon: staffIcon })
          .addTo(mapRef.current!)
          .bindPopup(`<b>${p.indicative}</b><br>${p.name}<br>Estado: ${p.status}`);
      }
    });

    roadClosures.forEach(closure => {
      const closureIcon = L.divIcon({
        className: 'custom-div-icon',
        html: `<div class="size-8 bg-black/60 rounded-full border-2 border-red-600 flex items-center justify-center shadow-xl">
                <span class="material-symbols-outlined text-red-600 text-[14px] font-black">block</span>
               </div>`,
        iconSize: [32, 32],
        iconAnchor: [16, 16]
      });
      L.marker(closure.coords, { icon: closureIcon }).addTo(mapRef.current!).bindPopup(`<b>CORTE:</b> ${closure.name}`);
      
      if (closure.path && closure.path.length > 0) {
        L.polyline(closure.path, { color: 'red', weight: 8, opacity: 0.6, dashArray: '10, 10' })
          .addTo(mapRef.current!)
          .bindPopup(`CALLE CORTADA: ${closure.name}`);
      }
    });

    if (selectedIncident && mapRef.current && selectedIncident.coords) {
      mapRef.current.flyTo(selectedIncident.coords, 16);
      
      if (routingControlRef.current) {
         mapRef.current.removeControl(routingControlRef.current);
         routingControlRef.current = null;
      }

      if (showRoute) {
        // Prepare avoid polygons if ORS is used
        const avoidAreas = avoidClosures ? roadClosures.map(c => {
           // Create a small bbox around each closure
           const d = 0.0002; 
           return [
             [c.coords[1] - d, c.coords[0] - d],
             [c.coords[1] + d, c.coords[0] + d]
           ];
        }) : [];

        routingControlRef.current = (L as any).Routing.control({
          waypoints: [
            L.latLng(routeOrigin[0], routeOrigin[1]),
            L.latLng(selectedIncident.coords[0], selectedIncident.coords[1])
          ],
          lineOptions: {
            styles: [{ color: avoidClosures ? '#ec1313' : '#137fec', weight: 8, opacity: 0.9 }],
            extendToWaypoints: true,
            missingRouteTolerance: 100
          },
          fitSelectedRoutes: true,
          showAlternatives: false,
          addWaypoints: true,
          createMarker: (i: number, wp: any) => {
              return L.marker(wp.latLng, {
                draggable: true,
                icon: L.divIcon({
                  className: 'custom-div-icon',
                  html: `<div class="size-8 ${i === 0 ? 'bg-green-500' : 'bg-red-500'} rounded-full border-4 border-white shadow-2xl flex items-center justify-center"><span class="material-symbols-outlined text-white text-sm">${i === 0 ? 'panning_alt' : 'location_on'}</span></div>`,
                  iconSize: [32, 32],
                  iconAnchor: [16, 32]
                })
              }).on('dragend', (e: any) => {
                 const newPos = e.target.getLatLng();
                 if (i === 0) setRouteOrigin([newPos.lat, newPos.lng]);
              });
          },
          show: false
        }).addTo(mapRef.current!);

        routingControlRef.current.on('routesfound', (e: any) => {
          const routes = e.routes;
          const summary = routes[0].summary;
          setRouteInfo({
            distance: (summary.totalDistance / 1000).toFixed(1) + ' km',
            duration: Math.round(summary.totalTime / 60) + ' min'
          });

          // Check for collision if NOT using ORS
          if (!orsKey && avoidClosures) {
              const routePoly = L.polyline(routes[0].coordinates);
              const collision = roadClosures.find(c => {
                  const p = L.latLng(c.coords[0], c.coords[1]);
                  return routes[0].coordinates.some((pt: L.LatLng) => p.distanceTo(pt) < 50);
              });
              if (collision) {
                 alert(`⚠️ ATENCIÓN: La ruta pasa por ${collision.name} (ZONA CORTADA). Intenta rodearla moviendo los puntos.`);
              }
          }
        });
      }
    } else {
        if (routingControlRef.current && mapRef.current) {
            mapRef.current.removeControl(routingControlRef.current);
            routingControlRef.current = null;
        }
    }
  }, [incidents, selectedIncidentId, activeStaff, roadClosures, routeOrigin, showRoute]);

  const handleMapSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (mapSearchQuery.length < 3) return;
    
    try {
      const queryText = mapSearchQuery.toLowerCase().includes('benalmádena') ? mapSearchQuery : `${mapSearchQuery}, Benalmádena`;
      const response = await fetch(`https://photon.komoot.io/api/?q=${encodeURIComponent(queryText)}&limit=1`);
      const data = await response.json();
      
      if (data && data.features && data.features.length > 0) {
        const feat = data.features[0];
        const c: [number, number] = [feat.geometry.coordinates[1], feat.geometry.coordinates[0]];
        mapRef.current?.flyTo(c, 18);
        
        // --- OVERPASS API: Paint Street Red (Using BBOX for Benalmadena) ---
        try {
           const streetName = feat.properties.street || feat.properties.name;
           if (streetName) {
             const bbox = "36.55,-4.59,36.65,-4.45"; // Benalmadena area
             const overpassQuery = `[out:json][timeout:25];way["name"~"${streetName}",i](${bbox});out geom;`;
             const overpassRes = await fetch(`https://overpass-api.de/api/interpreter?data=${encodeURIComponent(overpassQuery)}`);
             const overpassData = await overpassRes.json();
             
             if (overpassData.elements && overpassData.elements.length > 0) {
                const combinedPath: [number, number][] = [];
                overpassData.elements.forEach((el: any) => {
                  if (el.geometry) {
                    const polyCoords = el.geometry.map((g: any) => [g.lat, g.lon]);
                    combinedPath.push(...polyCoords);
                    L.polyline(polyCoords, { color: 'red', weight: 12, opacity: 0.8 }).addTo(mapRef.current!).bindPopup(`CALLE: ${streetName}`);
                  }
                });

                if (confirm(`He encontrado la ${streetName}. ¿Deseas marcarla como calle CERRADA permanentemente en el sistema?`)) {
                   const { error: insErr } = await supabase.from('road_closures').insert({
                      name: `${streetName}`,
                      coords: c,
                      path: combinedPath
                   });
                   if (insErr) {
                      console.error("DEBUG SUPABASE ERROR:", insErr);
                      alert(`ERROR CRÍTICO DB: ${insErr.message}\nCódigo: ${insErr.code}\nDetalle: ${insErr.details || 'Sin detalles'}\n\nPor favor, asegúrate de haber ejecutado la REPARACIÓN de base de datos en CONFIGURACIÓN.`);
                   } else {
                      fetchRoadClosures();
                      alert("Calle cerrada y guardada con éxito.");
                   }
                }
             }
           }
        } catch(ovErr) { console.warn('Overpass failed', ovErr); }
        // --------------------------------------------

        const highlightIcon = L.divIcon({
          className: 'custom-div-icon',
          html: `<div class="size-20 bg-red-600/20 rounded-full border-4 border-red-600 animate-ping"></div>`,
          iconSize: [80, 80],
          iconAnchor: [40, 40]
        });
        L.marker(c, { icon: highlightIcon }).addTo(mapRef.current!);
      }
    } catch(e) { console.error(e); }
  };

  const geocodeAndSetRouting = async (type: 'origin' | 'dest') => {
    const query = type === 'origin' ? originNameSearch : destNameSearch;
    if (!query) return;
    try {
      const q = query.toLowerCase().includes('benalmádena') ? query : `${query}, Benalmádena`;
      const res = await fetch(`https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=1`);
      const data = await res.json();
      if (data.features?.length > 0) {
        const coords = data.features[0].geometry.coordinates;
        const latlng: [number, number] = [coords[1], coords[0]];
        if (type === 'origin') {
          setRouteOrigin(latlng);
          mapRef.current?.flyTo(latlng, 17);
        } else {
           // Move destination manually via search
           // We'll update a temporary override or just use the flying effect
           // For routing machine, we use the selectedIncident.coords by default.
           // If user search dest, we set routeOrigin to something else? No.
           // Let's allow overriding destination if needed.
           setRouteOrigin([latlng[0], latlng[1]]); 
           alert("Destino fijado mediante búsqueda.");
        }
        setRoutingActive(true);
        setShowRoute(true);
      } else {
        alert("No se encontró la dirección en Benalmádena.");
      }
    } catch (e) {
      console.error(e);
      alert("Error en el servicio de geolocalización.");
    }
  };

  const handleAddClosure = async (latlng: L.LatLng, force: boolean = false) => {
    if (!isAddingClosure && !force) return;
    const name = prompt("Nombre o descripción del corte de carretera:");
    if (!name) return;
    
    try {
      const { error } = await supabase.from('road_closures').insert({
        name,
        coords: [latlng.lat, latlng.lng],
        path: [] // Initialize with empty path if not using Overpass search
      });
      
      if (error) {
        alert("Error al guardar el corte: " + error.message);
      } else {
        alert("¡Calle cortada correctamente!");
        fetchRoadClosures();
      }
    } catch (e) {
      console.error(e);
      alert("Error inesperado al conectar con la base de datos.");
    } finally {
      setIsAddingClosure(false);
    }
  };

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
    <div className="flex h-full bg-background-dark">
      {/* Menú Contextual (Click Derecho) - ARREGLADO */}
      {contextMenu && (
        <div 
          style={{ 
            top: contextMenu.y, 
            left: contextMenu.x,
            transform: `${(contextMenu.x || 0) > (window?.innerWidth || 0) - 320 ? 'translateX(-100%)' : ''} ${(contextMenu.y || 0) > (window?.innerHeight || 0) - 350 ? 'translateY(-100%)' : ''}`.trim()
          }} 
          className="fixed z-[99999] bg-card-dark/95 border border-white/20 rounded-3xl shadow-[0_32px_128px_rgba(0,0,0,0.8)] p-2 w-72 backdrop-blur-3xl"
        >
          <div className="px-5 py-3 border-b border-white/5 mb-2">
             <p className="text-[9px] font-black text-primary uppercase tracking-[0.2em] mb-1">Acciones Rápidas</p>
             <p className="text-[7px] font-mono text-white/40">{contextMenu.latlng?.lat.toFixed(6) || '0'}, {contextMenu.latlng?.lng.toFixed(6) || '0'}</p>
          </div>
          
          <div className="space-y-1">
             <button 
               className="w-full text-left p-4 text-[11px] font-black uppercase text-white hover:bg-red-600 hover:scale-[1.02] active:scale-95 rounded-2xl flex items-center gap-4 transition-all group"
               onClick={() => {
                 localStorage.setItem('pending_coords', JSON.stringify([contextMenu.latlng.lat, contextMenu.latlng.lng]));
                 setCurrentView(View.NEW_INCIDENT);
                 setContextMenu(null);
               }}
             >
               <div className="size-10 bg-red-600/20 text-red-500 rounded-xl flex items-center justify-center border border-red-600/20 group-hover:bg-red-600 group-hover:text-white transition-colors">
                  <span className="material-symbols-outlined text-[20px]">add_alert</span>
               </div>
               <span>NUEVA INCIDENCIA</span>
             </button>
             
             <button 
               className="w-full text-left p-4 text-[11px] font-black uppercase text-white hover:bg-green-600 hover:scale-[1.02] active:scale-95 rounded-2xl flex items-center gap-4 transition-all group"
               onClick={() => {
                 setRouteOrigin([contextMenu.latlng.lat, contextMenu.latlng.lng]);
                 setRoutingActive(true);
                 setShowRoute(true); // Must be true for the effect to render the control
                 setContextMenu(null);
               }}
             >
               <div className="size-10 bg-green-600/20 text-green-500 rounded-xl flex items-center justify-center border border-green-600/20 group-hover:bg-green-600 group-hover:text-white transition-colors">
                  <span className="material-symbols-outlined text-[20px]">location_searching</span>
               </div>
               <span>FIJAR ORIGEN RUTA</span>
             </button>

             <button 
               className="w-full text-left p-4 text-[11px] font-black uppercase text-white hover:bg-orange-600 hover:scale-[1.02] active:scale-95 rounded-2xl flex items-center gap-4 transition-all group"
               onClick={() => {
                 handleAddClosure(contextMenu.latlng, true); // Direct call bypasses state check
                 setContextMenu(null);
               }}
             >
               <div className="size-10 bg-orange-600/20 text-orange-500 rounded-xl flex items-center justify-center border border-orange-600/20 group-hover:bg-orange-600 group-hover:text-white transition-colors">
                  <span className="material-symbols-outlined text-[20px]">block</span>
               </div>
               <span>CORTAR CALLE AQUÍ</span>
             </button>
          </div>
        </div>
      )}

      {/* Banner de Notificación de Nuevo Aviso */}
      {showNotificationBanner && lastNotification && (
        <div className="fixed top-24 left-1/2 -translate-x-1/2 z-[10000] w-full max-w-md px-4 animate-in slide-in-from-top duration-700">
           <div className="bg-primary/90 backdrop-blur-2xl border border-white/20 p-4 rounded-2xl shadow-[0_20px_50px_rgba(0,0,0,0.5)] flex items-center justify-between gap-4">
              <div className="flex items-center gap-3 text-white">
                 <div className="size-10 bg-white/10 rounded-xl flex items-center justify-center">
                    <span className="material-symbols-outlined text-xl animate-pulse">notifications_active</span>
                 </div>
                 <p className="text-[10px] font-black uppercase tracking-wider">{lastNotification}</p>
              </div>
              <button 
                onClick={() => setShowNotificationBanner(false)}
                className="size-8 rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-all active:scale-90"
              >
                <span className="material-symbols-outlined text-sm">close</span>
              </button>
           </div>
        </div>
      )}

      {activePanicAlerts.length > 0 && (
        <div className="fixed bottom-12 left-1/2 -translate-x-1/2 z-[20000] w-full max-w-md px-4 space-y-3">
          {activePanicAlerts.map(p => (
            <div key={p.id} className="bg-red-600 text-white p-4 rounded-2xl shadow-[0_0_80px_rgba(220,38,38,0.5)] border-2 border-white/40 flex items-center gap-4 animate-in slide-in-from-bottom duration-500">
              <div className="size-12 bg-white/20 rounded-xl flex items-center justify-center animate-ping">
                <span className="material-symbols-outlined text-2xl font-black">warning</span>
              </div>
              <div className="flex-1">
                <h2 className="text-xs font-black uppercase tracking-tighter leading-none opacity-80">¡ALERTA DE PÁNICO!</h2>
                <p className="font-bold text-sm mt-0.5">{p.indicative} - {p.name}</p>
              </div>
              <button onClick={async () => {
                await supabase.from('staff').update({ status: 'AVAILABLE' }).eq('id', p.id);
                fetchStaff();
              }} className="bg-white text-red-600 size-10 rounded-xl flex items-center justify-center shadow-lg active:scale-90 transition-all">
                <span className="material-symbols-outlined">restart_alt</span>
              </button>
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
        <div id="map" className="flex-1 z-0">
           {/* Map Search Controls Overlay */}
           <div className="absolute top-6 left-1/2 -translate-x-1/2 z-[1000] flex gap-3">
              <form onSubmit={handleMapSearch} className="bg-card-dark/80 backdrop-blur-md border border-white/20 p-2 rounded-2xl flex gap-2 shadow-2xl">
                 <input 
                   placeholder="Buscar calle..." 
                   value={mapSearchQuery} 
                   onChange={e => setMapSearchQuery(e.target.value)}
                   className="bg-transparent border-none text-white text-xs font-bold px-4 w-60 focus:ring-0" 
                 />
                 <button type="submit" className="bg-primary size-10 rounded-xl flex items-center justify-center text-white"><span className="material-symbols-outlined text-lg">search</span></button>
              </form>
              <button 
                onClick={() => setIsAddingClosure(!isAddingClosure)}
                className={`flex items-center gap-3 px-6 rounded-2xl border-2 font-black text-[10px] uppercase tracking-widest transition-all ${isAddingClosure ? 'bg-red-600 border-white text-white animate-pulse' : 'bg-card-dark/80 border-white/20 text-[#92adc9] backdrop-blur-md hover:border-red-500'}`}
              >
                <span className="material-symbols-outlined text-sm">{isAddingClosure ? 'block' : 'add_road'}</span>
                {isAddingClosure ? 'MARCANDO CORTE...' : 'Cerrar Carretera'}
              </button>
           </div>
        </div>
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
          
          {/* HERRAMIENTAS DE MAPA (RUTAS Y CORTES) */}
          <section className="bg-primary/5 rounded-3xl border border-primary/20 p-6 space-y-6">
            <div className="flex items-center gap-3">
              <span className="material-symbols-outlined text-primary">analytics</span>
              <p className="text-[10px] font-black text-[#92adc9] uppercase tracking-widest">Herramientas de Mapa</p>
            </div>

            {/* Rutas */}
            <div className="space-y-3">
              <div className="flex justify-between items-center">
                <p className="text-[9px] font-black text-white uppercase italic">Cálculo de Rutas</p>
                <button 
                  onClick={() => setIsSelectingOrigin(!isSelectingOrigin)}
                  className={`px-3 py-1 rounded-lg text-[8px] font-black uppercase transition-all ${isSelectingOrigin ? 'bg-orange-500 text-white animate-pulse' : 'bg-white/5 text-[#92adc9]'}`}
                  title="Haz clic en el mapa para situar el origen"
                >
                  {isSelectingOrigin ? 'PULSANDO MAPA...' : 'CAMBIAR ORIGEN'}
                </button>
                <button 
                  onClick={() => setRoutingActive(!routingActive)}
                  className={`px-3 py-1 rounded-lg text-[8px] font-black uppercase transition-all ${routingActive ? 'bg-primary text-white shadow-lg shadow-primary/30' : 'bg-white/5 text-[#92adc9]'}`}
                >
                  {routingActive ? 'DESACTIVAR' : 'ACTIVAR'}
                </button>
              </div>
              {routingActive && (
                 <div className="bg-black/30 p-4 rounded-2xl border border-white/5 space-y-3 animate-in fade-in zoom-in duration-300">
                    <div className="flex justify-between items-center">
                       <p className="text-[9px] font-bold text-primary">DISTANCIA:</p>
                       <p className="text-sm font-black text-white">{routeInfo.distance}</p>
                    </div>
                    <div className="flex justify-between items-center">
                       <p className="text-[9px] font-bold text-primary">TIEMPO:</p>
                       <p className="text-sm font-black text-white">{routeInfo.duration}</p>
                    </div>
                     <p className="text-[8px] font-medium text-[#92adc9]/60 italic leading-tight border-t border-white/5 pt-2 mt-2">
                        Arrastra los marcadores en el mapa o usa el botón derecho para cambiar el origen.
                     </p>
                  </div>
               )}

               {/* Búsqueda por Calle para Ruta */}
               <div className="bg-black/20 p-4 rounded-2xl border border-white/5 space-y-3">
                  <p className="text-[8px] font-black text-primary uppercase">Búsqueda por Dirección</p>
                  <div className="space-y-2">
                     <div className="relative">
                       <input 
                         placeholder="Calle Origen..." 
                         value={originNameSearch}
                         onChange={e => setOriginNameSearch(e.target.value)}
                         onKeyDown={e => e.key === 'Enter' && geocodeAndSetRouting('origin')}
                         className="w-full bg-border-dark/50 border-none rounded-xl px-3 py-2 text-[10px] font-bold text-white focus:ring-1 focus:ring-primary"
                       />
                       <button onClick={() => geocodeAndSetRouting('origin')} className="absolute right-2 top-1/2 -translate-y-1/2 text-primary hover:text-white transition-colors">
                         <span className="material-symbols-outlined text-sm">search_check</span>
                       </button>
                     </div>
                     
                     <div className="relative">
                       <input 
                         placeholder="Calle Destino (Opcional)..." 
                         value={destNameSearch}
                         onChange={e => setDestNameSearch(e.target.value)}
                         onKeyDown={e => e.key === 'Enter' && geocodeAndSetRouting('dest')}
                         className="w-full bg-border-dark/50 border-none rounded-xl px-3 py-2 text-[10px] font-bold text-white focus:ring-1 focus:ring-primary"
                       />
                       <button onClick={() => geocodeAndSetRouting('dest')} className="absolute right-2 top-1/2 -translate-y-1/2 text-primary hover:text-white transition-colors">
                         <span className="material-symbols-outlined text-sm">search_check</span>
                       </button>
                     </div>

                     {selectedIncidentId && (
                       <div className="p-2 bg-primary/10 rounded-xl border border-primary/20">
                         <p className="text-[8px] text-primary font-black uppercase">Destino Actual: {selectedIncident?.type}</p>
                         <p className="text-[7px] text-white opacity-50 truncate">{selectedIncident?.location}</p>
                       </div>
                     )}
                  </div>
               </div>
            </div>

            {/* Cortes de Carretera */}
            <div className="space-y-3">
               <div className="flex justify-between items-center">
                  <p className="text-[9px] font-black text-white uppercase italic">Carreteras Cortadas</p>
                  <button 
                    onClick={() => setIsAddingClosure(true)}
                    className={`size-8 rounded-xl flex items-center justify-center transition-all ${isAddingClosure ? 'bg-red-600 text-white animate-pulse' : 'bg-white/5 text-white hover:bg-white/10'}`}
                  >
                    <span className="material-symbols-outlined text-sm">add</span>
                  </button>
               </div>
               <div className="space-y-2 max-h-40 overflow-y-auto custom-scrollbar">
                  {roadClosures.map(c => (
                    <div key={c.id} className="bg-black/30 p-3 rounded-xl border border-white/5 flex items-center justify-between group">
                       <p className="text-[9px] font-black text-[#92adc9] uppercase truncate flex-1">{c.name}</p>
                       <button 
                         onClick={async () => {
                           if (confirm(`¿Eliminar corte de ${c.name}?`)) {
                              await supabase.from('road_closures').delete().eq('id', c.id);
                              fetchRoadClosures();
                           }
                         }}
                         className="size-6 bg-red-600/10 text-red-500 rounded-lg flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all hover:bg-red-600 hover:text-white"
                       >
                          <span className="material-symbols-outlined text-[14px]">delete</span>
                       </button>
                    </div>
                  ))}
                  {roadClosures.length === 0 && <p className="text-[8px] text-center opacity-30 uppercase font-black">No hay cortes activos</p>}
               </div>
            </div>
          </section>

          {/* Sección de Equipos (NUEVO) */}
          <div className="space-y-4">
            <div className="flex justify-between items-center pr-2">
               <h3 className="text-white text-[10px] font-black uppercase tracking-[0.3em] pl-1 border-l-2 border-green-500">Equipos de Respuesta</h3>
               <button onClick={() => setCurrentView('STAFF')} className="text-[10px] font-black text-primary uppercase">Gestionar</button>
            </div>
            {teams.length === 0 ? (
              <p className="text-[10px] text-[#92adc9]/40 italic pl-1">No hay equipos creados</p>
            ) : (
              <div className="grid grid-cols-1 gap-3">
                {teams.map(team => (
                  <div key={team.id} className="p-5 rounded-3xl border-2 border-green-600/30 bg-green-600/5 flex items-center gap-4">
                    <div className="flex-1">
                      <h5 className="text-white text-[13px] font-black uppercase italic">{team.name}</h5>
                      <p className="text-green-500 text-[9px] font-black uppercase tracking-tighter mt-1">{team.members?.length || 0} EFECTIVOS</p>
                    </div>
                    {selectedIncident && (
                      <button 
                        onClick={async () => {
                          for (const pid of (team.members || [])) {
                            await handleDispatchPerson(pid);
                          }
                        }}
                        className="bg-green-600 size-10 rounded-xl text-white shadow-lg flex items-center justify-center hover:brightness-110 active:scale-90 transition-all"
                      >
                        <span className="material-symbols-outlined text-lg">group_add</span>
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <h3 className="text-white text-[10px] font-black uppercase tracking-[0.3em] pl-1 border-l-2 border-primary">Personal en Servicio</h3>
          {[Department.POLICE, Department.FIRE, Department.CIVIL_PROTECTION].map(dept => {
            const deptStaff = activeStaff.filter(s => s.department === dept);
            if (deptStaff.length === 0) return null;
            return (
              <div key={dept} className="space-y-4">
                <p className="text-[9px] font-black text-[#92adc9] uppercase tracking-widest opacity-50">{dept}</p>
                <div className="grid grid-cols-1 gap-3">
                  {deptStaff.map(person => {
                    const distance = selectedIncident && person.lastCoords ? (
                      L.latLng(selectedIncident.coords[0], selectedIncident.coords[1]).distanceTo(L.latLng(person.lastCoords[0], person.lastCoords[1])) / 1000
                    ).toFixed(1) : null;
                    const statusColor = getStatusColor(person.status);

                    return (
                      <div 
                        key={person.id} 
                        onClick={() => setSelectedPersonId(selectedPersonId === person.id ? null : person.id)}
                        className={`p-4 rounded-2xl border transition-all cursor-pointer group relative ${selectedPersonId === person.id ? 'bg-primary/20 border-primary shadow-lg' : 'bg-black/20 border-white/5 hover:border-white/20'}`}
                      >
                        <div className="flex items-center gap-3">
                          <div className={`size-10 rounded-xl flex items-center justify-center relative ${statusColor}`}>
                            <span className="material-symbols-outlined text-white text-lg">{person.department === Department.POLICE ? 'local_police' : 'medical_services'}</span>
                            <div className={`absolute -bottom-1 -right-1 size-3 rounded-full border-2 border-background-dark ${person.status === 'AVAILABLE' ? 'bg-green-500' : 'bg-red-500'}`}></div>
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex justify-between items-start">
                              <h4 className="text-white font-bold text-sm uppercase truncate">{person.indicative}</h4>
                              {distance && <span className="text-[10px] font-black text-primary bg-primary/10 px-2 py-0.5 rounded-full whitespace-nowrap">{distance} km</span>}
                            </div>
                            <p className="text-[#92adc9] text-[10px] uppercase font-black tracking-widest">{person.role}</p>
                          </div>
                        </div>

                        {selectedIncident && person.status === 'AVAILABLE' && (
                          <div className="absolute right-4 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 transition-opacity">
                             <button onClick={(e) => { e.stopPropagation(); handleDispatchPerson(person.id); }} className="bg-primary size-10 rounded-xl text-white shadow-xl flex items-center justify-center hover:brightness-110 active:scale-90 transition-all">
                                <span className="material-symbols-outlined text-lg">send_to_mobile</span>
                             </button>
                          </div>
                        )}

                        {selectedPersonId === person.id && (
                          <div className="pt-4 mt-4 border-t border-white/5 animate-in slide-in-from-top-2 duration-300">
                             <p className="text-[10px] font-black text-[#92adc9] uppercase mb-2">Datos de Contacto</p>
                             <a 
                               href={`tel:${person.phoneNumber}`} 
                               onClick={(e) => e.stopPropagation()}
                               className="flex items-center gap-3 bg-white/5 p-4 rounded-2xl border border-white/5 hover:bg-white/10 transition-colors"
                             >
                                <span className="material-symbols-outlined text-green-500">call</span>
                                <div className="flex-1">
                                   <p className="text-white font-mono font-black tracking-widest">{person.phoneNumber || 'Sin teléfono'}</p>
                                   <p className="text-[8px] font-black text-[#92adc9] uppercase mt-0.5">Toca para llamar ahora</p>
                                </div>
                             </a>
                          </div>
                        )}
                      </div>
                    );
                  })}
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
                  <div className="bg-white/5 border border-white/5 p-6 rounded-3xl space-y-4">
                    <h4 className="text-[10px] font-black text-primary uppercase tracking-[0.2em] mb-4">Herramientas de Respuesta</h4>
                    <div className="flex gap-4">
                      <button 
                        onClick={() => setShowRoute(!showRoute)}
                        className={`flex-1 h-14 rounded-2xl font-black uppercase text-[10px] flex items-center justify-center gap-2 border-2 transition-all ${showRoute ? 'bg-primary border-primary text-white shadow-lg' : 'bg-transparent border-white/10 text-[#92adc9] hover:border-primary/50'}`}
                      >
                        <span className="material-symbols-outlined text-sm">{showRoute ? 'directions_off' : 'directions'}</span>
                        {showRoute ? 'Ocultar Ruta' : 'Trazar Ruta'}
                      </button>
                      <a 
                        href={`https://www.google.com/maps/dir/?api=1&destination=${selectedIncident.coords[0]},${selectedIncident.coords[1]}`} 
                        target="_blank" 
                        className="flex-1 h-14 bg-white/5 border border-white/10 rounded-2xl font-black uppercase text-[10px] flex items-center justify-center gap-2 text-[#92adc9] hover:bg-white/10 hover:text-white transition-all"
                      >
                        <span className="material-symbols-outlined text-sm">open_in_new</span> Google Maps
                      </a>
                    </div>
                  </div>

                  <div className="bg-black/20 p-6 rounded-3xl border border-white/5 space-y-4 shadow-inner">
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
