import { describe, expect, it, vi } from 'vitest';
import {
  autorizar,
  configNiubiz,
  interpretarAutorizacion,
  tokenSeguridad,
  tokenSesion,
} from './niubiz';

const cfg = configNiubiz({
  NIUBIZ_MERCHANT_ID: '456879852',
  NIUBIZ_USUARIO: 'usuario@prueba.test',
  NIUBIZ_CLAVE: 'clave-de-prueba',
})!;

describe('configuración', () => {
  it('usa sandbox por defecto y exige comercio de 9 dígitos y credenciales', () => {
    expect(cfg.host).toBe('https://apisandbox.vnforappstest.com');
    expect(cfg.checkoutJs).toContain('static-content-qas.vnforapps.com');
    expect(
      configNiubiz({ NIUBIZ_MERCHANT_ID: '123', NIUBIZ_USUARIO: 'u', NIUBIZ_CLAVE: 'c' }),
    ).toBeNull();
    expect(configNiubiz({ NIUBIZ_MERCHANT_ID: '456879852' })).toBeNull();
    expect(
      configNiubiz({
        NIUBIZ_ENTORNO: 'produccion',
        NIUBIZ_MERCHANT_ID: '456879852',
        NIUBIZ_USUARIO: 'u',
        NIUBIZ_CLAVE: 'c',
      })!.host,
    ).toBe('https://apiprod.vnforapps.com');
  });
});

describe('llamadas', () => {
  it('token de seguridad con Basic auth y respuesta en texto', async () => {
    const f = vi.fn().mockResolvedValue(new Response('jwt-de-prueba', { status: 201 }));
    expect(await tokenSeguridad(cfg, f)).toBe('jwt-de-prueba');
    const [url, init] = f.mock.calls[0];
    expect(url).toBe('https://apisandbox.vnforappstest.com/api.security/v1/security');
    expect(init.headers.Authorization).toBe(`Basic ${btoa('usuario@prueba.test:clave-de-prueba')}`);
    await expect(
      tokenSeguridad(
        cfg,
        vi.fn().mockResolvedValue(new Response('Unauthorized access', { status: 401 })),
      ),
    ).rejects.toThrow('NIUBIZ_SEGURIDAD_401');
  });
  it('sesión con importe en soles y MDD de antifraude', async () => {
    const f = vi
      .fn()
      .mockResolvedValue(Response.json({ sessionKey: 'a'.repeat(64), expirationTime: 1 }));
    const r = await tokenSesion(
      cfg,
      'jwt',
      {
        centimos: 6050,
        ipCliente: '10.0.0.1',
        correo: 'p@prueba.test',
        clienteId: 'usuario-1',
        diasRegistrado: 3.7,
        telefono: '+51 999 888 777',
      },
      f,
    );
    expect(r.sessionKey).toHaveLength(64);
    const [url, init] = f.mock.calls[0];
    expect(url).toBe(
      'https://apisandbox.vnforappstest.com/api.ecommerce/v2/ecommerce/token/session/456879852',
    );
    expect(init.headers.Authorization).toBe('jwt');
    const body = JSON.parse(init.body);
    expect(body.amount).toBe(60.5);
    expect(body.antifraud.merchantDefineData).toEqual({
      MDD4: 'p@prueba.test',
      MDD32: 'usuario-1',
      MDD75: 'Registrado',
      MDD77: 3,
    });
    expect(body.dataMap.cardholderPhoneNumber).toBe('51999888777');
  });
  it('autorización: aprobada con ACTION_CODE 000', async () => {
    const f = vi.fn().mockResolvedValue(
      Response.json({
        order: { transactionDate: '261201101500' },
        dataMap: {
          ACTION_CODE: '000',
          STATUS: 'Authorized',
          TRANSACTION_ID: '993',
          AUTHORIZATION_CODE: '123456',
          CARD: '455170******8059',
          BRAND: 'visa',
          ACTION_DESCRIPTION: 'Aprobado y completado con exito',
        },
      }),
    );
    const r = await autorizar(
      cfg,
      'jwt',
      { transactionToken: 'TOKEN123456', numeroCompra: 100000001, centimos: 6000 },
      f,
    );
    expect(r).toMatchObject({ aprobado: true, definitivo: true });
    expect(r.datos).toMatchObject({
      tarjeta: '455170******8059',
      codigo_autorizacion: '123456',
      fecha_transaccion: '261201101500',
    });
    const body = JSON.parse(f.mock.calls[0][1].body);
    expect(body.order).toEqual({
      tokenId: 'TOKEN123456',
      purchaseNumber: '100000001',
      amount: 60,
      currency: 'PEN',
    });
    expect(f.mock.calls[0][0]).toBe(
      'https://apisandbox.vnforappstest.com/api.authorization/v3/authorization/ecommerce/456879852',
    );
  });
  it('autorización: denegada es definitiva; sin respuesta queda por verificar', async () => {
    expect(
      interpretarAutorizacion(400, {
        errorCode: 400,
        data: { ACTION_CODE: '191', STATUS: 'Not Authorized' },
      }),
    ).toMatchObject({
      aprobado: false,
      definitivo: true,
    });
    expect(interpretarAutorizacion(500, null)).toMatchObject({
      aprobado: false,
      definitivo: false,
    });
    expect(interpretarAutorizacion(406, 'Too many request with same payload')).toMatchObject({
      definitivo: false,
    });
    const caida = vi.fn().mockRejectedValue(new Error('timeout'));
    expect(
      await autorizar(cfg, 'jwt', { transactionToken: 'T', numeroCompra: 1, centimos: 100 }, caida),
    ).toMatchObject({
      definitivo: false,
    });
  });
});

describe('modo simulado', () => {
  const sim = configNiubiz({ NIUBIZ_ENTORNO: 'simulado', NODE_ENV: 'development' })!;
  it('no necesita credenciales y nunca se activa en producción', () => {
    expect(sim.entorno).toBe('simulado');
    expect(sim.checkoutJs).toBe('/niubiz-simulado.js');
    expect(configNiubiz({ NIUBIZ_ENTORNO: 'simulado', NODE_ENV: 'production' })).toBeNull();
  });
  it('recorre seguridad, sesión y autorización con los tres resultados', async () => {
    const acceso = await tokenSeguridad(sim);
    const { sessionKey } = await tokenSesion(sim, acceso, {
      centimos: 6000,
      ipCliente: '127.0.0.1',
      correo: 'p@prueba.test',
      clienteId: 'u',
      diasRegistrado: 0,
    });
    expect(sessionKey).toMatch(/^[0-9a-f]{64}$/);
    const pedido = { numeroCompra: 100000001, centimos: 6000 };
    const ok = await autorizar(sim, acceso, { ...pedido, transactionToken: 'SIMOK-abc12345' });
    expect(ok).toMatchObject({ aprobado: true, definitivo: true });
    expect(ok.datos.tarjeta).toBe('455170******8059');
    expect(ok.datos.codigo_autorizacion).toMatch(/^\d{6}$/);
    expect(ok.datos.fecha_transaccion).toMatch(/^\d{12}$/);
    expect(
      await autorizar(sim, acceso, { ...pedido, transactionToken: 'SIMNO-abc12345' }),
    ).toMatchObject({
      aprobado: false,
      definitivo: true,
      datos: { codigo_accion: '191' },
    });
    expect(
      await autorizar(sim, acceso, { ...pedido, transactionToken: 'SIMTO-abc12345' }),
    ).toMatchObject({
      definitivo: false,
    });
  });
});
