import axios from 'axios';
import { authSession } from '../auth/session.js';

export function createApiClient(baseURL, store = authSession) {
  const api = axios.create({ baseURL, timeout: 15000 });
  // While a refresh is running every 401 waits for this one promise.
  let refreshPromise = null;

  function refreshTokens() {
    if (!refreshPromise) {
      const { session, version } = store.getSnapshot();
      refreshPromise = api.patch('/Account/RefreshToken', { token: session.token, refreshToken: session.refreshToken }, { publicAuth: true })
        .then(response => {
          const data = response.data;
          if (data?.success !== true || typeof data.token !== 'string' || typeof data.refreshToken !== 'string') {
            throw new Error('Unable to refresh the session.');
          }
          store.updateTokens(data.token, data.refreshToken, version);
        })
        .catch(error => {
          // A failed refresh ends the session, the same as an expired token did before.
          store.handleHttpError(401, version);
          throw error;
        })
        .finally(() => {
          refreshPromise = null;
        });
    }
    return refreshPromise;
  }

  function prepareRequest(config) {
    const session = store.getValidSession();
    config.sessionVersion = store.getSnapshot().version;

    // Never send this API's token to another origin or outside its base path.
    let baseAddress = baseURL;
    if (!baseAddress.endsWith('/')) {
      baseAddress += '/';
    }
    const base = new URL(baseAddress);
    const target = new URL(api.getUri(config), base);
    if (target.origin !== base.origin || !target.pathname.startsWith(base.pathname)) {
      throw new Error('API URL is outside the configured API.');
    }

    if (session && !config.publicAuth) {
      config.headers.set('Authorization', `Bearer ${session.token}`);
    } else {
      config.headers.delete('Authorization');
    }
    return config;
  }

  async function handleResponseError(error) {
    const config = error.config;
    if (config?.publicAuth) {
      return Promise.reject(error);
    }

    const { session, version } = store.getSnapshot();
    const canRefresh = error.response?.status === 401 && !config?._retried &&
      session?.refreshToken && config?.sessionVersion === version;
    if (canRefresh) {
      // Retry the request only once, with the new token.
      config._retried = true;
      try {
        if (refreshPromise) {
          await refreshPromise;
        } else if (config.headers.get('Authorization') === `Bearer ${session.token}`) {
          await refreshTokens();
        }
      } catch {
        return Promise.reject(error);
      }
      return api(config);
    }

    store.handleHttpError(error.response?.status, config?.sessionVersion);
    return Promise.reject(error);
  }

  api.interceptors.request.use(prepareRequest);
  api.interceptors.response.use(response => response, handleResponseError);
  // When the token expires, the session store asks the client to refresh it.
  store.setRefreshHandler?.(() => refreshTokens().catch(() => {}));
  return api;
}

export const api = createApiClient(import.meta.env?.VITE_BASE_URL || '');
