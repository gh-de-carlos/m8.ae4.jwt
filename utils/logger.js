/**
 * Logger Utility - M8.AE4 JWT Authentication
 * 
 * COOL Logger with colored ANSI output for enhanced debugging experience.
 * Provides structured logging with timestamps, colors, and context information.
 */

// ============================================================================
// ANSI COLOR CODES
// ============================================================================

const COLORS = {
  // Text colors
  BLACK: '\x1b[30m',
  RED: '\x1b[31m',
  GREEN: '\x1b[32m',
  YELLOW: '\x1b[33m',
  BLUE: '\x1b[34m',
  MAGENTA: '\x1b[35m',
  CYAN: '\x1b[36m',
  WHITE: '\x1b[37m',
  
  // Bright colors
  BRIGHT_RED: '\x1b[91m',
  BRIGHT_GREEN: '\x1b[92m',
  BRIGHT_YELLOW: '\x1b[93m',
  BRIGHT_BLUE: '\x1b[94m',
  BRIGHT_MAGENTA: '\x1b[95m',
  BRIGHT_CYAN: '\x1b[96m',
  BRIGHT_WHITE: '\x1b[97m',
  
  // Background colors
  BG_BLACK: '\x1b[40m',
  BG_RED: '\x1b[41m',
  BG_GREEN: '\x1b[42m',
  BG_YELLOW: '\x1b[43m',
  BG_BLUE: '\x1b[44m',
  BG_MAGENTA: '\x1b[45m',
  BG_CYAN: '\x1b[46m',
  BG_WHITE: '\x1b[47m',
  
  // Styles
  RESET: '\x1b[0m',
  BOLD: '\x1b[1m',
  DIM: '\x1b[2m',
  UNDERLINE: '\x1b[4m',
  BLINK: '\x1b[5m',
  REVERSE: '\x1b[7m'
};

// ============================================================================
// LOG LEVELS
// ============================================================================

const LOG_LEVELS = {
  ERROR: { priority: 0, color: COLORS.BRIGHT_RED, icon: '❌' },
  WARN: { priority: 1, color: COLORS.BRIGHT_YELLOW, icon: '⚠️ ' },
  INFO: { priority: 2, color: COLORS.BRIGHT_CYAN, icon: 'ℹ️ ' },
  SUCCESS: { priority: 3, color: COLORS.BRIGHT_GREEN, icon: '✅' },
  DEBUG: { priority: 4, color: COLORS.MAGENTA, icon: '🐛' },
  TRACE: { priority: 5, color: COLORS.DIM, icon: '🔍' }
};

// ============================================================================
// LOGGER CONFIGURATION
// ============================================================================

class Logger {
  constructor() {
    this.logLevel = process.env.LOG_LEVEL || 'INFO';
    this.enableColors = process.env.NO_COLOR !== '1';
    this.enableTimestamp = process.env.LOG_TIMESTAMP !== '0';
    this.enableContext = process.env.LOG_CONTEXT !== '0';
  }

  /**
   * Get formatted timestamp
   */
  getTimestamp() {
    return new Date().toISOString();
  }

  /**
   * Format log message with colors and styling
   */
  formatMessage(level, message, context = null, extra = null) {
    const levelConfig = LOG_LEVELS[level];
    let output = '';

    // Add timestamp if enabled
    if (this.enableTimestamp) {
      const timestamp = this.enableColors 
        ? `${COLORS.DIM}${this.getTimestamp()}${COLORS.RESET}`
        : this.getTimestamp();
      output += `[${timestamp}] `;
    }

    // Add log level with icon and color
    if (this.enableColors) {
      output += `${levelConfig.color}${COLORS.BOLD}${level}${COLORS.RESET} ${levelConfig.icon} `;
    } else {
      output += `${level} ${levelConfig.icon} `;
    }

    // Add main message
    if (this.enableColors) {
      output += `${levelConfig.color}${message}${COLORS.RESET}`;
    } else {
      output += message;
    }

    // Add context if provided and enabled
    if (context && this.enableContext) {
      const contextStr = typeof context === 'object' 
        ? JSON.stringify(context, null, 2) 
        : context;
      
      if (this.enableColors) {
        output += `\n${COLORS.DIM}📋 Context: ${contextStr}${COLORS.RESET}`;
      } else {
        output += `\n📋 Context: ${contextStr}`;
      }
    }

    // Add extra data if provided
    if (extra) {
      const extraStr = typeof extra === 'object' 
        ? JSON.stringify(extra, null, 2) 
        : extra;
      
      if (this.enableColors) {
        output += `\n${COLORS.CYAN}📊 Data: ${extraStr}${COLORS.RESET}`;
      } else {
        output += `\n📊 Data: ${extraStr}`;
      }
    }

    return output;
  }

  /**
   * Check if log level should be output
   */
  shouldLog(level) {
    const currentLevel = LOG_LEVELS[this.logLevel] || LOG_LEVELS.INFO;
    const messageLevel = LOG_LEVELS[level];
    return messageLevel.priority <= currentLevel.priority;
  }

  /**
   * Generic log method
   */
  log(level, message, context = null, extra = null) {
    if (!this.shouldLog(level)) return;

    const formattedMessage = this.formatMessage(level, message, context, extra);
    
    // Use appropriate console method
    if (level === 'ERROR') {
      console.error(formattedMessage);
    } else if (level === 'WARN') {
      console.warn(formattedMessage);
    } else {
      console.log(formattedMessage);
    }
  }

