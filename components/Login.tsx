
import React, { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';

const Login: React.FC<any> = () => {
  const { signIn } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const { error } = await signIn(username, password);
      if (error) setError(error.message === 'Invalid login credentials' ? 'Credenciales incorrectas' : error.message);
    } catch (err) {
      setError('Error de conexión');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background-dark bg-[url('https://www.transparenttextures.com/patterns/carbon-fibre.png')] p-6">
      <div className="w-full max-w-md">
        <div className="text-center mb-10">
          <div className="size-20 bg-primary/20 text-primary rounded-3xl flex items-center justify-center mx-auto mb-6 border border-primary/30">
            <span className="material-symbols-outlined text-5xl font-black">shield</span>
          </div>
          <h1 className="text-3xl font-black text-white uppercase italic tracking-tighter">Acceso Restringido</h1>
        </div>

        <form onSubmit={handleAuth} className="bg-card-dark border border-border-dark p-8 rounded-[40px] space-y-6">
          <div className="space-y-2">
            <label className="text-[10px] font-black text-[#92adc9] uppercase ml-1">ID Operador / Usuario</label>
            <input
              autoFocus
              type="text"
              required
              value={username}
              onChange={e => setUsername(e.target.value)}
              className="w-full h-14 bg-border-dark border-none rounded-2xl px-6 text-white font-bold focus:ring-2 focus:ring-primary"
              placeholder="Introduzca ID"
            />
          </div>
          <div className="space-y-2">
            <label className="text-[10px] font-black text-[#92adc9] uppercase ml-1">Clave de Acceso</label>
            <input
              type="password"
              required
              value={password}
              onChange={e => setPassword(e.target.value)}
              className="w-full h-14 bg-border-dark border-none rounded-2xl px-6 text-white font-bold focus:ring-2 focus:ring-primary"
              placeholder="••••••••"
            />
          </div>

          {error && <div className="text-red-500 text-[10px] font-black uppercase text-center p-2 bg-red-500/10 rounded-xl border border-red-500/20">{error}</div>}

          <button type="submit" disabled={loading} className="w-full h-16 bg-primary text-white font-black uppercase rounded-2xl shadow-xl hover:brightness-110 transition-all disabled:opacity-50 disabled:cursor-not-allowed">
            {loading ? 'Validando...' : 'Acceder al Sistema'}
          </button>
        </form>

        <div className="grid grid-cols-2 gap-4 mt-8">
          <button
            onClick={() => alert('Para instalar en ANDROID:\n1. Pulsa los tres puntos (⋮) arriba a la derecha.\n2. Pulsa "Instalar aplicación" o "Añadir a pantalla de inicio".')}
            className="bg-white/5 border border-white/10 p-4 rounded-3xl flex flex-col items-center gap-2 hover:bg-white/10 transition-all"
          >
            <span className="material-symbols-outlined text-white">android</span>
            <span className="text-[10px] font-black text-white uppercase italic">PWA Android</span>
          </button>
          <button
            onClick={() => {
              const msg = `PASOS CRÍTICOS PARA IPHONE:\n\n1. Abre esta web en SAFARI (obligatorio).\n2. Pulsa "Compartir" (cuadrado con flecha).\n3. Pulsa "Añadir a pantalla de inicio".\n4. Abre la App desde el icono nuevo.\n5. Al entrar, acepta las notificaciones.`;
              alert(msg);
            }}
            className="bg-white/5 border border-white/10 p-4 rounded-3xl flex flex-col items-center gap-2 hover:bg-white/10 transition-all"
          >
            <span className="material-symbols-outlined text-white">apple</span>
            <span className="text-[10px] font-black text-white uppercase italic">PWA iPhone</span>
          </button>
        </div>

        <div className="text-center mt-8">
          <p className="text-[10px] text-[#92adc9] font-mono">C.O.S. Benalmádena v2.0</p>
        </div>
      </div>
    </div>
  );
};

export default Login;
