export const defaultDevDatabaseUrl = 'http://127.0.0.1:8080';

export function isLocalDatabaseUrl(url: string) {
  return /^(?:file:.+|:memory:|http:\/\/(?:localhost|127\.0\.0\.1|sqld)(?::\d+)?\/?)$/i.test(url);
}
