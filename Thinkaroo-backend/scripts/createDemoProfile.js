require('dotenv').config();
const { supabase } = require('../config/supabase');

async function createDemoProfile() {
  console.log('👤 Creating demo parent and child profiles...\n');

  try {
    // Step 1: List all auth users to find the demo user
    console.log('🔍 Looking for demo@thinkaroo.app user...');

    const { data: { users }, error: listError } = await supabase.auth.admin.listUsers();

    if (listError) {
      console.error('❌ Error listing users:', listError.message);
      process.exit(1);
    }

    const demoUser = users.find(u => u.email === 'demo@thinkaroo.app');

    if (!demoUser) {
      console.log('❌ Demo user not found!');
      console.log('\n📝 Please create the demo user first:');
      console.log('1. Go to Supabase Dashboard → Authentication → Users');
      console.log('2. Click "Add user"');
      console.log('3. Email: demo@thinkaroo.app');
      console.log('4. Password: demo@thinkaroo.app');
      console.log('5. Confirm email: Yes (enable)');
      console.log('6. Then run this script again\n');
      process.exit(1);
    }

    console.log(`✅ Found demo user: ${demoUser.id}`);

    // Step 2: Create parent profile
    console.log('\n👨 Creating parent profile...');

    // First check if parent already exists
    let { data: existingParent } = await supabase
      .from('parents')
      .select('*')
      .eq('auth_user_id', demoUser.id)
      .single();

    let parent;

    if (existingParent) {
      console.log(`✅ Parent profile already exists: ${existingParent.id}`);
      parent = existingParent;
    } else {
      // Create new parent profile
      const { data: newParent, error: parentError } = await supabase
        .from('parents')
        .insert({
          auth_user_id: demoUser.id,
          email: 'demo@thinkaroo.app',
          full_name: 'Demo Parent',
          subscription_tier: 'free',
        })
        .select()
        .single();

      if (parentError) {
        console.error('❌ Error creating parent:', parentError.message);
        process.exit(1);
      }

      console.log(`✅ Parent profile created: ${newParent.id}`);
      parent = newParent;
    }

    // Step 3: Create demo child profile
    console.log('\n👧 Creating child profile...');

    // Check if child already exists
    let { data: existingChild } = await supabase
      .from('child_profiles')
      .select('*')
      .eq('parent_id', parent.id)
      .eq('name', 'Demo Child')
      .single();

    let child;

    if (existingChild) {
      console.log(`✅ Child profile already exists: ${existingChild.id}`);
      child = existingChild;
    } else {
      // Create new child profile
      const { data: newChild, error: childError } = await supabase
        .from('child_profiles')
        .insert({
          parent_id: parent.id,
          name: 'Demo Child',
          age: 7,
          is_active: true,
        })
        .select()
        .single();

      if (childError) {
        console.error('❌ Error creating child:', childError.message);
        process.exit(1);
      }

      console.log(`✅ Child profile created: ${newChild.id}`);
      child = newChild;
    }
    console.log(`   Name: ${child.name}`);
    console.log(`   Age: ${child.age}`);

    console.log('\n✨ Demo profiles ready!');
    console.log('\n📝 Login credentials:');
    console.log('   Email: demo@thinkaroo.app');
    console.log('   Password: demo@thinkaroo.app');
    console.log(`   Child ID: ${child.id}\n`);

  } catch (error) {
    console.error('💥 Failed to create demo profile:', error);
    process.exit(1);
  }
}

// Run
createDemoProfile();
