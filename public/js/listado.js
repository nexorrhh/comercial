// Lógica específica de la solapa Listado: filtros y tabla. El cuadro de
// diálogo (alta/edición/historial/revisiones) vive en ficha.js, compartido con
// la solapa Comercial (Actualización 6).

const PILL_ESTADO = { C: 'pill-c', NC: 'pill-nc', P: 'pill-p' };
const NOMBRE_ESTADO = { C: 'Cotizado', NC: 'No cotizado', P: 'Pendiente' };
const NOMBRE_ADJUDICADO = { 0: 'No', 1: 'Sí', 2: 'A otro proveedor', 3: 'No adjudicada a cliente', 4: 'Obra en Stand By' };

// Mismo orden de columnas de siempre; las del final ("oculta: true") son
// opcionales y se prenden desde el menú "Columnas" (ver tabla.js).
const COLUMNAS_LISTADO = [
  { key: 'revision', titulo: 'Rev', render: (f) => f.revision ?? 0 },
  { key: 'fecha_limite', titulo: 'F. presentación', render: (f) => fmtFecha(f.fecha_limite), clase: (f) => claseFecha(f) },
  { key: 'hora_cierre', titulo: 'Hora de cierre', render: (f) => escapeHtml(f.hora_cierre) },
  { key: 'modo_entrega', titulo: 'Cotiza por', render: (f) => escapeHtml(f.modo_entrega_nombre) },
  { key: 'cliente', titulo: 'Cliente', render: (f) => escapeHtml(f.cliente) },
  { key: 'comprador', titulo: 'Comprador', render: (f) => escapeHtml(f.comprador) },
  { key: 'nombre', titulo: 'Obra', render: (f) => escapeHtml(f.nombre) },
  { key: 'categoria', titulo: 'Categoría', render: (f) => escapeHtml(f.categoria_nombre) },
  { key: 'cotizador', titulo: 'Cotiza', render: (f) => escapeHtml(f.cotizador_iniciales) },
  {
    key: 'estado',
    titulo: 'Estado',
    render: (f) => (f.estado_codigo
      ? `<span class="pill ${PILL_ESTADO[f.estado_codigo] || ''}" title="${NOMBRE_ESTADO[f.estado_codigo] || ''}">${escapeHtml(f.estado_codigo)}</span>`
      : ''),
  },
  { key: 'numero_oferta', titulo: 'Oferta', render: (f) => escapeHtml(f.numero_oferta) },
  { key: 'ot', titulo: 'OT', render: (f) => escapeHtml(f.ot) },
  { key: 'toneladas', titulo: 'Ton', render: (f) => f.toneladas ?? '', claseTd: 'celda-num' },
  { key: 'motivo_revision', titulo: 'Motivo revisión', render: (f) => escapeHtml(f.motivo_revision) },
  { key: 'tipo_cotizacion', titulo: 'Tipo', render: (f) => (f.tipo_cotizacion ? `<span class="pill pill-${String(f.tipo_cotizacion).toLowerCase()}">${escapeHtml(f.tipo_cotizacion)}</span>` : ''), oculta: true },
  { key: 'contacto_comprador', titulo: 'Contacto comprador', render: (f) => escapeHtml(f.contacto_comprador), oculta: true },
  { key: 'adjudicado', titulo: 'Adjudicado', render: (f) => escapeHtml(NOMBRE_ADJUDICADO[f.adjudicado ?? 0]), oculta: true },
  { key: 'responsable', titulo: 'Responsable seguimiento', render: (f) => escapeHtml(f.responsable_comercial_nombre), oculta: true },
  { key: 'moneda', titulo: 'Moneda', render: (f) => escapeHtml(f.moneda), oculta: true },
  { key: 'monto_cotizado', titulo: 'Monto cotizado', render: (f) => fmtMontoAr(f.monto_cotizado), claseTd: 'celda-num', oculta: true },
];

let tablaListado;

