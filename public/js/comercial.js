// Lógica de la solapa Comercial (Actualización 6, filtros propios agregados en
// la Actualización 7): tabla filtrada por criterios fijos (estado Cotizado,
// F. Presentación desde 2026, sin resolver — ver server/routes/cotizaciones.js)
// más filtros de texto propios (Cliente/Oferta/Comprador), que abre el mismo
// cuadro de diálogo de ficha.js para completar Adjudicado/Observaciones.
//
// Las columnas se pueden reordenar y mostrar/ocultar (tabla.js); la
// preferencia queda guardada en el navegador de cada persona.

function pillTipo(tipo) {
  if (!tipo) return '';
  return `<span class="pill pill-${String(tipo).toLowerCase()}">${escapeHtml(tipo)}</span>`;
}

const COLUMNAS_COMERCIAL = [
  { key: 'fecha_limite', titulo: 'F. presentación', render: (f) => fmtFecha(f.fecha_limite), claseTd: 'celda-fecha' },
  { key: 'cliente', titulo: 'Cliente', render: (f) => escapeHtml(f.cliente) },
  { key: 'comprador', titulo: 'Comprador', render: (f) => escapeHtml(f.comprador) },
  { key: 'nombre', titulo: 'Obra', render: (f) => escapeHtml(f.nombre) },
  { key: 'tipo_cotizacion', titulo: 'Tipo', render: (f) => pillTipo(f.tipo_cotizacion) },
  { key: 'categoria', titulo: 'Categoría', render: (f) => escapeHtml(f.categoria_nombre) },
  { key: 'numero_oferta', titulo: 'Oferta', render: (f) => escapeHtml(f.numero_oferta) },
  { key: 'revision', titulo: 'Rev', render: (f) => f.revision ?? 0 },
  { key: 'cotizador', titulo: 'Cotizó', render: (f) => escapeHtml(f.cotizador_iniciales) },
  { key: 'toneladas', titulo: 'Toneladas', render: (f) => f.toneladas ?? '', claseTd: 'celda-num' },
  { key: 'moneda', titulo: 'Moneda', render: (f) => escapeHtml(f.moneda) },
  { key: 'monto_cotizado', titulo: 'Monto cotizado', render: (f) => fmtMontoAr(f.monto_cotizado), claseTd: 'celda-num' },
  // Columnas opcionales: ocultas de entrada, se prenden desde "Columnas".
  { key: 'contacto_comprador', titulo: 'Contacto comprador', render: (f) => escapeHtml(f.contacto_comprador), oculta: true },
  { key: 'hora_cierre', titulo: 'Hora de cierre', render: (f) => escapeHtml(f.hora_cierre), oculta: true },
  { key: 'modo_entrega', titulo: 'Cotiza por', render: (f) => escapeHtml(f.modo_entrega_nombre), oculta: true },
  { key: 'responsable', titulo: 'Responsable seguimiento', render: (f) => escapeHtml(f.responsable_comercial_nombre), oculta: true },
  { key: 'observaciones', titulo: 'Observaciones', render: (f) => escapeHtml(f.observaciones), oculta: true },
];

let tablaComercial;

async function iniciar() {
  tablaComercial = crearTabla({
    clave: 'comercial',
    thead: document.getElementById('thead-comercial'),
    tbody: document.getElementById('tbody-comercial'),
    contador: document.getElementById('contador-comercial'),
    botonColumnas: document.getElementById('btn-columnas'),
    nombreFilas: ['cotización', 'cotizaciones'],
    columnas: COLUMNAS_COMERCIAL,
    alClickFila: (fila) => abrirModal(fila),
  });

  await inicializarFicha({ alGuardar: cargarComercial });
  await cargarComercial();
  document.getElementById('btn-filtrar').addEventListener('click', cargarComercial);
  enterDispara(['f-cliente', 'f-oferta', 'f-comprador'], cargarComercial);
}

async function cargarComercial() {
  const params = new URLSearchParams();
  const cliente = document.getElementById('f-cliente').value.trim();
  const oferta = document.getElementById('f-oferta').value.trim();
  const comprador = document.getElementById('f-comprador').value.trim();
  if (cliente) params.set('cliente', cliente);
  if (oferta) params.set('oferta', oferta);
  if (comprador) params.set('comprador', comprador);

  try {
    const filas = await api('GET', `/api/cotizaciones/comercial?${params.toString()}`);
    tablaComercial.render(filas);
  } catch (e) {
    tablaComercial.render([]);
    toast(e.message, 'error');
  }
}

iniciar();
