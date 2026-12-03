import ErrorPage from './ErrorPage.jsx';

export default function PageLoadError() {
  return <ErrorPage title="Unable to load this page" message="Check your connection, then reload the page to try again."
    onRetry={() => window.location.reload()} />;
}
