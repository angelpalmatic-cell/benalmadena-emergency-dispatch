import { useState, useEffect } from 'react';

// === CONFIGURACIÓN ===
// Por favor, sustituye esto con tu Bearer Token completo de PCAMGEST
const PCAMGEST_TOKEN = 'eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9.eyJ1c2VyX2lkIjoi...'; // <--- PEGA TU TOKEN COMPLETO AQUÍ

export interface PcamgestEfectivo {
  id: string; // identificador del dispositivo
  name: string;
}

export interface PcamgestPosition {
  id: string; // identificador del dispositivo
  lat: number;
  lng: number;
  name?: string;
}

export const usePcamgest = () => {
  const [positions, setPositions] = useState<PcamgestPosition[]>([]);
  const [efectivosInfo, setEfectivosInfo] = useState<Record<string, string>>({});

  // 1. Obtener listado de efectivos (Una sola vez)
  useEffect(() => {
    const fetchEfectivos = async () => {
      try {
        const response = await fetch('https://apipanel.pcamgestion.io/api/v1/pmav2/efectivos/listar', {
          headers: {
            'Authorization': `Bearer ${PCAMGEST_TOKEN}`,
            'Content-Type': 'application/json'
          }
        });
        
        if (!response.ok) throw new Error('Error auth efectivos');
        const data = await response.json();
        
        // Suposición de formato: asumiendo que data es un array de objetos o similar.
        // Adaptar según la clave exacta que regrese la API de pcamgestion
        const dict: Record<string, string> = {};
        
        const list = Array.isArray(data) ? data : (data.data || []);
        list.forEach((item: any) => {
          // Extraemos el identificador (ej: id_dispositivo, id, imei, etc.)
          const deviceId = item.identificador || item.dispositivo_id || item.id; 
          const name = item.nombre || item.name || `Unidad ${deviceId}`;
          if (deviceId) {
            dict[deviceId] = name;
          }
        });
        setEfectivosInfo(dict);
      } catch (e) {
        console.error('Pcamgest: Fetch efectivos failed', e);
      }
    };

    fetchEfectivos();
  }, []);

  // 2. Hacer polling de posiciones cada 10 segundos
  useEffect(() => {
    const fetchPosiciones = async () => {
      try {
        const response = await fetch('https://apipanel.pcamgestion.io/api/v1/pmav2/posiciones/listar', {
          headers: {
            'Authorization': `Bearer ${PCAMGEST_TOKEN}`,
            'Content-Type': 'application/json'
          }
        });
        
        if (!response.ok) throw new Error('Error auth posiciones');
        const data = await response.json();
        
        const list = Array.isArray(data) ? data : (data.data || []);
        
        const newPositions = list.map((item: any) => {
          // Adaptar según la respuesta JSON real de PCAMGEST
          const deviceId = item['identificador del dispositivo'] || item.identificador || item.dispositivo_id || item.id;
          const lat = parseFloat(item.latitud || item.lat);
          const lng = parseFloat(item.longitud || item.lon || item.lng);

          return {
            id: deviceId?.toString(),
            lat,
            lng,
            name: efectivosInfo[deviceId] || `ID: ${deviceId}`
          } as PcamgestPosition;
        }).filter((pos: PcamgestPosition) => !isNaN(pos.lat) && !isNaN(pos.lng));

        setPositions(newPositions);
      } catch (e) {
        console.error('Pcamgest: Polling posiciones failed', e);
      }
    };

    fetchPosiciones(); // Initial fetch
    const interval = setInterval(fetchPosiciones, 10000);
    return () => clearInterval(interval);
  }, [efectivosInfo]);

  return { positions };
};
