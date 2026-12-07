/* eslint-disable @typescript-eslint/no-require-imports */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const Module = require('node:module');
const test = require('node:test');
const ts = require('typescript');

Module._extensions['.ts'] = (module, filename) => {
  const compiled = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  module._compile(compiled.outputText, filename);
};

const { findBuyerAudio } = require('../lib/musica-natal-acesso.ts');
const { hasPaidPurchaseOutsideMusic } = require('../lib/supabase-admin.ts');
const orderId = '11111111-1111-4111-8111-111111111111';
const ownerId = '22222222-2222-4222-8222-222222222222';
const otherId = '33333333-3333-4333-8333-333333333333';

process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://supabase.example.com';
process.env.SUPABASE_SECRET_KEY = 'test-secret';
process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'test-public';

function mockDatabase(purchaseApproved) {
  let purchaseChecks = 0;
  global.fetch = async (input) => {
    const url = new URL(String(input));
    if (url.pathname === '/rest/v1/musicas_natalinas') {
      const isOwner = url.searchParams.get('usuario_id') === `eq.${ownerId}`;
      return Response.json(isOwner ? [{
        id: orderId,
        sereja_venda_id: 'sale-123',
        audio_storage_path: `${orderId}/task-123.mp3`,
        audio_status: 'ready',
      }] : []);
    }
    if (url.pathname === '/rest/v1/compras') {
      purchaseChecks++;
      assert.equal(url.searchParams.get('usuario_id'), `eq.${ownerId}`);
      assert.equal(url.searchParams.get('status'), 'eq.paid');
      return Response.json(purchaseApproved ? [{ sereja_venda_id: 'sale-123' }] : []);
    }
    throw new Error(`Unexpected request: ${url}`);
  };
  return { get purchaseChecks() { return purchaseChecks; } };
}

test('outro usuário não pode localizar o arquivo', async () => {
  const calls = mockDatabase(true);
  assert.equal(await findBuyerAudio(otherId, orderId), null);
  assert.equal(calls.purchaseChecks, 0);
});

test('compra estornada bloqueia a música', async () => {
  mockDatabase(false);
  assert.equal(await findBuyerAudio(ownerId, orderId), null);
});

test('comprador com venda aprovada recebe somente o caminho privado do pedido', async () => {
  mockDatabase(true);
  assert.equal(await findBuyerAudio(ownerId, orderId), `${orderId}/task-123.mp3`);
});

test('compra apenas da música não libera o Amigo Secreto', async () => {
  global.fetch = async (input) => {
    const path = new URL(String(input)).pathname;
    if (path === '/rest/v1/compras' || path === '/rest/v1/musicas_natalinas') {
      return Response.json([{ sereja_venda_id: 'sale-123' }]);
    }
    throw new Error(`Unexpected request: ${path}`);
  };
  assert.equal(await hasPaidPurchaseOutsideMusic(ownerId), false);
});

test('outra compra aprovada mantém o acesso ao Amigo Secreto', async () => {
  global.fetch = async (input) => {
    const path = new URL(String(input)).pathname;
    if (path === '/rest/v1/compras') {
      return Response.json([{ sereja_venda_id: 'sale-123' }, { sereja_venda_id: 'sale-other' }]);
    }
    if (path === '/rest/v1/musicas_natalinas') {
      return Response.json([{ sereja_venda_id: 'sale-123' }]);
    }
    throw new Error(`Unexpected request: ${path}`);
  };
  assert.equal(await hasPaidPurchaseOutsideMusic(ownerId), true);
});
