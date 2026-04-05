class AppError extends Error {
  /**
   * @param {string} message
   * @param {{statusCode?: number, error?: any}} [options]
   */
  constructor(message, options = {}) {
    super(message);
    this.name = 'AppError';
    this.statusCode = options.statusCode || 500;
    this.error = options.error;
  }
}

module.exports = { AppError };
