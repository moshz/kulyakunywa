// Test script to verify customer access works after applying the fix
// Run this in the browser console on a customer page

async function testCustomerAccess() {
  console.log('Testing customer access...');
  
  // Test 1: Check if we can read tenants
  try {
    const { data: tenants, error: tenantsError } = await supabase
      .from('tenants')
      .select('id, name, slug')
      .limit(1);
    
    if (tenantsError) {
      console.error('❌ Cannot read tenants:', tenantsError.message);
    } else {
      console.log('✅ Can read tenants:', tenants?.length || 0, 'found');
    }
  } catch (e) {
    console.error('❌ Tenants test failed:', e.message);
  }

  // Test 2: Check if we can read bar_tables
  try {
    const { data: tables, error: tablesError } = await supabase
      .from('bar_tables')
      .select('id, number, status')
      .limit(1);
    
    if (tablesError) {
      console.error('❌ Cannot read bar_tables:', tablesError.message);
    } else {
      console.log('✅ Can read bar_tables:', tables?.length || 0, 'found');
    }
  } catch (e) {
    console.error('❌ Tables test failed:', e.message);
  }

  // Test 3: Check if we can read drinks
  try {
    const { data: drinks, error: drinksError } = await supabase
      .from('drinks')
      .select('id, name, available')
      .eq('available', true)
      .limit(1);
    
    if (drinksError) {
      console.error('❌ Cannot read drinks:', drinksError.message);
    } else {
      console.log('✅ Can read drinks:', drinks?.length || 0, 'found');
    }
  } catch (e) {
    console.error('❌ Drinks test failed:', e.message);
  }

  // Test 4: Check if we can read venue_profiles
  try {
    const { data: profiles, error: profilesError } = await supabase
      .from('venue_profiles')
      .select('id, tenant_id')
      .limit(1);
    
    if (profilesError) {
      console.error('❌ Cannot read venue_profiles:', profilesError.message);
    } else {
      console.log('✅ Can read venue_profiles:', profiles?.length || 0, 'found');
    }
  } catch (e) {
    console.error('❌ Venue profiles test failed:', e.message);
  }

  console.log('Customer access test completed!');
}

// Run the test
testCustomerAccess();