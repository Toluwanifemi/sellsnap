type LogLevel = 'info' | 'warn' | 'error';

type LogContext = {
  [key: string]: unknown;
};

function formatMessage(level: LogLevel, message: string, context?: LogContext): string {
  const timestamp = new Date().toISOString();
  const base = { timestamp, level, message };
  return JSON.stringify(context ? { ...base, ...context } : base);
}

export const logger = {
  info(message: string, context?: LogContext) {
    console.log(formatMessage('info', message, context));
  },
  warn(message: string, context?: LogContext) {
    console.warn(formatMessage('warn', message, context));
  },
  error(message: string, context?: LogContext) {
    console.error(formatMessage('error', message, context));
  },
};
