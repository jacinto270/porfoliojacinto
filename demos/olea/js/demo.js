/* Demo del portfolio: sustituye la API PHP por datos de ejemplo.
   La carta sale de datos/carta.json y las reservas se simulan: no se envía ni se guarda nada. */
(() => {
  const dia = (mas = 0) => {
    const d = new Date();
    d.setDate(d.getDate() + mas);
    return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  };
  let suma = 0;

  api.get = async (ruta) => {
    const [camino, consulta] = ruta.split('?');
    if (camino === 'carta') {
      const resp = await fetch('datos/carta.json');
      if (!resp.ok) throw new ErrorApi('No se ha podido cargar la carta', resp.status);
      return resp.json();
    }
    if (camino === 'reservas/reto') {
      const a = 2 + Math.floor(Math.random() * 8);
      const b = 2 + Math.floor(Math.random() * 8);
      suma = a + b;
      return {
        token: 'demo',
        pregunta: `¿Cuánto es ${a} + ${b}?`,
        horas: ['13:00', '13:30', '14:00', '14:30', '15:00', '15:30', '20:00', '20:30', '21:00', '21:30', '22:00', '22:30', '23:00'],
        fecha_min: dia(),
        fecha_max: dia(60),
        max_comensales: 12,
      };
    }
    if (camino === 'reservas/disponibilidad') {
      const fecha = new URLSearchParams(consulta).get('fecha');
      if (!fecha) return { completas: [] };
      return {
        fecha,
        completa: false,
        turnos: [
          { turno: 'comida', desde: '13:00', hasta: '15:30', libres: 120, completo: false },
          { turno: 'cena', desde: '20:00', hasta: '23:00', libres: 120, completo: false },
        ],
      };
    }
    throw new ErrorApi('No disponible en la demo', 404);
  };

  api.post = async (ruta, datos) => {
    if (ruta !== 'reservas') throw new ErrorApi('No disponible en la demo', 404);
    if (Number(datos.reto_respuesta) !== suma) {
      throw new ErrorApi('La respuesta a la pregunta de verificación no es correcta', 422);
    }
    return { verificar: false };
  };
})();
