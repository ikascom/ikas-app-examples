/** A store name is the subdomain in `https://<storeName>.myikas.com`: letters, digits and hyphens. */
export function isValidStoreName(storeName: string | undefined): storeName is string {
  return !!storeName && /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(storeName);
}
