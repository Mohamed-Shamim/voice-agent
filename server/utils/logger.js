import pino from 'pino';

/**
 * Structured logger (pino).
 * In development:  pretty-printed with colors via pino-pretty
 * In production:   JSON lines (pipe to logstash, Datadog, etc.)
 *
 * Usage: import { logger } from '../utils/logger.js';
 *        logger.info('message', { key: 'value' });
 *        logger.warn('...'); logger.error('...'); logger.debug('...');
 */
export const logger = pino(
  {
    level: process.env.LOG_LEVEL || 'info',
    base: { pid: process.pid },
    timestamp: pino.stdTimeFunctions.isoTime,
  },
  process.env.NODE_ENV !== 'production'
    ? pino.transport({
        target: 'pino-pretty',
        options: {
          colorize: true,
          translateTime: 'HH:MM:ss',
          ignore: 'pid,hostname',
        },
      })
    : undefined
);
