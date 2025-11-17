require('dotenv').config();
const { supabase } = require('../config/supabase');
const { stories } = require('../data/challenges');
const path = require('path');

async function migrateData() {
  console.log('🚀 Starting migration to Supabase...\n');

  try {
    // Step 1: Migrate Stories
    console.log('📚 Migrating stories...');
    for (const story of stories) {
      const { data, error } = await supabase
        .from('stories')
        .upsert(
          {
            id: story.id,
            title: story.title,
            summary: story.summary,
            theme: story.theme,
            duration: story.duration,
            goal: story.goal,
            moral: story.moral,
            narrative_text: story.narrative?.text || null,
            // Audio URL points to your Express server
            audio_url: story.id === 'lost-chariot-wheel'
              ? `http://localhost:3000/api/stories/${story.id}/audio`
              : null,
            // Cues data will be loaded from file system when available
            cues_data: null,
            is_published: true,
            display_order: stories.indexOf(story),
          },
          { onConflict: 'id' }
        )
        .select();

      if (error) {
        console.error(`❌ Error migrating story ${story.id}:`, error.message);
      } else {
        console.log(`✅ Migrated story: ${story.title}`);
      }
    }

    // Step 2: Migrate Challenges
    console.log('\n🎯 Migrating challenges...');
    let totalChallenges = 0;

    for (const story of stories) {
      if (!story.challenges || story.challenges.length === 0) {
        console.log(`⚠️  No challenges for story: ${story.title}`);
        continue;
      }

      for (const challenge of story.challenges) {
        const { data, error } = await supabase
          .from('challenges')
          .upsert(
            {
              id: challenge.id,
              story_id: story.id,
              order_index: challenge.order,
              title: challenge.title,
              summary: challenge.summary,
              steps: challenge.steps,
              extension: challenge.extension || null,
              lesson: challenge.lesson || null,
              duration: challenge.duration || null,
            },
            { onConflict: 'id' }
          )
          .select();

        if (error) {
          console.error(`❌ Error migrating challenge ${challenge.id}:`, error.message);
        } else {
          totalChallenges++;
        }
      }
      console.log(`✅ Migrated ${story.challenges.length} challenges for: ${story.title}`);
    }

    // Step 3: Create demo parent and child profile for testing
    console.log('\n👨‍👩‍👧 Creating demo parent and child profiles...');

    // Note: This requires you to manually sign up first in Supabase Auth
    // For now, we'll just log instructions
    console.log('\n📝 NEXT STEPS:');
    console.log('1. Go to Supabase Dashboard → Authentication → Users');
    console.log('2. Click "Add user" to create a test parent account');
    console.log('3. Use email: demo@thinkaroo.app, password: demo123456');
    console.log('4. After creating the auth user, run: node scripts/createDemoProfile.js');
    console.log('   (This will create the parent profile and child profile in the database)');

    console.log('\n✨ Migration Summary:');
    console.log(`   Stories migrated: ${stories.length}`);
    console.log(`   Challenges migrated: ${totalChallenges}`);
    console.log('\n🎉 Migration complete!\n');

  } catch (error) {
    console.error('💥 Migration failed:', error);
    process.exit(1);
  }
}

// Run migration
migrateData();
