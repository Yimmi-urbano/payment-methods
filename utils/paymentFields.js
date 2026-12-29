const CREDENTIALS = ['publicKey', 'privateKey', 'clientId', 'secretKey', 'merchantId'];
const FIELDS = ['name', 'details', 'isActive', 'customField', 'isDev'];

/** Lo que puede salir por la API: nunca las claves secretas, solo si existen. */
function publicPayment(payment) {
    if (!payment) return payment;
    const plain = typeof payment.toObject === 'function' ? payment.toObject() : payment;
    const { privateKey, secretKey, ...credentials } = plain.credentials || {};
    return { ...plain, credentials, hasPrivateKey: Boolean(privateKey), hasSecretKey: Boolean(secretKey) };
}

/** Solo los campos conocidos: nadie cambia el dominio ni inyecta otros. */
function pickPayment(body = {}) {
    const data = {};
    for (const field of FIELDS) if (body[field] !== undefined) data[field] = body[field];
    const credentials = {};
    // Una clave vacía no borra la guardada: las secretas no se devuelven, así que el formulario no las reenvía.
    for (const key of CREDENTIALS) if (typeof body.credentials?.[key] === 'string' && body.credentials[key]) credentials[key] = body.credentials[key];
    return { data, credentials };
}

module.exports = { publicPayment, pickPayment };
