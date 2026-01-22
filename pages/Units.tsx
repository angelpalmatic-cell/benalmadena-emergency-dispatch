
import React, { useState, useEffect } from 'react';
import { Department, UnitStatus, Unit, Personnel } from '../types';
import { supabase } from '../lib/supabase';

interface UnitsProps {
  currentUser: Personnel;
}

const Units: React.FC<UnitsProps> = ({ currentUser }) => {
  const isAdmin = currentUser.username === '112112' || (currentUser.role && currentUser.role.includes('Admin'));

  const [units, setUnits] = useState<Unit[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [editingUnit, setEditingUnit] = useState<Unit | null>(null);

  const [formData, setFormData] = useState<Partial<Unit>>({
    id: '',
    name: '',
    dept: Department.POLICE,
    status: UnitStatus.AVAILABLE,
    coords: [36.595, -4.52]
  });

  useEffect(() => {
    fetchUnits();
  }, []);

  const fetchUnits = async () => {
    const { data } = await supabase.from('resources').select('*');
    if (data) {
      // ensure coords are typed correctly if needed
      setUnits(data as Unit[]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.id || !formData.name) {
      alert('ID y Nombre son campos obligatorios.');
      return;
    }

    if (editingUnit) {
      const { error } = await supabase.from('resources').update({
        name: formData.name,
        dept: formData.dept,
        status: formData.status,
        coords: formData.coords // numeric array
      }).eq('id', editingUnit.id);

      if (error) alert('Error al actualizar');
    } else {
      const { error } = await supabase.from('resources').insert({
        id: formData.id,
        name: formData.name,
        dept: formData.dept,
        status: formData.status,
        coords: formData.coords
      });

      if (error) {
        alert('Error al crear recurso. Puede que el ID ya exista.');
      }
    }

    setShowModal(false);
    resetForm();
    fetchUnits();
  };

  const resetForm = () => {
    setFormData({ id: '', name: '', dept: Department.POLICE, status: UnitStatus.AVAILABLE, coords: [36.595, -4.52] });
  };

  const deleteUnit = async (id: string) => {
    if (confirm(`¿Desea eliminar la unidad ${id} permanentemente?`)) {
      await supabase.from('resources').delete().eq('id', id);
      fetchUnits();
    }
  };

  return (
    <div className="flex-1 p-8 lg:p-12 max-w-[1400px] mx-auto w-full overflow-y-auto pb-24 custom-scrollbar">
      <div className="flex justify-between items-end mb-10">
        <div className="flex flex-col gap-2">
          <h1 className="text-white text-4xl font-black uppercase italic tracking-tighter">Inventario de Flota</h1>
          <div className="flex items-center gap-3">
            <div className="h-1 w-12 bg-primary rounded-full"></div>
            <p className="text-[#92adc9] text-base font-medium">Gestión operativa de recursos municipales y medios de transporte.</p>
          </div>
        </div>
        {isAdmin && (
          <button
            onClick={() => { setEditingUnit(null); resetForm(); setShowModal(true); }}
            className="bg-primary text-white h-16 px-8 rounded-3xl font-black uppercase flex items-center gap-3 shadow-xl hover:scale-105 active:scale-95 transition-all border-b-4 border-black/20"
          >
            <span className="material-symbols-outlined">add_circle</span> Nuevo Recurso
          </button>
        )}
      </div>

      <div className="bg-card-dark rounded-[40px] border border-border-dark overflow-hidden shadow-2xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-black/30 border-b border-border-dark">
              <tr className="text-[#92adc9] text-[10px] font-black uppercase tracking-widest">
                <th className="px-8 py-6">ID Radio</th>
                <th className="px-8 py-6">Nombre del Recurso</th>
                <th className="px-8 py-6">Cuerpo / Dept.</th>
                <th className="px-8 py-6">Estado Actual</th>
                {isAdmin && <th className="px-8 py-6 text-right">Acciones</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-border-dark/30">
              {units.map(unit => (
                <tr key={unit.id} className="hover:bg-white/5 transition-all group">
                  <td className="px-8 py-6 font-mono font-black text-primary text-sm">{unit.id}</td>
                  <td className="px-8 py-6 font-bold text-white uppercase">{unit.name}</td>
                  <td className="px-8 py-6">
                    <span className="text-[10px] font-black text-[#92adc9] border border-white/5 px-3 py-1 rounded-lg bg-white/5">{unit.dept}</span>
                  </td>
                  <td className="px-8 py-6">
                    <span className={`px-4 py-1.5 rounded-xl text-[9px] font-black uppercase ${unit.status === UnitStatus.AVAILABLE ? 'bg-green-500/10 text-green-500 border border-green-500/20' : 'bg-red-500/10 text-red-500 border border-red-500/20'}`}>
                      {unit.status === UnitStatus.AVAILABLE ? 'Disponible' : 'Ocupado'}
                    </span>
                  </td>
                  {isAdmin && (
                    <td className="px-8 py-6 text-right">
                      <div className="flex justify-end gap-3 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button onClick={() => { setEditingUnit(unit); setFormData(unit); setShowModal(true); }} className="size-10 flex items-center justify-center bg-white/5 rounded-xl text-[#92adc9] hover:text-white hover:bg-white/10 transition-all">
                          <span className="material-symbols-outlined text-lg">edit</span>
                        </button>
                        <button onClick={() => deleteUnit(unit.id)} className="size-10 flex items-center justify-center bg-red-500/10 rounded-xl text-red-500 hover:bg-red-500 hover:text-white transition-all">
                          <span className="material-symbols-outlined text-lg">delete</span>
                        </button>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
              {units.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-20 text-center opacity-20">
                    <span className="material-symbols-outlined text-6xl block mb-4">airport_shuttle</span>
                    <p className="text-[10px] font-black uppercase tracking-widest">No hay unidades registradas en el inventario</p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showModal && (
        <div className="fixed inset-0 z-[100] bg-black/95 flex items-center justify-center p-6 backdrop-blur-md">
          <div className="bg-card-dark border border-border-dark rounded-[48px] w-full max-w-2xl overflow-hidden shadow-3xl animate-in zoom-in duration-300">
            <div className="p-10 border-b border-border-dark flex justify-between items-center bg-white/5">
              <div className="flex items-center gap-4">
                <div className="size-12 rounded-2xl bg-primary/20 flex items-center justify-center text-primary">
                  <span className="material-symbols-outlined text-3xl font-black">{editingUnit ? 'edit_note' : 'add_task'}</span>
                </div>
                <h3 className="text-2xl font-black text-white uppercase italic tracking-tighter leading-none">{editingUnit ? 'Modificar Recurso' : 'Alta de Recurso Flota'}</h3>
              </div>
              <button onClick={() => setShowModal(false)} className="size-12 flex items-center justify-center rounded-full bg-border-dark text-[#92adc9] hover:text-white transition-all"><span className="material-symbols-outlined">close</span></button>
            </div>
            <form onSubmit={handleSubmit} className="p-10 space-y-8">
              <div className="grid grid-cols-2 gap-8">
                <div className="space-y-2">
                  <label className="text-[10px] font-black text-[#92adc9] uppercase tracking-widest ml-1">ID Radio (Nº Operativo) *</label>
                  <input
                    required
                    value={formData.id}
                    onChange={e => setFormData(prev => ({ ...prev, id: e.target.value }))}
                    className="w-full bg-border-dark/60 border-none rounded-2xl h-14 text-white px-6 font-bold uppercase focus:ring-2 focus:ring-primary"
                    placeholder="Ejem: PL-203"
                    disabled={!!editingUnit} // ID should likely be immutable or primary key
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] font-black text-[#92adc9] uppercase tracking-widest ml-1">Nombre del Recurso *</label>
                  <input
                    required
                    value={formData.name}
                    onChange={e => setFormData(prev => ({ ...prev, name: e.target.value }))}
                    className="w-full bg-border-dark/60 border-none rounded-2xl h-14 text-white px-6 font-bold focus:ring-2 focus:ring-primary"
                    placeholder="Ejem: Patrulla Z-4"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-8">
                <div className="space-y-2">
                  <label className="text-[10px] font-black text-[#92adc9] uppercase tracking-widest ml-1">Cuerpo / Departamento</label>
                  <select
                    value={formData.dept}
                    onChange={e => setFormData(prev => ({ ...prev, dept: e.target.value as Department }))}
                    className="w-full bg-border-dark/60 border-none rounded-2xl h-14 text-white px-6 font-bold focus:ring-2 focus:ring-primary"
                  >
                    <option value={Department.POLICE}>POLICÍA LOCAL</option>
                    <option value={Department.FIRE}>BOMBEROS</option>
                    <option value={Department.CIVIL_PROTECTION}>PROTECCIÓN CIVIL</option>
                  </select>
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] font-black text-[#92adc9] uppercase tracking-widest ml-1">Estado de Servicio inicial</label>
                  <select
                    value={formData.status}
                    onChange={e => setFormData(prev => ({ ...prev, status: e.target.value as UnitStatus }))}
                    className="w-full bg-border-dark/60 border-none rounded-2xl h-14 text-white px-6 font-bold focus:ring-2 focus:ring-primary"
                  >
                    <option value={UnitStatus.AVAILABLE}>DISPONIBLE</option>
                    <option value={UnitStatus.BUSY}>OCUPADO / FUERA</option>
                  </select>
                </div>
              </div>

              <div className="pt-6 flex gap-4">
                <button type="button" onClick={() => setShowModal(false)} className="flex-1 h-16 rounded-2xl bg-white/5 text-white font-black uppercase text-xs hover:bg-white/10 transition-all">Cancelar</button>
                <button type="submit" className="flex-[2] h-16 rounded-2xl bg-primary text-white font-black uppercase text-xs shadow-xl border-b-4 border-black/20 hover:brightness-110 active:scale-95 transition-all flex items-center justify-center gap-3">
                  <span className="material-symbols-outlined">save</span>
                  {editingUnit ? 'Actualizar Recurso' : 'Registrar en Flota'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Units;
