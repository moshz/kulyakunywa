import { supabase } from '@/utils/supabase';
import { BarTable, Drink, HotelRoom } from '@/types/bar';
import { TablesService } from './tables';
import { RoomsService } from './rooms';
import { DrinksService } from './drinks';
import { CustomerUrlUtils } from '@/utils/customer-url';
import { VenueProfilesService } from './venue-profiles';
import type { VenueProfile } from '@/lib/print-thermal';

export type CustomerTenant = {
  id: string;
  name: string;
  slug: string;
  country_code: string;
  logo?: string;
  business_email?: string;
  phone?: string;
};

export class CustomerService {
  /**
   * Get tenant information by slug for customer-facing pages
   */
  static async getTenantBySlug(slug: string): Promise<CustomerTenant | null> {
    const { data, error } = await supabase
      .from('tenants')
      .select('id, name, slug, country_code, logo, business_email, phone')
      .eq('slug', slug)
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        return null; // Tenant not found
      }
      console.error('Error fetching tenant:', error);
      throw new Error(`Failed to fetch business: ${error.message}`);
    }

    return data;
  }

  /**
   * Get tenant information by id (from QR ?tenantId=).
   */
  static async getTenantById(id: string): Promise<CustomerTenant | null> {
    const { data, error } = await supabase
      .from('tenants')
      .select('id, name, slug, country_code, logo, business_email, phone')
      .eq('id', id)
      .single();

    if (error) {
      if (error.code === 'PGRST116') return null;
      console.error('Error fetching tenant by id:', error);
      throw new Error(`Failed to fetch business: ${error.message}`);
    }

    return data;
  }

  /**
   * Resolve tenant from QR URL (?tenant=slug and/or ?tenantId=uuid).
   */
  static async resolveTenant(): Promise<CustomerTenant | null> {
    const fromQuery = CustomerUrlUtils.getTenantFromQuery();
    const idFromQuery = CustomerUrlUtils.getTenantIdFromQuery();
    const storedId = CustomerUrlUtils.getStoredTenantId();

    const tryId = idFromQuery ?? fromQuery?.id ?? storedId;
    if (tryId) {
      const byId = await this.getTenantById(tryId);
      if (byId) {
        CustomerUrlUtils.storeTenantContext({ slug: byId.slug, id: byId.id });
        return byId;
      }
    }

    const slug =
      fromQuery?.slug ||
      CustomerUrlUtils.getTenantSlug();
    if (slug) {
      const bySlug = await this.getTenantBySlug(slug);
      if (bySlug) {
        CustomerUrlUtils.storeTenantContext({ slug: bySlug.slug, id: bySlug.id });
        return bySlug;
      }
    }

    return null;
  }

  /**
   * Get a specific table by ID with tenant validation for customers
   */
  static async getTableForCustomer(tenantId: string, tableId: string): Promise<BarTable | null> {
    return TablesService.getTable(tenantId, tableId);
  }

  /**
   * Get all tables for a tenant (for customer table selection)
   */
  static async getTablesForCustomer(tenantId: string): Promise<BarTable[]> {
    return TablesService.getTables(tenantId);
  }

  static async getRoomForCustomer(tenantId: string, roomId: string): Promise<HotelRoom | null> {
    return RoomsService.getRoom(tenantId, roomId);
  }

  static async getRoomsForCustomer(tenantId: string): Promise<HotelRoom[]> {
    return RoomsService.getRooms(tenantId);
  }

  /**
   * Get available drinks for a tenant (customer menu)
   */
  static async getDrinksForCustomer(tenantId: string): Promise<Drink[]> {
    const drinks = await DrinksService.getDrinks(tenantId);
    // Only return available drinks for customers
    return drinks.filter(drink => drink.available);
  }

  /**
   * Get venue profile for customer-facing features (mapped app shape).
   */
  static async getVenueProfile(tenantId: string, fallbackName = 'Bar'): Promise<VenueProfile> {
    return VenueProfilesService.getProfile(tenantId, fallbackName);
  }

  /**
   * Extract tenant slug from URL parameters with fallback strategies
   */
  static getTenantFromUrl(): string | null {
    return CustomerUrlUtils.getTenantSlug();
  }

  /**
   * Validate that a table belongs to the specified tenant
   */
  static async validateTableAccess(
    tenantSlug: string | null,
    tableId: string,
    tenantId?: string | null
  ): Promise<{ tenant: CustomerTenant; table: BarTable } | null> {
    try {
      let tenant: CustomerTenant | null = null;
      if (tenantId) tenant = await this.getTenantById(tenantId);
      if (!tenant && tenantSlug) tenant = await this.getTenantBySlug(tenantSlug);
      if (!tenant) tenant = await this.resolveTenant();
      if (!tenant) return null;

      const table = await this.getTableForCustomer(tenant.id, tableId);
      if (!table || table.tenantId !== tenant.id) return null;

      return { tenant, table };
    } catch (error) {
      console.error('Error validating table access:', error);
      return null;
    }
  }

  static async validateRoomAccess(
    tenantSlug: string | null,
    roomId: string,
    tenantId?: string | null
  ): Promise<{ tenant: CustomerTenant; room: HotelRoom } | null> {
    try {
      let tenant: CustomerTenant | null = null;
      if (tenantId) tenant = await this.getTenantById(tenantId);
      if (!tenant && tenantSlug) tenant = await this.getTenantBySlug(tenantSlug);
      if (!tenant) tenant = await this.resolveTenant();
      if (!tenant) return null;

      const room = await this.getRoomForCustomer(tenant.id, roomId);
      if (!room || room.tenantId !== tenant.id) return null;

      return { tenant, room };
    } catch (error) {
      console.error('Error validating room access:', error);
      return null;
    }
  }
}