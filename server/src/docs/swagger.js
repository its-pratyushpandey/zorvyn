const swaggerJSDoc = require('swagger-jsdoc');

const options = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'Finance Dashboard API',
      version: '1.0.0',
    },
    tags: [
      { name: 'Auth', description: 'Authentication (JWT)' },
      { name: 'Users', description: 'Admin-only user management' },
      { name: 'Transactions', description: 'Financial record CRUD + search/filter/pagination' },
      { name: 'Insights', description: 'Aggregation-powered dashboard and analytics' },
      { name: 'Budgets', description: 'Monthly budget planning and management' },
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
          description: 'JWT access token returned by /api/v1/auth/session',
        },
        userEmailHeader: {
          type: 'apiKey',
          in: 'header',
          name: 'X-User-Email',
          description:
            'Legacy mock identity header for assignment/demo mode. Prefer JWT (bearerAuth) for production-style auth.',
        },
      },
    },
  },
  apis: ['src/routes/**/*.js'],
};

const swaggerSpec = swaggerJSDoc(options);

module.exports = { swaggerSpec };