async function iniciar() {
  tablaListado = crearTabla({
    clave: 'listado',
    thead: document.getElementById('thead-cotizaciones'),
    tbody: document.getElementById('tbody-cotizaciones'),
    contador: document.getElementById('contador-cotizaciones'),
    botonColumnas: document.getElementById('btn-columnas'),
    nombreFilas: ['cotización', 'cotizaciones'],
    columnas: COLUMNAS_LISTADO,
    alClickFila: (fila) => abrirModal(fila),
  });

  const ficha = await inicializarFicha({ alGuardar: cargarListado });

  poblarSelectsListado();
  document.getElementById('btn-nueva').style.display = ficha.whoami.puede_crear ? 'inline-block' : 'none';

  // Actualización 4: al abrir el listado, filtrar por defecto por "Pendiente"
  // (el usuario puede sacar el filtro eligiendo "Todos" si quiere ver el resto).
  const estadoPendiente = ficha.catalogos.estados.find((e) => e.codigo === 'P');
  if (estadoPendiente) document.getElementById('f-estado').value = String(estadoPendiente.id);

  await cargarListado();

  document.getElementById('btn-filtrar').addEventListener('click', cargarListado);
  enterDispara(['f-q', 'f-oferta', 'f-desde', 'f-hasta'], cargarListado);
  document.getElementById('btn-nueva').addEventListener('click', () => abrirModal(null));
  document.getElementById('btn-exportar').addEventListener('click', () => {
    window.location.href = `/api/cotizaciones/export?${armarParamsFiltro().toString()}`;
  });

  // Los combos de Estado y Adjudicado filtran solos apenas se elige una opción
  // (Actualización 2) — el botón "Filtrar" sigue haciendo falta sólo para el
  // buscador de texto, el filtro por Oferta (Actualización 6) y el rango de fechas.
  ['f-estado', 'f-adjudicado'].forEach((id) => {
    document.getElementById(id).addEventListener('change', cargarListado);
  });
}

function poblarSelectsListado() {
  const { estados } = ESTADO_FICHA.catalogos;
  const opciones = (arr, texto) => arr.map((x) => `<option value="${x.id}">${escapeHtml(x[texto])}</option>`).join('');
  document.getElementById('f-estado').insertAdjacentHTML('beforeend', opciones(estados, 'nombre'));
}

// Resaltado de F. Presentación: roja si ya venció, naranja si vence en los
// próximos 5 días. Sólo tiene sentido como alarma en cotizaciones que siguen
// "Pendientes" (P) — a las ya Cotizadas/No cotizadas no se les resalta la fecha.
function claseFecha(fila) {
  if (fila.estado_codigo !== 'P' || !fila.fecha_limite) return '';
  const hoy = new Date(); hoy.setHours(0, 0, 0, 0);
  const limite = new Date(`${String(fila.fecha_limite).slice(0, 10)}T00:00:00`);
  const diffDias = Math.round((limite - hoy) / 86400000);
  if (diffDias < 0) return 'fecha-vencida';
  if (diffDias <= 5) return 'fecha-proxima';
  return '';
}

// Junta los filtros activos en la barra en un URLSearchParams, compartido
// entre cargarListado() y el botón de exportar a Excel para que el archivo
// descargado respete exactamente lo que se está viendo en pantalla.
function armarParamsFiltro() {
  const params = new URLSearchParams();
  const q = document.getElementById('f-q').value.trim();
  const oferta = document.getElementById('f-oferta').value.trim();
  const estado_id = document.getElementById('f-estado').value;
  const adjudicado = document.getElementById('f-adjudicado').value;
  const desde = document.getElementById('f-desde').value;
  const hasta = document.getElementById('f-hasta').value;
  if (q) params.set('q', q);
  if (oferta) params.set('oferta', oferta);
  if (estado_id) params.set('estado_id', estado_id);
  if (adjudicado) params.set('adjudicado', adjudicado);
  if (desde) params.set('desde', desde);
  if (hasta) params.set('hasta', hasta);
  return params;
}

async function cargarListado() {
  try {
    const filas = await api('GET', `/api/cotizaciones?${armarParamsFiltro().toString()}`);
    tablaListado.render(filas);
  } catch (e) {
    tablaListado.render([]);
    toast(e.message, 'error');
  }
}

iniciar();
