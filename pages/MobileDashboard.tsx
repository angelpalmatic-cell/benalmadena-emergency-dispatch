
import React, { useState, useEffect, useRef } from 'react';
import L from 'leaflet';
import { Personnel, Incident, ChatMessage } from '../types';
import { supabase } from '../lib/supabase';
import { siren } from '../lib/siren';

interface MobileDashboardProps {
  currentUser: Personnel;
  onSendMessage: (msg: ChatMessage) => void;
}

const MobileDashboard: React.FC<MobileDashboardProps> = ({ currentUser, onSendMessage }) => {
  const [assignedIncident, setAssignedIncident] = useState<Incident | null>(null);
  const [showAlert, setShowAlert] = useState(false);
  const [showFeedbackModal, setShowFeedbackModal] = useState(false);
  const [feedbackText, setFeedbackText] = useState('');
  const [myStatus, setMyStatus] = useState<string>(currentUser.status);

  const [panicClicks, setPanicClicks] = useState(0);
  const [panicConfirmed, setPanicConfirmed] = useState(false);
  const panicTimer = useRef<any>(null);

  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const lastAlertedId = useRef<string | null>(null);
  const watchIdRef = useRef<number | null>(null);
  const [needsPermission, setNeedsPermission] = useState(false);
  const [pushStatus, setPushStatus] = useState<'IDLE' | 'REGISTERING' | 'ACTIVE' | 'ERROR'>('IDLE');
  const [gpsDebug, setGpsDebug] = useState<string>('Esperando señal...');
  const [gpsTesting, setGpsTesting] = useState(false);

  const testGps = async () => {
    setGpsTesting(true);
    setGpsDebug('Probando conexión DB...');
    try {
      navigator.geolocation.getCurrentPosition(async (pos) => {
        const { latitude, longitude } = pos.coords;
        const { error } = await supabase.from('staff').update({ lastCoords: [latitude, longitude] }).eq('id', currentUser.id);
        if (error) throw error;
        setGpsDebug('✓ GPS Conectado y Guardado');
      }, (err) => setGpsDebug(`Error Local: ${err.message}`));
    } catch(e: any) {
      setGpsDebug(`Error DB: ${e.message}`);
    }
    setGpsTesting(false);
  };
  const [showDiagnosticModal, setShowDiagnosticModal] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [debugEndpoint, setDebugEndpoint] = useState<string>('');
  const [isIPhone, setIsIPhone] = useState(false);

  useEffect(() => {
    // Check initial status
    if (Notification.permission === 'granted') {
      window.navigator.serviceWorker.ready.then(reg => {
        reg.pushManager.getSubscription().then(sub => {
          if (sub) {
            setPushStatus('ACTIVE');
            setDebugEndpoint(sub.endpoint.includes('apple') ? 'APPLE' : 'GOOGLE');
          }
        });
      });
    }
  }, []);
  const [isStandalone, setIsStandalone] = useState(false);

  useEffect(() => {
    const checkStandalone = () => {
      const standalone = (window.navigator as any).standalone || window.matchMedia('(display-mode: standalone)').matches;
      setIsStandalone(standalone);
      setIsIPhone(/iPhone|iPad|iPod/.test(navigator.userAgent));
    };
    checkStandalone();

    // Check initial status
    if (Notification.permission === 'granted') {
      window.navigator.serviceWorker.ready.then(reg => {
        reg.pushManager.getSubscription().then(sub => {
          if (sub) setPushStatus('ACTIVE');
        });
      });
    }
  }, []);

  useEffect(() => {
    // Check initial status
    if (Notification.permission === 'granted') {
      window.navigator.serviceWorker.ready.then(reg => {
        reg.pushManager.getSubscription().then(sub => {
          if (sub) setPushStatus('ACTIVE');
        });
      });
    }
  }, []);

  const VAPID_PUBLIC_KEY = 'BBXfMGAp5SnTcjbU458XYjYSiV0JsxgckNa1fDTLQmTICHz7coYIKZhFfZJgc1wnTfxnK9L0awMUoSi3a8D41Fg';

  const urlBase64ToUint8Array = (base64String: string) => {
    const padding = '='.repeat((4 - base64String.length % 4) % 4);
    const base64 = (base64String + padding).replace(/\-/g, '+').replace(/_/g, '/');
    const rawData = window.atob(base64);
    const outputArray = new Uint8Array(rawData.length);
    for (let i = 0; i < rawData.length; ++i) {
      outputArray[i] = rawData.charCodeAt(i);
    }
    return outputArray;
  };

  useEffect(() => {
    // Check if we need to request permissions or if push is missing
    const checkPush = async () => {
      if ('Notification' in window) {
        if (Notification.permission === 'default') {
          setNeedsPermission(true);
        } else {
          const reg = await navigator.serviceWorker.ready;
          const sub = await reg.pushManager.getSubscription();
          if (!sub) setNeedsPermission(true);
        }
      }
    };
    checkPush();
  }, []);

  const requestPermissions = async () => {
    // 1. Audio unlock
    await siren.resume();

    if (!isStandalone && /iPhone|iPad|iPod/.test(navigator.userAgent)) {
      setStatusMessage('ERROR DE IPHONE: Debes añadir esta web a la "PANTALLA DE INICIO" para poder recibir avisos con el móvil bloqueado. Sigue los pasos de la pantalla de Login.');
      return;
    }

    // 2. Notification & Push request
    if ('serviceWorker' in navigator && 'PushManager' in window) {
      try {
        const permission = await Notification.requestPermission();
        if (permission === 'granted') {
          const registration = await navigator.serviceWorker.ready;

          // Unsubscribe existing to refresh
          const existing = await registration.pushManager.getSubscription();
          if (existing) await existing.unsubscribe();

          const subscription = await registration.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY)
          });

          // Store in DB
          setPushStatus('REGISTERING');
          const { error: dbErr } = await supabase.from('push_subscriptions').upsert({
            user_id: currentUser.id,
            subscription: subscription.toJSON()
          }, { onConflict: 'user_id' });

          if (dbErr) {
            throw new Error("ERR_DB_SAVE: " + dbErr.message);
          }

          setPushStatus('ACTIVE');
          setStatusMessage('🛰️ CONEXIÓN ESTABLECIDA: Tu terminal ha sido registrado en el servidor de emergencias con éxito.');
        } else {
          setStatusMessage('Permiso denegado. Ve a Ajustes del iPhone y permite las notificaciones para esta App.');
        }
      } catch (e: any) {
        setPushStatus('ERROR');
        console.error('MobileDashboard: Registration Fatal Error', e);
        setStatusMessage('Error técnico: ' + e.message);
      }
    } else {
      setStatusMessage('Tu navegador no soporta notificaciones de emergencia (Push). Usa Safari en iPhone.');
    }
    setNeedsPermission(false);
  };

  const testPush = async () => {
    if (pushStatus !== 'ACTIVE') {
      setStatusMessage('SISTEMA NO ACTIVADO. Pulsa "Habilitar Sistema" primero.');
      return;
    }

    try {
      const response = await fetch('https://xstvdxkpaqirmrxopccb.supabase.co/functions/v1/push-v14-master', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'apikey': 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InhzdHZkeGtwYXFpcm1yeG9wY2NiIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjkxMDAzNzIsImV4cCI6MjA4NDY3NjM3Mn0.aZuUjIuVUpBCSQFAuh2CsswB8g_RkUvgwlavAdGbZl8'
        },
        body: JSON.stringify({
          incident: { id: 'TEST-01', type: 'PRUEBA', location: 'TERMINAL MÓVIL' },
          personnelIds: [currentUser.id]
        })
      });

      const data = await response.json();

      if (data.ok && data.results && data.results[0].success) {
        setShowDiagnosticModal(true);
      } else {
        const detail = data.results ? data.results[0].error : (data.error || 'No registrado');
        setStatusMessage('FALLO: ' + detail + '. Pulsa HABILITAR otra vez.');
      }
    } catch (e: any) {
      setStatusMessage('ERROR DE RED: ' + e.message + '. Verifica tu conexión WiFi/4G.');
    }
  };

  const forceReset = async () => {
    if (confirm('¿Desea realizar un RESET TÉCNICO? Se borrará la caché y se reinstalará el motor de avisos.')) {
      const regs = await navigator.serviceWorker.getRegistrations();
      for (let reg of regs) await reg.unregister();
      const names = await caches.keys();
      for (let name of names) await caches.delete(name);
      window.location.reload();
    }
  };

  useEffect(() => {
    const syncData = async () => {
      // Fetch incident assigned to me which is not closed
      // Supabase filter for array column: .contains('assigned_personnel', [id])
      const { data: incidents } = await supabase
        .from('incidents')
        .select('*')
        .contains('assigned_personnel', [currentUser.id])
        .is('closed_at', null);

      const myIncidentData = incidents && incidents.length > 0 ? incidents[0] : null;

      // Fetch my status
      const { data: me } = await supabase.from('staff').select('status').eq('id', currentUser.id).single();
      if (me) setMyStatus(me.status);

      if (myIncidentData) {
        // Map data
        const myIncident: Incident = {
          ...myIncidentData,
          assignedPersonnel: myIncidentData.assigned_personnel || [],
          time: new Date(myIncidentData.time).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }),
          acceptedAt: myIncidentData.accepted_at,
          arrivedAt: myIncidentData.arrived_at,
          closedAt: myIncidentData.closed_at
        };

        setAssignedIncident(myIncident);
        if (lastAlertedId.current !== myIncident.id && !myIncident.acceptedAt) {
          setShowAlert(true);

          // Trigger Siren
          siren.play(7000); // 7 Seconds siren

          // Trigger Notification
          if (Notification.permission === 'granted') {
            // Use Service Worker registration if available for background wake-up
            if ('serviceWorker' in navigator && navigator.serviceWorker.ready) {
              navigator.serviceWorker.ready.then(registration => {
                registration.showNotification('🚨 EMERGENCIAS AVISO', {
                  body: `${myIncident.type} en ${myIncident.location} - Toca para abrir`,
                  icon: '/vite.svg',
                  // 7-second vibration pattern: 1s vibrate, 0.5s pause, repeated
                  vibrate: [1000, 500, 1000, 500, 1000, 500, 1000, 500, 1000],
                  tag: 'emergency-alert',
                  renotify: true,
                  requireInteraction: true, // IMPORTANT: Stays on screen till user interacts
                  actions: [
                    { action: 'open', title: 'Ver Emergencia' }
                  ]
                } as any);
              });
            } else {
              new Notification('🚨 EMERGENCIAS AVISO', {
                body: `${myIncident.type} - ${myIncident.location}`,
                icon: '/vite.svg'
              });
            }
          }
          lastAlertedId.current = myIncident.id;
        }
      } else {
        setAssignedIncident(null);
        setShowAlert(false);
        siren.stop(); // Stop if incident removed or accepted elsewhere
      }
    };

    syncData();
    const interval = setInterval(syncData, 3000);
    return () => clearInterval(interval);
  }, [currentUser.id]);

  // Smart Geolocation Logic: Balanced Battery usage
  useEffect(() => {
    let watchId: number | null = null;
    let heartbeatInterval: any = null;

    const startWatching = (highAccuracy: boolean) => {
      if (watchId) navigator.geolocation.clearWatch(watchId);
      watchId = navigator.geolocation.watchPosition(
        async (pos) => {
          const { latitude, longitude, accuracy } = pos.coords;
          setGpsDebug(`GPS ON: ${latitude.toFixed(5)}, ${longitude.toFixed(5)} (±${accuracy.toFixed(0)}m)`);
          console.log(`MobileDashboard: Updating GPS (${highAccuracy ? 'High' : 'Low'} Accuracy)...`, latitude, longitude);
          await supabase.from('staff').update({
            lastCoords: [latitude, longitude]
          }).eq('id', currentUser.id);
        },
        (err) => {
          setGpsDebug(`ERROR GPS: ${err.message}`);
          console.error('GPS Error:', err);
        },
        { enableHighAccuracy: highAccuracy, timeout: 10000, maximumAge: highAccuracy ? 0 : 60000 }
      );
    };

    if (assignedIncident) {
        // High frequency / High accuracy during active incident
        console.log('MobileDashboard: Starting high-accuracy geolocation (Emergency Active)');
        startWatching(true);
    } else {
        // Low frequency / Heartbeat every 60s when available to dispatcher
        console.log('MobileDashboard: Starting low-accuracy heartbeat geolocation');
        heartbeatInterval = setInterval(() => {
            navigator.geolocation.getCurrentPosition(async (pos) => {
                const { latitude, longitude, accuracy } = pos.coords;
                setGpsDebug(`HEARTBEAT: ${latitude.toFixed(5)} (±${accuracy.toFixed(1)}m)`);
                await supabase.from('staff').update({ lastCoords: [latitude, longitude] }).eq('id', currentUser.id);
            }, (err) => setGpsDebug(`HB ERROR: ${err.message}`));
        }, 60000); 
    }

    return () => {
      if (watchId) navigator.geolocation.clearWatch(watchId);
      if (heartbeatInterval) clearInterval(heartbeatInterval);
    };
  }, [assignedIncident, currentUser.id]);

  const [showDetails, setShowDetails] = useState(false);

  useEffect(() => {
    if (!mapRef.current) {
      mapRef.current = L.map('mobile-map', { zoomControl: false, attributionControl: false }).setView([36.595, -4.52], 15);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '© OpenStreetMap contributors'
      }).addTo(mapRef.current);
    }
    
    // Si hay un incidente asignado, pintar o actualizar marcador
    if (assignedIncident && mapRef.current) {
      if (markerRef.current) markerRef.current.remove();
      const icon = L.divIcon({
        className: 'custom-div-icon',
        html: `<div class="size-10 bg-${assignedIncident.color}-600 rounded-full border-4 border-white flex items-center justify-center shadow-3xl animate-pulse"><span class="material-symbols-outlined text-white">warning</span></div>`,
        iconSize: [40, 40],
        iconAnchor: [20, 20]
      });
      console.log('Incident Coords:', assignedIncident.coords);
      if (assignedIncident.coords && assignedIncident.coords.length === 2) {
        markerRef.current = L.marker(assignedIncident.coords, { icon, interactive: true, riseOnHover: true })
          .on('click', (e) => {
            console.log('MobileDashboard: Marker clicked');
            setShowDetails(true);
          })
          .addTo(mapRef.current);
        mapRef.current.flyTo(assignedIncident.coords, 18);
      }
    } 
    // Si no hay incidente asignado o se acaba de cerrar, eliminar el marcador si existe
    else if (!assignedIncident && markerRef.current) {
      markerRef.current.remove();
      markerRef.current = null;
    }
  }, [assignedIncident]);

  const SILENT_URL = 'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQQAAAAAAwADAA==';
  const silentAudioRef = useRef<HTMLAudioElement | null>(null);
  const sirenUrlRef = useRef<string | null>(null);

  useEffect(() => {
    // Pre-cache native wav siren into memory to avoid network drops when screen is off
    fetch('/siren.wav').then(res => res.blob()).then(blob => {
      sirenUrlRef.current = URL.createObjectURL(blob);
    }).catch(e => console.error('Failed to pre-cache siren.wav', e));
  }, []);

  // Novedad: Escucha inyecciones directas de Audio Sirena desde el Service Worker (Web Push)
  useEffect(() => {
    const handleSWMessage = (event: MessageEvent) => {
      if (event.data && event.data.type === 'TRIGGER_SIREN') {
        console.log('MobileDashboard: Receptor SW manda disparar sirena nativa (Hardware Bypass)');
        siren.play(6000); // Intento 1: Web Audio API (potente)
        
        // Intento 2 (Infalible iOS/Android Locked): Secuestrar el HTMLAudio activo
        if (silentAudioRef.current && sirenUrlRef.current) {
          try {
            silentAudioRef.current.pause();
            silentAudioRef.current.src = sirenUrlRef.current;
            silentAudioRef.current.loop = true;
            silentAudioRef.current.play().catch(e => console.error('Failed hijack play', e));
            
            // Revertir a silencio a los 6 segundos
            setTimeout(() => {
              if (silentAudioRef.current) {
                silentAudioRef.current.pause();
                silentAudioRef.current.src = SILENT_URL;
                silentAudioRef.current.play().catch(e => console.error('Failed back-silence', e));
              }
            }, 6000);
          } catch(e) {
            console.error('Audio Hijack error', e);
          }
        }
      }
    };

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('message', handleSWMessage);
    }
    return () => {
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.removeEventListener('message', handleSWMessage);
      }
    };
  }, []);

  const initWakeLock = () => {
    if (!silentAudioRef.current) {
      silentAudioRef.current = new Audio(SILENT_URL);
      silentAudioRef.current.loop = true;
    }
  };

  const updateStatus = async (newStatus: string) => {
    const time = new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
    setMyStatus(newStatus);

    // Gestor de WakeLock para iPhone (Background Audio)
    if (newStatus !== 'OFF') {
      initWakeLock();
      if (silentAudioRef.current && silentAudioRef.current.paused) {
         silentAudioRef.current.play().catch(e => console.error('WakeLock Falló', e));
      }
    } else {
      if (silentAudioRef.current) {
         silentAudioRef.current.pause();
      }
    }

    // 1. Actualizar Personal
    await supabase.from('staff').update({ status: newStatus }).eq('id', currentUser.id);

    // 2. Actualizar Timeline del Incidente (si existe)
    if (assignedIncident) {
      const { data: currentInc } = await supabase.from('incidents').select('timeline, accepted_at, arrived_at').eq('id', assignedIncident.id).single();

      if (currentInc) {
        const entry = {
          time,
          user: currentUser.indicative,
          action: `CAMBIO ESTADO: ${newStatus.replace('_', ' ')}`
        };
        const newTimeline = [...(currentInc.timeline || []), entry];

        let patch: any = { timeline: newTimeline };
        
        if (newStatus === 'BUSY' && !currentInc.accepted_at) patch.accepted_at = new Date().toISOString();
        if (newStatus === 'EN_LUGAR' && !currentInc.arrived_at) patch.arrived_at = new Date().toISOString();

        await supabase.from('incidents').update(patch).eq('id', assignedIncident.id);
      }
    }

    if (newStatus === 'PANIC') {
      onSendMessage({
        id: Date.now(),
        time,
        from: currentUser.indicative,
        msg: `¡ESTOY EN PELIGRO! NECESITO APOYO URGENTE EN MI UBICACIÓN ACTUAL.`,
        isPanic: true
      });
    } else {
      const statusTranslations: Record<string, string> = {
        'AVAILABLE': '🟢 Entra Disponible / Libre',
        'BUSY': '🟡 Acusa recibo / En proceso',
        'EN_CAMINO': '🟠 En Camino / Salida a punto',
        'EN_LUGAR': '🔵 Llegada al Lugar de intervención',
        'BREAK': '☕ Pausa / En Descanso',
        'OFF': '⚫ Finaliza Turno y desconecta'
      };

      onSendMessage({
        id: Date.now(),
        time,
        from: 'STATUS',
        msg: `${currentUser.indicative} (${currentUser.name}) -> ${statusTranslations[newStatus] || newStatus}`
      });
    }
  };

  const handlePanicClick = () => {
    if (panicTimer.current) clearTimeout(panicTimer.current);
    const newCount = panicClicks + 1;
    setPanicClicks(newCount);

    if (newCount >= 5) {
      setPanicConfirmed(true);
      setPanicClicks(0);
    } else {
      panicTimer.current = setTimeout(() => setPanicClicks(0), 2000);
    }
  };

  const activatePanic = () => {
    updateStatus('PANIC');
    setPanicConfirmed(false);
  };

  const finalizeIncident = async () => {
    if (!assignedIncident) return;

    const timeNow = new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });

    // Preparar el objeto para el historial
    // Update Incident to Close
    const { data: currentInc } = await supabase.from('incidents').select('timeline').eq('id', assignedIncident.id).single();
    const newTimeline = [...(currentInc?.timeline || []), {
      time: timeNow,
      user: currentUser.indicative,
      action: 'INCIDENTE CERRADO Y ARCHIVADO'
    }];

    await supabase.from('incidents').update({
      closed_at: new Date().toISOString(),
      feedback: feedbackText || 'Sin observaciones.',
      timeline: newTimeline
    }).eq('id', assignedIncident.id);

    onSendMessage({
      id: Date.now(),
      time: timeNow,
      from: currentUser.indicative,
      msg: `REPORTE FINAL [${assignedIncident.id}]: ${feedbackText}`
    });

    setShowFeedbackModal(false);
    setFeedbackText('');
    updateStatus('AVAILABLE');
  };

  const openNav = () => {
    if (!assignedIncident || !assignedIncident.coords) return;
    window.open(`https://www.google.com/maps/dir/?api=1&destination=${assignedIncident.coords[0]},${assignedIncident.coords[1]}`, '_blank');
  };

  return (
    <div className="h-screen bg-background-dark flex flex-col relative overflow-hidden">
      <button
        onClick={handlePanicClick}
        className={`fixed top-20 right-4 z-[200] size-14 rounded-full flex items-center justify-center shadow-2xl transition-all border-4 ${panicClicks > 0 ? 'bg-red-600 border-white scale-125' : 'bg-red-900/40 border-red-500/20 opacity-40'}`}
      >
        <span className="material-symbols-outlined text-white font-black">emergency_home</span>
        {panicClicks > 0 && <span className="absolute -top-2 -left-2 bg-white text-red-600 size-6 rounded-full text-xs font-black flex items-center justify-center">{panicClicks}</span>}
      </button>

      <div className="bg-card-dark border-b border-white/5 p-4 flex justify-between items-center z-10 shadow-2xl shrink-0">
        <div className="flex items-center gap-3">
          <div>
            <h2 className="text-white text-xs font-black uppercase tracking-tighter leading-none mb-1">{currentUser.indicative}</h2>
            <p className="text-primary text-[9px] font-black uppercase tracking-widest">{myStatus.replace('_', ' ')}</p>
          </div>
        </div>
        <div className="flex gap-2">
          <div className={`px-3 py-2 rounded-xl border flex items-center gap-2 ${pushStatus === 'ACTIVE' ? 'bg-green-500/10 border-green-500/30 text-green-500' : 'bg-red-500/10 border-red-500/30 text-red-500'}`}>
            <span className="relative flex h-2 w-2">
              <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${pushStatus === 'ACTIVE' ? 'bg-green-400' : 'bg-red-400'}`}></span>
              <span className={`relative inline-flex rounded-full h-2 w-2 ${pushStatus === 'ACTIVE' ? 'bg-green-500' : 'bg-red-500'}`}></span>
            </span>
            <span className="text-[9px] font-black uppercase tracking-tighter">
              {pushStatus === 'ACTIVE' ? `🛰️ OK | ${debugEndpoint}` : 'SIN SEÑAL'}
            </span>
          </div>
          {assignedIncident && (
            <button onClick={openNav} className="bg-green-600 size-10 rounded-xl flex items-center justify-center shadow-xl">
              <span className="material-symbols-outlined text-white">near_me</span>
            </button>
          )}
          <button onClick={() => window.location.href = "tel:112"} className="bg-primary size-10 rounded-xl flex items-center justify-center shadow-xl">
            <span className="material-symbols-outlined text-white">call</span>
          </button>
        </div>
      </div>

      {/* GPS Status Indicator ALWAYS VISIBLE */}
      <div className="bg-primary/10 border-b border-primary/20 p-3 flex justify-between items-center px-6 z-20">
         <div className="flex items-center gap-3">
            <div className={`size-2.5 rounded-full ${gpsDebug.includes('ERROR') ? 'bg-red-500' : 'bg-green-500'} animate-pulse shadow-[0_0_10px_rgba(34,197,94,0.3)]`}></div>
            <p className="text-[9px] font-black text-[#92adc9] uppercase tracking-widest">Localización Activa</p>
         </div>
         <div className="flex items-center gap-3">
            <p className="text-[10px] font-black text-white italic truncate max-w-[150px]">{gpsDebug}</p>
            <button onClick={testGps} disabled={gpsTesting} className="size-8 bg-white/5 rounded-lg flex items-center justify-center border border-white/10 active:scale-90 transition-all">
               <span className="material-symbols-outlined text-primary text-sm">{gpsTesting ? 'progress_activity' : 'satellite_alt'}</span>
            </button>
         </div>
      </div>

      <div id="mobile-map" className="flex-1 z-0"></div>

      <div className="bg-card-dark/95 backdrop-blur-xl border-t border-white/10 p-5 pb-10 z-10 shadow-3xl">
        {myStatus === 'OFF' ? (
          <div className="py-6 text-center space-y-4">
            <p className="text-[10px] font-black text-white/40 uppercase tracking-widest italic">Fuera de Servicio</p>
            <button onClick={() => updateStatus('AVAILABLE')} className="w-full h-16 bg-primary rounded-2xl text-white font-black uppercase shadow-xl border-b-4 border-black/20">ENTRAR EN TURNO</button>
          </div>
        ) : !assignedIncident ? (
          <div className="space-y-4">
            {isIPhone && myStatus !== 'OFF' && (
              <div className="bg-yellow-500/10 border border-yellow-500/30 rounded-2xl p-4 flex gap-3 items-start">
                <span className="material-symbols-outlined text-yellow-500 text-2xl shrink-0">info</span>
                <div>
                  <p className="text-yellow-500 font-black text-[10px] uppercase mb-1">⚠️ IMPORTANTE PARA IPHONE</p>
                  <p className="text-white text-[9px] leading-relaxed">
                    Para recibir alertas, mantén esta app <span className="font-black">ABIERTA</span> durante tu turno.
                    Puedes bloquear la pantalla, pero la app debe estar en primer plano.
                  </p>
                </div>
              </div>
            )}
            <div className="flex justify-between items-center bg-white/5 p-4 rounded-2xl border border-white/5">
              <p className="text-[10px] font-black text-[#92adc9] uppercase">Terminal de Datos</p>
              <div className="flex gap-2">
                <button onClick={testPush} className="px-3 py-2 bg-white/5 rounded-xl text-[8px] font-black text-white border border-white/10 shrink-0">TEST SIRENA</button>
                <button onClick={forceReset} className="px-3 py-2 bg-red-600/10 rounded-xl text-[8px] font-black text-red-500 border border-red-500/20 shrink-0">RESET</button>
              </div>
            </div>
            <button onClick={() => updateStatus('OFF')} className="w-full py-4 text-red-500 text-[10px] font-black uppercase tracking-widest border border-red-500/20 rounded-2xl">Finalizar Turno</button>
          </div>
        ) : (
          <div className="space-y-5 animate-in slide-in-from-bottom-5">
            <div className="flex justify-between items-start border-b border-white/5 pb-4">
              <div className="flex-1 pr-4">
                <h3 className="text-lg font-black text-white uppercase italic leading-tight">{assignedIncident.type}</h3>
                <p className="text-[#92adc9] text-[11px] font-medium mt-1">{assignedIncident.location}</p>
              </div>
              <div className={`px-3 py-1 rounded-lg bg-${assignedIncident.color}-600 text-white text-[9px] font-black uppercase`}>{assignedIncident.priority.split(' - ')[0]}</div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {(myStatus === 'BUSY' || myStatus === 'AVAILABLE') && <button onClick={() => updateStatus('EN_CAMINO')} className="h-16 bg-blue-600 rounded-2xl text-[11px] font-black uppercase text-white shadow-xl border-b-4 border-black/30">Salida</button>}
              {myStatus === 'EN_CAMINO' && <button onClick={() => updateStatus('EN_LUGAR')} className="h-16 bg-orange-600 rounded-2xl text-[11px] font-black uppercase text-white shadow-xl border-b-4 border-black/30">Llegada</button>}
              {myStatus === 'EN_LUGAR' && <button onClick={() => setShowFeedbackModal(true)} className="h-16 bg-green-600 rounded-2xl text-[11px] font-black uppercase text-white shadow-xl border-b-4 border-black/30">Finalizar</button>}
              {assignedIncident && (
                <button
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setShowDetails(true);
                  }}
                  className="h-16 bg-blue-500 rounded-2xl text-[11px] font-black uppercase text-white shadow-xl border-b-4 border-black/30 flex items-center justify-center gap-2"
                >
                  {statusMessage && (
                    <div className={`p-4 rounded-2xl text-[10px] font-black uppercase text-center animate-pulse ${statusMessage.includes('ERROR') ? 'bg-red-600/20 text-red-500' : 'bg-primary/20 text-primary'}`}>
                      {statusMessage}
                    </div>
                  )}
                  <span className="material-symbols-outlined text-sm">info</span>
                  Ver Detalles
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {needsPermission && (
        <div className="fixed inset-0 z-[1000] bg-primary flex flex-col items-center justify-center p-8 text-center text-white">
          <span className="material-symbols-outlined text-7xl mb-6">notifications_active</span>
          <h2 className="text-3xl font-black uppercase italic mb-4">Activar Avisos</h2>
          <p className="font-bold mb-8 opacity-80 uppercase text-sm tracking-tight">Para recibir las sirenas y notificaciones de emergencia, necesitamos tu permiso de audio y avisos.</p>
          <button
            onClick={requestPermissions}
            className="w-full bg-white text-primary py-6 rounded-3xl text-xl font-black uppercase shadow-2xl animate-pulse"
          >
            Habilitar Sistema
          </button>
        </div>
      )}

      {panicConfirmed && (
        <div className="fixed inset-0 z-[300] bg-red-600/95 flex items-center justify-center p-6 backdrop-blur-md">
          <div className="bg-white rounded-[40px] p-8 text-center max-w-sm shadow-3xl animate-in zoom-in">
            <span className="material-symbols-outlined text-red-600 text-7xl mb-4">report</span>
            <h2 className="text-2xl font-black text-red-600 uppercase italic">¿ESTÁ EN PELIGRO?</h2>
            <p className="text-gray-600 text-sm font-bold my-4">Se activará una alerta de máxima prioridad en la sala de mando con su ubicación GPS.</p>
            <div className="flex flex-col gap-3">
              <button onClick={activatePanic} className="w-full bg-red-600 text-white py-6 rounded-3xl text-xl font-black uppercase shadow-xl animate-pulse">SÍ, EN PELIGRO</button>
              <button onClick={() => setPanicConfirmed(false)} className="w-full py-4 text-gray-400 font-black uppercase text-xs">Cancelar</button>
            </div>
          </div>
        </div>
      )}

      {showFeedbackModal && (
        <div className="fixed inset-0 z-[110] bg-black/90 flex items-center justify-center p-6">
          <div className="bg-card-dark w-full max-w-md rounded-[40px] border border-white/10 p-8">
            <h3 className="text-xl font-black text-white uppercase italic mb-4">Informe de Cierre</h3>
            <textarea
              value={feedbackText}
              onChange={(e) => setFeedbackText(e.target.value)}
              className="w-full h-32 bg-border-dark rounded-3xl text-white p-5 font-medium mb-6"
              placeholder="Resumen de la actuación..."
            />
            <div className="grid grid-cols-2 gap-3">
              <button onClick={() => setShowFeedbackModal(false)} className="h-14 bg-white/5 rounded-2xl text-[10px] font-black uppercase text-white">Cancelar</button>
              <button onClick={finalizeIncident} disabled={!feedbackText.trim()} className="h-14 bg-green-600 rounded-2xl text-[10px] font-black uppercase text-white">Confirmar</button>
            </div>
          </div>
        </div>
      )}

      {showAlert && (
        <div className="fixed inset-0 z-[100] bg-red-600 flex flex-col items-center justify-center p-8 text-center">
          <h1 className="text-4xl font-black text-white uppercase italic mb-2">¡NUEVO AVISO!</h1>
          <p className="text-white font-bold text-xl mb-10">{assignedIncident?.type} en {assignedIncident?.location}</p>
          <button onClick={() => { setShowAlert(false); siren.stop(); updateStatus('BUSY'); }} className="w-full max-w-sm bg-white text-red-600 py-6 rounded-3xl text-xl font-black uppercase shadow-2xl animate-bounce">Aceptar AVISO</button>
        </div>
      )}
      {showDetails && assignedIncident && (
        <div className="fixed inset-0 z-[250] bg-black/90 flex items-center justify-center p-6 backdrop-blur-sm">
          <div className="bg-card-dark w-full max-w-sm rounded-[40px] border border-white/5 overflow-hidden shadow-3xl animate-in zoom-in duration-300">
            <div className="p-6 bg-white/5 border-b border-white/5 flex justify-between items-center">
              <div className="flex items-center gap-3">
                <div className={`size-10 rounded-xl bg-${assignedIncident.color}-600 flex items-center justify-center shadow-lg`}>
                  <span className="material-symbols-outlined text-white text-xl">info</span>
                </div>
                <div>
                  <h3 className="text-white text-sm font-black uppercase italic tracking-tighter leading-none">Detalles del Aviso</h3>
                  <p className="text-[#92adc9] text-[9px] font-black uppercase tracking-widest mt-1">{assignedIncident.id}</p>
                </div>
              </div>
              <button
                onClick={() => setShowDetails(false)}
                className="size-10 rounded-full bg-white/5 text-white flex items-center justify-center hover:bg-white/10"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <div className="p-8 space-y-6 max-h-[60vh] overflow-y-auto custom-scrollbar">
              <div className="bg-primary/5 border border-primary/20 p-4 rounded-3xl flex items-center justify-between shadow-inner">
                 <div className="flex items-center gap-3">
                    <div className={`size-3 rounded-full ${gpsDebug.includes('ERROR') ? 'bg-red-500 shadow-[0_0_10px_rgba(239,68,68,0.5)]' : 'bg-green-500 shadow-[0_0_10px_rgba(34,197,94,0.5)]'} animate-pulse`}></div>
                    <p className="text-[10px] font-black text-[#92adc9] uppercase tracking-widest">Estado GPS:</p>
                 </div>
                 <p className="text-[11px] font-black text-white italic tracking-tighter">{gpsDebug}</p>
              </div>

              <div className="space-y-1">
                <p className="text-[9px] font-black text-[#92adc9] uppercase tracking-[0.2em] ml-1">Tipo de Intervención</p>
                <p className="text-white font-black text-xl uppercase italic leading-tight">{assignedIncident.type}</p>
              </div>

              <div className="space-y-1">
                <p className="text-[9px] font-black text-[#92adc9] uppercase tracking-[0.2em] ml-1">Ubicación Registrada</p>
                <div className="flex items-center gap-2 text-white">
                  <span className="material-symbols-outlined text-primary text-sm">location_on</span>
                  <p className="font-bold text-sm tracking-tight">{assignedIncident.location}</p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <p className="text-[9px] font-black text-[#92adc9] uppercase tracking-[0.2em] ml-1">Prioridad</p>
                  <div className={`inline-flex px-3 py-1 rounded-lg bg-${assignedIncident.color}-600/10 text-${assignedIncident.color}-500 border border-${assignedIncident.color}-500/20 text-[10px] font-black uppercase`}>
                    {assignedIncident.priority.split(' - ')[0]}
                  </div>
                </div>
                <div className="space-y-1">
                  <p className="text-[9px] font-black text-[#92adc9] uppercase tracking-[0.2em] ml-1">Hora Apertura</p>
                  <p className="text-white font-mono font-bold text-sm tracking-widest">{assignedIncident.time}</p>
                </div>
              </div>

              <div className="space-y-1">
                <p className="text-[9px] font-black text-[#92adc9] uppercase tracking-[0.2em] ml-1">Teléfono de Contacto</p>
                <a href={`tel:${assignedIncident.phone}`} className="flex items-center gap-3 bg-white/5 p-4 rounded-2xl border border-white/5 active:scale-95 transition-all">
                  <span className="material-symbols-outlined text-green-500">call</span>
                  <p className="text-white font-mono font-bold tracking-[0.1em]">{assignedIncident.phone}</p>
                </a>
              </div>

              <div className="space-y-1">
                <p className="text-[9px] font-black text-[#92adc9] uppercase tracking-[0.2em] ml-1">Observaciones de Sala</p>
                <div className="bg-black/20 p-5 rounded-3xl border border-white/5">
                  <p className="text-[#92adc9] text-xs font-medium leading-relaxed italic">{assignedIncident.description}</p>
                </div>
              </div>
            </div>

            <div className="p-6 bg-white/5">
              <button
                onClick={() => setShowDetails(false)}
                className="w-full h-14 bg-primary text-white rounded-2xl font-black uppercase text-xs shadow-xl border-b-4 border-black/20"
              >
                Entendido
              </button>
            </div>
          </div>
        </div>
      )}

      {showDiagnosticModal && (
        <div className="fixed inset-0 z-[1200] bg-black/90 flex flex-col items-center justify-center p-8 text-center text-white backdrop-blur-md">
          <span className="material-symbols-outlined text-green-500 text-7xl mb-6">satellite_alt</span>
          <h2 className="text-3xl font-black uppercase italic mb-6">Prueba Lanzada</h2>
          <div className="space-y-4 mb-10 text-left">
            <div className="flex gap-4 items-start">
              <span className="size-6 rounded-full bg-white text-black font-black text-xs flex items-center justify-center shrink-0">1</span>
              <p className="font-bold text-sm">Pulsa el botón "Entendido y Bloquear" de abajo.</p>
            </div>
            <div className="flex gap-4 items-start">
              <span className="size-6 rounded-full bg-white text-black font-black text-xs flex items-center justify-center shrink-0">2</span>
              <p className="font-bold text-sm">Apaga la pantalla del móvil con el botón físico.</p>
            </div>
            <div className="flex gap-4 items-start">
              <span className="size-6 rounded-full bg-white text-black font-black text-xs flex items-center justify-center shrink-0">3</span>
              <p className="font-bold text-sm">Espera 10 segundos a que salte la sirena.</p>
            </div>
          </div>
          <button
            onClick={() => setShowDiagnosticModal(false)}
            className="w-full bg-green-600 text-white py-6 rounded-3xl text-xl font-black uppercase shadow-2xl"
          >
            Entendido y Bloquear
          </button>
        </div>
      )}

      {statusMessage && (
        <div className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-[1300] w-[85%] bg-card-dark border border-white/10 rounded-[40px] p-8 text-center shadow-[0_0_50px_rgba(0,0,0,1)]">
          <p className="text-white font-bold leading-relaxed mb-6 uppercase text-sm italic">{statusMessage}</p>
          <button onClick={() => setStatusMessage(null)} className="w-full h-14 bg-primary text-white rounded-2xl font-black uppercase text-xs">Cerrar Aviso</button>
        </div>
      )}
    </div>
  );
};

export default MobileDashboard;
