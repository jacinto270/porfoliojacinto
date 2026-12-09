/* Demo del portfolio: imita en el navegador la API PHP que usa el TPV, con sus mismas reglas.
   Los datos son inventados y los cambios solo viven en esta pestaña (sessionStorage). */
(() => {
  const CLAVE = 'olea-demo-tpv';
  const FONDO = 300;
  const SALA = ['admin', 'gerente', 'jefe de sala'];
  const ORDEN_RANGO = ['gerente', 'admin', 'jefe de sala', 'jefe de cocina', 'camarero', 'cocinero', 'fregantin'];
  const PASE = { Entrantes: 1, Raciones: 1, Primeros: 2, Segundos: 3, Postres: 4 };   // el resto, 0: bebidas
  const NOMBRE_PASE = ['Bebidas', '1er pase', '2º pase', '3er pase', 'Postres'];
  const TRANSICIONES = { abierto: ['cerrado', 'pagado', 'anulado'], cerrado: ['abierto', 'pagado', 'anulado'], pagado: [], anulado: [] };
  const TRANS_RESERVA = { pendiente: ['confirmada', 'rechazada'], confirmada: ['cancelada', 'no_presentado'] };

  const fallo = (estado, mensaje) => { throw new ErrorApi(mensaje, estado); };
  const r2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
  const suma = (lista, fn) => r2(lista.reduce((s, x) => s + fn(x), 0));
  const dos = (n) => String(n).padStart(2, '0');
  const dia = (d) => `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;
  const sello = (d) => `${dia(d)} ${dos(d.getHours())}:${dos(d.getMinutes())}:${dos(d.getSeconds())}`;
  const hace = (min) => sello(new Date(Date.now() - min * 60000));
  const diaMas = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return dia(d); };
  const completo = (p) => (p ? `${p.nombre} ${p.apellidos}` : null);
  const activo = (p) => p.estado === 'abierto' || p.estado === 'cerrado';

  let B;                    // datos fijos: personal, generos, platos
  let E;                    // estado que cambia
  const guardar = () => { try { sessionStorage.setItem(CLAVE, JSON.stringify(E)); } catch { /* sin almacenamiento */ } };

  const empleado = (id) => B.personal.find((p) => p.id === id);
  const plato = (id) => B.platos.find((p) => p.id === id);
  const mesa = (id) => E.mesas.find((m) => m.id === id) || fallo(404, 'Mesa no encontrada');
  const pedido = (id) => E.pedidos.find((p) => p.id === id) || fallo(404, 'Pedido no encontrado');
  const total = (p) => suma(p.lineas, (l) => l.cantidad * l.precio);

  /* ------------------------------------------------------------------
     Carga y datos de ejemplo
     ------------------------------------------------------------------ */
  const leer = async (ruta) => {
    const r = await fetch(ruta);
    if (!r.ok) fallo(r.status, 'No se han podido cargar los datos de la demo');
    return r.json();
  };
  let carga;
  const listo = () => (carga ||= preparar());

  async function preparar() {
    const [carta, tpv] = await Promise.all([leer('datos/carta.json'), leer('datos/tpv.json')]);
    B = {
      personal: tpv.personal.sort((a, b) => ORDEN_RANGO.indexOf(a.rango) - ORDEN_RANGO.indexOf(b.rango) || a.nombre.localeCompare(b.nombre, 'es')),
      generos: carta.generos.map((g) => ({ id: g.id, nombre: g.nombre, orden: g.orden, pase: PASE[g.nombre] ?? 0 })),
      platos: carta.generos.flatMap((g) => g.platos.map(({ ingredientes, ...p }) => ({ ...p, id_genero: g.id, genero: g.nombre, disponible: 1 }))),
    };
    try { E = JSON.parse(sessionStorage.getItem(CLAVE)); } catch { E = null; }
    if (!E) { sembrar(tpv.mesas); guardar(); }
  }

  function sembrar(mesas) {
    E = { usuario: null, mesas, pedidos: [], reservas: [], negra: [], cierres: [], sig: 1000, sigZ: 41 };
    const de = (seccion, i) => B.platos.filter((p) => p.genero === seccion)[i];
    // ventas: [sección, posición, cantidad, estado?, minutos desde que se marchó?]
    const abrir = (id_mesa, id_personal, min, estado, lineas, tipo_pago = null) => {
      E.pedidos.push({
        id: ++E.sig, id_mesa, id_personal, fecha: hace(min), estado, tipo_pago, id_cierre: null,
        lineas: lineas.map(([sec, i, cantidad, est = 'servido', m = min, notas = null]) => {
          const p = de(sec, i);
          return { id: ++E.sig, id_platos: p.id, cantidad, precio: p.precio, notas, pase: PASE[sec] ?? 0, estado: est,
                   marchada: est === 'pendiente' ? null : hace(m), lista: est === 'listo' ? hace(1) : null };
        }),
      });
    };
    abrir(2, 14, 175, 'pagado', [['Entrantes', 0, 1], ['Segundos', 0, 2], ['Vinos', 0, 2], ['Postres', 0, 2]], 'tarjeta');
    abrir(12, 13, 150, 'pagado', [['Raciones', 4, 1], ['Primeros', 0, 2], ['Cervezas', 0, 3]], 'efectivo');
    abrir(27, 18, 130, 'pagado', [['Raciones', 7, 1], ['Cervezas', 0, 2]], 'bizum');
    abrir(9, 14, 120, 'pagado', [['Entrantes', 4, 2], ['Raciones', 0, 1], ['Primeros', 2, 4], ['Segundos', 5, 2], ['Vinos', 1, 1], ['Postres', 1, 4]], 'tarjeta');
    abrir(15, 16, 100, 'pagado', [['Entrantes', 3, 2], ['Segundos', 3, 2], ['Bebidas', 0, 2]], 'efectivo');
    abrir(28, 18, 95, 'anulado', [['Cervezas', 0, 2]]);
    // En marcha
    abrir(3, 13, 34, 'abierto', [['Bebidas', 0, 2], ['Entrantes', 5, 1, 'servido', 32], ['Primeros', 0, 2, 'en cocina', 14], ['Segundos', 2, 1, 'pendiente'], ['Postres', 2, 2, 'pendiente']]);
    abrir(7, 14, 52, 'abierto', [['Vinos', 2, 1], ['Raciones', 2, 2, 'servido', 48], ['Segundos', 0, 3, 'listo', 18, 'Poco hecho'], ['Segundos', 5, 1, 'listo', 18], ['Postres', 0, 4, 'pendiente']]);
    abrir(5, 16, 78, 'cerrado', [['Bebidas', 2, 3], ['Entrantes', 2, 1], ['Segundos', 4, 3], ['Postres', 3, 2]]);
    abrir(11, 18, 12, 'abierto', [['Cervezas', 0, 4], ['Raciones', 4, 1, 'marchado', 6], ['Raciones', 3, 1, 'marchado', 6], ['Primeros', 2, 2, 'pendiente']]);
    abrir(14, 18, 24, 'abierto', [['Bebidas', 0, 2], ['Entrantes', 1, 1, 'en cocina', 9, 'Sin gluten'], ['Segundos', 8, 2, 'pendiente']]);
    abrir(26, 13, 8, 'abierto', [['Cervezas', 0, 3], ['Raciones', 7, 2, 'marchado', 3]]);

    const reserva = (nombre, n, fecha, hora, comensales, zona, estado, extra = {}) => E.reservas.push({
      id: ++E.sig, nombre, email: `cliente${n}@example.com`, telefono: `600 000 00${n}`, fecha, hora, comensales, zona,
      comentarios: null, estado, id_mesa: null, creada: hace(60 * n), gestionada: null, anulada_por_cliente: 0, id_personal: null, ...extra,
    });
    const gest = (id_mesa, min) => ({ id_mesa, id_personal: 3, gestionada: hace(min) });
    reserva('Carolina Soler', 1, diaMas(0), '21:30', 4, 'comedor', 'confirmada', gest(4, 45));
    reserva('Tomás Arjona', 2, diaMas(0), '22:30', 2, 'terraza', 'confirmada', gest(13, 90));
    reserva('Inés Quintero', 3, diaMas(1), '14:00', 6, 'terraza', 'pendiente', { comentarios: 'Cumpleaños: llevaremos tarta' });
    reserva('Gonzalo Pizarro', 4, diaMas(2), '21:00', 2, null, 'pendiente');
    reserva('Beatriz Lara', 5, diaMas(3), '13:30', 8, 'comedor', 'pendiente', { comentarios: 'Una persona celíaca y una trona' });
    reserva('Julián Robles', 6, diaMas(-1), '21:00', 4, 'comedor', 'confirmada', gest(6, 1500));
    reserva('Teresa Valls', 7, diaMas(4), '20:30', 5, 'comedor', 'confirmada', gest(8, 200));
    E.negra.push({ id: ++E.sig, nombre: 'Cliente de ejemplo', email: 'cliente9@example.com', telefono: '600 000 009', motivo: 'no_presentado',
                   creada: hace(2880), sms_estado: 'sin_configurar', sms_fecha: null, reserva_fecha: diaMas(-2), reserva_hora: '21:00', id_personal: 4 });
  }

  /* ------------------------------------------------------------------
     Pedidos
     ------------------------------------------------------------------ */
  function detalle(p) {
    const m = mesa(p.id_mesa);
    return {
      ...p, mesa: m.nombre, salon: m.salon, comensales: m.comensales, personal: completo(empleado(p.id_personal)), total: total(p),
      lineas: p.lineas.map((l) => ({ ...l, id_pedido: p.id, plato: plato(l.id_platos).nombre, id_genero: plato(l.id_platos).id_genero, subtotal: r2(l.cantidad * l.precio) })),
    };
  }

  function mesaLibre(id) {
    const otro = E.pedidos.find((p) => p.id_mesa === id && activo(p));
    if (otro) fallo(409, `La mesa ya tiene un pedido activo (nº ${otro.id})`);
  }

  function nuevoPedido(u, d) {
    mesa(d.id_mesa);
    mesaLibre(d.id_mesa);
    const p = { id: ++E.sig, id_mesa: d.id_mesa, id_personal: u.id, fecha: hace(0), estado: 'abierto', tipo_pago: null, id_cierre: null, lineas: [] };
    E.pedidos.push(p);
    return detalle(p);
  }

  function modificarPedido(u, id, d) {
    const p = pedido(id);
    if (!TRANSICIONES[p.estado].length) fallo(409, `El pedido está ${p.estado} y ya no se puede modificar`);
    if (d.estado && d.estado !== p.estado) {
      if (!TRANSICIONES[p.estado].includes(d.estado)) fallo(409, `No se puede pasar un pedido de «${p.estado}» a «${d.estado}»`);
      if (d.estado === 'pagado' && !p.lineas.length) fallo(409, 'No se puede cobrar un pedido vacío');
      if (d.estado === 'pagado' && !d.tipo_pago && !p.tipo_pago) fallo(422, 'Indica el tipo de pago para cobrar');
      if (d.estado === 'anulado' && p.lineas.length && !SALA.includes(u.rango)) fallo(403, 'Sólo un jefe de sala o la gerencia pueden anular un pedido con consumiciones');
    }
    if (d.id_mesa && d.id_mesa !== p.id_mesa) { mesa(d.id_mesa); mesaLibre(d.id_mesa); p.id_mesa = d.id_mesa; }
    if (d.tipo_pago) p.tipo_pago = d.tipo_pago;
    if (d.estado) p.estado = d.estado;
    return detalle(p);
  }

  function anadirLinea(id, d) {
    const p = pedido(id);
    if (p.estado !== 'abierto') fallo(409, 'Sólo se pueden añadir platos a un pedido abierto');
    const pl = plato(d.id_platos) || fallo(404, 'Plato no encontrado');
    const pase = PASE[pl.genero] ?? 0;
    const igual = p.lineas.find((l) => l.id_platos === pl.id && l.pase === pase && !l.notas && l.estado === 'pendiente');
    if (igual) igual.cantidad += 1;
    else p.lineas.push({ id: ++E.sig, id_platos: pl.id, cantidad: 1, precio: pl.precio, notas: null, pase, estado: 'pendiente', marchada: null, lista: null });
    return detalle(p);
  }

  function marchar(id, d) {
    const p = pedido(id);
    if (!activo(p)) fallo(409, `El pedido está ${p.estado}`);
    const espera = p.lineas.filter((l) => l.estado === 'pendiente' && l.pase > 0);
    const pase = d.pase || Math.min(...espera.map((l) => l.pase));
    const lineas = espera.filter((l) => l.pase === pase);
    if (!lineas.length) fallo(409, 'No hay platos en espera para marchar');
    lineas.forEach((l) => { l.estado = 'marchado'; l.marchada = hace(0); });
    return { ...detalle(p), marchado: { pase, nombre: NOMBRE_PASE[pase], platos: lineas.length } };
  }

  function linea(id) {
    const p = E.pedidos.find((x) => x.lineas.some((l) => l.id === id)) || fallo(404, 'Línea no encontrada');
    if (!activo(p)) fallo(409, `El pedido está ${p.estado} y ya no se puede modificar`);
    return { p, l: p.lineas.find((x) => x.id === id) };
  }

  function modificarLinea(id, d) {
    const { p, l } = linea(id);
    if ((d.cantidad !== undefined || d.notas !== undefined) && p.estado !== 'abierto') fallo(409, 'Reabre el pedido para cambiar cantidades o notas');
    if (d.cantidad !== undefined && d.cantidad < 1) fallo(422, 'La cantidad debe ser al menos 1 (para quitarla, bórrala)');
    if (d.pase !== undefined) {
      if (!l.pase) fallo(409, 'Las bebidas no van por pases');
      if (l.estado !== 'pendiente') fallo(409, 'Este plato ya se ha marchado: no se puede cambiar de pase');
      l.pase = d.pase;
    }
    if (d.cantidad !== undefined) l.cantidad = d.cantidad;
    if (d.notas !== undefined) l.notas = d.notas.trim() || null;
    if (d.estado) {
      if (d.estado === 'listo') l.lista = hace(0);
      l.estado = d.estado;
    }
    return detalle(p);
  }

  function quitarLinea(u, id) {
    const { p, l } = linea(id);
    if (p.estado !== 'abierto') fallo(409, 'Reabre el pedido para quitar platos');
    if (l.estado !== 'pendiente' && l.pase > 0 && !SALA.includes(u.rango)) fallo(403, 'Este plato ya se ha marchado a cocina: sólo un jefe de sala puede quitarlo');
    p.lineas = p.lineas.filter((x) => x !== l);
    return detalle(p);
  }

  function cocina(soloListos) {
    return E.pedidos.filter(activo).flatMap((p) => {
      const m = mesa(p.id_mesa);
      return p.lineas
        .filter((l) => l.pase > 0 && (soloListos ? l.estado === 'listo' : l.estado !== 'servido'))
        .map((l) => ({ ...l, id_pedido: p.id, plato: plato(l.id_platos).nombre, mesa: m.nombre, id_mesa: m.id, salon: m.salon, fecha: p.fecha, camarero: completo(empleado(p.id_personal)) }));
    }).sort((a, b) => (a.marchada || '2999').localeCompare(b.marchada || '2999') || a.fecha.localeCompare(b.fecha) || a.pase - b.pase || a.id - b.id);
  }

  /* ------------------------------------------------------------------
     Mesas
     ------------------------------------------------------------------ */
  function listarMesas() {
    const limite = sello(new Date(Date.now() - 2 * 3600000));
    return [...E.mesas].sort((a, b) => a.salon.localeCompare(b.salon) || a.id - b.id).map((m) => {
      const p = E.pedidos.find((x) => x.id_mesa === m.id && activo(x));
      const r = E.reservas.filter((x) => x.id_mesa === m.id && x.estado === 'confirmada' && x.fecha === diaMas(0) && `${x.fecha} ${x.hora}:00` >= limite)
        .sort((a, b) => a.hora.localeCompare(b.hora))[0];
      return {
        ...m,
        pedido: p ? { id: p.id, estado: p.estado, total: total(p), fecha: p.fecha, personal: completo(empleado(p.id_personal)),
                      listos: p.lineas.filter((l) => l.estado === 'listo').reduce((s, l) => s + l.cantidad, 0) } : null,
        reserva: r ? { id: r.id, hora: r.hora, nombre: r.nombre, comensales: r.comensales } : null,
      };
    });
  }

  function guardarPlano(d) {
    for (const id of d.borrar) {
      if (E.pedidos.some((p) => p.id_mesa === id)) fallo(409, `«${mesa(id).nombre}» tiene pedidos registrados y no se puede eliminar`);
    }
    E.reservas.forEach((r) => { if (d.borrar.includes(r.id_mesa)) r.id_mesa = null; });
    E.mesas = E.mesas.filter((m) => !d.borrar.includes(m.id));
    for (const { id, nombre, comensales, pos_x, pos_y } of d.mesas) {
      if (id) Object.assign(mesa(id), { comensales, pos_x, pos_y });
      else E.mesas.push({ id: ++E.sig, nombre, comensales, salon: d.salon, pos_x, pos_y });
    }
    return listarMesas().filter((m) => m.salon === d.salon);
  }

  /* ------------------------------------------------------------------
     Caja
     ------------------------------------------------------------------ */
  function informe(u, tipo) {
    const del = (estado) => E.pedidos.filter((p) => p.estado === estado && !p.id_cierre).sort((a, b) => a.fecha.localeCompare(b.fecha));
    const cobros = del('pagado');
    const anulados = del('anulado').filter((p) => p.lineas.length)
      .map((p) => ({ id: p.id, total: total(p), fecha: p.fecha, mesa: mesa(p.id_mesa).nombre, camarero: completo(empleado(p.id_personal)) }));

    const pagos = {}, camareros = {}, productos = {};
    for (const p of cobros) {
      const t = total(p);
      const g = (pagos[p.tipo_pago] ||= { tipo_pago: p.tipo_pago, tickets: 0, importe: 0 });
      g.tickets++; g.importe = r2(g.importe + t);
      const c = (camareros[p.id_personal] ||= { id: p.id_personal, camarero: completo(empleado(p.id_personal)), tickets: 0, total: 0, efectivo: 0 });
      c.tickets++; c.total = r2(c.total + t);
      if (p.tipo_pago === 'efectivo') c.efectivo = r2(c.efectivo + t);
      for (const l of p.lineas) {
        const pl = plato(l.id_platos);
        const x = (productos[pl.id] ||= { id: pl.id, producto: pl.nombre, seccion: pl.genero, unidades: 0, importe: 0 });
        x.unidades += l.cantidad; x.importe = r2(x.importe + l.cantidad * l.precio);
      }
    }
    const orden = (x) => B.generos.find((g) => g.nombre === x.seccion).orden;
    const listaProductos = Object.values(productos).sort((a, b) => orden(a) - orden(b) || b.importe - a.importe);
    const todo = suma(cobros, total);
    const efectivo = pagos.efectivo?.importe || 0;
    const z = E.cierres.at(-1);
    return {
      tipo, generado: hace(0), personal: completo(u),
      desde: cobros[0]?.fecha || anulados[0]?.fecha || null,
      ultimo_cierre: z ? { numero: z.numero, hasta: z.hasta } : null,
      fondo: FONDO, tickets: cobros.length, total: todo, ticket_medio: cobros.length ? r2(todo / cobros.length) : 0,
      efectivo, efectivo_esperado: r2(FONDO + efectivo),
      formas_pago: Object.values(pagos).sort((a, b) => b.importe - a.importe),
      camareros: Object.values(camareros).sort((a, b) => b.total - a.total),
      productos: listaProductos, unidades: listaProductos.reduce((s, x) => s + x.unidades, 0),
      anulados, anulados_importe: suma(anulados, (a) => a.total),
      mesas_abiertas: E.pedidos.filter(activo).map((p) => ({ id: p.id, mesa: mesa(p.id_mesa).nombre, total: total(p), estado: p.estado, camarero: completo(empleado(p.id_personal)) })),
    };
  }

  function cierreZ(u, d) {
    const { mesas_abiertas: abiertas, ...inf } = informe(u, 'Z');
    if (abiertas.length) fallo(409, `No se puede cerrar la caja con mesas abiertas: ${abiertas.map((m) => m.mesa).join(', ')}. Cóbralas o anúlalas antes de la Z.`);
    const sellar = E.pedidos.filter((p) => ['pagado', 'anulado'].includes(p.estado) && !p.id_cierre);
    if (!sellar.length) fallo(409, 'No hay ventas desde el último cierre: la caja ya está a 0.');
    const contado = d.efectivo_contado ?? null;
    const z = { ...inf, id: ++E.sig, numero: ++E.sigZ, hasta: inf.generado, efectivo_contado: contado,
                descuadre: contado === null ? null : r2(contado - inf.efectivo_esperado),
                retirar: contado === null ? null : r2(Math.max(0, contado - FONDO)) };
    sellar.forEach((p) => { p.id_cierre = z.id; });
    E.cierres.push(z);
    return z;
  }

  /* ------------------------------------------------------------------
     Reservas y lista negra
     ------------------------------------------------------------------ */
  const verReserva = (r) => ({ ...r, mesa: E.mesas.find((m) => m.id === r.id_mesa)?.nombre || null, gestionada_por: completo(empleado(r.id_personal)) });
  const turno = (hora) => (hora < '17:00' ? 'comida' : 'cena');
  const ocupadas = (fecha, hora) => E.reservas.filter((r) => r.fecha === fecha && turno(r.hora) === turno(hora) && r.estado === 'confirmada' && r.id_mesa);

  function listarReservas(q) {
    const estados = q.get('estado')?.split(',');
    const desde = q.get('desde') || diaMas(0);
    return E.reservas.filter((r) => r.fecha >= desde && (!estados || estados.includes(r.estado)))
      .sort((a, b) => a.fecha.localeCompare(b.fecha) || a.hora.localeCompare(b.hora)).map(verReserva);
  }

  function gestionarReserva(u, id, d) {
    const r = E.reservas.find((x) => x.id === id) || fallo(404, 'Reserva no encontrada');
    if (!TRANS_RESERVA[r.estado]?.includes(d.estado)) fallo(409, `Una reserva ${r.estado} no puede pasar a «${d.estado}»`);
    if (d.id_mesa) {
      const otra = ocupadas(r.fecha, r.hora).find((o) => o.id_mesa === d.id_mesa && o.id !== id);
      if (otra) fallo(409, `Esa mesa ya está reservada en este turno: ${otra.nombre} a las ${otra.hora} (nº ${otra.id})`);
      r.id_mesa = d.id_mesa;
    }
    Object.assign(r, { estado: d.estado, id_personal: u.id, gestionada: hace(0) });
    if (d.estado !== 'no_presentado') return verReserva(r);
    const e = { id: ++E.sig, nombre: r.nombre, email: r.email, telefono: r.telefono, motivo: 'no_presentado', creada: hace(0),
                sms_estado: 'sin_configurar', sms_fecha: null, reserva_fecha: r.fecha, reserva_hora: r.hora, id_personal: u.id };
    E.negra.unshift(e);
    return { ...verReserva(r), lista_negra: { id: e.id, sms_estado: e.sms_estado } };
  }

  /* ------------------------------------------------------------------
     Reparto de rutas, como api/index.php
     ------------------------------------------------------------------ */
  function atender(metodo, ruta, d) {
    const [camino, consulta] = ruta.split('?');
    const [recurso, idTexto, sub] = camino.split('/');
    const q = new URLSearchParams(consulta);
    const id = Number(idTexto);
    const clave = `${metodo} ${[recurso, idTexto && (Number.isNaN(id) ? idTexto : '#'), sub && (/^\d+$/.test(sub) ? '#' : sub)].filter(Boolean).join('/')}`;

    if (clave === 'GET personal/acceso') return B.personal;
    if (clave === 'POST auth/login') {
      // En la demo vale cualquier PIN: no hay contraseñas
      E.usuario = empleado(d.id_personal) || fallo(401, 'Empleado o contraseña incorrectos');
      return E.usuario;
    }
    const u = E.usuario || fallo(401, 'Debes iniciar sesión');
    const sala = () => SALA.includes(u.rango) || fallo(403, 'Tu rango no tiene permiso para esta acción');

    switch (clave) {
      case 'GET auth/yo': return u;
      case 'POST auth/logout': E.usuario = null; return null;
      case 'GET generos': return B.generos;
      case 'GET platos': return B.platos;
      case 'GET mesas': return listarMesas();
      case 'PUT mesas/plano': sala(); return guardarPlano(d);
      case 'POST pedidos': return nuevoPedido(u, d);
      case 'GET pedidos/#': return detalle(pedido(id));
      case 'PATCH pedidos/#': return modificarPedido(u, id, d);
      case 'POST pedidos/#/lineas': return anadirLinea(id, d);
      case 'POST pedidos/#/marchar': return marchar(id, d);
      case 'PATCH lineas/#': return modificarLinea(id, d);
      case 'DELETE lineas/#': return quitarLinea(u, id);
      case 'GET cocina': return cocina(false);
      case 'GET cocina/listos': return cocina(true);
      case 'GET resumen': return { ventas: suma(E.pedidos.filter((p) => p.estado === 'pagado' && p.fecha.startsWith(diaMas(0))), total) };
      case 'GET caja/x': return informe(u, 'X');
      case 'POST caja/z': sala(); return cierreZ(u, d);
      case 'GET caja/cierres': sala(); return [...E.cierres].reverse();
      case 'GET caja/cierres/#': sala(); return E.cierres.find((c) => c.id === Number(sub)) || fallo(404, 'Cierre no encontrado');
      case 'GET reservas': sala(); return listarReservas(q);
      case 'GET reservas/pendientes': sala(); return { pendientes: E.reservas.filter((r) => r.estado === 'pendiente' && r.fecha >= diaMas(0)).length };
      case 'GET reservas/mesas-ocupadas': sala(); return ocupadas(q.get('fecha'), q.get('hora'));
      case 'PATCH reservas/#': sala(); return gestionarReserva(u, id, d);
      case 'GET lista-negra': sala(); return E.negra.map((e) => ({ ...e, marcado_por: completo(empleado(e.id_personal)) }));
      case 'POST lista-negra/#/sms': sala(); return { sms_estado: 'sin_configurar' };
      case 'DELETE lista-negra/#': sala(); E.negra = E.negra.filter((e) => e.id !== id); return null;
      default: return fallo(404, 'No disponible en la demo');
    }
  }

  const pedir = (metodo) => async (ruta, datos = {}) => {
    await listo();
    const r = atender(metodo, ruta, datos);
    if (metodo !== 'GET') guardar();
    return structuredClone(r);   // como una respuesta JSON: la pantalla no toca los datos de aquí
  };
  api.get = pedir('GET');
  api.post = pedir('POST');
  api.patch = pedir('PATCH');
  api.put = pedir('PUT');
  api.borrar = pedir('DELETE');

  document.querySelector('#demo-reiniciar')?.addEventListener('click', () => {
    try { sessionStorage.removeItem(CLAVE); } catch { /* sin almacenamiento */ }
    location.reload();
  });
})();
