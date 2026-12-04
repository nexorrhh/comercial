// Piezas de interfaz compartidas por todas las pantallas:
//  - toast(): aviso que entra desde la derecha y se va solo (mismo estilo que Nexo RRHH).
//  - dialogo(): ventanita propia de confirmación / pregunta, en reemplazo de los
//    confirm() / prompt() / alert() nativos del navegador. Devuelve una Promise.
//  - filasEsqueleto(): filas grises animadas mientras carga una tabla.

function contenedorToasts() {
  let cont = document.querySelector('.toasts');
  if (!cont) {
    cont = document.createElement('div');
    cont.className = 'toasts';
    cont.setAttribute('aria-live', 'polite');
    document.body.appendChild(cont);
  }
  return cont;
}

function toast(mensaje, tipo = 'exito', duracion = 3200) {
  const iconos = { exito: '✓', error: '!', info: 'i' };
  const el = document.createElement('div');
  el.className = `toast ${tipo}`;
  el.innerHTML = `<span class="icono">${iconos[tipo] || 'i'}</span><span></span>`;
  el.lastElementChild.textContent = mensaje;
  contenedorToasts().appendChild(el);
  const cerrar = () => {
    el.classList.add('saliendo');
    el.addEventListener('animationend', () => el.remove(), { once: true });
  };
  el.addEventListener('click', cerrar);
  setTimeout(cerrar, duracion);
}

// dialogo({ titulo, mensaje, confirmar, cancelar, peligro, input: { valor, placeholder } })
//  - con input: resuelve con el texto escrito, o null si se cancela.
//  - sin input: resuelve true / false.
//  - cancelar: null => sólo un botón (tipo alert()).
function dialogo({ titulo, mensaje = '', confirmar = 'Aceptar', cancelar = 'Cancelar', peligro = false, input = null } = {}) {
  return new Promise((resolve) => {
    const fondo = document.createElement('div');
    fondo.className = 'modal-fondo dialogo-fondo abierto';
    fondo.innerHTML = `
      <div class="modal dialogo" role="alertdialog" aria-modal="true">
        <div class="modal-cabecera">
          <h2></h2>
          <button type="button" class="btn-icono" data-accion="cancelar" aria-label="Cerrar">✕</button>
        </div>
        <div class="modal-cuerpo"><div class="texto"></div></div>
        <div class="modal-pie">
          <div>
            ${cancelar !== null ? '<button type="button" class="secundario" data-accion="cancelar"></button>' : ''}
            <button type="button" class="${peligro ? 'peligro' : ''}" data-accion="ok"></button>
          </div>
        </div>
      </div>`;
    fondo.querySelector('h2').textContent = titulo || '';
    fondo.querySelector('.texto').textContent = mensaje;
    fondo.querySelector('[data-accion="ok"]').textContent = confirmar;
    const btnCancelar = fondo.querySelector('.modal-pie [data-accion="cancelar"]');
    if (btnCancelar) btnCancelar.textContent = cancelar;

    let campo = null;
    if (input) {
      campo = document.createElement('input');
      campo.type = input.tipo || 'text';
      campo.value = input.valor || '';
      campo.placeholder = input.placeholder || '';
      fondo.querySelector('.modal-cuerpo').appendChild(campo);
    }

    const foco = document.activeElement;
    const terminar = (ok) => {
      document.removeEventListener('keydown', teclas, true);
      fondo.classList.remove('abierto');
      fondo.classList.add('cerrando');
      setTimeout(() => fondo.remove(), 180);
      if (foco && foco.focus) foco.focus();
      if (input) resolve(ok ? campo.value : null);
      else resolve(!!ok);
    };
    const teclas = (ev) => {
      if (ev.key === 'Escape') { ev.stopPropagation(); ev.preventDefault(); terminar(cancelar === null); }
      if (ev.key === 'Enter' && (campo ? document.activeElement === campo : true)) {
        ev.stopPropagation(); ev.preventDefault(); terminar(true);
      }
    };
    document.addEventListener('keydown', teclas, true);
    fondo.addEventListener('click', (ev) => {
      const accion = ev.target.closest('[data-accion]')?.dataset.accion;
      if (accion === 'ok') terminar(true);
      else if (accion === 'cancelar') terminar(false);
      else if (ev.target === fondo) terminar(cancelar === null);
    });

    document.body.appendChild(fondo);
    (campo || fondo.querySelector('[data-accion="ok"]')).focus();
    if (campo) campo.select();
  });
}

function filasEsqueleto(tbody, columnas, filas = 6) {
  const anchos = [55, 80, 70, 90, 60, 75];
  tbody.innerHTML = Array.from({ length: filas }, (_, i) => `
    <tr class="esqueleto">${Array.from({ length: columnas }, (_, j) => `<td><span style="width:${anchos[(i + j) % anchos.length]}%"></span></td>`).join('')}</tr>
  `).join('');
}

// Al apretar Enter en cualquiera de los inputs dados, ejecuta la acción
// (típicamente el botón "Filtrar").
function enterDispara(ids, accion) {
  ids.forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); accion(); } });
  });
}
