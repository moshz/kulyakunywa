import { supabase } from '@/utils/supabase';
import { StockItem, StockMovement, type StockCategory, type StockUnit } from '@/types/inventory';

export class InventoryService {
  static async getItems(tenantId: string): Promise<StockItem[]> {
    const { data, error } = await supabase
      .from('stock_items')
      .select('*')
      .eq('tenant_id', tenantId)
      .order('name');

    if (error) throw new Error(`Failed to fetch stock items: ${error.message}`);
    return (data || []).map(this.mapRowToItem);
  }

  static async createItem(tenantId: string, item: {
    name: string;
    category: StockCategory;
    unit: StockUnit;
    currentStock: number;
    minStock: number;
    costPrice: number;
    price?: number;
    sku?: string;
    supplierId?: string;
    image?: string;
    description?: string;
    abv?: number;
    popular?: boolean;
    availableForSale?: boolean;
    menuCategory?: string;
    drinkId?: string;
  }): Promise<StockItem> {
    const { data, error } = await supabase
      .from('stock_items')
      .insert({
        tenant_id: tenantId,
        name: item.name,
        category: item.category,
        unit: item.unit,
        current_stock: item.currentStock,
        min_stock: item.minStock,
        cost_price: item.costPrice,
        price: item.price ?? null,
        sku: item.sku || null,
        supplier_id: item.supplierId || null,
        image: item.image ?? null,
        description: item.description ?? null,
        abv: item.abv ?? 0,
        popular: item.popular ?? false,
        available_for_sale: item.availableForSale ?? false,
        menu_category: item.menuCategory ?? null,
        drink_id: item.drinkId ?? null,
        is_active: true,
      })
      .select()
      .single();

    if (error) throw new Error(`Failed to create stock item: ${error.message}`);
    return this.mapRowToItem(data);
  }

  static async updateItem(id: string, updates: Partial<{
    name: string;
    category: StockCategory;
    unit: StockUnit;
    currentStock: number;
    minStock: number;
    costPrice: number;
    price: number;
    sku: string;
    supplierId: string;
    isActive: boolean;
    image: string;
    description: string;
    abv: number;
    popular: boolean;
    availableForSale: boolean;
    menuCategory: string;
    drinkId: string;
  }>): Promise<void> {
    const db: Record<string, unknown> = {};
    if (updates.name !== undefined) db.name = updates.name;
    if (updates.category !== undefined) db.category = updates.category;
    if (updates.unit !== undefined) db.unit = updates.unit;
    if (updates.currentStock !== undefined) db.current_stock = updates.currentStock;
    if (updates.minStock !== undefined) db.min_stock = updates.minStock;
    if (updates.costPrice !== undefined) db.cost_price = updates.costPrice;
    if (updates.price !== undefined) db.price = updates.price;
    if (updates.sku !== undefined) db.sku = updates.sku;
    if (updates.supplierId !== undefined) db.supplier_id = updates.supplierId;
    if (updates.isActive !== undefined) db.is_active = updates.isActive;
    if (updates.image !== undefined) db.image = updates.image;
    if (updates.description !== undefined) db.description = updates.description;
    if (updates.abv !== undefined) db.abv = updates.abv;
    if (updates.popular !== undefined) db.popular = updates.popular;
    if (updates.availableForSale !== undefined) db.available_for_sale = updates.availableForSale;
    if (updates.menuCategory !== undefined) db.menu_category = updates.menuCategory;
    if (updates.drinkId !== undefined) db.drink_id = updates.drinkId;

    const { error } = await supabase
      .from('stock_items')
      .update(db)
      .eq('id', id);

    if (error) throw new Error(`Failed to update stock item: ${error.message}`);
  }

  static async deleteItem(id: string): Promise<void> {
    const { error } = await supabase.from('stock_items').delete().eq('id', id);
    if (error) throw new Error(`Failed to delete stock item: ${error.message}`);
  }

  static async adjustStock(id: string, newQuantity: number, tenantId: string): Promise<void> {
    const { error } = await supabase
      .from('stock_items')
      .update({ current_stock: newQuantity })
      .eq('id', id)
      .eq('tenant_id', tenantId);

    if (error) throw new Error(`Failed to adjust stock: ${error.message}`);
  }

  static async getMovements(tenantId: string, stockItemId?: string): Promise<StockMovement[]> {
    let query = supabase
      .from('stock_movements')
      .select('*')
      .eq('tenant_id', tenantId)
      .order('created_at', { ascending: false });

    if (stockItemId) query = query.eq('stock_item_id', stockItemId);

    const { data, error } = await query;
    if (error) throw new Error(`Failed to fetch movements: ${error.message}`);
    return (data || []).map((r) => ({
      id: r.id,
      tenantId: r.tenant_id,
      stockItemId: r.stock_item_id,
      type: r.type,
      quantity: r.quantity,
      unitCost: r.unit_cost,
      reference: r.reference,
      note: r.note,
      createdAt: r.created_at,
      createdBy: r.created_by,
    }));
  }

  static async recordMovement(tenantId: string, input: {
    stockItemId: string;
    type: StockMovement['type'];
    quantity: number;
    unitCost: number;
    reference?: string;
    note?: string;
  }): Promise<void> {
    const { error } = await supabase
      .from('stock_movements')
      .insert({
        tenant_id: tenantId,
        stock_item_id: input.stockItemId,
        type: input.type,
        quantity: input.quantity,
        unit_cost: input.unitCost,
        reference: input.reference || null,
        note: input.note || null,
      });

    if (error) throw new Error(`Failed to record movement: ${error.message}`);
  }

  static async getLowStockItems(tenantId: string): Promise<StockItem[]> {
    const items = await this.getItems(tenantId);
    return items.filter((i) => i.currentStock <= i.minStock && i.isActive);
  }

  private static mapRowToItem(row: Record<string, unknown>): StockItem {
    return {
      id: row.id as string,
      tenantId: row.tenant_id as string,
      name: row.name as string,
      category: row.category as StockCategory,
      unit: row.unit as StockUnit,
      currentStock: row.current_stock as number,
      minStock: row.min_stock as number,
      costPrice: row.cost_price as number,
      price: (row.price as number) ?? undefined,
      sku: row.sku as string | undefined,
      supplierId: row.supplier_id as string | undefined,
      isActive: row.is_active as boolean,
      image: row.image as string | undefined,
      description: row.description as string | undefined,
      abv: row.abv as number | undefined,
      popular: row.popular as boolean | undefined,
      availableForSale: row.available_for_sale as boolean | undefined,
      menuCategory: row.menu_category as string | undefined,
      drinkId: row.drink_id as string | undefined,
      createdAt: row.created_at as string,
      updatedAt: row.updated_at as string,
    };
  }
}
