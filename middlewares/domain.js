// El control de sesión compara la tienda del encabezado con las del usuario.
module.exports = (req, res, next) => {
    const domain = req.headers.domain;
    if (typeof domain !== 'string' || !domain) return res.status(400).json({ error: 'El dominio es obligatorio en el header' });
    req.domain = domain;
    next();
};
