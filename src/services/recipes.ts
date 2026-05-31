import { supabase } from '@/utils/supabase';
import { DrinkRecipe } from '@/types/inventory';

export class RecipesService {
  static async getRecipes(tenantId: string): Promise<DrinkRecipe[]> {
    const { data, error } = await supabase
      .from('drink_recipes')
      .select('*')
      .eq('tenant_id', tenantId)
      .order('created_at');

    if (error) throw new Error(`Failed to fetch recipes: ${error.message}`);
    return (data || []).map((r) => ({
      id: r.id,
      tenantId: r.tenant_id,
      drinkId: r.drink_id,
      stockItemId: r.stock_item_id,
      quantity: r.quantity,
      wastePercent: r.waste_percent,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    }));
  }

  static async getRecipesForDrink(tenantId: string, drinkId: string): Promise<DrinkRecipe[]> {
    const { data, error } = await supabase
      .from('drink_recipes')
      .select('*')
      .eq('tenant_id', tenantId)
      .eq('drink_id', drinkId);

    if (error) throw new Error(`Failed to fetch recipes for drink: ${error.message}`);
    return (data || []).map((r) => ({
      id: r.id,
      tenantId: r.tenant_id,
      drinkId: r.drink_id,
      stockItemId: r.stock_item_id,
      quantity: r.quantity,
      wastePercent: r.waste_percent,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    }));
  }

  static async upsertRecipe(tenantId: string, recipe: {
    drinkId: string;
    stockItemId: string;
    quantity: number;
    wastePercent?: number;
  }): Promise<DrinkRecipe> {
    const { data, error } = await supabase
      .from('drink_recipes')
      .upsert({
        tenant_id: tenantId,
        drink_id: recipe.drinkId,
        stock_item_id: recipe.stockItemId,
        quantity: recipe.quantity,
        waste_percent: recipe.wastePercent ?? 0,
      }, {
        onConflict: 'tenant_id,drink_id,stock_item_id',
      })
      .select()
      .single();

    if (error) throw new Error(`Failed to save recipe: ${error.message}`);
    return {
      id: data.id,
      tenantId: data.tenant_id,
      drinkId: data.drink_id,
      stockItemId: data.stock_item_id,
      quantity: data.quantity,
      wastePercent: data.waste_percent,
      createdAt: data.created_at,
      updatedAt: data.updated_at,
    };
  }

  static async removeRecipe(id: string): Promise<void> {
    const { error } = await supabase.from('drink_recipes').delete().eq('id', id);
    if (error) throw new Error(`Failed to remove recipe: ${error.message}`);
  }

  static async removeRecipesForDrink(tenantId: string, drinkId: string): Promise<void> {
    const { error } = await supabase
      .from('drink_recipes')
      .delete()
      .eq('tenant_id', tenantId)
      .eq('drink_id', drinkId);

    if (error) throw new Error(`Failed to remove recipes: ${error.message}`);
  }
}
