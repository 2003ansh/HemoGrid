export function createShutdown({ server, logger, disconnect, exit, timeoutMs }) {
  let shuttingDown = false;
  let finished = false;

  return async function shutdown(signal) {
    if (shuttingDown) {
      return;
    }
    shuttingDown = true;
    logger.info({ signal }, 'Graceful shutdown started');

    const finish = (code) => {
      if (finished) {
        return;
      }
      finished = true;
      clearTimeout(timer);
      exit(code);
    };

    const timer = setTimeout(() => {
      logger.error('Graceful shutdown timed out');
      finish(1);
    }, timeoutMs);
    timer.unref?.();

    try {
      await new Promise((resolve, reject) => {
        server.close((error) => {
          if (error) {
            reject(error);
            return;
          }
          resolve();
        });
      });
      await disconnect();
      logger.info('Graceful shutdown complete');
      finish(0);
    } catch (error) {
      logger.error({ name: error?.name, code: error?.code }, 'Graceful shutdown failed');
      finish(1);
    }
  };
}

export function registerProcessHandlers({ shutdown, logger }) {
  const onSigterm = () => {
    shutdown('SIGTERM');
  };
  const onSigint = () => {
    shutdown('SIGINT');
  };
  const onRejection = (reason) => {
    logger.error({ name: reason?.name, code: reason?.code }, 'Unhandled promise rejection');
    shutdown('unhandledRejection');
  };
  const onException = (error) => {
    logger.error({ name: error?.name, code: error?.code }, 'Uncaught exception');
    shutdown('uncaughtException');
  };

  process.on('SIGTERM', onSigterm);
  process.on('SIGINT', onSigint);
  process.on('unhandledRejection', onRejection);
  process.on('uncaughtException', onException);

  return () => {
    process.off('SIGTERM', onSigterm);
    process.off('SIGINT', onSigint);
    process.off('unhandledRejection', onRejection);
    process.off('uncaughtException', onException);
  };
}
