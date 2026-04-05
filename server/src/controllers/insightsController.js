const { asyncHandler } = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');
const { insightsService } = require('../services');

const dashboard = asyncHandler(async (req, res) => {
  const { from, to, granularity } = req.query;
  const insights = await insightsService.getDashboardSummary({ from, to }, { granularity });

  const isEmpty = insights.recentActivity.length === 0;
  if (isEmpty) {
    return sendSuccess(res, 'No data available for insights', insights);
  }

  sendSuccess(res, 'Insights fetched', insights);
});

const analytics = asyncHandler(async (req, res) => {
  const { from, to, granularity } = req.query;
  const insights = await insightsService.getAnalyticsInsights({ from, to }, { granularity });

  const isEmpty = (insights.trends?.length || 0) === 0 && (insights.categoryTotals?.length || 0) === 0;
  if (isEmpty) {
    return sendSuccess(res, 'No data available for analytics', insights);
  }

  sendSuccess(res, 'Analytics fetched', insights);
});

const budgetPerformance = asyncHandler(async (req, res) => {
  const { month, from, to } = req.query;
  const performance = await insightsService.getBudgetPerformance({ month, from, to });

  if ((performance.items?.length || 0) === 0) {
    return sendSuccess(res, 'No budget data available', performance);
  }

  sendSuccess(res, 'Budget performance fetched', performance);
});

module.exports = {
  dashboard,
  analytics,
  budgetPerformance,
};
