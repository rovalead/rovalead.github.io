/**
 * Mock handlers for simulating real network conditions:
 * - Latency (200-800ms default, or 3s if ?mock=slow)
 * - Forced error rejection if ?mock=error
 * - Simulated offline mode
 */

export interface MockDevSettings {
  isSimulatedOffline: boolean;
  forcedError: boolean;
  slowNetwork: boolean;
  emptyData: boolean;
}

const DEV_SETTINGS_KEY = 'rowalead_mock_dev_settings';

export function getMockDevSettings(): MockDevSettings {
  // Check URL search parameters first
  if (typeof window !== 'undefined') {
    const params = new URLSearchParams(window.location.search);
    const mockParam = params.get('mock');
    if (mockParam === 'error') {
      return { isSimulatedOffline: false, forcedError: true, slowNetwork: false, emptyData: false };
    }
    if (mockParam === 'slow') {
      return { isSimulatedOffline: false, forcedError: false, slowNetwork: true, emptyData: false };
    }
    if (mockParam === 'empty') {
      return { isSimulatedOffline: false, forcedError: false, slowNetwork: false, emptyData: true };
    }
  }

  try {
    const saved = localStorage.getItem(DEV_SETTINGS_KEY);
    if (saved) {
      return JSON.parse(saved);
    }
  } catch {
    // ignore
  }

  return {
    isSimulatedOffline: false,
    forcedError: false,
    slowNetwork: false,
    emptyData: false,
  };
}

export function saveMockDevSettings(settings: Partial<MockDevSettings>): MockDevSettings {
  const current = getMockDevSettings();
  const updated = { ...current, ...settings };
  try {
    localStorage.setItem(DEV_SETTINGS_KEY, JSON.stringify(updated));
  } catch {
    // ignore
  }
  return updated;
}

/**
 * Executes a mock API operation with realistic delay and error simulations.
 */
export async function mockFetch<T>(operation: () => T | Promise<T>): Promise<T> {
  const settings = getMockDevSettings();

  // 1. Simulated Offline
  if (settings.isSimulatedOffline || (typeof navigator !== 'undefined' && !navigator.onLine)) {
    throw new Error('NETWORK_OFFLINE: ارتباط اینترنت برقرار نیست.');
  }

  // 2. Simulated Forced Error
  if (settings.forcedError) {
    await delay(300);
    throw new Error('MOCK_FORCED_ERROR: خطای شبیه‌سازی‌شده سرور رخ داد.');
  }

  // 3. Delay
  const delayMs = settings.slowNetwork
    ? 3000
    : Math.floor(Math.random() * 400) + 200; // 200 - 600ms

  await delay(delayMs);

  return operation();
}

function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
