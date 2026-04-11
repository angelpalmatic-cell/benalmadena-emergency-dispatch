import fetch from 'node-fetch';

const TOKEN = 'eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9.eyJ1c2VyX2lkIjoi...';

async function test() {
  try {
    const r1 = await fetch('https://apipanel.pcamgestion.io/api/v1/pmav2/efectivos/listar', {
      headers: { Authorization: `Bearer ${TOKEN}` }
    });
    console.log('Efectivos:', await r1.text());
    
    const r2 = await fetch('https://apipanel.pcamgestion.io/api/v1/pmav2/posiciones/listar', {
      headers: { Authorization: `Bearer ${TOKEN}` }
    });
    console.log('Posiciones:', await r2.text());
  } catch(e) {
    console.error(e);
  }
}
test();
