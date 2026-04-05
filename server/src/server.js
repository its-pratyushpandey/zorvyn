const http = require('http');
const { app } = require('./app');
const { connectDb } = require('./config/db');
const { env } = require('./config/env');
const { logger } = require('./config/logger');

const start = async () => {
  await connectDb();

  const server = http.createServer(app);

  server.on('error', (err) => {
    if (err?.code === 'EADDRINUSE') {
      logger.error(`Port ${env.PORT} is already in use. Stop the other server or set PORT in server/.env.`);
      process.exit(1);
    }

    if (err?.code === 'EACCES') {
      logger.error(`Insufficient privileges to listen on port ${env.PORT}. Try a higher port or run with elevated permissions.`);
      process.exit(1);
    }

    logger.error('Server failed to start', { err });
    process.exit(1);
  });

  server.listen(env.PORT, () => logger.info(`Server listening on port ${env.PORT}`));
};

start().catch((err) => {
  logger.error('Failed to start server', { err });
  process.exit(1);
});
