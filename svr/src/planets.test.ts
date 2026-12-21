import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import express from 'express';
import { planetsRouter } from './planets.js';

test('planet API lists, validates, and persists tag updates without changing other data', async () => {
  const directory = mkdtempSync(path.join(tmpdir(), 'astrobio-planets-'));
  const file = path.join(directory, 'planets.json');
  const original = [
    { planet_id: 1, tag_id: 0, planet_name: 'Earth', temperature: [{ median: 14 }] },
    { planet_id: 2, tag_id: 0, planet_name: 'Mars' },
  ];
  writeFileSync(file, JSON.stringify(original));
  const app = express();
  app.use(express.json());
  app.use('/api/planets', planetsRouter(file));
  const server = app.listen(0, '127.0.0.1');
  try {
    await new Promise<void>(resolve => server.once('listening', resolve));
    const address = server.address();
    assert.ok(address && typeof address !== 'string');
    const url = `http://127.0.0.1:${address.port}/api/planets`;
    assert.deepEqual(await (await fetch(url)).json(), original);
    const patch = (id: string, body: unknown) => fetch(`${url}/${id}`, {
      method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    });
    for (const tag_id of [undefined, null, '123', 'not-hex', '', -1, 1.5]) {
      assert.equal((await patch('1', { tag_id })).status, 400);
    }
    assert.equal((await patch('invalid', { tag_id: 123 })).status, 400);
    assert.equal((await patch('999', { tag_id: 123 })).status, 404);
    assert.deepEqual(JSON.parse(readFileSync(file, 'utf8')), original);
    const response = await patch('1', { tag_id: 123, planet_name: 'Ignored' });
    assert.equal(response.status, 200);
    const expected = [{ ...original[0], tag_id: 123 }, original[1]];
    assert.deepEqual(await response.json(), expected[0]);
    assert.deepEqual(JSON.parse(readFileSync(file, 'utf8')), expected);
    assert.deepEqual(await (await fetch(url)).json(), expected);
    assert.equal((await patch('2', { tag_id: '007B' })).status, 409);
    assert.deepEqual(JSON.parse(readFileSync(file, 'utf8')), expected);
    const hexResponse = await patch('1', { tag_id: '0417b72b092289' });
    assert.equal(hexResponse.status, 200);
    assert.equal((await hexResponse.json()).tag_id, '0417B72B092289');
    assert.equal(JSON.parse(readFileSync(file, 'utf8'))[0].tag_id, '0417B72B092289');
    assert.equal((await patch('2', { tag_id: '000417b72b092289' })).status, 409);
    assert.equal((await patch('1', { tag_id: '0417B72B092289' })).status, 200);
    assert.equal((await patch('1', { tag_id: 0 })).status, 200);
  } finally {
    await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
    rmSync(directory, { recursive: true, force: true });
  }
});
