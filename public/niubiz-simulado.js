// Formulario de pago SIMULADO (NIUBIZ_ENTORNO=simulado). Solo para desarrollo.
// Imita la interfaz de checkout.js de Niubiz: VisanetCheckout.configure(...) y .open().
// No pide ni envía datos de tarjeta: elige el resultado y hace el mismo POST que Niubiz
// al «action» (transactionToken, customerEmail, channel).
(function () {
  var config = {};

  function token(prefijo) {
    var hex = '';
    var bytes = crypto.getRandomValues(new Uint8Array(12));
    for (var i = 0; i < bytes.length; i++) hex += bytes[i].toString(16).padStart(2, '0');
    return prefijo + '-' + hex;
  }

  function enviar(prefijo) {
    var form = document.createElement('form');
    form.method = 'POST';
    form.action = config.action;
    var campos = {
      transactionToken: token(prefijo),
      customerEmail: config.cardholderemail || 'paciente@simulado.test',
      channel: 'web',
    };
    Object.keys(campos).forEach(function (nombre) {
      var input = document.createElement('input');
      input.type = 'hidden';
      input.name = nombre;
      input.value = campos[nombre];
      form.appendChild(input);
    });
    document.body.appendChild(form);
    form.submit();
  }

  function boton(texto, fondo, color, alHacerClic) {
    var b = document.createElement('button');
    b.type = 'button';
    b.textContent = texto;
    b.style.cssText =
      'width:100%;min-height:44px;margin-top:8px;border-radius:10px;border:1px solid #cbd5e1;font:600 15px system-ui;cursor:pointer;background:' +
      fondo + ';color:' + color;
    b.addEventListener('click', alHacerClic);
    return b;
  }

  function abrir() {
    var fondo = document.createElement('div');
    fondo.setAttribute('role', 'dialog');
    fondo.setAttribute('aria-modal', 'true');
    fondo.setAttribute('aria-label', 'Pago simulado');
    fondo.style.cssText =
      'position:fixed;inset:0;z-index:9999;background:rgba(15,23,42,.6);display:grid;place-items:center;padding:16px';
    var caja = document.createElement('div');
    caja.style.cssText =
      'background:#fff;color:#0f172a;max-width:380px;width:100%;border-radius:16px;padding:20px;font:15px/1.5 system-ui;box-shadow:0 10px 40px rgba(0,0,0,.3)';
    caja.innerHTML =
      '<div style="background:#fef3c7;color:#854d0e;border-radius:8px;padding:6px 10px;font-weight:600;font-size:13px">' +
      'PASARELA SIMULADA · no se cobra nada</div>' +
      '<h2 style="margin:14px 0 4px;font-size:20px">' + (config.merchantname || 'Comercio') + '</h2>' +
      '<p style="margin:0;color:#475569">Pedido N.º ' + config.purchasenumber + '</p>' +
      '<p style="margin:10px 0;font-size:28px;font-weight:800">S/ ' + config.amount + '</p>' +
      '<p style="margin:0 0 6px;color:#475569;font-size:13px">Tarjeta de prueba: VISA 4551 70•• •••• 8059</p>' +
      '<p style="margin:0 0 6px;color:#475569;font-size:13px">Elige el resultado que devolverá la pasarela:</p>';
    var cerrar = function () {
      fondo.remove();
      clearTimeout(limite);
    };
    caja.appendChild(boton('Pagar · aprobado', '#0f766e', '#fff', function () { enviar('SIMOK'); }));
    caja.appendChild(boton('Simular tarjeta denegada', '#fff', '#9f1239', function () { enviar('SIMNO'); }));
    caja.appendChild(boton('Simular pasarela sin respuesta', '#fff', '#854d0e', function () { enviar('SIMTO'); }));
    caja.appendChild(boton('Cerrar sin pagar', '#f1f5f9', '#0f172a', cerrar));
    fondo.appendChild(caja);
    document.body.appendChild(fondo);
    caja.querySelector('button').focus();
    // Como Niubiz: al expirar la sesión del formulario, va a timeouturl.
    var minutos = Number(config.expirationminutes) || 5;
    var limite = setTimeout(function () {
      if (config.timeouturl) window.location.href = config.timeouturl;
    }, minutos * 60000);
  }

  window.VisanetCheckout = {
    configure: function (c) {
      config = c || {};
    },
    open: abrir,
  };
})();
