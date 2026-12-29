const test = require('node:test');
const assert = require('node:assert');
const express = require('express');

process.env.ENCRYPTION_KEY = 'k'.repeat(32);
process.env.PLATFORM_ADMIN_KEY = 'clave-solo-para-pruebas-locales-000000';
process.env.AUTH_DOMAINS_URL = 'http://duenos.invalid/';
const realFetch = global.fetch;
global.fetch = async (url, init) => String(url).startsWith('http://duenos.invalid')
    ? new Response(JSON.stringify(init.headers.Authorization === 'Bearer dueno' ? [{ domain: 'a.pe' }] : []))
    : realFetch(url, init);

const PaymentMethod = require('../models/paymentMethodModel');
const { decryptAES } = require('../utils/encryption');

let stored = null;
const query = (value) => ({ select() { return this; }, lean: async () => structuredClone(value), then: (ok, no) => Promise.resolve(value && structuredClone(value)).then(ok, no) });
PaymentMethod.prototype.save = async function save() {
    stored = this.toObject();
    stored.credentials.privateKey = require('../utils/encryption').encryptAES(stored.credentials.privateKey);
};
PaymentMethod.findOne = () => query(stored);
PaymentMethod.find = () => query(stored ? [stored] : []);
PaymentMethod.findOneAndUpdate = async (filter, { $set }) => {
    for (const [path, value] of Object.entries($set)) {
        const [first, second] = path.split('.');
        if (second) stored[first][second] = value; else stored[first] = value;
    }
    return structuredClone(stored);
};

test('nunca entrega claves secretas y solo el dueño o la plataforma cambian', async (t) => {
    const app = express();
    app.use(express.json());
    app.use('/api/payments', require('../routes/paymentRoutes'));
    const server = app.listen(0);
    t.after(() => server.close());
    const base = `http://127.0.0.1:${server.address().port}/api/payments`;
    const call = async (method, path = '', { domain = 'a.pe', token, body } = {}) => {
        const response = await realFetch(base + path, { method, body: body && JSON.stringify(body), headers: { 'content-type': 'application/json', domain, ...(token && { authorization: `Bearer ${token}` }) } });
        return { status: response.status, text: await response.text() };
    };
    const body = { name: 'IziPay', nameId: 'izipay_ya', details: { description: 'x' }, credentials: { privateKey: 'PRIVADA', secretKey: 'SECRETA', merchantId: 'm1', publicKey: 'pub' } };

    const sinClave = { name: 'IziPay', nameId: 'izipay_ya', details: { description: 'x' } };
    assert.strictEqual((await call('POST', '', { body: sinClave, token: 'dueno' })).status, 400);
    assert.strictEqual((await call('POST', '', { body, token: 'otro' })).status, 403);
    assert.strictEqual((await call('POST', '', { body })).status, 401);
    assert.strictEqual((await call('POST', '', { body, token: 'otro' })).status, 403);
    assert.strictEqual((await call('PUT', '/izipay_ya', { body })).status, 401);
    assert.strictEqual((await call('DELETE', '/1')).status, 401);
    assert.strictEqual(stored, null);
    assert.strictEqual((await call('POST', '', { body, token: 'dueno' })).status, 201);

    for (const path of ['', '/izipay_ya']) {
        const read = await call('GET', path);
        assert.ok(!/PRIVADA|SECRETA|"privateKey"|"secretKey"/.test(read.text), read.text);
        assert.ok(read.text.includes('"hasPrivateKey":true') && read.text.includes('"merchantId":"m1"'));
    }

    const update = await call('PUT', '/izipay_ya', { token: 'dueno', body: { domain: 'otra.pe', isActive: true, credentials: { merchantId: 'm2', privateKey: '' } } });
    assert.strictEqual(update.status, 200);
    assert.ok(!/"privateKey"|"secretKey"/.test(update.text));
    assert.deepStrictEqual([stored.domain, stored.isActive, stored.credentials.merchantId, decryptAES(stored.credentials.privateKey)], ['a.pe', true, 'm2', 'PRIVADA']);
});
