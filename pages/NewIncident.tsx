
import React, { useState, useEffect, useRef } from 'react';
import L from 'leaflet';
import { View, IncidentType, Priority, Incident, ChatMessage } from '../types';
import { supabase } from '../lib/supabase';

interface NewIncidentProps {
  setCurrentView: (view: View) => void;
  onSystemMessage: (msg: ChatMessage) => void;
}

const NewIncident: React.FC<NewIncidentProps> = ({ setCurrentView, onSystemMessage }) => {
  const [selectedType, setSelectedType] = useState<IncidentType | string>('');
  const [customTypeName, setCustomTypeName] = useState('');
  const [selectedPriority, setSelectedPriority] = useState<Priority>(Priority.P1);
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [description, setDescription] = useState('');
  const [coords, setCoords] = useState<[number, number]>([36.595, -4.52]);
  const [isSearching, setIsSearching] = useState(false);

  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);

  const playSiren = () => {
    const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
    const duration = 3000;
    const oscillator = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();
    oscillator.type = 'triangle';
    oscillator.connect(gainNode);
    gainNode.connect(audioCtx.destination);
    const now = audioCtx.currentTime;
    oscillator.frequency.setValueAtTime(440, now);
    for (let i = 0; i < duration / 1000; i += 0.5) {
      oscillator.frequency.exponentialRampToValueAtTime(880, now + i + 0.25);
      oscillator.frequency.exponentialRampToValueAtTime(440, now + i + 0.5);
    }
    gainNode.gain.setValueAtTime(0.1, now);
    gainNode.gain.exponentialRampToValueAtTime(0.01, now + (duration / 1000));
    oscillator.start();
    oscillator.stop(now + (duration / 1000));
  };

  const searchAddress = async () => {
    if (address.length < 4) return;
    setIsSearching(true);
    try {
      const query = encodeURIComponent(`${address}, Benalmádena, Málaga, España`);
      const response = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${query}&limit=1`);
      const data = await response.json();
      if (data && data.length > 0) {
        const newCoords: [number, number] = [parseFloat(data[0].lat), parseFloat(data[0].lon)];
        setCoords(newCoords);
        if (mapRef.current && markerRef.current) {
          markerRef.current.setLatLng(newCoords);
          mapRef.current.flyTo(newCoords, 17);
        }
      } else {
        alert("Dirección no encontrada.");
      }
    } catch (error) {
      console.error(error);
    } finally {
      setIsSearching(false);
    }
  };

  useEffect(() => {
    if (!mapRef.current) {
      mapRef.current = L.map('picker-map', { zoomControl: false, attributionControl: false }).setView([36.595, -4.52], 14);
      L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png').addTo(mapRef.current);
      markerRef.current = L.marker([36.595, -4.52], {
        draggable: false,
        icon: L.divIcon({
          className: 'custom-div-icon',
          html: '<div class="size-10 bg-primary rounded-full border-4 border-white flex items-center justify-center shadow-2xl animate-pulse"><span class="material-symbols-outlined text-white">location_on</span></div>',
          iconSize: [40, 40],
          iconAnchor: [20, 40]
        })
      }).addTo(mapRef.current);
    }
  }, []);

  const handleTypeSelection = (type: IncidentType) => {
    if (type === IncidentType.OTROS) {
      const custom = prompt("¿DE QUÉ INCIDENTE SE TRATA? (Escriba el tipo)");
      if (custom && custom.trim() !== "") {
        const upperCustom = custom.trim().toUpperCase();
        setCustomTypeName(upperCustom);
        setSelectedType(upperCustom);
      } else if (customTypeName) {
        // Si ya había uno personalizado y cancela, mantenemos el que estaba
        setSelectedType(customTypeName);
      } else {
        setSelectedType(IncidentType.OTROS);
      }
    } else {
      setSelectedType(type);
      // No reseteamos customTypeName por si el usuario quiere volver a él, 
      // pero el tipo seleccionado pasa a ser el predeterminado pulsado.
    }
  };

  const handleCreate = async () => {
    if (!selectedType) {
      alert('Debe seleccionar un tipo de incidente.');
      return;
    }
    if (!address || !description || !phone) {
      alert('Los campos Dirección, Teléfono y Observaciones son obligatorios.');
      return;
    }

    const incidentId = `INC-${Date.now().toString().slice(-6)}`;

    const newIncident: any = {
      id: incidentId,
      type: selectedType,
      location: address,
      coords: coords,
      time: new Date().toISOString(), // Use ISO string for DB timestamptz
      priority: selectedPriority,
      color: selectedPriority.includes('CRÍTICA') ? 'red' : selectedPriority.includes('GRAVE') ? 'orange' : 'blue',
      assigned_personnel: [],
      description: description,
      phone: phone,
      timeline: [{
        time: new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }),
        user: 'SALA',
        action: 'APERTURA DE INCIDENTE'
      }],
      created_at: new Date().toISOString()
    };

    const { error } = await supabase.from('incidents').insert(newIncident);

    if (error) {
      console.error('Error creating incident:', error);
      alert('Error al crear incidencia en la base de datos.');
      return;
    }

    onSystemMessage({
      id: Date.now(),
      time: new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }),
      msg: `ALERTA: Nueva incidencia ${incidentId} [${selectedType}] en ${address}`,
      from: 'SISTEMA'
    });

    playSiren();
    setCurrentView('DASHBOARD');
  };

  const incidentTypesByCategory = {
    "POLICÍA": [IncidentType.ROBO, IncidentType.AGRESION, IncidentType.ALTERCADO, IncidentType.V_GENERO],
    "SANITARIO": [IncidentType.INFARTO, IncidentType.ACCIDENTE, IncidentType.CAIDA, IncidentType.INCONSCIENTE],
    "BOMBEROS": [IncidentType.INC_VIVIENDA, IncidentType.INC_FORESTAL, IncidentType.RESCATE, IncidentType.APERTURA],
    "TRÁFICO": [IncidentType.COLISION, IncidentType.ATROPELLO],
    "ADMINISTRACIÓN": [IncidentType.OTROS]
  };

  return (
    <div className="flex h-full bg-background-dark p-6 overflow-y-auto custom-scrollbar">
      <div className="max-w-7xl mx-auto w-full grid grid-cols-1 lg:grid-cols-2 gap-8 pb-20">
        <div className="space-y-6">
          <div className="flex items-center gap-4">
            <button onClick={() => setCurrentView('DASHBOARD')} className="p-3 bg-border-dark rounded-2xl text-white hover:bg-primary transition-all shadow-lg">
              <span className="material-symbols-outlined">arrow_back</span>
            </button>
            <h1 className="text-3xl font-black text-white uppercase italic tracking-tighter">Nueva Intervención</h1>
          </div>

          <div className="bg-card-dark p-8 rounded-[40px] border border-border-dark space-y-8 shadow-2xl border-t-primary/20 relative overflow-hidden">
            <div className="space-y-6">
              {Object.entries(incidentTypesByCategory).map(([cat, types]) => (
                <div key={cat} className="space-y-3">
                  <h3 className="text-[10px] font-black text-primary uppercase tracking-[0.2em] ml-1 opacity-70">{cat}</h3>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                    {types.map(t => {
                      const isOthers = t === IncidentType.OTROS;
                      const isSelected = selectedType === t || (isOthers && customTypeName !== '' && selectedType === customTypeName);
                      const displayLabel = (isOthers && customTypeName !== '') ? customTypeName : t;

                      return (
                        <button
                          key={t}
                          onClick={() => handleTypeSelection(t)}
                          className={`py-3 px-2 rounded-xl text-[9px] font-black border-2 transition-all leading-tight min-h-[54px] flex items-center justify-center text-center uppercase ${isSelected ? 'bg-primary border-primary text-white shadow-[0_0_20px_rgba(19,127,236,0.3)] scale-105 z-10' : 'bg-transparent border-border-dark text-[#92adc9] hover:border-white/20'}`}
                        >
                          <span className="line-clamp-2">{displayLabel}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            <div className="space-y-5 pt-6 border-t border-border-dark">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-[10px] font-black text-[#92adc9] uppercase tracking-widest ml-1">Teléfono Alertante *</label>
                  <div className="relative">
                    <span className="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-[#92adc9] text-xl">call</span>
                    <input value={phone} onChange={e => setPhone(e.target.value)} className="w-full bg-border-dark/50 border-white/5 rounded-2xl h-14 text-white pl-12 pr-6 font-bold focus:ring-2 focus:ring-primary" placeholder="600 000 000" />
                  </div>
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] font-black text-[#92adc9] uppercase tracking-widest ml-1">Prioridad del Aviso</label>
                  <div className="flex gap-1 bg-black/20 p-1 rounded-2xl border border-white/5">
                    {[Priority.P1, Priority.P2, Priority.P3, Priority.P4].map(p => (
                      <button key={p} onClick={() => setSelectedPriority(p)} className={`flex-1 py-3 rounded-xl text-[9px] font-black transition-all ${selectedPriority === p ? 'bg-white text-black shadow-lg' : 'text-[#92adc9] hover:bg-white/5'}`}>
                        {p.split(' - ')[0]}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-[10px] font-black text-[#92adc9] uppercase tracking-widest ml-1">Ubicación / Dirección *</label>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <span className="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-[#92adc9] text-xl">location_on</span>
                    <input value={address} onChange={e => setAddress(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && searchAddress()} className="w-full bg-border-dark/50 border-white/5 rounded-2xl h-14 text-white pl-12 pr-6 font-bold focus:ring-2 focus:ring-primary" placeholder="Escriba calle o plaza..." />
                  </div>
                  <button onClick={searchAddress} disabled={isSearching} className="bg-border-dark px-6 rounded-2xl text-white font-black text-[10px] uppercase hover:bg-primary transition-all disabled:opacity-50">
                    {isSearching ? '...' : 'Ubicar'}
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-[10px] font-black text-[#92adc9] uppercase ml-1">Observaciones de Sala *</label>
                <textarea value={description} onChange={e => setDescription(e.target.value)} className="w-full h-28 bg-border-dark/50 border-white/5 rounded-2xl text-white p-5 font-medium resize-none placeholder:text-white/10 focus:ring-2 focus:ring-primary" placeholder="Describa brevemente la situación reportada por el alertante..." />
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-6">
          <div className="flex-1 bg-card-dark rounded-[48px] overflow-hidden border border-border-dark relative shadow-2xl min-h-[500px] group">
            <div id="picker-map" className="h-full w-full"></div>
            <div className="absolute top-6 left-6 z-[1000] bg-black/60 backdrop-blur-md px-4 py-2 rounded-xl border border-white/10 pointer-events-none group-hover:opacity-0 transition-opacity">
              <p className="text-[9px] font-black text-white uppercase tracking-widest">Previsualización GPS</p>
            </div>
          </div>

          <button
            onClick={handleCreate}
            className="w-full bg-primary py-8 rounded-[40px] text-2xl font-black text-white shadow-[0_20px_50px_rgba(19,127,236,0.3)] hover:brightness-110 active:scale-95 transition-all uppercase tracking-widest flex items-center justify-center gap-6 border-b-8 border-black/20"
          >
            <span className="material-symbols-outlined text-4xl animate-pulse">send_to_mobile</span>
            Despachar Aviso
          </button>
        </div>
      </div>
    </div>
  );
};

export default NewIncident;
