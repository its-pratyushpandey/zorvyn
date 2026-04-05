const express = require('express');
const { auth } = require('../../middlewares/auth');
const { requireRoles } = require('../../middlewares/rbac');
const { validate } = require('../../middlewares/validate');
const {
  transactionIdParams,
  createTransactionBody,
  updateTransactionBody,
  listTransactionsQuery,
} = require('../../validations/transactionValidation');
const { transactionController } = require('../../controllers');
const { Roles } = require('../../utils/constants');

const router = express.Router();

router.use(auth);

/**
 * @openapi
 * /api/v1/transactions:
 *   get:
 *     tags: [Transactions]
 *     summary: List transactions (all roles)
 *     security:
 *       - bearerAuth: []
 *       - userEmailHeader: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema: { type: integer, minimum: 1, default: 1 }
 *       - in: query
 *         name: limit
 *         schema: { type: integer, minimum: 1, maximum: 100, default: 10 }
 *       - in: query
 *         name: type
 *         schema: { type: string, enum: [income, expense] }
 *       - in: query
 *         name: category
 *         schema: { type: string }
 *       - in: query
 *         name: from
 *         schema: { type: string, format: date-time }
 *       - in: query
 *         name: to
 *         schema: { type: string, format: date-time }
 *       - in: query
 *         name: search
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Transactions fetched
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean, example: true }
 *                 message: { type: string, example: Transactions fetched }
 *                 data:
 *                   type: object
 *                   properties:
 *                     items:
 *                       type: array
 *                       items:
 *                         type: object
 *                         properties:
 *                           _id: { type: string }
 *                           createdBy: { type: string }
 *                           amount: { type: number }
 *                           type: { type: string, enum: [income, expense] }
 *                           category: { type: string }
 *                           date: { type: string, format: date-time }
 *                           description: { type: string }
 *                     page: { type: integer, minimum: 1 }
 *                     limit: { type: integer, minimum: 1 }
 *                     total: { type: integer, minimum: 0 }
 *                     pages: { type: integer, minimum: 0 }
 *       401:
 *         description: Unauthorized
 */
router.get('/', validate({ query: listTransactionsQuery }), transactionController.listTransactions);

/**
 * @openapi
 * /api/v1/transactions/{id}:
 *   get:
 *     tags: [Transactions]
 *     summary: Get transaction by id (all roles)
 *     security:
 *       - bearerAuth: []
 *       - userEmailHeader: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Transaction fetched
 *       404:
 *         description: Transaction not found
 */
router.get('/:id', validate({ params: transactionIdParams }), transactionController.getTransaction);

/**
 * @openapi
 * /api/v1/transactions:
 *   post:
 *     tags: [Transactions]
 *     summary: Create transaction (Admin)
 *     security:
 *       - bearerAuth: []
 *       - userEmailHeader: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [amount, type, category, date]
 *             properties:
 *               amount: { type: number, minimum: 0 }
 *               type: { type: string, enum: [income, expense] }
 *               category: { type: string }
 *               date: { type: string, format: date-time }
 *               description: { type: string }
 *     responses:
 *       201:
 *         description: Transaction created
 *       403:
 *         description: Forbidden
 */
router.post('/', requireRoles(Roles.ADMIN), validate({ body: createTransactionBody }), transactionController.createTransaction);

/**
 * @openapi
 * /api/v1/transactions/{id}:
 *   patch:
 *     tags: [Transactions]
 *     summary: Update transaction (Admin)
 *     security:
 *       - bearerAuth: []
 *       - userEmailHeader: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               amount: { type: number, minimum: 0 }
 *               type: { type: string, enum: [income, expense] }
 *               category: { type: string }
 *               date: { type: string, format: date-time }
 *               description: { type: string }
 *     responses:
 *       200:
 *         description: Transaction updated
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean, example: true }
 *                 message: { type: string, example: Transaction updated }
 *                 data:
 *                   type: object
 *                   properties:
 *                     transaction:
 *                       type: object
 *                       properties:
 *                         _id: { type: string }
 *                         amount: { type: number }
 *                         type: { type: string, enum: [income, expense] }
 *                         category: { type: string }
 *                         date: { type: string, format: date-time }
 *                         description: { type: string }
 *                         isDeleted: { type: boolean }
 *       404:
 *         description: Transaction not found
 */
router.patch(
  '/:id',
  requireRoles(Roles.ADMIN),
  validate({ params: transactionIdParams, body: updateTransactionBody }),
  transactionController.updateTransaction
);

/**
 * @openapi
 * /api/v1/transactions/{id}:
 *   delete:
 *     tags: [Transactions]
 *     summary: Delete transaction (Admin)
 *     description: Soft-deletes a transaction.
 *     security:
 *       - bearerAuth: []
 *       - userEmailHeader: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Transaction deleted
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean, example: true }
 *                 message: { type: string, example: Transaction deleted }
 *                 data:
 *                   type: object
 *                   properties:
 *                     transaction:
 *                       type: object
 *                       properties:
 *                         _id: { type: string }
 *                         isDeleted: { type: boolean, example: true }
 *                         deletedAt: { type: string, format: date-time }
 *       404:
 *         description: Transaction not found
 */
router.delete('/:id', requireRoles(Roles.ADMIN), validate({ params: transactionIdParams }), transactionController.deleteTransaction);

module.exports = { transactionRoutes: router };
