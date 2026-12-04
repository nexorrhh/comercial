async function cargarUsuarios() {
  const usuarios = await api('GET', '/api/usuarios');
  document.getElementById('tbody-usuarios').innerHTML = usuarios.map((u) => `
    <tr>
      <td>${escapeHtml(u.email)}</td>
      <td>${escapeHtml(u.nombre_completo)}</td>
      <td>${escapeHtml(u.rol)}</td>
      <td>${u.activo ? 'Sí' : 'No'}</td>
      <td>${u.debe_crear_password ? '<span class="pill pill-nc">Pendiente</span>' : 'OK'}</td>
      <td>
        <button class="secundario" data-toggle="${u.id}" data-activo="${u.activo}">${u.activo ? 'Desactivar' : 'Activar'}</button>
        <button class="secundario" data-email="${u.id}" data-email-actual="${escapeHtml(u.email)}">Cambiar email</button>
        <button class="secundario" data-clave="${u.id}">Cambiar contraseña</button>
      </td>
    </tr>
  `).join('');

  document.querySelectorAll('[data-toggle]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      try {
        await api('PUT', `/api/usuarios/${btn.dataset.toggle}`, { activo: btn.dataset.activo === '1' ? 0 : 1 });
        toast(btn.dataset.activo === '1' ? 'Usuario desactivado' : 'Usuario activado');
        cargarUsuarios();
      } catch (e) {
        toast(e.message, 'error');
      }
    });
  });

  document.querySelectorAll('[data-email]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const nuevo = await dialogo({
        titulo: 'Cambiar email',
        mensaje: 'Email real para este usuario:',
        confirmar: 'Guardar',
        input: { tipo: 'email', valor: btn.dataset.emailActual },
      });
      if (!nuevo || nuevo === btn.dataset.emailActual) return;
      try {
        await api('PUT', `/api/usuarios/${btn.dataset.email}`, { email: nuevo.trim() });
        await dialogo({
          titulo: 'Email actualizado',
          mensaje: 'Como no le pusiste una contraseña nueva, va a tener que crear la suya la próxima vez que intente entrar.',
          confirmar: 'Entendido',
          cancelar: null,
        });
        cargarUsuarios();
      } catch (e) {
        toast(e.message, 'error');
      }
    });
  });

  document.querySelectorAll('[data-clave]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const nueva = await dialogo({
        titulo: 'Cambiar contraseña',
        mensaje: 'Nueva contraseña para este usuario:',
        confirmar: 'Guardar',
        input: { tipo: 'password' },
      });
      if (!nueva) return;
      try {
        await api('PUT', `/api/usuarios/${btn.dataset.clave}`, { password: nueva });
        toast('Contraseña actualizada');
        cargarUsuarios();
      } catch (e) {
        toast(e.message, 'error');
      }
    });
  });
}

async function crearUsuario() {
  const errorEl = document.getElementById('error-usuario');
  errorEl.textContent = '';
  try {
    await api('POST', '/api/usuarios', {
      email: document.getElementById('u-email').value.trim(),
      nombre_completo: document.getElementById('u-nombre').value.trim(),
      password: document.getElementById('u-password').value,
      rol: document.getElementById('u-rol').value,
    });
    document.getElementById('u-email').value = '';
    document.getElementById('u-nombre').value = '';
    document.getElementById('u-password').value = '';
    toast('Usuario creado');
    cargarUsuarios();
  } catch (e) {
    errorEl.textContent = e.message;
  }
}

async function cargarCatalogos() {
  const { categorias, cotizadores } = await api('GET', '/api/catalogos');
  document.getElementById('lista-categorias').innerHTML = categorias.map((c) => `<span class="pill pill-nc" style="margin:2px;">${escapeHtml(c.nombre)}</span>`).join(' ');
  document.getElementById('lista-cotizadores').innerHTML = cotizadores.map((c) => `<span class="pill pill-nc" style="margin:2px;">${escapeHtml(c.iniciales)}${c.nombre_completo ? ' · ' + escapeHtml(c.nombre_completo) : ''}</span>`).join(' ');
}

async function iniciar() {
  await cargarUsuarios();
  await cargarCatalogos();

  document.getElementById('btn-crear-usuario').addEventListener('click', crearUsuario);
  document.getElementById('btn-crear-categoria').addEventListener('click', async () => {
    const nombre = document.getElementById('nueva-categoria').value.trim();
    if (!nombre) return;
    await api('POST', '/api/catalogos/categorias', { nombre });
    document.getElementById('nueva-categoria').value = '';
    cargarCatalogos();
  });
  document.getElementById('btn-crear-cotizador').addEventListener('click', async () => {
    const iniciales = document.getElementById('nuevo-cotizador-iniciales').value.trim();
    if (!iniciales) return;
    await api('POST', '/api/catalogos/cotizadores', {
      iniciales,
      nombre_completo: document.getElementById('nuevo-cotizador-nombre').value.trim(),
    });
    document.getElementById('nuevo-cotizador-iniciales').value = '';
    document.getElementById('nuevo-cotizador-nombre').value = '';
    cargarCatalogos();
  });
}

iniciar();
