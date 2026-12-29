const express = require('express');
const { body } = require('express-validator');
const paymentController = require('../controllers/paymentController');
const tokenController = require('../controllers/createToken')

const requireDomain = require('../middlewares/domain');
const { createWriteAccess } = require('../middlewares/writeAccess');

const router = express.Router();
const canWrite = [requireDomain, createWriteAccess()];

router.post(
  '/',
  canWrite,
  [
    body('name').isString().notEmpty().withMessage('El nombre es obligatorio'),
    body('nameId').isString().notEmpty().withMessage('El nameId es obligatorio'),
    body('details').isObject().notEmpty().withMessage('Los detalles son obligatorios'),
    // Solo la pasarela de tarjetas usa clave privada.
    body('credentials.privateKey').if(body('nameId').equals('izipay_ya')).isString().notEmpty().withMessage('El privateKey es obligatorio'),
  ],
  paymentController.createPaymentMethod
);
router.get('/', paymentController.getPaymentsByDomain);

router.put(
  '/:id',
  canWrite,
  [
    body('name').optional().isString().withMessage('El nombre debe ser un texto válido'),
    body('details').optional().isObject().withMessage('Los detalles deben ser un objeto válido'),
    body('credentials.privateKey')
      .optional()
      .isString()
      .withMessage('El privateKey debe ser un texto válido'),
  ],
  paymentController.updatePaymentMethod
);

router.delete('/:id', canWrite, paymentController.deletePaymentMethod);
router.get('/:nameId', paymentController.getPaymentByNameId);
router.post('/token/:methodPayment',  tokenController.createToken)

module.exports = router;
