import { supabase } from '@/utils/supabase';
import { Drink, DrinkCategory } from '@/types/bar';

export interface DatabaseDrink {
  id: string;
  tenant_id: string;
  branch_id?: string;
  name: string;
  category: DrinkCategory;
  price: number;
  cost_price?: number | null;
  description?: string;
  image?: string;
  abv?: number;
  available: boolean;
  popular: boolean;
  prep_time?: number;
  photo_url?: string;
  ingredients?: string;
  allergens?: string[];
  unit?: string;
  current_stock?: number;
  min_stock?: number;
  sku?: string;
  created_at: string;
}

export class DrinksService {
  static async getDrinks(tenantId: string, branchId?: string): Promise<Drink[]> {
    let query = supabase
      .from('drinks')
      .select('*')
      .eq('tenant_id', tenantId)
      .order('category')
      .order('name');

    if (branchId) {
      query = query.eq('branch_id', branchId);
    }

    const { data, error } = await query;

    if (error) {
      console.error('Error fetching drinks:', error);
      throw new Error(`Failed to fetch drinks: ${error.message}`);
    }

    return (data || []).map(this.mapDatabaseToDrink);
  }

  static async createDrink(
    tenantId: string,
    drink: Omit<Drink, 'id'>,
    branchId?: string
  ): Promise<Drink> {
    const { data, error } = await supabase
      .from('drinks')
      .insert({
        tenant_id: tenantId,
        branch_id: branchId,
        name: drink.name,
        category: drink.category,
        price: drink.price,
        cost_price: drink.costPrice,
        description: drink.description,
        image: drink.image,
        abv: drink.abv,
        available: drink.available,
        popular: drink.popular,
        prep_time: drink.prepTime,
        ingredients: drink.ingredients,
        allergens: drink.allergens,
        unit: drink.unit || null,
        current_stock: drink.currentStock ?? 0,
        min_stock: drink.minStock ?? 0,
        sku: drink.sku || null,
      })
      .select()
      .single();

    if (error) {
      console.error('Error creating drink:', error);
      throw new Error(`Failed to create drink: ${error.message}`);
    }

    return this.mapDatabaseToDrink(data);
  }

  static async updateDrink(
    tenantId: string,
    drinkId: string,
    updates: Partial<Drink>
  ): Promise<Drink> {
    const db: Record<string, unknown> = {};
    if (updates.name !== undefined) db.name = updates.name;
    if (updates.category !== undefined) db.category = updates.category;
    if (updates.price !== undefined) db.price = updates.price;
    if (updates.description !== undefined) db.description = updates.description;
    if (updates.image !== undefined) db.image = updates.image;
    if (updates.abv !== undefined) db.abv = updates.abv;
    if (updates.available !== undefined) db.available = updates.available;
    if (updates.popular !== undefined) db.popular = updates.popular;
    if (updates.prepTime !== undefined) db.prep_time = updates.prepTime;
    if (updates.ingredients !== undefined) db.ingredients = updates.ingredients;
    if (updates.allergens !== undefined) db.allergens = updates.allergens;
    if ("costPrice" in updates) db.cost_price = updates.costPrice == null ? null : updates.costPrice;
    if ("unit" in updates) db.unit = updates.unit || null;
    if ("currentStock" in updates) db.current_stock = updates.currentStock ?? 0;
    if ("minStock" in updates) db.min_stock = updates.minStock ?? 0;
    if ("sku" in updates) db.sku = updates.sku || null;

    const { data, error } = await supabase
      .from('drinks')
      .update(db)
      .eq('id', drinkId)
      .eq('tenant_id', tenantId)
      .select()
      .single();

    if (error) {
      console.error('Error updating drink:', error);
      throw new Error(`Failed to update drink: ${error.message}`);
    }

    return this.mapDatabaseToDrink(data);
  }

  static async deleteDrink(tenantId: string, drinkId: string): Promise<void> {
    const { error } = await supabase
      .from('drinks')
      .delete()
      .eq('id', drinkId)
      .eq('tenant_id', tenantId);

    if (error) {
      console.error('Error deleting drink:', error);
      throw new Error(`Failed to delete drink: ${error.message}`);
    }
  }

  static async getDrink(tenantId: string, drinkId: string): Promise<Drink | null> {
    const { data, error } = await supabase
      .from('drinks')
      .select('*')
      .eq('id', drinkId)
      .eq('tenant_id', tenantId)
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        return null;
      }
      console.error('Error fetching drink:', error);
      throw new Error(`Failed to fetch drink: ${error.message}`);
    }

    return this.mapDatabaseToDrink(data);
  }

  static async importDrinks(
    tenantId: string,
    drinks: Omit<Drink, 'id'>[],
    branchId?: string
  ): Promise<Drink[]> {
    const drinksToInsert = drinks.map(drink => ({
      tenant_id: tenantId,
      branch_id: branchId,
      name: drink.name,
      category: drink.category,
      price: drink.price,
      cost_price: drink.costPrice,
      description: drink.description,
      image: drink.image,
      abv: drink.abv,
      available: drink.available,
      popular: drink.popular,
      prep_time: drink.prepTime,
      ingredients: drink.ingredients,
      allergens: drink.allergens,
      unit: drink.unit || null,
      current_stock: drink.currentStock ?? 0,
      min_stock: drink.minStock ?? 0,
      sku: drink.sku || null,
    }));

    const { data, error } = await supabase
      .from('drinks')
      .insert(drinksToInsert)
      .select();

    if (error) {
      console.error('Error importing drinks:', error);
      throw new Error(`Failed to import drinks: ${error.message}`);
    }

    return (data || []).map(this.mapDatabaseToDrink);
  }

  private static mapDatabaseToDrink(dbDrink: DatabaseDrink): Drink {
    return {
      id: dbDrink.id,
      name: dbDrink.name,
      category: dbDrink.category,
      price: dbDrink.price,
      costPrice: dbDrink.cost_price != null ? Number(dbDrink.cost_price) : undefined,
      description: dbDrink.description ?? '',
      image: dbDrink.image ?? '',
      abv: dbDrink.abv,
      available: dbDrink.available,
      popular: dbDrink.popular,
      prepTime: dbDrink.prep_time,
      ingredients: dbDrink.ingredients,
      allergens: dbDrink.allergens,
      unit: dbDrink.unit,
      currentStock: dbDrink.current_stock ?? 0,
      minStock: dbDrink.min_stock ?? 0,
      sku: dbDrink.sku,
    };
  }
}
