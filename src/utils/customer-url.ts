/**
 * Utility functions for handling customer-facing URLs and tenant resolution
 */

export interface StoredTenantContext {
  slug: string;
  id?: string;
}

export class CustomerUrlUtils {
  private static readonly TENANT_SLUG_KEY = 'current-tenant-slug';
  private static readonly TENANT_ID_KEY = 'current-tenant-id';

  /**
   * Read tenant slug + id from the current URL (QR codes include both).
   */
  static getTenantFromQuery(): StoredTenantContext | null {
    if (typeof window === 'undefined') return null;

    const urlParams = new URLSearchParams(window.location.search);
    const slug = urlParams.get('tenant') ?? urlParams.get('tenantSlug');
    const id = urlParams.get('tenantId');

    if (slug || id) {
      const ctx: StoredTenantContext = { slug: slug ?? '', id: id ?? undefined };
      this.storeTenantContext(ctx);
      return ctx;
    }
    return null;
  }

  static getTenantIdFromQuery(): string | null {
    if (typeof window === 'undefined') return null;
    return new URLSearchParams(window.location.search).get('tenantId');
  }

  /**
   * Get tenant slug from current URL with multiple fallback strategies
   */
  static getTenantSlug(): string | null {
    if (typeof window === 'undefined') return null;

    const fromQuery = this.getTenantFromQuery();
    if (fromQuery?.slug) return fromQuery.slug;

    const stored = this.getStoredTenantSlug();
    if (stored) return stored;

    const subdomain = this.extractSubdomain();
    if (subdomain) {
      this.storeTenantSlug(subdomain);
      return subdomain;
    }

    return null;
  }

  static getTenantId(): string | null {
    if (typeof window === 'undefined') return null;
    const fromQuery = this.getTenantIdFromQuery();
    if (fromQuery) {
      this.storeTenantId(fromQuery);
      return fromQuery;
    }
    return this.getStoredTenantId();
  }

  /**
   * Store tenant slug in session storage for persistence
   */
  static storeTenantSlug(slug: string): void {
    this.storeTenantContext({ slug, id: this.getStoredTenantId() ?? undefined });
  }

  static storeTenantId(id: string): void {
    try {
      sessionStorage.setItem(this.TENANT_ID_KEY, id);
    } catch {
      // Ignore storage errors
    }
  }

  static storeTenantContext(ctx: StoredTenantContext): void {
    try {
      if (ctx.slug) sessionStorage.setItem(this.TENANT_SLUG_KEY, ctx.slug);
      if (ctx.id) sessionStorage.setItem(this.TENANT_ID_KEY, ctx.id);
    } catch {
      // Ignore storage errors
    }
  }

  /**
   * Get stored tenant slug from session storage
   */
  static getStoredTenantSlug(): string | null {
    try {
      return sessionStorage.getItem(this.TENANT_SLUG_KEY);
    } catch {
      return null;
    }
  }

  static getStoredTenantId(): string | null {
    try {
      return sessionStorage.getItem(this.TENANT_ID_KEY);
    } catch {
      return null;
    }
  }

  /**
   * Clear stored tenant slug
   */
  static clearStoredTenantSlug(): void {
    try {
      sessionStorage.removeItem(this.TENANT_SLUG_KEY);
      sessionStorage.removeItem(this.TENANT_ID_KEY);
    } catch {
      // Ignore storage errors
    }
  }

  /**
   * Extract tenant slug from subdomain
   */
  private static extractSubdomain(): string | null {
    const hostname = window.location.hostname;
    
    // Skip localhost and IP addresses
    if (hostname === 'localhost' || 
        hostname.startsWith('192.168') || 
        hostname.startsWith('127.0.0.1') ||
        hostname.startsWith('10.') ||
        /^\d+\.\d+\.\d+\.\d+$/.test(hostname)) {
      return null;
    }

    const parts = hostname.split('.');
    if (parts.length > 2) {
      const subdomain = parts[0];
      // Skip common subdomains
      if (subdomain !== 'www' && subdomain !== 'app' && subdomain !== 'api') {
        return subdomain;
      }
    }

    return null;
  }

  /**
   * Build URL with tenant parameter preserved
   */
  static buildUrlWithTenant(path: string, tenantSlug?: string, tenantId?: string): string {
    const slug = tenantSlug || this.getTenantSlug();
    const id = tenantId || this.getTenantId();
    if (slug || id) {
      const params = new URLSearchParams();
      if (slug) params.set('tenant', slug);
      if (id) params.set('tenantId', id);
      const separator = path.includes('?') ? '&' : '?';
      return `${path}${separator}${params.toString()}`;
    }
    return path;
  }

  /**
   * Get current URL search parameters as string
   */
  static getCurrentSearchParams(): string {
    return window.location.search;
  }

  /**
   * Validate if current URL has proper tenant context
   */
  static hasValidTenantContext(): boolean {
    return this.getTenantSlug() !== null || this.getTenantId() !== null;
  }
}