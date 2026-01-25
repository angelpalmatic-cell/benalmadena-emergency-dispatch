
import React, { useState, useEffect } from 'react';
import { View, Personnel, ChatMessage } from './types';
import { useAuth } from './contexts/AuthContext';
import { supabase } from './lib/supabase';
import Dashboard from './pages/Dashboard';
import NewIncident from './pages/NewIncident';
import Units from './pages/Units';
import Staff from './pages/Staff';
import History from './pages/History';
import MobileDashboard from './pages/MobileDashboard';
import Login from './components/Login';
import Config from './pages/Config';
import { siren } from './lib/siren';

const App: React.FC = () => {
  const { personnel: currentUser, signOut, loading } = useAuth();

  const [currentView, setCurrentView] = useState<View>('DASHBOARD');
  const [currentTime, setCurrentTime] = useState(new Date().toLocaleTimeString('es-ES'));
  const [messages, setMessages] = useState<ChatMessage[]>([]);

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date().toLocaleTimeString('es-ES'));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Notification permission & Global Realtime listener for NEW INCIDENTS
  useEffect(() => {
    console.log('App: Setting up global incident listener...');

    // Initialize siren on first interaction to unlock audio
    const initAudio = () => {
      console.log('App: First interaction detected, initializing audio...');
      siren.resume(); // Use resume instead of init to fully unlock on Chrome
      document.removeEventListener('click', initAudio);
      document.removeEventListener('keydown', initAudio);
    };
    document.addEventListener('click', initAudio);
    document.addEventListener('keydown', initAudio);

    if ('Notification' in window) {
      console.log('App: Requesting notification permission...');
      Notification.requestPermission().then(perm => {
        console.log('App: Notification permission status:', perm);
      });
    }

    const incidentChannel = supabase.channel('global_incidents')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'incidents' }, (payload) => {
        console.log('App: REALTIME INCIDENT DETECTED!', payload);
        const newInc = payload.new as any;

        // Trigger Browser Notification
        if (Notification.permission === 'granted') {
          console.log('App: Showing browser notification...');
          const n = new Notification('🚨 NUEVA EMERGENCIA', {
            body: `${newInc.type} en ${newInc.location}`,
            tag: 'new-incident'
          });
          n.onclick = () => {
            window.focus();
            setCurrentView('DASHBOARD');
          };
        } else {
          console.warn('App: Notification permission not granted:', Notification.permission);
        }

        // Trigger Siren
        console.log('App: Triggering siren playback...');
        siren.play(10000); // Play siren for 10 seconds
      })
      .subscribe((status) => {
        console.log('App: Realtime subscription status:', status);
      });

    return () => {
      console.log('App: Cleaning up incident listener...');
      supabase.removeChannel(incidentChannel);
    };
  }, []);

  // Chat integration with Supabase
  useEffect(() => {
    const fetchMessages = async () => {
      const { data } = await supabase.from('chat_messages').select('*').order('created_at', { ascending: false }).limit(50);
      if (data) {
        const mapped = data.reverse().map((m: any) => ({
          id: m.id,
          time: new Date(m.created_at).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }),
          from: m.sender,
          msg: m.message,
          isPanic: m.is_panic
        }));
        setMessages(mapped);
      }
    };
    fetchMessages();

    const channel = supabase.channel('chat_updates')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'chat_messages' }, (payload) => {
        const m = payload.new as any;
        const newMessage = {
          id: m.id,
          time: new Date(m.created_at).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }),
          from: m.sender,
          msg: m.message,
          isPanic: m.is_panic
        };
        setMessages(prev => [...prev.slice(-49), newMessage]);
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, []);

  const handleLogout = async () => {
    await signOut();
  };

  const addGlobalMessage = async (msg: ChatMessage) => {
    try {
      const { error } = await supabase.from('chat_messages').insert({
        sender: msg.from,
        message: msg.msg,
        is_panic: msg.isPanic || false
      });
      if (error) console.error('Error sending message:', error);
    } catch (e) {
      console.error('Exception sending message:', e);
    }
  };

  if (loading) return <div className="flex h-screen items-center justify-center bg-background-dark text-white">Cargando sistema...</div>;

  if (!currentUser) {
    return <Login onLogin={() => { }} />;
  }

  // Si es móvil y no es el administrador, forzar la vista de intervención
  const isMobile = window.innerWidth < 1024;
  const isAdmin = currentUser.username === '112112' || (currentUser.role && currentUser.role.includes('Admin'));

  if (!isAdmin && isMobile) {
    return <MobileDashboard currentUser={currentUser} onSendMessage={addGlobalMessage} />;
  }

  return (
    <div className="h-screen w-full bg-black overflow-hidden flex flex-col font-jakarta">
      {/* Top Navbar */}
      <div className="h-16 bg-background-dark border-b border-border-dark flex justify-between items-center px-6 shrink-0 z-50">
        <div className="flex items-center gap-4">
          <div className="size-10 bg-primary rounded-xl flex items-center justify-center shadow-[0_0_20px_rgba(19,127,236,0.5)] animate-pulse-slow">
            <span className="material-symbols-outlined text-white font-black">emergency</span>
          </div>
          <div>
            <h1 className="text-white text-lg font-black italic uppercase tracking-tighter leading-none">C.E.S. Benalmádena</h1>
            <p className="text-[#92adc9] text-[9px] font-black uppercase tracking-[0.2em]">Despacho Coordinado de Emergencias</p>
          </div>
        </div>
        <div className="flex items-center gap-4">
          {/* Siren Control Button (Visible if playing) */}
          <button
            onClick={() => siren.stop()}
            className="flex items-center gap-2 px-4 py-2 bg-red-600 text-white rounded-xl text-xs font-black animate-pulse shadow-lg"
            title="Detener Sirena"
          >
            <span className="material-symbols-outlined">volume_off</span>
            SILENCIAR
          </button>

          <div className="flex items-center gap-8">
            <div className="hidden md:flex gap-1 bg-black/20 p-1 rounded-2xl border border-white/5">
              {[
                { id: 'DASHBOARD', icon: 'dashboard', label: 'Sala de Mando' },
                { id: 'NEW_INCIDENT', icon: 'add_alert', label: 'Nueva Incidencia' },
                { id: 'UNITS', icon: 'airport_shuttle', label: 'Inventario de Flota' },
                { id: 'STAFF', icon: 'badge', label: 'Efectivos' },
                { id: 'HISTORY', icon: 'history', label: 'Historial' },
                { id: 'CONFIG', icon: 'settings', label: 'Sistema' },
              ].map(item => (
                <button
                  key={item.id}
                  onClick={() => setCurrentView(item.id as View)}
                  className={`flex items-center gap-2 px-4 py-2.5 rounded-xl transition-all ${currentView === item.id ? 'bg-primary text-white shadow-lg' : 'text-[#92adc9] hover:bg-white/5 hover:text-white'}`}
                >
                  <span className="material-symbols-outlined text-[20px]">{item.icon}</span>
                  <span className="text-[10px] font-black uppercase tracking-wider hidden xl:block">{item.label}</span>
                </button>
              ))}
            </div>

            <div className="flex items-center gap-4 pl-4 border-l border-white/10">
              <div className="text-right hidden md:block">
                <p className="text-white text-xs font-black uppercase tracking-tighter">{currentUser.name}</p>
                <p className="text-primary text-[10px] font-mono font-bold">{currentUser.indicative}</p>
              </div>
              <img src={currentUser.avatar || "https://i.pravatar.cc/150?u=user"} className="size-10 rounded-xl object-cover border-2 border-primary/20" />
              <button
                onClick={handleLogout}
                className="size-10 flex items-center justify-center rounded-xl bg-red-600/10 text-red-500 hover:bg-red-600 hover:text-white transition-all border border-red-600/20"
                title="Cerrar Sesión"
              >
                <span className="material-symbols-outlined">logout</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-4">
        {/* Siren Control Button (Visible if playing) */}
        <button
          onClick={() => siren.stop()}
          className="flex items-center gap-2 px-4 py-2 bg-red-600 text-white rounded-xl text-xs font-black animate-pulse shadow-lg"
          title="Detener Sirena"
        >
          <span className="material-symbols-outlined">volume_off</span>
          SILENCIAR
        </button>

        <div className="flex items-center gap-8">
          <div className="hidden md:flex gap-1 bg-black/20 p-1 rounded-2xl border border-white/5">
            {[
              { id: 'DASHBOARD', icon: 'dashboard', label: 'Sala de Mando' },
              { id: 'NEW_INCIDENT', icon: 'add_alert', label: 'Nueva Incidencia' },
              { id: 'UNITS', icon: 'airport_shuttle', label: 'Inventario de Flota' },
              { id: 'STAFF', icon: 'badge', label: 'Efectivos' },
              { id: 'HISTORY', icon: 'history', label: 'Historial' },
              { id: 'CONFIG', icon: 'settings', label: 'Sistema' },
            ].map(item => (
              <button
                key={item.id}
                onClick={() => setCurrentView(item.id as View)}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-xl transition-all ${currentView === item.id ? 'bg-primary text-white shadow-lg' : 'text-[#92adc9] hover:bg-white/5 hover:text-white'}`}
              >
                <span className="material-symbols-outlined text-[20px]">{item.icon}</span>
                <span className="text-[10px] font-black uppercase tracking-wider hidden xl:block">{item.label}</span>
              </button>
            ))}
          </div>

          <div className="flex items-center gap-4 pl-4 border-l border-white/10">
            <div className="text-right hidden md:block">
              <p className="text-white text-xs font-black uppercase tracking-tighter">{currentUser.name}</p>
              <p className="text-primary text-[10px] font-mono font-bold">{currentUser.indicative}</p>
            </div>
            <img src={currentUser.avatar || "https://i.pravatar.cc/150?u=user"} className="size-10 rounded-xl object-cover border-2 border-primary/20" />
            <button
              onClick={handleLogout}
              className="size-10 flex items-center justify-center rounded-xl bg-red-600/10 text-red-500 hover:bg-red-600 hover:text-white transition-all border border-red-600/20"
              title="Cerrar Sesión"
            >
              <span className="material-symbols-outlined">logout</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      <main className="flex-1 overflow-hidden relative">
        <div className="absolute top-4 right-6 z-[100] pointer-events-none">
          <span className="font-mono text-4xl font-black text-white/5 select-none">{currentTime}</span>
        </div>

        {currentView === 'DASHBOARD' && <Dashboard setCurrentView={setCurrentView} currentUser={currentUser} messages={messages} onSendMessage={addGlobalMessage} />}
        {currentView === 'NEW_INCIDENT' && <NewIncident setCurrentView={setCurrentView} onSystemMessage={addGlobalMessage} />}
        {currentView === 'UNITS' && <Units currentUser={currentUser} />}
        {currentView === 'STAFF' && <Staff currentUser={currentUser} onSystemMessage={addGlobalMessage} />}
        {currentView === 'HISTORY' && <History />}
        {currentView === 'CONFIG' && <Config />}
      </main>
    </div>
  );
};

export default App;
