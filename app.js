
Copiar

/**
 * app.js — Sistema de Pesaje AgroMetrics
 * Lógica principal: registro, validación, cálculos y renderizado en dashboard
 */
 
$(document).ready(function () {
 
  // ─── Estado global ───────────────────────────────────────────────────────────
  const state = {
    registros: JSON.parse(localStorage.getItem('pesaje_registros') || '[]'),
    loteActivo: 'todos',
  };
 
  // ─── Helpers ─────────────────────────────────────────────────────────────────
  function generarId() {
    return 'PES-' + Date.now().toString(36).toUpperCase();
  }
 
  function gdp(pesoFinal, pesoInicial, dias) {
    if (!dias || dias <= 0) return 0;
    return ((pesoFinal - pesoInicial) / dias).toFixed(3);
  }
 
  function estadoAnimal(gdpVal) {
    if (gdpVal >= 1.2) return { label: 'Óptimo',   clase: 'badge-optimo'  };
    if (gdpVal >= 0.8) return { label: 'Normal',    clase: 'badge-normal'  };
    if (gdpVal >= 0.5) return { label: 'Bajo',      clase: 'badge-bajo'    };
    return               { label: 'Crítico',  clase: 'badge-critico' };
  }
 
  function mostrarNotificacion(mensaje, tipo = 'success') {
    const iconos = { success: '✔', error: '✖', warning: '⚠' };
    const notif = $(`
      <div class="notif notif-${tipo}">
        <span class="notif-icon">${iconos[tipo]}</span>
        <span>${mensaje}</span>
      </div>
    `);
    $('body').append(notif);
    setTimeout(() => notif.addClass('notif-show'), 10);
    setTimeout(() => { notif.removeClass('notif-show'); setTimeout(() => notif.remove(), 400); }, 3500);
  }
 
  // ─── Validaciones ─────────────────────────────────────────────────────────────
  function validarCampo(id, condicion, msgError) {
    const $input = $('#' + id);
    const $error = $('#err_' + id);
    if (!condicion($input.val())) {
      $input.addClass('input-error');
      $error.text(msgError).show();
      return false;
    }
    $input.removeClass('input-error');
    $error.hide();
    return true;
  }
 
  function validarFormulario() {
    let valido = true;
 
    valido &= validarCampo('txt_lote',
      v => v.trim().length >= 2,
      'El lote debe tener al menos 2 caracteres.');
 
    valido &= validarCampo('txt_animal',
      v => v.trim().length >= 1,
      'Ingresá el identificador del animal.');
 
    valido &= validarCampo('txt_peso_inicial',
      v => !isNaN(v) && parseFloat(v) > 0,
      'El peso inicial debe ser un número mayor a 0.');
 
    valido &= validarCampo('txt_peso_final',
      v => !isNaN(v) && parseFloat(v) > 0,
      'El peso final debe ser un número mayor a 0.');
 
    valido &= validarCampo('txt_dias',
      v => Number.isInteger(Number(v)) && parseInt(v) > 0,
      'Los días deben ser un número entero mayor a 0.');
 
    // Validación cruzada
    const pi = parseFloat($('#txt_peso_inicial').val());
    const pf = parseFloat($('#txt_peso_final').val());
    if (pf <= pi) {
      $('#err_txt_peso_final').text('El peso final debe ser mayor al inicial.').show();
      $('#txt_peso_final').addClass('input-error');
      valido = false;
    }
 
    return !!valido;
  }
 
  // ─── Guardar registro ─────────────────────────────────────────────────────────
  function guardarRegistro() {
    if (!validarFormulario()) {
      mostrarNotificacion('Corregí los errores antes de continuar.', 'error');
      return;
    }
 
    const pesoInicial = parseFloat($('#txt_peso_inicial').val());
    const pesoFinal   = parseFloat($('#txt_peso_final').val());
    const dias        = parseInt($('#txt_dias').val());
    const gdpVal      = parseFloat(gdp(pesoFinal, pesoInicial, dias));
    const estado      = estadoAnimal(gdpVal);
 
    const registro = {
      id:           generarId(),
      lote:         $('#txt_lote').val().trim().toUpperCase(),
      animal:       $('#txt_animal').val().trim().toUpperCase(),
      fecha:        $('#txt_fecha').val() || new Date().toISOString().split('T')[0],
      pesoInicial,
      pesoFinal,
      ganancia:     +(pesoFinal - pesoInicial).toFixed(2),
      dias,
      gdp:          gdpVal,
      estado:       estado.label,
      estadoClase:  estado.clase,
      observacion:  $('#txt_observacion').val().trim(),
    };
 
    state.registros.push(registro);
    localStorage.setItem('pesaje_registros', JSON.stringify(state.registros));
 
    limpiarFormulario();
    actualizarDashboard();
    mostrarNotificacion(`Animal ${registro.animal} registrado correctamente.`, 'success');
    cerrarModal();
  }
 
  // ─── Limpiar formulario ───────────────────────────────────────────────────────
  function limpiarFormulario() {
    ['txt_lote','txt_animal','txt_peso_inicial','txt_peso_final','txt_dias','txt_observacion'].forEach(id => {
      $('#' + id).val('').removeClass('input-error');
      $('#err_' + id).hide();
    });
    $('#txt_fecha').val(new Date().toISOString().split('T')[0]);
  }
 
  // ─── Filtrar por lote ─────────────────────────────────────────────────────────
  function registrosFiltrados() {
    if (state.loteActivo === 'todos') return state.registros;
    return state.registros.filter(r => r.lote === state.loteActivo);
  }
 
  // ─── KPIs ─────────────────────────────────────────────────────────────────────
  function actualizarKPIs(datos) {
    const total   = datos.length;
    const gdps    = datos.map(r => r.gdp);
    const promedio = total ? (gdps.reduce((a, b) => a + b, 0) / total).toFixed(3) : '—';
    const maximo  = total ? Math.max(...gdps).toFixed(3) : '—';
    const minimo  = total ? Math.min(...gdps).toFixed(3) : '—';
    const alertas = datos.filter(r => r.gdp < 0.8).length;
    const umbral  = total ? (datos.filter(r => r.gdp < gdps.sort((a,b)=>a-b)[Math.floor(total*0.15)]).length) : 0;
 
    $('#kpi_total').text(total);
    $('#kpi_promedio').text(promedio);
    $('#kpi_maximo').text(maximo);
    $('#kpi_minimo').text(minimo);
    $('#kpi_alertas').text(alertas);
 
    // Banner alerta 15%
    if (umbral > 0 && total > 0) {
      $('#banner_alerta').show().find('#banner_count').text(umbral);
    } else {
      $('#banner_alerta').hide();
    }
  }
 
  // ─── Tabla ────────────────────────────────────────────────────────────────────
  function renderTabla(datos) {
    const $tbody = $('#tabla_registros tbody');
    $tbody.empty();
 
    if (!datos.length) {
      $tbody.append('<tr><td colspan="9" class="text-center text-muted py-4">Sin registros. Agregá el primer pesaje.</td></tr>');
      return;
    }
 
    const maxGdp = Math.max(...datos.map(r => r.gdp));
 
    datos.slice().sort((a, b) => b.gdp - a.gdp).forEach((r, i) => {
      const pct = maxGdp > 0 ? (r.gdp / maxGdp * 100).toFixed(1) : 0;
      $tbody.append(`
        <tr>
          <td class="rank">#${i + 1}</td>
          <td>${r.fecha}</td>
          <td class="mono">${r.lote}</td>
          <td class="mono">${r.animal}</td>
          <td class="mono">${r.pesoInicial} kg</td>
          <td class="mono">${r.pesoFinal} kg</td>
          <td class="mono">${r.dias}d</td>
          <td>
            <div class="gdp-bar-wrap">
              <div class="gdp-bar" style="width:${pct}%"></div>
              <span class="gdp-val">${r.gdp}</span>
            </div>
          </td>
          <td><span class="badge ${r.estadoClase}">${r.estado}</span></td>
        </tr>
      `);
    });
  }
 
  // ─── Selector de lotes ────────────────────────────────────────────────────────
  function actualizarSelectorLotes() {
    const lotes = [...new Set(state.registros.map(r => r.lote))].sort();
    const $sel  = $('#filtro_lote');
    const actual = $sel.val();
    $sel.empty().append('<option value="todos">Todos los lotes</option>');
    lotes.forEach(l => $sel.append(`<option value="${l}" ${l === actual ? 'selected' : ''}>${l}</option>`));
  }
 
  // ─── Dashboard completo ───────────────────────────────────────────────────────
  function actualizarDashboard() {
    actualizarSelectorLotes();
    const datos = registrosFiltrados();
    actualizarKPIs(datos);
    renderTabla(datos);
  }
 
  // ─── Modal ────────────────────────────────────────────────────────────────────
  function abrirModal() {
    limpiarFormulario();
    $('#modal_pesaje').fadeIn(200);
  }
 
  function cerrarModal() {
    $('#modal_pesaje').fadeOut(200);
  }
 
  // ─── Exportar CSV ─────────────────────────────────────────────────────────────
  function exportarCSV() {
    const datos = registrosFiltrados();
    if (!datos.length) { mostrarNotificacion('No hay datos para exportar.', 'warning'); return; }
 
    const headers = ['ID','Fecha','Lote','Animal','Peso Inicial','Peso Final','Ganancia (kg)','Días','GDP','Estado','Observación'];
    const filas = datos.map(r =>
      [r.id, r.fecha, r.lote, r.animal, r.pesoInicial, r.pesoFinal, r.ganancia, r.dias, r.gdp, r.estado, r.observacion].join(',')
    );
    const csv = [headers.join(','), ...filas].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');
    a.href = url; a.download = `pesaje_${new Date().toISOString().split('T')[0]}.csv`;
    a.click(); URL.revokeObjectURL(url);
    mostrarNotificacion('CSV exportado correctamente.', 'success');
  }
 
  // ─── Eventos ──────────────────────────────────────────────────────────────────
  $('#btn_nuevo_registro, #btn_nuevo_registro_2').on('click', abrirModal);
  $('#btn_cerrar_modal, #modal_overlay').on('click', cerrarModal);
  $('#btn_guardar').on('click', guardarRegistro);
  $('#btn_exportar').on('click', exportarCSV);
 
  $('#filtro_lote').on('change', function () {
    state.loteActivo = $(this).val();
    actualizarDashboard();
  });
 
  // Limpiar error al escribir
  $('input[id^="txt_"]').on('input', function () {
    $(this).removeClass('input-error');
    $('#err_' + this.id).hide();
  });
 
  // ─── Init ─────────────────────────────────────────────────────────────────────
  $('#txt_fecha').val(new Date().toISOString().split('T')[0]);
  actualizarDashboard();
 
});