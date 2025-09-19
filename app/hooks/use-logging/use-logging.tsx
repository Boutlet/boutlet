import type { ToastObject } from 'node_modules/@base-ui-components/react/esm/toast/useToastManager';
import { createContext, use, useEffect, useState } from 'react';

import { LogLevel } from '~/common/constants';

import { useToast } from '../use-toast';
import { appendClientLog, clearClientLogs, getClientLogs } from './utils/local-storage';

const MAX_STATE_LOGS = 100;

export interface Log {
  id: string;
  from: 'client' | 'server';
  type: 'system' | 'network';
  category: 'common' | 'ai' | 'exchange';
  level: LogLevel;
  priority: number; // 0: 저장 안함, 1: 로컬스토리지 저장, 2: 서버 저장
  isToast?: boolean;
  message: string;
  title?: string;
  description?: string;
  pathName?: string;
  search?: string;
  data?: any;
  timestamp: number;
}

interface LoggingInterface {
  logs: Log[];
  clientLog: (log: Omit<Log, 'id' | 'timestamp' | 'from'>) => void;
  clearLogs: () => void;
}

export const LoggingContext = createContext<LoggingInterface | undefined>(undefined);

LoggingContext.displayName = 'LoggingContext';

export interface LoggingProviderProps {
  children: React.ReactNode;
  initialLogs?: Log[];
}

export const LoggingProvider = ({ children, initialLogs }: LoggingProviderProps) => {
  const [logs, setLogs] = useState<Log[]>(() => {
    if (initialLogs) {
      return initialLogs.slice(-MAX_STATE_LOGS);
    }
    const clientLogs = getClientLogs();
    return clientLogs.slice(-MAX_STATE_LOGS);
  });
  const toastManager = useToast();

  const clientLog = (log: Omit<Log, 'id' | 'timestamp'>) => {
    const newLog: Log = {
      id: crypto.randomUUID(),
      from: 'client',
      timestamp: Date.now(),
      ...log,
    };
    setLogs((prevLogs) => {
      const updatedLogs = [...prevLogs, newLog];
      if (updatedLogs.length > MAX_STATE_LOGS) {
        return updatedLogs.slice(updatedLogs.length - MAX_STATE_LOGS);
      }
      return updatedLogs;
    });
  };

  const toastLog = (toastObject: ToastObject<any>) => {
    const { data } = toastObject;
    const newLog: Log = {
      id: toastObject.id,
      from: 'client',
      type: data?.type || 'system',
      category: data?.category || 'common',
      level: toastObject.type as LogLevel,
      priority: data?.priority ?? 0,
      isToast: true,
      message: toastObject.title || toastObject.description || 'No message',
      title: toastObject.title,
      description: toastObject.description,
      ...(toastObject.data && { data: toastObject.data }),
      timestamp: Date.now(),
    };
    setLogs((prevLogs) => {
      const updatedLogs = [...prevLogs, newLog];
      if (updatedLogs.length > MAX_STATE_LOGS) {
        return updatedLogs.slice(updatedLogs.length - MAX_STATE_LOGS);
      }
      return updatedLogs;
    });
    if (newLog.priority > 0) {
      appendClientLog(newLog);
    }
  };

  const clearLogs = () => {
    clearClientLogs();
    setLogs([]);
  };

  useEffect(() => {
    for (const toastObject of toastManager.toasts) {
      if (toastObject.type === 'loading') continue;
      if (logs.some((log) => log.id === toastObject.id)) continue;
      toastLog(toastObject);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [toastManager]);

  return (
    <LoggingContext.Provider value={{ logs, clientLog, clearLogs }}>
      {children}
    </LoggingContext.Provider>
  );
};

export const useLogging = () => {
  const context = use(LoggingContext);

  if (context === undefined) {
    throw new Error('useLogging must be used within a LoggingProvider');
  }

  return context;
};
