
import React from 'react';
import { View, Personnel } from '../types';

interface TopNavBarProps {
  currentView: View;
  setCurrentView: (view: View) => void;
  currentTime: string;
  currentUser: Personnel;
  onLogout: () => void;
}

const TopNavBar: React.FC<TopNavBarProps> = ({ currentView, setCurrentView, currentTime, currentUser, onLogout }) => {
  return (
    <header className="flex items-center justify-between border-b border-solid border-border-dark px-6 py-2 bg-background-dark shrink-0">
      <div className="flex items-center gap-6">
        <div className="flex items-center gap-3 text-white cursor-pointer" onClick={() => setCurrentView('DASHBOARD')}>
          <div className="size-8 text-primary">
            <span className="material-symbols-outlined text-3xl font-black">shield</span>
          </div>
          <div>
            <h2 className="text-white text-base font-black leading-tight uppercase tracking-tighter italic">C.O.S. BENALMÁDENA</h2>
            <p className="text-[#92adc9] text-[9px] font-black uppercase tracking-widest">Sala de Despacho Central</p>
          </div>
        </div>
        <div className="flex items-center gap-2 bg-border-dark/50 px-3 py-1.5 rounded-lg border border-border-dark">
          <span className="material-symbols-outlined text-sm text-primary">schedule</span>
          <span className="text-sm font-mono font-bold text-primary">{currentTime}</span>
        </div>
      </div>

      <nav className="hidden lg:flex items-center gap-8">
        {['DASHBOARD', 'NEW_INCIDENT', 'UNITS', 'HISTORY', 'STAFF'].map(view => (
          <button
            key={view}
            onClick={() => setCurrentView(view as View)}
            className={`text-[10px] font-black uppercase tracking-widest transition-all ${currentView === view ? 'text-primary border-b-2 border-primary pb-1' : 'text-[#92adc9] hover:text-white'}`}
          >
            {view === 'DASHBOARD' ? 'Mando' :
              view === 'NEW_INCIDENT' ? 'Nueva' :
                view === 'UNITS' ? 'Recursos' :
                  view === 'HISTORY' ? 'Historial' : 'Plantilla'}
          </button>
        ))}
      </nav>

      <div className="flex items-center gap-4">
        <div className="flex items-center gap-3 pr-4 border-r border-border-dark">
          <div className="text-right">
            <p className="text-[11px] font-black text-white uppercase italic">{currentUser.name}</p>
            <p className="text-[9px] text-primary font-black uppercase tracking-tighter">{currentUser.indicative} | {currentUser.role}</p>
          </div>
          <img src={currentUser.avatar} className="size-9 rounded-xl border-2 border-primary/40 object-cover" alt="User" />
        </div>
        <button
          onClick={onLogout}
          className="size-9 flex items-center justify-center rounded-xl bg-red-500/10 text-red-500 hover:bg-red-500 hover:text-white transition-all"
          title="Cerrar Sesión"
        >
          <span className="material-symbols-outlined text-[20px]">logout</span>
        </button>
      </div>
    </header>
  );
};

export default TopNavBar;
