const express = require('express');
const { auth } = require('../../middlewares/auth');
const { requireRoles } = require('../../middlewares/rbac');
const { validate } = require('../../middlewares/validate');
const { budgetController } = require('../../controllers');
const { budgetIdParams, createBudgetBody, updateBudgetBody, listBudgetsQuery } = require('../../validations/budgetValidation');
const { Roles } = require('../../utils/constants');

const router = express.Router();

router.use(auth);

/**
 * @openapi
 * /api/v1/budgets:
 *   get:
 *     tags: [Budgets]
 *     summary: List budgets (all roles)
 *     security:
 *       - bearerAuth: []
 *       - userEmailHeader: []
 *     responses:
 *       200:
 *         description: Budgets fetched
 */
router.get('/', requireRoles(Roles.ADMIN, Roles.ANALYST, Roles.VIEWER), validate({ query: listBudgetsQuery }), budgetController.listBudgets);

/**
 * @openapi
 * /api/v1/budgets/{id}:
 *   get:
 *     tags: [Budgets]
 *     summary: Get budget by id (all roles)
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
 *         description: Budget fetched
 *       404:
 *         description: Budget not found
 */
router.get('/:id', requireRoles(Roles.ADMIN, Roles.ANALYST, Roles.VIEWER), validate({ params: budgetIdParams }), budgetController.getBudget);

/**
 * @openapi
 * /api/v1/budgets:
 *   post:
 *     tags: [Budgets]
 *     summary: Create budget (Admin)
 *     security:
 *       - bearerAuth: []
 *       - userEmailHeader: []
 *     responses:
 *       201:
 *         description: Budget created
 */
router.post('/', requireRoles(Roles.ADMIN), validate({ body: createBudgetBody }), budgetController.createBudget);

/**
 * @openapi
 * /api/v1/budgets/{id}:
 *   patch:
 *     tags: [Budgets]
 *     summary: Update budget (Admin)
 *     security:
 *       - bearerAuth: []
 *       - userEmailHeader: []
 *     responses:
 *       200:
 *         description: Budget updated
 */
router.patch('/:id', requireRoles(Roles.ADMIN), validate({ params: budgetIdParams, body: updateBudgetBody }), budgetController.updateBudget);

/**
 * @openapi
 * /api/v1/budgets/{id}:
 *   delete:
 *     tags: [Budgets]
 *     summary: Delete budget (Admin)
 *     security:
 *       - bearerAuth: []
 *       - userEmailHeader: []
 *     responses:
 *       200:
 *         description: Budget deleted
 */
router.delete('/:id', requireRoles(Roles.ADMIN), validate({ params: budgetIdParams }), budgetController.deleteBudget);

module.exports = { budgetRoutes: router };