  // ============================================================================
  // CONVENIENCE METHODS
  // ============================================================================

  /**
   * Log error messages
   */
  error(message, context = null, extra = null) {
    this.log('ERROR', message, context, extra);
  }

  /**
   * Log warning messages
   */
  warn(message, context = null, extra = null) {
    this.log('WARN', message, context, extra);
  }

  /**
   * Log info messages
   */
  info(message, context = null, extra = null) {
    this.log('INFO', message, context, extra);
  }

  /**
   * Log success messages
   */
  success(message, context = null, extra = null) {
    this.log('SUCCESS', message, context, extra);
  }

  /**
   * Log debug messages
   */
  debug(message, context = null, extra = null) {
    this.log('DEBUG', message, context, extra);
  }

  /**
   * Log trace messages
   */
  trace(message, context = null, extra = null) {
    this.log('TRACE', message, context, extra);
  }

  // ============================================================================
  // SPECIALIZED LOGGING METHODS
  // ============================================================================

  /**
   * Log HTTP requests
   */
  request(method, url, statusCode = null, responseTime = null) {
    const context = {
      method: method.toUpperCase(),
      url,
      ...(statusCode && { statusCode }),
      ...(responseTime && { responseTime: `${responseTime}ms` })
    };

    let level = 'INFO';
    let message = `${method.toUpperCase()} ${url}`;

    if (statusCode) {
      message += ` - ${statusCode}`;
      
      // Determine log level based on status code
      if (statusCode >= 500) level = 'ERROR';
      else if (statusCode >= 400) level = 'WARN';
      else if (statusCode >= 200) level = 'SUCCESS';
    }

    if (responseTime) {
      message += ` (${responseTime}ms)`;
    }

    this.log(level, message, context);
  }

  /**
   * Log database operations
   */
  database(operation, table, result = null, executionTime = null) {
    const context = {
      operation: operation.toUpperCase(),
      table,
      ...(result && { 
        affected: typeof result === 'object' ? result.rowCount : result 
      }),
      ...(executionTime && { executionTime: `${executionTime}ms` })
    };

    let message = `DB ${operation.toUpperCase()} on ${table}`;
    if (result) {
      const affected = typeof result === 'object' ? result.rowCount : result;
      message += ` (${affected} rows affected)`;
    }

    this.log('DEBUG', message, context);
  }

  /**
   * Log authentication events
   */
  auth(event, email = null, success = true, details = null) {
    const context = {
      event,
      ...(email && { email }),
      success,
      ...(details && { details })
    };

    const message = `Auth ${event}${email ? ` for ${email}` : ''}: ${success ? 'SUCCESS' : 'FAILED'}`;
    const level = success ? 'SUCCESS' : 'WARN';

    this.log(level, message, context);
  }

  /**
   * Log server events
   */
  server(event, port = null, details = null) {
    const context = {
      event,
      ...(port && { port }),
      ...(details && { details })
    };

    let message = `Server ${event}`;
    if (port) {
      message += ` on port ${port}`;
    }

    const level = event.includes('start') || event.includes('ready') ? 'SUCCESS' : 'INFO';
    this.log(level, message, context);
  }

  /**
   * Log security events
   */
  security(event, details = null, severity = 'WARN') {
    const context = {
      event,
      severity,
      timestamp: this.getTimestamp(),
      ...(details && { details })
    };

    this.log(severity, `Security Event: ${event}`, context);
  }

  // ============================================================================
  // UTILITY METHODS
  // ============================================================================

  /**
   * Create a separator line
   */
  separator(char = '=', length = 80) {
    const line = char.repeat(length);
    if (this.enableColors) {
      console.log(`${COLORS.DIM}${line}${COLORS.RESET}`);
    } else {
      console.log(line);
    }
  }

  /**
   * Log application startup banner
   */
  banner(appName, version = '1.0.0', port = null) {
    this.separator();
    
    const lines = [
      `🚀 ${appName}`,
      `📦 Version: ${version}`,
      `🌍 Environment: ${process.env.NODE_ENV || 'development'}`,
      ...(port ? [`🔗 Port: ${port}`] : []),
      `⏰ Started: ${this.getTimestamp()}`
    ];

    lines.forEach(line => {
      if (this.enableColors) {
        console.log(`${COLORS.BRIGHT_CYAN}${COLORS.BOLD}   ${line}${COLORS.RESET}`);
      } else {
        console.log(`   ${line}`);
      }
    });

    this.separator();
  }
}

// ============================================================================
// SINGLETON INSTANCE
// ============================================================================

const logger = new Logger();

// ============================================================================
// EXPORTS
// ============================================================================

export { logger as default, Logger, COLORS, LOG_LEVELS };

// Named exports for convenience
export const log = logger.log.bind(logger);
export const error = logger.error.bind(logger);
export const warn = logger.warn.bind(logger);
export const info = logger.info.bind(logger);
export const success = logger.success.bind(logger);
export const debug = logger.debug.bind(logger);
export const trace = logger.trace.bind(logger);
export const request = logger.request.bind(logger);
export const database = logger.database.bind(logger);
export const auth = logger.auth.bind(logger);
export const server = logger.server.bind(logger);
export const security = logger.security.bind(logger);
export const separator = logger.separator.bind(logger);
export const banner = logger.banner.bind(logger);