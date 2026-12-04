// Tabla con columnas configurables por cada persona: se pueden reordenar
// (arrastrando el encabezado, o desde el menú "Columnas" con arrastre o con
// las flechitas) y mostrar/ocultar. La preferencia se guarda en el navegador
// (localStorage), así que cada usuario ve la tabla como la dejó, sin tocar la
// base ni afectar a los demás. "Restablecer" vuelve al orden original.
//
// Uso:
//   const tabla = crearTabla({
//     clave: 'comercial',                       // identifica la preferencia guardada
//     thead: document.querySelector('#tabla thead tr'),
//     tbody: document.getElementById('tbody'),
//     contador: document.getElementById('contador'),   // opcional
//     botonColumnas: document.getElementById('btn-columnas'), // opcional
//     nombreFilas: ['cotización', 'cotizaciones'],
//     columnas: [{ key, titulo, render(f), clase?(f), oculta?: true }],
//     alClickFila(fila) {},
//   });
//   tabla.render(filas);

function crearTabla(opciones) {
  const {
    clave, thead, tbody, contador, botonColumnas, columnas, alClickFila,
    nombreFilas = ['fila', 'filas'], textoVacio = 'No hay resultados con estos filtros.',
  } = opciones;
  const CLAVE_LS = `cimomet.columnas.${clave}`;
  const porKey = Object.fromEntries(columnas.map((c) => [c.key, c]));
  const ordenDefault = columnas.map((c) => c.key);
  const ocultasDefault = columnas.filter((c) => c.oculta).map((c) => c.key);

  let estado = leerPreferencia();
  let filasActuales = [];
  let cargando = true;

  function leerPreferencia() {
    try {
      const guardado = JSON.parse(localStorage.getItem(CLAVE_LS));
      if (guardado && Array.isArray(guardado.orden)) {
        // Columnas que ya no existen se descartan; columnas nuevas (agregadas
        // después de que la persona guardó su orden) se suman al final.
        const orden = guardado.orden.filter((k) => porKey[k]);
        ordenDefault.forEach((k) => { if (!orden.includes(k)) orden.push(k); });
        const ocultas = (guardado.ocultas || []).filter((k) => porKey[k]);
        const conocidas = guardado.conocidas || guardado.orden;
        ocultasDefault.forEach((k) => { if (!conocidas.includes(k) && !ocultas.includes(k)) ocultas.push(k); });
        return { orden, ocultas };
      }
    } catch (e) { /* preferencia corrupta: se ignora */ }
    return { orden: [...ordenDefault], ocultas: [...ocultasDefault] };
  }

  function guardar() {
    localStorage.setItem(CLAVE_LS, JSON.stringify({ ...estado, conocidas: ordenDefault }));
  }

  function visibles() {
    return estado.orden.filter((k) => !estado.ocultas.includes(k)).map((k) => porKey[k]);
  }

  // ---------- encabezado ----------
  function pintarEncabezado() {
    thead.innerHTML = visibles().map((c) => `
      <th draggable="true" class="th-movible ${c.claseTh || (c.claseTd === 'celda-num' ? 'celda-num' : '')}" data-key="${c.key}" title="Arrastrá para mover la columna">
        <span class="agarre">⋮⋮</span>${escapeHtml(c.titulo)}
      </th>`).join('');
    thead.querySelectorAll('th').forEach(habilitarArrastreTh);
  }

  let keyArrastrada = null;
  function limpiarMarcas(raiz) {
    raiz.querySelectorAll('.destino-izq, .destino-der, .destino-arriba, .destino-abajo, .arrastrando')
      .forEach((el) => el.classList.remove('destino-izq', 'destino-der', 'destino-arriba', 'destino-abajo', 'arrastrando'));
  }

  function habilitarArrastreTh(th) {
    th.addEventListener('dragstart', (ev) => {
      keyArrastrada = th.dataset.key;
      th.classList.add('arrastrando');
      ev.dataTransfer.effectAllowed = 'move';
      ev.dataTransfer.setData('text/plain', keyArrastrada);
    });
    th.addEventListener('dragend', () => { keyArrastrada = null; limpiarMarcas(thead); });
    th.addEventListener('dragover', (ev) => {
      if (!keyArrastrada || keyArrastrada === th.dataset.key) return;
      ev.preventDefault();
      const r = th.getBoundingClientRect();
      const izq = ev.clientX < r.left + r.width / 2;
      thead.querySelectorAll('th').forEach((o) => o.classList.remove('destino-izq', 'destino-der'));
      th.classList.add(izq ? 'destino-izq' : 'destino-der');
    });
    th.addEventListener('drop', (ev) => {
      ev.preventDefault();
      if (!keyArrastrada || keyArrastrada === th.dataset.key) return;
      const r = th.getBoundingClientRect();
      mover(keyArrastrada, th.dataset.key, ev.clientX < r.left + r.width / 2 ? 'antes' : 'despues');
    });
  }

  function mover(key, keyDestino, donde) {
    const orden = estado.orden.filter((k) => k !== key);
    let i = orden.indexOf(keyDestino);
    if (donde === 'despues') i += 1;
    orden.splice(i, 0, key);
    estado.orden = orden;
    guardar();
    repintar();
  }

  // ---------- cuerpo ----------
  function pintarCuerpo(animar) {
    const cols = visibles();
    if (contador) {
      const n = filasActuales.length;
      contador.textContent = cargando ? 'Cargando…' : `${n.toLocaleString('es-AR')} ${n === 1 ? nombreFilas[0] : nombreFilas[1]}`;
    }
    if (cargando) { filasEsqueleto(tbody, cols.length); return; }
    if (!filasActuales.length) {
      tbody.innerHTML = `<tr><td class="tabla-vacia" colspan="${cols.length}">${escapeHtml(textoVacio)}</td></tr>`;
      return;
    }
    tbody.innerHTML = filasActuales.map((f, i) => `
      <tr data-i="${i}" class="${animar && i < 30 ? 'fila-anim' : ''}" style="${animar && i < 30 ? `animation-delay:${i * 14}ms` : ''}">
        ${cols.map((c) => `<td class="${(c.clase && c.clase(f)) || ''} ${c.claseTd || ''}">${c.render(f) ?? ''}</td>`).join('')}
      </tr>`).join('');
  }

  tbody.addEventListener('click', (ev) => {
    const tr = ev.target.closest('tr[data-i]');
    if (tr && alClickFila) alClickFila(filasActuales[Number(tr.dataset.i)]);
  });

  function repintar() {
    pintarEncabezado();
    pintarCuerpo(false);
    if (menu && !menu.hidden) pintarMenu();
  }

  // ---------- menú "Columnas" ----------
  let menu = null;
  if (botonColumnas) {
    const wrap = document.createElement('div');
    wrap.className = 'menu-columnas-wrap';
    botonColumnas.parentNode.insertBefore(wrap, botonColumnas);
    wrap.appendChild(botonColumnas);
    menu = document.createElement('div');
    menu.className = 'menu-columnas';
    menu.hidden = true;
    wrap.appendChild(menu);

    botonColumnas.addEventListener('click', (ev) => {
      ev.stopPropagation();
      menu.hidden = !menu.hidden;
      if (!menu.hidden) pintarMenu();
    });
    // composedPath() y no wrap.contains(): al tocar una flecha el menú se vuelve
    // a dibujar y el botón clickeado ya no está en la página cuando el clic
    // llega a document, lo que cerraría el menú sin querer.
    document.addEventListener('click', (ev) => { if (!menu.hidden && !ev.composedPath().includes(wrap)) menu.hidden = true; });
    document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && !menu.hidden) menu.hidden = true; });
  }

  function pintarMenu() {
    menu.innerHTML = `
      <div class="ayuda">Marcá qué columnas ver y arrastralas (o usá las flechas) para cambiar el orden. También podés arrastrar los títulos de la tabla. Queda guardado en este navegador.</div>
      <ul>
        ${estado.orden.map((k, i) => `
          <li draggable="true" data-key="${k}">
            <span class="agarre">⋮⋮</span>
            <label><input type="checkbox" ${estado.ocultas.includes(k) ? '' : 'checked'}> ${escapeHtml(porKey[k].titulo)}</label>
            <span class="flechas">
              <button type="button" data-mover="-1" ${i === 0 ? 'disabled' : ''} title="Subir">▲</button>
              <button type="button" data-mover="1" ${i === estado.orden.length - 1 ? 'disabled' : ''} title="Bajar">▼</button>
            </span>
          </li>`).join('')}
      </ul>
      <div class="pie"><button type="button" class="secundario" data-reset>Restablecer</button></div>`;

    menu.querySelectorAll('li').forEach((li) => {
      const key = li.dataset.key;
      li.querySelector('input').addEventListener('change', (ev) => {
        if (!ev.target.checked && visibles().length <= 1) { ev.target.checked = true; return; }
        estado.ocultas = ev.target.checked ? estado.ocultas.filter((k) => k !== key) : [...estado.ocultas, key];
        guardar();
        repintar();
      });
      li.querySelectorAll('[data-mover]').forEach((b) => b.addEventListener('click', () => {
        const i = estado.orden.indexOf(key);
        const j = i + Number(b.dataset.mover);
        if (j < 0 || j >= estado.orden.length) return;
        const orden = [...estado.orden];
        [orden[i], orden[j]] = [orden[j], orden[i]];
        estado.orden = orden;
        guardar();
        repintar();
      }));
      li.addEventListener('dragstart', (ev) => {
        keyArrastrada = key; li.classList.add('arrastrando');
        ev.dataTransfer.effectAllowed = 'move';
        ev.dataTransfer.setData('text/plain', key);
      });
      li.addEventListener('dragend', () => { keyArrastrada = null; limpiarMarcas(menu); });
      li.addEventListener('dragover', (ev) => {
        if (!keyArrastrada || keyArrastrada === key) return;
        ev.preventDefault();
        const r = li.getBoundingClientRect();
        menu.querySelectorAll('li').forEach((o) => o.classList.remove('destino-arriba', 'destino-abajo'));
        li.classList.add(ev.clientY < r.top + r.height / 2 ? 'destino-arriba' : 'destino-abajo');
      });
      li.addEventListener('drop', (ev) => {
        ev.preventDefault();
        if (!keyArrastrada || keyArrastrada === key) return;
        const r = li.getBoundingClientRect();
        mover(keyArrastrada, key, ev.clientY < r.top + r.height / 2 ? 'antes' : 'despues');
      });
    });
    menu.querySelector('[data-reset]').addEventListener('click', () => {
      estado = { orden: [...ordenDefault], ocultas: [...ocultasDefault] };
      localStorage.removeItem(CLAVE_LS);
      repintar();
    });
  }

  pintarEncabezado();
  pintarCuerpo(false);

  return {
    cargando() { cargando = true; pintarCuerpo(false); },
    render(filas) { cargando = false; filasActuales = filas; pintarCuerpo(true); },
  };
}
