// Test script to verify real-time table updates work correctly
// Run this in the browser console on the Tables page

async function testRealtimeTableUpdates() {
  console.log('🧪 Testing real-time table updates...');
  
  // Test 1: Check if we can listen to table changes
  try {
    const tenantId = 'your-tenant-id'; // Replace with actual tenant ID
    
    console.log('📡 Setting up real-time subscription...');
    
    const unsubscribe = supabase
      .channel(`test-tables-${tenantId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'bar_tables',
          filter: `tenant_id=eq.${tenantId}`,
        },
        (payload) => {
          console.log('🔄 Real-time table update received:', payload);
          
          const { eventType, new: newRecord, old: oldRecord } = payload;
          
          switch (eventType) {
            case 'INSERT':
              console.log('✅ Table created:', newRecord);
              break;
            case 'UPDATE':
              console.log('🔄 Table updated:', {
                old: oldRecord,
                new: newRecord,
                changes: Object.keys(newRecord).filter(key => 
                  JSON.stringify(oldRecord[key]) !== JSON.stringify(newRecord[key])
                )
              });
              break;
            case 'DELETE':
              console.log('❌ Table deleted:', oldRecord);
              break;
          }
        }
      )
      .subscribe((status) => {
        console.log('📡 Subscription status:', status);
      });
    
    console.log('✅ Real-time subscription set up successfully');
    console.log('💡 Now try updating a table status in another tab to see real-time updates');
    console.log('💡 Run unsubscribe() to stop listening');
    
    // Make unsubscribe available globally for testing
    window.unsubscribe = () => {
      supabase.removeChannel(unsubscribe);
      console.log('🔇 Unsubscribed from real-time updates');
    };
    
  } catch (error) {
    console.error('❌ Failed to set up real-time subscription:', error);
  }
}

// Test 2: Simulate table status update
async function testTableStatusUpdate() {
  console.log('🧪 Testing table status update...');
  
  try {
    // Get first table
    const { data: tables, error } = await supabase
      .from('bar_tables')
      .select('*')
      .limit(1);
    
    if (error) throw error;
    if (!tables || tables.length === 0) {
      console.log('❌ No tables found to test with');
      return;
    }
    
    const table = tables[0];
    console.log('📋 Testing with table:', table);
    
    // Toggle status
    const newStatus = table.status === 'available' ? 'occupied' : 'available';
    
    console.log(`🔄 Updating table ${table.number} status from ${table.status} to ${newStatus}...`);
    
    const { data: updated, error: updateError } = await supabase
      .from('bar_tables')
      .update({ status: newStatus })
      .eq('id', table.id)
      .eq('tenant_id', table.tenant_id)
      .select()
      .single();
    
    if (updateError) throw updateError;
    
    console.log('✅ Table status updated successfully:', updated);
    console.log('💡 Check if the real-time subscription received this update');
    
  } catch (error) {
    console.error('❌ Failed to update table status:', error);
  }
}

// Run the test
console.log('🚀 Starting real-time table tests...');
console.log('💡 Available functions:');
console.log('  - testRealtimeTableUpdates() - Set up real-time listening');
console.log('  - testTableStatusUpdate() - Test status update');

// Auto-start the real-time test
testRealtimeTableUpdates();