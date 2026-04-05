const express = require('express');
const { auth } = require('../../middlewares/auth');
const { requireRoles } = require('../../middlewares/rbac');
const { validate } = require('../../middlewares/validate');
const { insightsQuery, budgetPerformanceQuery } = require('../../validations/insightsValidation');
const { insightsController } = require('../../controllers');
const { Roles } = require('../../utils/constants');

const router = express.Router();

router.use(auth);

/**
 * @openapi
 * /api/v1/insights/dashboard:
 *   get:
 *     tags: [Insights]
 *     summary: Dashboard summary (all roles)
 *     description: Aggregation-powered totals, trends, category totals, and recent activity.
 *     security:
 *       - bearerAuth: []
 *       - userEmailHeader: []
 *     parameters:
 *       - in: query
 *         name: from
 *         schema: { type: string, format: date-time }
 *       - in: query
 *         name: to
 *         schema: { type: string, format: date-time }
 *       - in: query
 *         name: granularity
 *         schema: { type: string, enum: [week, month], default: month }
 *     responses:
 *       200:
 *         description: Insights fetched
 *       401:
 *         description: Unauthorized
 */

router.get(
	'/dashboard',
	requireRoles(Roles.ADMIN, Roles.ANALYST, Roles.VIEWER),
	validate({ query: insightsQuery }),
	insightsController.dashboard
);

/**
 * @openapi
 * /api/v1/insights/analytics:
 *   get:
 *     tags: [Insights]
 *     summary: Analytics (Admin/Analyst)
 *     description: Aggregation-powered trends and category totals for analytics views.
 *     security:
 *       - bearerAuth: []
 *       - userEmailHeader: []
 *     parameters:
 *       - in: query
 *         name: from
 *         schema: { type: string, format: date-time }
 *       - in: query
 *         name: to
 *         schema: { type: string, format: date-time }
 *       - in: query
 *         name: granularity
 *         schema: { type: string, enum: [week, month], default: month }
 *     responses:
 *       200:
 *         description: Analytics fetched
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden
 */

router.get(
	'/analytics',
	requireRoles(Roles.ADMIN, Roles.ANALYST),
	validate({ query: insightsQuery }),
	insightsController.analytics
);

/**
 * @openapi
 * /api/v1/insights/budgets:
 *   get:
 *     tags: [Insights]
 *     summary: Budget performance (all roles)
 *     description: Budget versus actual expense utilization for finance planning.
 *     security:
 *       - bearerAuth: []
 *       - userEmailHeader: []
 *     parameters:
 *       - in: query
 *         name: month
 *         schema: { type: string, format: date-time }
 *       - in: query
 *         name: from
 *         schema: { type: string, format: date-time }
 *       - in: query
 *         name: to
 *         schema: { type: string, format: date-time }
 *     responses:
 *       200:
 *         description: Budget performance fetched
 */
router.get(
	'/budgets',
	requireRoles(Roles.ADMIN, Roles.ANALYST, Roles.VIEWER),
	validate({ query: budgetPerformanceQuery }),
	insightsController.budgetPerformance
);

module.exports = { insightsRoutes: router };
