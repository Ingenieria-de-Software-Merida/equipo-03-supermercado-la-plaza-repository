// src/services/SaleChargeService.js
// HU-18 · Cobrar venta (CU-17). Es la operación ServicioVentas.cobrar() del SDD 2.4.
//
// Orden del cobro:
//   1. Comprueba la solicitud (cajero y un único medio de pago válido).
//   2. Comprueba la venta: existe y sigue abierta.
//   3. Comprueba el medio de pago: efectivo suficiente, cheque con saldo o tarjeta autorizada
//      por PuertoPagos (solo con el importe y el identificador de operación, RNF-06).
//   4. Solo entonces cierra la venta, descuenta el stock, suma los puntos y emite el ticket
//      (RNF-03: o se hace todo o no se cambia nada).
const { BusinessRuleError } = require('../domain/BusinessRuleError');
const { pointsFor } = require('../domain/LoyaltyPoints');
const { buildTicket, PAYMENT_METHOD_NAMES } = require('../domain/Ticket');
const { toCents, toEuros } = require('../domain/Money');

// Los motivos de rechazo: el texto exacto de cada criterio.
const REASONS = {
  invalidRequest: 'Faltan datos del cobro o no son válidos',
  mixedPayment: 'No se admite el pago mixto',
  alreadyCharged: 'La venta ya está cobrada',
  cashNotEnough: 'El importe entregado no cubre el total',
  chequeNotEnough: 'Saldo del cheque regalo insuficiente',
  cardRejected: 'Pago con tarjeta rechazado',
};

const isNonEmptyText = (value) => typeof value === 'string' && value.trim() !== '';
const isValidAmount = (value) => typeof value === 'number' && Number.isFinite(value) && value >= 0;

// Una forma de pago es válida si su medio existe y trae los datos que ese medio necesita.
function isValidPayment(payment) {
  if (payment === null || typeof payment !== 'object') return false;
  switch (payment.method) {
    case 'cash':
      return isValidAmount(payment.amount);
    case 'card':
      return payment.amount === undefined || isValidAmount(payment.amount);
    case 'giftCheque':
      return isNonEmptyText(payment.code);
    default:
      return false;
  }
}

class SaleChargeService {
  constructor({
    sales, products, customers, giftCheques, gateway, clock,
  }) {
    this.sales = sales;
    this.products = products;
    this.customers = customers;
    this.giftCheques = giftCheques;
    this.gateway = gateway;
    this.clock = clock;
  }

  charge(saleId, request) {
    const payment = this.validateRequest(request);
    const sale = this.findOpenSale(saleId);
    const totalCents = toCents(sale.total);

    // Todo lo que se va a cambiar se comprueba antes de cambiar nada.
    const customer = this.findLoyaltyCustomer(sale);
    const lines = (sale.lines || []).map((line) => ({ line, product: this.findProduct(line.product) }));

    const { change, cheque, cardPayment } = this.collect(sale, payment, totalCents);

    // 4. El cobro está completado: se cierra la venta y se registran sus efectos.
    const points = customer ? pointsFor(toEuros(totalCents)) : 0;
    if (customer) {
      customer.points = (customer.points || 0) + points;
      this.customers.save(customer);
    }
    if (cheque) {
      cheque.balance = toEuros(toCents(cheque.balance) - totalCents);
      this.giftCheques.save(cheque);
    }
    const restock = [];
    lines.forEach(({ line, product }) => {
      // Los productos sin stock registrado no se descuentan (p. ej., datos de otras historias).
      if (typeof product.stock === 'number') {
        product.stock -= line.quantity;
        if (product.minStock !== undefined && product.stock < product.minStock) {
          restock.push(product.id);
        }
        this.products.save(product);
      }
    });

    const ticket = buildTicket({
      cashier: request.cashier,
      total: sale.total,
      discounts: sale.discounts,
      method: payment.method,
    });

    sale.status = 'CLOSED';
    sale.cashier = request.cashier;
    sale.closedAt = this.clock.now().toISOString();
    sale.paymentMethod = PAYMENT_METHOD_NAMES[payment.method];
    sale.payment = cardPayment || { status: 'cobrada' };
    sale.ticket = ticket;
    // La venta ya está actualizada en memoria; se guarda si el repositorio lo permite.
    if (typeof this.sales.save === 'function') {
      this.sales.save(sale);
    }

    return {
      saleId: sale.id,
      status: sale.status,
      change: toEuros(change),
      points,
      payment: sale.payment,
      restock,
      ticket,
    };
  }

  // 1. La solicitud: un cajero y exactamente un medio de pago válido.
  validateRequest(request) {
    if (request === null || typeof request !== 'object'
      || !isNonEmptyText(request.cashier)
      || !Array.isArray(request.payments)
      || request.payments.length === 0
      || !request.payments.every(isValidPayment)) {
      throw new BusinessRuleError(400, REASONS.invalidRequest);
    }
    // CU-17 flujo 2b (acta PE-09): no se admite el pago mixto.
    if (request.payments.length > 1) {
      throw new BusinessRuleError(400, REASONS.mixedPayment);
    }
    return request.payments[0];
  }

  // 2. La venta existe y sigue abierta.
  findOpenSale(saleId) {
    // Con el SalesRepository de la HU-19 se busca por ticket (findSale); en las pruebas, por id.
    const sale = typeof this.sales.findSale === 'function'
      ? this.sales.findSale(saleId)
      : this.sales.findById(saleId);
    if (!sale) {
      throw new BusinessRuleError(404, `No existe la venta ${saleId}`);
    }
    if (sale.status !== 'OPEN') {
      throw new BusinessRuleError(409, REASONS.alreadyCharged);
    }
    return sale;
  }

  findLoyaltyCustomer(sale) {
    if (!sale.loyaltyCard) return null;
    const customer = this.customers.findById(sale.loyaltyCard);
    if (!customer) {
      throw new BusinessRuleError(404, `No existe la tarjeta de fidelización ${sale.loyaltyCard}`);
    }
    return customer;
  }

  findProduct(productId) {
    const product = this.products.findById(productId);
    if (!product) {
      throw new BusinessRuleError(404, `No existe el producto ${productId}`);
    }
    return product;
  }

  // 3. Cobra con el medio elegido. Si se rechaza, lanza el error y la venta sigue abierta.
  collect(sale, payment, totalCents) {
    if (payment.method === 'cash') {
      const givenCents = toCents(payment.amount);
      if (givenCents <= totalCents) {
        throw new BusinessRuleError(400, REASONS.cashNotEnough);
      }
      return { change: givenCents - totalCents };
    }

    if (payment.method === 'giftCheque') {
      const cheque = this.giftCheques.findById(payment.code);
      if (!cheque) {
        throw new BusinessRuleError(404, `No existe el cheque regalo ${payment.code}`);
      }
      if (toCents(cheque.balance) < totalCents) {
        throw new BusinessRuleError(409, REASONS.chequeNotEnough);
      }
      return { change: 0, cheque };
    }

    // Tarjeta: PuertoPagos solo recibe el importe y el identificador de operación (RNF-06).
    const operationId = sale.operationId || `OP-${sale.id}-${this.clock.now().getTime()}`;
    sale.operationId = operationId;
    const result = this.gateway.charge({ amount: toEuros(totalCents), operationId });
    if (!result || !result.authorized) {
      throw new BusinessRuleError(409, REASONS.cardRejected);
    }
    return { change: 0, cardPayment: { status: 'autorizada', reference: result.reference } };
  }
}

module.exports = { SaleChargeService, REASONS };