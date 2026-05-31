/**
 * Migration utilities for transitioning from localStorage to database
 * This helps preserve existing data during the transition period
 */

import { BarTable, Drink } from '@/types/bar';
import { TablesService } from '@/services/tables';
import { DrinksService } from '@/services/drinks';

const LS_PREFIX = "bar-os:";

/**
 * Get localStorage data for a specific tenant
 */
function getLocalStorageData<T>(tenantId: string, key: string): T | null {
  if (typeof window === 'undefined') return null;
  
  try {
    const fullKey = `${LS_PREFIX}${tenantId}:${key}`;
    const raw = localStorage.getItem(fullKey);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

/**
 * Migrate tables from localStorage to database
 */
export async function migrateTablesToDatabase(tenantId: string): Promise<void> {
  try {
    const localTables = getLocalStorageData<BarTable[]>(tenantId, 'tables');
    
    if (!localTables || localTables.length === 0) {
      console.log('No local tables to migrate');
      return;
    }

    console.log(`Migrating ${localTables.length} tables to database...`);

    // Check if tables already exist in database
    const existingTables = await TablesService.getTables(tenantId);
    
    if (existingTables.length > 0) {
      console.log('Tables already exist in database, skipping migration');
      return;
    }

    // Migrate each table
    for (const table of localTables) {
      try {
        await TablesService.createTable(tenantId, {
          number: table.number,
          label: table.label,
          seats: table.seats,
          status: table.status,
          zone: table.zone,
          x: table.x,
          y: table.y,
          width: table.width,
          height: table.height,
          rotation: table.rotation,
          shape: table.shape,
        });
      } catch (error) {
        console.error(`Failed to migrate table ${table.number}:`, error);
      }
    }

    console.log('Tables migration completed');
  } catch (error) {
    console.error('Tables migration failed:', error);
  }
}

/**
 * Migrate drinks from localStorage to database
 */
export async function migrateDrinksToDatabase(tenantId: string): Promise<void> {
  try {
    const localDrinks = getLocalStorageData<Drink[]>(tenantId, 'drinks');
    
    if (!localDrinks || localDrinks.length === 0) {
      console.log('No local drinks to migrate');
      return;
    }

    console.log(`Migrating ${localDrinks.length} drinks to database...`);

    // Check if drinks already exist in database
    const existingDrinks = await DrinksService.getDrinks(tenantId);
    
    if (existingDrinks.length > 0) {
      console.log('Drinks already exist in database, skipping migration');
      return;
    }

    // Migrate drinks in batches
    const drinksToMigrate = localDrinks.map(drink => ({
      name: drink.name,
      category: drink.category,
      price: drink.price,
      costPrice: drink.costPrice,
      description: drink.description,
      image: drink.image,
      abv: drink.abv,
      available: drink.available,
      popular: drink.popular,
      prepTime: drink.prepTime,
      ingredients: drink.ingredients,
      allergens: drink.allergens,
    }));

    await DrinksService.importDrinks(tenantId, drinksToMigrate);

    console.log('Drinks migration completed');
  } catch (error) {
    console.error('Drinks migration failed:', error);
  }
}

/**
 * Run complete migration for a tenant
 */
export async function migrateAllData(tenantId: string): Promise<void> {
  console.log(`Starting data migration for tenant: ${tenantId}`);
  
  try {
    await Promise.all([
      migrateTablesToDatabase(tenantId),
      migrateDrinksToDatabase(tenantId),
    ]);
    
    console.log('All data migration completed successfully');
  } catch (error) {
    console.error('Data migration failed:', error);
    throw error;
  }
}

/**
 * Clear localStorage data after successful migration
 */
export function clearLocalStorageData(tenantId: string): void {
  if (typeof window === 'undefined') return;
  
  const keysToRemove = ['tables', 'drinks', 'tabs', 'orders', 'serviceRequests'];
  
  keysToRemove.forEach(key => {
    const fullKey = `${LS_PREFIX}${tenantId}:${key}`;
    localStorage.removeItem(fullKey);
  });
  
  console.log('Local storage data cleared for tenant:', tenantId);
}