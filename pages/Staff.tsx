
import React, { useState, useMemo, useEffect } from 'react';
import { Department, Personnel, ChatMessage } from '../types';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';

interface StaffProps {
  currentUser: Personnel;
  onSystemMessage: (msg: ChatMessage) => void;
}

const Staff: React.FC<StaffProps> = ({ currentUser, onSystemMessage }) => {
  const { signUp } = useAuth();
  const isAdmin = true; // Por petición del usuario, control total permitido

  const [staffList, setStaffList] = useState<Personnel[]>([]);
  const [activeTab, setActiveTab] = useState<Department>(Department.ALL);
  const [searchQuery, setSearchQuery] = useState('');

  const [showFormModal, setShowFormModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);

  const [editingPerson, setEditingPerson] = useState<Personnel | null>(null);
  const [personToDelete, setPersonToDelete] = useState<Personnel | null>(null);

  const [formData, setFormData] = useState<Partial<Personnel>>({
    name: '',
    dni: '',
    email: '',
    indicative: '',
    role: 'Observador',
    department: Department.POLICE,
    shift: 'Mañana',
    status: 'AVAILABLE',
    username: '',
    password: '',
    phoneNumber: ''
  });

  const [teams, setTeams] = useState<any[]>([]);
  const [showTeamModal, setShowTeamModal] = useState(false);
  const [teamFormData, setTeamFormData] = useState({ name: '', members: [] as string[] });

  const roles = ['Administrador', 'Observador', 'Jefatura', 'Operador'];

  useEffect(() => {
    fetchStaff();
    fetchTeams();

    const channel = supabase.channel('staff_list_changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'staff' }, () => {
        fetchStaff();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'teams' }, () => {
        fetchTeams();
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, []);

  const fetchTeams = async () => {
    const { data } = await supabase.from('teams').select('*');
    if (data) setTeams(data);
  };

  const fetchStaff = async () => {
    const { data, error } = await supabase.from('staff').select('*').order('name');
    if (error) console.error('Error fetching staff:', error);
    if (data) {
      const mapped = data.map((p: any) => ({
        ...p,
        phoneNumber: p.phone_number
      }));
      setStaffList(mapped as Personnel[]);
    }
  };

  const filteredStaff = useMemo(() => {
    return staffList.filter(p => {
      const matchesTab = activeTab === Department.ALL || p.department === activeTab;
      const matchesSearch =
        p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        p.indicative.toLowerCase().includes(searchQuery.toLowerCase()) ||
        p.username?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (p.dni && p.dni.toLowerCase().includes(searchQuery.toLowerCase()));
      return matchesTab && matchesSearch;
    });
  }, [staffList, activeTab, searchQuery]);

  const handleOpenAdd = () => {
    setEditingPerson(null);
    setFormData({
      name: '', dni: '', email: '', indicative: '', role: 'Observador',
      department: Department.POLICE, shift: 'Mañana', status: 'AVAILABLE',
      username: '', password: '', phoneNumber: ''
    });
    setShowFormModal(true);
  };

  const handleOpenEdit = (person: Personnel) => {
    setEditingPerson(person);
    setFormData({ ...person });
    setShowFormModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name || !formData.indicative || !formData.email) {
      alert('Nombre, Indicativo y Email son obligatorios.');
      return;
    }

    if (editingPerson) {
      const { error } = await supabase.from('staff').update({
        name: formData.name,
        dni: formData.dni,
        email: formData.email,
        indicative: formData.indicative,
        role: formData.role,
        department: formData.department,
        shift: formData.shift,
        username: formData.email!.split('@')[0],
        phone_number: formData.phoneNumber
      }).eq('id', editingPerson.id);

      if (error) alert('Error al actualizar');
    } else {
      // Create new profile AND Auth User
      const { error } = await signUp(formData.email!, formData.password || '123456', {
        name: formData.name,
        role: formData.role,
        indicative: formData.indicative,
        department: formData.department,
        phone_number: formData.phoneNumber
      });

      if (error) {
        alert('Error al crear usuario: ' + error.message);
        console.error(error);
      } else {
        onSystemMessage({
          id: Date.now(),
          time: new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }),
          msg: `SISTEMA: Usuario creado para ${formData.name}.`,
          from: 'SISTEMA'
        });
      }
    }

    fetchStaff();
    setShowFormModal(false);
  };

  const triggerDelete = (person: Personnel) => {
    setPersonToDelete(person);
    setShowDeleteModal(true);
  };

  const confirmDelete = async () => {
    if (!personToDelete) return;

    await supabase.from('staff').delete().eq('id', personToDelete.id);
    // Note: This does not delete the Auth User.

    onSystemMessage({
      id: Date.now(),
      time: new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }),
      msg: `SEGURIDAD: Acreditación revocada. Usuario dado de baja: ${personToDelete.name}`,
      from: 'SISTEMA'
    });

    fetchStaff();
    setShowDeleteModal(false);
    setPersonToDelete(null);
  };

  const deleteAllStaff = async () => {
    if (confirm('PELIGRO: ¿Está COMPLETAMENTE SEGURO de que desea borrar a TODOS los efectivos? Esta acción es irreversible.')) {
      const { error } = await supabase.from('staff').delete().neq('id', '0');
      if (error) alert('Error al borrar: ' + error.message);
      else fetchStaff();
    }
  };

  const handleCreateTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!teamFormData.name || teamFormData.members.length === 0) {
      alert('Nombre y al menos un miembro son obligatorios.');
      return;
    }

    const { error } = await supabase.from('teams').insert({
      name: teamFormData.name,
      members: teamFormData.members
    });

    if (error) {
      alert('Error: ' + error.message);
    } else {
      setShowTeamModal(false);
      setTeamFormData({ name: '', members: [] });
      fetchTeams();
    }
  };

  const deleteTeam = async (id: string) => {
    if (confirm('¿Borrar este equipo?')) {
      await supabase.from('teams').delete().eq('id', id);
      fetchTeams();
    }
  };

  return (
    <div className="flex-1 p-8 lg:p-12 max-w-[1400px] mx-auto w-full overflow-y-auto pb-24 custom-scrollbar bg-background-dark">
      <div className="flex justify-between items-end mb-10">
        <div className="flex flex-col gap-2">
          <h1 className="text-white text-4xl font-black uppercase italic tracking-tighter">Plantilla Operativa</h1>
          <div className="flex items-center gap-3">
            <div className="h-1 w-12 bg-primary rounded-full"></div>
            <p className="text-[#92adc9] text-base font-medium">Gestión de intervinientes, equipos de respuesta y control de accesos.</p>
          </div>
        </div>
        {isAdmin && (
          <div className="flex gap-4">
             <button onClick={() => setShowTeamModal(true)} className="bg-green-600/10 text-green-500 h-16 px-8 rounded-3xl font-black uppercase flex items-center gap-3 border border-green-600/20 hover:bg-green-600 hover:text-white transition-all">
              <span className="material-symbols-outlined">group_add</span> Nuevo Equipo
            </button>
            <button onClick={deleteAllStaff} className="bg-red-600/10 text-red-500 h-16 px-6 rounded-3xl font-black uppercase flex items-center gap-3 border border-red-600/20 hover:bg-red-600 hover:text-white transition-all">
              <span className="material-symbols-outlined">delete_forever</span> BÓRRAR TODO
            </button>
            <button onClick={handleOpenAdd} className="bg-primary text-white h-16 px-8 rounded-3xl font-black uppercase flex items-center gap-3 shadow-xl hover:scale-105 active:scale-95 transition-all border-b-4 border-black/20">
              <span className="material-symbols-outlined">person_add</span> Nueva Acreditación
            </button>
          </div>
        )}
      </div>

      <div className="bg-card-dark rounded-[40px] border border-border-dark p-2 mb-10 flex gap-2 overflow-hidden shadow-2xl">
        <div className="flex-1 bg-border-dark/30 rounded-3xl flex items-center px-6 gap-4">
          <span className="material-symbols-outlined text-[#92adc9]">search</span>
          <input
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="Buscar por nombre, indicativo, DNI o ID de acceso..."
            className="bg-transparent border-none w-full text-white font-bold h-14 focus:ring-0 placeholder:text-[#92adc9]/50"
          />
        </div>
      </div>

      <div className="bg-card-dark rounded-[40px] border border-border-dark overflow-hidden shadow-2xl">
        <div className="flex bg-black/30 border-b border-border-dark px-6 overflow-x-auto scrollbar-hide">
          {Object.values(Department).map(dept => (
            <button key={dept} onClick={() => setActiveTab(dept)} className={`px-6 py-5 text-[10px] font-black uppercase tracking-widest border-b-2 transition-all whitespace-nowrap ${activeTab === dept ? 'border-primary text-primary' : 'border-transparent text-[#92adc9]'}`}>{dept}</button>
          ))}
          <button onClick={() => setActiveTab('EQUIPOS' as any)} className={`px-6 py-5 text-[10px] font-black uppercase tracking-widest border-b-2 transition-all whitespace-nowrap ${(activeTab as any) === 'EQUIPOS' ? 'border-green-500 text-green-500' : 'border-transparent text-[#92adc9]'}`}>📦 Equipos</button>
        </div>

        <div className="p-8 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {(activeTab as any) === 'EQUIPOS' ? (
            teams.map(team => (
              <div key={team.id} className="bg-green-600/5 p-8 rounded-[40px] border-2 border-green-600/20 flex flex-col gap-6 relative group hover:border-green-600 transition-all">
                 <div className="flex justify-between items-start">
                    <div>
                      <h4 className="text-white font-black text-xl uppercase italic leading-none">{team.name}</h4>
                      <p className="text-green-500 text-[10px] font-black uppercase mt-2 tracking-widest">{team.members?.length || 0} Miembros Asignados</p>
                    </div>
                    <button onClick={() => deleteTeam(team.id)} className="size-10 rounded-xl bg-red-600/10 text-red-500 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"><span className="material-symbols-outlined">delete</span></button>
                 </div>
                 <div className="flex flex-wrap gap-2">
                    {team.members?.map((pid: string) => {
                      const p = staffList.find(s => s.id === pid);
                      return p ? (
                        <span key={pid} className="px-3 py-1.5 bg-black/40 rounded-lg text-white/50 text-[10px] font-bold uppercase">{p.indicative}</span>
                      ) : null;
                    })}
                 </div>
              </div>
            ))
          ) : (
            filteredStaff.map(person => (
              <div key={person.id} className="bg-border-dark/20 p-6 rounded-3xl border border-white/5 flex flex-col gap-4 group hover:border-primary/30 transition-all relative">
                <div className="flex items-center gap-4">
                  <div className="flex-1 overflow-hidden">
                    <h4 className="text-white font-black text-lg uppercase leading-tight italic truncate">{person.name}</h4>
                    <div className="flex items-center gap-2">
                      <p className="text-primary font-mono text-[11px] font-black uppercase tracking-wider">{person.indicative}</p>
                      <span className="text-[9px] bg-white/5 px-2 py-0.5 rounded text-[#92adc9] font-black uppercase">{person.role}</span>
                    </div>
                  </div>
                  <div className="size-10 bg-white/5 rounded-xl flex items-center justify-center text-[#92adc9]">
                    <span className="material-symbols-outlined">badge</span>
                  </div>
                </div>

                <div className="bg-black/30 p-4 rounded-2xl border border-white/5 space-y-2">
                  <div className="flex justify-between text-[10px] font-black uppercase text-[#92adc9]"><span>DNI:</span> <span className="text-white">{person.dni || '---'}</span></div>
                  <div className="flex justify-between text-[10px] font-black uppercase text-[#92adc9]"><span>Teléfono:</span> <span className="text-white">{person.phoneNumber || '---'}</span></div>
                  <div className="flex justify-between text-[10px] font-black uppercase text-[#92adc9]"><span>Email:</span> <span className="text-white/70 italic truncate ml-4 max-w-[150px]">{person.email || '---'}</span></div>
                </div>

                {isAdmin && (
                  <div className="flex gap-2 pt-2">
                    <button onClick={() => handleOpenEdit(person)} className="flex-1 bg-white/5 py-3 rounded-xl text-[10px] font-black uppercase text-white hover:bg-white/10 transition-all border border-white/10">Editar</button>
                    <button
                      onClick={() => triggerDelete(person)}
                      className="flex-[2] bg-red-600/10 py-3 rounded-xl text-[10px] font-black uppercase text-red-500 hover:bg-red-600 hover:text-white transition-all border border-red-500/20 shadow-lg flex items-center justify-center gap-2"
                    >
                      <span className="material-symbols-outlined text-sm">person_remove</span> BAJA
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
          {filteredStaff.length === 0 && (
            <div className="col-span-full py-24 text-center opacity-20 flex flex-col items-center gap-4">
              <span className="material-symbols-outlined text-7xl">group_off</span>
              <p className="text-xs font-black uppercase tracking-[0.4em]">No hay registros para mostrar</p>
            </div>
          )}
        </div>
      </div>

      {
        showFormModal && (
          <div className="fixed inset-0 z-[200] bg-black/95 flex items-center justify-center p-4 backdrop-blur-md">
            <div className="bg-card-dark border border-border-dark rounded-[40px] w-full max-w-2xl overflow-hidden shadow-3xl animate-in zoom-in duration-300">
              <div className="p-10 border-b border-border-dark flex justify-between items-center bg-white/5">
                <div className="flex items-center gap-4">
                  <div className="size-12 rounded-2xl bg-primary/20 flex items-center justify-center text-primary">
                    <span className="material-symbols-outlined text-3xl font-black">{editingPerson ? 'edit_square' : 'person_add'}</span>
                  </div>
                  <h3 className="text-2xl font-black text-white uppercase italic tracking-tighter">{editingPerson ? 'Editar Acreditación' : 'Nueva Acreditación'}</h3>
                </div>
                <button onClick={() => setShowFormModal(false)} className="size-10 flex items-center justify-center rounded-full bg-border-dark text-[#92adc9] hover:text-white transition-all"><span className="material-symbols-outlined">close</span></button>
              </div>
              <form onSubmit={handleSubmit} className="p-10 space-y-6 max-h-[75vh] overflow-y-auto custom-scrollbar">
                <div className="grid grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-[#92adc9] uppercase ml-1">Nombre Completo *</label>
                    <input
                      required
                      value={formData.name || ''}
                      onChange={e => setFormData({ ...formData, name: e.target.value })}
                      className="w-full bg-[#1d2935] border-none rounded-2xl h-14 text-white px-6 font-bold focus:ring-2 focus:ring-primary"
                      placeholder="Ejem: Juan Pérez"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-[#92adc9] uppercase ml-1">DNI / NIE</label>
                    <input
                      value={formData.dni || ''}
                      onChange={e => setFormData({ ...formData, dni: e.target.value })}
                      className="w-full bg-[#1d2935] border-none rounded-2xl h-14 text-white px-6 font-bold uppercase focus:ring-2 focus:ring-primary"
                      placeholder="12345678X"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-[#92adc9] uppercase ml-1">Correo Electrónico *</label>
                    <input
                      required
                      type="email"
                      value={formData.email || ''}
                      onChange={e => setFormData({ ...formData, email: e.target.value })}
                      className="w-full bg-[#1d2935] border-none rounded-2xl h-14 text-white px-6 font-bold focus:ring-2 focus:ring-primary"
                      placeholder="juan.perez@ayto-benalmadena.es"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-[#92adc9] uppercase ml-1">Teléfono Móvil</label>
                    <input
                      value={formData.phoneNumber || ''}
                      onChange={e => setFormData({ ...formData, phoneNumber: e.target.value })}
                      className="w-full bg-[#1d2935] border-none rounded-2xl h-14 text-white px-6 font-bold focus:ring-2 focus:ring-primary"
                      placeholder="600 00 00 00"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-[#92adc9] uppercase ml-1">Indicativo Radio *</label>
                    <input
                      required
                      value={formData.indicative || ''}
                      onChange={e => setFormData({ ...formData, indicative: e.target.value.toUpperCase() })}
                      className="w-full bg-[#1d2935] border-none rounded-2xl h-14 text-white px-6 font-mono font-bold uppercase focus:ring-2 focus:ring-primary"
                      placeholder="LIMA-1"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-[#92adc9] uppercase ml-1">Rol de Acceso</label>
                    <select
                      value={formData.role || 'Observador'}
                      onChange={e => setFormData({ ...formData, role: e.target.value })}
                      className="w-full bg-[#1d2935] border-none rounded-2xl h-14 text-white px-6 font-bold focus:ring-2 focus:ring-primary select-none cursor-pointer"
                    >
                      {roles.map(r => <option key={r} value={r} className="bg-[#121a22]">{r}</option>)}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-[#92adc9] uppercase ml-1">Cuerpo</label>
                    <select
                      value={formData.department || Department.POLICE}
                      onChange={e => setFormData({ ...formData, department: e.target.value as Department })}
                      className="w-full bg-[#1d2935] border-none rounded-2xl h-14 text-white px-6 font-bold focus:ring-2 focus:ring-primary select-none cursor-pointer"
                    >
                      <option value={Department.POLICE} className="bg-[#121a22]">POLICÍA LOCAL</option>
                      <option value={Department.FIRE} className="bg-[#121a22]">BOMBEROS</option>
                      <option value={Department.CIVIL_PROTECTION} className="bg-[#121a22]">PROTECCIÓN CIVIL</option>
                    </select>
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-[#92adc9] uppercase ml-1">Turno</label>
                    <select
                      value={formData.shift || 'Mañana'}
                      onChange={e => setFormData({ ...formData, shift: e.target.value })}
                      className="w-full bg-[#1d2935] border-none rounded-2xl h-14 text-white px-6 font-bold focus:ring-2 focus:ring-primary select-none cursor-pointer"
                    >
                      <option className="bg-[#121a22]">Mañana</option>
                      <option className="bg-[#121a22]">Tarde</option>
                      <option className="bg-[#121a22]">Noche</option>
                      <option className="bg-[#121a22]">Refuerzo</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] font-black text-[#92adc9] uppercase ml-1">Contraseña de Acceso</label>
                  <input
                    type="text"
                    value={formData.password || ''}
                    onChange={e => setFormData({ ...formData, password: e.target.value })}
                    className="w-full bg-[#1d2935] border-none rounded-2xl h-14 text-white px-6 font-bold focus:ring-2 focus:ring-primary"
                    placeholder={editingPerson ? "Dejar en blanco para mantener actual" : "Establecer clave de acceso..."}
                  />
                </div>

                <div className="pt-2 flex gap-4">
                  <button type="button" onClick={() => setShowFormModal(false)} className="flex-1 h-16 rounded-2xl bg-white/5 text-white font-black uppercase text-xs">Cancelar</button>
                  <button type="submit" className="flex-[2] h-16 rounded-2xl bg-primary text-white font-black uppercase text-xs shadow-xl border-b-4 border-black/20">
                    {editingPerson ? 'Guardar Cambios' : 'Emitir Acreditación'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )
      }

      {
        showDeleteModal && personToDelete && (
          <div className="fixed inset-0 z-[200] bg-black/95 flex items-center justify-center p-6 backdrop-blur-md">
            <div className="bg-card-dark w-full max-w-lg rounded-[48px] border border-red-500/20 p-10 shadow-3xl text-center space-y-8 animate-in zoom-in duration-300">
              <div className="size-24 bg-red-600/20 text-red-600 rounded-[32px] flex items-center justify-center mx-auto border border-red-600/30">
                <span className="material-symbols-outlined text-5xl font-black">person_remove</span>
              </div>

              <div>
                <h2 className="text-2xl font-black text-white uppercase italic tracking-tighter">¿DAR DE BAJA PERMANENTE?</h2>
                <p className="text-[#92adc9] text-sm mt-3 font-medium px-4">
                  Está a punto de revocar el acceso de <span className="text-white font-black uppercase">{personToDelete.name}</span> del sistema. Esta acción no se puede deshacer.
                </p>
              </div>

              <div className="bg-black/30 p-6 rounded-3xl border border-white/5 space-y-1">
                <p className="text-[10px] font-black text-[#92adc9] uppercase tracking-widest">Credenciales a eliminar:</p>
                <p className="text-white font-mono font-bold">{personToDelete.indicative} | {personToDelete.username}</p>
              </div>

              <div className="flex flex-col gap-3">
                <button
                  onClick={confirmDelete}
                  className="w-full h-18 bg-red-600 text-white rounded-3xl font-black uppercase text-sm shadow-xl border-b-4 border-black/20 hover:brightness-110 active:scale-95 transition-all"
                >
                  CONFIRMAR BAJA Y ELIMINAR
                </button>
                <button
                  onClick={() => setShowDeleteModal(false)}
                  className="w-full h-14 bg-white/5 text-white rounded-2xl font-black uppercase text-[10px] tracking-widest hover:bg-white/10"
                >
                  CANCELAR OPERACIÓN
                </button>
              </div>
            </div>
          </div>
        )
      }
      {
        showTeamModal && (
          <div className="fixed inset-0 z-[200] bg-black/95 flex items-center justify-center p-4 backdrop-blur-md">
            <div className="bg-card-dark border border-green-500/30 rounded-[40px] w-full max-w-xl overflow-hidden shadow-3xl animate-in zoom-in duration-300">
              <div className="p-10 border-b border-white/5 flex justify-between items-center bg-green-600/5">
                <div className="flex items-center gap-4">
                  <div className="size-12 rounded-2xl bg-green-600/20 flex items-center justify-center text-green-500">
                    <span className="material-symbols-outlined text-3xl font-black">group_add</span>
                  </div>
                  <h3 className="text-2xl font-black text-white uppercase italic tracking-tighter">Nuevo Equipo</h3>
                </div>
                <button onClick={() => setShowTeamModal(false)} className="size-10 flex items-center justify-center rounded-full bg-border-dark text-[#92adc9] hover:text-white transition-all"><span className="material-symbols-outlined">close</span></button>
              </div>
              <form onSubmit={handleCreateTeam} className="p-10 space-y-6">
                <div className="space-y-2">
                  <label className="text-[10px] font-black text-[#92adc9] uppercase ml-1">Nombre del Equipo</label>
                  <input
                    required
                    value={teamFormData.name}
                    onChange={e => setTeamFormData({ ...teamFormData, name: e.target.value })}
                    className="w-full bg-[#1d2935] border-none rounded-2xl h-14 text-white px-6 font-bold focus:ring-2 focus:ring-green-500"
                    placeholder="Ejem: Unidad de Rescate"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] font-black text-[#92adc9] uppercase ml-1">Miembros (Multiselección)</label>
                  <div className="bg-[#1d2935] rounded-3xl p-4 max-h-60 overflow-y-auto custom-scrollbar grid grid-cols-2 gap-2">
                    {staffList.map(p => (
                      <label key={p.id} className={`flex items-center gap-3 p-3 rounded-xl cursor-pointer transition-all ${teamFormData.members.includes(p.id) ? 'bg-green-600/20 border-green-500/30' : 'bg-white/5 border-transparent'} border`}>
                        <input
                          type="checkbox"
                          checked={teamFormData.members.includes(p.id)}
                          onChange={() => {
                            const members = teamFormData.members.includes(p.id)
                              ? teamFormData.members.filter(id => id !== p.id)
                              : [...teamFormData.members, p.id];
                            setTeamFormData({ ...teamFormData, members });
                          }}
                          className="hidden"
                        />
                        <div className={`size-4 rounded-md border-2 ${teamFormData.members.includes(p.id) ? 'bg-green-500 border-green-500' : 'border-[#92adc9]/30'} flex items-center justify-center`}>
                           {teamFormData.members.includes(p.id) && <span className="material-symbols-outlined text-[10px] text-white font-black">check</span>}
                        </div>
                        <span className="text-[10px] font-black text-white uppercase">{p.indicative}</span>
                      </label>
                    ))}
                  </div>
                </div>
                <div className="pt-4 flex gap-4">
                  <button type="button" onClick={() => setShowTeamModal(false)} className="flex-1 h-16 rounded-2xl bg-white/5 text-white font-black uppercase text-xs">Cancelar</button>
                  <button type="submit" className="flex-[2] h-16 rounded-2xl bg-green-600 text-white font-black uppercase text-xs shadow-xl border-b-4 border-black/20">
                    Crear Equipo
                  </button>
                </div>
              </form>
            </div>
          </div>
        )
      }
    </div >
  );
};

export default Staff;
