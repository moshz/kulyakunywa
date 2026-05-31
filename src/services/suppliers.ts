import { supabase } from '@/utils/supabase';
import { Supplier } from '@/types/inventory';

export class SuppliersService {
  static async getSuppliers(tenantId: string): Promise<Supplier[]> {
    const { data, error } = await supabase
      .from('suppliers')
      .select('*')
      .eq('tenant_id', tenantId)
      .order('name');

    if (error) throw new Error(`Failed to fetch suppliers: ${error.message}`);
    return (data || []).map((r) => ({
      id: r.id,
      tenantId: r.tenant_id,
      name: r.name,
      contactPerson: r.contact_person,
      phone: r.phone,
      email: r.email,
      address: r.address,
      paymentTerms: r.payment_terms,
      isActive: r.is_active,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    }));
  }

  static async createSupplier(tenantId: string, input: {
    name: string;
    contactPerson?: string;
    phone?: string;
    email?: string;
    address?: string;
    paymentTerms?: string;
  }): Promise<Supplier> {
    const { data, error } = await supabase
      .from('suppliers')
      .insert({
        tenant_id: tenantId,
        name: input.name,
        contact_person: input.contactPerson || null,
        phone: input.phone || null,
        email: input.email || null,
        address: input.address || null,
        payment_terms: input.paymentTerms || null,
        is_active: true,
      })
      .select()
      .single();

    if (error) throw new Error(`Failed to create supplier: ${error.message}`);
    return {
      id: data.id,
      tenantId: data.tenant_id,
      name: data.name,
      contactPerson: data.contact_person,
      phone: data.phone,
      email: data.email,
      address: data.address,
      paymentTerms: data.payment_terms,
      isActive: data.is_active,
      createdAt: data.created_at,
      updatedAt: data.updated_at,
    };
  }

  static async updateSupplier(id: string, updates: Partial<{
    name: string;
    contactPerson: string;
    phone: string;
    email: string;
    address: string;
    paymentTerms: string;
    isActive: boolean;
  }>): Promise<void> {
    const db: Record<string, unknown> = {};
    if (updates.name !== undefined) db.name = updates.name;
    if (updates.contactPerson !== undefined) db.contact_person = updates.contactPerson;
    if (updates.phone !== undefined) db.phone = updates.phone;
    if (updates.email !== undefined) db.email = updates.email;
    if (updates.address !== undefined) db.address = updates.address;
    if (updates.paymentTerms !== undefined) db.payment_terms = updates.paymentTerms;
    if (updates.isActive !== undefined) db.is_active = updates.isActive;

    const { error } = await supabase.from('suppliers').update(db).eq('id', id);
    if (error) throw new Error(`Failed to update supplier: ${error.message}`);
  }

  static async deleteSupplier(id: string): Promise<void> {
    const { error } = await supabase.from('suppliers').delete().eq('id', id);
    if (error) throw new Error(`Failed to delete supplier: ${error.message}`);
  }
}
