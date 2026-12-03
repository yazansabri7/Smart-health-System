import axios from 'axios';
import { authSession } from '../auth/session.js';
import { AuthError } from '../auth/jwt.js';

export function createApiClient(baseURL, store = authSession) {
  const api = axios.create({ baseURL, timeout: 15000 });
  // While a refresh is running every 401 waits for this one promise.
  let refreshPromise = null;
  let refreshVersion;

  function refreshTokens() {
    const { session, version } = store.getSnapshot();
    if (!session) return Promise.reject(new AuthError('cancelled'));
    if (!refreshPromise || refreshVersion !== version) {
      refreshVersion = version;
      const request = api.patch('/Account/RefreshToken', { token: session.token, refreshToken: session.refreshToken }, { publicAuth: true, sessionVersion: version })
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
          if (refreshPromise === request) refreshPromise = null;
        });
      refreshPromise = request;
    }
    return refreshPromise;
  }

  function prepareRequest(config) {
    const session = store.getValidSession();
    const version = store.getSnapshot().version;
    if (config.sessionVersion !== undefined && config.sessionVersion !== version) {
      throw new AuthError('cancelled', 'Your session has changed. Please sign in again.');
    }
    config.sessionVersion = version;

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
        if (refreshPromise && refreshVersion === version) {
          await refreshPromise;
        } else if (config.headers.get('Authorization') === `Bearer ${session.token}`) {
          await refreshTokens();
        }
      } catch {
        return Promise.reject(error);
      }
      if (store.getSnapshot().version !== version) {
        return Promise.reject(new AuthError('cancelled', 'Your session has changed. Please sign in again.'));
      }
      return api(config);
    }

    store.handleHttpError(error.response?.status, config?.sessionVersion);
    return Promise.reject(error);
  }

  // Capture the initiating account before another login can run on the next tick.
  api.interceptors.request.use(prepareRequest, error => { throw error; }, { synchronous: true });
  api.interceptors.response.use(response => {
    if (response.config.sessionVersion !== store.getSnapshot().version) {
      throw new AuthError('cancelled', 'Your session has changed. Please sign in again.');
    }
    return response;
  }, handleResponseError);
  // When the token expires, the session store asks the client to refresh it.
  store.setRefreshHandler?.(() => refreshTokens().catch(() => {}));
  return api;
}

export const api = createApiClient(import.meta.env?.VITE_BASE_URL || '');
