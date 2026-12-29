const crypto = require('crypto');
const { createStoreOwnerMiddleware } = require('./storeOwnerMiddleware');

const digest = (value) => crypto.createHash('sha256').update(value).digest();

/**
 * Cambian los módulos de una tienda: la plataforma (x-admin-key) o el dueño con su sesión.
 * El controlador limita al dueño a los módulos gratuitos (req.isPlatform).
 */
function createWriteAccess({ adminKey, domainsUrl, fetcher } = {}) {
  const owner = createStoreOwnerMiddleware({
    domainsUrl: domainsUrl || process.env.AUTH_DOMAINS_URL || "https://api-domain.creceidea.pe/domains/my/domain",
    ...(fetcher ? { fetcher } : {}),
  });

  return (req, res, next) => {
    const given = req.headers["x-admin-key"];
    if (given === undefined) return owner(req, res, next);

    const expected = String(adminKey ?? process.env.PLATFORM_ADMIN_KEY ?? "");
    if (expected.length < 32 || !crypto.timingSafeEqual(digest(String(given)), digest(expected))) {
      return res.status(401).json({ message: "Error: Clave de plataforma no válida." });
    }
    req.isPlatform = true;
    return next();
  };
}

module.exports = { createWriteAccess };
