/* eslint-disable @typescript-eslint/no-require-imports */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const Module = require('node:module');
const test = require('node:test');
const ts = require('typescript');

Module._extensions['.ts'] = (module, filename) => {
  const source = fs.readFileSync(filename, 'utf8');
  const compiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  module._compile(compiled.outputText, filename);
};

const { submitAudioForOrder, syncAudioTask, verifyKieCallbackToken } = require('../lib/musica-natal-audio.ts');
const orderId = '11111111-1111-4111-8111-111111111111';

process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://supabase.example.com';
process.env.SUPABASE_SECRET_KEY = 'test-secret';
process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'test-public';
process.env.KIE_API_KEY = 'test-kie-key';
process.env.SITE_URL = 'https://shop.example.com';

function mockServices(status, durations = [138, 112]) {
  const order = {
    id: orderId,
    status,
    nome_familia: 'Almeida',
    letra: '[Intro]\nFeliz Natal, família Almeida\n[End]',
    letra_status: 'ready',
    audio_status: 'pending',
    audio_tentativas: 0,
    audio_lease_ate: null,
    kie_task_id: null,
  };
  const calls = { create: 0, upload: 0 };
  global.fetch = async (input, init = {}) => {
    const url = new URL(String(input));
    if (url.hostname === 'supabase.example.com' && url.pathname === '/rest/v1/musicas_natalinas') {
      if (init.method === 'PATCH') {
        if (url.searchParams.get('status') !== `eq.${order.status}`
          || url.searchParams.get('audio_status') !== `eq.${order.audio_status}`
          || (url.searchParams.get('kie_task_id') === 'is.null' && order.kie_task_id)) {
          return Response.json([]);
        }
        Object.assign(order, JSON.parse(init.body));
      }
      return Response.json([order]);
    }
    if (url.pathname === '/api/v1/jobs/createTask') {
      calls.create++;
      const payload = JSON.parse(init.body);
      assert.equal(payload.model, 'ai-music-api/generate');
      assert.equal(payload.input.custom_mode, true);
      assert.equal(payload.input.lyrics, order.letra);
      assert.equal(payload.input.style, 'Joyful Christmas pop, Brazilian Portuguese vocals, warm expressive female voice, magical Christmas atmosphere, sleigh bells, festive piano, acoustic guitar, cheerful choir, catchy chorus, upbeat rhythm, immediate vocals, emotional and heartwarming.');
      assert.equal(payload.input.vocal_gender, 'f');
      assert.equal(payload.input.variety, 0);
      assert.equal(payload.input.duration, 105);
      const callback = new URL(payload.callBackUrl);
      assert.equal(callback.searchParams.get('pedido'), orderId);
      assert.equal(verifyKieCallbackToken(orderId, callback.searchParams.get('token')), true);
      return Response.json({ code: 200, data: { taskId: 'task-123' } });
    }
    if (url.pathname === '/api/v1/jobs/recordInfo') {
      assert.equal(url.searchParams.get('taskId'), 'task-123');
      return Response.json({
        code: 200,
        data: {
          taskId: 'task-123',
          state: 'success',
          response: { data: [
            { id: 'too-long', audio_url: 'https://cdn.example.com/long.mp3', duration: durations[0] },
            { id: 'valid', audio_url: 'https://cdn.example.com/valid.mp3', duration: durations[1] },
          ] },
        },
      });
    }
    if (url.hostname === 'cdn.example.com') {
      assert.equal(url.pathname, '/valid.mp3');
      return new Response(Buffer.from('ID3test-mp3'), { headers: { 'content-length': '11' } });
    }
    if (url.pathname.startsWith('/storage/v1/object/musicas-natalinas/')) {
      calls.upload++;
      assert.ok(url.pathname.endsWith('/task-123.mp3'));
      assert.equal(Buffer.from(init.body).subarray(0, 3).toString(), 'ID3');
      return Response.json({ Key: url.pathname });
    }
    throw new Error(`Unexpected request: ${url}`);
  };
  return { order, calls };
}

test('pedido sem pagamento aprovado não chega à Kie', async () => {
  const { calls } = mockServices('draft');
  assert.equal(await submitAudioForOrder(orderId), 'skipped');
  assert.equal(calls.create, 0);
});

test('pedido pago salva somente faixa com até dois minutos', async () => {
  const { order, calls } = mockServices('paid');
  assert.equal(await submitAudioForOrder(orderId), 'queued');
  assert.equal(order.kie_task_id, 'task-123');
  assert.equal(await syncAudioTask(orderId, 'task-123'), 'ready');
  assert.equal(order.audio_status, 'ready');
  assert.equal(order.audio_duration_seconds, 112);
  assert.equal(order.audio_storage_path, `${orderId}/task-123.mp3`);
  assert.equal(calls.create, 1);
  assert.equal(calls.upload, 1);
});

test('faixas acima de dois minutos não são entregues', async () => {
  const { order, calls } = mockServices('paid', [138, 131]);
  assert.equal(await submitAudioForOrder(orderId), 'queued');
  assert.equal(await syncAudioTask(orderId, 'task-123'), 'failed');
  assert.equal(order.audio_status, 'failed');
  assert.equal(order.audio_storage_path, undefined);
  assert.equal(calls.upload, 0);
});
