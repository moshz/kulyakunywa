import { supabase } from '@/utils/supabase';
import { PurchaseOrder, PurchaseOrderItem } from '@/types/inventory';

export class PurchasesService {
  static async getOrders(tenantId: string): Promise<PurchaseOrder[]> {
    const { data, error } = await supabase
      .from('purchase_orders')
      .select('*, items:purchase_order_items(*)')
      .eq('tenant_id', tenantId)
      .order('created_at', { ascending: false });

    if (error) throw new Error(`Failed to fetch orders: ${error.message}`);
    return (data || []).map(this.mapRow);
  }

  static async createOrder(
    tenantId: string,
    input: {
      supplierId: string;
      items: { stockItemId: string; name: string; quantity: number; unitCost: number }[];
      notes?: string;
    }
  ): Promise<PurchaseOrder> {
    const total = input.items.reduce((s, i) => s + i.quantity * i.unitCost, 0);

    const { data: order, error: orderErr } = await supabase
      .from('purchase_orders')
      .insert({
        tenant_id: tenantId,
        supplier_id: input.supplierId,
        status: 'draft',
        notes: input.notes || null,
        total,
      })
      .select()
      .single();

    if (orderErr) throw new Error(`Failed to create order: ${orderErr.message}`);

    const items = input.items.map((i) => ({
      purchase_order_id: order.id,
      stock_item_id: i.stockItemId,
      name: i.name,
      quantity: i.quantity,
      unit_cost: i.unitCost,
      total: i.quantity * i.unitCost,
    }));

    const { error: itemsErr } = await supabase
      .from('purchase_order_items')
      .insert(items);

    if (itemsErr) throw new Error(`Failed to create order items: ${itemsErr.message}`);

    return { ...this.mapRow(order), items: items.map((i) => ({ stockItemId: i.stock_item_id, name: i.name, quantity: i.quantity, unitCost: i.unit_cost, total: i.total })) };
  }

  static async updateStatus(id: string, status: PurchaseOrder['status']): Promise<void> {
    const { error } = await supabase
      .from('purchase_orders')
      .update({ status, updated_at: new Date().toISOString() })
      .eq('id', id);

    if (error) throw new Error(`Failed to update order status: ${error.message}`);
  }

  static async receiveOrder(tenantId: string, id: string): Promise<void> {
    const { data: order, error: fetchErr } = await supabase
      .from('purchase_orders')
      .select('*, items:purchase_order_items(*)')
      .eq('id', id)
      .single();

    if (fetchErr) throw new Error(`Failed to fetch order: ${fetchErr.message}`);
    if (order.status !== 'sent' && order.status !== 'draft') throw new Error('Order is not receivable');

    for (const item of order.items) {
      const qty = item.quantity;
      const cost = item.unit_cost;

      await supabase.from('stock_movements').insert({
        tenant_id: tenantId,
        stock_item_id: item.stock_item_id,
        type: 'purchase_receipt',
        quantity: qty,
        unit_cost: cost,
        reference: `PO-${id.slice(0, 8)}`,
        note: `Received in PO`,
      });

      const { data: stockRow } = await supabase
        .from('stock_items')
        .select('current_stock')
        .eq('id', item.stock_item_id)
        .single();

      const newQty = (stockRow?.current_stock ?? 0) + qty;

      await supabase
        .from('stock_items')
        .update({ current_stock: newQty, cost_price: cost })
        .eq('id', item.stock_item_id);
    }

    await supabase
      .from('purchase_orders')
      .update({ status: 'received', updated_at: new Date().toISOString() })
      .eq('id', id);
  }

  static async deleteOrder(id: string): Promise<void> {
    const { error } = await supabase.from('purchase_orders').delete().eq('id', id);
    if (error) throw new Error(`Failed to delete order: ${error.message}`);
  }

  private static mapRow(row: Record<string, unknown>): PurchaseOrder {
    return {
      id: row.id as string,
      tenantId: row.tenant_id as string,
      supplierId: row.supplier_id as string,
      status: row.status as PurchaseOrder['status'],
      items: ((row.items as Record<string, unknown>[]) || []).map((i: Record<string, unknown>) => ({
        stockItemId: i.stock_item_id as string,
        name: i.name as string,
        quantity: i.quantity as number,
        unitCost: i.unit_cost as number,
        total: i.total as number,
      })),
      total: row.total as number,
      notes: row.notes as string | undefined,
      createdAt: row.created_at as string,
      updatedAt: row.updated_at as string,
    };
  }
}
