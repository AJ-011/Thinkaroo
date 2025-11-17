import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  ActivityIndicator,
  Alert,
  ScrollView,
} from 'react-native';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../config/supabase';

interface ChildProfile {
  id: string;
  name: string;
  age: number;
  parent_id: string;
}

export default function ChildSelectionScreen() {
  const { user, setActiveChild, signOut } = useAuth();
  const [children, setChildren] = useState<ChildProfile[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      router.replace('/login');
      return;
    }
    loadChildren();
  }, [user]);

  const loadChildren = async () => {
    setLoading(true);
    try {
      // Get parent profile
      const { data: parent, error: parentError } = await supabase
        .from('parents')
        .select('id')
        .eq('auth_user_id', user.id)
        .single();

      if (parentError) throw parentError;

      if (!parent) {
        Alert.alert('Error', 'Parent profile not found. Please contact support.');
        return;
      }

      // Get child profiles
      const { data: childProfiles, error: childError } = await supabase
        .from('child_profiles')
        .select('*')
        .eq('parent_id', parent.id)
        .eq('is_active', true)
        .order('created_at');

      if (childError) throw childError;

      setChildren(childProfiles || []);
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Failed to load child profiles.');
    } finally {
      setLoading(false);
    }
  };

  const handleSelectChild = (child: ChildProfile) => {
    setActiveChild(child);
    router.replace('/');
  };

  const handleAddChild = () => {
    // Navigate to add child screen (we'll create this later)
    Alert.alert('Coming Soon', 'Child profile creation will be available soon!');
  };

  const handleLogout = async () => {
    try {
      await signOut();
      router.replace('/login');
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Failed to log out.');
    }
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#ECA72C" />
        <Text style={styles.loadingText}>Loading profiles...</Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.title}>Who's Learning Today?</Text>
      <Text style={styles.subtitle}>Select a child profile</Text>

      <View style={styles.profilesContainer}>
        {children.map((child) => (
          <Pressable
            key={child.id}
            style={styles.profileCard}
            onPress={() => handleSelectChild(child)}
          >
            <View style={styles.profileAvatar}>
              <Text style={styles.profileInitial}>
                {child.name.charAt(0).toUpperCase()}
              </Text>
            </View>
            <Text style={styles.profileName}>{child.name}</Text>
            <Text style={styles.profileAge}>{child.age} years old</Text>
          </Pressable>
        ))}

        <Pressable style={styles.addProfileCard} onPress={handleAddChild}>
          <View style={styles.addProfileAvatar}>
            <Text style={styles.addProfileIcon}>+</Text>
          </View>
          <Text style={styles.addProfileText}>Add Child</Text>
        </Pressable>
      </View>

      <Pressable style={styles.logoutButton} onPress={handleLogout}>
        <Text style={styles.logoutButtonText}>Log Out</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#E5E5E5',
  },
  content: {
    padding: 20,
    alignItems: 'center',
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: '#E5E5E5',
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 10,
    fontSize: 16,
    color: '#555',
  },
  title: {
    fontSize: 32,
    fontWeight: 'bold',
    textAlign: 'center',
    color: '#333',
    marginTop: 40,
    marginBottom: 10,
  },
  subtitle: {
    fontSize: 18,
    color: '#555',
    textAlign: 'center',
    marginBottom: 40,
  },
  profilesContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 20,
    width: '100%',
    maxWidth: 600,
  },
  profileCard: {
    backgroundColor: 'white',
    borderRadius: 15,
    padding: 20,
    alignItems: 'center',
    width: 140,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  profileAvatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#ECA72C',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
  },
  profileInitial: {
    fontSize: 36,
    fontWeight: 'bold',
    color: 'white',
  },
  profileName: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 5,
  },
  profileAge: {
    fontSize: 14,
    color: '#555',
  },
  addProfileCard: {
    backgroundColor: 'white',
    borderRadius: 15,
    padding: 20,
    alignItems: 'center',
    width: 140,
    borderWidth: 2,
    borderColor: '#ECA72C',
    borderStyle: 'dashed',
  },
  addProfileAvatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#E5E5E5',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
  },
  addProfileIcon: {
    fontSize: 40,
    fontWeight: 'bold',
    color: '#ECA72C',
  },
  addProfileText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#ECA72C',
  },
  logoutButton: {
    marginTop: 40,
    paddingVertical: 12,
    paddingHorizontal: 30,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#ECA72C',
  },
  logoutButtonText: {
    color: '#ECA72C',
    fontSize: 16,
    fontWeight: '600',
  },
});
